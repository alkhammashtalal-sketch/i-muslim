package com.alkhammashtalal.imuslim.adhan;

import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import com.alkhammashtalal.imuslim.MainActivity;
import com.alkhammashtalal.imuslim.R;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The full adhan's exact alarms on Android (add-on 0072-add163 §٣.3; web/src/native/android/adhan-alarm.ts, name
 * «AdhanService»):
 *   - status: whether exact alarms are allowed (AlarmManager.canScheduleExactAlarms, Android 12+; SCHEDULE_EXACT_ALARM is
 *     «Granted by the user», developer.android.com/reference/android/Manifest.permission#SCHEDULE_EXACT_ALARM; earlier
 *     versions always allow them);
 *   - openExactSettings: the system's «Alarms & reminders» page for this app (Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM),
 *     only from the person's tap after the app's explanation;
 *   - schedule: replaces every adhan alarm with the given ones (AlarmManager.setExactAndAllowWhileIdle, an explicit
 *     broadcast to AdhanReceiver), and keeps them so a restart of the phone sets them again;
 *   - background and openBackgroundSettings: whether the maker lets the app work closed, and its page (background.ts);
 *   - stop: ends an adhan that plays.
 * Without the grant nothing exact is set and the prayer's notification rings the short adhan on its channel (the plan
 * B). Each prayer also has an inexact guard (AdhanGuardRules, fake-clock F4), so the grant withdrawn with the app closed
 * never leaves a prayer silent: the guard rings it, inexactly, and the grant given back sets everything exact again.
 */
@CapacitorPlugin(name = "AdhanService")
public class AdhanAlarmPlugin extends Plugin {

    static final String PREFS = "muslim.adhanAlarms";
    /** The prayers that rang here (AdhanGuardRules.claim): one sound each. */
    static final String RANG = "rang";
    static final Pattern SOUND = Pattern.compile("^muslim-[a-z0-9-]+-[0-9a-f]{12}\\.(m4a|ogg|wav)$");
    /** The request codes of the alarms set, so the next schedule can cancel exactly those. */
    static final int BASE = 0x4144_0000;
    /** The tag of a prayer's notification its guard posts (AdhanGuardRules), apart from the plugin's own ids. */
    static final String GUARD_TAG = "adhan-guard";

    static boolean exact(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true;
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        return am != null && am.canScheduleExactAlarms();
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("exact", exact(getContext()));
        r.put("sdk", Build.VERSION.SDK_INT);
        call.resolve(r);
    }

    @PluginMethod
    public void openExactSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(i);
            } catch (RuntimeException ignored) {}
        }
        call.resolve();
    }

    /** «فحص الأذان» (add-on 0072-add284): «Do Not Disturb» access, which the person grants in the system's page; with it
     *  the adhan's channel is made to bypass Do Not Disturb (AdhanService.channel). */
    static boolean dndGranted(Context ctx) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        return nm != null && nm.isNotificationPolicyAccessGranted();
    }

    @PluginMethod
    public void dnd(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", dndGranted(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void openDndSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (RuntimeException ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (RuntimeException e) {
            Intent d = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()));
            d.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(d);
            } catch (RuntimeException ignored) {}
        }
        call.resolve();
    }

    /** Whether the system lets the app work while it is closed (web/src/native/android/background.ts): the restriction of
     *  its background work, the battery's saving, and the maker, whose own switch no app can read. */
    @PluginMethod
    public void background(PluginCall call) {
        JSObject r = new JSObject();
        // A maker's changed system may throw here, and what a plugin's method throws closes the app: no answer is then «not known».
        try {
            Context ctx = getContext();
            ActivityManager am = ctx.getSystemService(ActivityManager.class);
            PowerManager pm = ctx.getSystemService(PowerManager.class);
            r.put("restricted", am != null && am.isBackgroundRestricted());
            r.put("exempt", pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName()));
            r.put("maker", (Build.MANUFACTURER + " " + Build.BRAND).toLowerCase(Locale.ROOT));
        } catch (RuntimeException e) {
            r = new JSObject();
        }
        call.resolve(r);
    }

    /** The makers' pages for the apps that start by themselves, from AutoStarter (github.com/judemanutd/AutoStarter, MIT, © 2018
     *  Jude Fernandes), and Honor's own since it left Huawei. A page a device does not have, or keeps for its own apps (Huawei
     *  and Honor since 2020), is passed over: each is tried in turn, the app's page in the settings last. */
    private static final String[][] MAKER_PAGES = {
        { "com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
        { "com.hihonor.systemmanager", "com.hihonor.systemmanager.appcontrol.activity.StartupAppControlActivity" },
        { "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
        { "com.huawei.systemmanager", "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity" },
        { "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity" },
        { "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity" },
        { "com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity" },
        { "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity" },
        { "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity" },
        { "com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager" },
        { "com.asus.mobilemanager", "com.asus.mobilemanager.autostart.AutoStartActivity" },
        { "com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity" },
        { "com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity" },
    };

    @PluginMethod
    public void openBackgroundSettings(PluginCall call) {
        Context ctx = getContext();
        boolean restricted = false;
        try {
            ActivityManager am = ctx.getSystemService(ActivityManager.class);
            restricted = am != null && am.isBackgroundRestricted();
        } catch (RuntimeException ignored) {}
        // Restricted by Android itself: its switch is on the app's own page, not the maker's.
        if (!restricted) {
            for (String[] p : MAKER_PAGES) {
                try {
                    ctx.startActivity(new Intent().setClassName(p[0], p[1]).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    call.resolve();
                    return;
                } catch (RuntimeException ignored) {}
            }
        }
        Intent d = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.getPackageName()));
        d.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(d);
        } catch (RuntimeException ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Context ctx = getContext();
        ctx.startService(new Intent(ctx, AdhanService.class).setAction(AdhanService.ACTION_STOP));
        call.resolve();
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        Context ctx = getContext();
        JSArray items = call.getArray("items");
        JSONObject saved = new JSONObject();
        try {
            saved.put("items", items == null ? new JSONArray() : items);
            saved.put("stop", call.getString("stop", ctx.getString(R.string.adhan_stop)));
            saved.put("volume", call.getDouble("volume", 1.0));
            saved.put("channel", call.getString("channel", ctx.getString(R.string.adhan_channel)));
        } catch (Exception ignored) {}
        int n = arm(ctx, saved, AdhanGuardRules.Cause.PLAN);
        JSObject r = new JSObject();
        r.put("scheduled", n);
        call.resolve(r);
    }

    private static PendingIntent pending(Context ctx, String action, int code, Intent extras, int flags) {
        Intent i = new Intent(ctx, AdhanReceiver.class).setAction(action);
        if (extras != null) i.putExtras(extras);
        return PendingIntent.getBroadcast(ctx, code, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void cancel(Context ctx, AlarmManager am, String action, int code) {
        PendingIntent p = pending(ctx, action, code, null, PendingIntent.FLAG_NO_CREATE);
        if (p != null) am.cancel(p);
    }

    /** Every alarm of the prayer `id`: the adhan's, the note's and the guard. */
    private static void cancelAll(Context ctx, AlarmManager am, int id) {
        cancel(ctx, am, AdhanReceiver.ACTION_ALARM, BASE + (id & 0xFFFF));
        cancel(ctx, am, AdhanReceiver.ACTION_NOTE, BASE + (id & 0xFFFF));
        cancel(ctx, am, AdhanReceiver.ACTION_GUARD, AdhanGuardRules.guardCode(id));
    }

    /** What an item's alarm and its guard carry: the adhan's file and words, and the prayer's own notification for the
     *  plan B (its channel `chan` and title `ntitle`, from the page). */
    private static Intent extrasOf(Context ctx, JSONObject saved, JSONObject o) {
        Intent extras = new Intent();
        extras.putExtra("id", o.optInt("id"));
        extras.putExtra("at", o.optLong("at"));
        extras.putExtra("note", o.optBoolean("note", false));
        extras.putExtra("prayer", o.optString("prayer", ""));
        extras.putExtra("file", o.optString("file", ""));
        extras.putExtra("title", o.optString("title"));
        extras.putExtra("body", o.optString("body"));
        extras.putExtra("chan", o.optString("chan", ""));
        extras.putExtra("ntitle", o.optString("ntitle", ""));
        extras.putExtra("stop", saved.optString("stop", ctx.getString(R.string.adhan_stop)));
        extras.putExtra("channel", saved.optString("channel", ctx.getString(R.string.adhan_channel)));
        extras.putExtra("volume", (float) saved.optDouble("volume", 1.0));
        return extras;
    }

    /** The guard of an item (AdhanGuardRules), at `when` (AdhanGuardRules.guardAt or recheckAt): inexact, allowed while
     *  idle, so the grant withdrawn never cancels it. None on Android 10 and 11 (AdhanGuardRules.guards). */
    static void setGuard(Context ctx, AlarmManager am, Intent extras, long when) {
        if (!AdhanGuardRules.guards(Build.VERSION.SDK_INT)) return;
        int id = extras.getIntExtra("id", 0);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending(ctx, AdhanReceiver.ACTION_GUARD, AdhanGuardRules.guardCode(id), extras, PendingIntent.FLAG_UPDATE_CURRENT));
    }

    /**
     * Cancel what was set before, set `saved`'s alarms still ahead, keep `saved`. Returns how many adhan alarms are set
     * exact. Each item also gets its guard (AdhanGuardRules, F4). An adhan item is kept without the grant too (its guard
     * rings it). A prayer that rings by the plugin's notification (`note`) is the plugin's until the withdrawal takes its
     * alarm (`lost`, AdhanGuardRules, kept in `saved` until the plugin sets its own again): from then on it is kept
     * without the grant, and with it has an exact alarm of its own here.
     */
    static synchronized int arm(Context ctx, JSONObject saved, AdhanGuardRules.Cause cause) {
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (am == null) return 0;
        try {
            JSONObject before = new JSONObject(sp.getString("saved", "{}"));
            JSONArray old = before.optJSONArray("items");
            if (old != null)
                for (int i = 0; i < old.length(); i++) {
                    JSONObject o = old.optJSONObject(i);
                    if (o == null) continue;
                    int id = o.optInt("id");
                    cancelAll(ctx, am, id);
                }
        } catch (Exception ignored) {}
        int n = 0;
        JSONArray kept = new JSONArray();
        JSONArray items = saved.optJSONArray("items");
        long now = System.currentTimeMillis();
        boolean can = exact(ctx);
        boolean lost = AdhanGuardRules.lost(saved.optBoolean("lost", false), cause, can);
        String rang = sp.getString(RANG, "");
        if (items != null)
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null) continue;
                long at = o.optLong("at");
                boolean note = o.optBoolean("note", false);
                String file = o.optString("file", "");
                if (at <= now + 1000 || !AdhanGuardRules.guarded(note, can, lost, at, now)) continue;
                // (a recording gone since is no reason to drop the prayer: the service then gives its notification)
                if (!note && !SOUND.matcher(file).matches()) continue;
                Intent extras = extrasOf(ctx, saved, o);
                int code = BASE + (o.optInt("id") & 0xFFFF);
                if (AdhanGuardRules.setsExact(note, can, lost))
                    try {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(ctx, note ? AdhanReceiver.ACTION_NOTE : AdhanReceiver.ACTION_ALARM, code, extras, PendingIntent.FLAG_UPDATE_CURRENT));
                        if (!note) n++;
                    } catch (SecurityException e) {
                        // The grant went between the check and the call, and took the plugin's own alarms too: this
                        // item and every one after it is still kept, and its guard rings it.
                        can = false;
                        lost = true;
                    } catch (IllegalStateException e) {
                        // the system's limit of alarms met: kept, and set at the next open or restart
                    }
                // the nearest ones' (the items come in time order); the next as each prayer leaves (dropDone)
                if (kept.length() < AdhanGuardRules.AHEAD)
                    try {
                        setGuard(ctx, am, extras, AdhanGuardRules.guardAt(at, now));
                    } catch (RuntimeException ignored) {}
                rang = AdhanGuardRules.unclaim(rang, o.optInt("id"), at);
                kept.put(o);
            }
        try {
            JSONObject keep = new JSONObject(saved.toString());
            keep.put("items", kept);
            keep.put("lost", lost);
            sp.edit().putString("saved", keep.toString()).putString(RANG, rang).apply();
        } catch (Exception ignored) {}
        return n;
    }

    /** After a restart, an update, or the grant changing: the kept alarms set again (`cause`). */
    static void rearm(Context ctx, AdhanGuardRules.Cause cause) {
        try {
            JSONObject saved = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("saved", "{}"));
            arm(ctx, saved, cause);
        } catch (Exception ignored) {}
    }

    /** One sound per prayer: true once for each prayer's time, whichever of its alarms comes first (AdhanGuardRules.claim). */
    static synchronized boolean claim(Context ctx, int id, long at) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String rang = AdhanGuardRules.claim(sp.getString(RANG, ""), id, at);
        if (rang == null) return false;
        sp.edit().putString(RANG, rang).apply();
        return true;
    }

    /** Whether the kept plan's notes are this side's to ring (AdhanGuardRules.lost). */
    static boolean lost(Context ctx) {
        try {
            return new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("saved", "{}")).optBoolean("lost", false);
        } catch (Exception e) {
            return false;
        }
    }

    /** The kept item of `id` at `at`, or null (it rang, or the plan no longer holds it). */
    static synchronized JSONObject kept(Context ctx, int id, long at) {
        try {
            JSONArray items = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("saved", "{}")).optJSONArray("items");
            if (items != null)
                for (int i = 0; i < items.length(); i++) {
                    JSONObject o = items.optJSONObject(i);
                    if (o != null && o.optInt("id") == id && o.optLong("at") == at) return o;
                }
        } catch (Exception ignored) {}
        return null;
    }

    /** Whether the plugin's notification `id` is shown now (LocalNotificationManager posts it under its own id, no tag). */
    static boolean shown(Context ctx, int id) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return false;
        try {
            for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications())
                if (n.getId() == id && n.getTag() == null) return true;
        } catch (RuntimeException ignored) {}
        return false;
    }

    /** A guard arrived (AdhanGuardRules.decide): nothing, look again a little later, or ring the prayer now. */
    static void guard(Context ctx, Intent intent) {
        int id = intent.getIntExtra("id", 0);
        long at = intent.getLongExtra("at", 0);
        boolean note = intent.getBooleanExtra("note", false);
        long now = System.currentTimeMillis();
        boolean isKept = kept(ctx, id, at) != null;
        AdhanGuardRules.Act act = AdhanGuardRules.decide(note, isKept, exact(ctx), lost(ctx), note && shown(ctx, id), at, now);
        if (act == AdhanGuardRules.Act.RECHECK) {
            AlarmManager am = ctx.getSystemService(AlarmManager.class);
            if (am != null)
                try {
                    Intent extras = new Intent();
                    if (intent.getExtras() != null) extras.putExtras(intent.getExtras());
                    setGuard(ctx, am, extras, AdhanGuardRules.recheckAt(at, now));
                } catch (RuntimeException ignored) {}
            return;
        }
        if (act == AdhanGuardRules.Act.RING && claim(ctx, id, at)) ring(ctx, intent, note);
        if (isKept) dropDone(ctx, id);
    }

    /** The prayer rings now without its exact alarm: the adhan's service if the system lets it start, else the prayer's
     *  own notification on its channel. */
    static void ring(Context ctx, Intent intent, boolean note) {
        if (!note) {
            Intent s = new Intent(ctx, AdhanService.class).setAction(AdhanService.ACTION_PLAY);
            s.putExtras(intent);
            try {
                ContextCompat.startForegroundService(ctx, s);
                return;
            } catch (RuntimeException e) {
                // ForegroundServiceStartNotAllowedException: an inexact alarm gives no such start; the notification.
            }
        }
        notifyPrayer(ctx, intent);
    }

    /** What a tap on a prayer's notification opens: the app at the prayer times, the link carrying the prayer, so the
     *  page leads the Maghrib's to «عند الإفطار» on a day of Ramadan (web/src/native/android/adhan-tap.ts). ACTION_VIEW:
     *  Capacitor hands the page the link of no other intent (AppPlugin.handleOnNewIntent). */
    static Intent openIntent(Context ctx, String prayer) {
        String tap = prayer != null && prayer.matches("[a-z]{3,12}") ? "?tap=" + prayer : "";
        return new Intent(Intent.ACTION_VIEW, Uri.parse("imuslim://today/times" + tap), ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    /** The prayer's notification, as the page's plan B would have posted it: its channel (the short adhan, or the
     *  prayer's own sound), else the plugin's default channel. */
    static void notifyPrayer(Context ctx, Intent intent) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        String chan = intent.getStringExtra("chan");
        if (chan == null || chan.isEmpty() || nm.getNotificationChannel(chan) == null) chan = "default";
        // The plugin makes its «default» channel at every start; before any start there is no plan to guard.
        if (nm.getNotificationChannel(chan) == null) return;
        String title = intent.getStringExtra("ntitle");
        if (title == null || title.isEmpty()) title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        PendingIntent tap = PendingIntent.getActivity(ctx, 0, openIntent(ctx, intent.getStringExtra("prayer")), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(ctx, chan)
            .setSmallIcon(R.drawable.ic_stat_muslim)
            .setColor(0xFF1E3A6B)
            .setContentTitle(title == null ? "" : title)
            .setContentText(body == null ? "" : body)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .build();
        try {
            nm.notify(GUARD_TAG, intent.getIntExtra("id", 0), n);
        } catch (SecurityException ignored) {}
    }

    /** The prayer `id` has rung: it leaves the kept list, and its other alarms (a late exact one too) are cancelled; the
     *  first prayer ahead with no guard yet gets its own. */
    static synchronized void dropDone(Context ctx, int id) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am != null) cancelAll(ctx, am, id);
        try {
            JSONObject saved = new JSONObject(sp.getString("saved", "{}"));
            JSONArray items = saved.optJSONArray("items");
            JSONArray left = new JSONArray();
            if (items != null)
                for (int i = 0; i < items.length(); i++) {
                    JSONObject o = items.optJSONObject(i);
                    if (o != null && o.optInt("id") != id) left.put(o);
                }
            saved.put("items", left);
            sp.edit().putString("saved", saved.toString()).apply();
            // the guards move on by one (AdhanGuardRules.AHEAD)
            JSONObject next = left.optJSONObject(AdhanGuardRules.AHEAD - 1);
            if (am != null && next != null) setGuard(ctx, am, extrasOf(ctx, saved, next), AdhanGuardRules.guardAt(next.optLong("at"), System.currentTimeMillis()));
        } catch (Exception ignored) {}
    }
}
