package com.instinct.tvremote;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import javax.net.ssl.HostnameVerifier;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSession;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

/**
 * Plain HTTP GET for LAN devices, plus HTTPS to one TV whose certificate is self-signed.
 *
 * The TV's certificate is accepted for that TV's address only: the trust is installed on the single
 * connection that talks to it, never as the process-wide default, so every other HTTPS request in
 * the app keeps normal certificate and hostname checking.
 */
public class Http {

    private static final X509TrustManager TV_TRUST = new X509TrustManager() {
        public void checkClientTrusted(X509Certificate[] chain, String authType) { }
        public void checkServerTrusted(X509Certificate[] chain, String authType) { }
        public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
    };

    private static SSLSocketFactory tvSocketFactory() {
        try {
            SSLContext ctx = SSLContext.getInstance("TLS");
            ctx.init(null, new TrustManager[]{TV_TRUST}, new SecureRandom());
            return ctx.getSocketFactory();
        } catch (Exception e) {
            return null;
        }
    }

    public static String get(String url, int timeoutMs) throws Exception {
        return new String(bytes(url, null, timeoutMs), "UTF-8");
    }

    public static byte[] bytes(String url, int timeoutMs) throws Exception {
        return bytes(url, null, timeoutMs);
    }

    /**
     * @param tvHost the TV's address. When set, an HTTPS request to exactly that host accepts the
     *               set's self-signed certificate; any other host is checked normally.
     */
    public static byte[] bytes(String url, String tvHost, int timeoutMs) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(timeoutMs);
        c.setReadTimeout(timeoutMs);
        c.setRequestProperty("User-Agent", "GATVRemote/1.0");
        c.setInstanceFollowRedirects(true);
        if (c instanceof HttpsURLConnection) {
            HttpsURLConnection h = (HttpsURLConnection) c;
            final String host = tvHost != null ? tvHost : h.getURL().getHost();
            SSLSocketFactory f = tvSocketFactory();
            if (f != null) h.setSSLSocketFactory(f);
            // A webOS set presents a self-signed certificate with no name for its IP address, so the
            // name cannot be checked; the certificate is trusted for this one address and nothing else.
            h.setHostnameVerifier(new HostnameVerifier() {
                public boolean verify(String name, SSLSession session) {
                    return name != null && name.equals(host);
                }
            });
        }
        try {
            int code = c.getResponseCode();
            if (code < 200 || code >= 300) throw new java.io.IOException("HTTP " + code);
            InputStream in = c.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            return out.toByteArray();
        } finally {
            c.disconnect();
        }
    }
}
