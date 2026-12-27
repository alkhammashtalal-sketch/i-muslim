package com.alkhammashtalal.imuslim;

import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.StatusBarNotification;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The launcher's icon in Ramadan and on the two Eids, and back (Talal, 27 December 2026; web/src/native/occasion-icon.ts), with the
 * iPhone's plugin's name and methods (AppIcon: get and set). Android has no call for it: the launcher's entry is one of three
 * aliases of MainActivity in the manifest, each with its icon, and one of them is on
 * (https://developer.android.com/reference/android/content/pm/PackageManager#setComponentEnabledSetting(android.content.ComponentName,%20int,%20int)).
 *
 * Android closes the screen of an app whose entry goes off under it, and drops it from the recent ones. So `set` only keeps what is
 * wanted, and the change is made after the person has left the app: three seconds after its screen went, with no other screen of
 * its task open (a file or a calendar being chosen comes back to it), nothing of its own sounding, and no alarm within three
 * minutes. Otherwise the next time it is left. The new entry goes on before the old goes off: never a moment with none.
 * The three names stay in every later version: a phone keeps by name which of them is on.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    /** The iPhone's name of each ("" the ordinary one), and its alias. */
    static final String[][] ICONS = { { "", "IconDefault" }, { "AppIconRamadan", "IconRamadan" }, { "AppIconEid", "IconEid" } };
    private static final String PREFS = "app_icon";
    private static final String WANTED = "wanted";
    private static final long LEFT_MS = 3000;
    private static final long ALARM_MS = 3 * 60_000L;

    private final Handler main = new Handler(Looper.getMainLooper());
    /** The app's own, which outlives its screen. */
    private Context app;
    private final Runnable change = () -> {
        if (quiet(app)) apply(app);
    };

    @Override
    public void load() {
        app = getContext().getApplicationContext();
    }

    @PluginMethod
    public void get(PluginCall call) {
        call.resolve(answer(wanted(app)));
    }

    @PluginMethod
    public void set(PluginCall call) {
        String name = call.getString("name");
        if (name == null) name = "";
        if (alias(name) == null) {
            call.reject("unknown icon");
            return;
        }
        prefs(app).edit().putString(WANTED, name).apply();
        call.resolve(answer(name));
    }

    private static JSObject answer(String name) {
        JSObject r = new JSObject();
        r.put("supported", true);
        r.put("name", name.isEmpty() ? JSObject.NULL : name);
        return r;
    }

    @Override
    protected void handleOnStop() {
        main.removeCallbacks(change);
        if (!settled(app)) main.postDelayed(change, LEFT_MS);
    }

    @Override
    protected void handleOnStart() {
        main.removeCallbacks(change);
    }

    @Override
    protected void handleOnDestroy() {
        // left by its back button: the same change, the activity gone (the process stays a while)
        if (!settled(app)) main.postDelayed(change, LEFT_MS);
    }

    // What is wanted, and what the phone has

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static String alias(String name) {
        for (String[] i : ICONS) if (i[0].equals(name)) return i[1];
        return null;
    }

    /** What is wanted; where nothing was ever asked, what is on. A name a later version does not know is the ordinary one. */
    static String wanted(Context ctx) {
        String w = prefs(ctx).getString(WANTED, null);
        if (w != null) return alias(w) == null ? "" : w;
        for (String[] i : ICONS) if (isOn(ctx, i[1])) return i[0];
        return "";
    }

    private static ComponentName component(Context ctx, String alias) {
        return new ComponentName(ctx.getPackageName(), AppIconPlugin.class.getPackage().getName() + "." + alias);
    }

    private static boolean isOn(Context ctx, String alias) {
        int s = ctx.getPackageManager().getComponentEnabledSetting(component(ctx, alias));
        // as the manifest has it: the ordinary one alone
        return s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT ? alias.equals(ICONS[0][1]) : s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }

    static boolean settled(Context ctx) {
        String want = alias(wanted(ctx));
        for (String[] i : ICONS) if (isOn(ctx, i[1]) != i[1].equals(want)) return false;
        return true;
    }

    /** The wanted one on, then the others off. */
    static void apply(Context ctx) {
        PackageManager pm = ctx.getPackageManager();
        String want = alias(wanted(ctx));
        if (!isOn(ctx, want)) pm.setComponentEnabledSetting(component(ctx, want), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (String[] i : ICONS) {
            if (!i[1].equals(want) && isOn(ctx, i[1])) pm.setComponentEnabledSetting(component(ctx, i[1]), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
    }

    /** Nothing of the app is in use: see the head of this file. */
    private static boolean quiet(Context ctx) {
        ActivityManager am = ctx.getSystemService(ActivityManager.class);
        if (am != null) for (ActivityManager.AppTask t : am.getAppTasks()) if (t.getTaskInfo() != null && t.getTaskInfo().numActivities > 1) return false;
        // the adhan, a suhoor alarm, a recitation: each a foreground service with its notification
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm != null) for (StatusBarNotification n : nm.getActiveNotifications()) if ((n.getNotification().flags & Notification.FLAG_FOREGROUND_SERVICE) != 0) return false;
        AlarmManager alarms = ctx.getSystemService(AlarmManager.class);
        AlarmManager.AlarmClockInfo next = alarms == null ? null : alarms.getNextAlarmClock();
        return next == null || next.getTriggerTime() - System.currentTimeMillis() > ALARM_MS;
    }
}
