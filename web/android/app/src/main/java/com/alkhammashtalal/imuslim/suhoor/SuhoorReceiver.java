package com.alkhammashtalal.imuslim.suhoor;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.ContextCompat;
import com.alkhammashtalal.imuslim.MainActivity;

/**
 * The suhoor's alarm arriving: SuhoorService starts in the foreground and rings (an alarm-clock alarm may start one
 * from the background; an inexact one may not, and it rings as a notification: SuhoorNote). After a restart, an update, the «Alarms & reminders» grant changing, or the clock or the zone
 * changing, the kept days are set again (SuhoorStore.rearm), a time already past dropped, never rung late; no service
 * is ever started then.
 */
public class SuhoorReceiver extends BroadcastReceiver {

    static final String ACTION_ALARM = "com.alkhammashtalal.imuslim.suhoor.ALARM";
    static final String ACTION_REFRESH = "com.alkhammashtalal.imuslim.suhoor.REFRESH";
    static final String ACTION_NEAR = "com.alkhammashtalal.imuslim.suhoor.NEAR";

    /** The Ramadan page, as a widget's link opens it. */
    static PendingIntent openIntent(Context ctx) {
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("imuslim://today/ramadan"), ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, 0x5348, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        if (SuhoorNote.ACTION_STOP.equals(a) || SuhoorNote.ACTION_SNOOZE.equals(a)) {
            SuhoorNote.answered(ctx, intent);
            return;
        }
        if (ACTION_NEAR.equals(a)) {
            // The next alarm set again now that it is near (SuhoorRules.nearAt). Arriving late, with the alarm due already,
            // it changes nothing: setting the days again would drop it as past.
            if (intent.getLongExtra("at", 0) > System.currentTimeMillis() + SuhoorRules.LEAD_MS) SuhoorStore.rearm(ctx);
            return;
        }
        if (ACTION_ALARM.equals(a)) {
            long fajr = intent.getLongExtra("fajr", 0);
            // Past Fajr (a phone asleep through it): never rung late.
            if (fajr > 0 && System.currentTimeMillis() >= fajr) return;
            Intent s = new Intent(ctx, SuhoorService.class).setAction(SuhoorService.ACTION_RING);
            s.putExtras(intent);
            try {
                ContextCompat.startForegroundService(ctx, s);
                return;
            } catch (RuntimeException e) {
                // ForegroundServiceStartNotAllowedException: no «Alarms & reminders». Then the next days are set below, as
                // the service does once it rings.
                SuhoorNote.ring(ctx, intent);
            }
        }
        // ACTION_REFRESH (before a candidate day: SuhoorRules.READ_BEFORE_MS, or before a fasting notification: FastingMoon), BOOT_COMPLETED, MY_PACKAGE_REPLACED,
        // SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED, TIME_SET, TIMEZONE_CHANGED: the server's offset read again off the
        // main thread (Ramadan 1.4.0: the Supreme Court's announcement on a night the app is not opened), then the days set.
        final PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                SuhoorStore.readGlobal(ctx);
                SuhoorStore.rearm(ctx);
                // the calls to fast by the offset in force now (web/src/native/fasting-moon.ts)
                FastingMoon.settle(ctx);
            } finally {
                pending.finish();
            }
        }, "suhoor-rearm").start();
    }
}
