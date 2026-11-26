import Foundation

// add-on 0072-add255 §4: the widget's Swift sun path (web/ios/App/MuslimWidgets/SunPath.swift) against the TS of the home's
// hero (web/src/v2/home/mihrab/sunpath.ts), through the fixture the TS writes (worker/test/fixtures/sunpath-add255.json,
// worker/test/widget-sunpath-0072-add255.test.ts). On the Mac, no simulator: bash web/scripts/sunpath-swift-check.sh
// Exits 1 at the first difference beyond 1e-9 (the qibla: 0.01°, adhan's Kaaba is 21.4225241 N 39.8261818 E).

let args = CommandLine.arguments
guard args.count > 1, let raw = try? Data(contentsOf: URL(fileURLWithPath: args[1])),
      let root = try? JSONSerialization.jsonObject(with: raw) as? [String: Any] else {
    print("sunpath-swift-check <fixture.json>")
    exit(2)
}

var checks = 0
var fails = 0
func same(_ a: Double, _ b: Double, _ what: String, tol: Double = 1e-9) {
    checks += 1
    if abs(a - b) > tol { fails += 1; if fails < 20 { print("DIFF \(what): swift \(a) ts \(b)") } }
}
func same(_ a: String, _ b: String, _ what: String) {
    checks += 1
    if a != b { fails += 1; if fails < 20 { print("DIFF \(what): swift \(a) ts \(b)") } }
}

let anchors = root["anchors"] as! [String: Double]
same(SunPath.uFajr, anchors["fajr"]!, "anchor fajr")
same(SunPath.uSunrise, anchors["sunrise"]!, "anchor sunrise")
same(SunPath.uDhuhr, anchors["dhuhr"]!, "anchor dhuhr")
same(SunPath.uMaghrib, anchors["maghrib"]!, "anchor maghrib")
same(SunPath.uIsha, anchors["isha"]!, "anchor isha")
same(SunPath.uStart, root["uStart"] as! Double, "uStart")

var boxes: [String: SunPath.Box] = [:]
for (k, v) in root["boxes"] as! [String: [String: Double]] {
    boxes[k] = SunPath.Box(x0: v["x0"]!, x1: v["x1"]!, hy: v["hy"]!, ah: v["ah"]!)
}

for day in root["days"] as! [[String: Any]] {
    let name = day["name"] as! String
    let tt = day["times"] as! [String: Double]
    let t = SunPath.Times(fajr: tt["fajr"]!, sunrise: tt["sunrise"]!, dhuhr: tt["dhuhr"]!, asr: tt["asr"]!, maghrib: tt["maghrib"]!, isha: tt["isha"]!)
    for s in day["samples"] as! [[String: Any]] {
        let ms = s["ms"] as! Double
        let u = SunPath.u(t, ms)
        same(u, s["u"] as! Double, "\(name) u @\(ms)")
        same(SunPath.alt(u), s["alt"] as! Double, "\(name) alt @\(ms)")
        same(SunPath.next(t, ms), s["next"] as! String, "\(name) next @\(ms)")
        same(SunPath.sky(t, ms), s["sky"] as! String, "\(name) sky @\(ms)")
        same(SunPath.widgetSky(t, ms), s["widgetSky"] as! String, "\(name) widgetSky @\(ms)")
        let mark = SunPath.sun(t, ms, boxes["medium"]!)
        if let sun = s["sun"] as? [String: Any] {
            switch mark {
            case let .sun(x, y), let .dim(x, y):
                same(mark == .sun(x, y) ? "sun" : "dim", sun["kind"] as! String, "\(name) sun kind @\(ms)")
                same(x, sun["x"] as! Double, "\(name) sun x @\(ms)")
                same(y, sun["y"] as! Double, "\(name) sun y @\(ms)")
            case .none:
                same("none", sun["kind"] as! String, "\(name) sun @\(ms)")
            }
        } else {
            same(mark == .none ? "none" : "some", "none", "\(name) sun @\(ms)")
        }
    }
    for (b, pts) in day["points"] as! [String: [[String: Any]]] {
        let swiftOrder = SunPath.kinds
        same(swiftOrder.joined(separator: ","), pts.map { $0["k"] as! String }.joined(separator: ","), "\(name) \(b) order")
        for p in pts {
            let k = p["k"] as! String
            let u = SunPath.prayerU(t, k)
            let (x, y) = SunPath.xy(u, boxes[b]!)
            same(u, p["u"] as! Double, "\(name) \(b) \(k) u")
            same(x, p["x"] as! Double, "\(name) \(b) \(k) x")
            same(y, p["y"] as! Double, "\(name) \(b) \(k) y")
        }
    }
    for tl in day["timeline"] as! [[String: Any]] {
        let prayers = SunPath.kinds.map { t.at($0) }
        let out = SunPath.entries(now: tl["now"] as! Double, until: tl["until"] as! Double, prayers: prayers)
        let want = tl["out"] as! [Double]
        same(Double(out.count), Double(want.count), "\(name) timeline count")
        for (a, b) in zip(out, want) { same(a, b, "\(name) timeline") }
    }
}

for q in root["qibla"] as! [[String: Any]] {
    same(SunPath.qibla(lat: q["lat"] as! Double, lng: q["lng"] as! Double), q["bearing"] as! Double, "qibla \(q["name"]!)", tol: 0.01)
}

print("sunpath-swift-check: \(checks) checks, \(fails) differences")
exit(fails == 0 ? 0 : 1)
