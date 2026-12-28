import Capacitor
import CoreLocation
import UIKit

// The iPhone's question for the location, asked at once (28 December 2026). @capacitor/geolocation asks it from the
// background queue (GeolocationPlugin.swift requestLocationAuthorisation: DispatchQueue.global(qos: .background)), whose turn
// may be minutes away: on a busy iPhone simulator the question came 103 seconds after «موافق», and once not in four minutes,
// the first opening standing at «1 of 2» meanwhile. Here it is asked on the main thread, as a person who pressed waits for it.
// It only asks and tells the answer; the place itself is read by @capacitor/geolocation as before. Registered in
// AppViewController; used by web/src/native/place-ask.ts.
@objc(PlaceAskPlugin)
public class PlaceAskPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "PlaceAskPlugin"
    public let jsName = "PlaceAsk"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "ask", returnType: CAPPluginReturnPromise)
    ]
    private var manager: CLLocationManager?
    private var waiting: [CAPPluginCall] = []

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(active), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    /** { state: "granted" | "denied" | "prompt" }: the phone's answer, asked for only if it has none yet; "prompt": its
     *  question was closed with no answer. */
    @objc func ask(_ call: CAPPluginCall) {
        // off for the whole phone: the system would open its own «turn it on» and never answer (it may block: not on the main thread)
        DispatchQueue.global(qos: .userInitiated).async {
            let on = CLLocationManager.locationServicesEnabled()
            DispatchQueue.main.async {
                let m = self.manager ?? CLLocationManager()
                self.manager = m
                guard on, m.authorizationStatus == .notDetermined else {
                    call.resolve(["state": on ? Self.word(m.authorizationStatus) : "denied"])
                    return
                }
                self.waiting.append(call)
                m.delegate = self
                m.requestWhenInUseAuthorization()
            }
        }
    }

    // (called once as the delegate is set too, with no answer yet)
    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined { answer(manager.authorizationStatus) }
    }

    // The app in front again and nothing over it, and still no answer: the question was closed without one.
    @objc private func active() {
        guard !waiting.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            guard let m = self.manager, UIApplication.shared.applicationState == .active else { return }
            self.answer(m.authorizationStatus)
        }
    }

    private func answer(_ status: CLAuthorizationStatus) {
        let calls = waiting
        waiting = []
        for c in calls { c.resolve(["state": Self.word(status)]) }
    }

    private static func word(_ status: CLAuthorizationStatus) -> String {
        switch status {
        case .authorizedWhenInUse, .authorizedAlways: return "granted"
        case .notDetermined: return "prompt"
        default: return "denied"
        }
    }
}
