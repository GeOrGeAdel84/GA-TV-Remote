package ga.tvremote;

import java.net.DatagramPacket;
import java.net.InetAddress;
import java.net.MulticastSocket;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** SSDP discovery: finds LG webOS, Samsung Tizen and DIAL-capable screens on the LAN. */
public class Ssdp {

    public static class Device {
        public String ip = "";
        public String name = "";
        public String model = "";
        public String brand = "";
        public String manufacturer = "";
        public String mono = "";
        public String server = "";
        public String usn = "";
        public String serial = "";
        public String modelNumber = "";
        public String udn = "";
        public String mac = "";
        /** every SSDP search target this device answered, so the list can show why it was typed */
        public final List<String> services = new ArrayList<>();
    }

    private static final String[] TARGETS = {
        "urn:lge-com:service:webos-second-screen:1",
        "urn:samsung.com:device:RemoteControlReceiver:1",
        "urn:dial-multiscreen-org:service:dial:1",
        "urn:schemas-upnp-org:device:MediaRenderer:1"
    };

    public static List<Device> discover(int timeoutMs) {
        Map<String, Device> byIp = new LinkedHashMap<>();
        MulticastSocket sock = null;
        try {
            sock = new MulticastSocket(0);
            sock.setTimeToLive(4);
            sock.setSoTimeout(600);
            InetAddress group = InetAddress.getByName("239.255.255.250");

            for (int round = 0; round < 3; round++) {
                for (String st : TARGETS) {
                    String msg = "M-SEARCH * HTTP/1.1\r\n"
                            + "HOST: 239.255.255.250:1900\r\n"
                            + "MAN: \"ssdp:discover\"\r\n"
                            + "MX: 2\r\n"
                            + "ST: " + st + "\r\n\r\n";
                    byte[] b = msg.getBytes("UTF-8");
                    sock.send(new DatagramPacket(b, b.length, group, 1900));
                }
                long until = System.currentTimeMillis() + 350;
                while (System.currentTimeMillis() < until) {
                    readOne(sock, byIp, 220);
                }
            }
            long deadline = System.currentTimeMillis() + timeoutMs;
            while (System.currentTimeMillis() < deadline) {
                readOne(sock, byIp, 400);
            }
        } catch (Exception ignored) {
        } finally {
            if (sock != null) sock.close();
        }
        List<Device> out = new ArrayList<>(byIp.values());
        for (Device d : out) enrich(d);
        return out;
    }

    private static void readOne(MulticastSocket sock, Map<String, Device> byIp, int timeout) {
        try {
            sock.setSoTimeout(timeout);
            byte[] buf = new byte[4096];
            DatagramPacket p = new DatagramPacket(buf, buf.length);
            sock.receive(p);
            String text = new String(p.getData(), 0, p.getLength(), "UTF-8");
            String ip = p.getAddress().getHostAddress();
            Map<String, String> h = headers(text);
            String st = lower(h.get("st"));
            String server = h.get("server") == null ? "" : h.get("server");
            String usn = h.get("usn") == null ? "" : h.get("usn");
            Device d = byIp.get(ip);
            if (d == null) {
                d = new Device();
                d.ip = ip;
                byIp.put(ip, d);
            }
            if (!st.isEmpty() && !d.services.contains(st)) d.services.add(st);
            if (d.server.isEmpty()) d.server = server;
            if (d.usn.isEmpty()) d.usn = usn;
            if (st.contains("webos-second-screen") || server.toLowerCase().contains("webos")
                    || usn.toLowerCase().contains("lge")) {
                d.brand = "lg";
            } else if (st.contains("samsung") || usn.toLowerCase().contains("samsung")
                    || server.toLowerCase().contains("samsung")) {
                if (d.brand.isEmpty() || d.brand.equals("dial")) d.brand = "samsung";
            } else if (st.contains("dial") && d.brand.isEmpty()) {
                d.brand = "dial";
            }
            String location = h.get("location");
            if (location != null && !location.isEmpty()) d.model = location;
        } catch (Exception ignored) { }
    }

    /** Short, readable name for an SSDP search target: the service a device advertised. */
    public static String serviceLabel(String st) {
        String l = st == null ? "" : st.toLowerCase();
        if (l.contains("webos-second-screen")) return "webOS second screen";
        if (l.contains("samsung.com:device:remotecontrolreceiver")) return "Samsung remote";
        if (l.contains("dial-multiscreen")) return "DIAL";
        if (l.contains("mediarenderer")) return "MediaRenderer";
        if (l.contains("mediaserver")) return "MediaServer";
        if (l.contains("basic:1")) return "UPnP";
        String[] parts = l.replace("urn:", "").split(":");
        if (parts.length >= 3) return parts[parts.length - 2];
        return l.isEmpty() ? "" : l;
    }

    private static Map<String, String> headers(String text) {
        Map<String, String> m = new LinkedHashMap<>();
        String[] lines = text.split("\r?\n");
        for (int i = 1; i < lines.length; i++) {
            int c = lines[i].indexOf(':');
            if (c > 0) m.put(lines[i].substring(0, c).trim().toLowerCase(), lines[i].substring(c + 1).trim());
        }
        return m;
    }

    private static String lower(String s) { return s == null ? "" : s.toLowerCase(); }

    private static final Pattern FRIENDLY = Pattern.compile("<friendlyName>(.*?)</friendlyName>", Pattern.DOTALL);
    private static final Pattern MODEL = Pattern.compile("<modelName>(.*?)</modelName>", Pattern.DOTALL);
    private static final Pattern MANUF = Pattern.compile("<manufacturer>(.*?)</manufacturer>", Pattern.DOTALL);
    private static final Pattern MODELNO = Pattern.compile("<modelNumber>(.*?)</modelNumber>", Pattern.DOTALL);
    private static final Pattern SERIAL = Pattern.compile("<serialNumber>(.*?)</serialNumber>", Pattern.DOTALL);
    private static final Pattern UDN = Pattern.compile("<UDN>(.*?)</UDN>", Pattern.DOTALL);
    private static final Pattern WIFIMAC = Pattern.compile("<wifiMac>(.*?)</wifiMac>", Pattern.DOTALL);
    private static final Pattern DEVICEMAC = Pattern.compile("<deviceMac>(.*?)</deviceMac>", Pattern.DOTALL);
    private static final Pattern MACADDR = Pattern.compile("<(?:sec:)?[mM]acAddress>(.*?)</(?:sec:)?[mM]acAddress>", Pattern.DOTALL);

    /**
     * One MAC format everywhere: uppercase, colon separated. It is the TV's own identity, so a saved
     * set can be found again after DHCP hands it a different address.
     */
    public static String normalizeMac(String raw) {
        if (raw == null) return "";
        String hex = raw.toUpperCase(java.util.Locale.US).replaceAll("[^0-9A-F]", "");
        if (hex.length() != 12) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 12; i += 2) {
            if (sb.length() > 0) sb.append(':');
            sb.append(hex, i, i + 2);
        }
        return sb.toString();
    }

    /** Read the device description so the list shows a real name and model. */
    private static void enrich(Device d) {
        String loc = d.model;
        if (loc == null || !loc.startsWith("http")) {
            if ("lg".equals(d.brand)) d.name = d.name.isEmpty() ? "LG webOS TV" : d.name;
            if ("samsung".equals(d.brand)) d.name = d.name.isEmpty() ? "Samsung TV" : d.name;
        } else {
            try {
                String xml = Http.get(loc, 2500);
                d.name = first(FRIENDLY, xml);
                String model = first(MODEL, xml);
                String manRaw = first(MANUF, xml);
                d.manufacturer = manRaw;
                String man = manRaw.toLowerCase();
                d.modelNumber = first(MODELNO, xml);
                d.serial = first(SERIAL, xml);
                d.udn = first(UDN, xml);
                String mac = first(WIFIMAC, xml);
                if (mac.isEmpty()) mac = first(DEVICEMAC, xml);
                if (mac.isEmpty()) mac = first(MACADDR, xml);
                d.mac = normalizeMac(mac);
                if (!model.isEmpty()) d.model = model;
                if (d.brand.isEmpty()) {
                    if (man.contains("lg")) d.brand = "lg";
                    else if (man.contains("samsung")) d.brand = "samsung";
                }
            } catch (Exception e) {
                if (d.model != null && d.model.startsWith("http")) d.model = "";
            }
        }
        if (d.name.isEmpty()) {
            if ("lg".equals(d.brand)) d.name = "LG webOS TV";
            else if ("samsung".equals(d.brand)) d.name = "Samsung TV";
            else d.name = d.ip;
        }
        d.mono = "lg".equals(d.brand) ? "LG" : "samsung".equals(d.brand) ? "SS" : "TV";
        if (d.model != null && d.model.startsWith("http")) d.model = "";
    }

    private static String first(Pattern p, String s) {
        Matcher m = p.matcher(s);
        return m.find() ? m.group(1).trim() : "";
    }
}
