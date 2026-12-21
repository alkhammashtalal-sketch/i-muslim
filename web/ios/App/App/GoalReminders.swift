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
//   - «منبّه» on iOS 26 and later, once the person has allowed alarms: an AlarmKit alarm (through the silent switch and
//     Focus) with «غفوة» as its second button (ten minutes, GoalAlarmSnoozeIntent), for the days of the horizon only.
//     It is set by the prayers' own renewal, after them: AdhanAlarmScheduler.renew sets the adhan's alarms and then
//     calls GoalAlarmScheduler.renewNow (one scheduler, add-on 0072-add280 «لا مسار ثانٍ»); a prayer's alarm that meets
//     AlarmKit's limit (maximumLimitReached; Apple gives no number: «There is no set number as a limit … the device may
//     impose a limit», AlarmKit FAQ, developer.apple.com/forums/thread/797158) takes the goals' alarms away and is set
//     again. The notification of a reminder AlarmKit rings stays beside it, quiet (no sound, passive), for «تم» and
//     «ذكّرني» (notify.ts toGoalNotification `held`); those AlarmKit does not hold ring as Time Sensitive notifications
//     (goal-device.ts reads which ids AlarmKit holds).
//   - «تم» on any of a day's reminders marks the goal's day done: that day's other pending reminders of the goal, its
//     «ذكّرني» and its alarms go at once (no later alert of a thing done).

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
            guard let m = mark else { completion(); return }
            lock.lock()
            GoalActionsCore.add(m, to: .standard)
            lock.unlock()
            done(m, center: center, completion: completion)
            return
        }
        let id = mark.map(GoalActionsCore.snoozeID) ?? GoalActionsCore.snoozeID(original: request.identifier)
        let r = reminder(of: request.content, id: id)
        // On the one line of every change of the alerts (AlertSerial, AlertPlan.swift).
        Task { @MainActor in
            _ = await AlertSerial.run { (try? await center.add(r)) != nil }
            completion()
        }
    }

    /// The goal's day is done: its other reminders of that day, its «ذكّرني» and its alarms go (the renewal reads the box).
    static func done(_ m: GoalActionsCore.Mark, center: UNUserNotificationCenter, completion: @escaping () -> Void) {
        let snooze = GoalActionsCore.snoozeID(m)
        center.getPendingNotificationRequests { pending in
            let same = pending.filter { GoalActionsCore.mark(userInfo: $0.content.userInfo) == m }.map(\.identifier)
            center.removePendingNotificationRequests(withIdentifiers: same + [snooze])
            #if canImport(AlarmKit)
            if #available(iOS 26.0, *) {
                Task { @MainActor in
                    GoalAlarmScheduler.cancelSnoozes(of: m)
                    await GoalAlarmScheduler.renew()
                    completion()
                }
                return
            }
            #endif
            completion()
        }
    }

    /// The reminder again in ten minutes: its words, data, sound and level, «تم» alone under it.
    static func reminder(of content: UNNotificationContent, id: String, now: Date = Date()) -> UNNotificationRequest {
        let c = UNMutableNotificationContent()
        c.title = content.title
        c.body = content.body
        let at = (now.timeIntervalSince1970 + GoalActionsCore.snoozeSeconds) * 1000
        c.userInfo = AlertPlanner.snoozeInfo(content.userInfo, at: at)
        c.threadIdentifier = content.threadIdentifier
        c.categoryIdentifier = GoalActionsCore.laterCategory
        c.sound = content.sound
        if #available(iOS 15.0, *) { c.interruptionLevel = content.interruptionLevel }
        let trigger = UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false)
        return UNNotificationRequest(identifier: id, content: c, trigger: trigger)
    }

    /// A kept reminder as the page's plugin would have made it (its id, words, `extra`, category, sound, level);
    /// `held`: AlarmKit rings it, so the notification beside it is quiet (notify.ts toGoalNotification).
    static func request(_ item: GoalActionsCore.Item, held: Bool = false) -> UNNotificationRequest {
        let c = UNMutableNotificationContent()
        c.title = item.title
        c.body = item.body
        let at = Date(timeIntervalSince1970: item.at / 1000)
        // `extra.at`, the one time ever read back, and the plan's version (AlertPlan.swift): an absolute date.
        var extra: [String: Any] = ["url": "/today/goals", "kind": "goal", "goal": item.goal, "day": item.day, "at": item.at]
        if held { extra["alarm"] = true }
        c.userInfo = ["cap_extra": extra, "cap_schedule": ["at": at], "muslim_plan": AlertPlanCore.version, "muslim_fp": "topup"]
        c.categoryIdentifier = GoalActionsCore.category
        let quiet = held || item.sound == "silent"
        switch quiet ? "silent" : item.sound {
        case "calm": c.sound = UNNotificationSound(named: UNNotificationSoundName(GoalActionsCore.calmSound))
        case "vibrate": c.sound = UNNotificationSound(named: UNNotificationSoundName(GoalActionsCore.silentSound))
        case "silent": c.sound = nil
        default: c.sound = .default
        }
        if #available(iOS 15.0, *) {
            if quiet { c.interruptionLevel = .passive } else if item.style == "alarm" { c.interruptionLevel = .timeSensitive }
        }
        return UNNotificationRequest(identifier: String(item.id), content: c, trigger: UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(item.at), repeats: false))
    }

    /// The background refresh: the kept reminders of the days ahead into the room left, never more.
    static func topUp(now: Date = Date()) async {
        let kept = GoalActionsCore.items(.standard)
        guard !kept.isEmpty else { return }
        let center = UNUserNotificationCenter.current()
        // the server's «ramadan» switch off (ramadan-rest-1221): «ختمة رمضان»'s pending reminders go, none is added
        let ramadanOn = SuhoorPlanCore.currentRamadanOn(nil)
        let gone = GoalActionsCore.offOccasionIds(kept, ramadanOn: ramadanOn)
        if !gone.isEmpty { center.removePendingNotificationRequests(withIdentifiers: gone) }
        let items = GoalActionsCore.withoutOffOccasions(kept, ramadanOn: ramadanOn)
        guard !items.isEmpty else { return }
        let settings = await center.notificationSettings()
        guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else { return }
        let pending = await center.pendingNotificationRequests()
        let add = GoalActionsCore.topUp(items: items, pending: Set(pending.map(\.identifier)), pendingCount: pending.count,
                                        inbox: GoalActionsCore.inbox(.standard), now: now.timeIntervalSince1970 * 1000)
        var held = Set<UUID>()
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { held = Set(GoalAlarmScheduler.ours().map(\.id)) }
        #endif
        for item in add { try? await center.add(request(item, held: item.style == "alarm" && GoalActionsCore.alarmID(item).map(held.contains) == true)) }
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
        let w = GoalActionsCore.Words(done: done, snooze: snooze, stop: call.getString("stop") ?? GoalActionsCore.Words.fallback.stop,
                                      snoozeAlarm: call.getString("snoozeAlarm") ?? GoalActionsCore.Words.fallback.snoozeAlarm)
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
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) { Task { @MainActor in GoalAlarmScheduler.cancelSnoozes(of: m) } }
        #endif
        call.resolve()
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct GoalAlarmMetadata: AlarmMetadata {}

/// The goals' alarms. Not a scheduler of its own: `renew` asks the prayers' renewal (AdhanAlarmScheduler.renew), which
/// sets the adhan's alarms and then these through `renewNow`, one renewal at a time.
@available(iOS 26.0, *)
enum GoalAlarmScheduler {
    struct Result { var ids: [Int]; var limit: Bool }
    static let signaturesKey = "muslim.goals.alarmSignatures.v1"
    /// A snoozed alarm's goal and day («غفوة»), so «تم» takes it away.
    static let snoozesKey = "muslim.goals.alarmSnoozes.v1"

    static func ours() -> [Alarm] { ((try? AlarmManager.shared.alarms) ?? []).filter { GoalActionsCore.isGoalAlarm($0.id) } }

    /// Through the prayers' renewal, after them.
    @MainActor @discardableResult
    static func renew(now: Date = Date()) async -> Result {
        await AdhanAlarmScheduler.renew(now: now).goals ?? Result(ids: [], limit: false)
    }

    /// A prayer's alarm met AlarmKit's limit: every goal alarm goes (they come back as notifications); true when any was set.
    @discardableResult
    static func cancelAll() -> Bool {
        let mine = ours()
        for a in mine { try? AlarmManager.shared.cancel(id: a.id) }
        UserDefaults.standard.removeObject(forKey: signaturesKey)
        if !mine.isEmpty { NSLog("[goals] alarms cancelled for the prayers' room: %ld", mine.count) }
        return !mine.isEmpty
    }

    /// The prayers' alarms' times (the Fajr alarm's and the adhan's), in ms: no goal alarm rings that minute.
    static func prayerTimes() -> [Double] {
        // With «منبّه السحور»'s (Ramadan 1.4.0): no goal within two minutes of it either.
        // And one that rang a moment ago: its alarm is gone from the list once it rang (occasions-148).
        ((try? AlarmManager.shared.alarms) ?? []).filter { PrayerPlan.isOurs($0.id) || PrayerPlan.isAdhan($0.id) || SuhoorPlanCore.isOurs($0.id) }.compactMap { a in
            if case .fixed(let d)? = a.schedule { return d.timeIntervalSince1970 * 1000 }
            return nil
        } + SuhoorPlanCore.justRang(SuhoorPlanCore.load(), now: Date().timeIntervalSince1970 * 1000)
    }

    static func sound(_ name: String) -> AlertConfiguration.AlertSound {
        switch name {
        case "calm": return .named(GoalActionsCore.calmSound)
        // AlarmKit has no vibration-only alarm: the silent clip, so it shows and vibrates as the phone allows, no tone.
        case "vibrate", "silent": return .named(GoalActionsCore.silentSound)
        default: return .default
        }
    }

    static func configuration(_ item: GoalActionsCore.Item, words w: GoalActionsCore.Words, at: Date? = nil, snoozed: Bool = false) -> AlarmManager.AlarmConfiguration<GoalAlarmMetadata> {
        let title = LocalizedStringResource(stringLiteral: item.title)
        let snooze = AlarmButton(text: LocalizedStringResource(stringLiteral: w.alarmSnooze), textColor: .white, systemImageName: "zzz")
        let stop = AlarmButton(text: LocalizedStringResource(stringLiteral: w.stop), textColor: .white, systemImageName: "stop.circle")
        let alert: AlarmPresentation.Alert
        if #available(iOS 26.1, *) {
            alert = snoozed ? AlarmPresentation.Alert(title: title) : AlarmPresentation.Alert(title: title, secondaryButton: snooze, secondaryButtonBehavior: .custom)
        } else {
            alert = snoozed ? AlarmPresentation.Alert(title: title, stopButton: stop)
                : AlarmPresentation.Alert(title: title, stopButton: stop, secondaryButton: snooze, secondaryButtonBehavior: .custom)
        }
        let attrs = AlarmAttributes<GoalAlarmMetadata>(presentation: AlarmPresentation(alert: alert), metadata: GoalAlarmMetadata(),
                                                       tintColor: Color(red: 0.118, green: 0.227, blue: 0.420))
        let id = GoalActionsCore.alarmID(item)?.uuidString ?? ""
        let intent = snoozed ? nil : GoalAlarmSnoozeIntent(alarm: id, item: item)
        return .alarm(schedule: .fixed(at ?? Date(timeIntervalSince1970: item.at / 1000)), attributes: attrs,
                      stopIntent: GoalAlarmStoppedIntent(), secondaryIntent: intent, sound: sound(item.sound))
    }

    /// Called by AdhanAlarmScheduler.renew after the adhan's alarms (and MuslimBackground after the Fajr alarm's).
    /// `prayersFull`: a prayer's alarm met the limit even with the goals' gone: none is set now.
    static func renewNow(now: Date, prayersFull: Bool = false) async -> Result {
        // the server's «ramadan» switch off (ramadan-rest-1221): «ختمة رمضان»'s alarms are cancelled below
        let items = GoalActionsCore.withoutOffOccasions(GoalActionsCore.items(.standard, key: GoalActionsCore.alarmItemsKey),
                                                        ramadanOn: SuhoorPlanCore.currentRamadanOn(nil))
        let d = UserDefaults.standard
        var signatures = (d.dictionary(forKey: signaturesKey) as? [String: String]) ?? [:]
        // Never used: AlarmKit is not touched at all (no list, no prompt).
        if items.isEmpty && signatures.isEmpty { return Result(ids: [], limit: false) }
        let allowed = AlarmManager.shared.authorizationState == .authorized && !prayersFull
        let words = GoalActionsCore.words(d)
        let wanted = allowed ? GoalActionsCore.wantedAlarms(items: items, inbox: GoalActionsCore.inbox(d), now: now.timeIntervalSince1970 * 1000, busy: prayerTimes()) : []
        var want: [UUID: GoalActionsCore.Item] = [:]
        for item in wanted { if let id = GoalActionsCore.alarmID(item) { want[id] = item } }
        var have = Set<UUID>()
        for a in ours() {
            let key = a.id.uuidString
            // The one ringing now stays until it is stopped or snoozed.
            if a.state == .alerting { have.insert(a.id); continue }
            if let item = want[a.id], signatures[key] == GoalActionsCore.signature(item, words: words) { have.insert(a.id); continue }
            try? AlarmManager.shared.cancel(id: a.id)
            signatures[key] = nil
        }
        var limit = prayersFull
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
        NSLog("[goals] alarms renew items=%ld wanted=%ld set=%ld limit=%@", items.count, wanted.count, have.count, limit ? "true" : "false")
        // The page's ids of the alarms AlarmKit holds: the page sends the others as notifications.
        let ids = wanted.filter { GoalActionsCore.alarmID($0).map(have.contains) ?? false }.map(\.id)
        return Result(ids: ids, limit: limit)
    }

    /// «غفوة»: the same alarm once more in ten minutes, under its own id, with no second snooze.
    static func snooze(alarm: String, item: GoalActionsCore.Item) async {
        guard let id = UUID(uuidString: alarm), let later = GoalActionsCore.snoozeAlarmID(after: id) else { return }
        try? AlarmManager.shared.stop(id: id)
        try? AlarmManager.shared.cancel(id: later)
        let at = Date().addingTimeInterval(GoalActionsCore.snoozeSeconds)
        do {
            _ = try await AlarmManager.shared.schedule(id: later, configuration: configuration(item, words: GoalActionsCore.words(.standard), at: at, snoozed: true))
            var map = (UserDefaults.standard.dictionary(forKey: snoozesKey) as? [String: String]) ?? [:]
            map[later.uuidString] = "\(item.goal)|\(item.day)"
            UserDefaults.standard.set(map, forKey: snoozesKey)
        } catch {
            NSLog("[goals] snooze failed %@", "\(error)")
        }
    }

    /// «تم» for a goal's day: its snoozed alarm, if one waits, goes.
    static func cancelSnoozes(of m: GoalActionsCore.Mark) {
        var map = (UserDefaults.standard.dictionary(forKey: snoozesKey) as? [String: String]) ?? [:]
        let live = Set(((try? AlarmManager.shared.alarms) ?? []).map(\.id.uuidString))
        for (k, v) in map where v == "\(m.goal)|\(m.day)" || !live.contains(k) {
            if v == "\(m.goal)|\(m.day)", let id = UUID(uuidString: k) { try? AlarmManager.shared.cancel(id: id) }
            map[k] = nil
        }
        if map.isEmpty { UserDefaults.standard.removeObject(forKey: snoozesKey) } else { UserDefaults.standard.set(map, forKey: snoozesKey) }
    }
}

/// «غفوة» on a goal's alarm, in the app's process, the app not opened: the alarm stopped, again in ten minutes.
@available(iOS 26.0, *)
struct GoalAlarmSnoozeIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Goal alarm snoozed"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    @Parameter(title: "Alarm") var alarm: String
    @Parameter(title: "Goal") var goal: String
    @Parameter(title: "Day") var day: String
    @Parameter(title: "Title") var name: String
    @Parameter(title: "Sound") var sound: String
    @Parameter(title: "Id") var item: Int

    init() {}
    init(alarm: String, item: GoalActionsCore.Item) {
        self.alarm = alarm
        self.goal = item.goal
        self.day = item.day
        self.name = item.title
        self.sound = item.sound
        self.item = item.id
    }

    func perform() async throws -> some IntentResult {
        let it = GoalActionsCore.Item(id: item, at: Date().timeIntervalSince1970 * 1000, title: name, body: "", goal: goal, day: day, style: "alarm", sound: sound)
        await GoalAlarmScheduler.snooze(alarm: alarm, item: it)
        return .result()
    }
}

/// The alarm stopped: the days ahead set again (through the prayers' renewal).
@available(iOS 26.0, *)
struct GoalAlarmStoppedIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Goal alarm stopped"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    init() {}

    func perform() async throws -> some IntentResult {
        SuhoorPlanCore.noteStop()  // the rating's quiet after an alarm (Ramadan 1.4.0, review-rules.ts)
        await GoalAlarmScheduler.renew()
        return .result()
    }
}
#endif
