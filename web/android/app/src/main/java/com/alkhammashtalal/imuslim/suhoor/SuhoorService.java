package com.alkhammashtalal.imuslim.suhoor;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.media.VolumeProvider;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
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
    private MediaSession session;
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
        NotificationCompat.Builder b = SuhoorNote.base(this, SuhoorStore.CHANNEL, sub)
            .setDeleteIntent(self(ACTION_STOP, 1))
            .setOngoing(true)
            .addAction(R.drawable.ic_media_stop, SuhoorStore.word(this, "stop", "إيقاف"), self(ACTION_STOP, 1));
        if (SuhoorRules.snoozeAt(now, fajr, SuhoorStore.exact(this)) >= 0) b.addAction(0, SuhoorStore.word(this, "snooze", "غفوة"), self(ACTION_SNOOZE, 2));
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
            boolean set = SuhoorStore.snooze(this, day, fajr, sub);
            NotificationManager nm = getSystemService(NotificationManager.class);
            // too near Fajr by now for another: it rings on, without the button, never silenced with nothing to come
            if (!set && player != null && nm != null) nm.notify(NOTIFICATION, notification(System.currentTimeMillis()));
            else stopNow();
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
        keys();
        handler.postDelayed(this::stopNow, Math.max(1000, SuhoorRules.ringUntil(now, fajr) - now));
        // The next days set again from what is kept (as a stop does on the iPhone), the server's offset read first.
        new Thread(() -> {
            SuhoorStore.readGlobal(getApplicationContext());
            SuhoorStore.rearm(getApplicationContext());
        }, "suhoor-rearm").start();
        return START_NOT_STICKY;
    }

    /** The chosen sound; and the calm tone the app carries where that one cannot play (the phone's alarm sound a file that
     *  is gone), never silence. */
    private void play() {
        Uri uri = SuhoorStore.sound(this);
        if (!play(uri == null ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : uri)) play(SuhoorStore.calm(this));
    }

    private boolean play(Uri uri) {
        release();
        if (uri == null) return false;
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(SuhoorStore.alarmAudio());
            player.setDataSource(this, uri);
            player.setLooping(true);
            player.prepare();
            player.start();
            return true;
        } catch (Exception e) {
            release();
            return false;
        }
    }

    /** Whether «إيقاف» can be pressed: the app's notifications allowed, and the suhoor's own channel not turned off. */
    private boolean shown() {
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel c = nm == null ? null : nm.getNotificationChannel(SuhoorStore.CHANNEL);
        return NotificationManagerCompat.from(this).areNotificationsEnabled() && (c == null || c.getImportance() != NotificationManager.IMPORTANCE_NONE);
    }

    /** Its notification refused, «إيقاف» shows nowhere and the ring could not be ended for five minutes. There, and there
     *  alone, the volume keys end it, as they end the adhan (AdhanService: a session that plays, its volume held here, is
     *  given the keys; and it needs its callback, without which the system's side hands it none: MediaSession.java
     *  postToCallbackDelayed). */
    private void keys() {
        if (session != null || shown()) return;
        session = new MediaSession(this, "suhoor");
        session.setPlaybackToRemote(new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 1, 1) {
            @Override
            public void onAdjustVolume(int direction) {
                SuhoorStore.noteStop(SuhoorService.this);
                stopNow();
            }
        });
        session.setCallback(new MediaSession.Callback() {
            @Override
            public void onStop() {
                SuhoorStore.noteStop(SuhoorService.this);
                stopNow();
            }
        });
        session.setPlaybackState(new PlaybackState.Builder().setState(PlaybackState.STATE_PLAYING, 0, 1f).setActions(PlaybackState.ACTION_STOP).build());
        session.setActive(true);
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

    private void endKeys() {
        if (session == null) return;
        session.setActive(false);
        session.release();
        session = null;
    }

    private void stopNow() {
        handler.removeCallbacksAndMessages(null);
        endKeys();
        release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        endKeys();
        release();
        super.onDestroy();
    }
}
