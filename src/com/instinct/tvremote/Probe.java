package com.instinct.tvremote;

import java.io.BufferedReader;
import java.io.FileReader;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * Reads what a TV on the network reports about itself, without pairing.
 * Everything here is best effort: a field that the device does not answer stays empty.
 */
public class Probe {

    public static class Info {
        public String model = "";
        public String serial = "";
        public String version = "";
        public String os = "";
        public String mac = "";
        public String name = "";
        public String extra = "";
    }

    /** LG webOS answers getSystemInfo / getCurrentSWInformation before registration on most firmware. */
    public static Info lg(String ip) {
        Info info = new Info();
        for (boolean tls : new boolean[]{true, false}) {
            Ws ws = null;
            try {
                final CountDownLatch done = new CountDownLatch(1);
                final JSONObject sys = new JSONObject();
                final JSONObject sw = new JSONObject();
                ws = new Ws(ip, tls ? 3001 : 3000, "/", tls, new Ws.Listener() {
                    public void onOpen() { }
                    public void onMessage(String text) {
                        try {
                            JSONObject o = new JSONObject(text);
                            JSONObject p = o.optJSONObject("payload");
                            if (p == null) return;
                            if (p.has("modelName") || p.has("serialNumber")) {
                                sys.put("p", p);
                            } else if (p.has("product_name") || p.has("major_ver")) {
                                sw.put("p", p);
                                done.countDown();
                            }
                        } catch (Exception ignored) { }
                    }
                    public void onClose(String reason) { done.countDown(); }
                });
                ws.connect();
                ws.send("{\"type\":\"request\",\"id\":\"1\",\"uri\":\"ssap://system/getSystemInfo\"}");
                ws.send("{\"type\":\"request\",\"id\":\"2\",\"uri\":\"ssap://com.webos.service.update/getCurrentSWInformation\"}");
                done.await(2600, TimeUnit.MILLISECONDS);
                JSONObject s1 = sys.optJSONObject("p");
                if (s1 != null) {
                    info.model = s1.optString("modelName", "");
                    info.serial = s1.optString("serialNumber", "");
                }
                JSONObject s2 = sw.optJSONObject("p");
                if (s2 != null) {
                    if (info.model.isEmpty()) info.model = s2.optString("model_name", "");
                    String maj = s2.optString("major_ver", "");
                    String min = s2.optString("minor_ver", "");
                    if (!maj.isEmpty()) info.version = maj + (min.isEmpty() ? "" : "." + min);
                    String prod = s2.optString("product_name", "");
                    if (!prod.isEmpty()) info.os = prod;
                }
                if (!info.model.isEmpty() || !info.version.isEmpty()) break;
            } catch (Exception ignored) {
            } finally {
                if (ws != null) ws.close();
            }
        }
        info.mac = arp(ip);
        return info;
    }

    /** Samsung answers /api/v2/ without a token: name, model, Wi-Fi MAC, power state. */
    public static Info samsung(String ip) {
        Info info = new Info();
        try {
            String body = Http.get("http://" + ip + ":8001/api/v2/", 3500);
            JSONObject o = new JSONObject(body);
            JSONObject d = o.optJSONObject("device");
            if (d != null) {
                info.name = d.optString("name", "");
                info.model = d.optString("modelName", "");
                String mac = d.optString("wifiMac", "");
                if (!mac.isEmpty()) info.mac = Ssap.normalizeMac(mac);
                info.os = d.optString("OS", "");
                String power = d.optString("PowerState", "");
                if (!power.isEmpty()) info.extra = power;
            }
        } catch (Exception ignored) { }
        if (info.mac.isEmpty()) info.mac = arp(ip);
        return info;
    }

    private static final Pattern ARP_LINE = Pattern.compile(
            "^\\s*(\\d+\\.\\d+\\.\\d+\\.\\d+)\\s+0x[0-9a-fA-F]+\\s+0x[0-9a-fA-F]+\\s+([0-9a-fA-F:]{17})");

    /** The neighbour table, when this Android build still exposes it. Empty when it does not. */
    public static String arp(String ip) {
        try {
            BufferedReader r = new BufferedReader(new FileReader("/proc/net/arp"));
            String line;
            while ((line = r.readLine()) != null) {
                Matcher m = ARP_LINE.matcher(line);
                if (m.find() && m.group(1).equals(ip)) {
                    r.close();
                    String mac = Ssap.normalizeMac(m.group(2));
                    if (!mac.isEmpty() && !"00:00:00:00:00:00".equals(mac)) return mac;
                    return "";
                }
            }
            r.close();
        } catch (Exception ignored) { }
        return "";
    }
}
