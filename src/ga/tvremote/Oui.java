package ga.tvremote;

import android.content.Context;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.zip.GZIPInputStream;

/**
 * Vendor from the MAC, offline. The app carries the IEEE registry (oui.tsv.gz in assets, prefix and
 * organization per line) so the brand on a network row never needs a network call and never guesses:
 * a prefix that is not in the table returns nothing, and the row says the brand is unknown.
 */
public class Oui {

    private static Map<String, String> table;
    private static boolean tried;

    public static synchronized void load(Context ctx) {
        if (table != null || tried || ctx == null) return;
        tried = true;
        Map<String, String> m = new HashMap<String, String>(43000);
        try {
            m = read(ctx.getAssets().open("oui.tsv.gz"));
        } catch (Exception ignored) { }
        table = m;
    }

    /** Reads the bundled registry: one "AABBCC<TAB>Vendor" line per assignment. */
    public static Map<String, String> read(java.io.InputStream in) {
        Map<String, String> m = new HashMap<String, String>(43000);
        BufferedReader r = null;
        try {
            r = new BufferedReader(new InputStreamReader(new GZIPInputStream(in), "UTF-8"));
            String line;
            while ((line = r.readLine()) != null) {
                int t = line.indexOf('\t');
                if (t != 6) continue;
                m.put(line.substring(0, 6), line.substring(7).trim());
            }
        } catch (Exception ignored) {
        } finally {
            try { if (r != null) r.close(); } catch (Exception ignored) { }
        }
        return m;
    }

    /** For tests: install a table read from the same file the app bundles. */
    static void install(Map<String, String> m) {
        table = m;
        tried = true;
    }

    /** Vendor for a MAC, or "" when the first three octets are not in the bundled registry. */
    public static String vendor(String mac) {
        String hex = mac == null ? "" : mac.toUpperCase(Locale.US).replaceAll("[^0-9A-F]", "");
        if (hex.length() < 6) return "";
        Map<String, String> m = table;
        if (m == null) return "";
        String v = m.get(hex.substring(0, 6));
        return v == null ? "" : v;
    }

    public static int size() {
        return table == null ? 0 : table.size();
    }
}
