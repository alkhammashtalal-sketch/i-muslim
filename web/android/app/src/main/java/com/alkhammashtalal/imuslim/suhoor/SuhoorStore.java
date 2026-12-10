package com.alkhammashtalal.imuslim.suhoor;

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
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * «منبّه السحور» on Android (Ramadan 1.4.0; web/src/native/suhoor-device.ts, plugin «SuhoorAlarm»): what the page gave
 * (the days ahead and the words), kept on the phone so a restart, an update, the clock or the zone changing sets them
 * again (SuhoorReceiver), and the alarms of the next days: setAlarmClock with «Alarms & reminders» granted (the
 * goals' «منبّه», GoalStore.arm), otherwise an inexact alarm allowed while idle and the settings say so. Each alarm
 * starts SuhoorService, which rings on the alarm stream with «إيقاف» and «غفوة». The rules: SuhoorRules.
 */
public final class SuhoorStore {
    static final String PREFS = "muslim.suhoor";
    static final String CHANNEL = "suhoor-alarm";

    private SuhoorStore() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean exact(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    static JSONObject saved(Context ctx) {
        try {
            return new JSONObject(prefs(ctx).getString("saved", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static String word(Context ctx, String key, String fallback) {
        String w = saved(ctx).optString(key, "");
        return w.isEmpty() ? fallback : w;
    }

    static List<SuhoorRules.Slot> slots(JSONObject saved) {
        List<SuhoorRules.Slot> out = new ArrayList<>();
        JSONArray a = saved.optJSONArray("slots");
        if (a == null) return out;
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null) out.add(new SuhoorRules.Slot(o.optString("day"), o.optLong("at"), o.optLong("fajr"), o.optString("sub")));
        }
        return out;
    }

    /** One channel, high importance, its sound the service's own on the alarm stream (the channel makes none). */
    static void channel(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        String name = word(ctx, "channel", "منبّه السحور");
        NotificationChannel had = nm.getNotificationChannel(CHANNEL);
        if (had != null) {
            if (!name.contentEquals(had.getName())) {
                had.setName(name);
                nm.createNotificationChannel(had);
            }
            return;
        }
        NotificationChannel c = new NotificationChannel(CHANNEL, name, NotificationManager.IMPORTANCE_HIGH);
        c.setSound(null, null);
        c.enableVibration(true);
        if (nm.isNotificationPolicyAccessGranted()) c.setBypassDnd(true);
        nm.createNotificationChannel(c);
    }

    static PendingIntent alarmIntent(Context ctx, int code, SuhoorRules.Slot s, boolean snooze, int flags) {
        Intent i = new Intent(ctx, SuhoorReceiver.class).setAction(SuhoorReceiver.ACTION_ALARM);
        if (s != null) {
            i.putExtra("day", s.day);
            i.putExtra("fajr", s.fajr);
            i.putExtra("sub", s.sub);
            i.putExtra("snooze", snooze);
        }
        return PendingIntent.getBroadcast(ctx, code, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void set(Context ctx, AlarmManager am, long at, PendingIntent p) {
        if (exact(ctx)) am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, SuhoorReceiver.openIntent(ctx)), p);
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
    }

    /** Keep `saved` (null: what is kept), cancel what was set, set the next days. Returns how many are set. */
    static synchronized int arm(Context ctx, JSONObject saved) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return 0;
        SharedPreferences sp = prefs(ctx);
        JSONObject s = saved != null ? saved : saved(ctx);
        try {
            JSONArray old = new JSONArray(sp.getString("set", "[]"));
            for (int i = 0; i < old.length(); i++) {
                PendingIntent p = alarmIntent(ctx, old.optInt(i), null, false, PendingIntent.FLAG_NO_CREATE);
                if (p != null) am.cancel(p);
            }
        } catch (Exception ignored) {}
        JSONArray set = new JSONArray();
        int n = 0;
        for (SuhoorRules.Slot slot : SuhoorRules.wanted(s.optBoolean("on"), slots(s), System.currentTimeMillis(), SuhoorRules.DAYS)) {
            int code = SuhoorRules.code(slot.day, false);
            if (code == 0) continue;
            try {
                set(ctx, am, slot.at, alarmIntent(ctx, code, slot, false, PendingIntent.FLAG_UPDATE_CURRENT));
                set.put(code);
                n++;
            } catch (SecurityException | IllegalStateException e) {
                // the grant withdrawn meanwhile, or the system's limit of alarms met: the rest wait for the next open
                break;
            }
        }
        SharedPreferences.Editor e = sp.edit().putString("set", set.toString());
        if (saved != null) e.putString("saved", saved.toString());
        e.apply();
        if (!s.optBoolean("on")) cancelSnooze(ctx, null);
        return n;
    }

    static void rearm(Context ctx) {
        arm(ctx, null);
    }

    /** «غفوة»: the day's alarm again in ten minutes, if that still rings a minute before Fajr. */
    static boolean snooze(Context ctx, String day, long fajr, String sub) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        long at = SuhoorRules.snoozeAt(System.currentTimeMillis(), fajr);
        if (am == null || at < 0 || day == null) return false;
        int code = SuhoorRules.code(day, true);
        try {
            set(ctx, am, at, alarmIntent(ctx, code, new SuhoorRules.Slot(day, at, fajr, sub), true, PendingIntent.FLAG_UPDATE_CURRENT));
            prefs(ctx).edit().putInt("snooze", code).apply();
            return true;
        } catch (SecurityException | IllegalStateException e) {
            return false;
        }
    }

    static void cancelSnooze(Context ctx, String day) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        int code = day == null ? prefs(ctx).getInt("snooze", 0) : SuhoorRules.code(day, true);
        if (am == null || code == 0) return;
        PendingIntent p = alarmIntent(ctx, code, null, true, PendingIntent.FLAG_NO_CREATE);
        if (p != null) am.cancel(p);
    }

    /** The calm tone the app carries, or null for the phone's alarm sound. */
    static Uri sound(Context ctx) {
        if (!"gentle".equals(saved(ctx).optString("sound"))) return null;
        int res = ctx.getResources().getIdentifier("muslim_calm", "raw", ctx.getPackageName());
        return res == 0 ? null : Uri.parse("android.resource://" + ctx.getPackageName() + "/" + res);
    }

    static AudioAttributes alarmAudio() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    }
}
