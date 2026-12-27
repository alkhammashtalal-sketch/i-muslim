import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Android's suhoor rules (web/android/…/suhoor/SuhoorRules.java) on a fake clock, compiled by
// worker/test/suhoor-148-android.test.ts with javac; one scenario per run, a line of JSON out.
public class SuhoorRulesMain {
    static final long DAY = 86_400_000L, MIN = 60_000L;
    static final long BASE = 1_802_052_900_000L; // 2027-02-08T02:15:00Z, the first Fajr

    static List<SuhoorRules.Slot> slots(int n, long minutes) {
        List<SuhoorRules.Slot> out = new ArrayList<>();
        for (int k = 0; k < n; k++) {
            long fajr = BASE + k * DAY;
            java.time.LocalDate d = java.time.LocalDate.of(2027, 2, 8).plusDays(k);
            out.add(new SuhoorRules.Slot(d.toString(), fajr - minutes * MIN, fajr, ""));
        }
        return out;
    }

    public static void main(String[] a) {
        String s = a.length > 0 ? a[0] : "";
        StringBuilder o = new StringBuilder("{");
        switch (s) {
            case "wanted": {
                List<SuhoorRules.Slot> sl = slots(29, 45);
                int bad = 0, max = 0;
                for (long h = -48; h <= 30 * 24; h += 5) {
                    long now = BASE + h * 3_600_000L;
                    List<SuhoorRules.Slot> w = SuhoorRules.wanted(true, sl, now, SuhoorRules.DAYS);
                    max = Math.max(max, w.size());
                    long last = 0;
                    java.util.Set<String> days = new java.util.HashSet<>();
                    for (SuhoorRules.Slot x : w) {
                        if (x.at <= now + SuhoorRules.LEAD_MS || x.at < last || !days.add(x.day)) bad++;
                        last = x.at;
                    }
                }
                o.append("\"bad\":").append(bad).append(",\"max\":").append(max)
                 .append(",\"off\":").append(SuhoorRules.wanted(false, sl, BASE - DAY, 14).size());
                break;
            }
            case "snooze": {
                long[] mins = {15, 30, 45, 60, 90};
                int past = 0;
                StringBuilder rings = new StringBuilder("[");
                for (long m : mins) {
                    long t = BASE - m * MIN;
                    int n = 1;
                    long at;
                    while ((at = SuhoorRules.snoozeAt(t, BASE, true)) >= 0) {
                        if (at > BASE - SuhoorRules.SNOOZE_MARGIN_MS) past++;
                        t = at;
                        n++;
                    }
                    rings.append(n).append(m == 90 ? "]" : ",");
                }
                o.append("\"past\":").append(past).append(",\"rings\":").append(rings)
                 .append(",\"refused\":").append(SuhoorRules.snoozeAt(BASE - 10 * MIN - 30_000, BASE, true) < 0)
                 .append(",\"ringUntil\":").append(SuhoorRules.ringUntil(BASE - 3 * MIN, BASE) == BASE)
                 .append(",\"ringFive\":").append(SuhoorRules.ringUntil(BASE - 45 * MIN, BASE) == BASE - 40 * MIN);
                break;
            }
            case "held": {
                // No «Alarms & reminders»: the system delivers an alarm anywhere from its time to three quarters of the time
                // it was set ahead, an hour at the most. From 20:00, for every choice of minutes, delivered at once, in the
                // middle, at the end, or anywhere (seeded): how late it rings, and how many wakes its last hour takes.
                java.util.Random rnd = new java.util.Random(1448);
                long late = 0, once = 0;
                int wakes = 0, past = 0, runs = 0, backwards = 0;
                for (long m : new long[] {15, 30, 45, 60, 90})
                    for (int k = 0; k < 400; k++) {
                        long at = BASE - m * MIN, now = BASE - 9 * 60 * MIN, set = now;
                        double part = k == 0 ? 0 : k == 1 ? 0.5 : k == 2 ? 1 : -1;
                        int n = 0;
                        for (long t; (t = SuhoorRules.nearAt(now, at)) > 0; set = now) {
                            if (t <= now) backwards++;
                            now = t + (long) ((part < 0 ? rnd.nextDouble() : part) * Math.min(0.75 * (t - now), 60 * MIN));
                            if (now > at - SuhoorRules.LEAD_MS) backwards++;
                            n++;
                        }
                        long rung = at + (long) ((part < 0 ? rnd.nextDouble() : part) * Math.min(0.75 * (at - set), 60 * MIN));
                        late = Math.max(late, rung - at);
                        wakes = Math.max(wakes, n);
                        if (rung >= BASE) past++;
                        runs++;
                        // the same alarm set once in the evening
                        once = Math.max(once, (long) Math.min(0.75 * (at - (BASE - 9 * 60 * MIN)), 60 * MIN));
                    }
                o.append("\"runs\":").append(runs).append(",\"lateSec\":").append(late / 1000).append(",\"wakes\":").append(wakes)
                 .append(",\"past\":").append(past).append(",\"backwards\":").append(backwards).append(",\"onceMin\":").append(once / MIN);
                break;
            }
            case "snoozeHeld": {
                // «غفوة» without «Alarms & reminders», pressed at every second of the last three quarters of an hour, the
                // system holding it back as long as it may (three quarters of the wait): it still rings a minute before
                // Fajr; the shortest wait, and from when on none is offered. And what ten minutes always would have done.
                int past = 0, silentAtTen = 0;
                long shortest = Long.MAX_VALUE, lastOffer = 0, full = 0;
                for (long t = BASE - 45 * MIN; t < BASE; t += 1000) {
                    long at = SuhoorRules.snoozeAt(t, BASE, false);
                    if (at >= 0) {
                        long rung = at + (long) (0.75 * (at - t));
                        if (at <= t || rung > BASE - SuhoorRules.SNOOZE_MARGIN_MS) past++;
                        shortest = Math.min(shortest, at - t);
                        lastOffer = BASE - t;
                        if (at - t == SuhoorRules.SNOOZE_MS) full = BASE - t;
                    }
                    long ten = SuhoorRules.snoozeAt(t, BASE, true);
                    if (ten >= 0 && ten + (long) (0.75 * (ten - t)) >= BASE) silentAtTen++;
                }
                o.append("\"past\":").append(past).append(",\"shortestSec\":").append(shortest / 1000)
                 .append(",\"lastOfferSec\":").append(lastOffer / 1000).append(",\"fullSec\":").append(full / 1000)
                 .append(",\"silentAtTen\":").append(silentAtTen > 0);
                break;
            }
            case "pressed": {
                // The button is there from the ring's first second to its last (ringUntil): pressed at every one of them, from
                // every second a ring may begin at. `none`: with the grant, a press that gives nothing; `onHeld`: without it
                // some give nothing, and the alarm rings on; `lostBefore`: by the rule of the offer alone they were lost.
                int past = 0, none = 0, on = 0, lost = 0;
                long shortest = Long.MAX_VALUE;
                for (boolean exact : new boolean[] {true, false})
                    for (long ring = BASE - 45 * MIN; ring < BASE; ring += 5000) {
                        if (SuhoorRules.snoozeAt(ring, BASE, exact) < 0) continue;
                        for (long t = ring; t < SuhoorRules.ringUntil(ring, BASE); t += 1000) {
                            long at = SuhoorRules.pressedAt(t, BASE, exact);
                            if (exact && SuhoorRules.snoozeAt(t, BASE, true) < 0) lost++;
                            if (at < 0) {
                                if (exact) none++;
                                else on++;
                                continue;
                            }
                            if (at + (exact ? 0 : (long) (0.75 * (at - t))) > BASE - SuhoorRules.SNOOZE_MARGIN_MS) past++;
                            if (exact) shortest = Math.min(shortest, at - t);
                        }
                    }
                o.append("\"past\":").append(past).append(",\"none\":").append(none).append(",\"shortestSec\":").append(shortest / 1000)
                 .append(",\"onHeld\":").append(on > 0).append(",\"lostBefore\":").append(lost > 0);
                break;
            }
            case "codes": {
                Map<Integer, String> seen = new HashMap<>();
                int clash = 0;
                for (int k = 0; k < 800; k++) {
                    String d = java.time.LocalDate.of(2027, 1, 1).plusDays(k).toString();
                    for (boolean sn : new boolean[] {false, true}) {
                        int c = SuhoorRules.code(d, sn);
                        if (c <= 0 || seen.put(c, d + sn) != null) clash++;
                    }
                }
                o.append("\"clash\":").append(clash).append(",\"bad\":").append(SuhoorRules.code("x", false))
                 .append(",\"high\":").append((SuhoorRules.code("2027-02-08", false) >>> 24) == 0x53);
                break;
            }
            case "run72": {
                // 72 hours from the eve of Ramadan, one-minute steps; the phone re-arms at every open (6 h) and after
                // each ring; the first day snoozed twice. Each ring is checked against its day's Fajr.
                List<SuhoorRules.Slot> sl = slots(29, 45);
                long start = BASE - DAY - 135 * MIN;
                Map<String, Long> set = new HashMap<>();
                int rings = 0, snoozes = 0, late = 0, pastFajr = 0;
                Runnable[] arm = new Runnable[1];
                long[] clock = {start};
                arm[0] = () -> {
                    set.keySet().removeIf(k -> !k.endsWith("+s"));
                    for (SuhoorRules.Slot x : SuhoorRules.wanted(true, sl, clock[0], SuhoorRules.DAYS)) set.put(x.day, x.at);
                };
                arm[0].run();
                for (; clock[0] <= start + 72 * 3_600_000L; clock[0] += MIN) {
                    long t = clock[0];
                    for (String k : new ArrayList<>(set.keySet())) {
                        long at = set.get(k);
                        if (at > t) continue;
                        set.remove(k);
                        String day = k.replace("+s", "");
                        long fajr = sl.stream().filter(x -> x.day.equals(day)).findFirst().get().fajr;
                        rings++;
                        if (t - at > MIN) late++;
                        if (t >= fajr) pastFajr++;
                        if (day.equals("2027-02-08") && snoozes < 2) {
                            long n = SuhoorRules.snoozeAt(t, fajr, true);
                            if (n >= 0) { set.put(day + "+s", n); snoozes++; }
                        }
                        arm[0].run();
                    }
                    if ((t - start) % (6 * 3_600_000L) == 0) arm[0].run();
                }
                o.append("\"rings\":").append(rings).append(",\"snoozes\":").append(snoozes)
                 .append(",\"late\":").append(late).append(",\"pastFajr\":").append(pastFajr);
                break;
            }
            case "reads": {
                // the reads of one night, each asked for once the one before it is made: minutes before the alarm
                List<SuhoorRules.Slot> sl = slots(1, 45);
                long at = sl.get(0).at;
                for (boolean exact : new boolean[] {true, false}) {
                    if (!exact) o.append(',');
                    o.append('"').append(exact ? "exact" : "inexact").append("\":[");
                    int n = 0;
                    for (long t = at - DAY; (t = SuhoorRules.refreshAt(true, sl, t, exact)) > 0; ) o.append(n++ > 0 ? "," : "").append((at - t) / MIN);
                    o.append(']');
                }
                // each read asked for by the one before it, wherever in its window that one came (an inexact alarm is held back
                // three quarters of its lead, an hour at the most): the least the last one leaves before the alarm, in seconds
                long least = Long.MAX_VALUE;
                for (long from = at - 7 * 60 * MIN; from < at; from += 1000L) {
                    long t = SuhoorRules.refreshAt(true, sl, from, true);
                    if (t > 0) least = Math.min(least, at - (t + (long) Math.min(0.75 * (t - from), 60 * MIN)));
                }
                o.append(",\"leastSec\":").append(least / 1000);
                break;
            }
            case "due": {
                // the days set again (SuhoorStore.arm) at every second of the two minutes before an alarm that is set: rung or
                // not. `skipped`: the seconds at which `wanted` alone leaves the day out, all of them silent before
                SuhoorRules.Slot x = new SuhoorRules.Slot("2027-02-08", BASE - 45 * MIN, BASE, "", new int[] {0, 1}, true);
                List<SuhoorRules.Slot> sl = new ArrayList<>();
                sl.add(x);
                sl.add(new SuhoorRules.Slot("2027-02-09", BASE + DAY - 45 * MIN, BASE + DAY, "", null, true));
                int silent = 0, skipped = 0, off = 0, removed = 0, word = 0, eid = 0, kill = 0, early = 0;
                for (int k = 1; k <= 120; k++) {
                    long now = x.at - k * 1000L;
                    boolean set = false, kept = false;
                    for (SuhoorRules.Slot w : SuhoorRules.wanted(true, sl, now, 14, 0, true, SuhoorRules.Eids.NONE)) set |= w.day.equals(x.day);
                    for (SuhoorRules.Slot w : SuhoorRules.due(true, sl, now, 0, true, SuhoorRules.Eids.NONE)) kept |= w.day.equals(x.day);
                    if (!set) skipped++;
                    if (!set && !kept) silent++;
                    if (kept && k > 60) early++;
                    // and what takes it away still does, to the last second
                    off += SuhoorRules.due(false, sl, now, 0, true, SuhoorRules.Eids.NONE).size();
                    removed += SuhoorRules.due(true, sl.subList(1, 2), now, 0, true, SuhoorRules.Eids.NONE).size();
                    word += SuhoorRules.due(true, sl, now, -1, true, SuhoorRules.Eids.NONE).size();
                    eid += SuhoorRules.due(true, sl, now, 0, true, new SuhoorRules.Eids("2027-02-08", null)).size();
                    kill += SuhoorRules.due(true, sl, now, 0, false, SuhoorRules.Eids.NONE).size();
                }
                // once its time has come it is no more among them: it rang
                int after = SuhoorRules.due(true, sl, x.at, 0, true, SuhoorRules.Eids.NONE).size();
                o.append("\"silent\":").append(silent).append(",\"skipped\":").append(skipped).append(",\"early\":").append(early).append(",\"after\":").append(after)
                 .append(",\"off\":").append(off).append(",\"removed\":").append(removed).append(",\"word\":").append(word).append(",\"eid\":").append(eid).append(",\"kill\":").append(kill);
                break;
            }
            case "globals": {
                // the eve tagged for a server offset of +1 or +2, the month for -1..+1, the 30th for -2..0
                List<SuhoorRules.Slot> sl = new ArrayList<>();
                sl.add(new SuhoorRules.Slot("2027-02-07", BASE - DAY - 45 * MIN, BASE - DAY, "", new int[] {1, 2}));
                for (SuhoorRules.Slot x : slots(29, 45)) sl.add(new SuhoorRules.Slot(x.day, x.at, x.fajr, "", new int[] {-1, 0, 1}));
                sl.add(new SuhoorRules.Slot("2027-03-09", BASE + 29 * DAY - 45 * MIN, BASE + 29 * DAY, "", new int[] {-2, -1, 0}));
                long now = BASE - 2 * DAY;
                List<SuhoorRules.Slot> z = SuhoorRules.wanted(true, sl, now, 60, 0);
                List<SuhoorRules.Slot> one = SuhoorRules.wanted(true, sl, now, 60, 1);
                o.append("\"zero\":\"").append(z.get(0).day).append("…").append(z.get(z.size() - 1).day).append("\",\"zeroN\":").append(z.size())
                 .append(",\"one\":\"").append(one.get(0).day).append("…").append(one.get(one.size() - 1).day).append("\",\"oneN\":").append(one.size())
                 .append(",\"none\":").append(SuhoorRules.wanted(true, sl, now, 60).size())
                 .append(",\"refresh\":").append(SuhoorRules.refreshAt(true, sl, now, true) == BASE - DAY - 45 * MIN - SuhoorRules.REFRESH_BEFORE_MS)
                 .append(",\"refreshOff\":").append(SuhoorRules.refreshAt(false, sl, now, true))
                 .append(",\"refreshLate\":").append(SuhoorRules.refreshAt(true, sl, BASE + 40 * DAY, true));
                break;
            }
            case "parse": {
                String[] in = {"{\"offset\":1}", "{ \"offset\" : -1 }", "{\"offset\":0,\"at\":\"x\"}", "{\"offset\":5}", "{\"offset\":0.5}", "{\"offset\":1.0}", "{}", "nonsense", "{\"offset\":\"1\"}", null};
                StringBuilder v = new StringBuilder("[");
                for (int i = 0; i < in.length; i++) {
                    int g = SuhoorRules.parseGlobal(in[i]);
                    v.append(g == SuhoorRules.NO_GLOBAL ? "null" : String.valueOf(g)).append(i + 1 < in.length ? "," : "]");
                }
                o.append("\"values\":").append(v);
                break;
            }
            case "fresher": {
                // occasions-148 (fake-clock F2): an older read never replaces a newer one
                o.append("\"fresher\":[")
                 .append(SuhoorRules.fresher(3000, -1, 9000)).append(',')
                 .append(SuhoorRules.fresher(-1, -1, 9000)).append(',')
                 .append(SuhoorRules.fresher(3000, 5000, 9000)).append(',')
                 .append(SuhoorRules.fresher(-1, 5000, 9000)).append(',')
                 .append(SuhoorRules.fresher(5000, 5000, 9000)).append(',')
                 .append(SuhoorRules.fresher(7000, 5000, 9000)).append("],\"clock\":[")
                 // set a month ahead and back: the read kept from then refuses nothing, and one of the page's from then replaces nothing
                 .append(SuhoorRules.fresher(9000, 9000 + 30 * DAY, 9000)).append(',')
                 .append(SuhoorRules.fresher(9000 + 30 * DAY, 8000, 9000)).append(',')
                 .append(SuhoorRules.fresher(-1, 9000 + 30 * DAY, 9000)).append(',')
                 .append(SuhoorRules.fresher(9000 + 4 * MIN, 9000, 9000)).append(',')
                 .append(SuhoorRules.dated(9000 + 30 * DAY, 9000)).append(']');
                break;
            }
            case "near": {
                // occasions-148 (fake-clock F3): a goal alarm within two minutes of a suhoor alarm (rung, or a day's under
                // the offset in force) comes as its notification
                long t0 = BASE - 45 * MIN;
                java.util.List<SuhoorRules.Slot> sl = new java.util.ArrayList<>();
                sl.add(new SuhoorRules.Slot("2027-02-08", t0, BASE, "", new int[] {0, 1}));
                sl.add(new SuhoorRules.Slot("2027-02-07", t0 - DAY, BASE - DAY, "", new int[] {1}));
                o.append("\"near\":[")
                 .append(SuhoorRules.nearSuhoor(t0 + MIN, 0, true, sl, 0)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 + 119_000, 0, true, sl, 0)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 + 120_000, 0, true, sl, 0)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 - MIN, 0, true, sl, 0)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 - DAY + MIN, 0, true, sl, 0)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 - DAY + MIN, 0, true, sl, 1)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 + MIN, 0, false, sl, 0)).append(',')
                 .append(SuhoorRules.nearSuhoor(t0 + 10 * MIN, t0 + 9 * MIN, false, sl, 0)).append(']');
                break;
            }
            case "ramadanOff": {
                // occasions-148 review: the server's «ramadan» off drops the tagged Ramadan days, not the person's own fast
                java.util.List<SuhoorRules.Slot> sl = new java.util.ArrayList<>();
                for (int k = 0; k < 3; k++) sl.add(new SuhoorRules.Slot("d" + k, BASE + k * DAY - 45 * MIN, BASE + k * DAY, "", null, k < 2));
                long now = BASE - 2 * DAY;
                String[] bodies = {"{\"offset\":0,\"occasions\":{\"ramadan\":{\"on\":false,\"switchAt\":\"maghrib\"},\"lastTen\":{\"on\":true}}}",
                    "{\"offset\":0,\"occasions\":{\"ramadan\":{\"on\":true},\"eidFitr\":{\"on\":false}}}", "{\"offset\":0}", "oops"};
                o.append("\"on\":").append(SuhoorRules.wanted(true, sl, now, 14, SuhoorRules.NO_GLOBAL, true).size())
                 .append(",\"off\":\"");
                for (SuhoorRules.Slot s2 : SuhoorRules.wanted(true, sl, now, 14, SuhoorRules.NO_GLOBAL, false)) o.append(s2.day);
                o.append("\",\"parsed\":[");
                for (int k = 0; k < bodies.length; k++) o.append(k > 0 ? "," : "").append(SuhoorRules.parseRamadanOn(bodies[k]));
                o.append(']');
                break;
            }
            default:
        }
        System.out.println(o.append("}"));
    }
}
