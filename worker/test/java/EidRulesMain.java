import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
import java.util.ArrayList;
import java.util.List;

/** The Eids on Android's suhoor (worker/test/eid-suhoor-1224.test.ts): the server's answer on standard input, the person's
 *  zones as arguments; prints the Eids read, «ramadan»'s switch, then the days whose alarm stays of 6 March to 21 May 2027. */
public final class EidRulesMain {
    public static void main(String[] zones) throws Exception {
        String body = new String(System.in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        SuhoorRules.Eids e = SuhoorRules.parseEids(body, zones);
        List<SuhoorRules.Slot> slots = new ArrayList<>();
        java.time.LocalDate d = java.time.LocalDate.of(2027, 3, 6);
        for (int i = 0; i < 77; i++, d = d.plusDays(1)) {
            long fajr = d.atTime(2, 0).toEpochSecond(java.time.ZoneOffset.UTC) * 1000;
            slots.add(new SuhoorRules.Slot(d.toString(), fajr - 45 * 60_000L, fajr, "", null, d.isBefore(java.time.LocalDate.of(2027, 3, 11))));
        }
        StringBuilder off = new StringBuilder();
        List<SuhoorRules.Slot> kept = SuhoorRules.wanted(true, slots, 0, 1000, SuhoorRules.NO_GLOBAL, true, e == null ? SuhoorRules.Eids.NONE : e);
        java.util.Set<String> days = new java.util.HashSet<>();
        for (SuhoorRules.Slot s : kept) days.add(s.day);
        for (SuhoorRules.Slot s : slots) if (!days.contains(s.day)) off.append(off.length() > 0 ? "," : "").append(s.day);
        System.out.println((e == null ? "null" : e.fitr + " " + e.adha) + "|" + SuhoorRules.parseRamadanOn(body) + "|" + off);
    }
}
