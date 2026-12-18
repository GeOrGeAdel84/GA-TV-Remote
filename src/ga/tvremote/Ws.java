package ga.tvremote;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URI;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.Random;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

/**
 * Minimal RFC 6455 WebSocket client. No external dependencies: the app talks to TVs on the
 * local network, whose certificates are self-signed, so the TLS trust manager accepts the
 * TV's certificate for this connection only (never for anything else).
 */
public class Ws {

    public interface Listener {
        void onOpen();
        void onMessage(String text);
        void onClose(String reason);
    }

    private final String host;
    private final int port;
    private final String path;
    private final boolean tls;
    private final Listener listener;

    private Socket socket;
    private OutputStream out;
    private InputStream in;
    private volatile boolean open;
    private Thread reader;
    private final Random rnd = new SecureRandom();

    public Ws(String host, int port, String path, boolean tls, Listener listener) {
        this.host = host;
        this.port = port;
        this.path = path == null || path.isEmpty() ? "/" : path;
        this.tls = tls;
        this.listener = listener;
    }

    public boolean isOpen() { return open; }

    public void connect() throws IOException {
        Socket s;
        if (tls) {
            try {
                SSLContext ctx = SSLContext.getInstance("TLS");
                ctx.init(null, new TrustManager[]{TRUST_ALL}, new SecureRandom());
                SSLSocket ss = (SSLSocket) ctx.getSocketFactory().createSocket();
                ss.setUseClientMode(true);
                ss.connect(new InetSocketAddress(host, port), 6000);
                ss.startHandshake();
                s = ss;
            } catch (IOException e) {
                throw e;
            } catch (Exception e) {
                throw new IOException("TLS: " + e.getMessage(), e);
            }
        } else {
            s = new Socket();
            s.connect(new InetSocketAddress(host, port), 6000);
        }
        s.setTcpNoDelay(true);
        s.setSoTimeout(8000);
        socket = s;
        out = s.getOutputStream();
        in = s.getInputStream();

        byte[] nonce = new byte[16];
        rnd.nextBytes(nonce);
        String key = Base64.encode(nonce);

        String req = "GET " + path + " HTTP/1.1\r\n"
                + "Host: " + host + ":" + port + "\r\n"
                + "Upgrade: websocket\r\n"
                + "Connection: Upgrade\r\n"
                + "Sec-WebSocket-Key: " + key + "\r\n"
                + "Sec-WebSocket-Version: 13\r\n"
                + "\r\n";
        out.write(req.getBytes("UTF-8"));
        out.flush();

        String status = readLine();
        if (status == null || !status.contains("101")) {
            throw new IOException("handshake: " + status);
        }
        String line;
        while ((line = readLine()) != null && !line.isEmpty()) { /* drain headers */ }

        socket.setSoTimeout(0);
        open = true;
        reader = new Thread(() -> readLoop());
        reader.setDaemon(true);
        reader.start();
        if (listener != null) listener.onOpen();
    }

    private String readLine() throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
            if (b.size() > 8192) break;
        }
        if (c == -1 && b.size() == 0) return null;
        return new String(b.toByteArray(), "UTF-8");
    }

    private void readLoop() {
        String reason = "closed";
        ByteArrayOutputStream frag = new ByteArrayOutputStream();
        try {
            while (open) {
                int b0 = in.read();
                if (b0 == -1) { reason = "eof"; break; }
                int b1 = in.read();
                if (b1 == -1) { reason = "eof"; break; }
                boolean fin = (b0 & 0x80) != 0;
                int opcode = b0 & 0x0f;
                boolean masked = (b1 & 0x80) != 0;
                long len = b1 & 0x7f;
                if (len == 126) {
                    len = ((in.read() & 0xff) << 8) | (in.read() & 0xff);
                } else if (len == 127) {
                    len = 0;
                    for (int i = 0; i < 8; i++) len = (len << 8) | (in.read() & 0xff);
                }
                byte[] mask = null;
                if (masked) {
                    mask = readN(4);
                }
                if (len > 16 * 1024 * 1024) { reason = "frame too big"; break; }
                byte[] payload = readN((int) len);
                if (mask != null) {
                    for (int i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
                }
                if (opcode == 0x9) {                       // ping
                    sendFrame(0x0A, payload);
                } else if (opcode == 0x8) {                 // close
                    reason = closeReason(payload);
                    break;
                } else if (opcode == 0x1 || opcode == 0x0) {
                    frag.write(payload);
                    if (fin) {
                        String text = new String(frag.toByteArray(), "UTF-8");
                        frag.reset();
                        if (listener != null) listener.onMessage(text);
                    }
                }
            }
        } catch (IOException e) {
            reason = e.getMessage() == null ? "io" : e.getMessage();
        } finally {
            open = false;
            closeQuietly();
            if (listener != null) listener.onClose(reason);
        }
    }

    /** "1000 bye" — the code and the text the other end put in its close frame. */
    private static String closeReason(byte[] payload) {
        if (payload == null || payload.length < 2) return "peer close (no code)";
        int code = ((payload[0] & 0xff) << 8) | (payload[1] & 0xff);
        String text = "";
        if (payload.length > 2) {
            try { text = new String(payload, 2, payload.length - 2, "UTF-8"); } catch (Exception ignored) { }
        }
        return "close " + code + (text.isEmpty() ? "" : " " + text);
    }

    private byte[] readN(int n) throws IOException {
        byte[] buf = new byte[n];
        int off = 0;
        while (off < n) {
            int r = in.read(buf, off, n - off);
            if (r == -1) throw new IOException("eof");
            off += r;
        }
        return buf;
    }

    public synchronized void send(String text) {
        if (!open) return;
        try {
            sendFrame(0x1, text.getBytes("UTF-8"));
        } catch (IOException e) {
            open = false;
            closeQuietly();
        }
    }

    private synchronized void sendFrame(int opcode, byte[] payload) throws IOException {
        if (out == null) return;
        ByteArrayOutputStream f = new ByteArrayOutputStream();
        f.write(0x80 | opcode);
        int len = payload.length;
        if (len < 126) {
            f.write(0x80 | len);
        } else if (len < 65536) {
            f.write(0x80 | 126);
            f.write((len >> 8) & 0xff);
            f.write(len & 0xff);
        } else {
            f.write(0x80 | 127);
            for (int i = 7; i >= 0; i--) f.write((int) ((((long) len) >> (8 * i)) & 0xff));
        }
        byte[] mask = new byte[4];
        rnd.nextBytes(mask);
        f.write(mask, 0, 4);
        for (int i = 0; i < len; i++) f.write(payload[i] ^ mask[i % 4]);
        out.write(f.toByteArray());
        out.flush();
    }

    public void close() {
        if (open) {
            try { sendFrame(0x8, new byte[0]); } catch (IOException ignored) { }
        }
        open = false;
        closeQuietly();
    }

    private void closeQuietly() {
        try { if (socket != null) socket.close(); } catch (IOException ignored) { }
    }

    /** Parse a ws:// or wss:// URL into host/port/path for a new connection. */
    public static Ws fromUrl(String url, Listener l) {
        URI u = URI.create(url);
        boolean secure = "wss".equalsIgnoreCase(u.getScheme());
        int port = u.getPort() > 0 ? u.getPort() : (secure ? 3001 : 3000);
        String p = u.getPath() == null ? "/" : u.getPath();
        if (u.getQuery() != null) p = p + "?" + u.getQuery();
        return new Ws(u.getHost(), port, p, secure, l);
    }

    static final X509TrustManager TRUST_ALL = new X509TrustManager() {
        public void checkClientTrusted(X509Certificate[] chain, String authType) { }
        public void checkServerTrusted(X509Certificate[] chain, String authType) { }
        public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
    };

    /** Tiny base64 so the class does not depend on android.util in unit-style code paths. */
    static class Base64 {
        private static final char[] A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();
        static String encode(byte[] d) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < d.length; i += 3) {
                int b0 = d[i] & 0xff;
                int b1 = i + 1 < d.length ? d[i + 1] & 0xff : 0;
                int b2 = i + 2 < d.length ? d[i + 2] & 0xff : 0;
                sb.append(A[b0 >> 2]);
                sb.append(A[((b0 & 3) << 4) | (b1 >> 4)]);
                sb.append(i + 1 < d.length ? A[((b1 & 15) << 2) | (b2 >> 6)] : '=');
                sb.append(i + 2 < d.length ? A[b2 & 63] : '=');
            }
            return sb.toString();
        }
    }
}
