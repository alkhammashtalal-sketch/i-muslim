package com.alkhammashtalal.imuslim;

import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.nfc.NfcAdapter;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.alkhammashtalal.imuslim.media.RecitationMediaPlugin;
import com.alkhammashtalal.imuslim.widget.WidgetBridgePlugin;
import com.getcapacitor.BridgeActivity;

/**
 * The Android app (reply 0066).
 * - Edge to edge on every Android version, as Android 15+ draws anyway: with a web view of 140 or newer, Capacitor gives
 *   the bars' heights to the page (env(safe-area-inset-*)) and the page goes under them, as on the iPhone. With an older
 *   one Capacitor keeps the page between the bars, which then show the window's background: the welcome page's sky at
 *   launch (the theme's android:windowBackground), then what web/src/native/android/bars.ts sets through AndroidBarsPlugin.
 * - Behind the web view is the welcome page's sky too (@color/launch_welcome_sky), the launch screen's colour, as the
 *   iPhone app keeps its launch sky behind its web view (AppViewController.swift): whatever shows before the page is
 *   drawn is that blue, never white.
 * - Android 10: the page kept between the bars after each pass of the insets (keepBetweenBars, add-on 0072-add122 §5).
 * - Reply 0067: the app's own plugins for the widgets (WidgetBridge, as on the iPhone), the icon's and pinned shortcuts
 *   (AndroidShortcuts), the recitation on the lock screen (RecitationMedia) and the voices on the phone for reading
 *   replies aloud (AndroidVoices); and «أضف إلى تقويم الجهاز», the calendar app's own new-event screen (AndroidCalendar,
 *   reply 0072 item 14). An NFC tag carrying the app's link
 *   (imuslim://…) arrives as NFC's own action; it is handed on as an ordinary link, so the page opens as from a widget.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AndroidBarsPlugin.class);
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(ShortcutsPlugin.class);
        registerPlugin(RecitationMediaPlugin.class);
        registerPlugin(VoicesPlugin.class);
        registerPlugin(AndroidCalendarPlugin.class);
        registerPlugin(AlertSoundsPlugin.class);
        // «الأذان كاملًا» (add-on 0072-add163 §٣.3): exact alarms and the adhan service (adhan/).
        registerPlugin(com.alkhammashtalal.imuslim.adhan.AdhanAlarmPlugin.class);
        // The goals' reminders with «تم» and «ذكّرني» (add-on 0072-add280; goals/).
        registerPlugin(com.alkhammashtalal.imuslim.goals.GoalRemindersPlugin.class);
        // «منبّه السحور» (Ramadan 1.4.0; suhoor/).
        registerPlugin(com.alkhammashtalal.imuslim.suhoor.SuhoorAlarmPlugin.class);
        // «حفظ فيديو» of «شارك العلم» (add-on 0072-add169 §٢; video/): MediaCodec and MediaMuxer, to the gallery.
        registerPlugin(com.alkhammashtalal.imuslim.video.CardsVideoPlugin.class);
        // The system ended the app in the background, and gives its screen back with the intent that first opened it: a
        // tapped notification, widget or link is answered once, not again at every such return.
        if (savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0)
            setIntent(new Intent(Intent.ACTION_MAIN).setClass(this, MainActivity.class));
        asLink(getIntent());
        super.onCreate(savedInstanceState);
        // Transparent bars with no scrim of the system's, in the light app's style (dark icons; the welcome page turns them
        // light over its painting, web/src/native/android/bars.ts and Welcome.tsx).
        SystemBarStyle bars = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT);
        EdgeToEdge.enable(this, bars, bars);
        getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.launch_welcome_sky));
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) keepBetweenBars(getWindow().getDecorView());
    }

    /**
     * Android 10 (add-on 0072-add122 §5): Capacitor keeps the page between the bars by padding the window (SystemBars), but
     * there a pass of the insets as the welcome page sets the bars' style leaves that padding at 0 while the bars are still
     * there (seen on the emulator: 48/96, then 0/0 after a second, then 48/96 again after one more pass). So whenever the
     * window is laid out with a top padding other than the status bar's height, one more pass is asked for; at most three in
     * a row, so a window that never matches cannot loop. Android 11 and later never call this.
     */
    private static void keepBetweenBars(View decor) {
        final int[] tries = { 0 };
        decor.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
            WindowInsetsCompat root = ViewCompat.getRootWindowInsets(v);
            if (root == null) return;
            Insets bars = root.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            if (v.getPaddingTop() == bars.top) {
                tries[0] = 0;
            } else if (tries[0] < 3) {
                tries[0]++;
                v.post(() -> ViewCompat.requestApplyInsets(v));
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        asLink(intent);
        super.onNewIntent(intent);
    }

    /** An NFC tag's imuslim:// link (AndroidManifest.xml NDEF_DISCOVERED) becomes the ordinary link Capacitor opens. */
    static void asLink(Intent intent) {
        if (intent == null || !NfcAdapter.ACTION_NDEF_DISCOVERED.equals(intent.getAction())) return;
        Uri data = intent.getData();
        if (data != null && "imuslim".equals(data.getScheme())) intent.setAction(Intent.ACTION_VIEW);
    }
}
