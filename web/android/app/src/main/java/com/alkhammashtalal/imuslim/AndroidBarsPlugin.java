package com.alkhammashtalal.imuslim;

import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.DisplayCutout;
import android.view.View;
import android.view.WindowInsets;
import androidx.annotation.RequiresApi;
import androidx.core.view.ViewCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.util.WebColor;

/**
 * The colours behind the status and navigation bars (reply 0066; web/src/native/android/bars.ts). They show only where
 * Capacitor keeps the page between the bars (a web view older than 140): its padding is the window's own background,
 * here the top colour above the middle and the bottom colour below it. With a newer web view the page covers them.
 * Capacitor's SystemBars would put the theme's background back at every style change and configuration change; ours stays
 * (Ground), and the last colours are set again after a configuration change.
 * And the display's cutouts (B8, relay/w1/topics/welcome-flower-arch.md item 3): the welcome page hangs its lantern's
 * chain from a punch hole in the middle of the top edge, and shows the rosette painting otherwise.
 */
@CapacitorPlugin(name = "AndroidBars")
public class AndroidBarsPlugin extends Plugin {

    private int[] behind = null;

    @PluginMethod
    public void setBehind(PluginCall call) {
        final int top;
        final int bottom;
        try {
            top = WebColor.parseColor(call.getString("top", "#000000"));
            bottom = WebColor.parseColor(call.getString("bottom", "#000000"));
        } catch (IllegalArgumentException e) {
            call.reject("a colour as #RRGGBB");
            return;
        }
        behind = new int[] { top, top, bottom, bottom };
        getBridge()
            .executeOnMainThread(() -> {
                apply();
                call.resolve();
            });
    }

    /**
     * The DisplayCutout's bounding rects (Android 9+), in the web view's CSS px (the window's px over the density, less the
     * web view's own place in the window: an older web view is kept between the bars), with the web view's size. Read from
     * the window's insets, which keep the cutout when the status bar is hidden. Empty where there is none.
     */
    @PluginMethod
    public void cutout(PluginCall call) {
        getBridge()
            .executeOnMainThread(() -> {
                View web = getBridge().getWebView();
                float d = web.getResources().getDisplayMetrics().density;
                int[] at = new int[2];
                web.getLocationInWindow(at);
                JSArray rects = new JSArray();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    WindowInsets insets = web.getRootWindowInsets();
                    DisplayCutout cut = insets == null ? null : insets.getDisplayCutout();
                    if (cut != null) {
                        for (Rect b : cut.getBoundingRects()) {
                            JSObject r = new JSObject();
                            r.put("x", (b.left - at[0]) / d);
                            r.put("y", (b.top - at[1]) / d);
                            r.put("w", b.width() / d);
                            r.put("h", b.height() / d);
                            rects.put(r);
                        }
                    }
                }
                JSObject out = new JSObject();
                out.put("rects", rects);
                out.put("width", web.getWidth() / d);
                out.put("height", web.getHeight() / d);
                call.resolve(out);
            });
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        View web = getBridge().getWebView();
        // After SystemBars' own handler, which runs in the same pass.
        web.post(this::apply);
        // When the phone's own theme changes, Android takes its gesture bar away and brings it back. Once in four, on Android 14, the
        // page was left with the room it had in between, its foot under that bar (the run of 25 Dec 2026): so the bars' room is asked
        // for again when the change is over.
        askRoomAtRest();
    }

    /** The bars' room asked for again once the window is at rest: in less than half a second, and after it should that be too soon. */
    private void askRoomAtRest() {
        for (int ms : new int[] { 400, 1500 }) getBridge().getWebView().postDelayed(this::askRoom, ms);
    }

    private void askRoom() {
        if (getActivity() == null) return;
        View decor = getActivity().getWindow().getDecorView();
        ViewCompat.requestApplyInsets(decor);
        // Asked again the window answers from what it holds, and what it holds can be the bars as they were in between: five changes of
        // twenty-four on Android 14 were left without the gesture bar's room though it was asked for twice (the run of 26 Dec 2026).
        // The phone itself knows its bars: where the two differ, the page is laid out by the phone's.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) decor.post(() -> roomOfThePhone(decor));
    }

    @RequiresApi(Build.VERSION_CODES.R)
    private void roomOfThePhone(View decor) {
        if (getActivity() == null) return;
        WindowInsets held = decor.getRootWindowInsets();
        // with the keyboard up the page's room is the keyboard's: not touched
        if (held == null || held.isVisible(WindowInsets.Type.ime())) return;
        WindowInsets phone = getActivity().getWindowManager().getCurrentWindowMetrics().getWindowInsets();
        int bars = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout();
        if (held.getInsets(bars).equals(phone.getInsets(bars))) return;
        Logger.info("AndroidBars", "the window held " + held.getInsets(bars) + ", the phone has " + phone.getInsets(bars));
        decor.dispatchApplyWindowInsets(phone);
    }

    private void apply() {
        if (behind == null) return;
        View decor = getActivity().getWindow().getDecorView();
        if (decor.getBackground() instanceof Ground) {
            ((Ground) decor.getBackground()).set(behind);
            return;
        }
        // once, over the theme's own: the padding that takes away is put back, and asked for again should it have been gone
        int left = decor.getPaddingLeft();
        int top = decor.getPaddingTop();
        int right = decor.getPaddingRight();
        int bottom = decor.getPaddingBottom();
        Ground ground = new Ground();
        ground.set(behind);
        decor.setBackground(ground);
        decor.setPadding(left, top, right, bottom);
        ViewCompat.requestApplyInsets(decor);
        // and at rest: at the app's opening on Android 10, once in seven, the page was 24 points too tall (its foot under the bar) when
        // the first answer came before the window had its bars (the run of 25 Dec 2026)
        askRoomAtRest();
    }

    /**
     * The window's background, its colours changed where it stands. Android sets a window's padding to 0 each time its
     * background is replaced (DecorView.drawableChanged, Android 10 to 16), and that padding is what keeps the page between
     * the bars: at every change of the bars' style the page was laid out under them and back again, and on Android 10 it
     * could stay there, every page's head under the clock (the walk of 25 Dec 2026). A colour is recoloured in place
     * (View.setBackgroundColor), so this is one, and the colour SystemBars has for it is passed over.
     */
    private static final class Ground extends ColorDrawable {

        private final GradientDrawable both = new GradientDrawable();

        void set(int[] colors) {
            both.setOrientation(GradientDrawable.Orientation.TOP_BOTTOM);
            both.setColors(colors);
            super.setColor(colors[0]);
            invalidateSelf();
        }

        @Override
        public void setColor(int color) {}

        @Override
        public void draw(Canvas canvas) {
            both.setBounds(getBounds());
            both.draw(canvas);
        }
    }
}
