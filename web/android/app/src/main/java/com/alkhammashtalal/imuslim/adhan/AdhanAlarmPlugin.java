package com.alkhammashtalal.imuslim.adhan;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.alkhammashtalal.imuslim.R;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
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
 *   - stop: ends an adhan that plays.
 * Without the grant nothing is set and the prayer's notification rings the short adhan on its channel (the plan B).
 */
@CapacitorPlugin(name = "AdhanService")
public class AdhanAlarmPlugin extends Plugin {

    static final String PREFS = "muslim.adhanAlarms";
    static final Pattern SOUND = Pattern.compile("^muslim-[a-z0-9-]+-[0-9a-f]{12}\\.(m4a|ogg|wav)$");
    /** The request codes of the alarms set, so the next schedule can cancel exactly those. */
    static final int BASE = 0x4144_0000;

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
        int n = arm(ctx, saved);
        JSObject r = new JSObject();
        r.put("scheduled", n);
        call.resolve(r);
    }

    private static PendingIntent pending(Context ctx, int code, Intent extras, int flags) {
        Intent i = new Intent(ctx, AdhanReceiver.class).setAction(AdhanReceiver.ACTION_ALARM);
        if (extras != null) i.putExtras(extras);
        return PendingIntent.getBroadcast(ctx, code, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Cancel what was set before, set `saved`'s alarms still ahead, keep `saved`. Returns how many are set. */
    static synchronized int arm(Context ctx, JSONObject saved) {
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
                    PendingIntent p = pending(ctx, BASE + (o.optInt("id") & 0xFFFF), null, PendingIntent.FLAG_NO_CREATE);
                    if (p != null) am.cancel(p);
                }
        } catch (Exception ignored) {}
        int n = 0;
        JSONArray kept = new JSONArray();
        JSONArray items = saved.optJSONArray("items");
        long now = System.currentTimeMillis();
        boolean can = exact(ctx);
        if (items != null && can)
            for (int i = 0; i < items.length(); i++) {
                JSONObject o = items.optJSONObject(i);
                if (o == null) continue;
                long at = o.optLong("at");
                String file = o.optString("file", "");
                if (at <= now + 1000 || !SOUND.matcher(file).matches() || !new File(AdhanService.soundsDir(ctx), file).exists()) continue;
                Intent extras = new Intent();
                extras.putExtra("id", o.optInt("id"));
                extras.putExtra("file", file);
                extras.putExtra("title", o.optString("title"));
                extras.putExtra("body", o.optString("body"));
                extras.putExtra("stop", saved.optString("stop", ctx.getString(R.string.adhan_stop)));
                extras.putExtra("channel", saved.optString("channel", ctx.getString(R.string.adhan_channel)));
                extras.putExtra("volume", (float) saved.optDouble("volume", 1.0));
                try {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(ctx, BASE + (o.optInt("id") & 0xFFFF), extras, PendingIntent.FLAG_UPDATE_CURRENT));
                    kept.put(o);
                    n++;
                } catch (SecurityException e) {
                    break;
                }
            }
        try {
            JSONObject keep = new JSONObject(saved.toString());
            keep.put("items", kept);
            sp.edit().putString("saved", keep.toString()).apply();
        } catch (Exception ignored) {}
        return n;
    }

    /** After a restart, an update, or the grant changing: the kept alarms set again. */
    static void rearm(Context ctx) {
        try {
            JSONObject saved = new JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("saved", "{}"));
            arm(ctx, saved);
        } catch (Exception ignored) {}
    }

    /** The alarm of `id` has rung: it leaves the kept list. */
    static synchronized void dropDone(Context ctx, int id) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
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
        } catch (Exception ignored) {}
    }
}
