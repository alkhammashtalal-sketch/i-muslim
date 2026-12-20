import Capacitor
import Foundation
#if canImport(AlarmKit)
import AlarmKit
#endif

// «الأذان كاملًا» (web/src/native/adhan-alarm-ios.ts): iOS 26 and later only. `configure` takes the prayers whose full
// adhan the alarm rings, with their verified files; with `ask` (the person's tap) it asks the system once when it has
// not been answered yet, never otherwise. The alarms themselves: AdhanAlarm.swift. Registered in AppViewController.
@objc(AdhanAlarmPlugin)
public class AdhanAlarmPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AdhanAlarmPlugin"
    public let jsName = "AdhanAlarm"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "check", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "test", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authorize", returnType: CAPPluginReturnPromise),
    ]

    static let soundName = "^[A-Za-z0-9._-]+\\.(caf|wav|aiff?)$"

    /// «فحص الأذان» (add-on 0072-add284): each name as AlarmKit would take it (AdhanAlarmConfig.clipInfo).
    @objc func check(_ call: CAPPluginCall) {
        let names = (call.getArray("sounds", String.self) ?? []).filter { $0.range(of: Self.soundName, options: .regularExpression) != nil }
        call.resolve(["items": names.prefix(20).map { AdhanAlarmConfig.clipInfo($0) }])
    }

    /// «اسمح بمنبّه الأذان»: the person's tap asks the system once; the answer either way.
    @objc func authorize(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            Task {
                var auth = AlarmManager.shared.authorizationState
                if auth == .notDetermined { auth = await FajrAlarmScheduler.requestAuthorization() }
                call.resolve(["auth": FajrAlarmScheduler.authString(auth)])
            }
            return
        }
        #endif
        call.resolve(["auth": "notDetermined"])
    }

    /// «جرّب الآن»: one alarm with the prayer's clip (AdhanAlarmTest), after asking when `ask` and not answered yet.
    @objc func test(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            guard let sound = call.getString("sound"), sound.range(of: Self.soundName, options: .regularExpression) != nil else {
                call.resolve(["ok": false, "error": "input"])
                return
            }
            let seconds = min(60, max(5, call.getDouble("seconds") ?? 10))
            let title = call.getString("title") ?? ""
            let stop = call.getString("stop") ?? "إيقاف"
            let ask = call.getBool("ask") ?? false
            Task {
                if ask && AlarmManager.shared.authorizationState == .notDetermined { _ = await FajrAlarmScheduler.requestAuthorization() }
                let err = await AlertSerial.run { await AdhanAlarmTest.run(sound: sound, seconds: seconds, title: title, stop: stop) }
                call.resolve(["ok": err == nil, "error": err ?? ""])
            }
            return
        }
        #endif
        call.resolve(["ok": false, "error": "unsupported"])
    }

    @objc func available(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            let auth = AlarmManager.shared.authorizationState
            call.resolve(["supported": true, "auth": FajrAlarmScheduler.authString(auth),
                          "scheduled": auth == .authorized ? AdhanAlarmScheduler.ours().count : 0,
                          "alarms": auth == .authorized ? Self.held() : []])
            return
        }
        #endif
        call.resolve(["supported": false, "auth": "notDetermined", "scheduled": 0])
    }

    #if canImport(AlarmKit)
    /// «الأذان القادم» in «فحص الأذان» (Talal 20 Dec 16:00, relay/w1/talal-1220-adhan.md): the prayers' alarms as the
    /// system holds them (each fixed date in ms and its prayer), the adhan's and the Fajr alarm's, the soonest ten.
    @available(iOS 26.0, *)
    static func held(now: Date = Date()) -> [[String: Any]] {
        var out: [(at: Double, prayer: String)] = []
        for a in AdhanAlarmScheduler.ours() {
            if case .fixed(let d)? = a.schedule, d > now, let p = PrayerPlan.adhanPrayer(a.id) { out.append((d.timeIntervalSince1970 * 1000, p)) }
        }
        for a in FajrAlarmScheduler.ours() {
            if case .fixed(let d)? = a.schedule, d > now { out.append((d.timeIntervalSince1970 * 1000, "fajr")) }
        }
        return out.sorted { $0.at < $1.at }.prefix(10).map { ["at": $0.at, "prayer": $0.prayer] }
    }
    #endif

    @objc func configure(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            var sounds: [String: String] = [:]
            for item in call.getArray("prayers", JSObject.self) ?? [] {
                guard let p = item["prayer"] as? String, PrayerPlan.adhanPrayers.contains(p),
                      let f = item["sound"] as? String, f.range(of: "^[A-Za-z0-9._-]+\\.(caf|wav|aiff?)$", options: .regularExpression) != nil
                else { continue }
                sounds[p] = f
            }
            var cfg = AdhanAlarmConfig.load()
            cfg.sounds = sounds
            if let stop = call.getString("stop"), !stop.isEmpty { cfg.stop = stop }
            if let keep = call.getBool("keepSound") { cfg.keepSound = keep }
            let ask = call.getBool("ask") ?? false
            let chosen = cfg
            Task {
                var auth = AlarmManager.shared.authorizationState
                if ask && !chosen.sounds.isEmpty && auth == .notDetermined { auth = await FajrAlarmScheduler.requestAuthorization() }
                AdhanAlarmConfig.save(chosen)
                let r = await AdhanAlarmScheduler.renew()
                MuslimBackground.schedule()
                if !chosen.sounds.isEmpty && auth != .authorized {
                    call.resolve(["ok": false, "error": auth == .denied ? "denied" : "notDetermined", "scheduled": r.scheduled])
                } else {
                    call.resolve(["ok": r.error == nil, "error": r.error ?? (r.limit ? "limit" : ""), "scheduled": r.scheduled])
                }
            }
            return
        }
        #endif
        call.resolve(["ok": false, "error": "unsupported", "scheduled": 0])
    }
}
