package com.alkhammashtalal.imuslim;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.Settings;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONObject;

/**
 * The alerts' sounds on Android (add-ons 0072-add18 §1, 0072-add20 §1), with the iPhone's name and methods
 * (AlertSounds: status, prepare, channels; web/src/native/alert-sounds-device.ts):
 *   - prepare: one recorded sound from our own server (the Worker's static /sounds/…) into the app's files/sounds, kept
 *     only when its SHA-256 is the manifest's and it lasts less than 30 seconds; older editions go;
 *   - channels: one notification channel per sound (on Android 8+ the sound belongs to the channel): the phone's own
 *     sound, the calm tone in res/raw, or a downloaded file through the app's FileProvider, readable by the system UI.
 *     A downloaded sound's channel id carries its file's hash, because Android keeps a channel's sound for good.
 * Any failure leaves the phone's sound (the plugin's own default channel). Nothing here is sent anywhere.
 */
@CapacitorPlugin(name = "AlertSounds")
public class AlertSoundsPlugin extends Plugin {

    static final int MAX_BYTES = 5_000_000;
    static final Pattern NAME = Pattern.compile("^muslim-([a-z0-9-]+)-([0-9a-f]{12})\\.(ogg|m4a|wav)$");

    private File dir() {
        File d = new File(getContext().getFilesDir(), "sounds");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    /** slot id → file name of the kept files; and channel:key → channel id for the channels made. */
    private JSObject ready() {
        JSObject out = new JSObject();
        java.util.Set<String> kept = new java.util.HashSet<>();
        String[] names = dir().list();
        if (names != null) {
            java.util.Arrays.sort(names);
            for (String n : names) {
                Matcher m = NAME.matcher(n);
                if (m.matches()) {
                    out.put(m.group(1), n);
                    kept.add(m.group(2));
                }
            }
        }
        NotificationManager nm = getContext().getSystemService(NotificationManager.class);
        if (nm != null) {
            // channel:<key> names the edition whose file is kept (AlertChannels.ready), never the channel the system
            // lists last: after a new edition, the old channel's file is gone and its alert would ring nothing.
            for (java.util.Map.Entry<String, String> e : AlertChannels.ready(channelIds(nm), kept).entrySet()) out.put(e.getKey(), e.getValue());
        }
        return out;
    }

    private static java.util.List<String> channelIds(NotificationManager nm) {
        java.util.List<String> ids = new java.util.ArrayList<>();
        for (NotificationChannel c : nm.getNotificationChannels()) ids.add(c.getId());
        return ids;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ready", ready());
        call.resolve(r);
    }

    static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) md.update(b, 0, n);
        }
        StringBuilder sb = new StringBuilder();
        for (byte x : md.digest()) sb.append(String.format(Locale.US, "%02x", x));
        return sb.toString();
    }

    /** Why a file may not ring an alert, or null. */
    static String problem(File f, String sha, double maxSeconds) {
        if (!f.exists() || f.length() <= 0 || f.length() > MAX_BYTES) return "bytes";
        try {
            if (!sha256(f).equalsIgnoreCase(sha)) return "sha256";
        } catch (Exception e) {
            return "sha256";
        }
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(f.getAbsolutePath());
            String d = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            long ms = d == null ? 0 : Long.parseLong(d);
            if (ms <= 0) return "format";
            if (ms >= maxSeconds * 1000) return "too_long";
        } catch (Exception e) {
            return "format";
        } finally {
            try {
                r.release();
            } catch (Exception ignored) {}
        }
        return null;
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        final String id = call.getString("id");
        final String url = call.getString("url");
        final String sha = call.getString("sha256");
        final String name = call.getString("name");
        final double maxSeconds = call.getDouble("maxSeconds", 30.0);
        if (id == null || url == null || !url.startsWith("https://") || sha == null || name == null || !NAME.matcher(name).matches() || !name.startsWith("muslim-" + id + "-")) {
            fail(call, "input");
            return;
        }
        final File target = new File(dir(), name);
        if (problem(target, sha, maxSeconds) == null) {
            JSObject ok = new JSObject();
            ok.put("ok", true);
            call.resolve(ok);
            return;
        }
        new Thread(() -> {
            File tmp = new File(getContext().getCacheDir(), name);
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new Exception("download");
                long total = 0;
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(tmp)) {
                    byte[] b = new byte[16384];
                    int n;
                    while ((n = in.read(b)) > 0) {
                        total += n;
                        if (total > MAX_BYTES) throw new Exception("bytes");
                        out.write(b, 0, n);
                    }
                }
                String p = problem(tmp, sha, maxSeconds);
                if (p != null) {
                    tmp.delete();
                    fail(call, p);
                    return;
                }
                String[] names = dir().list();
                if (names != null) for (String n : names) if (n.startsWith("muslim-" + id + "-") && NAME.matcher(n).matches()) new File(dir(), n).delete();
                if (!tmp.renameTo(target)) {
                    fail(call, "move");
                    return;
                }
                JSObject ok = new JSObject();
                ok.put("ok", true);
                call.resolve(ok);
            } catch (Exception e) {
                tmp.delete();
                fail(call, "download");
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }

    private static void fail(PluginCall call, String why) {
        JSObject r = new JSObject();
        r.put("ok", false);
        r.put("error", why);
        call.resolve(r);
    }

    /** Make each channel once: {key, name, raw?, file?}. The channel's id is alert-<key>, with the file's hash for a
     *  downloaded sound. Returns ready() after. */
    @PluginMethod
    public void channels(PluginCall call) {
        Context ctx = getContext();
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        JSArray list = call.getArray("channels");
        if (nm != null && list != null) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .build();
            for (int i = 0; i < list.length(); i++) {
                JSONObject o = list.optJSONObject(i);
                if (o == null) continue;
                String key = o.optString("key", "");
                String label = o.optString("name", key);
                String raw = o.optString("raw", "");
                String file = o.optString("file", "");
                boolean silent = o.optBoolean("silent", false);
                if (!key.matches("[a-z0-9-]+")) continue;
                Uri sound;
                String id = "alert-" + key;
                if (silent) {
                    // A prayer's «اهتزاز فقط» or «صامت» («لكل صلاة صوتها»): no sound; vibrating or not.
                    sound = null;
                } else if (!file.isEmpty()) {
                    Matcher m = NAME.matcher(file);
                    File f = new File(dir(), file);
                    if (!m.matches() || !f.exists()) continue;
                    id = id + "-" + m.group(2);
                    sound = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", f);
                    ctx.grantUriPermission("com.android.systemui", sound, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    // The other editions of this sound (alert-<key>-<another sha12>) ring files that are gone: deleted,
                    // so no alert can land on them (AlertChannels.stale).
                    for (String old : AlertChannels.stale(id, channelIds(nm))) nm.deleteNotificationChannel(old);
                } else if (!raw.isEmpty()) {
                    int res = ctx.getResources().getIdentifier(raw, "raw", ctx.getPackageName());
                    if (res == 0) continue;
                    sound = Uri.parse(ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + ctx.getPackageName() + "/raw/" + raw);
                } else {
                    sound = Settings.System.DEFAULT_NOTIFICATION_URI;
                }
                NotificationChannel had = nm.getNotificationChannel(id);
                if (had != null) {
                    // The name follows the interface language; the sound stays as made.
                    if (!label.contentEquals(had.getName())) {
                        had.setName(label);
                        nm.createNotificationChannel(had);
                    }
                    continue;
                }
                NotificationChannel ch = new NotificationChannel(id, label, NotificationManager.IMPORTANCE_HIGH);
                // «صامت»: the notification shows without popping over the screen.
                if (silent && !o.optBoolean("vibrate", false)) ch.setImportance(NotificationManager.IMPORTANCE_DEFAULT);
                ch.setSound(sound, sound == null ? null : attrs);
                ch.enableVibration(!silent || o.optBoolean("vibrate", false));
                if (silent && o.optBoolean("vibrate", false)) ch.setVibrationPattern(new long[] {0, 400, 200, 400});
                nm.createNotificationChannel(ch);
            }
        }
        JSObject r = new JSObject();
        r.put("ready", ready());
        call.resolve(r);
    }

    // «لكل صلاة صوتها» (add-on 0072-add163 §٣.6; web/src/native/adhan-device.ts): the phone's own voices, the spoken
    // reminder made on the phone, and the settings' «استمع».

    static final Pattern SPOKEN = Pattern.compile("^spoken-(fajr|dhuhr|asr|maghrib|isha)-[a-z]{2,3}$");

    /** The engine's voices for a language that need no network and are installed (as VoicesPlugin). */
    @PluginMethod
    public void voices(PluginCall call) {
        final String lang = call.getString("lang", "ar").toLowerCase(Locale.ROOT);
        withEngine(call, (tts) -> {
            JSArray out = new JSArray();
            try {
                java.util.Set<Voice> voices = tts.getVoices();
                if (voices != null)
                    for (Voice v : voices) {
                        java.util.Set<String> f = v.getFeatures();
                        if (v.isNetworkConnectionRequired() || (f != null && f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))) continue;
                        String l = v.getLocale().toLanguageTag().toLowerCase(Locale.ROOT);
                        if (!l.equals(lang) && !l.startsWith(lang + "-")) continue;
                        JSObject o = new JSObject();
                        o.put("id", v.getName());
                        o.put("name", v.getName());
                        o.put("lang", v.getLocale().toLanguageTag());
                        // The engine says no gender; a name that carries one («…-male», «#male_1») is read, else none.
                        String n = v.getName().toLowerCase(Locale.ROOT);
                        o.put("gender", n.contains("female") ? "female" : n.contains("male") ? "male" : "unspecified");
                        o.put("quality", v.getQuality() >= Voice.QUALITY_VERY_HIGH ? "enhanced" : "default");
                        out.put(o);
                    }
            } catch (RuntimeException ignored) {}
            JSObject r = new JSObject();
            r.put("voices", out);
            call.resolve(r);
            return true;
        });
    }

    interface Use {
        /** Return true when done with the engine (it is shut down then). */
        boolean with(TextToSpeech tts);
    }

    private void withEngine(PluginCall call, Use use) {
        final TextToSpeech[] engine = new TextToSpeech[1];
        final Handler main = new Handler(Looper.getMainLooper());
        main.post(() -> engine[0] = new TextToSpeech(getContext(), (status) -> main.post(() -> {
            TextToSpeech tts = engine[0];
            if (status != TextToSpeech.SUCCESS || tts == null) {
                if (tts != null) tts.shutdown();
                fail(call, "engine");
                return;
            }
            if (use.with(tts)) tts.shutdown();
        })));
    }

    /**
     * The spoken reminder into files/sounds as WAV, by the phone's own engine:
     *   public int synthesizeToFile (CharSequence text, Bundle params, File file, String utteranceId)  (API 21)
     * «Synthesizes the given text to a file using the specified parameters. This method is asynchronous»
     * (developer.android.com/reference/android/speech/tts/TextToSpeech#synthesizeToFile(java.lang.CharSequence,%20android.os.Bundle,%20java.io.File,%20java.lang.String)),
     * its end told by UtteranceProgressListener.onDone. The file is named muslim-<id>-<hash>.wav (the hash of the words,
     * the language and the voice); older editions go. No offline voice for the language: `noVoice`.
     */
    @PluginMethod
    public void synthesize(PluginCall call) {
        final String id = call.getString("id");
        final String text = call.getString("text");
        final String lang = call.getString("lang");
        final String voiceName = call.getString("voice");
        if (id == null || !SPOKEN.matcher(id).matches() || text == null || text.isEmpty() || text.length() > 200 || lang == null) {
            fail(call, "input");
            return;
        }
        withEngine(call, (tts) -> {
            Voice chosen = null;
            try {
                java.util.Set<Voice> voices = tts.getVoices();
                if (voices != null)
                    for (Voice v : voices) {
                        java.util.Set<String> f = v.getFeatures();
                        boolean offline = !v.isNetworkConnectionRequired() && (f == null || !f.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED));
                        String l = v.getLocale().toLanguageTag().toLowerCase(Locale.ROOT);
                        if (!offline || !(l.equals(lang) || l.startsWith(lang + "-"))) continue;
                        if (voiceName != null && v.getName().equals(voiceName)) {
                            chosen = v;
                            break;
                        }
                        if (chosen == null) chosen = v;
                    }
            } catch (RuntimeException ignored) {}
            if (chosen == null) {
                fail(call, "noVoice");
                return true;
            }
            tts.setVoice(chosen);
            final String name;
            try {
                MessageDigest md = MessageDigest.getInstance("SHA-256");
                byte[] d = md.digest((text + "|" + lang + "|" + chosen.getName()).getBytes("UTF-8"));
                StringBuilder sb = new StringBuilder();
                for (int i = 0; i < 6; i++) sb.append(String.format(Locale.US, "%02x", d[i]));
                name = "muslim-" + id + "-" + sb + ".wav";
            } catch (Exception e) {
                fail(call, "hash");
                return true;
            }
            final File target = new File(dir(), name);
            if (target.exists() && target.length() > 44) {
                JSObject ok = new JSObject();
                ok.put("ok", true);
                ok.put("name", name);
                call.resolve(ok);
                return true;
            }
            final File tmp = new File(getContext().getCacheDir(), name);
            tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String u) {}

                @Override
                public void onDone(String u) {
                    String[] names = dir().list();
                    if (names != null) for (String n : names) if (n.startsWith("muslim-" + id + "-") && NAME.matcher(n).matches()) new File(dir(), n).delete();
                    boolean moved = tmp.length() > 44 && tmp.renameTo(target);
                    if (moved) {
                        JSObject ok = new JSObject();
                        ok.put("ok", true);
                        ok.put("name", name);
                        call.resolve(ok);
                    } else fail(call, "write");
                    tts.shutdown();
                }

                @Override
                public void onError(String u) {
                    tmp.delete();
                    fail(call, "engine");
                    tts.shutdown();
                }
            });
            if (tts.synthesizeToFile(text, new Bundle(), tmp, id) != TextToSpeech.SUCCESS) {
                fail(call, "engine");
                return true;
            }
            return false;
        });
    }

    private static MediaPlayer player;

    /** «استمع»: a kept file (`name`) or the calm tone in res/raw (`calm`), at `volume`, as media. */
    @PluginMethod
    public void preview(PluginCall call) {
        final float volume = (float) Math.max(0, Math.min(1, call.getDouble("volume", 1.0)));
        final String name = call.getString("name");
        final boolean calm = Boolean.TRUE.equals(call.getBoolean("calm", false));
        // «صوت النظام» heard from the settings (add-on 0072-add267 §3): the phone's default notification sound.
        final boolean system = Boolean.TRUE.equals(call.getBoolean("system", false));
        new Handler(Looper.getMainLooper()).post(() -> {
            stopPlayer();
            try {
                MediaPlayer p;
                if (system) {
                    android.net.Uri uri = android.media.RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION);
                    if (uri == null) throw new Exception("system");
                    p = new MediaPlayer();
                    p.setDataSource(getContext(), uri);
                    p.prepare();
                } else if (calm) {
                    int res = getContext().getResources().getIdentifier("muslim_calm", "raw", getContext().getPackageName());
                    p = MediaPlayer.create(getContext(), res);
                } else {
                    if (name == null || !NAME.matcher(name).matches()) throw new Exception("name");
                    p = new MediaPlayer();
                    p.setDataSource(new File(dir(), name).getAbsolutePath());
                    p.prepare();
                }
                if (p == null) throw new Exception("create");
                p.setVolume(volume, volume);
                p.setOnCompletionListener((mp) -> stopPlayer());
                p.start();
                player = p;
                JSObject ok = new JSObject();
                ok.put("ok", true);
                ok.put("seconds", Math.max(0, p.getDuration()) / 1000.0);
                call.resolve(ok);
            } catch (Exception e) {
                JSObject r = new JSObject();
                r.put("ok", false);
                call.resolve(r);
            }
        });
    }

    private static void stopPlayer() {
        if (player != null) {
            try {
                player.stop();
            } catch (Exception ignored) {}
            player.release();
            player = null;
        }
    }

    @PluginMethod
    public void stopPreview(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> {
            stopPlayer();
            call.resolve();
        });
    }
}
