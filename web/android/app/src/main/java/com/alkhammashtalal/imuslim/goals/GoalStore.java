package com.alkhammashtalal.imuslim.goals;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
import com.alkhammashtalal.imuslim.suhoor.SuhoorStore;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The goals' reminders on Android (add-on 0072-add280; web/src/native/goal-device.ts, plugin «GoalReminders»): what the
 * page planned, kept on the phone so a restart, an update, the clock or the zone changing sets them again
 * (GoalReceiver), the buttons' words, and the box of «تم» pressed with the app closed. Nothing leaves the phone.
 * Android has no limit of 64 pending alerts to share with the prayers: each reminder is its own exact alarm
 * (setExactAndAllowWhileIdle, or setAlarmClock for «منبّه»), set after the prayers' plan; without «Alarms & reminders»
 * granted it is an inexact one allowed while idle (setAndAllowWhileIdle), never a prompt. Android keeps at most 500
 * alarms an app (AOSP AlarmManagerService max_alarms_per_uid: «Maximum limit of concurrent alarms 500 reached»): the page
 * sends the nearest 150 (goal-device.ts ANDROID_GOAL_ALARMS), and a refusal stops the adding, never the prayers'.
 * The sounds (add-on 0072-add280, Talal 4 Dec 18:11): the calm tone, the phone's, vibration only, or silent.
 */
public final class GoalStore {
    static final String PREFS = "muslim.goalReminders";
    static final String CH_PREFIX = "goal-";
    static final int SNOOZE_MS = 10 * 60 * 1000;

    private GoalStore() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean exact(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    static JSONObject words(Context ctx) {
        try {
            return new JSONObject(prefs(ctx).getString("words", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static String word(Context ctx, String key, String fallback) {
        String w = words(ctx).optString(key, "");
        return w.isEmpty() ? fallback : w;
    }

    /** One channel per sound, and the same three of high importance for «منبّه». Android keeps a channel's sound for
     *  good, so each sound has its own; only the names follow the language. */
    static void channels(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        JSONObject w = words(ctx);
        JSONObject sounds = w.optJSONObject("sounds");
        String[] keys = {"calm", "system", "vibrate", "silent"};
        for (int alarm = 0; alarm < 2; alarm++) {
            for (String k : keys) {
                String id = channelId(alarm == 1, k);
                String base = alarm == 1 ? w.optString("channelAlarm", "منبّهات الأهداف") : w.optString("channel", "تذكيرات الأهداف");
                String sound = sounds == null ? k : sounds.optString(k, k);
                NotificationChannel c = new NotificationChannel(id, base + " (" + sound + ")", alarm == 1 ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT);
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(alarm == 1 ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                if ("calm".equals(k)) {
                    int res = ctx.getResources().getIdentifier("muslim_calm", "raw", ctx.getPackageName());
                    if (res != 0) c.setSound(Uri.parse("android.resource://" + ctx.getPackageName() + "/" + res), attrs);
                } else if ("vibrate".equals(k)) {
                    c.setSound(null, null);
                    c.enableVibration(true);
                    c.setVibrationPattern(new long[] {0, 400, 200, 400});
                } else if ("silent".equals(k)) {
                    c.setSound(null, null);
                    c.enableVibration(false);
                }
                // «منبّه»: through «عدم الإزعاج» where the person has given the app that access (add-on 0072-add284 asks it
                // for the adhan); without it the system keeps its own rule.
                if (alarm == 1) c.setBypassDnd(true);
                nm.createNotificationChannel(c);
            }
        }
    }

    static String channelId(boolean alarm, String sound) {
        String s = "system".equals(sound) || "vibrate".equals(sound) || "silent".equals(sound) ? sound : "calm";
        return CH_PREFIX + (alarm ? "alarm-" : "") + s;
    }

    static PendingIntent alarmIntent(Context ctx, int code, Intent extras, int flags) {
        Intent i = new Intent(ctx, GoalReceiver.class).setAction(GoalReceiver.ACTION_ALARM);
        if (extras != null) i.putExtras(extras);
        return PendingIntent.getBroadcast(ctx, code, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    /** A «ذكّرني» of one goal and day has its own request code, so a second press moves it, never doubles it. */
    static int snoozeCode(String goal, String day) {
        return (goal + "|" + day + "|snooze").hashCode() & 0x3FFFFFFF;
    }

    static Intent extrasOf(JSONObject o, boolean later) {
        Intent x = new Intent();
        x.putExtra("id", o.optInt("id"));
        x.putExtra("title", o.optString("title"));
        x.putExtra("body", o.optString("body"));
        x.putExtra("goal", o.optString("goal"));
        x.putExtra("day", o.optString("day"));
        x.putExtra("style", o.optString("style", "notification"));
        x.putExtra("sound", o.optString("sound", "calm"));
        x.putExtra("later", later);
        return x;
    }

    /** Cancel what was set before, set `items` still ahead, keep them. Returns how many are set. */
    static synchronized int arm(Context ctx, JSONArray items) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        SharedPreferences sp = prefs(ctx);
        if (am == null) return 0;
        try {
            JSONArray old = new JSONArray(sp.getString("items", "[]"));
            for (int i = 0; i < old.length(); i++) {
                JSONObject o = old.optJSONObject(i);
                if (o == null) continue;
                PendingIntent p = alarmIntent(ctx, o.optInt("id"), null, PendingIntent.FLAG_NO_CREATE);
                if (p != null) am.cancel(p);
            }
        } catch (Exception ignored) {}
        JSONArray kept = new JSONArray();
        long now = System.currentTimeMillis();
        boolean can = exact(ctx);
        // the server's «ramadan» switch off (ramadan-rest-1221): «ختمة رمضان»'s reminders are not set, nor kept
        boolean ramadanOn = SuhoorStore.ramadanOn(ctx);
        int n = 0;
        if (items != null)
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null) continue;
                long at = o.optLong("at");
                if (at <= now + 1000 || SuhoorRules.occasionGoalOff(o.optString("goal"), ramadanOn)) continue;
                PendingIntent p = alarmIntent(ctx, o.optInt("id"), extrasOf(o, false), PendingIntent.FLAG_UPDATE_CURRENT);
                try {
                    // never an alarm clock within two minutes of a suhoor alarm (fake-clock F3): then its notification
                    boolean clock = "alarm".equals(o.optString("style")) && !SuhoorStore.nearSuhoor(ctx, at);
                    if (can && clock) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, GoalReceiver.openIntent(ctx)), p);
                    else if (can) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                    kept.put(o);
                    n++;
                } catch (SecurityException | IllegalStateException e) {
                    // the grant withdrawn meanwhile, or the system's limit of alarms met: the rest wait for the next open
                    break;
                }
            }
        sp.edit().putString("items", kept.toString()).apply();
        return n;
    }

    /** «تم» for a goal's day: its other reminders of that day are taken away (no later alert of a thing done). */
    static synchronized void cancelDay(Context ctx, String goal, String day) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null || goal == null || day == null) return;
        SharedPreferences sp = prefs(ctx);
        try {
            JSONArray old = new JSONArray(sp.getString("items", "[]"));
            JSONArray kept = new JSONArray();
            for (int i = 0; i < old.length(); i++) {
                JSONObject o = old.optJSONObject(i);
                if (o == null) continue;
                if (goal.equals(o.optString("goal")) && day.equals(o.optString("day"))) {
                    PendingIntent p = alarmIntent(ctx, o.optInt("id"), null, PendingIntent.FLAG_NO_CREATE);
                    if (p != null) am.cancel(p);
                } else kept.put(o);
            }
            sp.edit().putString("items", kept.toString()).apply();
        } catch (Exception ignored) {}
    }

    static void rearm(Context ctx) {
        try {
            arm(ctx, new JSONArray(prefs(ctx).getString("items", "[]")));
        } catch (Exception ignored) {}
    }

    /** A «تم» pressed, kept until the page takes it (a repeat changes nothing; the newest 120 kept). */
    static synchronized void addMark(Context ctx, String goal, String day) {
        if (goal == null || goal.isEmpty() || day == null || !day.matches("\\d{4}-\\d{2}-\\d{2}")) return;
        SharedPreferences sp = prefs(ctx);
        try {
            JSONArray box = new JSONArray(sp.getString("inbox", "[]"));
            for (int i = 0; i < box.length(); i++) {
                JSONObject m = box.optJSONObject(i);
                if (m != null && goal.equals(m.optString("goal")) && day.equals(m.optString("day"))) return;
            }
            JSONObject m = new JSONObject();
            m.put("goal", goal);
            m.put("day", day);
            box.put(m);
            JSONArray out = new JSONArray();
            for (int i = Math.max(0, box.length() - 120); i < box.length(); i++) out.put(box.get(i));
            sp.edit().putString("inbox", out.toString()).apply();
        } catch (Exception ignored) {}
    }

    static synchronized JSONArray takeMarks(Context ctx) {
        SharedPreferences sp = prefs(ctx);
        JSONArray box;
        try {
            box = new JSONArray(sp.getString("inbox", "[]"));
        } catch (Exception e) {
            box = new JSONArray();
        }
        sp.edit().remove("inbox").apply();
        return box;
    }

    static void cancelSnooze(Context ctx, String goal, String day) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        PendingIntent p = alarmIntent(ctx, snoozeCode(goal, day), null, PendingIntent.FLAG_NO_CREATE);
        if (am != null && p != null) am.cancel(p);
    }
}
