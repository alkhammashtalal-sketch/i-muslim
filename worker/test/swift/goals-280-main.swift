import Foundation

// worker/test/goals-280.test.ts: GoalActionsCore.swift as the iPhone runs it. Each command reads JSON files and prints
// JSON on one line.
//   mark <userInfo.json>                                    → {goal, day} or null
//   box <suite> <n>                                         → adds n marks to a defaults suite, then takes them
//   topup <items.json> <pending.json> <count> <inbox.json> <nowMs> → the ids to add
//   wanted <items.json> <inbox.json> <nowMs> <busy.json> [cap] → the alarm ids wanted (busy: the prayers' alarms, ms)
//   snoozeid <uuid>                                         → the snoozed alarm's id after it
//   sameday <items.json> <goal> <day>                       → the ids of that goal's reminders that day
//   words <json|->                                          → the words decoded as the phone keeps them (or the fallback)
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
    let busy = decode([Double].self, a[5])
    let cap = a.count > 6 ? Int(a[6])! : GoalActionsCore.alarmCap
    out(GoalActionsCore.wantedAlarms(items: items, inbox: inbox, now: Double(a[4])!, busy: busy, cap: cap).map(\.id))
case "snoozeid":
    out(GoalActionsCore.snoozeAlarmID(after: UUID(uuidString: a[2])!)?.uuidString ?? "")
case "sameday":
    let items = decode([GoalActionsCore.Item].self, a[2])
    out(GoalActionsCore.sameDay(items, as: GoalActionsCore.Mark(goal: a[3], day: a[4])).map(\.id))
case "words":
    let suite = "muslim.test.goals280.words.\(ProcessInfo.processInfo.processIdentifier)"
    let d = UserDefaults(suiteName: suite)!
    if a[2] != "-" { d.set(a[2].data(using: .utf8)!, forKey: GoalActionsCore.wordsKey) }
    let w = GoalActionsCore.words(d)
    d.removePersistentDomain(forName: suite)
    out(["done": w.done, "snooze": w.snooze, "stop": w.stop, "alarmSnooze": w.alarmSnooze])
case "alarmid":
    let items = decode([GoalActionsCore.Item].self, a[2])
    out(items.map { GoalActionsCore.alarmID($0)?.uuidString ?? "" })
default:
    out(NSNull())
}
