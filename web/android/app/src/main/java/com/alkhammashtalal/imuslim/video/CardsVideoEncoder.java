package com.alkhammashtalal.imuslim.video;

import android.graphics.Bitmap;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLExt;
import android.opengl.EGLSurface;
import android.opengl.GLES20;
import android.opengl.GLUtils;
import android.view.Surface;
import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;

/**
 * «حفظ فيديو» of «شارك العلم» (add-on 0072-add169 §٢): the video written on the phone, with no server and no service.
 * The pictures come from web/src/v2/cards/video/export.ts (the fan drawn on a canvas, 1080 × 1920), each distinct one
 * once with the frames it lasts. Each is drawn by OpenGL ES on the encoder's input surface, each frame stamped with its
 * own time (eglPresentationTimeANDROID: frame / fps), encoded by MediaCodec as H.264 and written by MediaMuxer into an
 * MP4: the picture's track alone (no sound, CLAUDE.md §11). The surface path is Android's own for an encoder fed by
 * drawing (MediaCodec "Data Types": "Surface ... createInputSurface"), and needs no colour conversion of ours.
 * Portrait 1080 × 1920 when the phone's encoder takes that size; else written 1920 × 1080 with the picture turned and
 * the file marked to be shown turned back (MediaMuxer.setOrientationHint(90)).
 * Android's documentation for the calls used:
 *   https://developer.android.com/reference/android/media/MediaCodec
 *   https://developer.android.com/reference/android/media/MediaCodec#createInputSurface()
 *   https://developer.android.com/reference/android/media/MediaCodec#signalEndOfInputStream()
 *   https://developer.android.com/reference/android/media/MediaCodecList#findEncoderForFormat(android.media.MediaFormat)
 *   https://developer.android.com/reference/android/media/MediaMuxer
 *   https://developer.android.com/reference/android/media/MediaMuxer#setOrientationHint(int)
 *   https://developer.android.com/reference/android/opengl/EGLExt#eglPresentationTimeANDROID(android.opengl.EGLDisplay,%20android.opengl.EGLSurface,%20long)
 *   https://developer.android.com/reference/android/opengl/EGLExt#EGL_RECORDABLE_ANDROID
 * One encoder on one thread (its EGL context is that thread's): CardsVideoPlugin gives each its own.
 */
public final class CardsVideoEncoder {

    private static final String MIME = MediaFormat.MIMETYPE_VIDEO_AVC;

    public final File file;
    public final int width;
    public final int height;
    public final int fps;
    /** Written 1920 × 1080, the picture turned (the phone's encoder does not take 1080 × 1920). */
    public final boolean turned;
    private final int ew;
    private final int eh;
    private final MediaCodec codec;
    private final MediaMuxer muxer;
    private final MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
    private int track = -1;
    private boolean muxing;
    private EGLDisplay dpy = EGL14.EGL_NO_DISPLAY;
    private EGLContext ctx = EGL14.EGL_NO_CONTEXT;
    private EGLSurface surf = EGL14.EGL_NO_SURFACE;
    private Surface input;
    private int program;
    private int tex;
    private long frames;
    private boolean released;

    public CardsVideoEncoder(File file, int width, int height, int fps) throws IOException {
        this.file = file;
        this.width = width;
        this.height = height;
        this.fps = fps;
        MediaCodecList list = new MediaCodecList(MediaCodecList.REGULAR_CODECS);
        String name = list.findEncoderForFormat(format(width, height));
        boolean turn = false;
        if (name == null) {
            name = list.findEncoderForFormat(format(height, width));
            turn = name != null;
        }
        if (name == null) throw new IOException("no H.264 encoder for " + width + "x" + height);
        turned = turn;
        ew = turn ? height : width;
        eh = turn ? width : height;
        //noinspection ResultOfMethodCallIgnored
        file.delete();
        codec = MediaCodec.createByCodecName(name);
        try {
            codec.configure(format(ew, eh), null, null, MediaCodec.CONFIGURE_FLAG_ENCODE);
            input = codec.createInputSurface();
            codec.start();
            muxer = new MediaMuxer(file.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            if (turn) muxer.setOrientationHint(90);
            egl();
            gl();
        } catch (IOException | RuntimeException e) {
            release();
            throw e;
        }
    }

    private MediaFormat format(int w, int h) {
        MediaFormat f = MediaFormat.createVideoFormat(MIME, w, h);
        f.setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface);
        f.setInteger(MediaFormat.KEY_BIT_RATE, 8_000_000);
        f.setInteger(MediaFormat.KEY_FRAME_RATE, fps);
        f.setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1);
        return f;
    }

    private void egl() {
        dpy = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
        int[] v = new int[2];
        if (!EGL14.eglInitialize(dpy, v, 0, v, 1)) throw new IllegalStateException("eglInitialize");
        int[] attrs = {
            EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
            EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGLExt.EGL_RECORDABLE_ANDROID, 1, EGL14.EGL_NONE,
        };
        EGLConfig[] cfg = new EGLConfig[1];
        int[] num = new int[1];
        if (!EGL14.eglChooseConfig(dpy, attrs, 0, cfg, 0, 1, num, 0) || num[0] < 1) throw new IllegalStateException("eglChooseConfig");
        ctx = EGL14.eglCreateContext(dpy, cfg[0], EGL14.EGL_NO_CONTEXT, new int[] { EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE }, 0);
        if (ctx == EGL14.EGL_NO_CONTEXT) throw new IllegalStateException("eglCreateContext");
        surf = EGL14.eglCreateWindowSurface(dpy, cfg[0], input, new int[] { EGL14.EGL_NONE }, 0);
        if (surf == EGL14.EGL_NO_SURFACE) throw new IllegalStateException("eglCreateWindowSurface");
        if (!EGL14.eglMakeCurrent(dpy, surf, surf, ctx)) throw new IllegalStateException("eglMakeCurrent");
    }

    private static int shader(int type, String src) {
        int s = GLES20.glCreateShader(type);
        GLES20.glShaderSource(s, src);
        GLES20.glCompileShader(s);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) throw new IllegalStateException("shader: " + GLES20.glGetShaderInfoLog(s));
        return s;
    }

    private void gl() {
        program = GLES20.glCreateProgram();
        GLES20.glAttachShader(program, shader(GLES20.GL_VERTEX_SHADER, "attribute vec4 aPos; attribute vec2 aTex; varying vec2 vTex; void main() { gl_Position = aPos; vTex = aTex; }"));
        GLES20.glAttachShader(program, shader(GLES20.GL_FRAGMENT_SHADER, "precision mediump float; varying vec2 vTex; uniform sampler2D uTex; void main() { gl_FragColor = texture2D(uTex, vTex); }"));
        GLES20.glLinkProgram(program);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new IllegalStateException("program: " + GLES20.glGetProgramInfoLog(program));
        // The screen's corners (-1,-1) (1,-1) (-1,1) (1,1), the frame's bottom first; the picture's row 0 is t = 0 (its
        // top). Upright: each corner its own corner of the picture. Turned: the stored frame is the picture turned a
        // quarter to the left, so a player turning it a quarter to the right (the hint 90) shows it upright.
        float[] tc = turned ? new float[] { 0, 0, 0, 1, 1, 0, 1, 1 } : new float[] { 0, 1, 1, 1, 0, 0, 1, 0 };
        float[] pos = { -1, -1, 1, -1, -1, 1, 1, 1 };
        FloatBuffer p = ByteBuffer.allocateDirect(pos.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().put(pos);
        FloatBuffer t = ByteBuffer.allocateDirect(tc.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().put(tc);
        p.position(0);
        t.position(0);
        GLES20.glUseProgram(program);
        int aPos = GLES20.glGetAttribLocation(program, "aPos");
        int aTex = GLES20.glGetAttribLocation(program, "aTex");
        GLES20.glEnableVertexAttribArray(aPos);
        GLES20.glVertexAttribPointer(aPos, 2, GLES20.GL_FLOAT, false, 0, p);
        GLES20.glEnableVertexAttribArray(aTex);
        GLES20.glVertexAttribPointer(aTex, 2, GLES20.GL_FLOAT, false, 0, t);
        GLES20.glUniform1i(GLES20.glGetUniformLocation(program, "uTex"), 0);
        int[] ts = new int[1];
        GLES20.glGenTextures(1, ts, 0);
        tex = ts[0];
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glViewport(0, 0, ew, eh);
    }

    /** The frames written so far: the next frame's time is frames / fps. */
    public long frames() {
        return frames;
    }

    /** One picture (width × height), written as `count` frames, each at its own time. */
    public void append(Bitmap picture, int count) {
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex);
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, picture, 0);
        for (int k = 0; k < count; k++) {
            drain(false);
            GLES20.glClearColor(0, 0, 0, 1);
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
            EGLExt.eglPresentationTimeANDROID(dpy, surf, frames * 1_000_000_000L / fps);
            if (!EGL14.eglSwapBuffers(dpy, surf)) throw new IllegalStateException("eglSwapBuffers " + EGL14.eglGetError());
            frames++;
        }
    }

    /** The file closed (the input's end, the encoder emptied into the muxer). */
    public void finish() {
        drain(false);
        codec.signalEndOfInputStream();
        drain(true);
        release();
    }

    /** Stopped: nothing kept. */
    public void cancel() {
        release();
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }

    /** The encoded frames into the muxer: until none is ready, or (at the end) until the stream's end. */
    private void drain(boolean end) {
        int idle = 0;
        while (true) {
            int i = codec.dequeueOutputBuffer(info, end ? 10_000 : 2_000);
            if (i == MediaCodec.INFO_TRY_AGAIN_LATER) {
                if (!end) return;
                if (++idle > 500) throw new IllegalStateException("the encoder did not end");
            } else if (i == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                if (muxing) throw new IllegalStateException("the format changed twice");
                track = muxer.addTrack(codec.getOutputFormat());
                muxer.start();
                muxing = true;
            } else if (i >= 0) {
                ByteBuffer b = codec.getOutputBuffer(i);
                if ((info.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0) info.size = 0;
                if (info.size > 0 && muxing && b != null) {
                    b.position(info.offset);
                    b.limit(info.offset + info.size);
                    muxer.writeSampleData(track, b, info);
                }
                codec.releaseOutputBuffer(i, false);
                if ((info.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) return;
            }
        }
    }

    private void release() {
        if (released) return;
        released = true;
        try {
            codec.stop();
        } catch (RuntimeException ignored) {
            // not started
        }
        codec.release();
        if (muxer != null) {
            try {
                if (muxing) muxer.stop();
            } catch (RuntimeException ignored) {
                // nothing written
            }
            muxer.release();
            muxing = false;
        }
        if (dpy != EGL14.EGL_NO_DISPLAY) {
            EGL14.eglMakeCurrent(dpy, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
            if (surf != EGL14.EGL_NO_SURFACE) EGL14.eglDestroySurface(dpy, surf);
            if (ctx != EGL14.EGL_NO_CONTEXT) EGL14.eglDestroyContext(dpy, ctx);
            EGL14.eglReleaseThread();
            EGL14.eglTerminate(dpy);
        }
        dpy = EGL14.EGL_NO_DISPLAY;
        ctx = EGL14.EGL_NO_CONTEXT;
        surf = EGL14.EGL_NO_SURFACE;
        if (input != null) input.release();
        input = null;
    }
}
