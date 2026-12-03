import Capacitor
import Foundation
import WidgetKit

// The bridge between the app and its widgets (reply 0046): the app computes the widgets' data
// (web/src/native/widget-data.ts) and writes it here into the App Group shared with the extension MuslimWidgets, then
// asks WidgetKit to read it again; the app reads it back to learn what the tasbih widget counted. The file stays on the
// phone. Registered in AppViewController; used by web/src/native/widget-data.ts.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "adhkarOrder", returnType: CAPPluginReturnPromise)
    ]
    static let group = "group.com.alkhammashtalal.imuslim"
    static let file = "widgets.json"

    /// The clock, the time zone or the day changed (MuslimBackground.timeChanged; add-on 0072-add163 §٥, idea #2): the
    /// page plans its notifications and writes the widgets' data again (web/src/native/time-watch.ts), as on Android.
    private var clock: NSObjectProtocol?

    override public func load() {
        clock = NotificationCenter.default.addObserver(forName: MuslimBackground.timeChangedNotification, object: nil, queue: .main) { [weak self] _ in
            self?.bridge?.triggerWindowJSEvent(eventName: "muslim:timechange")
        }
    }

    deinit {
        if let c = clock { NotificationCenter.default.removeObserver(c) }
    }

    private var url: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.group)?.appendingPathComponent(Self.file)
    }

    @objc func write(_ call: CAPPluginCall) {
        guard let json = call.getString("json"), let data = json.data(using: .utf8) else {
            call.reject("no_json")
            return
        }
        guard let url = url else {
            call.reject("no_group")
            return
        }
        do {
            try data.write(to: url, options: .atomic)
        } catch {
            call.reject("write_failed")
            return
        }
        if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
        // The «سبّح» control's title carries the count (iOS 18, add-on 0072-add19 §2).
        if #available(iOS 18.0, *) { ControlCenter.shared.reloadAllControls() }
        // New times: the Fajr alarms follow them at once (add-on 0072-add34 §ب6; MuslimBackground.swift).
        MuslimBackground.dataChanged()
        // And the Apple Watch's copy of the times (add-on 0072-add278 §2; WatchSync.swift).
        WatchSync.shared.send()
        call.resolve()
    }

    @objc func read(_ call: CAPPluginCall) {
        guard let url = url, let data = try? Data(contentsOf: url), let json = String(data: data, encoding: .utf8) else {
            call.resolve(["json": NSNull()])
            return
        }
        call.resolve(["json": json])
    }

    /// The order of the adhkar categories the reader set in the widget's settings (add-on 0072-add247 §1.4; the
    /// extension's AdhkarOrderShare), «travel,sleep,…», or null before any was set.
    @objc func adhkarOrder(_ call: CAPPluginCall) {
        let v = UserDefaults(suiteName: Self.group)?.string(forKey: "adhkarWidget.order")
        call.resolve(["order": v ?? NSNull()])
    }
}
