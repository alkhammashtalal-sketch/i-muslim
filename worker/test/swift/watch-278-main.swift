import Foundation

// worker/test/watch-278.test.ts: the app's own Swift (Shared/WatchSlice.swift, Shared/PrayerPlan.swift,
// App/PrayerActionsCore.swift), compiled on the Mac and asked here, so the tests check the code the iPhone and the
// watch run, not a copy of it.
//   main slice <widgets.json> <now ms>             → the slice the iPhone sends the watch (JSON)
//   main state <slice.json> <now ms>               → {"kind","key","name","at","text","previous","hijri"} as the watch shows
//   main changes <slice.json> <now ms>             → the timeline's moments
//   main mark <userInfo.json>                      → the mark a notification carries, or null
//   main inbox <suite> add <day> <prayer> | take | count
//   main words <suite> get | set <prayed> <snooze>  → the words, and whether they changed
//   main snooze <day> <prayer>                     → the reminder's id
//   main reminder                                  → the reminder's category, sound and seconds, the entry's buttons

let a = CommandLine.arguments
func out(_ v: Any?) {
    let d = try! JSONSerialization.data(withJSONObject: v ?? NSNull(), options: [.sortedKeys, .fragmentsAllowed])
    print(String(data: d, encoding: .utf8)!)
}
func data(_ p: String) -> Data? { FileManager.default.contents(atPath: p) }

switch a[1] {
case "slice":
    let s = WatchSlice.make(from: data(a[2]), now: Double(a[3])!)
    print(s.map { String(data: $0, encoding: .utf8)! } ?? "null")
case "state":
    switch WatchSlice.state(data(a[2]), now: Double(a[3])!) {
    case .noData: out(["kind": "noData"])
    case .noPlace(let t): out(["kind": "noPlace", "text": t])
    case .ready(let r):
        out(["kind": "ready", "key": r.next.key, "name": r.next.name, "at": r.next.at, "text": r.next.text, "previous": r.previous,
             "day": r.day.date, "hijri": r.day.hijri?.text ?? NSNull(), "times": r.day.times.map(\.key)])
    }
case "changes":
    out(WatchSlice.changes(data(a[2]), now: Double(a[3])!))
case "mark":
    let info = (try? JSONSerialization.jsonObject(with: data(a[2])!)) as? [String: Any] ?? [:]
    out(PrayerActionsCore.mark(userInfo: info).map { ["day": $0.day, "prayer": $0.prayer] })
case "inbox":
    let d = UserDefaults(suiteName: a[2])!
    switch a[3] {
    case "add": PrayerActionsCore.add(.init(day: a[4], prayer: a[5]), to: d); out(PrayerActionsCore.inbox(d).count)
    case "take": out(PrayerActionsCore.take(from: d).map { ["day": $0.day, "prayer": $0.prayer] })
    default: out(PrayerActionsCore.inbox(d).count)
    }
case "words":
    let d = UserDefaults(suiteName: a[2])!
    if a[3] == "set" {
        let changed = PrayerActionsCore.setWords(.init(prayed: a[4], snooze: a[5]), in: d)
        out(["changed": changed])
    } else {
        let w = PrayerActionsCore.words(d)
        out(["prayed": w.prayed, "snooze": w.snooze])
    }
case "snooze":
    out(PrayerActionsCore.snoozeID(.init(day: a[2], prayer: a[3])))
case "reminder":
    out(["category": PrayerActionsCore.category, "later": PrayerActionsCore.laterCategory, "sound": PrayerActionsCore.calmSound,
         "seconds": PrayerActionsCore.snoozeSeconds, "entry": PrayerActionsCore.actions(for: PrayerActionsCore.category),
         "again": PrayerActionsCore.actions(for: PrayerActionsCore.laterCategory)])
default:
    fatalError("unknown command \(a[1])")
}
