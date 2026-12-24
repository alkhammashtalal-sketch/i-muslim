package com.alkhammashtalal.imuslim.suhoor;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import com.alkhammashtalal.imuslim.R;

/**
 * «منبّه السحور» ringing (Ramadan 1.4.0): a foreground service, as the adhan's (adhan/AdhanService.java, mediaPlayback),
 * that loops the phone's alarm sound, or the app's calm tone, on the alarm stream (USAGE_ALARM: the alarm volume,
 * through silent mode), with «إيقاف» and, while ten more minutes still ring a minute before Fajr, «غفوة». It stops by
 * itself after five minutes or at Fajr (SuhoorRules.ringUntil). Never the adhan's sound. Its own service, so the adhan's
 * stays exactly as it is.
 */
public class SuhoorService extends Service {

    static final int NOTIFICATION = 7312;
    static final String ACTION_RING = "com.alkhammashtalal.imuslim.suhoor.RING";
    static final String ACTION_STOP = "com.alkhammashtalal.imuslim.suhoor.STOP";
    static final String ACTION_SNOOZE = "com.alkhammashtalal.imuslim.suhoor.SNOOZE";

    private MediaPlayer player;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private String day;
    private long fajr;
    private String sub;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private PendingIntent self(String action, int code) {
        Intent i = new Intent(this, SuhoorService.class).setAction(action);
        i.putExtra("day", day);
        i.putExtra("fajr", fajr);
        i.putExtra("sub", sub);
        return PendingIntent.getService(this, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private Notification notification(long now) {
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, SuhoorStore.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_muslim)
            .setColor(0xFF1E3A6B)
            .setContentTitle(SuhoorStore.word(this, "title", "السحور"))
            .setContentText(sub)
            .setContentIntent(SuhoorReceiver.openIntent(this))
            .setDeleteIntent(self(ACTION_STOP, 1))
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .addAction(R.drawable.ic_media_stop, SuhoorStore.word(this, "stop", "إيقاف"), self(ACTION_STOP, 1));
        if (SuhoorRules.snoozeAt(now, fajr) >= 0) b.addAction(0, SuhoorStore.word(this, "snooze", "غفوة"), self(ACTION_SNOOZE, 2));
        return b.build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String a = intent == null ? null : intent.getAction();
        if (intent != null) {
            day = intent.getStringExtra("day");
            fajr = intent.getLongExtra("fajr", 0);
            sub = intent.getStringExtra("sub");
        }
        if (ACTION_SNOOZE.equals(a)) {
            SuhoorStore.snooze(this, day, fajr, sub);
            stopNow();
            return START_NOT_STICKY;
        }
        if (!ACTION_RING.equals(a)) {
            // «إيقاف» or the notification swiped away: the person stopped it (the rating's quiet, review-rules.ts)
            if (ACTION_STOP.equals(a)) SuhoorStore.noteStop(this);
            stopNow();
            return START_NOT_STICKY;
        }
        long now = System.currentTimeMillis();
        SuhoorStore.noteRing(this, now);
        SuhoorStore.channel(this);
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0;
        ServiceCompat.startForeground(this, NOTIFICATION, notification(now), type);
        play();
        handler.postDelayed(this::stopNow, Math.max(1000, SuhoorRules.ringUntil(now, fajr) - now));
        // The next days set again from what is kept (as a stop does on the iPhone), the server's offset read first.
        new Thread(() -> {
            SuhoorStore.readGlobal(getApplicationContext());
            SuhoorStore.rearm(getApplicationContext());
        }, "suhoor-rearm").start();
        return START_NOT_STICKY;
    }

    private void play() {
        release();
        Uri uri = SuhoorStore.sound(this);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(SuhoorStore.alarmAudio());
            player.setDataSource(this, uri);
            player.setLooping(true);
            player.prepare();
            player.start();
        } catch (Exception e) {
            release();
        }
    }

    private void release() {
        if (player != null) {
            try {
                player.stop();
            } catch (Exception ignored) {}
            player.release();
            player = null;
        }
    }

    private void stopNow() {
        handler.removeCallbacksAndMessages(null);
        release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        release();
        super.onDestroy();
    }
}
