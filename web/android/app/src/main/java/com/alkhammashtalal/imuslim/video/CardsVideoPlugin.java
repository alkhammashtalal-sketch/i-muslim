package com.alkhammashtalal.imuslim.video;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * «حفظ فيديو» of «شارك العلم» (add-on 0072-add169 §٢), the Android side of web/src/v2/cards/video/export.ts, the same
 * calls as the iPhone's (web/ios/App/App/CardsVideoPlugin.swift): the fan's pictures written as a clip by MediaCodec and
 * MediaMuxer (CardsVideoEncoder) into the app's cache folder; the clips added to the gallery through MediaStore (Movies,
 * the app's own items: no storage permission from Android 10, the app's least); shared as files through the system's
 * share sheet (@capacitor/share, the cache folder lent by the app's FileProvider, res/xml/file_paths.xml). No server,
 * no sound. Registered in MainActivity.
 *   start  { width, height, fps, name, fresh } → { id }   (fresh: the folder's earlier clips removed first)
 *   frame  { id, data: base64 JPEG, count }  → { frames }
 *   finish { id }                            → { uri, frames }
 *   cancel { id }
 *   save   { paths: [file URI of each clip] } → { saved }
 * MediaStore: https://developer.android.com/training/data-storage/shared/media#add-item ,
 * https://developer.android.com/reference/android/provider/MediaStore.MediaColumns#IS_PENDING
 */
@CapacitorPlugin(name = "CardsVideo")
public class CardsVideoPlugin extends Plugin {

    /** The writing's own thread: an encoder's drawing context belongs to the thread that made it. */
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    /** Touched on `worker` only. */
    private final Map<String, CardsVideoEncoder> encoders = new HashMap<>();

    private File folder() {
        return new File(getContext().getCacheDir(), "cards-video");
    }

    @PluginMethod
    public void start(PluginCall call) {
        int width = call.getInt("width", 1080);
        int height = call.getInt("height", 1920);
        int fps = call.getInt("fps", 30);
        boolean fresh = Boolean.TRUE.equals(call.getBoolean("fresh", false));
        // the name alone, never a path
        String name = call.getString("name", "video.mp4").replace('/', '-');
        worker.execute(() -> {
            File dir = folder();
            if (fresh) {
                for (CardsVideoEncoder e : encoders.values()) e.cancel();
                encoders.clear();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
                    f.delete();
            }
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
            try {
                CardsVideoEncoder e = new CardsVideoEncoder(new File(dir, name), width, height, fps);
                String id = UUID.randomUUID().toString();
                encoders.put(id, e);
                JSObject ret = new JSObject();
                ret.put("id", id);
                ret.put("turned", e.turned);
                call.resolve(ret);
            } catch (IOException | RuntimeException e) {
                call.reject("not started: " + e.getMessage());
            }
        });
    }

    @PluginMethod
    public void frame(PluginCall call) {
        String id = call.getString("id", "");
        String data = call.getString("data");
        int count = call.getInt("count", 1);
        if (data == null) {
            call.reject("no frame");
            return;
        }
        worker.execute(() -> {
            CardsVideoEncoder e = encoders.get(id);
            if (e == null) {
                call.reject("no video");
                return;
            }
            try {
                byte[] bytes = Base64.decode(data, Base64.DEFAULT);
                Bitmap b = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (b == null) throw new IllegalArgumentException("the picture could not be read");
                e.append(b, count);
                b.recycle();
                JSObject ret = new JSObject();
                ret.put("frames", e.frames());
                call.resolve(ret);
            } catch (RuntimeException err) {
                e.cancel();
                encoders.remove(id);
                call.reject("frame: " + err.getMessage());
            }
        });
    }

    @PluginMethod
    public void finish(PluginCall call) {
        String id = call.getString("id", "");
        worker.execute(() -> {
            CardsVideoEncoder e = encoders.remove(id);
            if (e == null) {
                call.reject("no video");
                return;
            }
            try {
                e.finish();
                JSObject ret = new JSObject();
                ret.put("uri", Uri.fromFile(e.file).toString());
                ret.put("frames", e.frames());
                call.resolve(ret);
            } catch (RuntimeException err) {
                e.cancel();
                call.reject("not finished: " + err.getMessage());
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("id", "");
        worker.execute(() -> {
            CardsVideoEncoder e = encoders.remove(id);
            if (e != null) e.cancel();
            call.resolve();
        });
    }

    @PluginMethod
    public void save(PluginCall call) {
        JSArray paths = call.getArray("paths");
        List<File> files = new ArrayList<>();
        try {
            String dir = folder().getCanonicalPath() + File.separator;
            for (int i = 0; paths != null && i < paths.length(); i++) {
                String p = paths.getString(i);
                File f = new File(p.startsWith("file:") ? Uri.parse(p).getPath() : p);
                // only the clips this plugin wrote
                if (!f.getCanonicalPath().startsWith(dir) || !f.isFile()) throw new IOException("not a clip");
                files.add(f);
            }
        } catch (Exception e) {
            call.reject("no files");
            return;
        }
        if (files.isEmpty()) {
            call.reject("no files");
            return;
        }
        worker.execute(() -> {
            ContentResolver cr = getContext().getContentResolver();
            Uri where = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            int saved = 0;
            try {
                for (File f : files) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Video.Media.DISPLAY_NAME, f.getName());
                    v.put(MediaStore.Video.Media.MIME_TYPE, "video/mp4");
                    v.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES);
                    v.put(MediaStore.Video.Media.IS_PENDING, 1);
                    Uri item = cr.insert(where, v);
                    if (item == null) throw new IOException("not added");
                    try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(item)) {
                        if (out == null) throw new IOException("not opened");
                        byte[] buf = new byte[1 << 16];
                        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
                    } catch (IOException e) {
                        cr.delete(item, null, null);
                        throw e;
                    }
                    v.clear();
                    v.put(MediaStore.Video.Media.IS_PENDING, 0);
                    cr.update(item, v, null, null);
                    saved++;
                }
                JSObject ret = new JSObject();
                ret.put("saved", saved);
                call.resolve(ret);
            } catch (IOException | RuntimeException e) {
                call.reject("not saved: " + e.getMessage());
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        worker.execute(() -> {
            for (CardsVideoEncoder e : encoders.values()) e.cancel();
            encoders.clear();
        });
        worker.shutdown();
    }
}
