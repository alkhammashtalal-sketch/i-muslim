package com.alkhammashtalal.imuslim;

import android.content.Context;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The phone's text size (27 December 2026; web/src/native/android/phone-text.ts). A web view multiplies every size a page writes by it: the
 * words drawn in the welcome's painting as well, so that at 130 % «مسلم» stood across its ring and the ayah against the edge of its cloud,
 * while the room the page reckons in rem stayed as it was. Here the web view leaves the sizes as they are written, and the page is told
 * the phone's own, which it gives to all that is written in rem, as on the iPhone.
 * Before the page is asked for (Capacitor loads the plugins first), and anew when the phone's setting changes: Android opens the activity
 * again for it (fontScale is not among the manifest's configChanges).
 */
@CapacitorPlugin(name = "PhoneText")
public class PhoneTextPlugin extends Plugin {

    @Override
    public void load() {
        WebView web = getBridge().getWebView();
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Size(getContext()), "MuslimPhoneText");
    }

    /** What the page reads: 1 at the phone's default, 1.3 at 130 %. */
    public static final class Size {

        private final Context context;

        Size(Context context) {
            this.context = context;
        }

        @JavascriptInterface
        public float scale() {
            return context.getResources().getConfiguration().fontScale;
        }
    }
}
