import Foundation

// worker/test/watch-qa-133.test.ts (1.3.3, Talal's conditions of 4 Dec on the watch and the two buttons): the app's own
// Swift (Shared/WatchSlice.swift, Shared/PrayerPlan.swift, App/PrayerActionsCore.swift), compiled on the Mac.
//   main mark <day> <prayer>                     → the mark the card hands the plugin (cancelReminder), or null
//   main markInfo <userInfo.json>                → the mark a notification (entry or reminder) carries, or null
//   main snoozeOf <userInfo.json>                → the reminder's id for that notification
//   main press <suite> <userInfo.json>...        → «صليت» pressed under each notification: the box after
//   main timeline <slice.json> <now ms>          → {"entries": [...], "reload": ms}
//   main budget <slice.json> <now ms> <days>     → WidgetKit asking at each reload: reloads and entries per day
//   main sweep <slice.json> <from ms> <to ms> <step ms> → the states' kinds seen, and the first moment not ready
//   main slice <widgets.json> <now ms>           → the slice the iPhone sends (JSON)

let a = CommandLine.arguments
func out(_ v: Any?) {
    let d = try! JSONSerialization.data(withJSONObject: v ?? NSNull(), options: [.sortedKeys, .fragmentsAllowed])
    print(String(data: d, encoding: .utf8)!)
}
func data(_ p: String) -> Data? { FileManager.default.contents(atPath: p) }
func info(_ p: String) -> [String: Any] { (try? JSONSerialization.jsonObject(with: data(p)!)) as? [String: Any] ?? [:] }
func json(_ m: PrayerActionsCore.Mark?) -> Any? { m.map { ["day": $0.day, "prayer": $0.prayer] } }

switch a[1] {
case "mark":
    out(json(PrayerActionsCore.mark(day: a[2], prayer: a[3])))
case "markInfo":
    out(json(PrayerActionsCore.mark(userInfo: info(a[2]))))
case "snoozeOf":
    // as PrayerActions.swift: the mark's id, else the original's
    out(PrayerActionsCore.mark(userInfo: info(a[2])).map(PrayerActionsCore.snoozeID) ?? PrayerActionsCore.snoozeID(original: "x"))
case "press":
    let d = UserDefaults(suiteName: a[2])!
    for f in a.dropFirst(3) { if let m = PrayerActionsCore.mark(userInfo: info(f)) { PrayerActionsCore.add(m, to: d) } }
    out(PrayerActionsCore.take(from: d).map { ["day": $0.day, "prayer": $0.prayer] })
case "timeline":
    let t = WatchSlice.timeline(data(a[2]), now: Double(a[3])!)
    out(["entries": t.entries, "reload": t.reload])
case "budget":
    let slice = data(a[2])
    var now = Double(a[3])!
    let end = now + Double(a[4])! * WatchSlice.dayMs
    var reloads = 0, entries = 0, longest = 0.0, shortest = Double.infinity
    while now < end {
        let t = WatchSlice.timeline(slice, now: now)
        reloads += 1
        entries += t.entries.count
        longest = max(longest, t.reload - now)
        shortest = min(shortest, t.reload - now)
        now = t.reload
    }
    let days = Double(a[4])!
    out(["reloadsPerDay": Double(reloads) / days, "entriesPerDay": Double(entries) / days, "longestMs": longest, "shortestMs": shortest])
case "sweep":
    let slice = data(a[2])
    var now = Double(a[3])!
    let to = Double(a[4])!, step = Double(a[5])!
    var kinds = Set<String>(), firstNot: Double?
    while now <= to {
        switch WatchSlice.state(slice, now: now) {
        case .ready: kinds.insert("ready")
        case .noData: kinds.insert("noData"); if firstNot == nil { firstNot = now }
        case .noPlace: kinds.insert("noPlace"); if firstNot == nil { firstNot = now }
        }
        now += step
    }
    out(["kinds": kinds.sorted(), "firstNotReady": firstNot.map { $0 as Any } ?? NSNull()])
case "slice":
    let s = WatchSlice.make(from: data(a[2]), now: Double(a[3])!)
    print(s.map { String(data: $0, encoding: .utf8)! } ?? "null")
default:
    fatalError("unknown command \(a[1])")
}
