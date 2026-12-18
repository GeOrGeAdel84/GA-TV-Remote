package ga.tvremote;

import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Walks a port range on one host and reports the ports that accept a TCP connection.
 *
 * Bounded on purpose: a small pool, a short connect timeout, and an early stop the moment the host
 * turns out to be unreachable, so a dead address costs a second instead of ten minutes. Ports that
 * refuse instantly are counted and dropped, never reported.
 */
public class PortScan {

    public interface Cb {
        /** done of total checked; open holds every port that accepted, sorted; running=false on the last call. */
        void update(int done, int total, List<Integer> open, boolean running, String reason);
        void log(String line);
    }

    public static final int MAX_PORTS = 20000;
    private static final int THREADS = 24;
    private static final int CONNECT_TIMEOUT_MS = 350;
    private static final int UNREACHABLE_STRIKES = 6;
    /** If this many ports in a row time out with nothing refused and nothing open, the host is dead. */
    private static final int SILENT_STRIKES = 24;
    private static final long TIME_LIMIT_MS = 120000;

    private final String host;
    private final int from;
    private final int to;
    private final Cb cb;
    private final List<Integer> open = Collections.synchronizedList(new ArrayList<Integer>());
    private final AtomicInteger done = new AtomicInteger();
    private final AtomicInteger strikes = new AtomicInteger();
    private final AtomicBoolean unreachable = new AtomicBoolean(false);
    private final AtomicBoolean unresponsive = new AtomicBoolean(false);
    private final AtomicInteger refused = new AtomicInteger();
    private final AtomicInteger timeouts = new AtomicInteger();
    private final long startedAt = System.currentTimeMillis();
    private final AtomicLong lastEmit = new AtomicLong(0);
    private volatile boolean cancelled = false;
    private volatile ExecutorService workers;
    private volatile Thread waiter;

    public PortScan(String host, int from, int to, Cb cb) {
        this.host = host == null ? "" : host.trim();
        int a = Math.max(1, Math.min(from, 65535));
        int b = Math.max(1, Math.min(to, 65535));
        if (b < a) { int t = a; a = b; b = t; }
        if (b - a + 1 > MAX_PORTS) b = a + MAX_PORTS - 1;
        this.from = a;
        this.to = b;
        this.cb = cb;
    }

    public int total() { return to - from + 1; }

    public void start() {
        if (host.isEmpty()) {
            cb.update(0, 0, open, false, "no host");
            return;
        }
        cb.log("port scan " + host + " from " + from + " to " + to + " (" + total() + " ports)");
        cb.update(0, total(), new ArrayList<Integer>(open), true, "");
        final int all = total();
        workers = Executors.newFixedThreadPool(THREADS);
        for (int p = from; p <= to; p++) {
            final int port = p;
            workers.execute(new Runnable() {
                public void run() {
                    if (cancelled || unreachable.get() || unresponsive.get()
                        || System.currentTimeMillis() - startedAt > TIME_LIMIT_MS) {
                        done.incrementAndGet();
                        return;
                    }
                    boolean isOpen = false;
                    Socket s = new Socket();
                    try {
                        s.connect(new InetSocketAddress(host, port), CONNECT_TIMEOUT_MS);
                        isOpen = true;
                    } catch (Exception e) {
                        String why = e.getMessage() == null ? "" : e.getMessage().toLowerCase(Locale.US);
                        if (why.contains("unreachable") || why.contains("no route")) {
                            if (strikes.incrementAndGet() >= UNREACHABLE_STRIKES) unreachable.set(true);
                        } else if (why.contains("refused")) {
                            refused.incrementAndGet();
                        } else if (why.contains("timed out") || why.contains("timeout")) {
                            timeouts.incrementAndGet();
                            // Nothing refused, nothing open, everything silent: the host is not answering
                            // at all. Stopping now beats grinding through thousands of dead ports.
                            if (timeouts.get() >= SILENT_STRIKES && refused.get() == 0 && open.isEmpty()) {
                                unresponsive.set(true);
                            }
                        }
                    } finally {
                        try { s.close(); } catch (Exception ignored) { }
                    }
                    if (isOpen) {
                        open.add(port);
                        synchronized (open) { Collections.sort(open); }
                    }
                    int d = done.incrementAndGet();
                    long now = System.currentTimeMillis();
                    // Report on a found port at once, otherwise a few times a second: never per port.
                    if (isOpen || d == all || now - lastEmit.get() > 180) {
                        lastEmit.set(now);
                        cb.update(d, all, new ArrayList<Integer>(open), true, "");
                    }
                }
            });
        }
        workers.shutdown();
        waiter = new Thread(new Runnable() {
            public void run() {
                try { workers.awaitTermination(10, TimeUnit.MINUTES); } catch (Exception ignored) { }
                boolean unr = unreachable.get() && open.isEmpty();
                boolean dead = unresponsive.get() && open.isEmpty();
                boolean timedOut = !unr && !dead && System.currentTimeMillis() - startedAt > TIME_LIMIT_MS && open.isEmpty();
                String reason = unr ? "No route to host" : dead ? "No response" : timedOut ? "Time limit reached" : "";
                cb.log("port scan finished: " + open.size() + " open of " + all + " checked"
                    + (unr ? " (host unreachable, stopped early)" : dead ? " (host not answering, stopped early)" : timedOut ? " (time limit)" : ""));
                cb.update(done.get(), all, new ArrayList<Integer>(open), false, reason);
            }
        }, "portscan-wait");
        waiter.start();
    }

    public void cancel() {
        cancelled = true;
        ExecutorService w = workers;
        if (w != null) w.shutdownNow();
        cb.log("port scan cancelled after " + done.get() + " of " + total());
    }
}
