import UIKit
import Capacitor
import WebKit

// The app's view controller: Capacitor's own, through its documented subclass point (capacitorjs.com/docs/ios/viewcontroller;
// SceneDelegate makes it the window's root). One change: until the first page paints, the web view shows the launch screen's sky
// (the colour LaunchSky: #9fc0e8, and #040a1c in dark mode) instead of the system's white or black, so nothing flashes
// between the launch screen and the app (CLAUDE.md §11, السكينة).
class AppViewController: CAPBridgeViewController {
    // The launch has no status bar (Info.plist UIStatusBarHidden, 0072-add7 §3.5), which Capacitor reads as it loads this
    // view. But its own SystemBars plugin then asks to show the bar as it loads (its "hidden" setting, false), on the main
    // queue, before the page is drawn: on the iPhone SE the launch screen kept by @capacitor/splash-screen was then laid
    // out under a 20 pt bar and moved up when the welcome page hid it. That one request, queued during the load, is not
    // followed; the page's own requests come later and are (web/src/native/status-bar.ts, Welcome.tsx).
    private var holdHidden = false

    override func setStatusBarVisible(_ isStatusBarVisible: Bool) {
        if holdHidden && isStatusBarVisible { return }
        super.setStatusBarVisible(isStatusBarVisible)
    }

    // The clock's ink is the page's to say, always light or dark by name (web/src/native/status-bar.ts). The status bar's plugin
    // asks for «default» of its own at every appearance of this view (after the launch, after a full-screen page of the phone's),
    // which would draw the clock black over the night until the page's next word: not followed.
    override func setStatusBarStyle(_ statusBarStyle: UIStatusBarStyle) {
        if statusBarStyle == .default { return }
        super.setStatusBarStyle(statusBarStyle)
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        if Bundle.main.object(forInfoDictionaryKey: "UIStatusBarHidden") as? Bool == true {
            holdHidden = true
            // After the requests the plugins queued as they loaded (the main queue runs in order).
            DispatchQueue.main.async { [weak self] in self?.holdHidden = false }
        }
        let sky = UIColor(named: "LaunchSky") ?? .systemBackground
        // Transparent until the page paints, so the sky shows through (an opaque web view draws white first).
        webView?.isOpaque = false
        webView?.backgroundColor = sky
        webView?.scrollView.backgroundColor = sky
        webView?.underPageBackgroundColor = sky
        // The launch too (21 Dec, relay/w1/0072-review-queue/launch-fade-1221): the launch screen under the splash's own.
        launchCover()
        // The app's own plugin: the phone's heading for the qibla (reply 0043 د; QiblaHeadingPlugin.swift).
        bridge?.registerPluginInstance(QiblaHeadingPlugin())
        // And the question for the location, asked at once (28 December 2026; PlaceAskPlugin.swift).
        bridge?.registerPluginInstance(PlaceAskPlugin())
        // And mosques around from Apple Maps on the device (reply 0043 ج; MosqueSearchPlugin.swift).
        bridge?.registerPluginInstance(MosqueSearchPlugin())
        // And the widgets' data in the App Group (reply 0046; WidgetBridgePlugin.swift).
        bridge?.registerPluginInstance(WidgetBridgePlugin())
        // And the downloaded recitations' folder, out of the backup (reply 0056 أ; RecitationStorePlugin.swift).
        bridge?.registerPluginInstance(RecitationStorePlugin())
        // And iOS's «Reduce Transparency», which the web view cannot query (add-on 0071-add16; AccessibilityPrefsPlugin.swift).
        bridge?.registerPluginInstance(AccessibilityPrefsPlugin())
        // And «أضف إلى تقويم الجهاز», write-only, never reading the calendar (reply 0062; DeviceCalendarPlugin.swift).
        bridge?.registerPluginInstance(DeviceCalendarPlugin())
        // And the alerts' sounds from our server into Library/Sounds (add-on 0072-add20 §1; AlertSoundsPlugin.swift).
        bridge?.registerPluginInstance(AlertSoundsPlugin())
        // And «جلسة تسبيح بعد الصلاة» on the Lock Screen (add-on 0072-add19 §3; TasbihSessionPlugin.swift).
        bridge?.registerPluginInstance(TasbihSessionPlugin())
        // And «احفظ الكل» of «اصنع كروت», add-only to Photos (add-on 0072-add30 §1; PhotoSavePlugin.swift).
        bridge?.registerPluginInstance(PhotoSavePlugin())
        // And «حفظ فيديو» of «شارك العلم»: the fan as a video, AVAssetWriter, to Photos add-only (add-on 0072-add169 §٢;
        // CardsVideoPlugin.swift, CardsVideoWriter.swift).
        bridge?.registerPluginInstance(CardsVideoPlugin())
        // And «أيقونة التطبيق», the Home Screen icon chosen in the settings (add-on 0072-add31 §2; AppIconPlugin.swift).
        bridge?.registerPluginInstance(AppIconPlugin())
        // And the copy of the person's data in their own iCloud (add-on 0072-add34 §ب2; CloudStorePlugin.swift).
        bridge?.registerPluginInstance(CloudStorePlugin())
        // And the Ramadan countdown on the Lock Screen (add-on 0072-add34 §ب8; FastingCountdownPlugin.swift).
        bridge?.registerPluginInstance(FastingCountdownPlugin())
        // And the goals' reminders: «تم» and «ذكّرني», the days ahead, the goals' alarms (add-on 0072-add280; GoalReminders.swift).
        bridge?.registerPluginInstance(GoalRemindersPlugin())
        // And «منبّه الفجر» (iOS 26, AlarmKit) and «عدّاد الصلاة القادمة» (add-on 0072-add34 §ب6, §ب7).
        bridge?.registerPluginInstance(FajrAlarmPlugin())
        // «منبّه السحور» (Ramadan 1.4.0; SuhoorAlarm.swift).
        bridge?.registerPluginInstance(SuhoorAlarmPlugin())
        bridge?.registerPluginInstance(PrayerCountdownPlugin())
        // And «الأذان كاملًا» for the five prayers (iOS 26, AlarmKit; add-on 0072-add163 §٣.1, AdhanAlarmPlugin.swift).
        bridge?.registerPluginInstance(AdhanAlarmPlugin())
        // And the plan of every notification with its absolute time, one serial line and the alert log (Talal 7 Dec,
        // relay/w1/topics/adhan.md (د); AlertPlan.swift).
        bridge?.registerPluginInstance(AlertPlanPlugin())
        // And the suras', the adhkar's and the pages' titles in the phone's search (QUEUE 24 Dec 11:43 item 3;
        // TitleIndexPlugin.swift).
        bridge?.registerPluginInstance(TitleIndexPlugin())
        // And «ترجمة فورية», Apple's on-device translation (iOS 18; add-ons 0072-add242 §2, add243 §2;
        // OnDeviceTranslationPlugin.swift).
        bridge?.registerPluginInstance(OnDeviceTranslationPlugin())
        // And the prayer notifications' two buttons (add-on 0072-add278 §1; PrayerActions.swift): their words from the
        // page, the marks back to it; and the app's delegate in front of Capacitor's router, which the bridge just set.
        bridge?.registerPluginInstance(PrayerActionsPlugin())
        PrayerActions.takeOver(from: bridge?.notificationRouter)
        // After the first page: the page's own colour behind it while the app is away (add-on 0072-add252 §2, below).
        let centre = NotificationCenter.default
        centre.addObserver(self, selector: #selector(pageColourBehind), name: UIScene.willDeactivateNotification, object: nil)
        centre.addObserver(self, selector: #selector(launchSkyBack), name: UIScene.didActivateNotification, object: nil)
        // When iOS ends the page's process (Talal 16 Dec §1.3, below): Capacitor's own handler still runs, after ours.
        if let webView, let capacitors = webView.navigationDelegate {
            let watch = PageProcessWatch(inner: capacitors) { [weak self] in self?.pageProcessEnded() }
            pageWatch = watch
            webView.navigationDelegate = watch
        }
        #if DEBUG
        // The memory gate's layer count (scripts/ios-memory-gate.sh, web/src/thumbs-probe.ts): simulator builds only.
        webView?.configuration.userContentController.add(LayerCount(view: webView), name: "muslimLayers")
        #endif
    }

    // MARK: When the page's process ends (Talal 16 Dec, relay/w1/topics/talal-1216-review.md §1.3)
    // iOS may end WebKit's web content process (its memory, or while the app is away). Capacitor then logs «WebView process
    // terminated» and loads the page again from nothing: the reader saw a blue frame, a blank paper, the bars alone, and the
    // home page where the settings had been. Now, as the process ends:
    //   - the launch screen covers the page until the page says it has drawn again (window.__muslimDrawn, set by
    //     web/src/native/page-resume.ts once the last screen is back), or pageCoverMax at the most;
    //   - the page is told that this load follows an ended process (window.__muslimPageEnded, this run's count, by a script
    //     that runs before the page's own), and it puts back the route, the open sheet and the scroll it had kept;
    //   - the event is counted on this iPhone only (UserDefaults, pageEndedKey: the count and the last ten times), never
    //     sent anywhere.
    private static let pageEndedKey = "muslim.diag.pageProcessEnded"
    private static let pageCoverMax = 8.0
    private static let pagePoll = 0.15
    private var pageWatch: PageProcessWatch?
    private var pageEnded = 0
    private var cover: UIView?

    private func pageProcessEnded() {
        pageEnded += 1
        let defaults = UserDefaults.standard
        var diag = defaults.dictionary(forKey: AppViewController.pageEndedKey) ?? [:]
        let count = (diag["count"] as? Int ?? 0) + 1
        var times = diag["times"] as? [Double] ?? []
        times.append(Date().timeIntervalSince1970)
        diag["count"] = count
        diag["times"] = Array(times.suffix(10))
        defaults.set(diag, forKey: AppViewController.pageEndedKey)
        print("⚡️  muslim: the page's process ended (\(pageEnded) this run, \(count) on this iPhone); the launch screen covers the reload")
        webView?.configuration.userContentController.addUserScript(
            WKUserScript(source: "window.__muslimPageEnded = \(pageEnded)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        showCover()
        waitForDrawn(turn: pageEnded, since: Date())
    }

    private func showCover() {
        guard cover == nil, let host = webView else { return }
        let launch = UIStoryboard(name: "LaunchScreen", bundle: nil).instantiateInitialViewController()?.view
            ?? { let v = UIView(); v.backgroundColor = UIColor(named: "LaunchSky") ?? .systemBackground; return v }()
        // pinned to the web view's edges: at the launch the web view has no size yet
        launch.translatesAutoresizingMaskIntoConstraints = false
        launch.isUserInteractionEnabled = true // nothing under it is touched while it shows
        host.addSubview(launch)
        NSLayoutConstraint.activate([
            launch.topAnchor.constraint(equalTo: host.topAnchor), launch.bottomAnchor.constraint(equalTo: host.bottomAnchor),
            launch.leadingAnchor.constraint(equalTo: host.leadingAnchor), launch.trailingAnchor.constraint(equalTo: host.trailingAnchor),
        ])
        cover = launch
    }

    // MARK: The launch (21 Dec, relay/w1/0072-review-queue/launch-fade-1221)
    // @capacitor/splash-screen keeps the launch screen over the page until the page hides it (native/launch.ts: no fade,
    // once the welcome or the first view is drawn, or LAUNCH_LIMIT_MS after the page's script starts). Its own limit
    // (capacitor.config.ts launchShowDuration) counts from the app's start, before the page's script runs, and on iOS it
    // always goes in a 200 ms fade: on a slow first launch it went while the page was still bare, and the painting faded
    // into the page's empty paper (a pale frame, then the page). So the same launch screen stands under the splash's,
    // from the start, and goes when the page says it let the launch screen go (window.__muslimLaunched, launch.ts), at
    // once as the splash's own does; or pageCoverMax at the most. The splash's fade then shows this one, the same picture.
    private func launchCover() {
        showCover()
        waitForLaunch(since: Date())
    }

    private func waitForLaunch(since: Date) {
        DispatchQueue.main.asyncAfter(deadline: .now() + AppViewController.pagePoll) { [weak self] in
            guard let self, self.pageEnded == 0, let webView = self.webView else { return } // an ended process: its own wait
            webView.evaluateJavaScript("window.__muslimLaunched === true") { [weak self] value, _ in
                guard let self, self.pageEnded == 0 else { return }
                let launched = (value as? Bool) == true
                guard launched || Date().timeIntervalSince(since) >= AppViewController.pageCoverMax else {
                    return self.waitForLaunch(since: since)
                }
                self.hideCover(fade: !launched)
            }
        }
    }

    private func waitForDrawn(turn: Int, since: Date) {
        DispatchQueue.main.asyncAfter(deadline: .now() + AppViewController.pagePoll) { [weak self] in
            guard let self, self.pageEnded == turn, let webView = self.webView else { return }
            webView.evaluateJavaScript("window.__muslimDrawn === true") { [weak self] value, _ in
                guard let self, self.pageEnded == turn else { return }
                let drawn = (value as? Bool) == true
                guard drawn || Date().timeIntervalSince(since) >= AppViewController.pageCoverMax else {
                    return self.waitForDrawn(turn: turn, since: since)
                }
                self.hideCover()
            }
        }
    }

    private func hideCover(fade: Bool = true) {
        guard let launch = cover else { return }
        cover = nil
        // at the launch, once the page let the splash go: at once, as the splash went (launch.ts, fadeOutDuration 0)
        guard fade else { return launch.removeFromSuperview() }
        // the frame drawn reaches the screen first; the cover goes in the motion's 200 ms (none with Reduce Motion)
        let still = UIAccessibility.isReduceMotionEnabled
        UIView.animate(withDuration: still ? 0 : 0.2, delay: 0.05, options: [.curveEaseOut], animations: { launch.alpha = 0 }) { _ in
            launch.removeFromSuperview()
        }
    }

    // The launch sky is for the launch: until the first page paints (above). The soak of add-on 0072-add252 §1 found it
    // showing again for half a second when the app came back from the background to a long page (the Quran reader):
    // WebKit draws such a page again after a resume, and what it has not drawn yet is see-through, so the launch sky
    // behind it showed. So as the app leaves the screen the colour behind the page becomes the page's own (its scrolling
    // column's, else the body's), and a moment after the app is back, once the page has drawn, the launch sky returns: the launch,
    // and the colour seen when the page is pulled past its ends, stay exactly as they were.
    // The soak of add255 (soak255) saw the fixed moment come too soon: with the Mac under load the reader had not drawn
    // again 1.5 s after the return, and the launch sky showed for 0.3–0.9 s. So the launch sky waits for the page itself:
    // at least skyBack, and two frames drawn since the return (the page's own requestAnimationFrame, asked with WebKit's
    // Objective-C evaluateJavaScript and read back every skyPoll), then one more beat for that frame to reach the screen.
    // skyMax bounds the wait if the page never answers.
    private static let skyBack = 1.5 // seconds after the app is back, at the least
    private static let skyPoll = 0.25
    private static let skyBeat = 0.3
    private static let skyMax = 10.0
    private var resumes = 0

    @objc private func pageColourBehind(_ note: Notification) {
        guard isOurs(note), let webView else { return }
        let ask = "(() => { for (const e of [document.querySelector('.scroll'), document.body, document.documentElement]) { if (!e) continue; const c = getComputedStyle(e).backgroundColor; if (c && c !== 'transparent' && !/^rgba\\(.*,\\s*0\\)$/.test(c)) return c } return null })()"
        webView.evaluateJavaScript(ask) { [weak self] value, _ in
            guard let self, let css = value as? String, let colour = AppViewController.colour(css: css) else { return }
            self.resumes += 1 // a return already under way restores nothing now
            self.behind(colour)
        }
    }

    @objc private func launchSkyBack(_ note: Notification) {
        guard isOurs(note), let webView else { return }
        let turn = resumes
        let since = Date()
        // WebKit's own Objective-C calls only: the Swift overlay's async JavaScript call (its Result form) links
        // libswiftWebKit, which iOS before 26 does not have, and the app would not launch there
        webView.evaluateJavaScript("window.__skyDrawn = false; requestAnimationFrame(() => requestAnimationFrame(() => { window.__skyDrawn = true })); 0", completionHandler: nil)
        waitForPage(turn: turn, since: since)
    }

    private func waitForPage(turn: Int, since: Date) {
        DispatchQueue.main.asyncAfter(deadline: .now() + AppViewController.skyPoll) { [weak self] in
            guard let self, self.resumes == turn, let webView = self.webView else { return }
            webView.evaluateJavaScript("window.__skyDrawn === true") { [weak self] value, _ in
                guard let self, self.resumes == turn else { return }
                let waited = Date().timeIntervalSince(since)
                let drawn = (value as? Bool) == true
                guard (drawn && waited >= AppViewController.skyBack) || waited >= AppViewController.skyMax else {
                    return self.waitForPage(turn: turn, since: since)
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + AppViewController.skyBeat) { [weak self] in
                    guard let self, self.resumes == turn else { return }
                    self.behind(UIColor(named: "LaunchSky") ?? .systemBackground)
                }
            }
        }
    }

    private func isOurs(_ note: Notification) -> Bool {
        guard let scene = note.object as? UIScene else { return true }
        return scene === view.window?.windowScene
    }

    private func behind(_ colour: UIColor) {
        webView?.backgroundColor = colour
        webView?.scrollView.backgroundColor = colour
        webView?.underPageBackgroundColor = colour
    }

    /// "rgb(241, 230, 204)" or "rgba(241, 230, 204, 0.9)" → the colour; anything else → nil.
    static func colour(css: String) -> UIColor? {
        guard let open = css.firstIndex(of: "("), let close = css.lastIndex(of: ")"), css.hasPrefix("rgb") else { return nil }
        let parts = css[css.index(after: open)..<close].split(separator: ",").map { Double($0.trimmingCharacters(in: .whitespaces)) }
        guard parts.count >= 3, let r = parts[0], let g = parts[1], let b = parts[2] else { return nil }
        let a = parts.count > 3 ? (parts[3] ?? 1) : 1
        return UIColor(red: r / 255, green: g / 255, blue: b / 255, alpha: a)
    }
}

/// Capacitor's navigation delegate, in front of which this one stands: every call goes on to it (forwarding), and the end of
/// the page's process is told to the app first (AppViewController.pageProcessEnded), before Capacitor reloads the page.
final class PageProcessWatch: NSObject, WKNavigationDelegate {
    private let inner: WKNavigationDelegate
    private let ended: () -> Void
    init(inner: WKNavigationDelegate, ended: @escaping () -> Void) {
        self.inner = inner
        self.ended = ended
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ended()
        inner.webViewWebContentProcessDidTerminate?(webView)
    }
    override func responds(to aSelector: Selector!) -> Bool {
        if aSelector == #selector(WKNavigationDelegate.webViewWebContentProcessDidTerminate(_:)) { return true }
        return super.responds(to: aSelector) || inner.responds(to: aSelector)
    }
    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        inner.responds(to: aSelector) ? inner : super.forwardingTarget(for: aSelector)
    }
}

#if DEBUG
/// The memory gate's measure of the page's layers (debug builds only): the page posts a mark, and every layer under the
/// web view that holds a picture (its backing store, as UI-side compositing mirrors WebKit's layers here) is counted with
/// its area in device pixels; printed as «LAYERS <mark> {…}» for scripts/ios-memory-gate.sh.
final class LayerCount: NSObject, WKScriptMessageHandler {
    private weak var view: UIView?
    init(view: UIView?) { self.view = view }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let root = view?.layer else { return }
        var layers = 0, backed = 0
        var pixels = 0.0
        func walk(_ l: CALayer) {
            layers += 1
            if l.contents != nil {
                backed += 1
                let s = l.contentsScale
                pixels += Double(l.bounds.width * s) * Double(l.bounds.height * s)
            }
            l.sublayers?.forEach(walk)
        }
        walk(root)
        let mb = Int((pixels * 4 / 1_048_576).rounded())
        print("LAYERS \(message.body) {\"layers\":\(layers),\"backed\":\(backed),\"mb\":\(mb)}")
    }
}
#endif
