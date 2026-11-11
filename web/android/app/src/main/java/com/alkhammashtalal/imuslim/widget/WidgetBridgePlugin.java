package com.alkhammashtalal.imuslim.widget;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/**
 * The bridge between the app and its widgets (reply 0067), with the iPhone's name and methods (WidgetBridge: write and
 * read; web/src/native/widget-data.ts): the app writes the widgets' data, and the widgets are drawn again at once.
 *
 * Never a stale time (add-on 0072-add163 §٥, idea #2): while the app runs, the clock being set, the time zone changing
 * and the date changing reach the page as the window event «muslim:timechange» (web/src/native/time-watch.ts), which
 * plans the alerts and writes the widgets' data again, as the iPhone's WidgetBridgePlugin.swift does; the widgets are
 * drawn again here at once. A receiver registered while the app runs gets DATE_CHANGED too, which a manifest cannot
 * (https://developer.android.com/develop/background-work/background-tasks/broadcasts/broadcast-exceptions); the
 * system's own broadcasts need no export (ContextCompat.RECEIVER_NOT_EXPORTED,
 * https://developer.android.com/develop/background-work/background-tasks/broadcasts#context-registered-receivers).
 */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    static final String TIME_EVENT = "muslim:timechange";
    private BroadcastReceiver clock;

    @Override
    public void load() {
        clock = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent intent) {
                Widgets.updateAll(ctx);
                if (bridge != null) bridge.triggerWindowJSEvent(TIME_EVENT);
            }
        };
        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_TIME_CHANGED);
        f.addAction(Intent.ACTION_TIMEZONE_CHANGED);
        f.addAction(Intent.ACTION_DATE_CHANGED);
        ContextCompat.registerReceiver(getContext(), clock, f, ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        if (clock != null) {
            try {
                getContext().unregisterReceiver(clock);
            } catch (IllegalArgumentException ignored) {
                // never registered
            }
            clock = null;
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        String json = call.getString("json");
        if (json == null) {
            call.reject("no_json");
            return;
        }
        if (!WidgetStore.save(getContext(), json)) {
            call.reject("write_failed");
            return;
        }
        Widgets.updateAll(getContext());
        // «سبّح» in Quick Settings shows the same count (add-on 0072-add19 §4).
        TasbihTileService.refresh(getContext());
        call.resolve();
    }

    @PluginMethod
    public void read(PluginCall call) {
        String json = WidgetStore.readText(getContext());
        JSObject ret = new JSObject();
        ret.put("json", json == null ? JSONObject.NULL : json);
        call.resolve(ret);
    }
}
