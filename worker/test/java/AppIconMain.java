package com.alkhammashtalal.imuslim;

import android.content.ComponentName;
import com.getcapacitor.Bridge;
import com.getcapacitor.PluginCall;
import fake.Phone;
import java.util.ArrayList;
import java.util.List;

/**
 * AppIconPlugin.java itself, driven as Android drives it, on a phone of a few lines (android-icon-0072.test.ts writes its classes): what
 * is on, whose shortcuts are whose, and when. Each line printed is a case and what the phone had done by its end.
 */
public final class AppIconMain {

    private static final String[] NAMES = { "MainActivity", "IconRamadan", "IconEid" };

    /** One screen of the app, as Android makes it: the plugin of its bridge, on a page. */
    static AppIconPlugin screen(String url) {
        AppIconPlugin p = new AppIconPlugin();
        p.bridge = new Bridge(url);
        p.load();
        return p;
    }

    private static final List<AppIconPlugin> UP = new ArrayList<>();

    static void open(AppIconPlugin p) {
        UP.add(p);
        p.handleOnStart();
        p.handleOnResume();
    }

    static void stop(AppIconPlugin p) {
        UP.remove(p);
        p.handleOnStop();
    }

    /** The person leaves by home, the recent apps, or back on the home page. */
    static void leave(AppIconPlugin p) {
        AppIconPlugin.leaving();
        stop(p);
    }

    static void want(AppIconPlugin p, String name) {
        PluginCall c = new PluginCall();
        c.name = name;
        p.set(c);
    }

    static void say(String what) {
        StringBuilder on = new StringBuilder();
        for (String n : NAMES) if (Phone.on(new ComponentName(Phone.PKG, Phone.PKG + "." + n))) on.append(on.length() > 0 ? "+" : "").append(n);
        System.out.println(what + ": " + on + (Phone.log.isEmpty() ? "" : " | " + String.join(", ", Phone.log)));
        Phone.log.clear();
    }

    /** A new phone with the app open on a page, and Ramadan's icon said yes to. */
    static AppIconPlugin yes(String url) {
        for (AppIconPlugin was : new ArrayList<>(UP)) stop(was);
        Phone.reset();
        AppIconPlugin p = screen(url);
        open(p);
        want(p, "AppIconRamadan");
        Phone.log.clear();
        return p;
    }

    public static void main(String[] a) {
        AppIconPlugin p = yes("https://localhost/");
        Phone.pass(60_000);
        say("in front");
        leave(p);
        Phone.pass(2_900);
        say("home, not yet three seconds");
        Phone.pass(200);
        say("home");
        open(p);
        want(p, null);
        leave(p);
        Phone.pass(3_000);
        say("after the occasion");

        p = yes("https://localhost/");
        leave(p);
        Phone.pass(2_000);
        open(p);
        Phone.pass(60_000);
        say("opened again within the three seconds");

        // the old screen going while a new one is already up: its stop comes last
        p = yes("https://localhost/");
        leave(p);
        AppIconPlugin q = screen("https://localhost/");
        open(q);
        Phone.pass(60_000);
        say("a new screen within the three seconds");
        AppIconPlugin r = screen("https://localhost/");
        open(r);
        leave(q);
        Phone.pass(60_000);
        say("the old screen stopped under the new");
        stop(r);

        // the phone's font size: the screen made anew, nobody having left
        p = yes("https://localhost/");
        stop(p);
        open(screen("https://localhost/"));
        Phone.pass(60_000);
        say("made anew by the phone");

        p = yes("https://localhost/");
        Phone.interactive = false;
        stop(p);
        Phone.pass(60_000);
        say("the screen locked");

        p = yes("https://localhost/");
        stop(p);
        Phone.pass(60_000);
        say("a call over it");

        p = yes("https://localhost/");
        AppIconPlugin.opening();
        leave(p);
        Phone.pass(60_000);
        say("a page of the phone's opened by the app");
        open(p);
        leave(p);
        Phone.pass(3_000);
        say("then left by home");

        p = yes("https://localhost/");
        leave(p);
        Phone.interactive = false;
        Phone.pass(3_000);
        say("home, and locked at once");

        for (String at : new String[] { "https://localhost/quran/2", "https://localhost/#about", "https://localhost/ask" }) {
            p = yes(at);
            leave(p);
            Phone.pass(60_000);
            say("left from " + at.substring(17));
        }

        p = yes("https://localhost/");
        Phone.limited = true;
        leave(p);
        Phone.pass(3_000);
        say("past the phone's limit of changes");

        p = yes("https://localhost/");
        Phone.deaf = true;
        leave(p);
        Phone.pass(3_000);
        say("the phone does not put the new entry on");

        // updated from a version whose activity was MainActivity itself: the entry is the same, and what each shortcut opens is named anew
        Phone.reset();
        Phone.shortcut("pin-home", "MainActivity", true);
        Phone.shortcuts.get("pin-home").dynamic = false;
        for (android.content.pm.ShortcutInfo s : Phone.shortcuts.values()) s.intent = new android.content.Intent("").setClass(null, MainActivity.class);
        AppIconPlugin.moveShortcuts(new android.content.Context());
        say("updated");
        AppIconPlugin.moveShortcuts(new android.content.Context());
        say("and once is enough");
        System.out.println("shortcuts: " + Phone.shortcuts());
    }
}
