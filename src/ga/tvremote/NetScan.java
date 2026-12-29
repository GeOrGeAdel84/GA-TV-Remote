package ga.tvremote;

import java.io.BufferedReader;
import java.io.FileReader;
import java.net.ConnectException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Walks every address on the local /24 and reports the hosts that exist, with what each one said
 * about itself. Two kinds of existence are counted separately: a host that accepted a connection on
 * a probe port (answered), and a host that answered with a reset (refused) , the address is alive
 * even though every port it was asked about is shut. A host that only times out is not reported.
 *
 * The type on each row is built from evidence the device itself provides: the SSDP services it
 * advertised, the manufacturer and model in its description, its hostname, the ports that answered,
 * and the MAC from the ARP table. Ports alone never decide a TV: a row whose only evidence is a port
 * says so instead of guessing.
 */
public class NetScan {

    public interface Cb {
        void update(int done, int total, List<Host> hosts, boolean running, String reason);
        void log(String line);
    }

    /** A TV the user already saved: its name wins over anything the network says. */
    public static class Saved {
        public String id = "";
        public String name = "";
        public String ip = "";
        public String mac = "";
        public String brand = "";
        public String model = "";
    }

    public static class Host {
        public String ip = "";
        /** what to show as the name: the saved name, else the advertised name, else the model */
        public String name = "";
        public String kind = "unknown";
        public final List<Integer> ports = new ArrayList<Integer>();
        /** a probe port accepted a connection */
        public boolean answered = false;
        /** a probe port answered with a reset: the address is alive even though nothing is open */
        public boolean refused = false;
        public String brand = "";
        public String model = "";
        public String hostname = "";
        public String mac = "";
        public String savedId = "";
        public String savedName = "";
        /** friendly name and service label from the mDNS TXT record, when the device advertises one */
        public String mdnsName = "";
        public String mdnsService = "";
        /** false when nothing names the maker: the row then says so instead of guessing */
        public boolean brandKnown = false;
        /** code the UI turns into a sentence when the evidence is not enough */
        public String why = "";
        public final List<String> evidence = new ArrayList<String>();
    }

    /* TV ports first: they are the ones worth a slower probe. */
    private static final int[] PROBE_PORTS = {
        3000, 3001, 8001, 8002, 8060, 80, 443, 8080, 8008,
        9100, 631, 445, 3389, 22, 53, 62078, 5555, 9197, 5000
    };
    private static final int THREADS = 32;
    private static final int CONNECT_TIMEOUT_MS = 220;
    private static final int DNS_TIMEOUT_MS = 700;
    private static final long TIME_LIMIT_MS = 90000;

    private final String prefix;
    private final String gateway;
    private final Cb cb;
    private final List<Saved> saved;
    private volatile Map<String, Mdns.Info> mdns;
    private final Map<String, Host> hosts = Collections.synchronizedMap(new LinkedHashMap<String, Host>());
    private final AtomicInteger done = new AtomicInteger();
    private final AtomicBoolean cancelled = new AtomicBoolean(false);
    private final AtomicBoolean silent = new AtomicBoolean(false);
    private final AtomicInteger answered = new AtomicInteger();
    private final AtomicInteger refusedOnly = new AtomicInteger();
    private final long startedAt = System.currentTimeMillis();
    private volatile ExecutorService pool;
    private int total = 254;

    public NetScan(String prefix, String gateway, Cb cb) {
        this(prefix, gateway, new ArrayList<Saved>(), null, cb);
    }

    public NetScan(String prefix, String gateway, List<Saved> saved, Cb cb) {
        this(prefix, gateway, saved, null, cb);
    }

    public NetScan(String prefix, String gateway, List<Saved> saved, Map<String, Mdns.Info> mdns, Cb cb) {
        this.prefix = prefix == null ? "" : prefix.trim();
        this.gateway = gateway == null ? "" : gateway.trim();
        this.saved = saved == null ? new ArrayList<Saved>() : saved;
        this.mdns = mdns;
        this.cb = cb;
    }

    public void start() {
        if (prefix.isEmpty()) {
            cb.update(0, 0, new ArrayList<Host>(), false, "no subnet");
            return;
        }
        cb.log("network sweep " + prefix + ".1-254, gateway " + (gateway.isEmpty() ? "unknown" : gateway));
        cb.update(0, total, new ArrayList<Host>(), true, "");

        // TVs announce themselves: what a set advertises is the strongest evidence there is.
        final Map<String, Ssdp.Device> ssdp = new LinkedHashMap<String, Ssdp.Device>();
        try {
            for (Ssdp.Device d : Ssdp.discover(2500)) {
                if (d.ip != null && !d.ip.isEmpty()) ssdp.put(d.ip, d);
            }
            cb.log("ssdp answered for " + ssdp.size() + " host(s)");
        } catch (Exception e) {
            cb.log("ssdp during sweep failed :: " + e.getMessage());
        }

        pool = Executors.newFixedThreadPool(THREADS);
        for (int i = 1; i <= 254; i++) {
            final String ip = prefix + "." + i;
            pool.execute(new Runnable() {
                public void run() {
                    if (cancelled.get() || silent.get() || System.currentTimeMillis() - startedAt > TIME_LIMIT_MS) {
                        done.incrementAndGet();
                        return;
                    }
                    Host h = probe(ip);
                    if (h != null) {
                        hosts.put(ip, h);
                        if (h.answered) answered.incrementAndGet();
                        else refusedOnly.incrementAndGet();
                    }
                    int d = done.incrementAndGet();
                    if (h != null || d == total || d % 8 == 0) {
                        cb.update(d, total, snapshot(), true, "");
                    }
                    // Nothing at all (no answer, no reset) after the first stretch: the subnet is not there.
                    if (d >= 24 && answered.get() == 0 && refusedOnly.get() == 0) silent.set(true);
                }
            });
        }
        pool.shutdown();
        new Thread(new Runnable() {
            public void run() {
                try { pool.awaitTermination(5, TimeUnit.MINUTES); } catch (Exception ignored) { }
                Map<String, String> arp = arpTable();
                ExecutorService names = Executors.newFixedThreadPool(6);
                List<Future<?>> waits = new ArrayList<Future<?>>();
                for (final Host h : new ArrayList<Host>(hosts.values())) {
                    if (cancelled.get()) break;
                    waits.add(names.submit(new Runnable() {
                        public void run() {
                            h.hostname = lookup(h.ip);
                            String mac = arp.get(h.ip);
                            if (mac != null) h.mac = mac;
                            Mdns.Info mi = mdns == null ? null : mdns.get(h.ip);
                            if (mi != null) {
                                h.mdnsName = mi.name;
                                h.mdnsService = mi.service;
                                if (!mi.model.isEmpty()) h.model = mi.model;
                            }
                            label(h, gateway, ssdp.get(h.ip), savedFor(h, saved), Oui.vendor(h.mac), mi);
                        }
                    }));
                }
                for (Future<?> f : waits) {
                    try { f.get(DNS_TIMEOUT_MS + 600, TimeUnit.MILLISECONDS); } catch (Exception ignored) { }
                }
                names.shutdownNow();
                boolean none = hosts.isEmpty();
                String reason = none ? (silent.get() ? "No response" : "") : "";
                cb.log("network sweep finished: " + answered.get() + " host(s) answered, "
                    + refusedOnly.get() + " exist(s) with every probe port shut, of " + total
                    + (none && silent.get() ? " (nothing answered, subnet unreachable)" : ""));
                cb.update(done.get(), total, snapshot(), false, reason);
            }
        }, "netscan-finish").start();
    }

    /** Extra evidence from mDNS, merged into the rows before the sweep starts. */
    public void setMdns(Map<String, Mdns.Info> m) {
        this.mdns = m;
    }

    public void cancel() {
        cancelled.set(true);
        ExecutorService p = pool;
        if (p != null) p.shutdownNow();
        cb.log("network sweep cancelled after " + done.get() + " of " + total);
    }

    private List<Host> snapshot() {
        List<Host> out = new ArrayList<Host>();
        synchronized (hosts) { out.addAll(hosts.values()); }
        return out;
    }

    /**
     * A host is found when either a probe port accepts a connection (it answered) or a probe port
     * answers with a reset (the address exists, every port is just closed or filtered). A refused
     * connection is proof of a live host: the machine took the packet and said no. A silent timeout
     * is not proof of anything, so a host that only times out stays out of the list.
     */
    private Host probe(String ip) {
        Host h = null;
        for (int port : PROBE_PORTS) {
            if (cancelled.get() || silent.get()) return h;
            Socket s = new Socket();
            try {
                s.connect(new InetSocketAddress(ip, port), CONNECT_TIMEOUT_MS);
                if (h == null) {
                    h = new Host();
                    h.ip = ip;
                }
                h.answered = true;
                h.ports.add(port);
            } catch (ConnectException ce) {
                // ECONNREFUSED: the address is there and the port is shut. Anything else
                // ("No route to host", "unreachable") says nothing about the host.
                if (isRefused(ce)) {
                    if (h == null) {
                        h = new Host();
                        h.ip = ip;
                    }
                    h.refused = true;
                }
            } catch (Exception ignored) {
                // timeout or unreachable: no evidence either way
            } finally {
                try { s.close(); } catch (Exception ignored) { }
            }
        }
        return h;
    }

    static boolean isRefused(Throwable e) {
        for (Throwable t = e; t != null; t = t.getCause()) {
            String m = t.getMessage();
            if (m == null) continue;
            String l = m.toLowerCase(Locale.US);
            if (l.contains("refused") || l.contains("econnrefused")) return true;
        }
        return false;
    }

    /** The ARP table gives a MAC for every address we just talked to: the set's own identity. */
    static Map<String, String> arpTable() {
        Map<String, String> out = new LinkedHashMap<String, String>();
        BufferedReader r = null;
        try {
            r = new BufferedReader(new FileReader("/proc/net/arp"));
            String line;
            while ((line = r.readLine()) != null) {
                String[] f = line.trim().split("\\s+");
                if (f.length < 4 || !f[0].matches("^\\d{1,3}(\\.\\d{1,3}){3}$")) continue;
                if (!"0x2".equalsIgnoreCase(f[2])) continue;      // only complete entries
                String mac = Ssdp.normalizeMac(f[3]);
                if (!mac.isEmpty() && !"00:00:00:00:00:00".equals(mac)) out.put(f[0], mac);
            }
        } catch (Exception ignored) {
        } finally {
            try { if (r != null) r.close(); } catch (Exception ignored) { }
        }
        return out;
    }

    static Saved savedFor(Host h, List<Saved> saved) {
        if (saved == null) return null;
        for (Saved s : saved) {
            if (s.ip != null && s.ip.equals(h.ip)) return s;
        }
        if (h.mac != null && !h.mac.isEmpty()) {
            for (Saved s : saved) {
                if (s.mac != null && s.mac.equalsIgnoreCase(h.mac)) return s;
            }
        }
        return null;
    }

    /**
     * Everything shown on a row, built only from what the host itself said. The saved name wins over
     * any advertised name; the type is set only when the evidence supports it, and when it does not,
     * why carries the reason instead of a bare unknown.
     */
    static void label(Host h, String gateway, Ssdp.Device d, Saved s, String ouiVendor, Mdns.Info mi) {
        h.evidence.clear();
        String advertised = "";
        boolean tvService = false;
        boolean tvPorts = false;

        /* 1. what the device itself says: services, model, manufacturer */
        if (d != null) {
            for (String st : d.services) {
                String lab = Ssdp.serviceLabel(st);
                if (lab.isEmpty() || h.evidence.contains(lab)) continue;
                h.evidence.add(lab);
                String l = st.toLowerCase(Locale.US);
                if (l.contains("webos-second-screen") || l.contains("samsung.com:device:remotecontrolreceiver")) {
                    tvService = true;
                }
            }
            if (!d.model.isEmpty()) h.model = d.model;
            if (!d.mac.isEmpty()) h.mac = d.mac;
            if (!d.name.isEmpty() && !d.name.equals(d.ip)) advertised = d.name;
        }
        if (mi != null) {
            if ((h.model == null || h.model.isEmpty()) && !mi.model.isEmpty()) h.model = mi.model;
            if (!mi.service.isEmpty() && !h.evidence.contains(mi.service)) h.evidence.add(mi.service);
        }

        /* 2. who made it: the description, else the MAC registry, else what the user saved */
        String brand = manufacturer(d);
        if (brand.isEmpty() && ouiVendor != null) brand = ouiVendor;
        if (brand.isEmpty() && s != null && s.brand != null && !s.brand.isEmpty()) brand = brandName(s.brand);
        h.brand = brand;
        h.brandKnown = !brand.isEmpty();
        if (h.brandKnown) h.evidence.add(0, brand);

        if (!h.model.isEmpty() && !h.evidence.contains(h.model)) h.evidence.add(h.model);
        if (!h.hostname.isEmpty() && !h.evidence.contains(h.hostname)) h.evidence.add(h.hostname);
        if (!h.ports.isEmpty()) {
            StringBuilder sb = new StringBuilder();
            for (Integer p : h.ports) {
                if (sb.length() > 0) sb.append('/');
                sb.append(p);
            }
            h.evidence.add(sb.toString());
        }

        /* 3. the name: the one the user gave it always wins */
        if (s != null) {
            h.savedId = s.id == null ? "" : s.id;
            h.savedName = s.name == null ? "" : s.name;
        }
        h.name = !h.savedName.isEmpty() ? h.savedName
               : !advertised.isEmpty() ? advertised
               : (mi != null && !mi.name.isEmpty()) ? mi.name
               : !h.model.isEmpty() ? h.model
               : h.hostname;

        /* 4. the type, only from evidence */
        String host = h.hostname == null ? "" : h.hostname.toLowerCase(Locale.US);
        String model = h.model == null ? "" : h.model.toLowerCase(Locale.US);
        String b = brand == null ? "" : brand.toLowerCase(Locale.US);
        String svc = (mi == null ? "" : mi.service).toLowerCase(Locale.US);
        tvPorts = h.ports.contains(3000) || h.ports.contains(3001) || h.ports.contains(8001)
               || h.ports.contains(8002) || h.ports.contains(8060) || h.ports.contains(9197);

        boolean phoneName = host.contains("iphone") || host.contains("ipad") || host.contains("galaxy")
            || host.contains("redmi") || host.contains("pixel") || host.contains("oneplus")
            || host.contains("xiaomi") || host.contains("huawei") || host.contains("oppo")
            || host.contains("vivo") || host.contains("android") || host.contains("phone");
        boolean tvName = host.contains("tv") || host.contains("bravia") || host.contains("roku");
        boolean tvModel = model.contains("oled") || model.contains("qled") || model.contains("webos")
            || model.contains("tizen") || model.contains("bravia") || model.contains("android tv")
            || model.contains("chromecast") || model.contains("fire tv") || model.contains("roku")
            || model.matches(".*(uh|lj|lf|lh|sk|bx|sm|qn|un)\\d{3,}.*");
        boolean tvBrand = "lg".equals(b) || "samsung".equals(b);
        boolean castService = svc.contains("cast") || svc.contains("airplay");

        String kind = "unknown";
        boolean fromPortsOnly = false;
        if (!gateway.isEmpty() && gateway.equals(h.ip)) {
            kind = "router";
        } else if (phoneName) {
            kind = "phone";
        } else if (tvService || tvModel || tvName) {
            kind = "tv";
        } else if (tvBrand && tvPorts) {
            kind = "tv";
        } else if (h.ports.contains(62078)) {
            kind = "phone";
            fromPortsOnly = host.isEmpty();
        } else if (h.ports.contains(445) || h.ports.contains(3389) || h.ports.contains(22)) {
            kind = "computer";
            fromPortsOnly = host.isEmpty();
        } else if (h.ports.contains(9100) || h.ports.contains(631) || svc.contains("printer")) {
            kind = "printer";
            fromPortsOnly = host.isEmpty();
        } else if (host.contains("desktop") || host.contains("laptop") || host.contains("pc")
                || host.contains("macbook") || host.contains("imac")) {
            kind = "computer";
        } else if (castService && tvPorts) {
            kind = "tv";
        }
        h.kind = kind;

        if (!"unknown".equals(kind)) {
            h.why = fromPortsOnly ? "port-only" : "";
        } else if (h.refused && !h.answered) {
            h.why = "shut";
        } else if (tvPorts) {
            // a TV port opened but nothing on the host said what it is: say that, do not assume
            h.why = "port-only";
        } else if (d == null && host.isEmpty()) {
            h.why = "no-name-no-service";
        } else {
            h.why = "thin";
        }
    }

    static String brandName(String raw) {
        String b = raw == null ? "" : raw.trim();
        String l = b.toLowerCase(Locale.US);
        if (l.equals("lg")) return "LG";
        if (l.equals("samsung")) return "Samsung";
        return b;
    }

    private static String manufacturer(Ssdp.Device d) {
        if (d == null) return "";
        String m = d.manufacturer == null ? "" : d.manufacturer.trim();
        if (!m.isEmpty()) return m;
        if ("lg".equals(d.brand)) return "LG";
        if ("samsung".equals(d.brand)) return "Samsung";
        return "";
    }

    private static String lookup(String ip) {
        ExecutorService one = Executors.newSingleThreadExecutor();
        try {
            Future<String> f = one.submit(new Callable<String>() {
                public String call() {
                    try {
                        String n = InetAddress.getByName(ip).getCanonicalHostName();
                        return n == null ? "" : n;
                    } catch (Exception e) {
                        return "";
                    }
                }
            });
            String n = f.get(DNS_TIMEOUT_MS, TimeUnit.MILLISECONDS);
            if (n == null || n.equals(ip)) return "";
            return n;
        } catch (Exception e) {
            return "";
        } finally {
            one.shutdownNow();
        }
    }

}
