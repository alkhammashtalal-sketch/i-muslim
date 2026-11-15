package com.alkhammashtalal.imuslim.video;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.ByteArrayOutputStream;
import java.io.File;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * «حفظ فيديو» (add-on 0072-add169 §٢): CardsVideoEncoder driven as the app drives it (web/src/v2/cards/video/export.ts):
 * a set of cards, each a JPEG 1080 × 1920 of its own colour, each card at rest one picture for 72 frames, the fan's turn
 * 18 pictures of one frame, the last card 90 frames; then the file read back: one track, H.264, 1080 × 1920 shown
 * upright, 3 s a card, every frame, each card's colour at its time. The file is left in the app's files/cards-video-check
 * for the review (web/scripts/cards-video-android-check.sh pulls it).
 */
@RunWith(AndroidJUnit4.class)
public class CardsVideoEncoderTest {

    private static final int[] COLORS = { 0xFF1A2E57, 0xFF0F5C4D, 0xFF963C28, 0xFFEDDCBA, 0xFF6E408C };

    private static byte[] jpeg(int k, float t) {
        Bitmap b = Bitmap.createBitmap(1080, 1920, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(COLORS[k % COLORS.length]);
        Paint p = new Paint();
        p.setColor(0x80FFFFFF);
        // a band near the top that moves with t: a turn's pictures differ, and the top is the top
        c.drawRect(0, 100 + t * 200, 1080, 140 + t * 200, p);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 92, out);
        b.recycle();
        return out.toByteArray();
    }

    private static void append(CardsVideoEncoder e, byte[] jpeg, int count) {
        Bitmap b = BitmapFactory.decodeByteArray(jpeg, 0, jpeg.length);
        e.append(b, count);
        b.recycle();
    }

    @Test
    public void writesTheCardsAsTheAppDoes() throws Exception {
        Context ctx = InstrumentationRegistry.getInstrumentation().getTargetContext();
        File dir = new File(ctx.getFilesDir(), "cards-video-check");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        File file = new File(dir, "android.mp4");
        int cards = 4;
        long t0 = System.nanoTime();
        CardsVideoEncoder e = new CardsVideoEncoder(file, 1080, 1920, 30);
        for (int k = 0; k < cards; k++) {
            boolean last = k == cards - 1;
            append(e, jpeg(k, 0), last ? 90 : 72);
            if (!last) for (int f = 0; f < 18; f++) append(e, jpeg(k, (f + 1) / 19f), 1);
        }
        e.finish();
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assertEquals(cards * 90L, e.frames());

        MediaExtractor x = new MediaExtractor();
        x.setDataSource(file.getPath());
        assertEquals("one track, the picture's: no sound", 1, x.getTrackCount());
        MediaFormat f = x.getTrackFormat(0);
        assertEquals(MediaFormat.MIMETYPE_VIDEO_AVC, f.getString(MediaFormat.KEY_MIME));
        int samples = 0;
        x.selectTrack(0);
        while (x.getSampleTime() >= 0) {
            samples++;
            x.advance();
        }
        x.release();
        assertEquals("every frame", cards * 90, samples);

        MediaMetadataRetriever r = new MediaMetadataRetriever();
        r.setDataSource(file.getPath());
        int w = Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH));
        int h = Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT));
        int rot = Integer.parseInt(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION));
        long dur = Long.parseLong(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
        assertEquals("audio", null, r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO));
        // upright 1080 × 1920 as shown (stored turned with the hint 90 where the encoder does not take the portrait size)
        if (e.turned) {
            assertEquals(1920, w);
            assertEquals(1080, h);
            assertEquals(90, rot);
        } else {
            assertEquals(1080, w);
            assertEquals(1920, h);
            assertEquals(0, rot);
        }
        assertTrue("length " + dur + " ms", Math.abs(dur - cards * 3000L) <= 40);
        // each card's colour at the middle of its time at rest, and the band at its top (shown upright)
        for (int k = 0; k < cards; k++) {
            Bitmap b = r.getFrameAtTime((k * 3000L + 1200L) * 1000L, MediaMetadataRetriever.OPTION_CLOSEST);
            assertTrue(b != null);
            int bw = b.getWidth();
            int bh = b.getHeight();
            assertEquals("shown upright", true, bh > bw);
            int mid = b.getPixel(bw / 2, bh / 2);
            int want = COLORS[k];
            assertTrue("card " + (k + 1) + " colour " + Integer.toHexString(mid), close(mid, want, 16));
            int band = b.getPixel(bw / 2, Math.round(120f * bh / 1920f));
            assertTrue("card " + (k + 1) + " band at the top " + Integer.toHexString(band), (Color.red(band) + Color.green(band) + Color.blue(band)) - (Color.red(want) + Color.green(want) + Color.blue(want)) > 30);
            b.recycle();
        }
        r.release();
        android.util.Log.i("CardsVideoEncoderTest", "OK cards=" + cards + " ms=" + dur + " frames=" + samples + " turned=" + e.turned + " bytes=" + file.length() + " written=" + ms + "ms file=" + file);
    }

    private static boolean close(int a, int b, int tol) {
        return Math.abs(Color.red(a) - Color.red(b)) <= tol && Math.abs(Color.green(a) - Color.green(b)) <= tol && Math.abs(Color.blue(a) - Color.blue(b)) <= tol;
    }
}
