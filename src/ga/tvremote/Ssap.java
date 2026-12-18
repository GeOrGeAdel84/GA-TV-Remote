package ga.tvremote;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

/** LG webOS client: SSAP over a WebSocket on 3001 (wss) or 3000 (ws). */
public class Ssap {

    public interface Cb {
        void prompt(boolean pin);
        void paired(String clientKey);
        void ready();
        void error(String kind, String message);
        void closed();
        void volume(int volume, boolean muted);
        void foreground(String appId);
        /** A request this TV says it does not implement. Not an error: the session carries on. */
        void unsupported(String uri, String message);
        /** One diagnostic line: what was tried, what came back. */
        void log(String line);
        /**
         * Live progress for the screen: which address, which scheme, which try, and what came back.
         * phase is connecting, waiting, refused, noanswer, ok or failed.
         */
        void probe(String label, String scheme, int attempt, String phase, String detail);
    }

    static final String[] PERMS = {
        "LAUNCH", "LAUNCH_WEBAPP", "APP_TO_APP", "CLOSE", "TEST_OPEN", "TEST_PROTECTED",
        "CONTROL_AUDIO", "CONTROL_DISPLAY", "CONTROL_INPUT_JOYSTICK", "CONTROL_INPUT_MEDIA_RECORDING",
        "CONTROL_INPUT_MEDIA_PLAYBACK", "CONTROL_INPUT_TV", "CONTROL_POWER", "CONTROL_TV_SCREEN",
        "READ_APP_STATUS", "READ_CURRENT_CHANNEL", "READ_INPUT_DEVICE_LIST", "READ_NETWORK_STATE",
        "READ_RUNNING_APPS", "READ_TV_CHANNEL_LIST", "WRITE_NOTIFICATION_TOAST", "READ_POWER_STATE",
        "READ_COUNTRY_INFO", "CONTROL_INPUT_TEXT", "CONTROL_MOUSE_AND_KEYBOARD", "READ_INSTALLED_APPS",
        "READ_SETTINGS"
    };

    static final String SIGNATURE =
        "eyJhbGdvcml0aG0iOiJSU0EtU0hBMjU2Iiwia2V5SWQiOiJ0ZXN0LXNpZ25pbmctY2VydCIsInNpZ25hdHVyZVZlcnNpb24iOjF9"
      + ".hrVRgjCwXVvE2OOSpDZ58hR+59aFNwYDyjQgKk3auukd7pcegmE2CzPCa0bJ0ZsRAcKkCTJrWo5iDzNhMBWRyaMOv5zWSrthlf7G128qvIlpMT0YNY+n/FaOHE73uLrS/g7swl3/qH/BGFG2Hu4RlL48eb3lLKqTt2xKHdCs6Cd4RMfJPYnzgvI4BNrFUKsjkcu+WD4OO2A27Pq1n50cMchmcaXadJhGrOqH5YmHdOCj5NSHzJYrsW0HPlpuAx/ECMeIZYDh6RMqaFM2DXzdKX9NmmyqzJ3o/0lkk/N97gfVRLW5hA29yeAwaCViZNCP8iC9aO0q9fQojoa7NQnAtw==";

    private final String host;
    private String clientKey;
    private final Cb cb;
    private Ws ws;
    private Ws input;
    private volatile boolean ready;
    /** True from the moment connect() starts until the socket opens, closes or errors out. */
    private volatile boolean connecting;
    private boolean tls = true;
    private boolean unsignedTried;
    private boolean promptTried;
    private String pairingType = "PIN";
    private final AtomicInteger seq = new AtomicInteger(1);
    private final Map<String, Waiter> pending = new HashMap<>();
    /** id -> uri, so an error message can name the request that caused it. */
    private final Map<String, String> uriById = new HashMap<>();
    /** Requests this TV has answered "no such service or method" for; never sent again. */
    private final java.util.Set<String> unsupported = new java.util.HashSet<String>();
    private final Map<String, java.util.function.Consumer<JSONObject>> subs = new HashMap<>();
    private String modelName;

    private final int preferredPort;
    /** "ws" or "wss" when he typed the scheme himself: that one is tried first on his port. */
    private final String preferredScheme;

    public Ssap(String host, String clientKey, Cb cb) {
        this(host, clientKey, 0, "", cb);
    }

    public Ssap(String host, String clientKey, int port, Cb cb) {
        this(host, clientKey, port, "", cb);
    }

    public Ssap(String host, String clientKey, int port, String scheme, Cb cb) {
        this.host = host;
        this.clientKey = clientKey == null ? "" : clientKey;
        this.preferredPort = port;
        this.preferredScheme = scheme == null ? "" : scheme.toLowerCase(java.util.Locale.US);
        this.cb = cb;
    }

    public String clientKey() { return clientKey; }
    public String modelName() { return modelName; }
    public boolean isReady() { return ready; }
    public boolean isConnecting() { return connecting; }
    /** The port this TV's socket is on: 3001 for wss, 3000 for plain ws. */
    public int socketPort() { return tls ? 3001 : 3000; }

    /** True when this session is on TLS (wss, port 3001), false for plain ws on 3000. */
    public boolean isTls() { return tls; }

    /** wss on 3001 first (2022+ firmware needs it), plain ws on 3000 as the fallback. */
    /** How long one port gets to answer the register, and how often the register is resent inside it. */
    private static final long REG_WINDOW_MS = 60000;

    /**
     * The TV has shown the pairing code. From that moment the register must not be sent again:
     * every register mints a NEW code on the TV, which is what made the code he was typing stale.
     */
    private volatile boolean prompted = false;
    /** How many register attempts one port gets when nothing at all answers on it. */
    private static final int MAX_ATTEMPTS_PER_PORT = 2;
    /** How many times the code may be refreshed on a port that is answering, before giving up. */
    private static final int MAX_REFRESHES = 10;

    public void connect() {
        connecting = true;
        prompted = false;
        new Thread(() -> {
            // The port he set for this TV goes first, then the two the webOS second-screen API is
            // known to answer on. Every attempt is logged, so the probe itself is visible.
            java.util.LinkedHashSet<String> targets = new java.util.LinkedHashSet<String>();
            if (preferredPort > 0) {
                // He typed the scheme: honour it first on the port he gave.
                if ("ws".equals(preferredScheme)) {
                    targets.add("ws://" + host + ":" + preferredPort);
                    targets.add("wss://" + host + ":" + preferredPort);
                } else {
                    targets.add("wss://" + host + ":" + preferredPort);
                    targets.add("ws://" + host + ":" + preferredPort);
                }
            }
            /*
             * A set that answered on one scheme keeps that scheme first next time. A 2015 webOS set
             * only speaks plain ws on 3000, and trying wss on 3001 first cost it six seconds on
             * every single connect.
             */
            if (preferredPort <= 0 && "ws".equals(preferredScheme)) {
                targets.add("ws://" + host + ":3000");
                targets.add("wss://" + host + ":3001");
            } else if (preferredPort <= 0 && "wss".equals(preferredScheme)) {
                targets.add("wss://" + host + ":3001");
                targets.add("ws://" + host + ":3000");
            } else {
                targets.add("wss://" + host + ":3001");
                targets.add("ws://" + host + ":3000");
            }
            StringBuilder silent = new StringBuilder();
            StringBuilder refused = new StringBuilder();
            StringBuilder noRoute = new StringBuilder();
            StringBuilder unreachable = new StringBuilder();
            for (String url : targets) {
                boolean secure = url.startsWith("wss://");
                int port = 3001;
                try { port = Integer.parseInt(url.substring(url.lastIndexOf(':') + 1)); } catch (Exception ignored) { }
                String label = host + ":" + port;
                String scheme = secure ? "wss" : "ws";
                cb.log("connect " + url + (preferredPort > 0 && port == preferredPort ? " (set by hand)" : ""));
                cb.probe(label, scheme, 0, "connecting", "");
                try {
                    tls = secure;
                    ws = new Ws(host, port, "/", secure, mainListener());
                    ws.connect();
                } catch (Exception e) {
                    String why = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                    // "Connection refused" means nothing is listening there. Anything else (no route,
                    // a TLS handshake that never completes) is a different fault and says so.
                    String low = why.toLowerCase(java.util.Locale.US);
                    boolean isRefused = low.contains("refused");
                    // "No route to host" and "network is unreachable" mean nothing is at that
                    // address at all, which is a different thing to say than "it did not answer".
                    boolean isNoRoute = low.contains("no route to host") || low.contains("network is unreachable")
                            || low.contains("ehostunreach") || low.contains("enetunreach");
                    cb.log((isRefused ? "refused " : isNoRoute ? "no route " : "failed ") + url + " :: " + why);
                    cb.probe(label, scheme, 0, isRefused ? "refused" : isNoRoute ? "noroute" : "unreachable", why);
                    StringBuilder bucket = isRefused ? refused : isNoRoute ? noRoute : unreachable;
                    if (bucket.length() > 0) bucket.append(", ");
                    bucket.append(label).append(" (").append(why).append(")");
                    continue;
                }
                // One register attempt gets a full 60 seconds. The TV's pairing code lives inside
                // that window, so the code field stays live and nothing re-registers while it runs.
                // Only when the 60 seconds run out is the register sent again, which mints a fresh
                // code. If the TV was showing a code we are on the right port: refresh there and
                // never move on.
                long start = System.currentTimeMillis();
                int tries = 1;
                int refreshes = 0;
                while (true) {
                    cb.probe(label, scheme, tries, "waiting", "");
                    long until = System.currentTimeMillis() + REG_WINDOW_MS;
                    while (!ready && System.currentTimeMillis() < until) {
                        try { Thread.sleep(120); } catch (InterruptedException ignored) { }
                    }
                    if (ready) {
                        long secs = Math.max(1, (System.currentTimeMillis() - start) / 1000);
                        cb.log("registered on " + url + " after " + secs + "s (" + tries + " register" + (tries == 1 ? "" : "s") + ")");
                        cb.probe(label, scheme, tries, "ok", "");
                        return;
                    }
                    if (prompted && refreshes < MAX_REFRESHES) {
                        refreshes++;
                        tries++;
                        prompted = false;
                        cb.log("the code expired on " + label + ": registering again, the TV shows a new code");
                        cb.probe(label, scheme, tries, "refresh", "");
                        try { sendRegister(); } catch (Exception ignored) { }
                        continue;
                    }
                    if (!prompted && tries < MAX_ATTEMPTS_PER_PORT) {
                        tries++;
                        cb.log("no answer on " + label + " in " + (REG_WINDOW_MS / 1000) + "s: sending the register again");
                        cb.probe(label, scheme, tries, "retry", "");
                        try { sendRegister(); } catch (Exception ignored) { }
                        continue;
                    }
                    break;
                }
                cb.log("opened but never answered on " + label + " (" + tries + " register" + (tries == 1 ? "" : "s") + " of " + (REG_WINDOW_MS / 1000) + "s each)");
                cb.probe(label, scheme, tries, "noanswer", "");
                if (silent.length() > 0) silent.append(", ");
                silent.append(label).append(" (").append(tries).append(" tries)");
                try { ws.close(); } catch (Exception ignored) { }
            }
            connecting = false;
            String kind;
            String summary;
            int buckets = (silent.length() > 0 ? 1 : 0) + (refused.length() > 0 ? 1 : 0)
                    + (noRoute.length() > 0 ? 1 : 0) + (unreachable.length() > 0 ? 1 : 0);
            if (buckets > 1) {
                kind = "mixed";
                StringBuilder sb = new StringBuilder();
                if (silent.length() > 0) sb.append("opened but never answered: ").append(silent);
                if (refused.length() > 0) {
                    if (sb.length() > 0) sb.append(" | ");
                    sb.append("refused: ").append(refused);
                }
                if (noRoute.length() > 0) {
                    if (sb.length() > 0) sb.append(" | ");
                    sb.append("no route: ").append(noRoute);
                }
                if (unreachable.length() > 0) {
                    if (sb.length() > 0) sb.append(" | ");
                    sb.append("could not connect: ").append(unreachable);
                }
                summary = sb.toString();
            } else if (silent.length() > 0) {
                kind = "noanswer";
                summary = "opened but never answered the register: " + silent;
            } else if (refused.length() > 0) {
                kind = "refused";
                summary = "connection refused: " + refused;
            } else if (noRoute.length() > 0) {
                kind = "noroute";
                summary = "no route to host: " + noRoute;
            } else {
                kind = "unreachable";
                summary = "could not open a connection: " + (unreachable.length() > 0 ? unreachable : host);
            }
            cb.probe(host, "", 0, "failed", kind + "|" + summary);
            cb.error(kind, summary);
        }, "ssap-connect").start();
    }

    private Ws.Listener mainListener() {
        return new Ws.Listener() {
            public void onOpen() { connecting = false; sendRegister(); }
            public void onMessage(String text) { handle(text); }
            public void onClose(String reason) {
                ready = false;
                connecting = false;
                cb.log("socket closed :: " + reason);
                cb.closed();
            }
        };
    }

    private JSONObject registerPayload() {
        try {
            JSONObject manifest = new JSONObject();
            manifest.put("appVersion", "1.1");
            manifest.put("manifestVersion", 1);
            JSONArray perms = new JSONArray();
            for (String p : PERMS) perms.put(p);
            if (unsignedTried) {
                manifest.put("permissions", perms);
            } else {
                JSONArray signedPerms = new JSONArray();
                String[] extra = {"TEST_SECURE", "CONTROL_INPUT_TEXT", "CONTROL_MOUSE_AND_KEYBOARD",
                        "READ_INSTALLED_APPS", "READ_LGE_SDX", "READ_NOTIFICATIONS", "SEARCH",
                        "WRITE_SETTINGS", "WRITE_NOTIFICATION_ALERT", "CONTROL_POWER",
                        "READ_CURRENT_CHANNEL", "READ_RUNNING_APPS", "READ_UPDATE_INFO",
                        "UPDATE_FROM_REMOTE_APP", "READ_LGE_TV_INPUT_EVENTS", "READ_TV_CURRENT_TIME"};
                for (String p : PERMS) signedPerms.put(p);
                for (String p : extra) signedPerms.put(p);
                manifest.put("permissions", signedPerms);
                JSONObject sig = new JSONObject();
                sig.put("signature", SIGNATURE);
                sig.put("signatureVersion", 1);
                manifest.put("signatures", new JSONArray().put(sig));
                JSONObject signed = new JSONObject();
                signed.put("appId", "com.lge.test");
                signed.put("created", "20140509");
                signed.put("serial", "2f930e2d2cfe083771f68e4fe7bb07");
                signed.put("vendorId", "com.lge");
                signed.put("permissions", signedPerms);
                manifest.put("signed", signed);
            }
            JSONObject payload = new JSONObject();
            payload.put("forcePairing", false);
            payload.put("manifest", manifest);
            payload.put("pairingType", pairingType);
            if (!clientKey.isEmpty()) payload.put("client-key", clientKey);
            JSONObject msg = new JSONObject();
            msg.put("type", "register");
            msg.put("id", "register_0");
            msg.put("payload", payload);
            return msg;
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    private void sendRegister() {
        if (ws == null) return;
        ws.send(registerPayload().toString());
    }

    private void handle(String text) {
        JSONObject o;
        try { o = new JSONObject(text); } catch (Exception e) { return; }
        String type = o.optString("type", "");
        String id = o.optString("id", "");
        JSONObject payload = o.optJSONObject("payload");

        if ("registered".equals(type)) {
            if (payload != null) {
                String k = payload.optString("client-key", "");
                if (!k.isEmpty()) clientKey = k;
            }
            ready = true;
            cb.paired(clientKey);
            cb.ready();
            startSubscriptions();
            return;
        }
        if ("error".equals(type)) {
            String err = o.optString("error", "error");
            // An error before the register is answered is a pairing problem.
            if (!ready) {
                if (!unsignedTried) {
                    // Newer firmware rejects the signed manifest: retry once without it.
                    unsignedTried = true;
                    sendRegister();
                    return;
                }
                if (!promptTried) {
                    // Some firmware does not take PIN pairing: fall back to the on-TV prompt.
                    promptTried = true;
                    pairingType = "PROMPT";
                    sendRegister();
                    return;
                }
                cb.error("pairing", err);
                return;
            }
            // After the register, an error answers one optional request. Older sets answer a few of
            // them with "no such service or method"; that is the TV saying it does not have the
            // service, not the session ending. Report it once, drop the request, keep the socket.
            String uri = uriById.remove(id);
            if (uri == null) uri = o.optString("uri", "");
            cb.log("ssap error " + uri + " :: " + err);
            noteUnsupported(uri, err);
            Waiter failed = pending.remove(id);
            if (failed != null) {
                failed.value = o;          // the caller sees the error object and can fall back
                failed.latch.countDown();
                return;
            }
            subs.remove(id);
            return;
        }
        if ("response".equals(type) && payload != null && payload.has("pairingType")) {
            String pt = payload.optString("pairingType", "");
            prompted = true;
            if ("PIN".equalsIgnoreCase(pt)) {
                cb.prompt(true);
            } else {
                cb.prompt(false);
            }
            return;
        }

        Waiter w = pending.remove(id);
        if (w != null) {
            w.value = o;
            w.latch.countDown();
            return;
        }
        java.util.function.Consumer<JSONObject> sub = subs.get(id);
        if (sub != null) {
            try { sub.accept(payload == null ? new JSONObject() : payload); } catch (Exception ignored) { }
        }
    }

    private void startSubscriptions() {
        subscribe("ssap://audio/getVolume", p -> {
            JSONObject st = p.optJSONObject("volumeStatus");
            int vol = st != null ? st.optInt("volume", -1) : p.optInt("volume", -1);
            boolean muted = st != null ? "true".equals(st.optString("muteStatus", "false")) : p.optBoolean("muted", false);
            if (vol >= 0) cb.volume(vol, muted);
        });
        subscribe("ssap://com.webos.applicationManager/getForegroundAppInfo", p -> {
            String appId = p.optString("appId", "");
            if (!appId.isEmpty()) cb.foreground(appId);
        });
        request("ssap://system/getSystemInfo", null, r -> {
            if (r != null && r.optJSONObject("payload") != null) {
                modelName = r.optJSONObject("payload").optString("modelName", "");
            }
        });
    }

    /** Complete PIN pairing: the TV shows a code, the user types it, the TV answers "registered". */
    public void setPin(String pin) {
        try {
            JSONObject pl = new JSONObject();
            pl.put("pin", pin);
            JSONObject m = new JSONObject();
            m.put("type", "request");
            m.put("id", "pin_" + seq.getAndIncrement());
            m.put("uri", "ssap://pairing/setPin");
            m.put("payload", pl);
            if (ws != null) ws.send(m.toString());
        } catch (Exception e) {
            cb.error("send", e.getMessage());
        }
    }

    public void subscribe(String uri, java.util.function.Consumer<JSONObject> cbk) {
        if (isUnsupported(uri)) return;
        String id = "sub_" + seq.getAndIncrement();
        subs.put(id, cbk);
        uriById.put(id, uri);
        try {
            JSONObject m = new JSONObject();
            m.put("type", "subscribe");
            m.put("id", id);
            m.put("uri", uri);
            if (ws != null) ws.send(m.toString());
        } catch (Exception ignored) { }
    }

    /** Blocking request; returns the whole response object or null on timeout. */
    public JSONObject requestSync(String uri, JSONObject payload, int timeoutMs) {
        if (isUnsupported(uri)) return null;
        String id = "r" + seq.getAndIncrement();
        Waiter w = new Waiter();
        pending.put(id, w);
        uriById.put(id, uri);
        try {
            JSONObject m = new JSONObject();
            m.put("type", "request");
            m.put("id", id);
            m.put("uri", uri);
            if (payload != null) m.put("payload", payload);
            if (ws == null) return null;
            ws.send(m.toString());
            if (!w.latch.await(timeoutMs, TimeUnit.MILLISECONDS)) {
                pending.remove(id);
                return null;
            }
            return w.value;
        } catch (Exception e) {
            pending.remove(id);
            return null;
        }
    }

    public interface ResultCb { void done(JSONObject response); }

    public void request(String uri, JSONObject payload, ResultCb done) {
        new Thread(() -> {
            JSONObject r = requestSync(uri, payload, 9000);
            if (done != null) done.done(r);
        }, "ssap-req").start();
    }

    public boolean isUnsupported(String uri) {
        synchronized (unsupported) { return unsupported.contains(uri); }
    }

    private void noteUnsupported(String uri, String message) {
        if (uri == null || uri.isEmpty()) return;
        boolean first;
        synchronized (unsupported) { first = unsupported.add(uri); }
        if (first) cb.unsupported(uri, message == null ? "" : message);
    }

    public JSONObject payloadOf(JSONObject response) {
        return response == null ? null : response.optJSONObject("payload");
    }

    /** Wired or Wi-Fi MAC, needed for wake-on-LAN. */
    public String fetchMac() {
        JSONObject r = requestSync("ssap://com.webos.service.connectionmanager/getinfo", null, 8000);
        JSONObject p = payloadOf(r);
        if (p == null) return "";
        JSONObject wired = p.optJSONObject("wiredInfo");
        JSONObject wifi = p.optJSONObject("wifiInfo");
        String mac = wired != null ? wired.optString("macAddress", "") : "";
        if (mac.isEmpty() && wifi != null) mac = wifi.optString("macAddress", "");
        return normalizeMac(mac);
    }

    public static String normalizeMac(String mac) {
        if (mac == null) return "";
        String m = mac.trim().replace('-', ':').toLowerCase();
        if (m.matches("([0-9a-f]{2}:){5}[0-9a-f]{2}")) return m;
        if (m.matches("[0-9a-f]{12}")) {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 12; i += 2) {
                if (i > 0) sb.append(':');
                sb.append(m, i, i + 2);
            }
            return sb.toString();
        }
        return "";
    }

    /** webOS has shipped `icon` as a plain path and, on some firmware, as an object holding it. */
    private static String iconField(JSONObject a, String key) {
        Object v = a.opt(key);
        if (v == null) return "";
        if (v instanceof JSONObject) {
            JSONObject o = (JSONObject) v;
            String s = o.optString("icon", "");
            if (s.isEmpty()) s = o.optString("url", "");
            if (s.isEmpty()) s = o.optString("path", "");
            return s.trim();
        }
        String s = String.valueOf(v).trim();
        return "null".equals(s) ? "" : s;
    }

    public static class AppEntry {
        public String id, title, icon;
        AppEntry(String id, String title, String icon) { this.id = id; this.title = title; this.icon = icon; }
    }

    /** The TV's own app row (SAM launch points), in the TV's order. */
    public List<AppEntry> fetchApps() {
        List<AppEntry> out = new ArrayList<>();
        JSONObject r = requestSync("ssap://com.webos.applicationManager/listLaunchPoints", null, 9000);
        JSONObject p = payloadOf(r);
        if (p == null) {
            r = requestSync("ssap://com.webos.applicationManager/listApps", null, 9000);
            p = payloadOf(r);
        }
        if (p == null) return out;
        JSONArray arr = p.optJSONArray("launchPoints");
        if (arr == null) arr = p.optJSONArray("apps");
        if (arr == null) return out;
        for (int i = 0; i < arr.length(); i++) {
            JSONObject a = arr.optJSONObject(i);
            if (a == null) continue;
            String id = a.optString("id", "");
            String title = a.optString("title", a.optString("name", id));
            String icon = iconField(a, "icon");
            if (icon.isEmpty()) icon = iconField(a, "largeIcon");
            // A path, a URL naming 127.0.0.1, or a full URL: all three mean the TV's own file server.
            icon = Bridge.normalizeIconUrl(icon, host);
            if (id.isEmpty() || title.isEmpty()) continue;
            if (id.contains("com.webos.app.discovery") || id.contains("com.webos.app.livetv")) {
                // keep Live TV, drop the LG dashboard tiles that are not apps
            }
            out.add(new AppEntry(id, title, icon));
        }
        return out;
    }

    public boolean launch(String appId) {
        try {
            JSONObject pl = new JSONObject();
            pl.put("id", appId);
            JSONObject r = requestSync("ssap://system.launcher/launch", pl, 8000);
            JSONObject p = payloadOf(r);
            return p != null && p.optBoolean("returnValue", true);
        } catch (Exception e) {
            return false;
        }
    }

    public void powerOff() {
        request("ssap://system/turnOff", null, null);
    }

    /** Opens the pointer-input socket once and keeps it for buttons and pointer moves. */
    private synchronized boolean ensurePointer() {
        if (input != null && input.isOpen()) return true;
        {

            JSONObject r = requestSync("ssap://com.webos.service.networkinput/getPointerInputSocket", null, 7000);
            JSONObject p = payloadOf(r);
            String path = p == null ? "" : p.optString("socketPath", "");
            if (path.isEmpty()) return false;
            Ws.Listener quiet = new Ws.Listener() {
                public void onOpen() { }
                public void onMessage(String text) { }
                public void onClose(String reason) { }
            };
            // The TV hands back the pointer socket as a URL; use it as given, then try the
            // other scheme once (older firmware answers on ws:3000, newer on wss:3001).
            String url = path;
            boolean ok = false;
            try {
                input = Ws.fromUrl(url, quiet);
                input.connect();
                ok = true;
            } catch (Exception e) {
                input = null;
            }
            if (!ok) {
                String flipped = url.startsWith("wss://")
                        ? url.replaceFirst("wss://", "ws://").replace(":3001", ":3000")
                        : url.replaceFirst("ws://", "wss://").replace(":3000", ":3001");
                try {
                    input = Ws.fromUrl(flipped, quiet);
                    input.connect();
                    ok = true;
                } catch (Exception e) {
                    input = null;
                }
            }
            if (!ok) {
                input = null;
                return false;
            }
        }
        return true;
    }

    /** Key presses go over the TV's pointer-input socket, which is the documented path. */
    public void key(String name) {
        if (!ensurePointer()) {
            keyFallback(name);
            return;
        }
        input.send("type:button\nname:" + name + "\n\n");
    }

    /** Relative pointer move (air mouse / touchpad). */
    public void pointerMove(int dx, int dy) {
        if (!ensurePointer()) return;
        input.send("type:move\ndx:" + dx + "\ndy:" + dy + "\ndown:0\n\n");
    }

    public void pointerClick() {
        if (!ensurePointer()) return;
        input.send("type:click\n\n");
    }

    public void pointerScroll(int dy) {
        if (!ensurePointer()) return;
        input.send("type:scroll\ndx:0\ndy:" + dy + "\n\n");
    }

    /** What the TV says is in front of the viewer: the app id and, when reported, the media. */
    public String[] nowPlaying() {
        String app = "";
        String media = "";
        JSONObject r = requestSync("ssap://com.webos.applicationManager/getForegroundAppInfo", null, 5000);
        JSONObject p = payloadOf(r);
        if (p != null) app = p.optString("appId", "");
        JSONObject r2 = requestSync("ssap://com.webos.media/getForegroundAppInfo", null, 5000);  // skipped once refused
        JSONObject p2 = payloadOf(r2);
        if (p2 != null) {
            org.json.JSONArray arr = p2.optJSONArray("foregroundAppInfo");
            if (arr != null && arr.length() > 0) {
                JSONObject first = arr.optJSONObject(0);
                if (first != null) {
                    media = first.optString("mediaId", "");
                    if (media.isEmpty()) media = first.optString("title", "");
                    if (app.isEmpty()) app = first.optString("appId", "");
                }
            }
        }
        return new String[]{app, media};
    }

    private void keyFallback(String name) {
        String uri = null;
        switch (name) {
            case "VOLUMEUP": uri = "ssap://audio/volumeUp"; break;
            case "VOLUMEDOWN": uri = "ssap://audio/volumeDown"; break;
            case "CHANNELUP": uri = "ssap://tv/channelUp"; break;
            case "CHANNELDOWN": uri = "ssap://tv/channelDown"; break;
            case "PLAY": uri = "ssap://media.controls/play"; break;
            case "PAUSE": uri = "ssap://media.controls/pause"; break;
            case "STOP": uri = "ssap://media.controls/stop"; break;
            case "REWIND": uri = "ssap://media.controls/rewind"; break;
            case "FASTFORWARD": uri = "ssap://media.controls/fastForward"; break;
            default: break;
        }
        if (uri != null) request(uri, null, null);
    }

    public void close() {
        ready = false;
        connecting = false;
        if (input != null) input.close();
        if (ws != null) ws.close();
    }

    private static class Waiter {
        final CountDownLatch latch = new CountDownLatch(1);
        volatile JSONObject value;
    }
}
