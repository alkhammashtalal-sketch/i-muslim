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
 * code per day apart from the adhan's and the goals'. The server's Hijri offset (after the Supreme Court's
 * announcement) may change on a night the app is not opened: each day comes with the server offsets under which it is a
 * fasting day (`globals`), the offset is read again before each candidate day's alarm (READ_BEFORE_MS), and only the
 * days of the offset in force are set; a failed read keeps the last value.
 */
public final class SuhoorRules {
    /** «ختمة رمضان»'s goal ids (goal-reminders.ts RAMADAN_GOAL_PREFIX, khatma.ts khatmaGoalId; ramadan-rest-1221). */
    public static final String RAMADAN_GOAL_PREFIX = "ramadan-khatma-";
    /** A goal of an occasion that is off now: «ختمة رمضان» while the server's «ramadan» is off rings no more. */
    public static boolean occasionGoalOff(String goal, boolean ramadanOn) {
        return !ramadanOn && goal != null && goal.startsWith(RAMADAN_GOAL_PREFIX);
    }
    public static final long LEAD_MS = 60_000L;
    public static final long SNOOZE_MS = 10 * 60_000L;
    public static final long SNOOZE_MARGIN_MS = 60_000L;
    /** The shortest «غفوة» offered where the alarms are not exact (snoozeAt). */
    static final long SNOOZE_MIN_MS = 3 * 60_000L;
    /** The alarms set at once; the page keeps 60 days and every open sets them again. */
    public static final int DAYS = 14;
    /** The ringing stops by itself after this, or at Fajr, whichever is first. */
    public static final long RING_MAX_MS = 5 * 60_000L;
    /** Without «Alarms & reminders» the system may hold an alarm back an hour («within one hour of the supplied trigger
     *  time», developer.android.com «Schedule alarms»), and no more than three quarters of the time left to it when it was
     *  set (AlarmManagerService.maxTriggerTime): one set in the evening may come after Fajr, and then nothing rings. */
    static final long HELD_MAX_MS = 60 * 60_000L;
    /** An alarm due this soon is held back five minutes at the most: it is not set again. */
    static final long NEAR_ENOUGH_MS = 7 * 60_000L;
    /** The wakes before it end this long ahead of it. */
    static final long NEAR_END_MS = 2 * 60_000L;
    /** The server's offset read again this long before each candidate day's alarm. */
    public static final long REFRESH_BEFORE_MS = 6 * 3_600_000L;
    /** No server offset known. */
    public static final int NO_GLOBAL = Integer.MIN_VALUE;

    private SuhoorRules() {}

    public static final class Slot {
        public final String day;
        public final long at;
        public final long fajr;
        public final String sub;
        /** The server offsets under which this is a fasting day; null: under every one. */
        public final int[] globals;
        /** A Ramadan day: dropped while the server's «ramadan» is off (occasions-148 review; suhoor.ts SuhoorNative). */
        public final boolean ramadan;

        public Slot(String day, long at, long fajr, String sub) {
            this(day, at, fajr, sub, null);
        }

        public Slot(String day, long at, long fajr, String sub, int[] globals) {
            this(day, at, fajr, sub, globals, false);
        }

        public Slot(String day, long at, long fajr, String sub, int[] globals, boolean ramadan) {
            this.day = day;
            this.at = at;
            this.fajr = fajr;
            this.sub = sub == null ? "" : sub;
            this.globals = globals;
            this.ramadan = ramadan;
        }

        public boolean under(int global) {
            if (globals == null || global == NO_GLOBAL) return true;
            for (int g : globals) if (g == global) return true;
            return false;
        }
    }

    /** The next `max` days after now + the lead, one a day, in time order; none while it is off. */
    public static List<Slot> wanted(boolean on, List<Slot> slots, long now, int max) {
        return wanted(on, slots, now, max, NO_GLOBAL);
    }

    /** As above, only the days of the server offset `global` (NO_GLOBAL: every day). */
    public static List<Slot> wanted(boolean on, List<Slot> slots, long now, int max, int global) {
        return wanted(on, slots, now, max, global, true);
    }

    /** As above, without the Ramadan days while the server's «ramadan» is off (occasions-148 review). */
    public static List<Slot> wanted(boolean on, List<Slot> slots, long now, int max, int global, boolean ramadanOn) {
        return wanted(on, slots, now, max, global, ramadanOn, Eids.NONE);
    }

    /** As above, without the day of an Eid the server announced, Tashreeq, or a Ramadan day after the Fitr (offByEid). */
    public static List<Slot> wanted(boolean on, List<Slot> slots, long now, int max, int global, boolean ramadanOn, Eids eids) {
        List<Slot> out = new ArrayList<>();
        if (!on || slots == null || max <= 0) return out;
        List<Slot> sorted = new ArrayList<>(slots);
        Collections.sort(sorted, (a, b) -> Long.compare(a.at, b.at));
        Set<String> seen = new HashSet<>();
        for (Slot s : sorted) {
            if (s.at <= now + LEAD_MS || s.at >= s.fajr || seen.contains(s.day) || !s.under(global) || (s.ramadan && !ramadanOn) || offByEid(s, eids)) continue;
            seen.add(s.day);
            out.add(s);
            if (out.size() >= max) break;
        }
        return out;
    }

    /** The days still wanted whose alarm comes within the lead: too near to be set anew (`wanted`), so when the days are set
     *  again one of these is left as it was set. A read of the offset is an inexact alarm and may come in the suhoor's
     *  last minute (the review of 27 Dec): it took the suhoor away with nothing in its place. Turned off, its day taken
     *  off, or no fasting day by the word just read: not here, and cancelled as the others. */
    public static List<Slot> due(boolean on, List<Slot> slots, long now, int global, boolean ramadanOn, Eids eids) {
        List<Slot> out = wanted(on, slots, now - LEAD_MS, Integer.MAX_VALUE, global, ramadanOn, eids);
        out.removeIf((s) -> s.at > now + LEAD_MS);
        return out;
    }

    /** Where the alarms are not exact: when to wake and set the alarm of `at` again, so near it that it is held back a few
     *  minutes at the most; however long this wake is itself held back, it still comes before the alarm. -1 once the alarm
     *  is near enough. Four wakes in its last hour at the most (seven are allowed while the phone sleeps). */
    public static long nearAt(long now, long at) {
        if (at - now <= NEAR_ENOUGH_MS) return -1;
        long end = at - NEAR_END_MS;
        return Math.max(now + (end - now) * 4 / 7, end - HELD_MAX_MS);
    }

    /** «غفوة» pressed at `now`: the alarm again ten minutes later, or -1 when that would not ring a minute before Fajr. Not
     *  `exact`, the system may hold it back three quarters of the time to it (HELD_MAX_MS above), and ten minutes pressed a
     *  quarter of an hour before Fajr would come after it, where nothing rings: the wait is then as long as still rings a
     *  minute before Fajr held back the longest, and under three minutes there is no «غفوة». */
    public static long snoozeAt(long now, long fajr, boolean exact) {
        long left = fajr - SNOOZE_MARGIN_MS - now;
        if (exact) return left >= SNOOZE_MS ? now + SNOOZE_MS : -1;
        long wait = Math.min(SNOOZE_MS, left * 4 / 7);
        return wait >= SNOOZE_MIN_MS ? now + wait : -1;
    }

    /** What a press on «غفوة» gets. The button is offered as the ring begins and may be pressed to its end, five minutes
     *  later, when snoozeAt may give nothing any more: then as long as still rings a minute before Fajr, three minutes at
     *  the least; -1 when not even that fits, and the alarm rings on (it is never silenced with nothing to come). */
    public static long pressedAt(long now, long fajr, boolean exact) {
        long at = snoozeAt(now, fajr, exact);
        long left = fajr - SNOOZE_MARGIN_MS - now;
        return at >= 0 ? at : exact && left >= SNOOZE_MIN_MS ? now + left : -1;
    }

    /** The reads before each candidate day's alarm: six hours; two, for a phone with no network then and for a word set
     *  right late in the evening; and with «Alarms & reminders» granted 55 minutes, the last. Set by the read before it,
     *  65 minutes ahead at the most, the system may hold it back three quarters of that (HELD_MAX_MS): it still comes six
     *  minutes before the alarm. Without that grant the alarm itself is an inexact one, which the system lets come a few
     *  times an hour, or once: a read so near could take its place, and there is none. */
    static final long[] READ_BEFORE_MS = {REFRESH_BEFORE_MS, 2 * 3_600_000L, 55 * 60_000L};

    /** When to read the server's offset again: the next of READ_BEFORE_MS before a candidate day's alarm (under any
     *  offset) that is still ahead; -1 when none is (or it is off). */
    public static long refreshAt(boolean on, List<Slot> slots, long now, boolean exact) {
        if (!on || slots == null) return -1;
        long best = -1;
        for (Slot s : slots)
            for (int i = 0; i < (exact ? READ_BEFORE_MS.length : READ_BEFORE_MS.length - 1); i++) {
                long t = s.at - READ_BEFORE_MS[i];
                if (t > now && (best < 0 || t < best)) best = t;
            }
        return best;
    }

    /** /api/config/hijri's answer, {"offset": n}: n within -2..2 (clamped), or NO_GLOBAL for anything else. Plain text
     *  parsing, so the fake-clock harness runs it without Android's JSON. */
    public static int parseGlobal(String body) {
        if (body == null) return NO_GLOBAL;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"offset\"\\s*:\\s*(-?\\d+)(\\.\\d+)?\\s*[,}]").matcher(body);
        if (!m.find()) return NO_GLOBAL;
        if (m.group(2) != null && !m.group(2).matches("\\.0+")) return NO_GLOBAL;
        try {
            return Math.max(-2, Math.min(2, Integer.parseInt(m.group(1))));
        } catch (NumberFormatException e) {
            return NO_GLOBAL;
        }
    }

    /** The server's «ramadan» switch in /api/config/hijri's answer: 0 when `occasions.ramadan.on` is false, 1 for any
     *  other well-formed answer (no `occasions`: an older server, on), -1 when it is not well formed (nothing changes).
     *  An answer whose offset is missing or spoilt still has its `occasions`: a switch turned off always arrives
     *  (store.ts). Plain text, as parseGlobal. */
    public static int parseRamadanOn(String body) {
        if (parseGlobal(body) == NO_GLOBAL && !hasOccasions(body)) return -1;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"ramadan\"\\s*:\\s*\\{([^{}]*)\\}").matcher(body);
        if (m.find() && m.group(1).matches("(?s).*\"on\"\\s*:\\s*false.*")) return 0;
        return 1;
    }

    /** Whether the answer is an object with its `occasions` object, whole (it ends as an object does). */
    static boolean hasOccasions(String body) {
        return body != null && body.trim().startsWith("{") && body.trim().endsWith("}")
            && java.util.regex.Pattern.compile("\"occasions\"\\s*:\\s*\\{").matcher(body).find();
    }

    /** The two Eids announced to this person by the server, never computed (occasions/engine.ts, occasions/eid-rule.ts):
     *  civil days «2027-03-09»; null: not announced. */
    public static final class Eids {
        public static final Eids NONE = new Eids(null, null);
        public final String fitr;
        public final String adha;

        public Eids(String fitr, String adha) {
            this.fitr = fitr == null || fitr.isEmpty() ? null : fitr;
            this.adha = adha == null || adha.isEmpty() ? null : adha;
        }
    }

    /** /api/config/hijri's answer: an Eid with `on` true, a real day, and every zone of the person among its zones (the
     *  Kingdom's alone when it names none); null when the answer has no `occasions` (nothing changes). */
    public static Eids parseEids(String body, String... own) {
        if (!hasOccasions(body)) return null;
        return new Eids(eidDay(body, "eidFitr", own), eidDay(body, "eidAdha", own));
    }

    private static String eidDay(String body, String key, String[] own) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"" + key + "\"\\s*:\\s*\\{([^{}]*)\\}").matcher(body);
        if (!m.find()) return null;
        String e = m.group(1);
        if (!e.matches("(?s).*\"on\"\\s*:\\s*true\\b.*")) return null;
        java.util.regex.Matcher d = java.util.regex.Pattern.compile("\"date\"\\s*:\\s*\"(\\d{4}-\\d{2}-\\d{2})\"").matcher(e);
        if (!d.find() || !d.group(1).equals(addDays(d.group(1), 0))) return null;
        Set<String> zones = new HashSet<>();
        if (e.contains("\"zones\"")) {
            java.util.regex.Matcher z = java.util.regex.Pattern.compile("\"zones\"\\s*:\\s*\\[([^\\]]*)\\]").matcher(e);
            if (z.find()) {
                java.util.regex.Matcher one = java.util.regex.Pattern.compile("\"([^\"]+)\"").matcher(z.group(1));
                while (one.find()) zones.add(one.group(1));
            }
        } else zones.add("Asia/Riyadh");
        int known = 0;
        for (String o : own) {
            if (o == null || o.isEmpty()) continue;
            known++;
            if (!zones.contains(o)) return null;
        }
        return known == 0 ? null : d.group(1);
    }

    /** The civil day `k` days after «2027-03-09», or null for what is no real day. */
    static String addDays(String day, int k) {
        try {
            int y = Integer.parseInt(day.substring(0, 4)), m = Integer.parseInt(day.substring(5, 7)), d = Integer.parseInt(day.substring(8, 10));
            java.util.GregorianCalendar c = new java.util.GregorianCalendar(java.util.TimeZone.getTimeZone("UTC"), java.util.Locale.ROOT);
            c.clear();
            c.set(y, m - 1, d);
            c.add(java.util.Calendar.DAY_OF_MONTH, k);
            return String.format(java.util.Locale.ROOT, "%04d-%02d-%02d", c.get(java.util.Calendar.YEAR), c.get(java.util.Calendar.MONTH) + 1, c.get(java.util.Calendar.DAY_OF_MONTH));
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** No suhoor before the day of an Eid announced or the three days of Tashreeq after the Adha; and no Ramadan day from
     *  the day of the Fitr on (the calendar may still count one). */
    static boolean offByEid(Slot s, Eids e) {
        if (e == null || s.day == null) return false;
        if (e.fitr != null && (s.day.equals(e.fitr) || (s.ramadan && s.day.compareTo(e.fitr) > 0 && s.day.compareTo(String.valueOf(addDays(e.fitr, 40))) <= 0))) return true;
        return e.adha != null && s.day.compareTo(e.adha) >= 0 && s.day.compareTo(String.valueOf(addDays(e.adha, 3))) <= 0;
    }

    /** No goal «منبّه» within this of a suhoor alarm (suhoor.ts SUHOOR_GOAL_APART_MS; GoalActionsCore.swift `apart`). */
    public static final long GOAL_APART_MS = 2 * 60_000L;

    /** A read's time as it may be believed at `now`: -1 (no time) for one dated after now. The phone's clock was set ahead
     *  when it was made, and set back since: such a date would refuse every read until its own day came (the server's
     *  review of 27 Dec, 5). Five minutes are left for a clock the network sets right. */
    public static long dated(long at, long now) {
        return at > now + 5 * 60_000L ? -1 : at;
    }

    /** Whether a server offset read at `at` (ms; -1: no time, the page never read the server) replaces the one kept,
     *  read at `had` (-1: none kept with a time). An older read never replaces a newer one (occasions-148, fake-clock F2:
     *  a page offline at an open sends its last good value, which may be older than this side's own read). */
    public static boolean fresher(long at, long had, long now) {
        long kept = dated(had, now);
        if (kept < 0) return true;
        return dated(at, now) >= kept;
    }

    /** Whether a goal's alarm at `t` would come within GOAL_APART_MS of a suhoor alarm: the one that rang last (`lastRing`,
     *  0: none), or a day's alarm under the server offset in force (its lead not applied: an inexact goal may come early
     *  or late). Then the goal comes as its notification (fake-clock F3: GoalReceiver and GoalStore.arm on Android, as
     *  GoalActionsCore.wantedAlarms keeps it on the iPhone). */
    public static boolean nearSuhoor(long t, long lastRing, boolean on, List<Slot> slots, int global) {
        if (lastRing > 0 && Math.abs(t - lastRing) < GOAL_APART_MS) return true;
        if (!on || slots == null) return false;
        for (Slot s : slots) if (s.under(global) && Math.abs(s.at - t) < GOAL_APART_MS) return true;
        return false;
    }

    /** A fasting notification that is right only under some of the server's offsets (web/src/native/fasting-moon.ts; the
     *  review of 24 Dec): `needs`, a call to fast on an evening that could be the eve of an Eid or of a day of Tashreeq
     *  waits for an offset read at or after this (ms; 0: no wait). */
    public static final class Moon {
        public final int id;
        public final long at;
        public final int[] globals;
        public final long needs;

        public Moon(int id, long at, int[] globals, long needs) {
            this.id = id;
            this.at = at;
            this.globals = globals;
            this.needs = needs;
        }

        /** Whether it may be shown under the offset in force, read at `readAt` (-1: never read). */
        public boolean right(int global, long readAt) {
            if (needs > 0 && readAt < needs) return false;
            for (int g : globals) if (g == global) return true;
            return false;
        }
    }

    /** The server's offset is read again this long before each fasting notification that follows it: six hours, for a
     *  phone offline then two hours, and once more in the last half hour. */
    public static final long[] MOON_BEFORE_MS = {6 * 3_600_000L, 2 * 3_600_000L, 30 * 60_000L};

    /** The next time to read the offset for them, or -1. */
    public static long moonRefreshAt(List<Moon> items, long now) {
        long best = -1;
        for (Moon m : items)
            for (long before : MOON_BEFORE_MS) {
                long t = m.at - before;
                if (t > now && (best < 0 || t < best)) best = t;
            }
        return best;
    }

    /** What to do with one of the list by the offset in force: 1 set it, -1 take it away, 0 nothing. `pending`: it is set
     *  now at its own time. No offset known: nothing changes; nothing is set within `now` + 5 s. */
    public static int moonStep(Moon m, boolean pending, int global, long readAt, long now) {
        if (global == NO_GLOBAL || m.at <= now) return 0;
        boolean right = m.right(global, readAt);
        if (pending) return right ? 0 : -1;
        return right && m.at > now + 5_000L ? 1 : 0;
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
