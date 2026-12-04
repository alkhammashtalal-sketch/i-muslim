import SwiftUI
import WatchConnectivity
import WidgetKit
#if DEBUG
import UserNotifications
#endif

// «مسلم» on the Apple Watch (add-on 0072-add278 §2; Talal 3 Dec 09:43), and its premium screens from 1.3.4 (add-on
// 0072-add282: HomeScreen.swift, NamesScreen.swift). It receives the iPhone app's slice of the
// times over WatchConnectivity (App/WatchSync.swift on the iPhone), keeps it in the watch's App Group for the
// complications (MuslimWatchWidgets) and asks WidgetKit to draw them again: «The watchOS app persists the data it
// receives to the shared UserDefaults, and calls reloadTimelines(ofKind:)» (apple-docs.md e). Nothing is computed here,
// no network.

final class Receiver: NSObject, ObservableObject, WCSessionDelegate {
    @Published var data: Data?

    override init() {
        super.init()
        data = WatchSlice.load()
        #if DEBUG
        // The simulator's pictures (web/scripts/watch-sim-shots.sh): a widgets.json the app's own code wrote, cut by the
        // iPhone's own cut (WatchSlice.make), as if the iPhone had sent it.
        if let path = ProcessInfo.processInfo.environment["MUSLIM_WATCH_DEMO"],
           let d = WatchSlice.make(from: FileManager.default.contents(atPath: path), now: Date().timeIntervalSince1970 * 1000) {
            keep(d)
        }
        #endif
        if WCSession.isSupported() {
            WCSession.default.delegate = self
            WCSession.default.activate()
        }
    }

    private func keep(_ slice: Data) {
        guard WatchSlice.read(slice) != nil else { return }
        _ = WatchSlice.save(slice)
        WidgetCenter.shared.reloadAllTimelines()
        DispatchQueue.main.async { self.data = slice }
    }

    private func take(_ dict: [String: Any]) {
        if let slice = dict["slice"] as? Data { keep(slice) }
    }

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        // What the iPhone last sent while this app was not running.
        if activationState == .activated, !session.receivedApplicationContext.isEmpty { take(session.receivedApplicationContext) }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) { take(applicationContext) }

    /// transferCurrentComplicationUserInfo arrives here.
    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) { take(userInfo) }
}

@main
struct MuslimWatchApp: App {
    @StateObject private var receiver = Receiver()

    init() {
        #if DEBUG
        DebugNotifications.install()
        #endif
    }

    var body: some Scene {
        WindowGroup {
            #if DEBUG
            if let g = ProcessInfo.processInfo.environment["MUSLIM_WATCH_GALLERY"] {
                if g.hasPrefix("premium-") { PremiumGallery(which: g, data: receiver.data) } else { GalleryScreen(which: g, data: receiver.data) }
            } else if let s = ProcessInfo.processInfo.environment["MUSLIM_WATCH_SCREEN"] {
                DebugScreen(which: s, data: receiver.data)
            } else {
                PremiumRoot(data: receiver.data)
            }
            #else
            // add-on 0072-add282: «مسار الشمس» first; 1.3.3's screen stays as the look «بسيط»
            PremiumRoot(data: receiver.data)
            #endif
        }
    }
}

#if DEBUG
/// The simulator's picture of a prayer notification with its two buttons (watch-sim-shots.sh pushes one with
/// `xcrun simctl push`). On a real watch the iPhone's notification is forwarded with the iPhone app's own category
/// (apple-docs.md a); this copy of it exists only in the debug build, for the picture.
final class DebugNotifications: NSObject, UNUserNotificationCenterDelegate {
    static let shared = DebugNotifications()
    static func install() {
        guard let words = ProcessInfo.processInfo.environment["MUSLIM_WATCH_ACTIONS"]?.components(separatedBy: "|"), words.count == 2 else { return }
        let c = UNUserNotificationCenter.current()
        let prayed = UNNotificationAction(identifier: "muslim.prayed", title: words[0], options: [])
        let snooze = UNNotificationAction(identifier: "muslim.snooze", title: words[1], options: [])
        c.setNotificationCategories([UNNotificationCategory(identifier: "muslim-prayer", actions: [prayed, snooze], intentIdentifiers: [], options: [])])
        c.delegate = shared
        c.requestAuthorization(options: [.alert, .sound]) { _, _ in }
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])
    }
}
#endif
