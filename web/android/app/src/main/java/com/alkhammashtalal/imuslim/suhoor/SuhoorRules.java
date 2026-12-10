package com.alkhammashtalal.imuslim.suhoor;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * «منبّه السحور» on Android (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §2; web/src/native/suhoor.ts): the
 * rules alone, plain Java with no Android class, so worker/test/suhoor-148-android.test.ts compiles and runs them with
 * javac on a fake clock. The same rules as the iPhone's (SuhoorPlanCore.swift): the next days from the page's list, one
 * a day, ahead of a minute's lead; «غفوة» ten minutes and only while it rings at least a minute before Fajr; a request
 * code per day apart from the adhan's and the goals'.
 */
public final class SuhoorRules {
    public static final long LEAD_MS = 60_000L;
    public static final long SNOOZE_MS = 10 * 60_000L;
    public static final long SNOOZE_MARGIN_MS = 60_000L;
    /** The alarms set at once; the page keeps 60 days and every open sets them again. */
    public static final int DAYS = 14;
    /** The ringing stops by itself after this, or at Fajr, whichever is first. */
    public static final long RING_MAX_MS = 5 * 60_000L;

    private SuhoorRules() {}

    public static final class Slot {
        public final String day;
        public final long at;
        public final long fajr;
        public final String sub;

        public Slot(String day, long at, long fajr, String sub) {
            this.day = day;
            this.at = at;
            this.fajr = fajr;
            this.sub = sub == null ? "" : sub;
        }
    }

    /** The next `max` days after now + the lead, one a day, in time order; none while it is off. */
    public static List<Slot> wanted(boolean on, List<Slot> slots, long now, int max) {
        List<Slot> out = new ArrayList<>();
        if (!on || slots == null || max <= 0) return out;
        List<Slot> sorted = new ArrayList<>(slots);
        Collections.sort(sorted, (a, b) -> Long.compare(a.at, b.at));
        Set<String> seen = new HashSet<>();
        for (Slot s : sorted) {
            if (s.at <= now + LEAD_MS || s.at >= s.fajr || seen.contains(s.day)) continue;
            seen.add(s.day);
            out.add(s);
            if (out.size() >= max) break;
        }
        return out;
    }

    /** «غفوة» pressed at `now`: the alarm again ten minutes later, or -1 when that would not ring a minute before Fajr. */
    public static long snoozeAt(long now, long fajr) {
        long at = now + SNOOZE_MS;
        return at <= fajr - SNOOZE_MARGIN_MS ? at : -1;
    }

    /** When the ringing stops by itself: five minutes, never past Fajr. */
    public static long ringUntil(long start, long fajr) {
        return Math.min(start + RING_MAX_MS, Math.max(start, fajr));
    }

    /** A day's request code: 0x5348 («SH») in the top bits, the date's digits below (never the adhan's or a goal's). */
    public static int code(String day, boolean snooze) {
        String d = day == null ? "" : day.replaceAll("[^0-9]", "");
        if (d.length() != 8) return 0;
        int ymd = Integer.parseInt(d.substring(2)); // yymmdd, < 1,000,000
        return 0x53000000 | (ymd << 1) | (snooze ? 1 : 0);
    }
}
