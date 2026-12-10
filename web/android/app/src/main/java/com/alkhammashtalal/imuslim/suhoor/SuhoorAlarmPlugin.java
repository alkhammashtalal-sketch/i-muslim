package com.alkhammashtalal.imuslim.suhoor;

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
            JSArray slots = call.getArray("slots");
            o.put("slots", slots == null ? new JSArray() : slots);
        } catch (Exception ignored) {}
        return o;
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
