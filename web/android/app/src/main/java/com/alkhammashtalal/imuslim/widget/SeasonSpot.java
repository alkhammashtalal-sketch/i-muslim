package com.alkhammashtalal.imuslim.widget;

import java.util.Arrays;

/**
 * Where the occasion's small lantern or star hangs in a widget (Talal, 27 December 2026 15:30: «وطبعا هذا الشيء يكون ماشي على كل
 * حاجة احنا مسوينها، الوجت وغيره»): the upper corner at the end of the reading, as large as the drawn widget leaves room for and never
 * near a text or a sign, whatever the language. The place is read from the picture itself after everything else is drawn: what is
 * not the plain ground there (its own colour, by the median) is something, and a smaller ornament is tried, then none.
 * Plain Java with no Android class, so worker/test/occasion-everywhere-1227.test.ts runs it as it is. Sizes in board units (u).
 */
final class SeasonSpot {

    /** The frame's line from the edge (WidgetPainter.insetFrame). */
    static final float INSET = 6;
    /** Height over width of the pictures (web/scripts/season-marks.py). */
    static final float LAMP = 3.107f, STAR = 1.444f;
    /** What is read: the corner's width and height in units. */
    static final float WIDE = 52, HIGH = 76;

    private static final float[] LAMPS = { 18, 14, 11, 9, 7.5f, 6 };
    private static final float[] STARS = { 26, 20 };
    private static final float[] BOSSES = { 12, 9.5f, 7.5f };

    private final int[] px;
    private final int w, h;
    private final float u, r;

    /** `px`: the corner's pixels (ARGB), `w` across from the end's edge inwards, `h` down; `radius`: the widget's corner, px. */
    SeasonSpot(int[] px, int w, int h, float u, float radius) {
        this.px = px;
        this.w = w;
        this.h = h;
        this.u = u;
        this.r = Math.max(0, radius - INSET * u);
    }

    /** {x from the end's edge, y, width, height, 1 when the star is set on the frame's corner without its chain}, px; null: no room. */
    float[] find(boolean lamp, boolean shamsa) {
        for (float size : lamp ? LAMPS : STARS) {
            float gap = size < 12 ? 2 : size < 16 ? 4 : 7;
            float pad = (size < 12 ? 2.2f : 5) * u;
            float width = size * u, x = (INSET + gap) * u, height = width * (lamp ? LAMP : STAR);
            float top = INSET * u + drop(gap * u + width / 2) - 0.6f * u;
            // beside a medallion the corner holds its rays alone
            if (shamsa && size <= (lamp ? 14 : 20)) return new float[] { x, top, width, height, 0 };
            if (!shamsa && free(x, top + 3 * u, x + width + pad, top + height + pad, size >= 9)) return new float[] { x, top, width, height, 0 };
        }
        if (lamp || shamsa) return null;
        float c = INSET * u + r * 0.2929f;
        for (float size : BOSSES) {
            float half = size * u / 2;
            if (free(c - half, c - half, c + half + 2 * u, c + half + 1.2f * u, false)) return new float[] { c - half, c + half - 2 * half * STAR, 2 * half, 2 * half * STAR, 1 };
        }
        return null;
    }

    /** How far under its straight part the frame's line is, `d` in from its side: the corner's quarter circle. */
    private float drop(float d) {
        return d < r ? r - (float) Math.sqrt(Math.max(0, r * r - (r - d) * (r - d))) : 0;
    }

    /** Whether the box holds the plain ground alone, the frame's own line left out. On the sky a star or two may stand there (`stars`), on
     *  the paper nothing. */
    boolean free(float x0, float y0, float x1, float y1, boolean stars) {
        int l = Math.max(0, Math.round(x0)), t = Math.max(0, Math.round(y0)), b = Math.round(y1), e = Math.round(x1);
        if (e > w || b > h || e <= l || b <= t) return false;
        int[] at = new int[(e - l) * (b - t)];
        boolean[] side = new boolean[at.length];
        int n = 0;
        for (int y = t; y < b; y++) {
            for (int x = l; x < e; x++) {
                float ix = x - INSET * u, iy = y - INSET * u;
                float in = ix < r && iy < r ? r - (float) Math.hypot(r - ix, r - iy) : Math.min(ix, iy);
                if (in <= 2.2f * u) continue;
                side[n] = x >= e - 1.5f * u || y >= b - 1.5f * u;
                at[n++] = px[y * w + x];
            }
        }
        if (n < 10) return false;
        int[] m = new int[3];
        int[] one = new int[n];
        for (int k = 0; k < 3; k++) {
            for (int i = 0; i < n; i++) one[i] = at[i] >> (16 - 8 * k) & 255;
            Arrays.sort(one);
            m[k] = one[n / 2];
        }
        int other = 0, enters = 0;
        for (int i = 0; i < n; i++) {
            int d = Math.max(Math.abs((at[i] >> 16 & 255) - m[0]), Math.max(Math.abs((at[i] >> 8 & 255) - m[1]), Math.abs((at[i] & 255) - m[2])));
            if (d <= 30) continue;
            other++;
            if (side[i]) enters++;
        }
        boolean paper = m[0] + m[1] + m[2] > 420;
        // a text comes in from the middle or from below, so it crosses the box's inner side or its foot; a star stands by itself
        return enters < 0.25f * u * u && other < (paper ? 0.8f : stars ? 10 : 0.8f) * u * u;
    }
}
