import Foundation

// worker/test/goals-280.test.ts: GoalActionsCore.swift as the iPhone runs it. Each command reads JSON files and prints
// JSON on one line.
//   mark <userInfo.json>                                    → {goal, day} or null
//   box <suite> <n>                                         → adds n marks to a defaults suite, then takes them
//   topup <items.json> <pending.json> <count> <inbox.json> <nowMs> → the ids to add
//   wanted <items.json> <inbox.json> <nowMs>                → the alarm ids wanted
//   alarmid <items.json>                                    → each item's alarm UUID or null

func readJSON(_ path: String) -> Any { try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: path)), options: [.fragmentsAllowed]) }
func decode<T: Decodable>(_ t: T.Type, _ path: String) -> T { try! JSONDecoder().decode(t, from: Data(contentsOf: URL(fileURLWithPath: path))) }
func out(_ v: Any) {
    let d = try! JSONSerialization.data(withJSONObject: v, options: [.fragmentsAllowed, .sortedKeys])
    print(String(data: d, encoding: .utf8)!)
}

let a = CommandLine.arguments
switch a[1] {
case "mark":
    let info = readJSON(a[2]) as! [String: Any]
    if let m = GoalActionsCore.mark(userInfo: info) { out(["goal": m.goal, "day": m.day]) } else { out(NSNull()) }
case "box":
    let d = UserDefaults(suiteName: a[2])!
    let n = Int(a[3])!
    for i in 0..<n { GoalActionsCore.add(GoalActionsCore.Mark(goal: "g\(i % 200)", day: "2026-12-05"), to: d) }
    GoalActionsCore.add(GoalActionsCore.Mark(goal: "g0", day: "2026-12-05"), to: d)
    let taken = GoalActionsCore.take(from: d)
    out(["count": taken.count, "after": GoalActionsCore.inbox(d).count, "first": taken.first?.goal ?? ""])
case "topup":
    let items = decode([GoalActionsCore.Item].self, a[2])
    let pending = Set(decode([String].self, a[3]))
    let inbox = decode([GoalActionsCore.Mark].self, a[5])
    out(GoalActionsCore.topUp(items: items, pending: pending, pendingCount: Int(a[4])!, inbox: inbox, now: Double(a[6])!).map(\.id))
case "wanted":
    let items = decode([GoalActionsCore.Item].self, a[2])
    let inbox = decode([GoalActionsCore.Mark].self, a[3])
    out(GoalActionsCore.wantedAlarms(items: items, inbox: inbox, now: Double(a[4])!).map(\.id))
case "alarmid":
    let items = decode([GoalActionsCore.Item].self, a[2])
    out(items.map { GoalActionsCore.alarmID($0)?.uuidString ?? "" })
default:
    out(NSNull())
}
