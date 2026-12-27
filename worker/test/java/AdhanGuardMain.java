import com.alkhammashtalal.imuslim.adhan.AdhanGuardRules;
import com.alkhammashtalal.imuslim.adhan.AdhanGuardRules.Act;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Android's adhan guards (web/android/…/adhan/AdhanGuardRules.java, fake-clock F4) on a fake clock, compiled by
// worker/test/adhan-guard-f4.test.ts with javac; one scenario per run, a line of JSON out. The AlarmManager side is
// modelled here as AdhanAlarmPlugin.arm and AdhanReceiver use it: an exact alarm per adhan item while the grant holds,
// an inexact guard per item always, the withdrawal cancelling the exact ones only (AOSP), the grant given back setting
// them again (SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED).
public class AdhanGuardMain {
    static final long MIN = 60_000L, HOUR = 60 * MIN, DAY = 24 * HOUR;
    static final long T0 = 1_802_034_000_000L; // 2027-02-07T20:00:00Z

    static String act(Act a) {
        return a.name();
    }

    /** One prayer kept by the plugin: its time, whether it rings by the plugin's notification, its exact alarm. */
    static final class Item {
        final int id;
        final long at;
        final boolean note;
        boolean exactSet, kept = true, guardSet;
        /** When the system delivers the guard (its target plus the delay or the window). */
        long guardDue;

        Item(int id, long at, boolean note) {
            this.id = id;
            this.at = at;
            this.note = note;
        }
    }

    /** A 72-hour run, a prayer every 4 h 48 min (five a day), the adhan's service for four of five and one by
     *  notification. `revoke`, `back`: the withdrawal and the grant given back (-1: never). `delay`: how late the
     *  system delivers an inexact guard; `window`: delivered instead as late as the system's window allows
     *  (AdhanGuardRules.latest, the worst case); `atOnly`: the guard set at the prayer's own time, as before the hops
     *  (to show the gap they close). The plugin's notification for a note prayer rings while it is exact. */
    static Map<String, Object> run(long revoke, long back, long delay) {
        return run(revoke, back, delay, false, false);
    }

    static Map<String, Object> run(long revoke, long back, long delay, boolean window, boolean atOnly) {
        List<Item> items = new ArrayList<>();
        for (int k = 0; k < 15; k++) items.add(new Item(k + 1, T0 + 30 * MIN + k * (DAY / 5), k % 5 == 3));
        boolean exact = true;
        boolean lost = false;
        // the plugin's notifications (note prayers): exact alarms of their own, cancelled by the withdrawal
        Map<Integer, Boolean> lnArmed = new HashMap<>();
        java.util.Set<Integer> lnShown = new java.util.HashSet<>();
        for (Item it : items) {
            if (!AdhanGuardRules.guarded(it.note, true, false, it.at, T0)) continue;
            it.exactSet = !it.note;
            it.guardSet = true;
            it.guardDue = due(atOnly ? it.at : AdhanGuardRules.guardAt(it.at, T0), T0, delay, window);
            if (it.note) lnArmed.put(it.id, true);
        }
        Map<Integer, Integer> rings = new HashMap<>();
        int late = 0, inexact = 0, rechecks = 0, tooLate = 0;
        long maxLate = 0;
        for (long t = T0; t <= T0 + 72 * HOUR; t += 15_000L) {
            if (revoke >= 0 && t == revoke) {
                exact = false;
                for (Item it : items) it.exactSet = false;
                lnArmed.replaceAll((k, v) -> false);
            }
            if (back >= 0 && t == back) {
                exact = true;
                lost = AdhanGuardRules.lost(lost, AdhanGuardRules.Cause.GRANT, true);
                // AdhanAlarmPlugin.arm(regrant): the kept items ahead set exact again (a note one by the plugin itself)
                for (Item it : items) {
                    if (!it.kept || !AdhanGuardRules.guarded(it.note, true, false, it.at, t)) continue;
                    it.exactSet = true;
                    it.guardSet = true;
                    it.guardDue = due(atOnly ? it.at : AdhanGuardRules.guardAt(it.at, t), t, delay, window);
                }
            }
            for (Item it : items) {
                // the exact one first at its instant (either order is safe: the guard looks again after its grace)
                if (it.exactSet && t >= it.at && t < it.at + 15_000L) {
                    it.exactSet = false;
                    it.kept = false;
                    it.guardSet = false; // dropDone cancels the guard
                    rings.merge(it.id, 1, Integer::sum);
                    if (t - it.at > 2 * MIN) late++;
                }
                if (it.note && Boolean.TRUE.equals(lnArmed.get(it.id)) && t >= it.at && t < it.at + 15_000L) {
                    lnArmed.put(it.id, false);
                    lnShown.add(it.id);
                    rings.merge(it.id, 1, Integer::sum);
                }
                if (it.guardSet && t >= it.guardDue && t < it.guardDue + 15_000L) {
                    it.guardSet = false;
                    Act a = AdhanGuardRules.decide(it.note, it.kept, exact, lost, lnShown.contains(it.id), it.at, t);
                    if (a == Act.RECHECK) {
                        rechecks++;
                        it.guardSet = true;
                        long next = AdhanGuardRules.recheckAt(it.at, t);
                        it.guardDue = Math.max(t + 15_000L, due(atOnly && t < it.at ? it.at : next, t, delay, window));
                        continue;
                    }
                    if (a == Act.RING) {
                        rings.merge(it.id, 1, Integer::sum);
                        inexact++;
                        if (t - it.at > 2 * MIN) late++;
                        maxLate = Math.max(maxLate, t - it.at);
                    } else if (it.kept && t - it.at > AdhanGuardRules.LATE_MAX_MS) tooLate++;
                    it.kept = false;
                }
            }
        }
        int missed = 0, twice = 0;
        for (Item it : items) {
            int n = rings.getOrDefault(it.id, 0);
            if (n == 0) missed++;
            if (n > 1) twice++;
        }
        Map<String, Object> o = new HashMap<>();
        o.put("missed", missed);
        o.put("twice", twice);
        o.put("late", late);
        o.put("inexact", inexact);
        o.put("rechecks", rechecks > 0);
        o.put("tooLate", tooLate);
        o.put("maxLateS", maxLate / 1000);
        o.put("hops", rechecks);
        return o;
    }

    /** When the system delivers a guard set now for `when`: `delay` after it, or at the window's end. */
    static long due(long when, long now, long delay, boolean window) {
        return window ? AdhanGuardRules.latest(when, now) : when + delay;
    }

    /** Fajr on an idle phone (Android `sdk`), over `n` evenings the page planned at another minute: 35 prayers, each with
     *  its exact alarm and, where this Android has guards, its hops. Before Android 12 the system puts off any alarm
     *  allowed while idle that comes under nine minutes after the app's last one (AlarmManagerService of 10 and 11,
     *  getWhileIdleMinIntervalLocked); from 12 on the exact ones have an allowance of their own. The latest Fajr, ms. */
    static long idleFajr(int sdk, boolean guards, int n) {
        java.util.Random rnd = new java.util.Random(91);
        long worst = 0;
        for (int k = 0; k < n; k++) {
            long planned = T0 - (long) (rnd.nextDouble() * 4 * HOUR);
            // {when, id, guard 1|0}
            java.util.PriorityQueue<long[]> q = new java.util.PriorityQueue<>((x, y) -> x[0] != y[0] ? Long.compare(x[0], y[0]) : Long.compare(y[2], x[2]));
            long[] at = new long[35];
            for (int i = 0; i < at.length; i++) {
                at[i] = T0 + 6 * HOUR + i * (DAY / 5);
                q.add(new long[] {at[i], i, 0});
                if (guards) q.add(new long[] {AdhanGuardRules.guardAt(at[i], planned), i, 1});
            }
            long last = Long.MIN_VALUE / 2;
            while (true) {
                long[] a = q.poll();
                long now = a[0];
                boolean guard = a[2] == 1;
                boolean shared = guard || sdk < 31;
                if (shared && now >= T0 && now - last < 9 * MIN) {
                    a[0] = last + 9 * MIN;
                    q.add(a);
                    continue;
                }
                if (shared) last = now;
                int i = (int) a[1];
                if (!guard && i == 0) {
                    worst = Math.max(worst, now - at[0]);
                    break;
                }
                if (guard && AdhanGuardRules.decide(false, true, true, false, false, at[i], now) == Act.RECHECK)
                    q.add(new long[] {Math.max(now + 1000, AdhanGuardRules.recheckAt(at[i], now)), i, 1});
            }
        }
        return worst;
    }

    static String json(Map<String, Object> m) {
        StringBuilder o = new StringBuilder("{");
        List<String> keys = new ArrayList<>(m.keySet());
        java.util.Collections.sort(keys);
        for (int i = 0; i < keys.size(); i++) {
            if (i > 0) o.append(',');
            Object v = m.get(keys.get(i));
            o.append('"').append(keys.get(i)).append("\":");
            if (v instanceof String) o.append('"').append(v).append('"');
            else o.append(v);
        }
        return o.append('}').toString();
    }

    public static void main(String[] a) {
        String s = a.length > 0 ? a[0] : "";
        Map<String, Object> o = new HashMap<>();
        long at = T0 + HOUR;
        switch (s) {
            case "decide":
                // already rang (not kept), the grant there: an adhan looks again, a note is done; withdrawn: rings
                o.put("rang", act(AdhanGuardRules.decide(false, false, false, false, false, at, at)));
                o.put("adhanExact", act(AdhanGuardRules.decide(false, true, true, false, false, at, at)));
                o.put("adhanExactPastGrace", act(AdhanGuardRules.decide(false, true, true, false, false, at, at + AdhanGuardRules.GRACE_MS)));
                o.put("noteExact", act(AdhanGuardRules.decide(true, true, true, false, false, at, at)));
                o.put("adhanWithdrawn", act(AdhanGuardRules.decide(false, true, false, false, false, at, at + 5 * MIN)));
                o.put("noteWithdrawn", act(AdhanGuardRules.decide(true, true, false, false, false, at, at)));
                o.put("noteWithdrawnShown", act(AdhanGuardRules.decide(true, true, false, false, true, at, at + 9 * MIN)));
                o.put("tooLate", act(AdhanGuardRules.decide(false, true, false, false, false, at, at + AdhanGuardRules.LATE_MAX_MS + 1)));
                o.put("early", act(AdhanGuardRules.decide(false, true, false, false, false, at, at - 1)));
                o.put("recheckAt", AdhanGuardRules.recheckAt(at, at) - at);
                // the hops: half the lead ahead, the prayer's time once the lead is two minutes or less; and however late
                // the system's window lets a hop come, it is before the prayer
                o.put("hopDay", AdhanGuardRules.guardAt(at, at - DAY) - (at - DAY));
                o.put("hopShort", AdhanGuardRules.guardAt(at, at - AdhanGuardRules.STEP_MS) - at);
                o.put("recheckEarly", AdhanGuardRules.recheckAt(at, at - 10 * MIN) - (at - 10 * MIN));
                boolean before = true;
                for (long lead = AdhanGuardRules.STEP_MS + 1; lead < 3 * DAY; lead += 61_013L)
                    before &= AdhanGuardRules.latest(AdhanGuardRules.guardAt(at, at - lead), at - lead) < at;
                o.put("hopBefore", before);
                o.put("lastLateS", (AdhanGuardRules.latest(at, at - AdhanGuardRules.STEP_MS) - at) / 1000);
                o.put("noteKeptWithout", AdhanGuardRules.guarded(true, false, false, at, T0));
                o.put("adhanKeptWithout", AdhanGuardRules.guarded(false, false, false, at, T0));
                o.put("pastKept", AdhanGuardRules.guarded(false, true, false, T0 + 1000, T0));
                break;
            case "lost":
                // the plugin's alarms gone: from the withdrawal seen later or the grant given back, until a plan or a restart
                for (AdhanGuardRules.Cause c : AdhanGuardRules.Cause.values())
                    o.put(c.name(), "" + AdhanGuardRules.lost(false, c, true) + " " + AdhanGuardRules.lost(false, c, false) + " " + AdhanGuardRules.lost(true, c, true) + " " + AdhanGuardRules.lost(true, c, false));
                o.put("noteKeptLost", AdhanGuardRules.guarded(true, false, true, at, T0));
                o.put("noteExact", AdhanGuardRules.setsExact(true, true, false));
                o.put("noteExactLost", AdhanGuardRules.setsExact(true, true, true));
                o.put("noteNoGrant", AdhanGuardRules.setsExact(true, false, true));
                o.put("adhanExact", AdhanGuardRules.setsExact(false, true, false));
                // the note's exact alarm is this side's: the guard waits its grace, then rings
                o.put("guard", act(AdhanGuardRules.decide(true, true, true, true, false, at, at)));
                o.put("guardPastGrace", act(AdhanGuardRules.decide(true, true, true, true, false, at, at + AdhanGuardRules.GRACE_MS)));
                break;
            case "claim": {
                // the guard rings at the grace's end, the exact alarm comes later: the second claim is refused
                String r1 = AdhanGuardRules.claim("", 7, at);
                o.put("first", r1 != null);
                o.put("late", AdhanGuardRules.claim(r1, 7, at) != null);
                o.put("otherDay", AdhanGuardRules.claim(r1, 7, at + DAY) != null);
                o.put("otherId", AdhanGuardRules.claim(r1, 8, at) != null);
                o.put("again", AdhanGuardRules.claim(AdhanGuardRules.unclaim(r1, 7, at), 7, at) != null);
                String many = r1;
                for (int k = 0; k < 40; k++) many = AdhanGuardRules.claim(many, 100 + k, at);
                o.put("kept", many.split(" ").length);
                o.put("lastKept", AdhanGuardRules.claim(many, 139, at) == null);
                break;
            }
            case "codes": {
                // a guard's request code never clashes with the adhan's (0x4144), the suhoor's (0x5348), or another day's
                java.util.Set<Integer> seen = new java.util.HashSet<>();
                int clash = 0;
                for (int day = 20_000; day < 20_000 + 731; day++)
                    for (int k = 1; k <= 6; k++) {
                        int c = AdhanGuardRules.guardCode(day * 32 + k);
                        if (!seen.add(c) || (c >>> 16) == 0x4144 || (c >>> 16) == 0x5348) clash++;
                    }
                o.put("clash", clash);
                break;
            }
            case "idle":
                for (int sdk : new int[] {29, 30, 31, 34, 36}) o.put("sdk" + sdk, idleFajr(sdk, AdhanGuardRules.guards(sdk), 500) / 1000);
                // what the guards did there before (the review of 27 Dec, finding 1)
                o.put("were", idleFajr(30, true, 500) > 8 * MIN);
                break;
            case "tooLate":
                o.put("onTime", AdhanGuardRules.tooLate(at, at));
                o.put("late", AdhanGuardRules.tooLate(at, at + AdhanGuardRules.LATE_MAX_MS));
                o.put("clockAhead", AdhanGuardRules.tooLate(at, at + 5 * HOUR));
                o.put("noTime", AdhanGuardRules.tooLate(0, at));
                break;
            case "never":
                o.putAll(run(-1, -1, 0));
                break;
            case "withdrawn":
                // scenario 14's shape: withdrawn at hour 15, never given back while closed
                o.putAll(run(T0 + 15 * HOUR, -1, 0));
                break;
            case "withdrawnDoze":
                // the guards delivered 9 minutes late (an idle phone)
                o.putAll(run(T0 + 15 * HOUR, -1, 9 * MIN));
                break;
            case "back":
                // withdrawn at hour 15, given back at hour 21 with the app closed (the prayer at 19:42 in the gap)
                o.putAll(run(T0 + 15 * HOUR, T0 + 21 * HOUR, 0));
                break;
            case "withdrawnWindow":
                // scenario 14's shape with every guard delivered as late as the system allows (measured on Android 14)
                o.putAll(run(T0 + 15 * HOUR, -1, 0, true, false));
                break;
            case "backWindow":
                o.putAll(run(T0 + 15 * HOUR, T0 + 21 * HOUR, 0, true, false));
                break;
            case "atOnlyWindow":
                // the guard at the prayer's own time, as first written: the window lets it come past LATE_MAX_MS
                o.putAll(run(T0 + 15 * HOUR, -1, 0, true, true));
                break;
            case "guardFirst":
                // the guard delivered a few seconds before the exact alarm at the same instant (no withdrawal)
                o.putAll(run(-1, -1, -15_000L));
                break;
            default:
                o.put("error", "unknown");
        }
        System.out.println(json(o));
    }
}
