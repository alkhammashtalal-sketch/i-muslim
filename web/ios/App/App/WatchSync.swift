import Foundation
import WatchConnectivity

// The iPhone's side of the Apple Watch's times (add-on 0072-add278 §2): the slice of the widgets' file
// (Shared/WatchSlice.swift) sent to the watch app with WatchConnectivity, whenever the app writes that file
// (WidgetBridgePlugin.write) and when the session starts. What Apple documents (apple-docs.md e):
//   - updateApplicationContext «overwrites the context data currently existing in the pipeline»: the watch gets the
//     latest slice the next time it can, and only that;
//   - transferCurrentComplicationUserInfo wakes the watch app for an active complication, «50 transfers of this kind
//     per day»: used only when the slice changed (a new day, place, method or language), never for the same bytes.
// Nothing leaves the two devices; no server.

final class WatchSync: NSObject, WCSessionDelegate {
    static let shared = WatchSync()
    private static let sentKey = "muslim.watch.sent.v1"
    private static let complicationKey = "muslim.watch.complication.v1"
    private let queue = DispatchQueue(label: "muslim.watch.sync")

    /// AppDelegate: the session, once; its activation then sends the current slice.
    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// The widgets' file changed (or the session is ready): send its slice if the watch app is there and it changed.
    func send() {
        queue.async { self.sendNow() }
    }

    private func sendNow() {
        guard WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
        let file = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: WatchSlice.group)?.appendingPathComponent("widgets.json")
        guard let url = file, let slice = WatchSlice.make(from: try? Data(contentsOf: url), now: Date().timeIntervalSince1970 * 1000) else { return }
        let d = UserDefaults.standard
        let sum = Self.digest(slice)
        if d.string(forKey: Self.sentKey) != sum || s.applicationContext["slice"] == nil {
            do {
                try s.updateApplicationContext(["v": WatchSlice.version, "slice": slice])
                d.set(sum, forKey: Self.sentKey)
            } catch {
                return
            }
        }
        if s.isComplicationEnabled, d.string(forKey: Self.complicationKey) != sum, s.remainingComplicationUserInfoTransfers > 0 {
            s.transferCurrentComplicationUserInfo(["v": WatchSlice.version, "slice": slice])
            d.set(sum, forKey: Self.complicationKey)
        }
    }

    /// A short fingerprint of the bytes (not a security measure: only «did it change»).
    static func digest(_ data: Data) -> String {
        var h: UInt64 = 0xcbf29ce484222325
        for b in data { h = (h ^ UInt64(b)) &* 0x100000001b3 }
        return "\(data.count)-\(String(h, radix: 16))"
    }

    // MARK: - WCSessionDelegate

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        if activationState == .activated { send() }
    }

    func sessionWatchStateDidChange(_ session: WCSession) {
        // The watch app installed, or another watch paired: what it has may be nothing.
        UserDefaults.standard.removeObject(forKey: Self.sentKey)
        UserDefaults.standard.removeObject(forKey: Self.complicationKey)
        send()
    }

    func sessionDidBecomeInactive(_ session: WCSession) {}

    func sessionDidDeactivate(_ session: WCSession) {
        // Apple: after a switch to another watch, activate again for the new one.
        session.activate()
    }
}
