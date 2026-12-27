package com.alkhammashtalal.imuslim.widget;

import java.util.Random;

/** Runs SeasonSpot.java (Android's widgets) on corners drawn here: worker/test/occasion-everywhere-1227.test.ts. */
public class SeasonSpotMain {

    static final float U = 2.4f;
    static final int W = Math.round(SeasonSpot.WIDE * U), H = Math.round(SeasonSpot.HIGH * U);

    static int rgb(int r, int g, int b) {
        return 0xFF000000 | r << 16 | g << 8 | b;
    }

    /** A plain ground with its grain. */
    static int[] ground(boolean paper, Random n) {
        int[] p = new int[W * H];
        for (int i = 0; i < p.length; i++) {
            int d = n.nextInt(13) - 6;
            p[i] = paper ? rgb(241 + d / 2, 230 + d / 2, 204 + d) : rgb(24 + d, 52 + d, 112 + d);
        }
        return p;
    }

    /** Strokes as a line of text has them, in a box of the corner (units). */
    static void text(int[] p, float x0, float y0, float x1, float y1, int color) {
        for (int y = Math.round(y0 * U); y < Math.min(H, y1 * U); y++)
            for (int x = Math.max(0, Math.round(x0 * U)); x < Math.min(W, x1 * U); x++)
                if ((x / 3 + y / 9) % 2 == 0) p[y * W + x] = color;
    }

    public static void main(String[] a) {
        Random n = new Random(7);
        int touched = 0, none = 0, runs = 0, whole = 0;
        for (int k = 0; k < 4000; k++) {
            boolean paper = n.nextBoolean(), lamp = n.nextBoolean();
            int[] p = ground(paper, n);
            // one to three lines at the paddings the widgets have (14 to 22 units), at any height
            float left = 14 + n.nextInt(9);
            int lines = 1 + n.nextInt(3);
            float[][] at = new float[lines][];
            for (int i = 0; i < lines; i++) {
                float y = 12 + n.nextFloat() * 55;
                at[i] = new float[] { left + (n.nextInt(3) == 0 ? n.nextFloat() * 25 : 0), y, 52, y + 7 + n.nextFloat() * 14 };
                text(p, at[i][0], at[i][1], at[i][2], at[i][3], paper ? rgb(30, 58, 107) : rgb(243, 234, 214));
            }
            float[] r = new SeasonSpot(p, W, H, U, (16 + n.nextInt(13)) * U).find(lamp, false);
            runs++;
            if (r == null) {
                none++;
                continue;
            }
            // a star set on the corner: the picture's lower part alone
            float top = r[4] == 1 ? r[1] + r[3] - r[2] : r[1];
            for (float[] t : at) if (r[0] < 52 * U && r[0] + r[2] > t[0] * U && top < t[3] * U && r[1] + r[3] > t[1] * U) touched++;
        }
        for (boolean lamp : new boolean[] { true, false }) {
            float[] r = new SeasonSpot(ground(false, n), W, H, U, 28 * U).find(lamp, false);
            if (r != null && Math.round(r[2] / U) == (lamp ? 18 : 26)) whole++;
        }
        // its hidden pixels of a medallion's rays do not count, the corner is known to hold no text
        int[] rays = ground(false, n);
        text(rays, 8, 8, 52, 76, rgb(212, 173, 94));
        float[] m = new SeasonSpot(rays, W, H, U, 28 * U).find(true, true);
        System.out.println("{\"runs\":" + runs + ",\"touched\":" + touched + ",\"none\":" + none + ",\"whole\":" + whole + ",\"shamsa\":" + Math.round(m[2] / U) + ",\"covered\":" + (new SeasonSpot(rays, W, H, U, 28 * U).find(true, false) == null) + "}");
    }
}
