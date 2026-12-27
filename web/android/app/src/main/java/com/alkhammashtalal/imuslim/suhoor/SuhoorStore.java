package com.alkhammashtalal.imuslim.suhoor;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * «منبّه السحور» on Android (Ramadan 1.4.0; web/src/native/suhoor-device.ts, plugin «SuhoorAlarm»): what the page gave
 * (the days ahead and the words), kept on the phone so a restart, an update, the clock or the zone changing sets them
 * again (SuhoorReceiver), and the alarms of the next days: setAlarmClock with «Alarms & reminders» granted (the
 * goals' «منبّه», GoalStore.arm), otherwise an inexact alarm allowed while idle, set again as it comes near
 * (SuhoorRules.nearAt), and the settings say so. Each alarm starts SuhoorService, which rings on the alarm stream with
 * «إيقاف» and «غفوة»; an inexact one rings as a notification (SuhoorNote). The rules: SuhoorRules.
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
            if (o == null) continue;
            JSONArray g = o.optJSONArray("globals");
            int[] globals = null;
            if (g != null) {
                globals = new int[g.length()];
                for (int k = 0; k < g.length(); k++) globals[k] = g.optInt(k);
            }
            out.add(new SuhoorRules.Slot(o.optString("day"), o.optLong("at"), o.optLong("fajr"), o.optString("sub"), globals, o.optBoolean("ramadan", false)));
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

    /** The server's Hijri offset in force: the one read here last, else the page's (SuhoorRules.NO_GLOBAL: none). */
    static int global(Context ctx, JSONObject saved) {
        SharedPreferences sp = prefs(ctx);
        if (sp.contains("global")) return sp.getInt("global", 0);
        return saved.has("global") ? Math.max(-2, Math.min(2, saved.optInt("global"))) : SuhoorRules.NO_GLOBAL;
    }

    /** Keep a value read (the page's or this side's); NO_GLOBAL keeps the last one. `at`: when it was read from the
     *  server (ms; -1 none), and an older read never replaces a newer one (SuhoorRules.fresher). */
    static void keepGlobal(Context ctx, int g, long at) {
        if (g == SuhoorRules.NO_GLOBAL) return;
        SharedPreferences sp = prefs(ctx);
        if (!SuhoorRules.fresher(at, sp.getLong("globalAt", -1), System.currentTimeMillis())) return;
        SharedPreferences.Editor e = sp.edit().putInt("global", Math.max(-2, Math.min(2, g)));
        if (at >= 0) e.putLong("globalAt", at);
        e.apply();
    }

    /** The server's «ramadan» switch in force (occasions-148 review): the one read here last, else the page's, else on. */
    static boolean ramadanOn(Context ctx, JSONObject saved) {
        SharedPreferences sp = prefs(ctx);
        if (sp.contains("ramadanOn")) return sp.getBoolean("ramadanOn", true);
        return saved == null || saved.optBoolean("ramadanOn", true);
    }

    /** The switch in force, for the goals (GoalStore.arm, GoalReceiver; ramadan-rest-1221). */
    public static boolean ramadanOn(Context ctx) {
        return ramadanOn(ctx, saved(ctx));
    }

    /** Keep a switch read (1 on, 0 off, -1 nothing), by keepGlobal's rule (SuhoorRules.fresher). */
    static void keepRamadanOn(Context ctx, int on, long at) {
        if (on < 0) return;
        SharedPreferences sp = prefs(ctx);
        if (!SuhoorRules.fresher(at, sp.getLong("ramadanOnAt", -1), System.currentTimeMillis())) return;
        SharedPreferences.Editor e = sp.edit().putBoolean("ramadanOn", on == 1);
        if (at >= 0) e.putLong("ramadanOnAt", at);
        e.apply();
    }

    /** The Eids the server announced to this person, as last read (SuhoorRules.Eids). */
    static SuhoorRules.Eids eids(Context ctx) {
        SharedPreferences sp = prefs(ctx);
        return new SuhoorRules.Eids(sp.getString("eidFitr", null), sp.getString("eidAdha", null));
    }

    /** Keep the Eids read (null: nothing read), by keepGlobal's rule: an older read never replaces a newer one, so one
     *  called off gives its day's alarm back. */
    static void keepEids(Context ctx, SuhoorRules.Eids e, long at) {
        if (e == null || at < 0) return;
        SharedPreferences sp = prefs(ctx);
        if (!SuhoorRules.fresher(at, sp.getLong("eidsAt", -1), System.currentTimeMillis())) return;
        sp.edit().putString("eidFitr", e.fitr).putString("eidAdha", e.adha).putLong("eidsAt", at).apply();
    }

    /** The suhoor rang now (SuhoorService): a goal's alarm in the next two minutes comes as its notification. */
    static void noteRing(Context ctx, long now) {
        prefs(ctx).edit().putLong("lastRing", now).apply();
    }

    /** Whether a goal's alarm at `t` would come within two minutes of a suhoor alarm (SuhoorRules.nearSuhoor), by what is
     *  kept here. For GoalStore.arm and GoalReceiver (fake-clock F3, occasions-148). */
    public static boolean nearSuhoor(Context ctx, long t) {
        JSONObject s = saved(ctx);
        return SuhoorRules.nearSuhoor(t, prefs(ctx).getLong("lastRing", 0), s.optBoolean("on"), slots(s), global(ctx, s));
    }

    /** /api/config/hijri at the address the page gave, ten seconds at most, off the main thread (the receiver's goAsync
     *  or the service's thread); kept only when well formed, else the last value stands. */
    static void readGlobal(Context ctx) {
        // while the suhoor is on, or a fasting notification follows the offset (FastingMoon)
        String url = saved(ctx).optBoolean("on") ? saved(ctx).optString("hijriUrl", "") : "";
        if (url.isEmpty()) url = FastingMoon.url(ctx);
        if (!(url.startsWith("https://") || url.startsWith("http://"))) return;
        java.net.HttpURLConnection c = null;
        try {
            c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
            c.setConnectTimeout(10_000);
            c.setReadTimeout(10_000);
            c.setUseCaches(false);
            if (c.getResponseCode() != 200) return;
            StringBuilder b = new StringBuilder();
            try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(c.getInputStream(), java.nio.charset.StandardCharsets.UTF_8))) {
                char[] buf = new char[512];
                for (int n; (n = r.read(buf)) > 0 && b.length() < 16384; ) b.append(buf, 0, n);
            }
            long now = System.currentTimeMillis();
            keepGlobal(ctx, SuhoorRules.parseGlobal(b.toString()), now);
            // the server's «ramadan» switch from the same answer: the re-arm after this drops the Ramadan days while off
            keepRamadanOn(ctx, SuhoorRules.parseRamadanOn(b.toString()), now);
            // and an Eid announced for the place and for the phone: the re-arm drops its day (occasions/eid-rule.ts)
            keepEids(ctx, SuhoorRules.parseEids(b.toString(), saved(ctx).optString("zone", ""), java.util.TimeZone.getDefault().getID()), now);
        } catch (Exception ignored) {
            // no network: the last value stands
        } finally {
            if (c != null) c.disconnect();
        }
    }

    /** An alarm was stopped by the person: kept for the page's rating rules (review-rules.ts ALARM_STOP_MS). */
    static void noteStop(Context ctx) {
        SharedPreferences sp = prefs(ctx);
        sp.edit().putLong("lastStop", Math.max(System.currentTimeMillis(), sp.getLong("lastStop", 0))).apply();
    }

    static PendingIntent refreshIntent(Context ctx, int flags) {
        Intent i = new Intent(ctx, SuhoorReceiver.class).setAction(SuhoorReceiver.ACTION_REFRESH);
        return PendingIntent.getBroadcast(ctx, 0x53480000, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent nearIntent(Context ctx, long at, int flags) {
        Intent i = new Intent(ctx, SuhoorReceiver.class).setAction(SuhoorReceiver.ACTION_NEAR).putExtra("at", at);
        return PendingIntent.getBroadcast(ctx, 0x53480000, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    /** An app opened in the last day may have ten alarms an hour; one left longer, two or one (the system's «App standby
     *  buckets»), and there the wakes before the alarm would take its own place. */
    private static boolean mayWake(Context ctx) {
        UsageStatsManager u = ctx.getSystemService(UsageStatsManager.class);
        return u == null || u.getAppStandbyBucket() <= UsageStatsManager.STANDBY_BUCKET_WORKING_SET;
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

    /** Keep `saved` (null: what is kept), cancel what was set but one due within the minute, set the next days. Returns how
     *  many are set. */
    static synchronized int arm(Context ctx, JSONObject saved) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return 0;
        SharedPreferences sp = prefs(ctx);
        JSONObject s = saved != null ? saved : saved(ctx);
        if (saved != null) keepGlobal(ctx, saved.has("global") ? saved.optInt("global") : SuhoorRules.NO_GLOBAL, saved.optLong("globalAt", -1));
        if (saved != null && saved.has("ramadanOn")) keepRamadanOn(ctx, saved.optBoolean("ramadanOn", true) ? 1 : 0, saved.optLong("globalAt", -1));
        JSONObject said = saved == null ? null : saved.optJSONObject("eids");
        if (said != null) keepEids(ctx, new SuhoorRules.Eids(said.isNull("fitr") ? null : said.optString("fitr"), said.isNull("adha") ? null : said.optString("adha")), saved.optLong("globalAt", -1));
        long now = System.currentTimeMillis();
        // one due within the minute, and still wanted by what was just read, stays as it was set (SuhoorRules.due)
        Set<Integer> due = new HashSet<>();
        for (SuhoorRules.Slot slot : SuhoorRules.due(s.optBoolean("on"), slots(s), now, global(ctx, s), ramadanOn(ctx, s), eids(ctx))) due.add(SuhoorRules.code(slot.day, false));
        JSONArray set = new JSONArray();
        try {
            JSONArray old = new JSONArray(sp.getString("set", "[]"));
            for (int i = 0; i < old.length(); i++) {
                int code = old.optInt(i);
                if (due.contains(code)) {
                    set.put(code);
                    continue;
                }
                PendingIntent p = alarmIntent(ctx, code, null, false, PendingIntent.FLAG_NO_CREATE);
                if (p != null) am.cancel(p);
            }
        } catch (Exception ignored) {}
        int n = 0;
        long first = -1;
        for (SuhoorRules.Slot slot : SuhoorRules.wanted(s.optBoolean("on"), slots(s), now, SuhoorRules.DAYS, global(ctx, s), ramadanOn(ctx, s), eids(ctx))) {
            int code = SuhoorRules.code(slot.day, false);
            if (code == 0) continue;
            try {
                set(ctx, am, slot.at, alarmIntent(ctx, code, slot, false, PendingIntent.FLAG_UPDATE_CURRENT));
                set.put(code);
                if (n++ == 0) first = slot.at;
            } catch (SecurityException | IllegalStateException e) {
                // the grant withdrawn meanwhile, or the system's limit of alarms met: the rest wait for the next open
                break;
            }
        }
        // not exact: a wake as the next alarm comes near, which sets it again (SuhoorRules.nearAt)
        PendingIntent was = nearIntent(ctx, 0, PendingIntent.FLAG_NO_CREATE);
        if (was != null) am.cancel(was);
        long near = first > 0 && !exact(ctx) && mayWake(ctx) ? SuhoorRules.nearAt(now, first) : -1;
        // the server's offset read again before the next candidate day (SuhoorRules.READ_BEFORE_MS; an inexact alarm: no permission)
        PendingIntent old = refreshIntent(ctx, PendingIntent.FLAG_NO_CREATE);
        if (old != null) am.cancel(old);
        long refresh = SuhoorRules.refreshAt(s.optBoolean("on"), slots(s), now, exact(ctx));
        try {
            if (near > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, near, nearIntent(ctx, first, PendingIntent.FLAG_UPDATE_CURRENT));
            if (refresh > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, refresh, refreshIntent(ctx, PendingIntent.FLAG_UPDATE_CURRENT));
        } catch (IllegalStateException e) {
            // the system's limit of alarms met: the days above stand, and the next open sets these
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

    /** «غفوة»: the day's alarm again in ten minutes (less near Fajr without the exact grant), if that still rings a minute
     *  before Fajr (SuhoorRules.pressedAt). False: none fits any more, and the caller lets it ring on. */
    static boolean snooze(Context ctx, String day, long fajr, String sub) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        long at = SuhoorRules.pressedAt(System.currentTimeMillis(), fajr, exact(ctx));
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

    /** The calm tone where the person chose it, or null for the phone's alarm sound; and the calm tone too where the phone
     *  has no alarm sound («None» in its settings): the suhoor is never silent. */
    static Uri sound(Context ctx) {
        Uri phone = RingtoneManager.getActualDefaultRingtoneUri(ctx, RingtoneManager.TYPE_ALARM);
        boolean none = phone == null || phone.toString().isEmpty();
        return none || "gentle".equals(saved(ctx).optString("sound")) ? calm(ctx) : null;
    }

    /** The calm tone the app carries. */
    static Uri calm(Context ctx) {
        int res = ctx.getResources().getIdentifier("muslim_calm", "raw", ctx.getPackageName());
        return res == 0 ? null : Uri.parse("android.resource://" + ctx.getPackageName() + "/" + res);
    }

    static AudioAttributes alarmAudio() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
    }
}
