import AppIntents
import Capacitor
import Foundation
import UserNotifications
import SwiftUI
import WidgetKit
#if canImport(AlarmKit)
import ActivityKit
import AlarmKit
#endif

// «منبّه السحور» on the iPhone (Ramadan 1.4.0; relay/w1/0072-review-queue/r140/spec.md §2; web/src/native/suhoor.ts,
// suhoor-device.ts). iOS 26 and later: one AlarmKit alarm a fasting day, before the Fajr adhan by the person's minutes,
// through the silent switch and Focus, with «غفوة» (ten minutes, never past Fajr) and «إيقاف». The rules are
// SuhoorPlanCore.swift; this file sets them in AlarmKit, in the prayers' renewal (AdhanAlarmScheduler.renew: the
// adhan's alarms, then these, then the goals'), on AlertSerial's one line. Before iOS 26, or with AlarmKit refused, the
// page plans it as a notification in the 64 (goal-budget.ts) and nothing here runs.
//   - Permission: asked only from the person's tap that turns it on (`enable`), as «منبّه الفجر» (FajrAlarm.swift).
//   - Never used: AlarmKit is not touched at all (SuhoorPlanCore.untouched).
//   - The snooze is an alarm of its own (the day's id with 0001), as the goals' (GoalReminders.swift), so no countdown
//     presentation and no Live Activity is needed.

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct SuhoorAlarmMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
enum SuhoorAlarmScheduler {
    struct Result { var scheduled: Int; var limit: Bool }

    static func ours() -> [Alarm] { ((try? AlarmManager.shared.alarms) ?? []).filter { SuhoorPlanCore.isOurs($0.id) } }

    /// A prayer's alarm met AlarmKit's limit and the goals' are gone already: the suhoor's go (they come back once there
    /// is room); true when any was set.
    @discardableResult
    static func cancelAll() -> Bool {
        if SuhoorPlanCore.untouched() { return false }
        let mine = ours()
        for a in mine { try? AlarmManager.shared.cancel(id: a.id) }
        UserDefaults.standard.removeObject(forKey: SuhoorPlanCore.signatureKey)
        if !mine.isEmpty { NSLog("[suhoor] alarms cancelled for the prayers' room: %ld", mine.count) }
        return !mine.isEmpty
    }

    static func sound(_ s: SuhoorPlanCore.Saved) -> AlertConfiguration.AlertSound {
        s.sound == "gentle" ? .named(GoalActionsCore.calmSound) : .default
    }

    static func configuration(_ slot: SuhoorPlanCore.Slot, saved s: SuhoorPlanCore.Saved, at: Double? = nil) -> AlarmManager.AlarmConfiguration<SuhoorAlarmMetadata> {
        let ringAt = at ?? slot.at
        let title = LocalizedStringResource(stringLiteral: slot.sub.isEmpty ? s.title : "\(s.title) · \(slot.sub)")
        let snooze = AlarmButton(text: LocalizedStringResource(stringLiteral: s.snooze), textColor: .white, systemImageName: "zzz")
        let stop = AlarmButton(text: LocalizedStringResource(stringLiteral: s.stop), textColor: .white, systemImageName: "stop.circle")
        // «غفوة» only where ten more minutes still ring before Fajr.
        let withSnooze = SuhoorPlanCore.canSnooze(at: ringAt, fajr: slot.fajr)
        let alert: AlarmPresentation.Alert
        if #available(iOS 26.1, *) {
            alert = withSnooze ? AlarmPresentation.Alert(title: title, secondaryButton: snooze, secondaryButtonBehavior: .custom) : AlarmPresentation.Alert(title: title)
        } else {
            alert = withSnooze ? AlarmPresentation.Alert(title: title, stopButton: stop, secondaryButton: snooze, secondaryButtonBehavior: .custom)
                : AlarmPresentation.Alert(title: title, stopButton: stop)
        }
        let attrs = AlarmAttributes<SuhoorAlarmMetadata>(presentation: AlarmPresentation(alert: alert), metadata: SuhoorAlarmMetadata(),
                                                         tintColor: Color(red: 0.118, green: 0.227, blue: 0.420))
        let intent = withSnooze ? SuhoorAlarmSnoozeIntent(day: slot.day, fajr: slot.fajr) : nil
        return .alarm(schedule: .fixed(Date(timeIntervalSince1970: ringAt / 1000)), attributes: attrs,
                      stopIntent: SuhoorAlarmStoppedIntent(), secondaryIntent: intent, sound: sound(s))
    }

    /// In AdhanAlarmScheduler.renew, after the adhan's alarms and before the goals'. `prayersFull`: a prayer's alarm
    /// met the limit even with the goals' and these gone: none is set now.
    static func renewNow(now: Date, prayersFull: Bool = false) async -> Result {
        if SuhoorPlanCore.untouched() { return Result(scheduled: 0, limit: false) }
        let saved = SuhoorPlanCore.load()
        let allowed = AlarmManager.shared.authorizationState == .authorized && !prayersFull
        let nowMs = now.timeIntervalSince1970 * 1000
        let wanted = allowed ? SuhoorPlanCore.wanted(saved, now: nowMs) : []
        let signature = saved.map(SuhoorPlanCore.signature) ?? ""
        let same = UserDefaults.standard.string(forKey: SuhoorPlanCore.signatureKey) == signature
        let existing = ours().map { a -> SuhoorPlanCore.Existing in
            var fixed: Double?
            if case .fixed(let d)? = a.schedule { fixed = d.timeIntervalSince1970 * 1000 }
            return SuhoorPlanCore.Existing(id: a.id, at: fixed, alerting: a.state == .alerting)
        }
        let diff = SuhoorPlanCore.reconcile(existing: existing, wanted: wanted, sameWords: same, on: allowed && (saved?.on ?? false), now: nowMs)
        for id in diff.cancel { try? AlarmManager.shared.cancel(id: id) }
        var scheduled = existing.count - diff.cancel.count
        var limit = prayersFull
        var added: [SuhoorPlanCore.Slot] = []
        if let s = saved {
            for slot in diff.add {
                guard let id = SuhoorPlanCore.alarmID(day: slot.day) else { continue }
                do {
                    _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration(slot, saved: s))
                    scheduled += 1
                    added.append(slot)
                } catch AlarmManager.AlarmError.maximumLimitReached {
                    limit = true
                    break
                } catch {
                    break
                }
            }
        }
        if (saved?.on ?? false) { UserDefaults.standard.set(signature, forKey: SuhoorPlanCore.signatureKey) } else if diff.cancel.count == existing.count {
            // Turned off and every alarm gone: back to «never used».
            UserDefaults.standard.removeObject(forKey: SuhoorPlanCore.signatureKey)
        }
        if !added.isEmpty || !diff.cancel.isEmpty {
            AlertLogStore.edit { log, t in
                for slot in added {
                    guard let id = SuhoorPlanCore.alarmID(day: slot.day) else { continue }
                    AlertPlanCore.planned(&log, id: id.uuidString, kind: "suhoor", day: slot.day, type: "alarm", at: slot.at, audible: true, now: t)
                }
                AlertPlanCore.event(&log, "suhoor alarms set=\(added.count) cancelled=\(diff.cancel.count) limit=\(limit)", now: t)
            }
        }
        NSLog("[suhoor] renew on=%@ wanted=%ld set=%ld limit=%@", (saved?.on ?? false) ? "true" : "false", wanted.count, scheduled, limit ? "true" : "false")
        return Result(scheduled: scheduled, limit: limit)
    }

    /// «غفوة»: the day's alarm stopped, again in ten minutes under the snooze id, or, pressed late in the ring, two minutes
    /// before Fajr (SuhoorPlanCore.pressedAt).
    static func snooze(day: String, fajr: Double, now: Date = Date()) async {
        guard let main = SuhoorPlanCore.alarmID(day: day), let later = SuhoorPlanCore.alarmID(day: day, snooze: true) else { return }
        try? AlarmManager.shared.stop(id: main)
        try? AlarmManager.shared.stop(id: later)
        try? AlarmManager.shared.cancel(id: later)
        let nowMs = now.timeIntervalSince1970 * 1000
        guard let at = SuhoorPlanCore.pressedAt(now: nowMs, fajr: fajr), let s = SuhoorPlanCore.load(), s.on else {
            AlertLogStore.event("suhoor snooze refused (past Fajr) day=\(day)")
            return
        }
        let slot = s.slots.first { $0.day == day } ?? SuhoorPlanCore.Slot(day: day, at: at, fajr: fajr, sub: "")
        do {
            _ = try await AlarmManager.shared.schedule(id: later, configuration: configuration(slot, saved: s, at: at))
            AlertLogStore.edit { log, t in
                AlertPlanCore.planned(&log, id: later.uuidString, kind: "suhoor-snooze", day: day, type: "alarm", at: at, audible: true, now: t)
            }
        } catch {
            NSLog("[suhoor] snooze failed %@", "\(error)")
        }
    }
}

/// «غفوة» on the suhoor's alarm, in the app's process, the app not opened.
@available(iOS 26.0, *)
struct SuhoorAlarmSnoozeIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Suhoor alarm snoozed"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    @Parameter(title: "Day") var day: String
    @Parameter(title: "Fajr") var fajr: Double

    init() {}
    init(day: String, fajr: Double) {
        self.day = day
        self.fajr = fajr
    }

    func perform() async throws -> some IntentResult {
        AlertLogStore.event("suhoor alarm snoozed day=\(day)")
        await SuhoorAlarmScheduler.snooze(day: day, fajr: fajr)
        return .result()
    }
}

/// The alarm stopped: the days ahead set again, through the prayers' renewal.
@available(iOS 26.0, *)
struct SuhoorAlarmStoppedIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Suhoor alarm stopped"
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    init() {}

    func perform() async throws -> some IntentResult {
        AlertLogStore.event("suhoor alarm stopped (stop intent)")
        SuhoorPlanCore.noteStop()
        await AdhanAlarmScheduler.renew()
        return .result()
    }
}
#endif

/// The page's side (web/src/native/suhoor-device.ts, the same name as Android's): what AlarmKit says, the days and words
/// kept and set (never a prompt), and the person's tap that asks AlarmKit once. Registered in AppViewController.
@objc(SuhoorAlarmPlugin)
public class SuhoorAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SuhoorAlarmPlugin"
    public let jsName = "SuhoorAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "enable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lastStop", returnType: CAPPluginReturnPromise),
    ]

    static func saved(from call: CAPPluginCall) -> SuhoorPlanCore.Saved {
        let slots: [SuhoorPlanCore.Slot] = (call.getArray("slots") ?? []).compactMap { v in
            guard let o = v as? [String: Any], let day = o["day"] as? String, let at = (o["at"] as? NSNumber)?.doubleValue,
                  let fajr = (o["fajr"] as? NSNumber)?.doubleValue else { return nil }
            let globals = (o["globals"] as? [Any])?.compactMap { ($0 as? NSNumber)?.intValue }
            return SuhoorPlanCore.Slot(day: day, at: at, fajr: fajr, sub: o["sub"] as? String ?? "", globals: globals, ramadan: (o["ramadan"] as? Bool) == true ? true : nil)
        }
        let url = call.getString("hijriUrl") ?? ""
        let old = SuhoorPlanCore.load()
        func word(_ k: String, _ fallback: String) -> String {
            let w = call.getString(k) ?? ""
            return w.isEmpty ? fallback : w
        }
        return SuhoorPlanCore.Saved(on: call.getBool("on") ?? false, sound: call.getString("sound") == "gentle" ? "gentle" : "default",
                                    title: word("title", old?.title ?? "السحور"), stop: word("stop", old?.stop ?? "إيقاف"),
                                    snooze: word("snooze", old?.snooze ?? "غفوة"), channel: word("channel", old?.channel ?? "منبّه السحور"), slots: slots,
                                    global: call.getInt("global"), hijriUrl: url.hasPrefix("https://") || url.hasPrefix("http://") ? url : old?.hijriUrl,
                                    ramadanOn: call.getBool("ramadanOn"), zone: call.getString("zone") ?? old?.zone)
    }

    /// The Eids the page read with the offset (suhoor.ts SuhoorNative `eids`): announced, called off or moved.
    static func keepEids(from call: CAPPluginCall) {
        guard let o = call.getObject("eids"), let at = call.getDouble("globalAt") else { return }
        SuhoorPlanCore.keepEids(SuhoorPlanCore.Eids(fitr: o["fitr"] as? String, adha: o["adha"] as? String), at: at)
    }

    @objc func available(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            let auth = AlarmManager.shared.authorizationState
            call.resolve(["supported": true, "auth": FajrAlarmScheduler.authString(auth),
                          "scheduled": auth == .authorized && !SuhoorPlanCore.untouched() ? SuhoorAlarmScheduler.ours().count : 0])
            return
        }
        #endif
        call.resolve(["supported": false, "auth": "notDetermined", "scheduled": 0])
    }

    /// The page's plan: kept, then the renewal (never a prompt). Off and never used: nothing kept, AlarmKit untouched.
    @objc func configure(_ call: CAPPluginCall) {
        let s = Self.saved(from: call)
        if !s.on && SuhoorPlanCore.untouched() {
            call.resolve(["scheduled": 0])
            return
        }
        SuhoorPlanCore.save(s)
        SuhoorPlanCore.keepGlobal(s.global, at: call.getDouble("globalAt"))
        SuhoorPlanCore.keepRamadanOn(s.ramadanOn, at: call.getDouble("globalAt"))
        Self.keepEids(from: call)
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                let r = await AdhanAlarmScheduler.renew()
                MuslimBackground.schedule()
                call.resolve(["scheduled": r.suhoor?.scheduled ?? 0])
            }
            return
        }
        #endif
        call.resolve(["scheduled": 0])
    }

    /// When an alarm was last stopped (ms), for the rating's quiet (review.ts syncAlarmStop); null when never.
    @objc func lastStop(_ call: CAPPluginCall) {
        call.resolve(["at": SuhoorPlanCore.lastStop().map { $0 as Any } ?? NSNull()])
    }

    /// The person's tap that turns it on: AlarmKit asked once, then as configure.
    @objc func enable(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            let s = Self.saved(from: call)
            Task {
                var auth = AlarmManager.shared.authorizationState
                if auth == .notDetermined { auth = await FajrAlarmScheduler.requestAuthorization() }
                guard auth == .authorized else {
                    call.resolve(["ok": false, "error": "denied", "scheduled": 0])
                    return
                }
                SuhoorPlanCore.save(s)
                SuhoorPlanCore.keepGlobal(s.global, at: call.getDouble("globalAt"))
                SuhoorPlanCore.keepRamadanOn(s.ramadanOn, at: call.getDouble("globalAt"))
        Self.keepEids(from: call)
                let r = await AdhanAlarmScheduler.renew()
                MuslimBackground.schedule()
                call.resolve(["ok": true, "scheduled": r.suhoor?.scheduled ?? 0])
            }
            return
        }
        #endif
        call.resolve(["ok": false, "error": "unsupported", "scheduled": 0])
    }
}

/// The server's Hijri offset read again where the page is not open (MuslimBackground.refresh): /api/config/hijri at the
/// address the page gave, ten seconds at most; kept only when the answer is well formed, else the last value stands.
enum SuhoorGlobalOffset {
    /// The same Eids for the widgets (MuslimWidgets/WidgetData.swift SeasonWord): their star comes, moves or goes on the Eid's morning though
    /// the app was not opened since it was announced. Drawn again only when what is said has changed.
    private static func keepForWidgets(_ e: SuhoorPlanCore.Eids, at: Double) {
        struct Word: Codable { var fitr: String?; var adha: String?; var at: Double }
        guard let d = UserDefaults(suiteName: "group.com.alkhammashtalal.imuslim") else { return }
        let key = "muslim.season.eids"
        let was = d.data(forKey: key).flatMap { try? JSONDecoder().decode(Word.self, from: $0) }
        guard let data = try? JSONEncoder().encode(Word(fitr: e.fitr, adha: e.adha, at: at)) else { return }
        d.set(data, forKey: key)
        if was?.fitr != e.fitr || was?.adha != e.adha { WidgetCenter.shared.reloadAllTimelines() }
    }

    static func refresh() async {
        let s = SuhoorPlanCore.load()
        // while the suhoor is on, or any fasting alert follows the offset (web/src/native/fasting-moon.ts)
        guard let str = (s?.on == true ? s?.hijriUrl : nil) ?? SuhoorPlanCore.loadMoon()?.hijriUrl, let url = URL(string: str) else { return }
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        r.httpMethod = "GET"
        guard let (data, res) = try? await URLSession.shared.data(for: r), (res as? HTTPURLResponse)?.statusCode == 200 else {
            AlertLogStore.event("suhoor hijri offset: not read, kept \(SuhoorPlanCore.currentGlobal(s).map(String.init) ?? "none")")
            return
        }
        // An answer whose offset is missing or spoilt leaves the offset as it was; its switches and its Eids still stand.
        let n = SuhoorPlanCore.parseGlobal(data)
        if n == nil { AlertLogStore.event("suhoor hijri offset: not well formed, kept") }
        else if n != SuhoorPlanCore.currentGlobal(s) { AlertLogStore.event("suhoor hijri offset: \(n!)") }
        let now = Date().timeIntervalSince1970 * 1000
        SuhoorPlanCore.keepGlobal(n, at: now)
        // An Eid announced: no suhoor rings before its day (occasions/eid-rule.ts); the renewal after this drops it.
        let eids = SuhoorPlanCore.parseEids(data, zones: SuhoorPlanCore.ownZones(s))
        if let e = eids, e != SuhoorPlanCore.currentEids() { AlertLogStore.event("suhoor eids: \(e.fitr ?? "-") \(e.adha ?? "-")") }
        SuhoorPlanCore.keepEids(eids, at: now)
        if let e = eids { keepForWidgets(e, at: now) }
        // The server's «ramadan» switch from the same answer (occasions-148 review): the alarms' renewal after this drops
        // the Ramadan days while it is off; before iOS 26 the pending Ramadan suhoor notifications go now.
        let was = SuhoorPlanCore.currentRamadanOn(s)
        SuhoorPlanCore.keepRamadanOn(SuhoorPlanCore.parseRamadanOn(data), at: now)
        let on = SuhoorPlanCore.currentRamadanOn(s)
        if on != was { AlertLogStore.event("suhoor ramadan: \(on ? "on" : "off")") }
        if !on {
            let pending = await UNUserNotificationCenter.current().pendingNotificationRequests().map { r -> (id: String, kind: String, ramadan: Bool) in
                let extra = r.content.userInfo["cap_extra"] as? [String: Any] ?? [:]
                return (r.identifier, extra["kind"] as? String ?? "", (extra["ramadan"] as? Bool) == true)
            }
            let ids = SuhoorPlanCore.dropRamadan(pending, on: on)
            if !ids.isEmpty { UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ids) }
        }
        await AlertSerial.run { await AlertPlanner.moonNow() }
    }
}

#if DEBUG && canImport(AlarmKit)
/// The simulator's shot of the suhoor's ring (r140/fake-clock-plan.md): in a Debug build with MUSLIM_SUHOOR_PROBE=<seconds>
/// in the launch environment, one day's alarm that far ahead, its Fajr twenty-five minutes after (so «غفوة» shows), with
/// the Arabic words, set through the same renewal. Never in a Release build.
@available(iOS 26.0, *)
enum SuhoorAlarmProbe {
    static func run(seconds: String) async {
        let inS = max(Double(seconds) ?? 90, 90)
        if AlarmManager.shared.authorizationState == .notDetermined { _ = await FajrAlarmScheduler.requestAuthorization() }
        let at = (Date().timeIntervalSince1970 + inS) * 1000
        let slot = SuhoorPlanCore.Slot(day: "2031-01-01", at: at, fajr: at + 25 * 60_000, sub: "أذان الفجر ٥:١٥ ص")
        SuhoorPlanCore.save(SuhoorPlanCore.Saved(on: true, sound: "default", title: "السحور", stop: "إيقاف", snooze: "غفوة", channel: "منبّه السحور", slots: [slot]))
        let r = await AdhanAlarmScheduler.renew()
        NSLog("[suhoor] probe in=%.0f auth=%@ scheduled=%d", inS, FajrAlarmScheduler.authString(AlarmManager.shared.authorizationState), r.suhoor?.scheduled ?? -1)
    }
}
#endif
