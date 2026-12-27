package com.alkhammashtalal.imuslim.suhoor;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.capacitorjs.plugins.localnotifications.TimedNotificationPublisher;
import com.getcapacitor.CapConfig;
import com.getcapacitor.JSObject;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The calls to fast follow the moon's announcement with the app closed (web/src/native/fasting-moon.ts; the review of
 * 24 Dec, relay/w1/0072-review-queue/review-hijri-year-1224.md): the page's list of the fasting notifications that are
 * right only under some of the server's Hijri offsets, kept on the phone. The offset is read again before each
 * (SuhoorReceiver ACTION_REFRESH, SuhoorStore.readGlobal), then the one no longer right is taken away and the one now
 * right is set, through the notifications plugin's own classes (as its LocalNotificationRestoreReceiver does), so the page
 * sees and replaces them as its own. The rules: SuhoorRules.moonStep, moonRefreshAt.
 */
final class FastingMoon {
    private static final String KEY = "moon";

    private FastingMoon() {}

    private static JSONObject load(Context ctx) {
        try {
            return new JSONObject(SuhoorStore.prefs(ctx).getString(KEY, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    /** Where to read the offset for them; "" when none is kept. */
    static String url(Context ctx) {
        return load(ctx).optString("hijriUrl", "");
    }

    private static SuhoorRules.Moon rule(JSONObject o) {
        JSONArray a = o.optJSONArray("globals");
        int[] g = new int[a == null ? 0 : a.length()];
        for (int i = 0; i < g.length; i++) g[i] = a.optInt(i);
        return new SuhoorRules.Moon(o.optInt("id"), o.optLong("at"), g, o.optLong("needs", 0));
    }

    private static List<JSONObject> items(Context ctx) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray a = load(ctx).optJSONArray("items");
        if (a != null) for (int i = 0; i < a.length(); i++) if (a.optJSONObject(i) != null) out.add(a.optJSONObject(i));
        return out;
    }

    /** The page's list with its plan (just set through the plugin); empty: nothing kept. */
    static synchronized void keep(Context ctx, JSONObject o) {
        SharedPreferences sp = SuhoorStore.prefs(ctx);
        JSONArray a = o == null ? null : o.optJSONArray("items");
        if (a == null || a.length() == 0) {
            if (!sp.contains(KEY)) return;
            sp.edit().remove(KEY).apply();
        } else {
            sp.edit().putString(KEY, o.toString()).apply();
            SuhoorStore.keepGlobal(ctx, o.has("global") ? o.optInt("global") : SuhoorRules.NO_GLOBAL, o.optLong("globalAt", -1));
        }
        settle(ctx);
    }

    /** By the offset in force: take away, set, and ask for the next read. */
    static synchronized void settle(Context ctx) {
        List<SuhoorRules.Moon> rules = new ArrayList<>();
        SharedPreferences sp = SuhoorStore.prefs(ctx);
        int global = SuhoorStore.global(ctx, SuhoorStore.saved(ctx));
        long now = System.currentTimeMillis();
        long readAt = SuhoorRules.dated(sp.getLong("globalAt", -1), now);
        List<JSONObject> items = items(ctx);
        try {
            NotificationStorage storage = new NotificationStorage(ctx);
            for (JSONObject o : items) rules.add(rule(o));
            // what goes first, then what comes: two of the list may share an evening's id
            for (int step = -1; step <= 1; step += 2)
                for (int i = 0; i < items.size(); i++) {
                    SuhoorRules.Moon m = rules.get(i);
                    JSONObject n = items.get(i).optJSONObject("notification");
                    if (n == null || SuhoorRules.moonStep(m, pending(storage, m, n), global, readAt, now) != step) continue;
                    if (step < 0) cancel(ctx, storage, m.id);
                    else set(ctx, storage, n);
                }
        } catch (RuntimeException ignored) {
            // the plugin's store unreadable now: the next read or the next open settles it
        }
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (am == null) return;
        PendingIntent old = refresh(ctx, PendingIntent.FLAG_NO_CREATE);
        if (old != null) am.cancel(old);
        long next = SuhoorRules.moonRefreshAt(rules, now);
        // inexact, no permission: as the suhoor's own
        if (next > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, refresh(ctx, PendingIntent.FLAG_UPDATE_CURRENT));
    }

    private static PendingIntent refresh(Context ctx, int flags) {
        Intent i = new Intent(ctx, SuhoorReceiver.class).setAction(SuhoorReceiver.ACTION_REFRESH);
        return PendingIntent.getBroadcast(ctx, 0x53480001, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    /** It is set now with these very words: in the plugin's store under its id, at its time, the same body. */
    private static boolean pending(NotificationStorage storage, SuhoorRules.Moon m, JSONObject n) {
        LocalNotification had = storage.getSavedNotification(String.valueOf(m.id));
        return had != null && had.getSchedule() != null && had.getSchedule().getAt() != null && had.getSchedule().getAt().getTime() == m.at
            && n.optString("body").equals(had.getBody());
    }

    /** The plugin's own cancel of one pending (LocalNotificationManager.cancel needs a page's call): its alarm and record. */
    private static void cancel(Context ctx, NotificationStorage storage, int id) {
        int mutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
        PendingIntent p = PendingIntent.getBroadcast(ctx, id, new Intent(ctx, TimedNotificationPublisher.class), PendingIntent.FLAG_NO_CREATE | mutable);
        AlarmManager am = ctx.getSystemService(AlarmManager.class);
        if (p != null && am != null) {
            am.cancel(p);
            p.cancel();
        }
        storage.deleteNotification(String.valueOf(id));
    }

    private static void set(Context ctx, NotificationStorage storage, JSONObject n) {
        try {
            List<LocalNotification> one = Collections.singletonList(LocalNotification.Companion.buildNotificationFromJSObject(JSObject.fromJSONObject(n)));
            if (new LocalNotificationManager(storage, null, ctx, CapConfig.loadDefault(ctx)).schedule(null, one) != null) storage.appendNotifications(one);
        } catch (Exception ignored) {
            // a notification that cannot be read is not set
        }
    }
}
