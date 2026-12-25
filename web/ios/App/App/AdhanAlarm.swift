import AppIntents
import AVFoundation
import Foundation
import SwiftUI
import UserNotifications
#if canImport(AlarmKit)
import AlarmKit
#endif

// «الأذان كاملًا» with AlarmKit, iOS 26 and later (add-on 0072-add163 §٣.1, «اختيار المنسّق بتفويض طلال»): for each of
// the five prayers whose choice is the full adhan (web/src/native/adhan-prefs.ts) and whose bell is on, an alarm at its
// time on the days ahead, ringing the full adhan recorded by a person (never a machine voice), from a verified file in
// Library/Sounds (AlertSoundsPlugin: the manifest's SHA-256, CAF IMA4, under 300 seconds) or, for the Doha adhan, the
// file carried in the app's bundle (add-on 0072-add251 §1.2). As the Fajr alarm
// (FajrAlarm.swift):
//   - the system's permission is asked only from the person's tap on «الأذان كاملًا» (AdhanAlarmPlugin.configure with
//     ask), with NSAlarmKitUsageDescription in the app's languages;
//   - one-time alarms (Alarm.Schedule.fixed) from widgets.json, renewed on every open, every write of the times, the
//     background refresh, and every stop (AdhanAlarmStoppedIntent runs in the app's process), on AlertSerial's one line;
//   - no countdown and no snooze.
// Apple documents no length for an alarm's sound (developer.apple.com/documentation/alarmkit/alarmmanager/
// alarmconfiguration: «You can also include custom sounds for your alarm»), so whether a file longer than 30 seconds
// plays to its end is a test on a phone (relay/w1/0072-review-queue/adhan-1.3/build.md). Where it is not allowed, or
// before iOS 26, the notification rings the short adhan and the full one is inside the app (adhan-sound.ts).
// The Fajr alarm, when on, keeps Fajr: the adhan's alarm never rings Fajr a second time.

enum AdhanAlarmConfig {
    struct Saved: Codable, Equatable {
        /// prayer key → the verified file in Library/Sounds, or the carried one in the bundle.
        var sounds: [String: String]
        var stop: String
        /// The person heard AlarmKit's default tone instead of the muezzin in «جرّب الآن» (add-on 0072-add284): the
        /// notifications then keep their adhan beside the alarm. Absent in what older builds saved.
        var keepSound: Bool?
    }

    static let key = "muslim.adhanAlarm.v1"
    static let signatureKey = "muslim.adhanAlarm.signature"

    static func load() -> Saved {
        guard let d = UserDefaults.standard.data(forKey: key), let s = try? JSONDecoder().decode(Saved.self, from: d) else {
            return Saved(sounds: [:], stop: "إيقاف")
        }
        return s
    }

    static func save(_ s: Saved) {
        if let d = try? JSONEncoder().encode(s) { UserDefaults.standard.set(d, forKey: key) }
    }

    /// A file name of ours in Library/Sounds or carried at the bundle's root, and there now. The alarm's sound is
    /// AlertConfiguration.AlertSound.named(_:) (ActivityKit), whose name is «a file that's in your app's main bundle or
    /// the Library/Sounds folder of your app's data container» (developer.apple.com/documentation/activitykit/
    /// alertconfiguration/alertsound/named(_:)); the full Doha adhan is carried in the bundle (add-on 0072-add251 §1.2,
    /// muslim-adhan-alarm-<prayer>-<sha12>.caf), so it rings with no download and no connection.
    static func present(_ name: String?) -> Bool { whereIs(name) != nil }

    /// A file the app carries in its bundle that a download also left in Library/Sounds under the same name (the same
    /// bytes: the name carries the SHA-256's first 12 digits) goes from Library/Sounds (add-on 0072-add284): AlarmKit
    /// plays a custom sound only from the main bundle and falls back to its default tone for one in Library/Sounds
    /// (Apple Developer Forums 798140), and a notification finds the bundle's copy as well. Returns what went.
    @discardableResult
    static func dedupe() -> [String] {
        guard let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first else { return [] }
        let dir = lib.appendingPathComponent("Sounds")
        guard let names = try? FileManager.default.contentsOfDirectory(atPath: dir.path) else { return [] }
        var gone: [String] = []
        for n in names where n.hasPrefix("muslim-") {
            let ns = n as NSString
            guard Bundle.main.url(forResource: ns.deletingPathExtension, withExtension: ns.pathExtension) != nil else { continue }
            if (try? FileManager.default.removeItem(at: dir.appendingPathComponent(n))) != nil { gone.append(n) }
        }
        if !gone.isEmpty { NSLog("[adhan] dedupe removed %@ from Library/Sounds (carried in the bundle)", gone.joined(separator: ",")) }
        return gone
    }

    /// AlarmKit's view of a sound (add-on 0072-add284 «فحص الأذان»): in the main bundle, its length, and whether it may
    /// ring (bundle, a format the system plays, under 30 s).
    static func clipInfo(_ name: String) -> [String: Any] {
        let ns = name as NSString
        let url = Bundle.main.url(forResource: ns.deletingPathExtension, withExtension: ns.pathExtension)
        var library = false
        if let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first {
            library = FileManager.default.fileExists(atPath: lib.appendingPathComponent("Sounds").appendingPathComponent(name).path)
        }
        var seconds = 0.0
        var formatOK = false
        if let url = url, let f = try? AVAudioFile(forReading: url) {
            seconds = Double(f.length) / f.fileFormat.sampleRate
            formatOK = AlertSoundsPlugin.formats.contains(f.fileFormat.streamDescription.pointee.mFormatID)
        }
        return ["name": name, "bundle": url != nil, "library": library, "seconds": seconds, "ok": url != nil && formatOK && seconds > 0 && seconds < 30]
    }

    /// Where `present` found it: "library" (a verified download wins, as UNNotificationSound looks there first) or "bundle".
    static func whereIs(_ name: String?) -> String? {
        guard let name = name, !name.isEmpty, !name.contains("/") else { return nil }
        if let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first,
           FileManager.default.fileExists(atPath: lib.appendingPathComponent("Sounds").appendingPathComponent(name).path) {
            return "library"
        }
        let ns = name as NSString
        if Bundle.main.url(forResource: ns.deletingPathExtension, withExtension: ns.pathExtension) != nil { return "bundle" }
        return nil
    }
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct AdhanAlarmMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
enum AdhanAlarmScheduler {
    /// `goals`: the goals' alarms set in the same renewal, after the prayers' (add-on 0072-add280); `suhoor`: «منبّه
    /// السحور»'s (Ramadan 1.4.0, SuhoorAlarm.swift), between the two.
    struct Result { var scheduled: Int; var limit: Bool; var error: String?; var goals: GoalAlarmScheduler.Result? = nil; var suhoor: SuhoorAlarmScheduler.Result? = nil }

    static func ours() -> [Alarm] { ((try? AlarmManager.shared.alarms) ?? []).filter { PrayerPlan.isAdhan($0.id) } }

    static func configuration(_ slot: PrayerPlan.PrayerSlot, sound: String, stop: String) -> AlarmManager.AlarmConfiguration<AdhanAlarmMetadata> {
        let alert: AlarmPresentation.Alert
        if #available(iOS 26.1, *) {
            alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: slot.name))
        } else {
            alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: slot.name),
                                            stopButton: AlarmButton(text: LocalizedStringResource(stringLiteral: stop), textColor: .white, systemImageName: "stop.circle"))
        }
        let attrs = AlarmAttributes<AdhanAlarmMetadata>(presentation: AlarmPresentation(alert: alert), metadata: AdhanAlarmMetadata(),
                                                        tintColor: Color(red: 0.118, green: 0.227, blue: 0.420))
        return .alarm(schedule: .fixed(Date(timeIntervalSince1970: slot.at / 1000)), attributes: attrs,
                      stopIntent: AdhanAlarmStoppedIntent(), secondaryIntent: nil, sound: .named(sound))
    }

    /// One renewal at a time, on the one line every change of the alerts takes (AlertSerial, AlertPlan.swift: the page's
    /// plan, the background refresh, an alarm's stop, the Fajr alarm). The goals' alarms (add-on 0072-add280) are set in
    /// it, after the adhan's: one scheduler, the prayers first. AlarmKit's limit has no number (maximumLimitReached;
    /// «There is no set number as a limit», Apple's AlarmKit FAQ, developer.apple.com/forums/thread/797158): when a
    /// prayer's alarm meets it while goals' alarms are set, those go, the prayers' are set again, and no goal alarm is
    /// set this time. Then the prayers' notifications follow the alarms as they now are (AlertPlanner.syncNow), always:
    /// since build 42 every request has its absolute time, so a sync never moves one (Talal 7 Dec, adhan.md (د)).
    /// `sync` is kept for the callers' words; the sync runs either way.
    @MainActor @discardableResult
    static func renew(now: Date = Date(), sync: Bool = true) async -> Result {
        await AlertSerial.run {
            var r = await renewNow(now: now)
            // AlarmKit's limit (Ramadan 1.4.0, r140 spec §1): the goals' alarms go first, then the suhoor's; a prayer's never.
            if r.limit && GoalAlarmScheduler.cancelAll() { r = await renewNow(now: now) }
            if r.limit && SuhoorAlarmScheduler.cancelAll() { r = await renewNow(now: now) }
            // «منبّه السحور» after the adhan's alarms and before the goals': a goal gives way to it at the limit.
            var s = await SuhoorAlarmScheduler.renewNow(now: now, prayersFull: r.limit)
            if s.limit && !r.limit && GoalAlarmScheduler.cancelAll() { s = await SuhoorAlarmScheduler.renewNow(now: now) }
            r.suhoor = s
            r.goals = await GoalAlarmScheduler.renewNow(now: now, prayersFull: r.limit || s.limit)
            await AlertPlanner.syncNow("adhan renew")
            return r
        }
    }

    private static func renewNow(now: Date) async -> Result {
        AdhanAlarmConfig.dedupe()
        let cfg = AdhanAlarmConfig.load()
        // Never chosen here: AlarmKit is not touched at all.
        guard !cfg.sounds.isEmpty || UserDefaults.standard.string(forKey: AdhanAlarmConfig.signatureKey) != nil else {
            return Result(scheduled: 0, limit: false, error: nil)
        }
        let allowed = AlarmManager.shared.authorizationState == .authorized
        let file = PrayerPlan.load()
        if allowed && !cfg.sounds.isEmpty && file == nil { return Result(scheduled: ours().count, limit: false, error: nil) }
        // Only prayers whose file is on the phone; and Fajr stays with the Fajr alarm when that is on.
        let fajrAlarm = FajrAlarmConfig.load().on
        var present: [String: Bool] = [:]
        for (p, f) in cfg.sounds { present[p] = AdhanAlarmConfig.present(f) }
        NSLog("[adhan] alarm renew auth=%@ sounds=%@", FajrAlarmScheduler.authString(AlarmManager.shared.authorizationState),
              cfg.sounds.sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)@\(AdhanAlarmConfig.whereIs($0.value) ?? "none")" }.joined(separator: ","))
        // A clip of «الأذان يُسمع دائمًا» (under 30 s) must be in the bundle: checked at every renewal and logged, so a
        // fallback to AlarmKit's default tone is seen in the log (add-on 0072-add284 §1).
        for (p, f) in cfg.sounds.sorted(by: { $0.key < $1.key }) {
            let i = AdhanAlarmConfig.clipInfo(f)
            if (i["seconds"] as? Double ?? 0) < 30 { NSLog("[adhan] alarm clip %@=%@ bundle=%@ seconds=%.2f ok=%@", p, f, (i["bundle"] as? Bool ?? false) ? "true" : "false", i["seconds"] as? Double ?? 0, (i["ok"] as? Bool ?? false) ? "true" : "false") }
        }
        let prayers = PrayerPlan.adhanPrayers.filter { present[$0] == true && !($0 == "fajr" && fajrAlarm) }
        let nowMs = now.timeIntervalSince1970 * 1000
        let wanted = allowed ? PrayerPlan.prayerSlots(file, prayers: prayers, now: nowMs, days: PrayerPlan.adhanDays(count: prayers.count)) : []
        let signature = PrayerPlan.adhanSignature(sounds: cfg.sounds, present: present, stop: cfg.stop)
        let same = UserDefaults.standard.string(forKey: AdhanAlarmConfig.signatureKey) == signature
        let existing = ours().map { a -> PrayerPlan.Existing in
            var fixed: Double?
            if case .fixed(let d)? = a.schedule { fixed = d.timeIntervalSince1970 * 1000 }
            // one ringing now, or about to, stays through a renewal; but not where its prayer is no longer chosen: its bell was
            // turned off this minute (by what the person chose, not by whether its sound's file is here at this moment)
            let chosen = cfg.sounds[PrayerPlan.adhanPrayer(a.id) ?? ""] != nil
            return PrayerPlan.Existing(id: a.id, at: same ? fixed : nil, due: chosen && PrayerPlan.isDue(fixed: fixed, alerting: a.state == .alerting, now: nowMs))
        }
        let diff = PrayerPlan.reconcileAdhan(existing: existing, wanted: wanted, keepDue: allowed && !prayers.isEmpty)
        for id in diff.cancel { try? AlarmManager.shared.cancel(id: id) }
        var scheduled = existing.count - diff.cancel.count
        var limit = false
        var failure: String?
        var added: [PrayerPlan.PrayerSlot] = []
        for slot in diff.add {
            guard let id = PrayerPlan.adhanID(day: slot.day, prayer: slot.prayer), let sound = cfg.sounds[slot.prayer] else { continue }
            do {
                _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration(slot, sound: sound, stop: cfg.stop))
                scheduled += 1
                added.append(slot)
            } catch AlarmManager.AlarmError.maximumLimitReached {
                limit = true
                break
            } catch {
                failure = "failed"
                break
            }
        }
        UserDefaults.standard.set(signature, forKey: AdhanAlarmConfig.signatureKey)
        // The log (point 7): each alarm set, its prayer's time and when it was set.
        if !added.isEmpty || !diff.cancel.isEmpty {
            AlertLogStore.edit { log, t in
                for slot in added {
                    guard let id = PrayerPlan.adhanID(day: slot.day, prayer: slot.prayer) else { continue }
                    AlertPlanCore.planned(&log, id: id.uuidString, kind: slot.prayer, day: slot.day, type: "alarm", at: slot.at, audible: true, now: t)
                }
                AlertPlanCore.event(&log, "adhan alarms set=\(added.count) cancelled=\(diff.cancel.count) limit=\(limit) error=\(failure ?? "-")", now: t)
            }
        }
        return Result(scheduled: scheduled, limit: limit, error: failure)
    }
}

// «No adhan twice» (add-on 0072-add284, Talal 4 Dec 18:43: «إن رنّ المنبّه لا يُسمع الإشعار فوقه»): the prayers'
// notifications follow the alarms in AlertPlanner.syncNow (AlertPlan.swift, AlertPlanCore.swift), at the end of every
// renewal. Build 41's syncNotifications read each request's time from UNTimeIntervalNotificationTrigger.nextTriggerDate()
// («now + interval») and re-added it with that wait: every sync after the plan moved the prayer later by the time since
// the plan and gave it its adhan back beside the alarm (the Fajr adhan at 6:29 for 5:22, Talal 7 Dec). Gone.

/// «جرّب الآن» (add-on 0072-add284 §1): one alarm `seconds` ahead with the clip a prayer's alarm rings, under an id of its
/// own (not «MUSLIM AD…»), so the prayers' renewal never touches it; it is gone once it has rung or been stopped.
@available(iOS 26.0, *)
enum AdhanAlarmTest {
    static func run(sound: String, seconds: Double, title: String, stop: String) async -> String? {
        guard AlarmManager.shared.authorizationState == .authorized else { return "denied" }
        let slot = PrayerPlan.PrayerSlot(day: "2031-01-01", prayer: "dhuhr", at: (Date().timeIntervalSince1970 + seconds) * 1000, name: title)
        do {
            _ = try await AlarmManager.shared.schedule(id: UUID(), configuration: AdhanAlarmScheduler.configuration(slot, sound: sound, stop: stop))
            let i = AdhanAlarmConfig.clipInfo(sound)
            NSLog("[adhan] alarm test in %.0fs sound=%@ bundle=%@ seconds=%.2f ok=%@", seconds, sound, (i["bundle"] as? Bool ?? false) ? "true" : "false", i["seconds"] as? Double ?? 0, (i["ok"] as? Bool ?? false) ? "true" : "false")
            return nil
        } catch {
            NSLog("[adhan] alarm test failed %@", "\(error)")
            return "failed"
        }
    }
}

/// Runs when an adhan's alarm is stopped, in the app's process: the days ahead are set again.
@available(iOS 26.0, *)
struct AdhanAlarmStoppedIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = LocalizedStringResource("alarm.stopped.title", table: "Countdown")
    static let isDiscoverable: Bool = false
    static let openAppWhenRun: Bool = false

    init() {}

    func perform() async throws -> some IntentResult {
        AlertLogStore.event("adhan alarm stopped (stop intent)")
        SuhoorPlanCore.noteStop()  // the rating's quiet after an alarm (Ramadan 1.4.0, review-rules.ts)
        await AdhanAlarmScheduler.renew()
        return .result()
    }
}

#if DEBUG
/// The device test of add163 §٣.1 («هل يُعزف الملف الطويل كاملًا؟»), in a Debug build with MUSLIM_ADHAN_PROBE=<file in
/// Library/Sounds> in the launch environment: one alarm 20 seconds ahead with that file, and what AlarmKit says of it
/// (authorization, the schedule's answer, the alarm's states as they change, with times) into Documents/adhan-probe.json.
/// The ear is the only judge of the sound itself; the states say when the alert began and whether it is still alerting.
@available(iOS 26.0, *)
enum AdhanAlarmProbe {
    static func run(sound: String) async {
        var out: [String: Any] = ["sound": sound, "present": AdhanAlarmConfig.present(sound), "where": AdhanAlarmConfig.whereIs(sound) ?? "none"]
        NSLog("[adhan] probe sound=%@ present=%@ where=%@ auth=%@", sound, AdhanAlarmConfig.present(sound) ? "true" : "false",
              AdhanAlarmConfig.whereIs(sound) ?? "none", FajrAlarmScheduler.authString(AlarmManager.shared.authorizationState))
        let start = Date()
        if AlarmManager.shared.authorizationState == .notDetermined {
            out["requested"] = FajrAlarmScheduler.authString(await FajrAlarmScheduler.requestAuthorization())
        }
        out["auth"] = FajrAlarmScheduler.authString(AlarmManager.shared.authorizationState)
        var states: [[String: Any]] = []
        if AlarmManager.shared.authorizationState == .authorized {
            let slot = PrayerPlan.PrayerSlot(day: "2031-01-01", prayer: "asr", at: (Date().timeIntervalSince1970 + 20) * 1000, name: "probe")
            let id = UUID()
            do {
                _ = try await AlarmManager.shared.schedule(id: id, configuration: AdhanAlarmScheduler.configuration(slot, sound: sound, stop: "stop"))
                out["scheduled"] = true
                var last = ""
                let until = Date().addingTimeInterval(240)
                while Date() < until {
                    let a = ((try? AlarmManager.shared.alarms) ?? []).first { $0.id == id }
                    let s = a.map { String(describing: $0.state) } ?? "gone"
                    if s != last {
                        states.append(["t": Date().timeIntervalSince(start), "state": s])
                        last = s
                    }
                    if s == "gone" { break }
                    try? await Task.sleep(nanoseconds: 500_000_000)
                }
                try? AlarmManager.shared.cancel(id: id)
            } catch {
                out["scheduled"] = String(describing: error)
            }
        }
        out["states"] = states
        if let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first,
           let d = try? JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys]) {
            try? d.write(to: dir.appendingPathComponent("adhan-probe.json"))
        }
    }
}
#endif
#endif
