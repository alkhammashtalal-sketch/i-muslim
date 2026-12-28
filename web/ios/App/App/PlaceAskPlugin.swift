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
     *  question was closed with no answer, or never came. */
    @objc func ask(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.waiting.append(call)
            // nothing on the glass half a minute on: no page of the app may wait for it for good
            self.close([call], after: 30)
            // (whether it is on for the whole phone may take its time to be told: not on the main thread)
            DispatchQueue.global(qos: .userInitiated).async {
                let on = CLLocationManager.locationServicesEnabled()
                DispatchQueue.main.async { self.request(on) }
            }
        }
    }

    private func request(_ on: Bool) {
        // (told to go on without it meanwhile: no question of the phone's comes over what the app went on to)
        guard !waiting.isEmpty else { return }
        let m = manager ?? CLLocationManager()
        manager = m
        // off for the whole phone: the system would open its own «turn it on» and never answer
        guard on else { return answer(waiting, "denied") }
        guard m.authorizationStatus == .notDetermined else { return answer(waiting, Self.word(m.authorizationStatus)) }
        m.delegate = self
        m.requestWhenInUseAuthorization()
    }

    // (called once as the delegate is set too, with no answer yet)
    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined { answer(waiting, Self.word(manager.authorizationStatus)) }
    }

    // The app in front again: the person answered, and the phone tells it in a moment, or the question was closed without one.
    @objc private func active() {
        close(waiting, after: 5)
    }

    /** Those of `calls` still waiting then are told what the phone says, unless something stands over the app: its question does. */
    private func close(_ calls: [CAPPluginCall], after seconds: Double) {
        guard !calls.isEmpty else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) {
            guard UIApplication.shared.applicationState == .active else { return }
            self.answer(calls, Self.word(self.manager?.authorizationStatus ?? .notDetermined))
        }
    }

    private func answer(_ calls: [CAPPluginCall], _ state: String) {
        for c in calls where waiting.contains(where: { $0 === c }) {
            waiting.removeAll { $0 === c }
            c.resolve(["state": state])
        }
    }

    private static func word(_ status: CLAuthorizationStatus) -> String {
        switch status {
        case .authorizedWhenInUse, .authorizedAlways: return "granted"
        case .notDetermined: return "prompt"
        default: return "denied"
        }
    }
}
