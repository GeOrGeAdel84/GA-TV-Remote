package ga.tvremote;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;

import java.net.InetAddress;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;

/**
 * mDNS, best effort, for the few service types that carry a model or a friendly name in their TXT
 * record. Nothing here is required: whatever answers is merged into the network rows as extra
 * evidence, and a device that advertises nothing simply has no mDNS line. Discovery is bounded and
 * every call is guarded, so a device or an OEM build that refuses NSD cannot break the sweep.
 */
public class Mdns {

    public static class Info {
        public String name = "";
        public String model = "";
        public String service = "";
    }

    private static final String[] TYPES = {
        "_googlecast._tcp.",
        "_airplay._tcp.",
        "_raop._tcp.",
        "_ipp._tcp.",
        "_printer._tcp.",
        "_companion-link._tcp."
    };

    private static String label(String type) {
        String t = type == null ? "" : type.toLowerCase();
        if (t.contains("googlecast")) return "Cast";
        if (t.contains("airplay")) return "AirPlay";
        if (t.contains("raop")) return "AirPlay audio";
        if (t.contains("ipp") || t.contains("printer")) return "Printer";
        if (t.contains("companion-link")) return "Apple device";
        return "";
    }

    private static String txt(NsdServiceInfo s, String key) {
        try {
            Map<String, byte[]> a = s.getAttributes();
            if (a == null) return "";
            byte[] b = a.get(key);
            return b == null ? "" : new String(b, "UTF-8").trim();
        } catch (Exception e) {
            return "";
        }
    }

    public static Map<String, Info> discover(Context ctx, int windowMs) {
        final Map<String, Info> out = new LinkedHashMap<String, Info>();
        final NsdManager mgr;
        try {
            mgr = (NsdManager) ctx.getSystemService(Context.NSD_SERVICE);
        } catch (Exception e) {
            return out;
        }
        if (mgr == null) return out;

        final LinkedBlockingQueue<NsdServiceInfo> queue = new LinkedBlockingQueue<NsdServiceInfo>();
        final List<NsdManager.DiscoveryListener> listeners = new ArrayList<NsdManager.DiscoveryListener>();

        Thread worker = new Thread(new Runnable() {
            public void run() {
                while (!Thread.currentThread().isInterrupted()) {
                    NsdServiceInfo s;
                    try {
                        s = queue.take();
                    } catch (InterruptedException e) {
                        return;
                    }
                    try {
                        mgr.resolveService(s, new NsdManager.ResolveListener() {
                            public void onResolveFailed(NsdServiceInfo info, int code) { }
                            public void onServiceResolved(NsdServiceInfo info) {
                                try {
                                    InetAddress a = info.getHost();
                                    if (a == null) return;
                                    String ip = a.getHostAddress();
                                    if (ip == null || ip.isEmpty()) return;
                                    Info i = new Info();
                                    i.name = txt(info, "fn");
                                    i.model = txt(info, "md");
                                    if (i.model.isEmpty()) i.model = txt(info, "model");
                                    if (i.model.isEmpty()) i.model = txt(info, "am");
                                    i.service = label(info.getServiceType());
                                    if (i.name.isEmpty() && i.model.isEmpty() && i.service.isEmpty()) return;
                                    synchronized (out) {
                                        Info old = out.get(ip);
                                        if (old == null) {
                                            out.put(ip, i);
                                        } else {
                                            if (old.name.isEmpty()) old.name = i.name;
                                            if (old.model.isEmpty()) old.model = i.model;
                                            if (old.service.isEmpty()) old.service = i.service;
                                        }
                                    }
                                } catch (Exception ignored) { }
                            }
                        });
                    } catch (Exception ignored) { }
                }
            }
        }, "mdns-resolve");
        worker.setDaemon(true);
        worker.start();

        for (final String type : TYPES) {
            try {
                NsdManager.DiscoveryListener l = new NsdManager.DiscoveryListener() {
                    public void onStartDiscoveryFailed(String t, int code) { }
                    public void onStopDiscoveryFailed(String t, int code) { }
                    public void onDiscoveryStarted(String t) { }
                    public void onDiscoveryStopped(String t) { }
                    public void onServiceLost(NsdServiceInfo info) { }
                    public void onServiceFound(NsdServiceInfo info) {
                        try { queue.offer(info); } catch (Exception ignored) { }
                    }
                };
                listeners.add(l);
                mgr.discoverServices(type, NsdManager.PROTOCOL_DNS_SD, l);
            } catch (Exception ignored) { }
        }

        try { Thread.sleep(windowMs); } catch (Exception ignored) { }
        for (NsdManager.DiscoveryListener l : listeners) {
            try { mgr.stopServiceDiscovery(l); } catch (Exception ignored) { }
        }
        worker.interrupt();
        return out;
    }
}
