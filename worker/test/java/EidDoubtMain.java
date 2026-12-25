import com.alkhammashtalal.imuslim.suhoor.SuhoorRules;
import java.util.ArrayList;
import java.util.List;

/** The suhoor's alarms Android holds with the app closed (worker/test/eid-doubt-1224.test.ts), by the app's own SuhoorRules: the
 *  page's slots as it handed them over, and the server's answer the phone read since by itself (or «-», none). Standard input:
 *  the clock (ms); the server's body; the page's number; the page's Eids («-» for none); then a slot a line, by tabs: day, at,
 *  fajr, numbers, «r» for a Ramadan day, its line. The person's zones are the arguments. Prints the days set, each with its line. */
public final class EidDoubtMain {
    public static void main(String[] zones) throws Exception {
        String[] in = new String(System.in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).split("\n");
        String body = in[1];
        boolean read = !body.equals("-");
        int global = read ? SuhoorRules.parseGlobal(body) : Integer.parseInt(in[2]);
        String[] e = in[3].split(" ");
        SuhoorRules.Eids page = new SuhoorRules.Eids(e[0].equals("-") ? null : e[0], e[1].equals("-") ? null : e[1]);
        SuhoorRules.Eids eids = read ? SuhoorRules.parseEids(body, zones) : page;
        List<SuhoorRules.Slot> slots = new ArrayList<>();
        for (int i = 4; i < in.length; i++) {
            String[] f = in[i].split("\t");
            String[] g = f[3].split(";");
            int[] globals = new int[g.length];
            for (int k = 0; k < g.length; k++) globals[k] = Integer.parseInt(g[k]);
            slots.add(new SuhoorRules.Slot(f[0], Long.parseLong(f[1]), Long.parseLong(f[2]), f[5], globals, f[4].equals("r")));
        }
        StringBuilder out = new StringBuilder();
        for (SuhoorRules.Slot s : SuhoorRules.wanted(true, slots, Long.parseLong(in[0]), SuhoorRules.DAYS, global, !read || SuhoorRules.parseRamadanOn(body) != 0, eids == null ? page : eids)) out.append(s.day).append('\t').append(s.sub).append('\n');
        System.out.write(out.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
        System.out.flush();
    }
}
