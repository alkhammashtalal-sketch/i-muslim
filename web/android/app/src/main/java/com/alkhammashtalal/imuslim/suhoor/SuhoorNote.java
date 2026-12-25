package com.alkhammashtalal.imuslim.suhoor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.RingtoneManager;
import android.net.Uri;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.alkhammashtalal.imuslim.R;

/**
 * «منبّه السحور» where no service may start (the review of ramadan-screens-1224, 24 December 2026). Without «Alarms &
 * reminders», which a new install is refused by default from Android 14 on, the alarm arrives as an inexact one, and from
 * Android 12 on no foreground service may start from it: SuhoorService never rang then. It rings as a notification: the
 * phone's alarm sound or the calm tone at the alarm's volume (USAGE_ALARM), repeated until it is answered
 * (FLAG_INSISTENT), with the same words, «إيقاف» and «غفوة», and it goes by itself when the service would stop
 * (SuhoorRules.ringUntil). Never the adhan's sound. With the notifications refused as well nothing can come, and the
 * page says what to allow (web/src/native/suhoor-way.ts).
 */
final class SuhoorNote {

    static final String ACTION_STOP = "com.alkhammashtalal.imuslim.suhoor.NOTE_STOP";
    static final String ACTION_SNOOZE = "com.alkhammashtalal.imuslim.suhoor.NOTE_SNOOZE";
    private static final String CHANNEL = "suhoor-note-";

    private SuhoorNote() {}

    /** Its words and its look, the same for both ways of ringing. */
    static NotificationCompat.Builder base(Context ctx, String channel, String sub) {
        return new NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_muslim)
            .setColor(0xFF1E3A6B)
            .setContentTitle(SuhoorStore.word(ctx, "title", "السحور"))
            .setContentText(sub)
            // Whole when the notification is opened, not cut at one line, as the goals' (GoalReceiver): on the thirtieth of
            // Ramadan it says what to do either way (web/src/native/suhoor-strings.ts `doubt`), and half of it would mislead.
            .setStyle(new NotificationCompat.BigTextStyle().bigText(sub))
            .setContentIntent(SuhoorReceiver.openIntent(ctx))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC);
    }

    /** A channel keeps its sound for good, so each of the two sounds has its own; the phone's settings show the one in
     *  use alone, made the first time it rings this way. */
    private static String channel(Context ctx) {
        Uri gentle = SuhoorStore.sound(ctx);
        String id = CHANNEL + (gentle == null ? "default" : "gentle");
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return id;
        nm.deleteNotificationChannel(CHANNEL + (gentle == null ? "gentle" : "default"));
        NotificationChannel c = new NotificationChannel(id, SuhoorStore.word(ctx, "title", "السحور"), NotificationManager.IMPORTANCE_HIGH);
        c.setSound(gentle == null ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : gentle, SuhoorStore.alarmAudio());
        c.enableVibration(true);
        if (nm.isNotificationPolicyAccessGranted()) c.setBypassDnd(true);
        nm.createNotificationChannel(c);
        return id;
    }

    private static PendingIntent button(Context ctx, String action, Intent alarm, int code) {
        Intent i = new Intent(ctx, SuhoorReceiver.class).setAction(action);
        i.putExtras(alarm);
        return PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** The alarm `alarm` (SuhoorStore.alarmIntent) rings now, as SuhoorService would. */
    static void ring(Context ctx, Intent alarm) {
        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        if (!nm.areNotificationsEnabled()) return;
        long now = System.currentTimeMillis();
        long fajr = alarm.getLongExtra("fajr", 0);
        PendingIntent stop = button(ctx, ACTION_STOP, alarm, 1);
        NotificationCompat.Builder b = base(ctx, channel(ctx), alarm.getStringExtra("sub"))
            .setDeleteIntent(stop)
            // a tap opens the Ramadan page, and the sound stops with the notification
            .setAutoCancel(true)
            .setTimeoutAfter(Math.max(1000, SuhoorRules.ringUntil(now, fajr) - now))
            .addAction(R.drawable.ic_media_stop, SuhoorStore.word(ctx, "stop", "إيقاف"), stop);
        if (SuhoorRules.snoozeAt(now, fajr, SuhoorStore.exact(ctx)) >= 0) b.addAction(0, SuhoorStore.word(ctx, "snooze", "غفوة"), button(ctx, ACTION_SNOOZE, alarm, 2));
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT;
        try {
            nm.notify(SuhoorService.NOTIFICATION, n);
            SuhoorStore.noteRing(ctx, now);
        } catch (SecurityException ignored) {
            // POST_NOTIFICATIONS withdrawn at this moment: nothing is shown, as for every other alert
        }
    }

    /** «إيقاف», «غفوة», or the notification swiped away: silent at once; then as SuhoorService does. */
    static void answered(Context ctx, Intent intent) {
        NotificationManagerCompat.from(ctx).cancel(SuhoorService.NOTIFICATION);
        long fajr = intent.getLongExtra("fajr", 0);
        if (!ACTION_SNOOZE.equals(intent.getAction())) SuhoorStore.noteStop(ctx);
        // too near Fajr by now for another: it rings on, without the button, never silenced with nothing to come
        else if (!SuhoorStore.snooze(ctx, intent.getStringExtra("day"), fajr, intent.getStringExtra("sub")) && System.currentTimeMillis() < fajr) ring(ctx, intent);
    }
}
