package com.alkhammashtalal.imuslim.suhoor;

import android.app.Activity;
import android.os.Bundle;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The debug build only (web/android/app/src/debug): «منبّه السحور» set for one day `in` seconds ahead (default and least 90), its
 * Fajr `left` minutes after (default twenty-five), with the Arabic words, so the emulator shows its ring
 * (r140/fake-clock-plan.md, the simulator checks). Never in the release build.
 */
public class SuhoorProbeActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        long in = 90;
        try {
            in = Long.parseLong(getIntent().getStringExtra("in"));
        } catch (Exception ignored) {}
        long left = 25;
        try {
            left = Long.parseLong(getIntent().getStringExtra("left"));
        } catch (Exception ignored) {}
        // At least 90 s: a day under SuhoorRules.LEAD_MS (60 s) ahead is not armed.
        in = Math.max(in, 90);
        long at = System.currentTimeMillis() + in * 1000;
        try {
            JSONObject slot = new JSONObject().put("day", "2031-01-01").put("at", at).put("fajr", at + left * 60_000L).put("sub", "أذان الفجر ٥:١٥ ص");
            JSONObject s = new JSONObject().put("on", true).put("sound", "default").put("title", "السحور").put("stop", "إيقاف").put("snooze", "غفوة")
                .put("channel", "منبّه السحور").put("slots", new JSONArray().put(slot));
            SuhoorStore.channel(this);
            SuhoorStore.arm(this, s);
        } catch (Exception ignored) {}
        finish();
    }
}
