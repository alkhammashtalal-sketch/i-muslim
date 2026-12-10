import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // The iOS 18 controls «المسبحة»، «أذكار الوقت»، «القبلة» open their pages through the app's own links
        // (add-on 0072-add18 §3.2; Shared/OpenPageIntent.swift): the system runs their OpenIntent in this process.
        if #available(iOS 16.0, *) { MuslimRouter.open = { url in UIApplication.shared.open(url) } }
        // The icon's menu «سبّح»، «اسأل»، «القبلة»، «أذكار الوقت» (add-on 0072-add30 §3; QuickActions.swift).
        QuickActions.watch()
        QuickActions.install()
        // «منبّه الفجر» and «عدّاد الصلاة القادمة» kept right while the app is closed (add-on 0072-add34; MuslimBackground.swift).
        MuslimBackground.register()
        // The prayer notifications' «صليت» and «ذكّرني بعد ١٠ دقائق» (add-on 0072-add278 §1; PrayerActions.swift): the
        // delegate before the launch ends, so the buttons work from the Lock Screen and the watch with the app closed.
        PrayerActions.launch()
        // The Apple Watch's times and complications, from the widgets' file (add-on 0072-add278 §2; WatchSync.swift).
        WatchSync.shared.start()
        #if DEBUG && canImport(AlarmKit)
        if #available(iOS 26.0, *), ProcessInfo.processInfo.environment["MUSLIM_ALARM_PROBE"] != nil { Task { await FajrAlarmProbe.run() } }
        if #available(iOS 26.0, *), let f = ProcessInfo.processInfo.environment["MUSLIM_ADHAN_PROBE"] { Task { await AdhanAlarmProbe.run(sound: f) } }
        if #available(iOS 26.0, *), let n = ProcessInfo.processInfo.environment["MUSLIM_SUHOOR_PROBE"] { Task { await SuhoorAlarmProbe.run(seconds: n) } }
        #endif
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}
