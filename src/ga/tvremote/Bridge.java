package ga.tvremote;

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
    /**
     * Icons are slow and optional. One thread, one connection at a time: the TV serves its app row
     * and its icon files from the same web server that carries the remote's socket, so icon work
     * must never look like a burst.
     */
    private final ExecutorService iconPool = Executors.newSingleThreadExecutor();
    /** Icon URLs that already failed on this TV, so a reconnect does not hammer the set again. */
    private final java.util.Set<String> iconFailed =
        java.util.Collections.synchronizedSet(new java.util.HashSet<String>());
    /** Bumped on every connect and every disconnect; icon work from a dead session stops at once. */
    private volatile int iconEpoch = 0;

    /** Everything the log screen shows, stamped as it happens. */
    private final java.util.ArrayDeque<String> logLines = new java.util.ArrayDeque<String>();
    private static final int LOG_MAX = 400;

    private static final int ICON_GAP_MS = 180;
    /** One retry pass per icon, then a second: a bad app must not end the row. */
    private static final int ICON_TRIES = 3;
    private static final int ICON_RETRY_MS = 450;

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
            case "log": return logJson();
            case "copyLog": copyLog(); return "ok";
            case "clearLog": clearLog(); return "ok";
            case "portScan": doPortScan(a.optString("host"), a.optInt("from"), a.optInt("to")); return "ok";
            case "findByMac": doFindByMac(a.optString("mac")); return "ok";
            case "netScan": doNetScan(a.optString("prefix", "")); return "ok";
            case "connectAll": connectAll(); return "ok";
            case "refreshIcons": refreshIcons(a.optString("id")); return "ok";
            case "netScanCancel": cancelNetScan(); return "ok";
            case "netInfo": return netInfo();
            case "portScanCancel": cancelPortScan(); return "ok";
            case "shareLog": shareLog(); return "ok";
            case "phoneModel": return android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL;
            case "build": return buildInfo();
            case "devices": return store.all();
            case "saveDevice": store.upsert(a.optJSONObject("device")); return "ok";
            case "deleteDevice": remove(a.optString("id")); return "ok";
            case "scan": doScan(); return "ok";
            case "pair": doPair(a.optJSONObject("device")); return "ok";
            case "connect": doConnect(a.optString("id")); return "ok";
            case "disconnect": disconnect(a.optString("id"), a.optString("why", "user")); return "ok";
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
                    return pi.versionName;
                } catch (Exception e) { return ""; }
            }
            case "overlayState": return android.provider.Settings.canDrawOverlays(act) ? "yes" : "no";
            case "requestOverlay": requestOverlay(); return "ok";
            case "volume": doVolume(a.optString("id")); return "ok";
            case "exitApp": act.runOnUiThread(() -> act.finish()); return "ok";
            default: return "";
        }
    }

    /** One diagnostic line: what was tried, what came back, and when. */
    public void log(String line) {
        if (line == null || line.isEmpty()) return;
        String stamped = new java.text.SimpleDateFormat("HH:mm:ss", java.util.Locale.US)
            .format(new java.util.Date()) + "  " + line;
        synchronized (logLines) {
            logLines.addLast(stamped);
            while (logLines.size() > LOG_MAX) logLines.removeFirst();
        }
        try {
            JSONObject o = new JSONObject();
            o.put("t", "log");
            o.put("line", stamped);
            emit(o);
        } catch (Exception ignored) { }
    }

    /** Empty the buffer and leave one fresh line, so a clean test starts from a known point. */
    private void clearLog() {
        synchronized (logLines) {
            logLines.clear();
        }
        log("log cleared");
    }

    private String logJson() {
        JSONArray arr = new JSONArray();
        synchronized (logLines) {
            for (String l : logLines) arr.put(l);
        }
        return arr.toString();
    }

    /** Header plus every line, as plain text, for copy and for sharing. */
    private String logText() {
        StringBuilder sb = new StringBuilder("GA TV Remote - diagnostic log\n");
        try {
            android.content.pm.PackageInfo pi =
                act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
            sb.append("app ").append(pi.versionName).append('\n');
        } catch (Exception ignored) { }
        sb.append("phone ").append(android.os.Build.MANUFACTURER).append(' ').append(android.os.Build.MODEL)
          .append(" - Android ").append(android.os.Build.VERSION.RELEASE).append('\n');
        sb.append("time ").append(new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", java.util.Locale.US)
            .format(new java.util.Date())).append("\n\n");
        synchronized (logLines) {
            for (String l : logLines) sb.append(l).append('\n');
        }
        return sb.toString();
    }

    private void copyLog() {
        final String text = logText();
        act.runOnUiThread(() -> {
            try {
                android.content.ClipboardManager cm = (android.content.ClipboardManager)
                    act.getSystemService(android.content.Context.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(android.content.ClipData.newPlainText("GA TV Remote log", text));
                toast(act.getString(R.string.log_copied));
            } catch (Exception ignored) { }
        });
    }

    private void shareLog() {
        final String text = logText();
        act.runOnUiThread(() -> {
            try {
                android.content.Intent i = new android.content.Intent(android.content.Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(android.content.Intent.EXTRA_SUBJECT, "GA TV Remote - diagnostic log");
                i.putExtra(android.content.Intent.EXTRA_TEXT, text);
                act.startActivity(android.content.Intent.createChooser(i, act.getString(R.string.log_share)));
            } catch (Exception ignored) { }
        });
    }

    /**
     * Find a TV by its own identity instead of its address: the MAC survives DHCP moving it.
     * Discovery answers with the address it has right now, or says nothing answered.
     */
    private void doFindByMac(final String macRaw) {
        final String want = Ssdp.normalizeMac(macRaw);
        if (want.isEmpty()) { err("bad mac"); return; }
        pool.execute(() -> {
            log("find by mac " + want);
            try {
                java.util.List<Ssdp.Device> list = Ssdp.discover(3500);
                for (Ssdp.Device d : list) {
                    String got = Ssdp.normalizeMac(d.mac);
                    if (!got.isEmpty() && got.equals(want)) {
                        log("mac " + want + " is at " + d.ip + " now");
                        emitFound(d);
                        try {
                            JSONObject o = new JSONObject();
                            o.put("t", "macFound");
                            o.put("mac", want);
                            o.put("ip", d.ip);
                            o.put("name", d.name);
                            o.put("model", d.model);
                            o.put("brand", d.brand);
                            emit(o);
                        } catch (Exception ignored) { }
                        return;
                    }
                }
                log("mac " + want + ": nothing answered");
                try {
                    JSONObject o = new JSONObject();
                    o.put("t", "macNotFound");
                    o.put("mac", want);
                    emit(o);
                } catch (Exception ignored) { }
            } catch (Exception e) {
                log("find by mac failed :: " + e.getMessage());
                try {
                    JSONObject o = new JSONObject();
                    o.put("t", "macNotFound");
                    o.put("mac", want);
                    emit(o);
                } catch (Exception ignored) { }
            }
        });
    }

    /** Bring every saved TV up in the background, so switching to one is instant and never re-pairs. */
    private void connectAll() {
        JSONArray a = store.array();
        for (int i = 0; i < a.length(); i++) {
            JSONObject dev = a.optJSONObject(i);
            if (dev == null) continue;
            final String id = dev.optString("id");
            String proto = dev.optString("proto", "webos");
            if ("webos".equals(proto)) {
                Ssap c = ssap.get(id);
                if (c != null && (c.isReady() || c.isConnecting())) continue;
                doPair(dev);
            } else if ("tizen".equals(proto)) {
                Tizen t = tizen.get(id);
                if (t != null) continue;
                doConnect(id);
            }
        }
    }

    /* ---------- the whole local network, so he can judge discovery itself ---------- */

    private volatile NetScan netScan;

    /** This phone's own /24, and the router's address, from the Wi-Fi lease. */
    private String[] localNet() {
        try {
            android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager)
                act.getApplicationContext().getSystemService(android.content.Context.WIFI_SERVICE);
            android.net.DhcpInfo info = wm.getDhcpInfo();
            String ip = quad(info.ipAddress);
            String gw = quad(info.gateway);
            String prefix = ip.isEmpty() ? "" : ip.substring(0, ip.lastIndexOf('.'));
            return new String[]{prefix, gw, ip};
        } catch (Exception e) {
            return new String[]{"", "", ""};
        }
    }

    private static String quad(int v) {
        return (v & 0xff) + "." + ((v >> 8) & 0xff) + "." + ((v >> 16) & 0xff) + "." + ((v >> 24) & 0xff);
    }

    private String netInfo() {
        String[] n = localNet();
        try {
            JSONObject o = new JSONObject();
            o.put("prefix", n[0]);
            o.put("gateway", n[1]);
            o.put("ip", n[2]);
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    private void doNetScan(String prefixArg) {
        cancelNetScan();
        String[] local = localNet();
        String prefix = prefixArg == null ? "" : prefixArg.trim();
        if (prefix.endsWith(".")) prefix = prefix.substring(0, prefix.length() - 1);
        if (!prefix.matches("^\\d{1,3}(\\.\\d{1,3}){2}$")) {
            prefix = local[0];
            if (prefix.isEmpty()) {
                // no Wi-Fi lease to read: fall back to the address of a saved TV
                org.json.JSONArray saved = store.array();
                for (int i = 0; i < saved.length(); i++) {
                    String ip = saved.optJSONObject(i) == null ? "" : saved.optJSONObject(i).optString("ip", "");
                    int cut = ip.lastIndexOf('.');
                    if (cut > 0) { prefix = ip.substring(0, cut); break; }
                }
            }
        }
        final String gw = local[1];
        if (prefix.isEmpty()) { err("no subnet"); return; }
        java.util.List<NetScan.Saved> savedList = new java.util.ArrayList<NetScan.Saved>();
        try {
            org.json.JSONArray arr0 = store.array();
            for (int i = 0; i < arr0.length(); i++) {
                org.json.JSONObject d = arr0.optJSONObject(i);
                if (d == null) continue;
                NetScan.Saved sv = new NetScan.Saved();
                sv.id = d.optString("id", "");
                sv.name = d.optString("name", d.optString("model", ""));
                sv.ip = d.optString("ip", "");
                sv.mac = d.optString("mac", "");
                sv.brand = d.optString("brand", "");
                sv.model = d.optString("model", "");
                savedList.add(sv);
            }
        } catch (Exception ignored) { }

        Oui.load(act);
        final NetScan ns = new NetScan(prefix, gw, savedList, new NetScan.Cb() {
            public void update(int done, int total, java.util.List<NetScan.Host> hosts, boolean running, String reason) {
                try {
                    JSONObject o = new JSONObject();
                    o.put("t", "netScan");
                    o.put("prefix", "");
                    o.put("done", done);
                    o.put("total", total);
                    o.put("running", running);
                    o.put("reason", reason == null ? "" : reason);
                    JSONArray arr = new JSONArray();
                    int ans = 0, ref = 0;
                    for (NetScan.Host h : hosts) {
                        JSONObject j = new JSONObject();
                        j.put("ip", h.ip);
                        j.put("name", h.name);
                        j.put("kind", h.kind);
                        JSONArray ps = new JSONArray();
                        for (Integer p : h.ports) ps.put(p.intValue());
                        j.put("ports", ps);
                        j.put("answered", h.answered);
                        j.put("refused", h.refused);
                        j.put("brand", h.brand == null ? "" : h.brand);
                        j.put("model", h.model == null ? "" : h.model);
                        j.put("hostname", h.hostname == null ? "" : h.hostname);
                        j.put("mac", h.mac == null ? "" : h.mac);
                        j.put("savedId", h.savedId == null ? "" : h.savedId);
                        j.put("savedName", h.savedName == null ? "" : h.savedName);
                        j.put("mdnsName", h.mdnsName == null ? "" : h.mdnsName);
                        j.put("mdnsService", h.mdnsService == null ? "" : h.mdnsService);
                        j.put("brandKnown", h.brandKnown);
                        j.put("why", h.why == null ? "" : h.why);
                        JSONArray ev = new JSONArray();
                        for (String e : h.evidence) ev.put(e);
                        j.put("evidence", ev);
                        arr.put(j);
                        if (h.answered) ans++;
                        else if (h.refused) ref++;
                    }
                    o.put("hosts", arr);
                    o.put("answered", ans);
                    o.put("refused", ref);
                    emit(o);
                } catch (Exception ignored) { }
            }
            public void log(String line) { Bridge.this.log(line); }
        });
        netScan = ns;
        pool.execute(new Runnable() {
            public void run() {
                try { ns.setMdns(Mdns.discover(act, 3000)); } catch (Exception ignored) { }
                ns.start();
            }
        });
    }

    private void cancelNetScan() {
        NetScan ns = netScan;
        if (ns != null) ns.cancel();
        netScan = null;
    }

    /* ---------- port scan: which ports on this host accept a connection ---------- */

    private volatile PortScan scan;

    private void doPortScan(final String host, final int from, final int to) {
        if (host == null || host.trim().isEmpty()) { err("no host"); return; }
        cancelPortScan();
        final PortScan ps = new PortScan(host, from, to, new PortScan.Cb() {
            public void update(int done, int total, java.util.List<Integer> open, boolean running, String reason) {
                try {
                    JSONObject o = new JSONObject();
                    o.put("t", "portScan");
                    o.put("host", host);
                    o.put("done", done);
                    o.put("total", total);
                    JSONArray arr = new JSONArray();
                    for (Integer p : open) arr.put(p.intValue());
                    o.put("open", arr);
                    o.put("running", running);
                    o.put("reason", reason == null ? "" : reason);
                    emit(o);
                } catch (Exception ignored) { }
            }
            public void log(String line) { Bridge.this.log(line); }
        });
        scan = ps;
        pool.execute(new Runnable() { public void run() { ps.start(); } });
    }

    private void cancelPortScan() {
        PortScan ps = scan;
        if (ps != null) ps.cancel();
        scan = null;
    }

    private void toast(final String message) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "toast");
            o.put("message", message);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void emit(JSONObject o) {
        final String js = "window.onNative(" + JSONObject.quote(o.toString()) + ")";
        act.runOnUiThread(() -> {
            try { web.evaluateJavascript(js, null); } catch (Exception ignored) { }
        });
    }

    private void err(String message) { errFor("", message); }

    private void errFor(String id, String message) { errForKind(id, "", message); }

    /**
     * The screen is told what kind of failure this was, so it can say something a person can act on
     * instead of printing the exception. The message itself is the technical summary and belongs in
     * the diagnostic log only.
     */
    private void errForKind(String id, String kind, String message) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "pairError");
            o.put("kind", kind == null ? "" : kind);
            o.put("message", message == null ? "" : message);
            if (id != null && !id.isEmpty()) o.put("id", id);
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
                log("discover: " + list.size() + " answer(s)");
                for (Ssdp.Device d : list) {
                    emitFound(d);
                    log("found " + d.name + " - " + d.model + " - " + d.ip
                        + (d.brand == null || d.brand.isEmpty() ? "" : " - " + d.brand));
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

    /**
     * One TV at a time. A set holds a single second-screen client, and a second socket left open
     * to another address is what makes the first one look dead or refuse the next connection.
     */
    private void closeOthers(String keepId) {
        for (String other : new java.util.ArrayList<>(ssap.keySet())) {
            if (other.equals(keepId)) continue;
            Ssap c = ssap.remove(other);
            if (c != null) {
                JSONObject dev = store.byId(other);
                String name = dev == null ? other : dev.optString("name", dev.optString("model", other));
                log("disconnect " + name + " :: switching to another TV");
                try { c.close(); } catch (Exception ignored) { }
            }
            stopPoller(other);
        }
        for (String other : new java.util.ArrayList<>(tizen.keySet())) {
            if (other.equals(keepId)) continue;
            Tizen t = tizen.remove(other);
            if (t != null) {
                JSONObject dev = store.byId(other);
                String name = dev == null ? other : dev.optString("name", dev.optString("model", other));
                log("disconnect " + name + " :: switching to another TV");
                try { t.close(); } catch (Exception ignored) { }
            }
            stopPoller(other);
        }
        iconEpoch++;
    }

    /** Close this TV's socket, stop its pollers and its icon pass, and say so in the log. */
    private void disconnect(String id, String why) {
        if (id == null || id.isEmpty()) return;
        JSONObject dev = store.byId(id);
        String name = dev == null ? id : dev.optString("name", dev.optString("model", id));
        log("disconnect " + name + " :: " + (why == null || why.isEmpty() ? "user" : why));
        Ssap c = ssap.remove(id);
        if (c != null) { try { c.close(); } catch (Exception ignored) { } }
        Tizen t = tizen.remove(id);
        if (t != null) { try { t.close(); } catch (Exception ignored) { } }
        stopPoller(id);
        iconEpoch++;
        emitSimple("disconnected");
    }

    private void stopPoller(String id) {
        Thread p = pollers.remove(id);
        if (p != null) p.interrupt();
    }

    private void emitFound(Ssdp.Device d) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "found");
            JSONObject dev = new JSONObject();
            dev.put("ip", d.ip);
            dev.put("name", d.name);
            dev.put("model", d.model);
            dev.put("brand", d.brand);
            dev.put("mono", d.mono);
            dev.put("serial", d.serial);
            dev.put("mac", d.mac == null ? "" : d.mac);
            dev.put("modelNumber", d.modelNumber);
            o.put("device", dev);
            emit(o);
        } catch (Exception ignored) { }
    }

    /**
     * After a failed connection, look at the network again. A saved address goes stale the moment
     * the router hands the TV a different one, and that should not be a dead end.
     */
    private void rescanAfterFailure() {
        pool.execute(() -> {
            log("rescan after failure");
            try {
                List<Ssdp.Device> list = Ssdp.discover(2500);
                if (list.isEmpty()) {
                    log("rescan: nothing answered");
                    return;
                }
                for (Ssdp.Device d : list) {
                    emitFound(d);
                    log("rescan found " + d.name + " - " + d.model + " - " + d.ip);
                }
            } catch (Exception e) {
                log("rescan failed :: " + e.getMessage());
            }
        });
    }

    private void doPair(JSONObject dev) {
        if (dev == null) { err("no device"); return; }
        final String id = dev.optString("id");
        final String ip = dev.optString("ip");
        final String proto = dev.optString("proto", "webos");
        final boolean firstPair = dev.optString("clientKey", "").isEmpty() && dev.optString("token", "").isEmpty();
        if (ip.isEmpty()) { err("no ip"); return; }

        if ("webos".equals(proto)) {
            if (dev.optBoolean("manual", false)) {
                log("manual entry " + ip + (dev.optInt("port", 0) > 0 ? ":" + dev.optInt("port", 0) : "")
                    + " (typed by hand, not found by discovery)");
            }
            log("open device " + dev.optString("name", "") + " at " + ip + " (" + proto
                + (dev.optInt("port", 0) > 0 ? ", port " + dev.optInt("port", 0) + " set by hand" : ", port auto") + ")");
            // Several TVs stay connected at once; opening one no longer closes another.
            final Ssap[] holder = new Ssap[1];
            Ssap c = new Ssap(ip, dev.optString("clientKey", ""), dev.optInt("port", 0),
                              dev.optString("scheme", ""), new Ssap.Cb() {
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
                    /*
                     * Remember which scheme this set answered on. A 2015 webOS set only speaks plain
                     * ws on 3000; without this every later connect would try wss on 3001 first and
                     * sit there for six seconds before falling back.
                     */
                    try {
                        dev.put("scheme", holder[0] != null && holder[0].isTls() ? "wss" : "ws");
                        store.upsert(dev);
                    } catch (Exception ignored) { }
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "connected");
                        o.put("id", id);
                        emit(o);
                    } catch (Exception ignored) { }
                    startNowPoller(id);
                }
                public void error(String kind, String message) {
                    log("connect failed :: " + message);
                    errForKind(id, kind, message);
                    rescanAfterFailure();
                }
                public void closed() {
                    iconEpoch++;
                    log("disconnected");
                    emitSimple("disconnected", id);
                    rescanAfterFailure();
                }
                public void volume(int volume, boolean muted) { emitVolume(id, volume, muted); }
                public void foreground(String appId) { emitApp(id, appId); }
                public void log(String line) { Bridge.this.log(line); }
                public void probe(String label, String scheme, int attempt, String phase, String detail) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "probe");
                        o.put("id", id);
                        o.put("label", label);
                        o.put("scheme", scheme);
                        o.put("attempt", attempt);
                        o.put("phase", phase);
                        o.put("detail", detail);
                        emit(o);
                    } catch (Exception ignored) { }
                }
                public void unsupported(String uri, String message) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "warn");
                        o.put("uri", uri);
                        o.put("message", message == null ? "" : message);
                        emit(o);
                    } catch (Exception ignored) { }
                }
            });
            holder[0] = c;
            Ssap previous = ssap.put(id, c);
            if (previous != null && previous != c) previous.close();
            iconEpoch++;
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
                public void ready() { emitSimple("connected", id); }
                public void error(String message) { errFor(id, message); }
                public void closed() { emitSimple("disconnected", id); }
                public void apps(List<Ssap.AppEntry> list) { emitApps(id, list); }
            });
            th[0] = t;
            tizen.put(id, t);
            t.readInfo();
            t.connect();
        } else {
            errForKind("", "noprotocol", "no protocol for this brand");
        }
    }

    private void doConnect(String id) {
        JSONObject dev = store.byId(id);
        if (dev == null) { err("unknown device"); return; }
        String ip = dev.optString("ip");
        String proto = dev.optString("proto", "webos");
        if ("webos".equals(proto)) {
            Ssap c = ssap.get(id);
            if (c != null && c.isReady()) { emitSimple("connected", id); return; }
            // An attempt is already in flight: a second one would register the same client-key
            // twice and the TV would drop one of the two, which is what a reconnect loop looks like.
            if (c != null && c.isConnecting()) return;
            doPair(dev);
        } else if ("tizen".equals(proto)) {
            Tizen t = tizen.get(id);
            if (t != null && t.isReady()) { emitSimple("connected", id); return; }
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
            if (v >= 0) emitVolume(id, v, m);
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
                    o.put("icon", cachedIcon(a.icon, ip));
                    arr.put(o);
                } catch (Exception ignored) { }
            }
            try {
                JSONObject o = new JSONObject();
                o.put("t", "apps");
                o.put("id", id);
                o.put("list", arr);
                emit(o);
            } catch (Exception ignored) { }
            final int epoch = iconEpoch;
            final int busyPort = c.socketPort();
            iconPool.execute(() -> fetchIcons(id, apps, ip, busyPort, epoch));
        });
    }

    private void emitApps(String id, List<Ssap.AppEntry> list) {
        JSONObject dev = store.byId(id);
        String ip = dev == null ? "" : dev.optString("ip", "");
        JSONArray arr = new JSONArray();
        for (Ssap.AppEntry a : list) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", a.id);
                o.put("title", a.title);
                o.put("icon", cachedIcon(a.icon, ip));
                arr.put(o);
            } catch (Exception ignored) { }
        }
        try {
            JSONObject o = new JSONObject();
            o.put("t", "apps");
            o.put("id", id);
            o.put("list", arr);
            emit(o);
        } catch (Exception ignored) { }
    }

    /** Fetch every icon again, including the ones that failed before. His own retry button. */
    private void refreshIcons(String id) {
        final JSONObject dev = store.byId(id);
        if (dev == null) return;
        final String ip = dev.optString("ip", "");
        final Ssap c = ssap.get(id);
        if (c == null || !c.isReady()) { log("icons: no live session to fetch them over"); return; }
        synchronized (iconFailed) { iconFailed.clear(); }
        iconEpoch++;
        final int epoch = iconEpoch;
        final int busyPort = c.socketPort();
        log("icons: fetching the missing ones again");
        pool.execute(() -> {
            final List<Ssap.AppEntry> apps = c.fetchApps();
            emitApps(id, apps);
            iconPool.execute(() -> fetchIcons(id, apps, ip, busyPort, epoch));
        });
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
     * The icon pass: one icon at a time, a pause between them, and a hard stop the moment the
     * session it belongs to ends or the socket is no longer up. Three failures in a row mean this
     * TV does not serve icons the way we ask, and the pass gives up rather than keep knocking.
     */
    private void fetchIcons(String id, List<Ssap.AppEntry> apps, String ip, int busyPort, int epoch) {
        int done = 0;
        for (Ssap.AppEntry a : apps) {
            if (epoch != iconEpoch) return;
            if (a.icon == null || a.icon.isEmpty()) continue;
            Ssap live = ssap.get(id);
            if (live != null && !live.isReady()) return;
            synchronized (iconFailed) {
                if (iconFailed.contains(a.icon)) continue;
            }
            String data = "";
            for (int attempt = 1; attempt <= ICON_TRIES && data.isEmpty(); attempt++) {
                if (epoch != iconEpoch) return;
                data = iconData(a.icon, ip, busyPort);
                if (data.isEmpty() && attempt < ICON_TRIES) {
                    try { Thread.sleep(ICON_RETRY_MS * attempt); } catch (InterruptedException e) { return; }
                }
            }
            if (data.isEmpty()) {
                // Remembered only for this pass: the next pass, or his own retry, tries again.
                synchronized (iconFailed) { iconFailed.add(a.icon); }
                log("icon failed after " + ICON_TRIES + " tries :: " + a.title);
            } else {
                done++;
                emitIcon(a.id, data);
            }
            try { Thread.sleep(ICON_GAP_MS); } catch (InterruptedException e) { return; }
        }
        log("icons done: " + done + " fetched of " + apps.size() + " apps");
    }

    private void emitIcon(String appId, String data) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "appsIcon");
            o.put("id", appId);
            o.put("icon", data);
            emit(o);
        } catch (Exception ignored) { }
    }

    /**
     * LG serves app icons from the TV itself, over plain HTTP on 3000 or HTTPS on 3001 with the
     * set's self-signed certificate. The bytes come back as a data URI so the row stays one flat
     * list and the WebView never has to reach the network for a picture.
     */
    private java.io.File iconDir() {
        java.io.File d = new java.io.File(act.getFilesDir(), "icons");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    private String iconKey(String url) {
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-1");
            byte[] h = md.digest(url.getBytes("UTF-8"));
            StringBuilder sb = new StringBuilder();
            for (byte b : h) sb.append(String.format(java.util.Locale.US, "%02x", b));
            return sb.toString();
        } catch (Exception e) {
            return null;
        }
    }

    private String diskIcon(String url) {
        String k = iconKey(url);
        if (k == null) return "";
        java.io.File f = new java.io.File(iconDir(), k);
        if (!f.exists() || f.length() < 8) return "";
        try {
            byte[] b = new byte[(int) f.length()];
            java.io.FileInputStream in = new java.io.FileInputStream(f);
            int n = in.read(b);
            in.close();
            return n > 0 ? new String(b, 0, n, "UTF-8") : "";
        } catch (Exception e) {
            return "";
        }
    }

    private void saveIcon(String url, String data) {
        String k = iconKey(url);
        if (k == null || data == null || data.isEmpty()) return;
        try {
            java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(iconDir(), k));
            out.write(data.getBytes("UTF-8"));
            out.close();
        } catch (Exception ignored) { }
    }

    /** The icon already on the phone, memory first then disk, without touching the TV. */
    private String cachedIcon(String url, String tvIp) {
        if (url == null || url.isEmpty()) return "";
        String u = normalizeIconUrl(url, tvIp);
        if (u.isEmpty()) return "";
        synchronized (iconCache) {
            String hit = iconCache.get(u);
            if (hit != null) return hit;
        }
        String disk = diskIcon(u);
        if (!disk.isEmpty()) {
            synchronized (iconCache) { iconCache.put(u, disk); }
        }
        return disk;
    }

    private String iconData(String url, String tvIp, int busyPort) {
        if (url == null || url.isEmpty()) return "";
        String u = normalizeIconUrl(url, tvIp);
        if (u.isEmpty()) return "";
        synchronized (iconCache) {
            String hit = iconCache.get(u);
            if (hit != null) return hit;
        }
        String disk = diskIcon(u);
        if (!disk.isEmpty()) {
            synchronized (iconCache) { iconCache.put(u, disk); }
            return disk;
        }
        for (String t : iconCandidates(u, busyPort)) {
            try {
                byte[] b = Http.bytes(t, tvIp, 2500);
                if (b == null || b.length < 8 || b.length > 400000) continue;
                String mime = sniffMime(b);
                if (mime == null) continue;
                String data = "data:" + mime + ";base64," + Base64.encodeToString(b, Base64.NO_WRAP);
                synchronized (iconCache) { iconCache.put(u, data); }
                saveIcon(u, data);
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

    /**
     * At most two candidates, and only the two scheme/port pairs a webOS set really serves: plain
     * HTTP on 3000 and HTTPS on 3001. A scheme sent to the wrong port (TLS into the plain listener,
     * or plain HTTP into the TLS one) is not a candidate: the set answers that by dropping
     * connections, and one of those connections is the remote's own socket. The pair whose port
     * carries the live socket is tried last.
     */
    static String[] iconCandidates(String u, int busyPort) {
        // The URL the TV itself handed over comes first: that is the one its firmware serves.
        // The other port is a fallback only, and it is always a matched scheme/port pair.
        java.util.LinkedHashSet<String> set = new java.util.LinkedHashSet<>();
        set.add(u);
        String other = u.startsWith("https://") ? withPort(u, 3000, "http") : withPort(u, 3001, "https");
        if (other != null && !other.isEmpty() && !other.equals(u)) set.add(other);
        return set.toArray(new String[0]);
    }

    private static int portOf(String u) {
        try {
            int p = java.net.URI.create(u).getPort();
            if (p > 0) return p;
        } catch (Exception ignored) { }
        return u.startsWith("https") ? 3001 : 3000;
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

    private void emitSimple(String type) { emitSimple(type, ""); }

    private void emitSimple(String type, String id) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", type);
            if (id != null && !id.isEmpty()) o.put("id", id);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void emitVolume(String id, int volume, boolean muted) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "volume");
            if (id != null && !id.isEmpty()) o.put("id", id);
            o.put("volume", volume);
            o.put("muted", muted);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void emitApp(String id, String appId) {
        try {
            JSONObject o = new JSONObject();
            o.put("t", "app");
            if (id != null && !id.isEmpty()) o.put("id", id);
            o.put("app", appId);
            emit(o);
        } catch (Exception ignored) { }
    }
}
