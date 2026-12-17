package com.instinct.tvremote;

import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** The bridge the WebView UI talks to. Everything slow runs off the JS thread. */
public class Bridge {

    private final MainActivity act;
    private final WebView web;
    private final Store store;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);
    private final Map<String, Ssap> ssap = new ConcurrentHashMap<>();
    private final Map<String, Tizen> tizen = new ConcurrentHashMap<>();
    private final Map<String, String> iconCache = new HashMap<>();
    /** Icons are slow and optional; they get their own threads so they never delay a key press. */
    private final ExecutorService iconPool = Executors.newFixedThreadPool(2);

    Bridge(MainActivity act, WebView web) {
        this.act = act;
        this.web = web;
        this.store = new Store(act);
    }

    /* ---------------------------------------------------------------- JS entry */

    @JavascriptInterface
    public String call(String method, String argsJson) {
        JSONObject a;
        try { a = new JSONObject(argsJson == null ? "{}" : argsJson); }
        catch (Exception e) { a = new JSONObject(); }

        switch (method) {
            case "appName": return act.getString(R.string.app_name);
            case "build": return buildInfo();
            case "devices": return store.all();
            case "saveDevice": store.upsert(a.optJSONObject("device")); return "ok";
            case "deleteDevice": remove(a.optString("id")); return "ok";
            case "scan": doScan(); return "ok";
            case "pair": doPair(a.optJSONObject("device")); return "ok";
            case "connect": doConnect(a.optString("id")); return "ok";
            case "key": doKey(a.optString("id"), a.optString("key")); return "ok";
            case "apps": doApps(a.optString("id")); return "ok";
            case "launch": doLaunch(a.optString("id"), a.optString("appId")); return "ok";
            case "powerOff": doPowerOff(a.optString("id")); return "ok";
            case "wake": Wol.send(a.optString("mac"), a.optString("ip")); return "ok";
            case "setMute": doMute(a.optString("id"), a.optBoolean("muted")); return "ok";
            case "submitPin": doSubmitPin(a.optString("id"), a.optString("pin")); return "ok";
            case "pointerMove": doPointerMove(a.optString("id"), a.optInt("dx"), a.optInt("dy")); return "ok";
            case "pointerClick": doPointerClick(a.optString("id")); return "ok";
            case "pointerScroll": doPointerScroll(a.optString("id"), a.optInt("dy")); return "ok";
            case "airStart": doAirStart(a.optString("id"), (float) a.optDouble("sens", 900)); return "ok";
            case "airStop": doAirStop(); return "ok";
            case "forgetKey": doForgetKey(a.optString("id")); return "ok";
            case "setActive": setActive(a.optBoolean("active", true)); return "ok";
            case "version": {
                try {
                    android.content.pm.PackageInfo pi = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
                    return pi.versionName + " (" + pi.versionCode + ")";
                } catch (Exception e) { return ""; }
            }
            case "overlayState": return android.provider.Settings.canDrawOverlays(act) ? "yes" : "no";
            case "requestOverlay": requestOverlay(); return "ok";
            case "volume": doVolume(a.optString("id")); return "ok";
            case "exitApp": act.runOnUiThread(() -> act.finish()); return "ok";
            default: return "";
        }
    }

    private void emit(JSONObject o) {
        final String js = "window.onNative(" + JSONObject.quote(o.toString()) + ")";
        act.runOnUiThread(() -> {
            try { web.evaluateJavascript(js, null); } catch (Exception ignored) { }
        });
    }

    private void err(String message) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "pairError");
            o.put("message", message == null ? "" : message);
            emit(o);
        } catch (Exception ignored) { }
    }

    /* ------------------------------------------------------------------- scan */

    private void doScan() {
        pool.execute(() -> {
            android.net.wifi.WifiManager wm =
                (android.net.wifi.WifiManager) act.getApplicationContext().getSystemService(android.content.Context.WIFI_SERVICE);
            android.net.wifi.WifiManager.MulticastLock lock = null;
            if (wm != null) {
                lock = wm.createMulticastLock("tv-remote-scan");
                lock.setReferenceCounted(false);
                lock.acquire();
            }
            try {
                List<Ssdp.Device> list = Ssdp.discover(2500);
                for (Ssdp.Device d : list) {
                    JSONObject o = new JSONObject();
                    o.put("t", "found");
                    JSONObject dev = new JSONObject();
                    dev.put("ip", d.ip);
                    dev.put("name", d.name);
                    dev.put("model", d.model);
                    dev.put("brand", d.brand);
                    dev.put("mono", d.mono);
                    dev.put("serial", d.serial);
                    dev.put("modelNumber", d.modelNumber);
                    o.put("device", dev);
                    emit(o);
                    probeAsync(d);
                }
            } catch (Exception ignored) {
            } finally {
                if (lock != null) { try { lock.release(); } catch (Exception ignored) { } }
            }
            try {
                JSONObject done = new JSONObject();
                done.put("t", "scanDone");
                emit(done);
            } catch (Exception ignored) { }
        });
    }

    /** Ask the device itself for model, firmware and MAC, then push the detail to the list. */
    private void probeAsync(final Ssdp.Device d) {
        pool.execute(() -> {
            try {
                Probe.Info info = "samsung".equals(d.brand) ? Probe.samsung(d.ip) : Probe.lg(d.ip);
                JSONObject o = new JSONObject();
                o.put("t", "foundInfo");
                o.put("ip", d.ip);
                o.put("model", info.model);
                o.put("serial", info.serial);
                o.put("version", info.version);
                o.put("os", info.os);
                o.put("mac", info.mac);
                o.put("name", info.name);
                o.put("extra", info.extra);
                emit(o);
            } catch (Exception ignored) { }
        });
    }

    /* ------------------------------------------------------------------- pair */

    private void doPair(JSONObject dev) {
        if (dev == null) { err("no device"); return; }
        final String id = dev.optString("id");
        final String ip = dev.optString("ip");
        final String proto = dev.optString("proto", "webos");
        final boolean firstPair = dev.optString("clientKey", "").isEmpty() && dev.optString("token", "").isEmpty();
        if (ip.isEmpty()) { err("no ip"); return; }

        if ("webos".equals(proto)) {
            final Ssap[] holder = new Ssap[1];
            Ssap c = new Ssap(ip, dev.optString("clientKey", ""), new Ssap.Cb() {
                public void prompt(boolean pin) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", pin ? "pairPin" : "pairPrompt");
                        emit(o);
                    } catch (Exception ignored) { }
                }
                public void paired(String key) {
                    try {
                        dev.put("clientKey", key);
                        // Never block the socket reader thread: the MAC request needs a reply.
                        pool.execute(() -> {
                            try {
                                String mac = holder[0].fetchMac();
                                if (!mac.isEmpty()) dev.put("mac", mac);
                                String model = holder[0].modelName();
                                if (model != null && !model.isEmpty()) dev.put("tvModel", model);
                                store.upsert(dev);
                                if (firstPair) {
                                    JSONObject o = new JSONObject();
                                    o.put("t", "paired");
                                    o.put("device", dev);
                                    emit(o);
                                }
                            } catch (Exception e) {
                                err(e.getMessage());
                            }
                        });
                    } catch (Exception e) {
                        err(e.getMessage());
                    }
                }
                public void ready() {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "connected");
                        emit(o);
                    } catch (Exception ignored) { }
                    startNowPoller(id);
                }
                public void error(String message) { err(message); }
                public void closed() { emitSimple("disconnected"); }
                public void volume(int volume, boolean muted) { emitVolume(volume, muted); }
                public void foreground(String appId) { emitApp(appId); }
            });
            holder[0] = c;
            ssap.put(id, c);
            c.connect();
        } else if ("tizen".equals(proto)) {
            final Tizen[] th = new Tizen[1];
            Tizen t = new Tizen(ip, dev.optString("token", ""), new Tizen.Cb() {
                public void prompt() {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "pairPrompt");
                        emit(o);
                    } catch (Exception ignored) { }
                }
                public void paired(String token) {
                    try {
                        dev.put("token", token);
                        pool.execute(() -> {
                            try {
                                th[0].readInfo();
                                try { Thread.sleep(800); } catch (InterruptedException ignored) { }
                                if (!th[0].mac().isEmpty()) dev.put("mac", th[0].mac());
                                if (!th[0].modelName().isEmpty()) dev.put("tvModel", th[0].modelName());
                                store.upsert(dev);
                                if (firstPair) {
                                    JSONObject o = new JSONObject();
                                    o.put("t", "paired");
                                    o.put("device", dev);
                                    emit(o);
                                }
                            } catch (Exception e) {
                                err(e.getMessage());
                            }
                        });
                    } catch (Exception e) {
                        err(e.getMessage());
                    }
                }
                public void ready() { emitSimple("connected"); }
                public void error(String message) { err(message); }
                public void closed() { emitSimple("disconnected"); }
                public void apps(List<Ssap.AppEntry> list) { emitApps(list); }
            });
            th[0] = t;
            tizen.put(id, t);
            t.readInfo();
            t.connect();
        } else {
            err("no protocol for this brand");
        }
    }

    private void doConnect(String id) {
        JSONObject dev = store.byId(id);
        if (dev == null) { err("unknown device"); return; }
        String ip = dev.optString("ip");
        String proto = dev.optString("proto", "webos");
        if ("webos".equals(proto)) {
            Ssap c = ssap.get(id);
            if (c != null && c.isReady()) { emitSimple("connected"); return; }
            doPair(dev);
        } else if ("tizen".equals(proto)) {
            Tizen t = tizen.get(id);
            if (t != null && t.isReady()) { emitSimple("connected"); return; }
            doPair(dev);
        }
    }

    private void remove(String id) {
        Thread p = pollers.remove(id);
        if (p != null) p.interrupt();
        Ssap c = ssap.remove(id);
        if (c != null) c.close();
        Tizen t = tizen.remove(id);
        if (t != null) t.close();
        store.delete(id);
    }

    /* -------------------------------------------------------------------- keys */

    private static final Map<String, String> WEBOS = new HashMap<>();
    private static final Map<String, String> TIZENK = new HashMap<>();
    static {
        WEBOS.put("up", "UP"); WEBOS.put("down", "DOWN"); WEBOS.put("left", "LEFT"); WEBOS.put("right", "RIGHT");
        WEBOS.put("ok", "ENTER"); WEBOS.put("back", "BACK"); WEBOS.put("home", "HOME"); WEBOS.put("menu", "MENU");
        WEBOS.put("exit", "EXIT"); WEBOS.put("info", "INFO"); WEBOS.put("volup", "VOLUMEUP"); WEBOS.put("voldown", "VOLUMEDOWN");
        WEBOS.put("mute", "MUTE"); WEBOS.put("chup", "CHANNELUP"); WEBOS.put("chdown", "CHANNELDOWN");
        WEBOS.put("play", "PLAY"); WEBOS.put("pause", "PAUSE"); WEBOS.put("stop", "STOP");
        WEBOS.put("rewind", "REWIND"); WEBOS.put("ff", "FASTFORWARD");

        TIZENK.put("up", "KEY_UP"); TIZENK.put("down", "KEY_DOWN"); TIZENK.put("left", "KEY_LEFT"); TIZENK.put("right", "KEY_RIGHT");
        TIZENK.put("ok", "KEY_ENTER"); TIZENK.put("back", "KEY_RETURN"); TIZENK.put("home", "KEY_HOME"); TIZENK.put("menu", "KEY_MENU");
        TIZENK.put("exit", "KEY_EXIT"); TIZENK.put("info", "KEY_INFO"); TIZENK.put("volup", "KEY_VOLUP"); TIZENK.put("voldown", "KEY_VOLDOWN");
        TIZENK.put("mute", "KEY_MUTE"); TIZENK.put("chup", "KEY_CHUP"); TIZENK.put("chdown", "KEY_CHDOWN");
        TIZENK.put("play", "KEY_PLAY"); TIZENK.put("pause", "KEY_PAUSE"); TIZENK.put("stop", "KEY_STOP");
        TIZENK.put("rewind", "KEY_REWIND"); TIZENK.put("ff", "KEY_FF");
    }

    private void doKey(String id, String key) {
        JSONObject dev = store.byId(id);
        String proto = dev == null ? "webos" : dev.optString("proto", "webos");
        pool.execute(() -> {
            if ("webos".equals(proto)) {
                Ssap c = ssap.get(id);
                String name = WEBOS.get(key);
                if (c != null && name != null) c.key(name);
            } else if ("tizen".equals(proto)) {
                Tizen t = tizen.get(id);
                String name = TIZENK.get(key);
                if (t != null && name != null) t.key(name);
            }
        });
    }

    private Motion motion;
    private final Map<String, Thread> pollers = new ConcurrentHashMap<>();

    /** Polls what the TV has in front of the viewer: the app, and the media when it reports one. */
    /**
     * The app tells us when it goes to the background: the five-second now-playing poll costs
     * a request to the TV every time, so it stops with the screen and comes back with it.
     */
    /** Ask for "display over other apps", which is what lets the remote come back by itself. */
    private void requestOverlay() {
        act.runOnUiThread(() -> {
            try {
                android.content.Intent i = new android.content.Intent(
                        android.provider.Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        android.net.Uri.parse("package:" + act.getPackageName()));
                act.startActivity(i);
            } catch (Exception ignored) { }
        });
    }

    public void setActive(boolean active) {
        if (active) {
            for (String id : ssap.keySet()) {
                Ssap c = ssap.get(id);
                if (c != null && c.isReady()) startNowPoller(id);
            }
        } else {
            for (Thread t : pollers.values()) { try { t.interrupt(); } catch (Exception ignored) { } }
            pollers.clear();
        }
    }

    private void startNowPoller(final String id) {
        if (pollers.containsKey(id)) return;
        Thread t = new Thread(() -> {
            String lastApp = "";
            String lastMedia = "";
            long since = 0;
            while (!Thread.currentThread().isInterrupted()) {
                Ssap c = ssap.get(id);
                if (c == null || !c.isReady()) break;
                String[] now = c.nowPlaying();
                String app = now[0] == null ? "" : now[0];
                String media = now[1] == null ? "" : now[1];
                if (!app.equals(lastApp) || !media.equals(lastMedia)) {
                    since = System.currentTimeMillis();
                    lastApp = app;
                    lastMedia = media;
                }
                try {
                    JSONObject o = new JSONObject();
                    o.put("t", "now");
                    o.put("app", app);
                    o.put("media", media);
                    o.put("elapsed", since == 0 ? 0 : (System.currentTimeMillis() - since) / 1000);
                    emit(o);
                } catch (Exception ignored) { }
                try {
                    Thread.sleep(5000);
                } catch (InterruptedException e) {
                    break;
                }
            }
            pollers.remove(id);
        }, "now-" + id);
        t.setDaemon(true);
        pollers.put(id, t);
        t.start();
    }

    private void doPointerMove(String id, int dx, int dy) {
        final Ssap c = ssap.get(id);
        if (c == null) return;
        pool.execute(() -> c.pointerMove(dx, dy));
    }

    private void doPointerClick(String id) {
        final Ssap c = ssap.get(id);
        if (c == null) return;
        pool.execute(c::pointerClick);
    }

    private void doPointerScroll(String id, int dy) {
        final Ssap c = ssap.get(id);
        if (c == null) return;
        pool.execute(() -> c.pointerScroll(dy));
    }

    /** Gyroscope mode: the phone's rotation drives the TV pointer until airStop. */
    private void doAirStart(final String id, float sens) {
        act.runOnUiThread(() -> {
            if (motion == null) {
                final long[] lastEmit = { 0L };
                final int[] acc = { 0, 0 };
                motion = new Motion(act, new Motion.Cb() {
                    public void move(int dx, int dy) {
                        Ssap c = ssap.get(id);
                        if (c != null) c.pointerMove(dx, dy);
                        // mirror the same delta into the page so the pointer preview follows
                        acc[0] += dx; acc[1] += dy;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit[0] >= 60) {
                            JSONObject o = new JSONObject();
                            try { o.put("t", "pt"); o.put("dx", acc[0]); o.put("dy", acc[1]); } catch (Exception ignored) { }
                            emit(o);
                            lastEmit[0] = now; acc[0] = 0; acc[1] = 0;
                        }
                    }
                    public void mode(int sensor) {
                        try {
                            JSONObject o = new JSONObject();
                            o.put("t", "airMode");
                            o.put("sensor", sensor == Motion.GYRO ? "gyro" : sensor == Motion.ROTVEC ? "rotation" : sensor == Motion.ACCEL ? "tilt" : "none");
                            emit(o);
                        } catch (Exception ignored) { }
                    }
                    public void unavailable() { emitSimple("noGyro"); }
                });
            }
            motion.setSensitivity(sens);
            if (!motion.start()) emitSimple("noGyro");
        });
    }

    /** Drop the TV's pairing key: the next pair asks the TV for a code again. */
    private void doForgetKey(String id) {
        JSONObject dev = store.byId(id);
        if (dev != null) {
            try { dev.remove("clientKey"); dev.remove("token"); } catch (Exception ignored) { }
            store.upsert(dev);
        }
        Ssap c = ssap.remove(id);
        if (c != null) { try { c.close(); } catch (Exception ignored) { } }
        Tizen t = tizen.remove(id);
        if (t != null) { try { t.close(); } catch (Exception ignored) { } }
    }

    private void doAirStop() {
        act.runOnUiThread(() -> { if (motion != null) motion.stop(); });
    }

    private void doSubmitPin(String id, String pin) {
        final Ssap c = ssap.get(id);
        if (c == null) { err("not connected"); return; }
        pool.execute(() -> c.setPin(pin));
    }

    private void doMute(String id, boolean muted) {
        JSONObject dev = store.byId(id);
        String proto = dev == null ? "webos" : dev.optString("proto", "webos");
        pool.execute(() -> {
            if ("webos".equals(proto)) {
                Ssap c = ssap.get(id);
                if (c == null) return;
                try {
                    JSONObject pl = new JSONObject();
                    pl.put("mute", muted);
                    c.request("ssap://audio/setMute", pl, null);
                } catch (Exception ignored) { }
            } else {
                Tizen t = tizen.get(id);
                if (t != null) t.key("KEY_MUTE");
            }
        });
    }

    private void doVolume(String id) {
        JSONObject dev = store.byId(id);
        if (dev == null) return;
        if (!"webos".equals(dev.optString("proto", "webos"))) return;
        Ssap c = ssap.get(id);
        if (c == null) return;
        pool.execute(() -> {
            JSONObject r = c.requestSync("ssap://audio/getVolume", null, 6000);
            JSONObject p = c.payloadOf(r);
            if (p == null) return;
            JSONObject st = p.optJSONObject("volumeStatus");
            int v = st != null ? st.optInt("volume", -1) : p.optInt("volume", -1);
            boolean m = st != null ? "true".equals(st.optString("muteStatus", "false")) : p.optBoolean("muted", false);
            if (v >= 0) emitVolume(v, m);
        });
    }

    private void doPowerOff(String id) {
        JSONObject dev = store.byId(id);
        String proto = dev == null ? "webos" : dev.optString("proto", "webos");
        pool.execute(() -> {
            if ("webos".equals(proto)) {
                Ssap c = ssap.get(id);
                if (c != null) c.powerOff();
            } else {
                Tizen t = tizen.get(id);
                if (t != null) t.powerOff();
            }
        });
    }

    /* -------------------------------------------------------------------- apps */

    private void doApps(String id) {
        JSONObject dev = store.byId(id);
        if (dev == null) return;
        final String proto = dev.optString("proto", "webos");
        final String ip = dev.optString("ip");
        if ("tizen".equals(proto)) {
            Tizen t = tizen.get(id);
            if (t != null) t.fetchApps();
            return;
        }
        Ssap c = ssap.get(id);
        if (c == null) return;
        pool.execute(() -> {
            final List<Ssap.AppEntry> apps = c.fetchApps();
            // The row goes up straight away with titles only; the TV's own icons follow one by one
            // so a slow icon on the TV never holds up the whole row.
            JSONArray arr = new JSONArray();
            for (Ssap.AppEntry a : apps) {
                try {
                    JSONObject o = new JSONObject();
                    o.put("id", a.id);
                    o.put("title", a.title);
                    o.put("icon", "");
                    arr.put(o);
                } catch (Exception ignored) { }
            }
            try {
                JSONObject o = new JSONObject();
                o.put("t", "apps");
                o.put("list", arr);
                emit(o);
            } catch (Exception ignored) { }
            for (final Ssap.AppEntry a : apps) {
                if (a.icon == null || a.icon.isEmpty()) continue;
                iconPool.execute(() -> {
                    String data = iconData(a.icon, ip);
                    if (data == null || data.isEmpty()) return;
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "appsIcon");
                        o.put("id", a.id);
                        o.put("icon", data);
                        emit(o);
                    } catch (Exception ignored) { }
                });
            }
        });
    }

    private void emitApps(List<Ssap.AppEntry> list) {
        JSONArray arr = new JSONArray();
        for (Ssap.AppEntry a : list) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", a.id);
                o.put("title", a.title);
                o.put("icon", "");
                arr.put(o);
            } catch (Exception ignored) { }
        }
        try {
            JSONObject o = new JSONObject();
            o.put("t", "apps");
            o.put("list", arr);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void doLaunch(String id, String appId) {
        JSONObject dev = store.byId(id);
        if (dev == null) return;
        String proto = dev.optString("proto", "webos");
        pool.execute(() -> {
            if ("webos".equals(proto)) {
                Ssap c = ssap.get(id);
                if (c != null) c.launch(appId);
            } else {
                Tizen t = tizen.get(id);
                if (t != null) t.launch(appId);
            }
        });
    }

    /** The build the header label and settings both read, so neither can drift from the APK. */
    private String buildInfo() {
        try {
            android.content.pm.PackageInfo pi =
                act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
            return pi.versionName + "|" + pi.versionCode;
        } catch (Exception e) {
            return "|0";
        }
    }

    /**
     * LG serves app icons from the TV itself, over plain HTTP on 3000 or HTTPS on 3001 with the
     * set's self-signed certificate. The bytes come back as a data URI so the row stays one flat
     * list and the WebView never has to reach the network for a picture.
     */
    private String iconData(String url, String tvIp) {
        if (url == null || url.isEmpty()) return "";
        String u = normalizeIconUrl(url, tvIp);
        if (u.isEmpty()) return "";
        synchronized (iconCache) {
            String hit = iconCache.get(u);
            if (hit != null) return hit;
        }
        for (String t : iconCandidates(u)) {
            try {
                byte[] b = Http.bytes(t, tvIp, 3500);
                if (b == null || b.length < 8 || b.length > 400000) continue;
                String mime = sniffMime(b);
                if (mime == null) continue;
                String data = "data:" + mime + ";base64," + Base64.encodeToString(b, Base64.NO_WRAP);
                synchronized (iconCache) { iconCache.put(u, data); }
                return data;
            } catch (Exception ignored) {
                // the next candidate is the other scheme or the other port
            }
        }
        return "";
    }

    /**
     * A launch point's icon arrives as a full URL, as a path, or as a URL that names the TV as
     * 127.0.0.1. All three mean "on the TV", so all three are pointed at the TV's address.
     */
    static String normalizeIconUrl(String raw, String tvIp) {
        String u = raw == null ? "" : raw.trim();
        if (u.isEmpty()) return "";
        if (u.startsWith("//")) u = "http:" + u;
        u = u.replace("//127.0.0.1", "//" + tvIp).replace("//localhost", "//" + tvIp);
        if (u.startsWith("/")) return "http://" + tvIp + ":3000" + u;
        if (!u.startsWith("http")) return "http://" + tvIp + ":3000/" + u;
        return u;
    }

    /** webOS serves its own files on 3000 over HTTP and on 3001 over HTTPS; try the other one too. */
    static String[] iconCandidates(String u) {
        java.util.LinkedHashSet<String> set = new java.util.LinkedHashSet<>();
        set.add(u);
        if (u.startsWith("https://")) {
            set.add(u.replaceFirst("^https://", "http://"));
            set.add(withPort(u, 3000, "http"));
            set.add(withPort(u, 3001, "https"));
        } else {
            set.add(u.replaceFirst("^http://", "https://"));
            set.add(withPort(u, 3001, "https"));
            set.add(withPort(u, 3000, "http"));
        }
        return set.toArray(new String[0]);
    }

    private static String withPort(String u, int port, String scheme) {
        try {
            java.net.URI uri = java.net.URI.create(u);
            String path = uri.getRawPath();
            if (path == null || path.isEmpty()) path = "/";
            if (uri.getRawQuery() != null) path = path + "?" + uri.getRawQuery();
            return scheme + "://" + uri.getHost() + ":" + port + path;
        } catch (Exception e) {
            return u;
        }
    }

    /** What the bytes actually are. A wrong type here is a tile that never draws. */
    static String sniffMime(byte[] b) {
        if (b.length < 4) return null;
        int b0 = b[0] & 0xff, b1 = b[1] & 0xff, b2 = b[2] & 0xff, b3 = b[3] & 0xff;
        if (b0 == 0x89 && b1 == 0x50 && b2 == 0x4e && b3 == 0x47) return "image/png";
        if (b0 == 0xff && b1 == 0xd8) return "image/jpeg";
        if (b0 == 0x47 && b1 == 0x49 && b2 == 0x46) return "image/gif";
        if (b0 == 0x42 && b1 == 0x4d) return "image/bmp";
        if (b0 == 0x52 && b1 == 0x49 && b2 == 0x46 && b3 == 0x46 && b.length > 11
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        String head = new String(b, 0, Math.min(b.length, 300), java.nio.charset.StandardCharsets.UTF_8)
                .trim().toLowerCase();
        if (head.startsWith("<?xml") || head.startsWith("<svg") || head.contains("<svg")) return "image/svg+xml";
        return null;
    }

    private void emitSimple(String type) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", type);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void emitVolume(int volume, boolean muted) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "volume");
            o.put("volume", volume);
            o.put("muted", muted);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void emitApp(String appId) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "app");
            o.put("app", appId);
            emit(o);
        } catch (Exception ignored) { }
    }
}
