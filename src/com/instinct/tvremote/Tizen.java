package com.instinct.tvremote;

import android.util.Base64;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Samsung Tizen client: WebSocket on 8001 (2016-17) or 8002 (2018+), token kept after the allow prompt. */
public class Tizen {

    public interface Cb {
        void prompt();
        void paired(String token);
        void ready();
        void error(String message);
        void closed();
        void apps(List<Ssap.AppEntry> list);
    }

    private final String host;
    private String token;
    private final Cb cb;
    private Ws ws;
    private volatile boolean ready;
    private String modelName = "";
    private String mac = "";

    public Tizen(String host, String token, Cb cb) {
        this.host = host;
        this.token = token == null ? "" : token;
        this.cb = cb;
    }

    public String token() { return token; }
    public String modelName() { return modelName; }
    public String mac() { return mac; }
    public boolean isReady() { return ready; }

    public void connect() {
        new Thread(() -> {
            String name = Base64.encodeToString("Instinct Remote".getBytes(), Base64.NO_WRAP);
            String[][] tries = {
                {"ws", "8001", ""},
                {"wss", "8002", token.isEmpty() ? "" : "&token=" + token}
            };
            Exception last = null;
            for (String[] t : tries) {
                try {
                    boolean secure = "wss".equals(t[0]);
                    String path = "/api/v2/channels/samsung.remote.control?name=" + name + t[2];
                    ws = new Ws(host, Integer.parseInt(t[1]), path, secure, listener());
                    ws.connect();
                    return;
                } catch (Exception e) {
                    last = e;
                }
            }
            cb.error(last == null ? "connect failed" : String.valueOf(last.getMessage()));
        }, "tizen-connect").start();
    }

    private Ws.Listener listener() {
        return new Ws.Listener() {
            public void onOpen() { }
            public void onMessage(String text) { handle(text); }
            public void onClose(String reason) { ready = false; cb.closed(); }
        };
    }

    private void handle(String text) {
        try {
            JSONObject o = new JSONObject(text);
            String event = o.optString("event", "");
            if ("ms.channel.connect".equals(event)) {
                JSONObject data = o.optJSONObject("data");
                if (data != null) {
                    String tk = data.optString("token", "");
                    if (!tk.isEmpty()) token = tk;
                    JSONObject dev = data.optJSONObject("device");
                    if (dev != null) {
                        modelName = dev.optString("modelName", dev.optString("name", ""));
                        String m = dev.optString("wifiMac", "");
                        if (!m.isEmpty()) mac = Ssap.normalizeMac(m);
                    }
                }
                ready = true;
                cb.paired(token);
                cb.ready();
            } else if ("ms.channel.unauthorized".equals(event)) {
                cb.error("unauthorized");
            } else if ("ms.channel.timeOut".equals(event)) {
                cb.error("timeout");
            } else if ("ed.installedApp.get".equals(event)) {
                JSONObject data = o.optJSONObject("data");
                List<Ssap.AppEntry> list = new ArrayList<>();
                JSONArray arr = data == null ? null : data.optJSONArray("data");
                if (arr != null) {
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject a = arr.optJSONObject(i);
                        if (a == null) continue;
                        String id = a.optString("appId", "");
                        String title = a.optString("name", id);
                        if (id.isEmpty()) continue;
                        list.add(new Ssap.AppEntry(id, title, ""));
                    }
                }
                cb.apps(list);
            }
        } catch (Exception ignored) { }
    }

    public void key(String keyName) {
        if (ws == null) return;
        try {
            JSONObject params = new JSONObject();
            params.put("Cmd", "Click");
            params.put("DataOfCmd", keyName);
            params.put("Option", "false");
            params.put("TypeOfRemote", "SendRemoteKey");
            JSONObject m = new JSONObject();
            m.put("method", "ms.remote.control");
            m.put("params", params);
            ws.send(m.toString());
        } catch (Exception ignored) { }
    }

    public void powerOff() { key("KEY_POWER"); }

    public void fetchApps() {
        new Thread(() -> {
            try {
                JSONObject params = new JSONObject();
                params.put("event", "ed.installedApp.get");
                params.put("to", "host");
                JSONObject m = new JSONObject();
                m.put("method", "ms.channel.emit");
                m.put("params", params);
                if (ws != null) ws.send(m.toString());
            } catch (Exception ignored) { }
        }, "tizen-apps").start();
    }

    public boolean launch(String appId) {
        try {
            JSONObject data = new JSONObject();
            data.put("appId", appId);
            data.put("action_type", "DEEP_LINK");
            data.put("metaTag", "");
            JSONObject params = new JSONObject();
            params.put("event", "ed.apps.launch");
            params.put("to", "host");
            params.put("data", data);
            JSONObject m = new JSONObject();
            m.put("method", "ms.channel.emit");
            m.put("params", params);
            if (ws != null) ws.send(m.toString());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public void close() { if (ws != null) ws.close(); ready = false; }

    /** Device info is served unauthenticated on 8001: model, name and the Wi-Fi MAC. */
    public void readInfo() {
        new Thread(() -> {
            try {
                String body = Http.get("http://" + host + ":8001/api/v2/", 4000);
                JSONObject o = new JSONObject(body);
                JSONObject device = o.optJSONObject("device");
                if (device != null) {
                    modelName = device.optString("modelName", device.optString("name", modelName));
                    String m = device.optString("wifiMac", "");
                    if (!m.isEmpty()) mac = Ssap.normalizeMac(m);
                }
            } catch (Exception ignored) { }
        }, "tizen-info").start();
    }
}
