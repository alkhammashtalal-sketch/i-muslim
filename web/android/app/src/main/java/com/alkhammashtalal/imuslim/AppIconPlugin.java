package com.alkhammashtalal.imuslim;

import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The launcher's icon in Ramadan and on the two Eids, and back (Talal, 27 December 2026; web/src/native/occasion-icon.ts), with the
 * iPhone's plugin's name and methods (AppIcon: get and set). Android has no call for it: the launcher's entry is one of three
 * aliases of AppActivity in the manifest, each with its icon, and one of them is on
 * (https://developer.android.com/reference/android/content/pm/PackageManager#setComponentEnabledSetting(android.content.ComponentName,%20int,%20int)).
 *
 * Android closes the screen of an app whose entry goes off under it, and drops it from the recent ones. So `set` only keeps what is
 * wanted, and the change is made after the person has left the app by their own choice (home, the recent apps, or back: MainActivity)
 * from its home page, where no reading is lost: three seconds later, the screen on, no other screen of its task open, nothing of
 * its own sounding, and no alarm clock within three minutes. A lock, a call, a page of the phone's that the app opened and a permission's
 * question are no leaving, and with the app in front it is never made. Otherwise the next time it is left. The new entry goes on
 * before the old goes off, never a moment with none, and the icon's own shortcuts are moved to it in between.
 * The ordinary icon's name is the one every version to 1.3.4 had, MainActivity, so an update changes nothing on anybody's home screen. The
 * three names stay in every later version: a phone keeps by name which of them is on.
 */
@CapacitorPlugin(name = "AppIcon")
public class AppIconPlugin extends Plugin {

    /** The iPhone's name of each ("" the ordinary one), and its alias. */
    static final String[][] ICONS = { { "", "MainActivity" }, { "AppIconRamadan", "IconRamadan" }, { "AppIconEid", "IconEid" } };
    private static final String PREFS = "app_icon";
    private static final String WANTED = "wanted";
    private static final long LEFT_MS = 3000;
    private static final long ALARM_MS = 3 * 60_000L;

    // One of each for the process: the phone may make the app's screen anew (its font size changed, or the app opened again while
    // the old screen is still going), and the new one must stop what the old one began.
    private static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Runnable CHANGE = AppIconPlugin::change;
    /** The app's own context, which outlives its screen. */
    private static Context app;
    /** Its screens now started: over none is it left. */
    private static int started;
    /** Left by the person's choice; and the app itself opened something over its screen, which is no leaving. */
    private static boolean left;
    private static boolean opened;

    @Override
    public void load() {
        app = getContext().getApplicationContext();
    }

    /** MainActivity: the phone says the person is leaving (home, the recent apps), or the back button on the home page took them out. */
    static void leaving() {
        left = !opened;
    }

    /** MainActivity: the app opens a page of the phone's or of another app. */
    static void opening() {
        opened = true;
    }

    private static void change() {
        try {
            if (started == 0 && !settled(app) && quiet(app)) apply(app);
        } catch (RuntimeException e) {
            // Refused by the phone: what is wanted is kept, and the next time the app is left it is tried again.
        }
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
    protected void handleOnStart() {
        started++;
        MAIN.removeCallbacks(CHANGE);
    }

    @Override
    protected void handleOnResume() {
        left = false;
        opened = false;
    }

    @Override
    protected void handleOnStop() {
        started = Math.max(0, started - 1);
        MAIN.removeCallbacks(CHANGE);
        if (started == 0 && left && atHome() && !settled(app)) MAIN.postDelayed(CHANGE, LEFT_MS);
    }

    /** On the app's home page (web/src/App.tsx): not in a sura, an answer or any page a person comes back to. */
    private boolean atHome() {
        String url = getBridge().getWebView().getUrl();
        Uri at = url == null ? null : Uri.parse(url);
        return at != null && at.getFragment() == null && ("/".equals(at.getPath()) || "".equals(at.getPath()));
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

    /** The entry the launcher has now; between the two steps of `apply`, the wanted one. */
    static ComponentName entry(Context ctx) {
        String want = alias(wanted(ctx));
        if (isOn(ctx, want)) return component(ctx, want);
        for (String[] i : ICONS) if (isOn(ctx, i[1])) return component(ctx, i[1]);
        return component(ctx, want);
    }

    /** The wanted one on, the icon's shortcuts moved to it, then the others off. */
    static void apply(Context ctx) {
        PackageManager pm = ctx.getPackageManager();
        String want = alias(wanted(ctx));
        if (!isOn(ctx, want)) pm.setComponentEnabledSetting(component(ctx, want), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        // by the phone's own word the launcher has it, or the old one stays
        if (!launches(ctx, component(ctx, want))) return;
        moveShortcuts(ctx);
        for (String[] i : ICONS) {
            if (!i[1].equals(want) && isOn(ctx, i[1])) pm.setComponentEnabledSetting(component(ctx, i[1]), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
    }

    private static boolean launches(Context ctx, ComponentName entry) {
        Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(ctx.getPackageName());
        for (ResolveInfo r : ctx.getPackageManager().queryIntentActivities(launcher, 0)) if (entry.getClassName().equals(r.activityInfo.name)) return true;
        return false;
    }

    /**
     * The icon's shortcuts (touch and hold), those of them the person dragged to the home screen, and the dhikrs the app put there
     * (ShortcutsPlugin.pin: where none is named, Android gives them the entry that is up) each belong to an entry, and go with it:
     * Android takes the first away when it goes off and greys the others (ShortcutPackage.rescanPackageIfNeeded, «is no longer main
     * activity»; the same on 10, 14 and 16), and its launcher takes those off the home screen (PackageUpdatedTask). So they are moved to
     * the entry that stays (seen on Android 16, 27 December: an update that took the old entry away took both off the home screen).
     * What each opens is named too: to 1.3.4 that was MainActivity, which is now an entry and may be off. So also after an update
     * (widget/WidgetActions.java).
     */
    public static void moveShortcuts(Context ctx) {
        try {
            ShortcutManager sm = ctx.getSystemService(ShortcutManager.class);
            if (sm == null) return;
            ComponentName entry = entry(ctx);
            Map<String, ShortcutInfo> move = new LinkedHashMap<>();
            List<ShortcutInfo> all = new ArrayList<>(sm.getDynamicShortcuts());
            all.addAll(sm.getPinnedShortcuts());
            for (ShortcutInfo s : all) {
                ShortcutInfo.Builder b = new ShortcutInfo.Builder(ctx, s.getId());
                boolean of = s.getActivity() != null && !s.getActivity().equals(entry);
                boolean opens = s.getIntent() != null && s.getIntent().getComponent() != null && !AppActivity.class.getName().equals(s.getIntent().getComponent().getClassName());
                if (of) b.setActivity(entry);
                if (opens) b.setIntent(new Intent(s.getIntent()).setClass(ctx, AppActivity.class));
                if (of || opens) move.put(s.getId(), b.build());
            }
            if (!move.isEmpty()) sm.updateShortcuts(new ArrayList<>(move.values()));
        } catch (RuntimeException e) {
            // Refused (the phone still locked after a restart): set again when the app is opened (ShortcutsPlugin.set).
        }
    }

    /** Nothing of the app is in use: see the head of this file. */
    private static boolean quiet(Context ctx) {
        PowerManager power = ctx.getSystemService(PowerManager.class);
        if (power != null && !power.isInteractive()) return false;
        // Android counts how often an app out of sight changes its shortcuts: past its limit it would not move them
        ShortcutManager sm = ctx.getSystemService(ShortcutManager.class);
        if (sm != null && sm.isRateLimitingActive()) return false;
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
