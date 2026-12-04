import Foundation

// The watch's premium rules on the Mac (worker/test/watch-282.test.ts): Shared/PrayerPlan.swift, Shared/WatchSlice.swift,
// MuslimWatchWidgets/WatchSun.swift and WatchWords.swift, compiled as they are, driven by the test with the app's own
// widgets.json (buildWidgetData). Each command prints one JSON value.

let a = CommandLine.arguments
func out(_ v: Any?) {
    let d = try! JSONSerialization.data(withJSONObject: v ?? NSNull(), options: [.sortedKeys, .fragmentsAllowed])
    print(String(data: d, encoding: .utf8)!)
}
func model(_ path: String) -> WatchSlice.Model { WatchSlice.read(FileManager.default.contents(atPath: path))! }

switch a[1] {
case "slice":
    print(String(data: WatchSlice.make(from: FileManager.default.contents(atPath: a[2]), now: Double(a[3])!)!, encoding: .utf8)!)
case "stage":
    out(WatchSun.stage(at: Double(a[2])!, now: Double(a[3])!, prayer: a[4] == "1").rawValue)
case "focus":
    let w = WatchNow.make(model(a[2]), now: Double(a[3])!)!
    let f = w.focus!
    out(["key": f.time.key, "stage": f.stage.rawValue, "at": f.time.at, "previous": f.previous, "done": f.done(w.now), "sky": w.sky,
         "sunT": w.sunT as Any, "moonT": w.moonT as Any, "passed": w.passed.sorted()])
case "sunT":
    let v = a[2...].map { Double($0)! }
    out(WatchSun.sunT(sunrise: v[0], dhuhr: v[1], asr: v[2], maghrib: v[3], now: v[4]))
case "moon":
    let age = WatchSun.moonAge(Double(a[2])!)
    let p = WatchSun.moonPhase(age)
    out(["age": age, "lit": p.lit, "waning": p.waning])
case "timeline":
    let t = WatchNow.timeline(model(a[2]), now: Double(a[3])!)
    out(["entries": t.entries, "reload": t.reload])
case "relevant":
    let m = model(a[2])
    let times = m.days.flatMap { d in d.times.map { WatchSun.Time(key: $0.key, name: $0.name, at: $0.at, text: $0.text, prayer: $0.prayer) } }
    out(a[3...].map { WatchSun.relevant(times, now: Double($0)!) })
case "quiet":
    out(WatchSun.quietCountdown(Double(a[2])!, minutes: WatchWords.of(a[3]).minutes, digits: a.count > 4 ? a[4] : nil))
case "spoken":
    out(WatchNow.make(model(a[2]), now: Double(a[3])!)!.spoken())
case "words":
    var all: [String: [String: String]] = [:]
    for (k, w) in WatchWords.table {
        all[k] = Dictionary(uniqueKeysWithValues: Mirror(reflecting: w).children.compactMap { c in c.label.map { ($0, c.value as! String) } })
    }
    out(all)
case "cut":
    let r = WatchSlice.cutAtSentence(Array(a[3...]), max: Int(a[2])!)
    out(["paragraphs": r.paragraphs, "more": r.more])
default:
    out(nil)
}
