package com.alkhammashtalal.imuslim.goals;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The page's side of the goals' reminders on Android (add-on 0072-add280; web/src/native/goal-device.ts, the same name
 * as the iPhone's plugin): the buttons' and channels' words, every reminder of the days ahead set as an alarm
 * (GoalStore.arm), the box of «تم», a waiting «ذكّرني» taken away. AlarmKit's methods answer «not here».
 */
@CapacitorPlugin(name = "GoalReminders")
public class GoalRemindersPlugin extends Plugin {

    @PluginMethod
    public void configure(PluginCall call) {
        JSObject w = new JSObject();
        for (String k : new String[] {"done", "snooze", "channel", "channelAlarm", "stop"}) w.put(k, call.getString(k, ""));
        JSObject sounds = call.getObject("sounds");
        if (sounds != null) w.put("sounds", sounds);
        GoalStore.prefs(getContext()).edit().putString("words", w.toString()).apply();
        GoalStore.channels(getContext());
        call.resolve();
    }

    @PluginMethod
    public void store(PluginCall call) {
        JSArray items = call.getArray("items");
        int n = GoalStore.arm(getContext(), items == null ? new JSONArray() : items);
        JSObject r = new JSObject();
        r.put("scheduled", n);
        call.resolve(r);
    }

    @PluginMethod
    public void setAlarms(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ids", new JSArray());
        call.resolve(r);
    }

    @PluginMethod
    public void alarmStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("supported", false);
        r.put("auth", "denied");
        call.resolve(r);
    }

    @PluginMethod
    public void alarmAsk(PluginCall call) {
        JSObject r = new JSObject();
        r.put("auth", "denied");
        call.resolve(r);
    }

    @PluginMethod
    public void exactStatus(PluginCall call) {
        JSObject r = new JSObject();
        r.put("exact", GoalStore.exact(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void takeInbox(PluginCall call) {
        JSONArray box = GoalStore.takeMarks(getContext());
        JSArray marks = new JSArray();
        for (int i = 0; i < box.length(); i++) {
            JSONObject m = box.optJSONObject(i);
            if (m != null) marks.put(m);
        }
        JSObject r = new JSObject();
        r.put("marks", marks);
        call.resolve(r);
    }

    @PluginMethod
    public void cancelSnooze(PluginCall call) {
        String goal = call.getString("goal");
        String day = call.getString("day");
        if (goal != null && day != null) GoalStore.cancelSnooze(getContext(), goal, day);
        call.resolve();
    }
}
