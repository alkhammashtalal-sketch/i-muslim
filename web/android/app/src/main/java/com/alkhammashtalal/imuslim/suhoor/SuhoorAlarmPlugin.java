package com.alkhammashtalal.imuslim.suhoor;

import android.content.Intent;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/**
 * The page's side of «منبّه السحور» on Android (web/src/native/suhoor-device.ts, the same name as the iPhone's plugin):
 * always there; «authorized» with «Alarms & reminders» granted, else «inexact». `configure` and `enable` keep the days
 * and words and set the next days (SuhoorStore.arm); nothing here asks a permission.
 */
@CapacitorPlugin(name = "SuhoorAlarm")
public class SuhoorAlarmPlugin extends Plugin {

    private static JSONObject savedOf(PluginCall call) {
        JSONObject o = new JSONObject();
        try {
            o.put("on", Boolean.TRUE.equals(call.getBoolean("on", false)));
            o.put("sound", "gentle".equals(call.getString("sound")) ? "gentle" : "default");
            for (String k : new String[] {"title", "stop", "snooze", "channel"}) o.put(k, call.getString(k, ""));
            Integer g = call.getInt("global");
            if (g != null) o.put("global", g);
            // when the page read it from the server (occasions-148): the fresher of it and this side's own read is kept
            // (a time in ms is a Long to Android's JSON, and PluginCall.getDouble gives null for one: read as it is, or the
            // page's read had no time, and after the first read of this side's own none of the page's was ever taken again)
            long at = call.getData().optLong("globalAt", -1);
            if (at >= 0) o.put("globalAt", at);
            // the server's «ramadan» switch the page read with the offset (occasions-148 review); absent: on
            Boolean ramadanOn = call.getBoolean("ramadanOn");
            if (ramadanOn != null) o.put("ramadanOn", ramadanOn.booleanValue());
            String url = call.getString("hijriUrl", "");
            if (url.startsWith("https://") || url.startsWith("http://")) o.put("hijriUrl", url);
            // the place's zone and the Eids the page read with the offset (occasions/eid-rule.ts)
            String zone = call.getString("zone", "");
            if (!zone.isEmpty()) o.put("zone", zone);
            JSObject eids = call.getObject("eids");
            if (eids != null) o.put("eids", eids);
            JSArray slots = call.getArray("slots");
            o.put("slots", slots == null ? new JSArray() : slots);
        } catch (Exception ignored) {}
        return o;
    }

    /** When an alarm was last stopped (ms), for the rating's quiet (review.ts syncAlarmStop); null when never. */
    @PluginMethod
    public void lastStop(PluginCall call) {
        JSObject r = new JSObject();
        long at = SuhoorStore.prefs(getContext()).getLong("lastStop", 0);
        r.put("at", at > 0 ? (Object) at : org.json.JSONObject.NULL);
        call.resolve(r);
    }

    /** The fasting notifications that follow the server's Hijri offset, with each plan (FastingMoon); none: forgotten. */
    @PluginMethod
    public void moon(PluginCall call) {
        FastingMoon.keep(getContext(), call.getData());
        call.resolve();
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        r.put("supported", true);
        r.put("auth", SuhoorStore.exact(getContext()) ? "authorized" : "inexact");
        int n = 0;
        try {
            n = new org.json.JSONArray(SuhoorStore.prefs(getContext()).getString("set", "[]")).length();
        } catch (Exception ignored) {}
        r.put("scheduled", n);
        call.resolve(r);
    }

    @PluginMethod
    public void configure(PluginCall call) {
        JSONObject s = savedOf(call);
        // Never used and off: nothing kept, nothing set.
        if (!s.optBoolean("on") && !SuhoorStore.prefs(getContext()).contains("saved")) {
            JSObject r = new JSObject();
            r.put("scheduled", 0);
            call.resolve(r);
            return;
        }
        // turned off while it rings: it stops too, not only the days ahead
        if (!s.optBoolean("on")) getContext().stopService(new Intent(getContext(), SuhoorService.class));
        SuhoorStore.channel(getContext());
        JSObject r = new JSObject();
        r.put("scheduled", SuhoorStore.arm(getContext(), s));
        call.resolve(r);
    }

    @PluginMethod
    public void enable(PluginCall call) {
        SuhoorStore.channel(getContext());
        JSObject r = new JSObject();
        r.put("ok", true);
        r.put("scheduled", SuhoorStore.arm(getContext(), savedOf(call)));
        call.resolve(r);
    }
}
