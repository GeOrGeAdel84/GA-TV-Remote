package com.instinct.tvremote;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;

/** Saved TVs: IP, MAC, model and the TV's own pairing key. Kept in app-private storage. */
public class Store {

    private final SharedPreferences sp;

    public Store(Context c) {
        sp = c.getSharedPreferences("tv_remote", Context.MODE_PRIVATE);
    }

    public String all() {
        return sp.getString("devices", "[]");
    }

    public JSONArray array() {
        try { return new JSONArray(all()); } catch (Exception e) { return new JSONArray(); }
    }

    public JSONObject byId(String id) {
        JSONArray a = array();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) return o;
        }
        return null;
    }

    public void upsert(JSONObject dev) {
        if (dev == null) return;
        String id = dev.optString("id");
        JSONArray a = array();
        JSONArray out = new JSONArray();
        boolean replaced = false;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && id.equals(o.optString("id"))) {
                out.put(dev);
                replaced = true;
            } else if (o != null) {
                out.put(o);
            }
        }
        if (!replaced) out.put(dev);
        sp.edit().putString("devices", out.toString()).apply();
    }

    public void delete(String id) {
        JSONArray a = array();
        JSONArray out = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !id.equals(o.optString("id"))) out.put(o);
        }
        sp.edit().putString("devices", out.toString()).apply();
    }
}
