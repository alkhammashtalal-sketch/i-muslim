package com.alkhammashtalal.imuslim.goals;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.alkhammashtalal.imuslim.MainActivity;
import com.alkhammashtalal.imuslim.R;
import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
import com.alkhammashtalal.imuslim.suhoor.SuhoorStore;

/**
 * A goal's reminder (add-on 0072-add280): its alarm arriving shows the notification with «تم» and «ذكّرني بعد ١٠
 * دقائق» (the snoozed one with «تم» alone); «تم» keeps {goal, day} on the phone for the page to take into «أهدافي»
 * (GoalStore.addMark) and closes the notification, without opening the app; «ذكّرني» sets one alarm ten minutes later.
 * After a restart, an update, the «Alarms & reminders» grant changing, or the clock or the zone changing, the kept
 * reminders are set again (GoalStore.rearm), a time already past dropped, never rung late.
 */
public class GoalReceiver extends BroadcastReceiver {

    static final String ACTION_ALARM = "com.alkhammashtalal.imuslim.goals.ALARM";
    static final String ACTION_DONE = "com.alkhammashtalal.imuslim.goals.DONE";
    static final String ACTION_SNOOZE = "com.alkhammashtalal.imuslim.goals.SNOOZE";

    /** «أهدافي» in the app, as a widget's link opens it (NativeDevice.tsx widgetPath). */
    static PendingIntent openIntent(Context ctx) {
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("imuslim://today/goals"), ctx, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, 0x474F, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static PendingIntent button(Context ctx, String action, Intent src, int code) {
        Intent i = new Intent(ctx, GoalReceiver.class).setAction(action);
        i.putExtras(src);
        return PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        if (ACTION_ALARM.equals(a)) {
            show(ctx, intent);
            return;
        }
        if (ACTION_DONE.equals(a) || ACTION_SNOOZE.equals(a)) {
            int id = intent.getIntExtra("id", 0);
            String goal = intent.getStringExtra("goal");
            String day = intent.getStringExtra("day");
            NotificationManagerCompat.from(ctx).cancel(id);
            if (ACTION_DONE.equals(a)) {
                GoalStore.addMark(ctx, goal, day);
                if (goal != null && day != null) {
                    GoalStore.cancelSnooze(ctx, goal, day);
                    GoalStore.cancelDay(ctx, goal, day);
                }
                return;
            }
            AlarmManager am = ctx.getSystemService(AlarmManager.class);
            if (am == null || goal == null || day == null) return;
            Intent x = new Intent();
            if (intent.getExtras() != null) x.putExtras(intent.getExtras());
            x.putExtra("later", true);
            long at = System.currentTimeMillis() + GoalStore.SNOOZE_MS;
            PendingIntent p = GoalStore.alarmIntent(ctx, GoalStore.snoozeCode(goal, day), x, PendingIntent.FLAG_UPDATE_CURRENT);
            try {
                if (GoalStore.exact(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            } catch (SecurityException ignored) {}
            return;
        }
        // BOOT_COMPLETED, MY_PACKAGE_REPLACED, SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED, TIME_SET, TIMEZONE_CHANGED
        GoalStore.rearm(ctx);
    }

    private static void show(Context ctx, Intent in) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        if (!nm.areNotificationsEnabled()) return;
        // the server's «ramadan» switch turned off after it was set (read in the background): «ختمة رمضان» stays quiet
        if (SuhoorRules.occasionGoalOff(in.getStringExtra("goal"), SuhoorStore.ramadanOn(ctx))) return;
        GoalStore.channels(ctx);
        // fake-clock F3 (occasions-148): an alarm that comes within two minutes of a suhoor alarm (an inexact delivery
        // after «Alarms & reminders» was withdrawn, or an announcement read here moving the suhoor) shows as a reminder
        boolean alarm = "alarm".equals(in.getStringExtra("style")) && !SuhoorStore.nearSuhoor(ctx, System.currentTimeMillis());
        boolean later = in.getBooleanExtra("later", false);
        int id = in.getIntExtra("id", 0);
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, GoalStore.channelId(alarm, in.getStringExtra("sound")))
            .setSmallIcon(R.drawable.ic_stat_muslim)
            .setColor(0xFF1E3A6B)
            .setContentTitle(in.getStringExtra("title"))
            .setContentText(in.getStringExtra("body"))
            // The goal's note, whole when the notification is opened (add-on 0072-add286 §5), not cut at one line.
            .setStyle(new NotificationCompat.BigTextStyle().bigText(in.getStringExtra("body")))
            .setAutoCancel(true)
            .setContentIntent(openIntent(ctx))
            .setCategory(alarm ? NotificationCompat.CATEGORY_ALARM : NotificationCompat.CATEGORY_REMINDER)
            .setPriority(alarm ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .addAction(0, GoalStore.word(ctx, "done", "تم"), button(ctx, ACTION_DONE, in, id));
        if (!later) b.addAction(0, GoalStore.word(ctx, "snooze", "ذكّرني بعد ١٠ دقائق"), button(ctx, ACTION_SNOOZE, in, id ^ 0x40000000));
        try {
            nm.notify(id, b.build());
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS withdrawn: nothing is shown, as for every other alert.
        }
    }
}
