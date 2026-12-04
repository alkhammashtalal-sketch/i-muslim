import BackgroundTasks
import Foundation
import UIKit
import WidgetKit

// Keeping «منبّه الفجر» and «عدّاد الصلاة القادمة» right while the app is closed (add-on 0072-add34 §ب6, §ب7): one
// background app refresh (BGAppRefreshTask; Info.plist: UIBackgroundModes «fetch» and BGTaskSchedulerPermittedIdentifiers,
// as Apple's «Using background tasks to update your app» asks, and «Register all of the tasks before the end of the app
// launch sequence»). It sets the next days' alarms again and ends a countdown whose prayer has come. Its time is the
// system's: «the system doesn't guarantee launching the task at the specified date, but only that it won't begin sooner»
// (BGTaskRequest.earliestBeginDate), so the same work runs at every open and whenever the app writes its widgets' data.
// No network, no server.

enum MuslimBackground {
    static let refreshID = "com.alkhammashtalal.imuslim.refresh"

    /// AppDelegate, before the launch ends.
    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: refreshID, using: nil) { task in
            guard let task = task as? BGAppRefreshTask else { task.setTaskCompleted(success: false); return }
            let work = Task {
                await refresh(sync: true)
                task.setTaskCompleted(success: true)
            }
            task.expirationHandler = { work.cancel() }
        }
        if #available(iOS 16.2, *) { PrayerCountdownRunner.afterStart = { at in schedule(at: at) } }
        // Every open (the app has scenes, so UIApplicationDelegate's applicationDidBecomeActive is not called; the
        // notification is posted all the same).
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            Task { await refresh() }
        }
        // Never a stale time (add-on 0072-add163 §٥, idea #2): the clock, the time zone or the day changing, and the first
        // launch of a new version, rebuild every widget's timeline and control, set the alarms again, and tell the page
        // (WidgetBridgePlugin: «muslim:timechange»), which plans the notifications and writes the widgets' data again.
        //   significantTimeChangeNotification: «a change to a new day (midnight), a carrier time update, or a change to,
        //   or from, daylight savings time» (https://developer.apple.com/documentation/uikit/uiapplication/significanttimechangenotification);
        //   one that comes while the app is suspended is delivered when it returns.
        //   NSSystemTimeZoneDidChange: the phone's time zone changed, as after a flight
        //   (https://developer.apple.com/documentation/foundation/nsnotification/name/1387547-nssystemtimezonedidchange).
        // No location is read here: the place is the one the app keeps (a located one is read again only by the page,
        // in the foreground, with the permission it already has; web/src/daily/location.ts).
        for name in [UIApplication.significantTimeChangeNotification, Notification.Name.NSSystemTimeZoneDidChange] {
            NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { _ in timeChanged() }
        }
        if newBuild() { timeChanged() }
    }

    /// Posted for the page after the clock, the zone or the day changed (WidgetBridgePlugin hands it on).
    static let timeChangedNotification = Notification.Name("MuslimTimeChanged")

    /// The widgets, the controls and the alarms follow the new time at once; the page is told.
    static func timeChanged() {
        if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
        if #available(iOS 18.0, *) { ControlCenter.shared.reloadAllControls() }
        Task { await refresh() }
        NotificationCenter.default.post(name: timeChangedNotification, object: nil)
    }

    /// The first launch of a new version (or of the app): what an older version left (its timelines, its alarms) is
    /// rebuilt once from this one's code. The version and build are kept on the device.
    static func newBuild(_ defaults: UserDefaults = .standard) -> Bool {
        let info = Bundle.main.infoDictionary
        let now = "\(info?["CFBundleShortVersionString"] as? String ?? "") (\(info?["CFBundleVersion"] as? String ?? ""))"
        let key = "muslim.build.v1"
        if defaults.string(forKey: key) == now { return false }
        defaults.set(now, forKey: key)
        return true
    }

    /// The work itself: the alarms' days ahead, and the end of a countdown whose time has come; then the next refresh.
    /// `sync`: the prayers' notifications follow the alarms (no adhan twice, add-on 0072-add284); only where the page is
    /// not planning them at the same moment (the background refresh).
    static func refresh(sync: Bool = false) async {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            // The prayers' alarms first (add-on 0072-add280 §4): AlarmKit's limit has no number (maximumLimitReached), so
            // when the Fajr alarm meets it while goals' alarms are set, those go and the Fajr alarm is set again.
            if await FajrAlarmScheduler.renew().limit, GoalAlarmScheduler.cancelAll() { await FajrAlarmScheduler.renew() }
            // The adhan's alarms, then the goals' in the same renewal (AdhanAlarmScheduler.renew: one scheduler).
            await AdhanAlarmScheduler.renew(sync: sync)
        }
        #endif
        // The goals' reminders of the days ahead into the room the 64 leave, never in a prayer's place (add280 §4).
        await GoalActions.topUp()
        if #available(iOS 16.2, *) { await PrayerCountdownRunner.endPast() }
        schedule()
    }

    /// The app wrote new times (a new place, method, day): set the alarms again from them, at once.
    static func dataChanged() {
        Task { await refresh() }
    }

    /// Ask for the next refresh: at a running countdown's prayer, else in twelve hours, and only while there is
    /// something to keep (the alarm on, or a countdown on the Lock Screen).
    static func schedule(at: Date? = nil) {
        var earliest = at
        var needed = at != nil
        if #available(iOS 16.2, *), let c = PrayerCountdownRunner.current().map({ $0.content.state.at }).min() {
            earliest = min(earliest ?? c, c)
            needed = true
        }
        if FajrAlarmConfig.load().on { needed = true }
        // The goals' reminders kept for the days ahead (add-on 0072-add280 §4).
        if !GoalActionsCore.items(.standard).isEmpty || !GoalActionsCore.items(.standard, key: GoalActionsCore.alarmItemsKey).isEmpty { needed = true }
        guard needed else { return }
        let r = BGAppRefreshTaskRequest(identifier: refreshID)
        r.earliestBeginDate = max(Date().addingTimeInterval(60), earliest ?? Date().addingTimeInterval(12 * 3600))
        try? BGTaskScheduler.shared.submit(r)
    }
}
