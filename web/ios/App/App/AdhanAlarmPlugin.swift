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
    ]

    @objc func available(_ call: CAPPluginCall) {
        #if canImport(AlarmKit)
        if #available(iOS 26.0, *) {
            let auth = AlarmManager.shared.authorizationState
            call.resolve(["supported": true, "auth": FajrAlarmScheduler.authString(auth),
                          "scheduled": auth == .authorized ? AdhanAlarmScheduler.ours().count : 0])
            return
        }
        #endif
        call.resolve(["supported": false, "auth": "notDetermined", "scheduled": 0])
    }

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
