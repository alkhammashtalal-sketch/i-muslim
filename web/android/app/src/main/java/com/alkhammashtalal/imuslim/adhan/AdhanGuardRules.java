package com.alkhammashtalal.imuslim.adhan;

/**
 * «الأذان يُسمع دائمًا» when «Alarms & reminders» is withdrawn (fake-clock run 1, F4; relay/w1/0072-review-queue/r140/
 * fake-clock-run-1.md). Withdrawing SCHEDULE_EXACT_ALARM stops the app and cancels its future exact alarms, with no
 * broadcast (AOSP AlarmManagerService, removeExactAlarmsOnPermissionRevoked; the inexact ones stay). The adhan's exact
 * alarms and the prayers' exact notifications were then gone, and nothing rang until the next open: Dhuhr and Asr of
 * 7 Feb in scenario 14.
 *
 * So each prayer the plan holds also has a guard: an inexact alarm allowed while idle (setAndAllowWhileIdle), which
 * needs no grant and is never cancelled with the exact ones. An inexact alarm never comes early but may come as late as
 * three quarters of its lead (AOSP maxTriggerTime; measured on the Android 14 emulator on 24 Dec: a guard set 4 min 57 s
 * ahead had a window of 3 min 42 s, one set 39 min 58 s ahead 29 min 57 s), so a guard set at the prayer's own time
 * hours ahead could come past LATE_MAX_MS and ring nothing. A guard is therefore set at half its lead (guardAt): it
 * always comes before the prayer, and is set again closer, until the lead is STEP_MS or less and it is set at the prayer's
 * time itself, never more than three quarters of STEP_MS late; a day ahead is ten hops of the receiver. When it arrives:
 *   - the prayer already rang (its exact alarm took it off the kept list), or the plan changed: nothing;
 *   - an adhan whose exact alarm is still allowed and not yet past its grace: it looks again at the grace's end (the two
 *     alarms share the instant and either may come first);
 *   - a prayer whose notification rides the plugin's exact alarm, with the grant still there or its notification still
 *     shown: nothing (it rang; the grant may have gone between its ring and a guard the idle phone delayed);
 *   - otherwise the prayer rings now, inexactly: the adhan's service when the system lets it start, else the prayer's
 *     own notification on its channel (the plan B of add-on 0072-add163 §٣.3), never later than LATE_MAX_MS.
 * When the grant comes back (SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED) everything is set exact again.
 *
 * The withdrawal also takes the plugin's own alarms, and the plugin sets them again only at a restart or a new plan. That
 * is kept with the plan (`lost`): until then the notes are this side's to ring, so the clock or the zone changing, or an
 * update, keeps them and their guards without the grant, and sets their exact alarm again with it, every time.
 *
 * Plain Java with no Android class, so worker/test/adhan-guard-f4.test.ts compiles and runs it with javac.
 */
public final class AdhanGuardRules {
    /** The guards' request codes (an action of their own besides): «AG», apart from the adhan's 0x4144 and the suhoor's
     *  0x5348. */
    public static final int GUARD_BASE = 0x4147_0000;
    /** How long an adhan's exact alarm may be behind its guard before the guard rings it. */
    public static final long GRACE_MS = 2 * 60_000L;
    /** A guard that arrives later than this after its prayer's time rings nothing (never an adhan long after its time). */
    public static final long LATE_MAX_MS = 30 * 60_000L;
    /** The first Android whose adhan has a guard: 12 (API 31), the first with «Alarms & reminders». On 10 and 11 nothing
     *  can take an exact alarm away, and there an app has one alarm allowed while idle in nine minutes, exact and inexact
     *  counted together («Neither setAndAllowWhileIdle() nor setExactAndAllowWhileIdle() can fire alarms more than once per
     *  nine minutes, per app», developer.android.com/training/monitoring-device-state/doze-standby): a guard's hop in a
     *  prayer's last minutes held its own adhan back, up to nine minutes, every night the phone lay idle. */
    public static final int FROM_SDK = 31;

    /** What the guard does now. */
    public enum Act {
        NONE,
        RECHECK,
        RING
    }

    /** Why the kept alarms are set again. */
    public enum Cause {
        /** A new plan from the page: the plugin has just set its own notifications. */
        PLAN,
        /** The phone restarted: the plugin sets its own again (LocalNotificationRestoreReceiver). */
        BOOT,
        /** The grant given back. */
        GRANT,
        /** An update of the app, the clock or the time zone changed: the plugin sets nothing again. */
        OTHER
    }

    private AdhanGuardRules() {}

    /** How many of the prayers ahead have their guard at once: eight days of the five. The page plans thirty
     *  (web/src/native/android/far-prayers.ts, with the count of the alarms an app may have); as a prayer leaves the kept
     *  list the next one gets its guard (AdhanAlarmPlugin.dropDone), so the guards move on with the app closed. */
    public static final int AHEAD = 40;

    /** Whether the prayers have a guard on this Android (FROM_SDK). */
    public static boolean guards(int sdk) {
        return sdk >= FROM_SDK;
    }

    /** Whether the plugin's own alarms of the kept notes are gone (withdrawn), so this side rings them. Notes are kept
     *  only from a plan made with the grant, so finding no grant later means it was withdrawn. */
    public static boolean lost(boolean was, Cause cause, boolean exact) {
        if (cause == Cause.PLAN || cause == Cause.BOOT) return false;
        return was || cause == Cause.GRANT || !exact;
    }

    /** Whether an item gets an exact alarm of this side: the adhan always, a note only when the plugin's is gone. */
    public static boolean setsExact(boolean note, boolean exact, boolean lost) {
        return exact && (!note || lost);
    }

    /** One sound per prayer: the prayers that rang here, «id@at» with spaces between, the last RANG_MAX. */
    public static final int RANG_MAX = 16;

    /** `rang` with this prayer added, or null when it already rang (a late exact alarm after its guard, or the other way). */
    public static String claim(String rang, int id, long at) {
        String key = id + "@" + at;
        StringBuilder o = new StringBuilder();
        String[] had = rang == null || rang.isEmpty() ? new String[0] : rang.split(" ");
        for (int i = 0; i < had.length; i++) {
            if (had[i].equals(key)) return null;
            if (i >= had.length - (RANG_MAX - 1)) o.append(had[i]).append(' ');
        }
        return o.append(key).toString();
    }

    /** `rang` without this prayer: it is set ahead of now again (the clock went back), so it may ring. */
    public static String unclaim(String rang, int id, long at) {
        String key = id + "@" + at;
        StringBuilder o = new StringBuilder();
        for (String x : rang == null ? new String[0] : rang.split(" "))
            if (!x.isEmpty() && !x.equals(key)) o.append(o.length() == 0 ? "" : " ").append(x);
        return o.toString();
    }

    public static int guardCode(int id) {
        return GUARD_BASE + (id & 0xFFFF);
    }

    /** Whether an alarm arrives too late to be its prayer's call (LATE_MAX_MS): the phone's clock set ahead delivers at once
     *  every alarm it passed. `at` 0: an alarm set by 1.3.4, which did not carry its time. */
    public static boolean tooLate(long at, long now) {
        return at > 0 && now - at > LATE_MAX_MS;
    }

    /**
     * @param note   the prayer rings by the plugin's notification (its sound is not the adhan's service), not by an adhan
     *               alarm of this app
     * @param kept   the prayer is still on the kept list (its exact alarm has not rung, the plan still holds it)
     * @param exact  exact alarms are allowed now
     * @param lost   the plugin's own exact alarms are gone (lost), so a note's exact alarm is this side's, like an adhan's
     * @param shown  the plugin's notification of this prayer is shown now (it rang)
     * @param at     the prayer's time
     * @param now    the time the guard arrived
     */
    public static Act decide(boolean note, boolean kept, boolean exact, boolean lost, boolean shown, long at, long now) {
        if (!kept) return Act.NONE;
        if (now < at) return Act.RECHECK;
        if (now - at > LATE_MAX_MS) return Act.NONE;
        if (note && shown) return Act.NONE;
        if (exact) {
            if (note && !lost) return Act.NONE;
            return now < at + GRACE_MS ? Act.RECHECK : Act.RING;
        }
        return Act.RING;
    }

    /** The lead at or under which a guard is set at the prayer's own time (its window then at most 1 min 30 s). */
    public static final long STEP_MS = 2 * 60_000L;
    /** The share of its lead an inexact alarm may come late (AOSP AlarmManagerService.maxTriggerTime, before its cap of
     *  an hour, which is not relied on). */
    public static final double WINDOW = 0.75;

    /** Where a guard of the prayer at `at` is set now: half its lead ahead (it comes before the prayer however late the
     *  system's window lets it), or the prayer's time once the lead is STEP_MS or less. */
    public static long guardAt(long at, long now) {
        long lead = at - now;
        return lead <= STEP_MS ? at : now + lead / 2;
    }

    /** The latest the system may deliver an inexact alarm set now for `when`. */
    public static long latest(long when, long now) {
        return when + (long) (WINDOW * Math.max(0, when - now));
    }

    /** When a RECHECK looks again: the grace's end, or for a guard that came before its prayer the next hop (guardAt). */
    public static long recheckAt(long at, long now) {
        return now < at ? guardAt(at, now) : at + GRACE_MS;
    }

    /** Whether an item is set at all on arming: ahead of now by more than a second; a note only while exact alarms are
     *  allowed (planned without the grant, the plugin's own notification is inexact already and survives) or once the
     *  withdrawal took the plugin's (lost). */
    public static boolean guarded(boolean note, boolean exact, boolean lost, long at, long now) {
        return at > now + 1000 && (!note || exact || lost);
    }
}
