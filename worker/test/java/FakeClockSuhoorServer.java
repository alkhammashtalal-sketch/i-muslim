import com.alkhammashtalal.imuslim.adhan.AdhanGuardRules;
import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
import java.io.BufferedReader;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

// Android's suhoor rules (web/android/…/suhoor/SuhoorRules.java, the app's own) for the 72-hour integrated run
// (worker/test/fakeclock-72h-140.test.ts): one long-lived process, one request a line in, one JSON line out. The
// AlarmManager side (SuhoorStore.arm, rearm, snooze; SuhoorReceiver) is modelled in the test around these answers.
//   W <on 0|1> <now> <max> <global|N> <slot>…   → the wanted days      (slot: day,at,fajr,g1;g2 or day,at,fajr,-)
//   R <on 0|1> <now> <exact 0|1> <slot>…        → refreshAt
//   S <now> <fajr>                              → snoozeAt (the exact alarms allowed)
//   U <start> <fajr>                            → ringUntil
//   C <day> <snooze 0|1>                        → code
//   N <t> <lastRing> <on 0|1> <global|N> <slot>… → nearSuhoor (a goal alarm at t within 2 min of a suhoor alarm)
//   F <at> <had> <now>                           → fresher (a server offset read at `at` replaces one read at `had`)
//   X <on 0|1> <now> <max> <global|N> <ramadanOn 0|1> <slot>… → wanted, the Ramadan days dropped while «ramadan» is off
//                                                  (slot: as W's, with ",r" after for a Ramadan day; occasions-148 review)
//   M <id> <at> <g1;g2> <needs|0> <pending 0|1> <global|N> <readAt> <now> → moonStep (a fasting notification by the offset)
//   Q <now> <at>…                                → moonRefreshAt
//   P <hijri.json body without spaces>           → parseRamadanOn (1 on, 0 off, -1 not well formed)
//   G <note 0|1> <kept 0|1> <exact 0|1> <at> <now> <shown 0|1> → the adhan guard's act and recheck time (AdhanGuardRules, F4):
//                                                  NONE, RING or RECHECK <t>
//   A <note 0|1> <exact 0|1> <at> <now>          → AdhanGuardRules.guarded (whether arm keeps and guards the item)
public class FakeClockSuhoorServer {
    static List<SuhoorRules.Slot> slots(String[] p, int from) {
        List<SuhoorRules.Slot> out = new ArrayList<>();
        for (int i = from; i < p.length; i++) {
            String[] f = p[i].split(",");
            if (f.length < 4) continue;
            int[] g = null;
            if (!f[3].equals("-")) {
                String[] gs = f[3].split(";");
                g = new int[gs.length];
                for (int k = 0; k < gs.length; k++) g[k] = Integer.parseInt(gs[k]);
            }
            out.add(new SuhoorRules.Slot(f[0], Long.parseLong(f[1]), Long.parseLong(f[2]), "", g, f.length > 4 && f[4].equals("r")));
        }
        return out;
    }

    public static void main(String[] a) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        PrintStream out = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
        String line;
        while ((line = in.readLine()) != null) {
            String[] p = line.trim().split(" ");
            switch (p[0]) {
                case "G": {
                    long at = Long.parseLong(p[4]), now = Long.parseLong(p[5]);
                    AdhanGuardRules.Act act = AdhanGuardRules.decide(p[1].equals("1"), p[2].equals("1"), p[3].equals("1"), p.length > 7 && p[7].equals("1"), p.length > 6 && p[6].equals("1"), at, now);
                    long next = AdhanGuardRules.recheckAt(at, now);
                    // RECHECK <its target> <the latest the system delivers it>
                    out.println(act == AdhanGuardRules.Act.RECHECK ? "RECHECK " + next + " " + AdhanGuardRules.latest(next, now) : act.name());
                    break;
                }
                case "T": {
                    // a guard set on arming: its target (the first hop) and the latest the system delivers it
                    long at = Long.parseLong(p[1]), now = Long.parseLong(p[2]);
                    long g = AdhanGuardRules.guardAt(at, now);
                    out.println(g + " " + AdhanGuardRules.latest(g, now));
                    break;
                }
                case "A": {
                    // guarded, and whether this side sets it exact: note, exact, at, now, lost
                    boolean note = p[1].equals("1"), exact = p[2].equals("1"), lost = p[5].equals("1");
                    out.println(AdhanGuardRules.guarded(note, exact, lost, Long.parseLong(p[3]), Long.parseLong(p[4])) + " " + AdhanGuardRules.setsExact(note, exact, lost));
                    break;
                }
                case "L":
                    out.println(AdhanGuardRules.lost(p[1].equals("1"), AdhanGuardRules.Cause.valueOf(p[2]), p[3].equals("1")));
                    break;
                case "P":
                    out.println(SuhoorRules.parseRamadanOn(p.length > 1 ? p[1] : ""));
                    break;
                case "W":
                case "X": {
                    int g = p[4].equals("N") ? SuhoorRules.NO_GLOBAL : Integer.parseInt(p[4]);
                    boolean x = p[0].equals("X");
                    List<SuhoorRules.Slot> w = SuhoorRules.wanted(p[1].equals("1"), slots(p, x ? 6 : 5), Long.parseLong(p[2]), Integer.parseInt(p[3]), g, !x || p[5].equals("1"));
                    StringBuilder o = new StringBuilder("[");
                    for (int i = 0; i < w.size(); i++) {
                        SuhoorRules.Slot s = w.get(i);
                        if (i > 0) o.append(',');
                        o.append("{\"day\":\"").append(s.day).append("\",\"at\":").append(s.at).append(",\"fajr\":").append(s.fajr)
                            .append(",\"code\":").append(SuhoorRules.code(s.day, false)).append('}');
                    }
                    out.println(o.append(']'));
                    break;
                }
                case "R":
                    out.println(SuhoorRules.refreshAt(p[1].equals("1"), slots(p, 4), Long.parseLong(p[2]), p[3].equals("1")));
                    break;
                case "S":
                    out.println(SuhoorRules.snoozeAt(Long.parseLong(p[1]), Long.parseLong(p[2]), true));
                    break;
                case "U":
                    out.println(SuhoorRules.ringUntil(Long.parseLong(p[1]), Long.parseLong(p[2])));
                    break;
                case "C":
                    out.println(SuhoorRules.code(p[1], p[2].equals("1")));
                    break;
                case "N": {
                    int g = p[4].equals("N") ? SuhoorRules.NO_GLOBAL : Integer.parseInt(p[4]);
                    out.println(SuhoorRules.nearSuhoor(Long.parseLong(p[1]), Long.parseLong(p[2]), p[3].equals("1"), slots(p, 5), g));
                    break;
                }
                case "M": {
                    String[] gs = p[3].split(";");
                    int[] mg = new int[gs.length];
                    for (int k = 0; k < gs.length; k++) mg[k] = Integer.parseInt(gs[k]);
                    out.println(SuhoorRules.moonStep(new SuhoorRules.Moon(Integer.parseInt(p[1]), Long.parseLong(p[2]), mg, Long.parseLong(p[4])), p[5].equals("1"),
                        p[6].equals("N") ? SuhoorRules.NO_GLOBAL : Integer.parseInt(p[6]), Long.parseLong(p[7]), Long.parseLong(p[8])));
                    break;
                }
                case "Q": {
                    List<SuhoorRules.Moon> ms = new ArrayList<>();
                    for (int i = 2; i < p.length; i++) ms.add(new SuhoorRules.Moon(i, Long.parseLong(p[i]), new int[0], 0));
                    out.println(SuhoorRules.moonRefreshAt(ms, Long.parseLong(p[1])));
                    break;
                }
                case "F":
                    out.println(SuhoorRules.fresher(Long.parseLong(p[1]), Long.parseLong(p[2]), Long.parseLong(p[3])));
                    break;
                default:
                    out.println("null");
            }
        }
    }
}
