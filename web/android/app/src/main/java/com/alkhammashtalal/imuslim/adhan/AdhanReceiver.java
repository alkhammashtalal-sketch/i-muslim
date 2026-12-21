package com.alkhammashtalal.imuslim.adhan;

import android.app.AlarmManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;

/**
 * The full adhan's exact alarm (AdhanAlarmPlugin.schedule) arriving: the adhan service starts in the foreground, which
 * an exact alarm allows from the background. After a restart of the phone, an update of the app, the «Alarms &
 * reminders» grant changing, or the clock or the time zone changing (add-on 0072-add163 §٥, idea #2), the alarms set
 * before are set again from what the plugin kept, each at its own instant, and one whose time has passed is dropped
 * (AdhanAlarmPlugin.arm), never rung late (only the alarms: no service is ever started from BOOT_COMPLETED, which
 * Android 15 forbids for mediaPlayback). Each prayer's guard (AdhanGuardRules, fake-clock F4) comes here too, and rings a
 * prayer whose exact alarm the withdrawn grant cancelled.
 */
public class AdhanReceiver extends BroadcastReceiver {

    static final String ACTION_ALARM = "com.alkhammashtalal.imuslim.adhan.ALARM";
    /** A prayer's guard (AdhanGuardRules, fake-clock F4): inexact, it survives «Alarms & reminders» being withdrawn. */
    static final String ACTION_GUARD = "com.alkhammashtalal.imuslim.adhan.GUARD";
    /** A prayer that rings by its notification, set exact here once the grant is given back (the withdrawal cancelled
     *  the plugin's own exact alarm for it). */
    static final String ACTION_NOTE = "com.alkhammashtalal.imuslim.adhan.NOTE";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        if (ACTION_ALARM.equals(a)) {
            Intent s = new Intent(ctx, AdhanService.class).setAction(AdhanService.ACTION_PLAY);
            s.putExtras(intent);
            try {
                ContextCompat.startForegroundService(ctx, s);
            } catch (RuntimeException e) {
                // Not allowed now: the prayer's own notification on its channel, never silence (fake-clock F4).
                AdhanAlarmPlugin.notifyPrayer(ctx, intent);
            }
            AdhanAlarmPlugin.dropDone(ctx, intent.getIntExtra("id", 0));
            return;
        }
        if (ACTION_GUARD.equals(a)) {
            AdhanAlarmPlugin.guard(ctx, intent);
            return;
        }
        if (ACTION_NOTE.equals(a)) {
            AdhanAlarmPlugin.notifyPrayer(ctx, intent);
            AdhanAlarmPlugin.dropDone(ctx, intent.getIntExtra("id", 0));
            return;
        }
        // Intent.ACTION_BOOT_COMPLETED, ACTION_MY_PACKAGE_REPLACED, ACTION_TIME_CHANGED (TIME_SET), ACTION_TIMEZONE_CHANGED,
        // AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED (sent only when the grant is given)
        AdhanAlarmPlugin.rearm(ctx, AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED.equals(a));
    }
}
