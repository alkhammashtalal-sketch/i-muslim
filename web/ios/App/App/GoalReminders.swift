import Capacitor
import Foundation
import UserNotifications
#if canImport(AlarmKit)
import ActivityKit
import AlarmKit
import AppIntents
import SwiftUI
#endif

// The goals' reminders on the iPhone (add-on 0072-add280); the rules are GoalActionsCore.swift, the page's side
// web/src/native/goal-device.ts.
//   - Their notifications carry the category «muslim-goal» with «تم» and «ذكّرني بعد ١٠ دقائق». The category is declared
//     here with the prayers' (PrayerActions.register), so its buttons also show under the notification on the Apple
//     Watch when the system forwards it there, and run in the background on the iPhone with the app closed, through the
//     delegate PrayerActions sets before the launch ends (apple-docs.md of add278).
//   - The background refresh (MuslimBackground.refresh) adds the kept reminders of the days ahead into the room the 64
//     leave (GoalActionsCore.topUp): the prayers planned by the page are never removed or outnumbered.
//   - «منبّه» on iOS 26 and later, once the person has allowed alarms: an AlarmKit alarm with «تم» as its second button,
//     set after the Fajr alarm's and the adhan's (MuslimBackground.refresh renews those first), for the days of the
//     horizon only; AlarmKit's own limit (maximumLimitReached) stops the adding and the page then sends those days as
//     Time Sensitive notifications instead (goal-device.ts goalSide reads which ids AlarmKit holds).

enum GoalActions {
    private static let lock = NSLock()

    static func categories() -> [UNNotificationCategory] {
        let w = GoalActionsCore.words(.standard)
        // Neither option: `foreground` would open the app; `authenticationRequired` would ask to unlock the phone.
        let done = UNNotificationAction(identifier: GoalActionsCore.doneAction, title: w.done, options: [])
        let snooze = UNNotificationAction(identifier: GoalActionsCore.snoozeAction, title: w.snooze, options: [])
        return [
            UNNotificationCategory(identifier: GoalActionsCore.category, actions: [done, snooze], intentIdentifiers: [], options: []),
            UNNotificationCategory(identifier: GoalActionsCore.laterCategory, actions: [done], intentIdentifiers: [], options: []),
        ]
    }

    static func handles(_ action: String) -> Bool { action == GoalActionsCore.doneAction || action == GoalActionsCore.snoozeAction }

    /// «تم» or «ذكّرني» under a goal's notification, the app perhaps not running (PrayerActions' delegate hands it here).
    static func handle(_ response: UNNotificationResponse, center: UNUserNotificationCenter, completion: @escaping () -> Void) {
        let request = response.notification.request
        let mark = GoalActionsCore.mark(userInfo: request.content.userInfo)
        if response.actionIdentifier == GoalActionsCore.doneAction {
            if let m = mark {
                lock.lock()
                GoalActionsCore.add(m, to: .standard)
                lock.unlock()
                center.removePendingNotificationRequests(withIdentifiers: [GoalActionsCore.snoozeID(m)])
            }
            completion()
            return
        }
        let id = mark.map(GoalActionsCore.snoozeID) ?? GoalActionsCore.snoozeID(original: request.identifier)
        center.add(reminder(of: request.content, id: id)) { _ in completion() }
    }

    /// The reminder again in ten minutes: its words, data, sound and level, «تم» alone under it.
    static func reminder(of content: UNNotificationContent, id: String) -> UNNotificationRequest {
        let c = UNMutableNotificationContent()
        c.title = content.title
        c.body = content.body
        c.userInfo = content.userInfo
        c.threadIdentifier = content.threadIdentifier
        c.categoryIdentifier = GoalActionsCore.laterCategory
        c.sound = content.sound
        if #available(iOS 15.0, *) { c.interruptionLevel = content.interruptionLevel }
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: GoalActionsCore.snoozeSeconds, repeats: false)
        return UNNotificationRequest(identifier: id, content: c, trigger: trigger)
    }

    /// A kept reminder as the page's plugin would have made it (its id, words, `extra`, category, sound, level).
    static func request(_ item: GoalActionsCore.Item) -> UNNotificationRequest {
        let c = UNMutableNotificationContent()
        c.title = item.title
        c.body = item.body
        let at = Date(timeIntervalSince1970: item.at / 1000)
        c.userInfo = ["cap_extra": ["url": "/today/goals", "kind": "goal", "goal": item.goal, "day": item.day],
                      "cap_schedule": ["at": ISO8601DateFormatter().string(from: at)]]
        c.categoryIdentifier = GoalActionsCore.category
        switch item.sound {
        case "calm": c.sound = UNNotificationSound(named: UNNotificationSoundName(GoalActionsCore.calmSound))
        case "vibrate": c.sound = UNNotificationSound(named: UNNotificationSoundName(GoalActionsCore.silentSound))
        default: c.sound = .default
        }
        if #available(iOS 15.0, *), item.style == "alarm" { c.interruptionLevel = .timeSensitive }
        let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: at)
        return UNNotificationRequest(identifier: String(item.id), content: c, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false))
    }

    /// The background refresh: the kept reminders of the days ahead into the room left, never more.
    static func topUp(now: Date = Date()) async {
        let items = GoalActionsCore.items(.standard)
        guard !items.isEmpty else { return }
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
        let pending = await center.pendingNotificationRequests()
        let add = GoalActionsCore.topUp(items: items, pending: Set(pending.map(\.identifier)), pendingCount: pending.count,
                                        inbox: GoalActionsCore.inbox(.standard), now: now.timeIntervalSince1970 * 1000)
        for item in add { try? await center.add(request(item)) }
    }

    fileprivate static func takeInbox() -> [GoalActionsCore.Mark] {
        lock.lock()
        defer { lock.unlock() }
        return GoalActionsCore.take(from: .standard)
    }
}

/// The page's side (web/src/native/goal-device.ts, name «GoalReminders»).
@objc(GoalRemindersPlugin)
public class GoalRemindersPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GoalRemindersPlugin"
    public let jsName = "GoalReminders"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "store", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAlarms", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "alarmStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "alarmAsk", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "exactStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeInbox", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelSnooze", returnType: CAPPluginReturnPromise),
    ]

    @objc func configure(_ call: CAPPluginCall) {
        guard let done = call.getString("done"), let snooze = call.getString("snooze") else {
            call.reject("no_words")
            return
        }
        let w = GoalActionsCore.Words(done: done, snooze: snooze, stop: call.getString("stop") ?? GoalActionsCore.Words.fallback.stop)
        if GoalActionsCore.setWords(w, in: .standard) { PrayerActions.register(PrayerActionsCore.words(.standard)) }
        call.resolve()
    }

    static func items(_ call: CAPPluginCall) -> [GoalActionsCore.Item] {
        guard let raw = call.getArray("items") as? [[String: Any]] else { return [] }
        return raw.compactMap { o in
            guard let id = (o["id"] as? NSNumber)?.intValue, let at = (o["at"] as? NSNumber)?.doubleValue,
                  let goal = o["goal"] as? String, let day = o["day"] as? String, GoalActionsCore.mark(goal: goal, day: day) != nil else { return nil }
            return GoalActionsCore.Item(id: id, at: at, title: (o["title"] as? String) ?? "", body: (o["body"] as? String) ?? "", goal: goal, day: day,
                                        style: (o["style"] as? String) ?? "notification", sound: (o["sound"] as? String) ?? "calm")
        }
    }

    /// The goals' notifications of the days ahead, kept for the background refresh (the page schedules the near ones).
    @objc func store(_ call: CAPPluginCall) {
        let items = Self.items(call)
        GoalActionsCore.setItems(items, in: .standard)
        MuslimBackground.schedule()
        call.resolve(["scheduled": items.count])
    }

    @objc func setAlarms(_ call: CAPPluginCall) {
        let items = Self.items(call)
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            GoalActionsCore.setItems(items, in: .standard, key: GoalActionsCore.alarmItemsKey)
            Task {
                let r = await GoalAlarmScheduler.renew()
                MuslimBackground.schedule()
                call.resolve(["ids": r.ids, "limit": r.limit])
            }
            return
        }
        #endif
        call.resolve(["ids": [Int]()])
    }

    @objc func alarmStatus(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            call.resolve(["supported": true, "auth": FajrAlarmScheduler.authString(AlarmManager.shared.authorizationState)])
            return
        }
        #endif
        call.resolve(["supported": false, "auth": "denied"])
    }

    /// From the person's tap on «منبّه» only: the system's question with NSAlarmKitUsageDescription, once.
    @objc func alarmAsk(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                let s = await FajrAlarmScheduler.requestAuthorization()
                call.resolve(["auth": FajrAlarmScheduler.authString(s)])
            }
            return
        }
        #endif
        call.resolve(["auth": "denied"])
    }

    /// Android's question; on the iPhone every alert is at its time.
    @objc func exactStatus(_ call: CAPPluginCall) { call.resolve(["exact": true]) }

    @objc func takeInbox(_ call: CAPPluginCall) {
        let marks = GoalActions.takeInbox().map { ["goal": $0.goal, "day": $0.day] }
        call.resolve(["marks": marks])
    }

    /// The goal ticked in the page: its «ذكّرني» of that day, if one waits, is no longer needed.
    @objc func cancelSnooze(_ call: CAPPluginCall) {
        guard let m = GoalActionsCore.mark(goal: call.getString("goal") ?? "", day: call.getString("day") ?? "") else {
            call.resolve()
            return
        }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [GoalActionsCore.snoozeID(m)])
        call.resolve()
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct GoalAlarmMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
enum GoalAlarmScheduler {
    struct Result { var ids: [Int]; var limit: Bool }
    static let signaturesKey = "muslim.goals.alarmSignatures.v1"
    @MainActor private static var tail: Task<Result, Never>?

    /// One renewal at a time (the page, the background refresh and «تم» may come together).
    @MainActor @discardableResult
    static func renew(now: Date = Date()) async -> Result {
        let before = tail
        let mine = Task { () -> Result in
            _ = await before?.value
            return await renewNow(now: now)
        }
        tail = mine
        return await mine.value
    }

    static func configuration(_ item: GoalActionsCore.Item, words w: GoalActionsCore.Words) -> AlarmManager.AlarmConfiguration<GoalAlarmMetadata> {
        let title = LocalizedStringResource(stringLiteral: item.title)
        let done = AlarmButton(text: LocalizedStringResource(stringLiteral: w.done), textColor: .white, systemImageName: "checkmark.circle")
        let alert: AlarmPresentation.Alert
        if #available(iOS 26.1, *) {
            alert = AlarmPresentation.Alert(title: title, secondaryButton: done, secondaryButtonBehavior: .custom)
        } else {
            alert = AlarmPresentation.Alert(title: title, stopButton: AlarmButton(text: LocalizedStringResource(stringLiteral: w.stop), textColor: .white, systemImageName: "stop.circle"),
                                            secondaryButton: done, secondaryButtonBehavior: .custom)
        }
        let attrs = AlarmAttributes<GoalAlarmMetadata>(presentation: AlarmPresentation(alert: alert), metadata: GoalAlarmMetadata(),
                                                       tintColor: Color(red: 0.118, green: 0.227, blue: 0.420))
        let sound: AlertConfiguration.AlertSound
        switch item.sound {
        case "calm": sound = .named(GoalActionsCore.calmSound)
        case "vibrate": sound = .named(GoalActionsCore.silentSound)
        default: sound = .default
        }
        let id = GoalActionsCore.alarmID(item)?.uuidString ?? ""
        return .alarm(schedule: .fixed(Date(timeIntervalSince1970: item.at / 1000)), attributes: attrs,
                      stopIntent: GoalAlarmStoppedIntent(), secondaryIntent: GoalAlarmDoneIntent(goal: item.goal, day: item.day, alarm: id), sound: sound)
    }

    private static func renewNow(now: Date) async -> Result {
        let items = GoalActionsCore.items(.standard, key: GoalActionsCore.alarmItemsKey)
        let d = UserDefaults.standard
        var signatures = (d.dictionary(forKey: signaturesKey) as? [String: String]) ?? [:]
        // Never used: AlarmKit is not touched at all (no list, no prompt).
        if items.isEmpty && signatures.isEmpty { return Result(ids: [], limit: false) }
        let allowed = AlarmManager.shared.authorizationState == .authorized
        let words = GoalActionsCore.words(d)
        let wanted = allowed ? GoalActionsCore.wantedAlarms(items: items, inbox: GoalActionsCore.inbox(d), now: now.timeIntervalSince1970 * 1000) : []
        var want: [UUID: GoalActionsCore.Item] = [:]
        for item in wanted { if let id = GoalActionsCore.alarmID(item) { want[id] = item } }
        let existing = ((try? AlarmManager.shared.alarms) ?? []).filter { GoalActionsCore.isGoalAlarm($0.id) }
        var have = Set<UUID>()
        for a in existing {
            let key = a.id.uuidString
            // The one ringing now stays until it is stopped or «تم» is pressed.
            if a.state == .alerting { have.insert(a.id); continue }
            if let item = want[a.id], signatures[key] == GoalActionsCore.signature(item, words: words) { have.insert(a.id); continue }
            try? AlarmManager.shared.cancel(id: a.id)
            signatures[key] = nil
        }
        var limit = false
        for (id, item) in want.sorted(by: { $0.value.at < $1.value.at }) where !have.contains(id) {
            do {
                _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration(item, words: words))
                have.insert(id)
                signatures[id.uuidString] = GoalActionsCore.signature(item, words: words)
            } catch AlarmManager.AlarmError.maximumLimitReached {
                limit = true
                break
            } catch {
                break
            }
        }
        for key in signatures.keys where !have.contains(where: { $0.uuidString == key }) { signatures[key] = nil }
        if signatures.isEmpty { d.removeObject(forKey: signaturesKey) } else { d.set(signatures, forKey: signaturesKey) }
        // The page's ids of the alarms AlarmKit holds: the page sends the others as notifications.
        let ids = wanted.filter { GoalActionsCore.alarmID($0).map(have.contains) ?? false }.map(\.id)
        return Result(ids: ids, limit: limit)
    }
}

/// «تم» on the alarm: the goal marked done for that day (the box the page takes in), the alarm stopped, the days
/// ahead set again; in the app's process, the app not opened.
@available(iOS 26.0, *)
struct GoalAlarmDoneIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Goal done"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    @Parameter(title: "Goal") var goal: String
    @Parameter(title: "Day") var day: String
    @Parameter(title: "Alarm") var alarm: String

    init() {}
    init(goal: String, day: String, alarm: String) {
        self.goal = goal
        self.day = day
        self.alarm = alarm
    }

    func perform() async throws -> some IntentResult {
        if let m = GoalActionsCore.mark(goal: goal, day: day) { GoalActionsCore.add(m, to: .standard) }
        if let id = UUID(uuidString: alarm) { try? AlarmManager.shared.stop(id: id) }
        await GoalAlarmScheduler.renew()
        return .result()
    }
}

/// The alarm stopped: the days ahead set again.
@available(iOS 26.0, *)
struct GoalAlarmStoppedIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Goal alarm stopped"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    init() {}

    func perform() async throws -> some IntentResult {
        await GoalAlarmScheduler.renew()
        return .result()
    }
}
#endif
