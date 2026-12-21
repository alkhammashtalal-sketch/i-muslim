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
        long guardAt;

        Item(int id, long at, boolean note) {
            this.id = id;
            this.at = at;
            this.note = note;
        }
    }

    /** A 72-hour run, a prayer every 4 h 48 min (five a day), the adhan's service for four of five and one by
     *  notification. `revoke`, `back`: the withdrawal and the grant given back (-1: never). `delay`: how late the
     *  system delivers an inexact guard. The plugin's notification for a note prayer rings while it is exact. */
    static Map<String, Object> run(long revoke, long back, long delay) {
        List<Item> items = new ArrayList<>();
        for (int k = 0; k < 15; k++) items.add(new Item(k + 1, T0 + 30 * MIN + k * (DAY / 5), k % 5 == 3));
        boolean exact = true;
        // the plugin's notifications (note prayers): exact alarms of their own, cancelled by the withdrawal
        Map<Integer, Boolean> lnArmed = new HashMap<>();
        java.util.Set<Integer> lnShown = new java.util.HashSet<>();
        for (Item it : items) {
            if (!AdhanGuardRules.guarded(it.note, true, it.at, T0)) continue;
            it.exactSet = !it.note;
            it.guardSet = true;
            it.guardAt = it.at;
            if (it.note) lnArmed.put(it.id, true);
        }
        Map<Integer, Integer> rings = new HashMap<>();
        int late = 0, inexact = 0, rechecks = 0, tooLate = 0;
        for (long t = T0; t <= T0 + 72 * HOUR; t += 15_000L) {
            if (revoke >= 0 && t == revoke) {
                exact = false;
                for (Item it : items) it.exactSet = false;
                lnArmed.replaceAll((k, v) -> false);
            }
            if (back >= 0 && t == back) {
                exact = true;
                // AdhanAlarmPlugin.arm(regrant): the kept items ahead set exact again (a note one by the plugin itself)
                for (Item it : items) {
                    if (!it.kept || !AdhanGuardRules.guarded(it.note, true, it.at, t)) continue;
                    it.exactSet = true;
                    it.guardSet = true;
                    it.guardAt = it.at;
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
                if (it.guardSet && t >= it.guardAt + delay && t < it.guardAt + delay + 15_000L) {
                    it.guardSet = false;
                    Act a = AdhanGuardRules.decide(it.note, it.kept, exact, lnShown.contains(it.id), it.at, t);
                    if (a == Act.RECHECK) {
                        rechecks++;
                        it.guardSet = true;
                        it.guardAt = AdhanGuardRules.recheckAt(it.at, t) - delay;
                        continue;
                    }
                    if (a == Act.RING) {
                        rings.merge(it.id, 1, Integer::sum);
                        inexact++;
                        if (t - it.at > 2 * MIN) late++;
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
        return o;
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
                o.put("rang", act(AdhanGuardRules.decide(false, false, false, false, at, at)));
                o.put("adhanExact", act(AdhanGuardRules.decide(false, true, true, false, at, at)));
                o.put("adhanExactPastGrace", act(AdhanGuardRules.decide(false, true, true, false, at, at + AdhanGuardRules.GRACE_MS)));
                o.put("noteExact", act(AdhanGuardRules.decide(true, true, true, false, at, at)));
                o.put("adhanWithdrawn", act(AdhanGuardRules.decide(false, true, false, false, at, at + 5 * MIN)));
                o.put("noteWithdrawn", act(AdhanGuardRules.decide(true, true, false, false, at, at)));
                o.put("noteWithdrawnShown", act(AdhanGuardRules.decide(true, true, false, true, at, at + 9 * MIN)));
                o.put("tooLate", act(AdhanGuardRules.decide(false, true, false, false, at, at + AdhanGuardRules.LATE_MAX_MS + 1)));
                o.put("early", act(AdhanGuardRules.decide(false, true, false, false, at, at - 1)));
                o.put("recheckAt", AdhanGuardRules.recheckAt(at, at) - at);
                o.put("noteKeptWithout", AdhanGuardRules.guarded(true, false, at, T0));
                o.put("adhanKeptWithout", AdhanGuardRules.guarded(false, false, at, T0));
                o.put("pastKept", AdhanGuardRules.guarded(false, true, T0 + 1000, T0));
                break;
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
