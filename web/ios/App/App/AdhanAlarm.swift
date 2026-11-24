import AppIntents
import Foundation
import SwiftUI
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
//     background refresh, and every stop (AdhanAlarmStoppedIntent runs in the app's process);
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
    struct Result { var scheduled: Int; var limit: Bool; var error: String? }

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

    @MainActor private static var tail: Task<Result, Never>?

    /// One renewal at a time, as FajrAlarmScheduler.renew.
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

    private static func renewNow(now: Date) async -> Result {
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
        let prayers = PrayerPlan.adhanPrayers.filter { present[$0] == true && !($0 == "fajr" && fajrAlarm) }
        let nowMs = now.timeIntervalSince1970 * 1000
        let wanted = allowed ? PrayerPlan.prayerSlots(file, prayers: prayers, now: nowMs, days: PrayerPlan.adhanDays(count: prayers.count)) : []
        let signature = PrayerPlan.adhanSignature(sounds: cfg.sounds, present: present, stop: cfg.stop)
        let same = UserDefaults.standard.string(forKey: AdhanAlarmConfig.signatureKey) == signature
        let existing = ours().map { a -> PrayerPlan.Existing in
            var fixed: Double?
            if case .fixed(let d)? = a.schedule { fixed = d.timeIntervalSince1970 * 1000 }
            return PrayerPlan.Existing(id: a.id, at: same ? fixed : nil, due: PrayerPlan.isDue(fixed: fixed, alerting: a.state == .alerting, now: nowMs))
        }
        let diff = PrayerPlan.reconcileAdhan(existing: existing, wanted: wanted, keepDue: allowed && !prayers.isEmpty)
        for id in diff.cancel { try? AlarmManager.shared.cancel(id: id) }
        var scheduled = existing.count - diff.cancel.count
        var limit = false
        var failure: String?
        for slot in diff.add {
            guard let id = PrayerPlan.adhanID(day: slot.day, prayer: slot.prayer), let sound = cfg.sounds[slot.prayer] else { continue }
            do {
                _ = try await AlarmManager.shared.schedule(id: id, configuration: configuration(slot, sound: sound, stop: cfg.stop))
                scheduled += 1
            } catch AlarmManager.AlarmError.maximumLimitReached {
                limit = true
                break
            } catch {
                failure = "failed"
                break
            }
        }
        UserDefaults.standard.set(signature, forKey: AdhanAlarmConfig.signatureKey)
        return Result(scheduled: scheduled, limit: limit, error: failure)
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
