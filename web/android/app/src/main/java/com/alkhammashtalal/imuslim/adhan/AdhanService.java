package com.alkhammashtalal.imuslim.adhan;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.VolumeProvider;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import com.alkhammashtalal.imuslim.R;
import java.io.File;

/**
 * The full adhan at a prayer's time (add-on 0072-add163 §٣.3; web/src/native/android/adhan-alarm.ts), started by
 * AdhanReceiver from an exact alarm: a foreground service that plays the verified recording of a person (never a
 * machine voice) once, to its end, with «إيقاف» in its notification, and stops.
 *
 * The type: mediaPlayback («Continue audio or video playback from the background», permission
 * FOREGROUND_SERVICE_MEDIA_PLAYBACK, no runtime prerequisite) rather than specialUse («any valid foreground service use
 * cases that aren't covered by the other foreground service types», with a free-form reason reviewed in the Play
 * Console): https://developer.android.com/develop/background-work/services/fgs/service-types. Playing a sound the person
 * chose is what mediaPlayback covers; specialUse stays the plan B if Play's review asks (relay/w1/0072-review-queue/
 * adhan-1.3/build.md). An exact alarm may start a foreground service from the background: «exact alarms aren't affected
 * by foreground service launch restrictions» (developer.android.com/develop/background-work/services/alarms/schedule).
 *
 * The sound plays as an alarm (AudioAttributes.USAGE_ALARM): the alarm volume the person sets on the phone, times the
 * app's own level. The volume keys stop it: the media session takes them with remote volume handling
 * (MediaSession.setPlaybackToRemote: «This must be called to receive volume button events, otherwise the system will
 * adjust the appropriate stream volume for this session»,
 * developer.android.com/reference/android/media/session/MediaSession#setPlaybackToRemote(android.media.VolumeProvider)).
 * Whether every phone routes the keys to it with the screen locked is for a test on a phone.
 */
public class AdhanService extends Service {

    static final String CHANNEL = "adhan-service";
    static final int NOTIFICATION = 7311;
    static final String ACTION_PLAY = "com.alkhammashtalal.imuslim.adhan.PLAY";
    static final String ACTION_STOP = "com.alkhammashtalal.imuslim.adhan.STOP";

    private MediaPlayer player;
    private MediaSession session;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    static File soundsDir(Context ctx) {
        return new File(ctx.getFilesDir(), "sounds");
    }

    private void channel(String name) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel had = nm.getNotificationChannel(CHANNEL);
        if (had != null) {
            if (name != null && !name.contentEquals(had.getName())) {
                had.setName(name);
                nm.createNotificationChannel(had);
            }
            return;
        }
        // The sound is the service's own (the recording): the channel itself makes none.
        NotificationChannel c = new NotificationChannel(CHANNEL, name == null ? getString(R.string.adhan_channel) : name, NotificationManager.IMPORTANCE_HIGH);
        c.setSound(null, null);
        c.enableVibration(false);
        // «الأذان يُسمع دائمًا» (add-on 0072-add284): with the person's «Do Not Disturb» access, the adhan's notification
        // shows through it too (the recording itself plays on the alarm stream).
        if (nm.isNotificationPolicyAccessGranted()) c.setBypassDnd(true);
        nm.createNotificationChannel(c);
    }

    private Notification notification(String title, String body, String stop, String prayer) {
        PendingIntent tap = PendingIntent.getActivity(this, 0, AdhanAlarmPlugin.openIntent(this, prayer), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent end = PendingIntent.getService(this, 1, new Intent(this, AdhanService.class).setAction(ACTION_STOP), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_muslim)
            .setColor(0xFF1E3A6B)
            .setContentTitle(title)
            .setContentText(body)
            .setContentIntent(tap)
            .setDeleteIntent(end)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .addAction(R.drawable.ic_media_stop, stop, end)
            .build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopNow();
            return START_NOT_STICKY;
        }
        String file = intent.getStringExtra("file");
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String stop = intent.getStringExtra("stop");
        float volume = intent.getFloatExtra("volume", 1f);
        channel(intent.getStringExtra("channel"));
        Notification n = notification(title == null ? "" : title, body == null ? "" : body, stop == null ? getString(R.string.adhan_stop) : stop, intent.getStringExtra("prayer"));
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0;
        ServiceCompat.startForeground(this, NOTIFICATION, n, type);
        File f = file == null ? null : new File(soundsDir(this), file);
        // The recording gone (a new edition took its place and the app closed before it planned again) or not playing: the
        // prayer's own notification on its channel, never silence.
        if (f == null || !AdhanAlarmPlugin.SOUND.matcher(f.getName()).matches() || !f.exists() || !play(f, Math.max(0f, Math.min(1f, volume)))) {
            AdhanAlarmPlugin.notifyPrayer(this, intent);
            stopNow();
        }
        return START_NOT_STICKY;
    }

    private boolean play(File f, float volume) {
        release();
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            player.setDataSource(f.getAbsolutePath());
            player.setVolume(volume, volume);
            player.setOnCompletionListener((mp) -> stopNow());
            player.setOnErrorListener((mp, what, extra) -> {
                stopNow();
                return true;
            });
            player.prepare();
            player.start();
        } catch (Exception e) {
            return false;
        }
        // The volume keys end the adhan (remote volume handling: the system hands this session the keys).
        session = new MediaSession(this, "adhan");
        session.setPlaybackToRemote(new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE, 1, 1) {
            @Override
            public void onAdjustVolume(int direction) {
                stopNow();
            }
        });
        // Playing, as the system routes the keys to the session that plays.
        session.setPlaybackState(new PlaybackState.Builder().setState(PlaybackState.STATE_PLAYING, 0, 1f).setActions(PlaybackState.ACTION_STOP).build());
        session.setCallback(new MediaSession.Callback() {
            @Override
            public void onStop() {
                stopNow();
            }
        });
        session.setActive(true);
        return true;
    }

    private void release() {
        if (player != null) {
            try {
                player.stop();
            } catch (Exception ignored) {}
            player.release();
            player = null;
        }
        if (session != null) {
            session.setActive(false);
            session.release();
            session = null;
        }
    }

    private void stopNow() {
        release();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        release();
        super.onDestroy();
    }
}
