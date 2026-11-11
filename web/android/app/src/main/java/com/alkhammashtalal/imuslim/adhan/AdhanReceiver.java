package com.alkhammashtalal.imuslim.adhan;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;

/**
 * The full adhan's exact alarm (AdhanAlarmPlugin.schedule) arriving: the adhan service starts in the foreground, which
 * an exact alarm allows from the background. After a restart of the phone, an update of the app, or the «Alarms &
 * reminders» grant changing, the alarms set before are set again from what the plugin kept (only the alarms: no service
 * is ever started from BOOT_COMPLETED, which Android 15 forbids for mediaPlayback).
 */
public class AdhanReceiver extends BroadcastReceiver {

    static final String ACTION_ALARM = "com.alkhammashtalal.imuslim.adhan.ALARM";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        if (ACTION_ALARM.equals(a)) {
            Intent s = new Intent(ctx, AdhanService.class).setAction(AdhanService.ACTION_PLAY);
            s.putExtras(intent);
            try {
                ContextCompat.startForegroundService(ctx, s);
            } catch (RuntimeException e) {
                // Not allowed now (the grant withdrawn): the prayer's notification still comes from its channel.
            }
            AdhanAlarmPlugin.dropDone(ctx, intent.getIntExtra("id", 0));
            return;
        }
        // Intent.ACTION_BOOT_COMPLETED, ACTION_MY_PACKAGE_REPLACED, AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED
        AdhanAlarmPlugin.rearm(ctx);
    }
}
