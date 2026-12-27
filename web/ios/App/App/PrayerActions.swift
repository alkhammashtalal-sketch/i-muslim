import Capacitor
import Foundation
import UserNotifications

// The two buttons under a prayer's entry notification (add-on 0072-add278 §1): «صليت» and «ذكّرني بعد ١٠ دقائق»;
// the rules are PrayerActionsCore.swift. What Apple documents (relay/w1/0072-review-queue/watch278/apple-docs.md):
//   - the category is declared by the iPhone app, and its buttons show under the notification on the Apple Watch too
//     when the system forwards it there («define the category and action in the iOS app — even if the system
//     automatically forwards the notification to their Apple Watch»);
//   - a button without the `foreground` option runs in the background on the iPhone, from the watch as from the Lock
//     Screen («tapping the action runs it in the background on their iPhone»), through the notification centre's
//     delegate, which «you must assign … before your app finishes launching».
// Capacitor makes its own NotificationRouter the delegate only when its bridge loads (the page's view), and that
// router hands a response to the page and completes at once; on a background launch there is no page. So the app's own
// delegate is set in AppDelegate before the launch ends, and again after the bridge loads (AppViewController), and it
// passes everything that is not one of these two buttons to Capacitor's router, unchanged.

final class PrayerActions: NSObject, UNUserNotificationCenterDelegate {
    static let shared = PrayerActions()
    /// Capacitor's router, once the bridge has loaded.
    private weak var next: UNUserNotificationCenterDelegate?
    private let lock = NSLock()

    /// AppDelegate, before the launch ends: the categories with the kept words, and this delegate.
    static func launch() {
        register(PrayerActionsCore.words(.standard))
        UNUserNotificationCenter.current().delegate = shared
    }

    /// AppViewController, after the bridge has made its router the delegate: this one again, in front of it.
    static func takeOver(from router: UNUserNotificationCenterDelegate?) {
        if let r = router, r !== shared { shared.next = r }
        UNUserNotificationCenter.current().delegate = shared
    }

    static func register(_ w: PrayerActionsCore.Words) {
        // Neither option: `foreground` would open the app; `authenticationRequired` would ask to unlock the phone.
        let prayed = UNNotificationAction(identifier: PrayerActionsCore.prayedAction, title: w.prayed, options: [])
        let snooze = UNNotificationAction(identifier: PrayerActionsCore.snoozeAction, title: w.snooze, options: [])
        let entry = UNNotificationCategory(identifier: PrayerActionsCore.category, actions: [prayed, snooze], intentIdentifiers: [], options: [])
        let later = UNNotificationCategory(identifier: PrayerActionsCore.laterCategory, actions: [prayed], intentIdentifiers: [], options: [])
        // With them, the goals' reminders' «تم» and «ذكّرني» (add-on 0072-add280 §3; GoalReminders.swift): one call sets
        // every category the app has (the page never calls the plugin's registerActionTypes).
        UNUserNotificationCenter.current().setNotificationCategories(Set([entry, later] + GoalActions.categories()))
    }

    // MARK: - The delegate

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        // The log (AlertPlan.swift, point 7 of the 7 Dec review): the system's own delivery date, the app open.
        AlertLogStore.delivered(notification, via: "willPresent")
        if let n = next, n.responds(to: #selector(UNUserNotificationCenterDelegate.userNotificationCenter(_:willPresent:withCompletionHandler:))) {
            n.userNotificationCenter?(center, willPresent: notification, withCompletionHandler: completionHandler)
        } else {
            completionHandler([.banner, .list, .sound])
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let action = response.actionIdentifier
        AlertLogStore.delivered(response.notification, via: "didReceive")
        // A goal's «تم» or «ذكّرني» (add-on 0072-add280 §3), the same way, the app perhaps not running.
        if GoalActions.handles(action) {
            GoalActions.handle(response, center: center, completion: completionHandler)
            return
        }
        guard action == PrayerActionsCore.prayedAction || action == PrayerActionsCore.snoozeAction else {
            if let n = next, n.responds(to: #selector(UNUserNotificationCenterDelegate.userNotificationCenter(_:didReceive:withCompletionHandler:))) {
                n.userNotificationCenter?(center, didReceive: response, withCompletionHandler: completionHandler)
            } else {
                completionHandler()
            }
            return
        }
        let request = response.notification.request
        let mark = PrayerActionsCore.mark(userInfo: request.content.userInfo)
        if action == PrayerActionsCore.prayedAction {
            if let m = mark {
                lock.lock()
                PrayerActionsCore.add(m, to: .standard)
                lock.unlock()
                // The reminder of the same prayer, if one is waiting, is no longer needed.
                center.removePendingNotificationRequests(withIdentifiers: [PrayerActionsCore.snoozeID(m)])
            }
            // The app is not opened by it: a later prayer into the place this one left (AlertPlanner.moonNow).
            Task { @MainActor in
                await AlertSerial.run { await AlertPlanner.moonNow(later: true) }
                completionHandler()
            }
            return
        }
        let id = mark.map(PrayerActionsCore.snoozeID) ?? PrayerActionsCore.snoozeID(original: request.identifier)
        let reminder = Self.reminder(of: request.content, id: id)
        // On the one line of every change of the alerts (AlertSerial, AlertPlan.swift).
        Task { @MainActor in
            _ = await AlertSerial.run { (try? await center.add(reminder)) != nil }
            completionHandler()
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, openSettingsFor notification: UNNotification?) {
        next?.userNotificationCenter?(center, openSettingsFor: notification)
    }

    /// The prayer's notification again in ten minutes: its words and data, the calm tone, «صليت» alone under it. Its
    /// time is absolute like every other (now + ten minutes, `extra.at`; AlertPlan.swift), marked `snooze`.
    static func reminder(of content: UNNotificationContent, id: String, now: Date = Date()) -> UNNotificationRequest {
        let c = UNMutableNotificationContent()
        c.title = content.title
        c.subtitle = content.subtitle
        c.body = content.body
        let at = (now.timeIntervalSince1970 + PrayerActionsCore.snoozeSeconds) * 1000
        c.userInfo = AlertPlanner.snoozeInfo(content.userInfo, at: at)
        c.threadIdentifier = content.threadIdentifier
        c.categoryIdentifier = PrayerActionsCore.laterCategory
        c.sound = UNNotificationSound(named: UNNotificationSoundName(PrayerActionsCore.calmSound))
        if #available(iOS 15.0, *) { c.interruptionLevel = content.interruptionLevel }
        let trigger = UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false)
        return UNNotificationRequest(identifier: id, content: c, trigger: trigger)
    }

    fileprivate func takeInbox() -> [PrayerActionsCore.Mark] {
        lock.lock()
        defer { lock.unlock() }
        return PrayerActionsCore.take(from: .standard)
    }
}

/// The page's side (web/src/native/prayer-actions.ts): the buttons' words in its language, and the kept marks.
@objc(PrayerActionsPlugin)
public class PrayerActionsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PrayerActionsPlugin"
    public let jsName = "PrayerActions"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeInbox", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cancelReminder", returnType: CAPPluginReturnPromise)
    ]

    @objc func configure(_ call: CAPPluginCall) {
        guard let prayed = call.getString("prayed"), let snooze = call.getString("snooze") else {
            call.reject("no_words")
            return
        }
        let w = PrayerActionsCore.Words(prayed: prayed, snooze: snooze)
        if PrayerActionsCore.setWords(w, in: .standard) { PrayerActions.register(w) }
        call.resolve()
    }

    @objc func takeInbox(_ call: CAPPluginCall) {
        let marks = PrayerActions.shared.takeInbox().map { ["day": $0.day, "prayer": $0.prayer] }
        call.resolve(["marks": marks])
    }

    /// «صليت» ticked in the card (web/src/v2/daily/Prayed.tsx): the reminder of the same prayer and day, if one is
    /// waiting, is no longer needed, as when «صليت» is pressed under the notification (Talal, 4 Dec: «عند الضغط على
    /// «صليت»، يُلغى التذكير المؤجل للصلاة نفسها»).
    @objc func cancelReminder(_ call: CAPPluginCall) {
        guard let m = PrayerActionsCore.mark(day: call.getString("day") ?? "", prayer: call.getString("prayer") ?? "") else {
            call.resolve()
            return
        }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [PrayerActionsCore.snoozeID(m)])
        call.resolve()
    }
}
