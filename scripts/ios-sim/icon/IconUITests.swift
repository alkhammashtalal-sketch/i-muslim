// «أيقونة المناسبات» on the iPhone simulator with real presses (the item of 27 December 2026 16:25, 5): the person's own icon chosen in the
// settings («العاجية»), the question in Ramadan and its two answers, the Home Screen's icon after each, the Fitr's by itself, and the
// person's own again after it. The days are the test build's own clock (web/src/sky-test.ts), set by cloud.sh between two tests; the icons
// are read off the Home Screen itself and laid beside one another. The lines go to SHOTS_DIR/journey.txt, read by cloud.sh.
import XCTest

final class AskUITests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.alkhammashtalal.imuslim")
    let phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let env = ProcessInfo.processInfo.environment
    var shots: String { env["SHOTS_DIR"] ?? "/tmp" }

    func say(_ s: String) {
        let url = URL(fileURLWithPath: "\(shots)/journey.txt")
        let had = (try? String(contentsOf: url, encoding: .utf8)) ?? ""
        try? (had + s + "\n").write(to: url, atomically: true, encoding: .utf8)
    }
    func check(_ ok: Bool, _ what: String) {
        say("\(ok ? "PASS" : "FAIL") \(what)")
        XCTAssertTrue(ok, what)
    }
    func shot(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(shots)/\(name).png"))
    }
    func named(_ names: [String]) -> NSPredicate { NSPredicate(format: "label IN %@", names) }
    func button(_ names: [String]) -> XCUIElement { app.buttons.matching(named(names)).firstMatch }
    var yes: XCUIElement { button(["نعم، بدّلها"]) }
    var no: XCUIElement { button(["أبقِ أيقونتي"]) }

    func open() {
        app.launch()
        let enter = button(["ابدأ"])
        XCTAssertTrue(enter.waitForExistence(timeout: 120), "«ابدأ» on the welcome")
        sleep(3)
        // (on a slow machine the page's tree was once empty at the press, a second after it had «ابدأ»: run 52249693699. What stood then is kept)
        if !enter.waitForExistence(timeout: 20) { shot("open-lost"); say("   «ابدأ» gone before the press: " + app.webViews.descendants(matching: .any).allElementsBoundByIndex.prefix(12).map { $0.label }.joined(separator: " | ")) }
        enter.tap()
        sleep(2)
    }
    /** The phone's own notice of a change, wherever it stands: what it says, and closed. */
    func notice(_ name: String, _ seconds: Int) -> Bool {
        for _ in 0..<(seconds * 2) {
            for a in [app.alerts.firstMatch, phone.alerts.firstMatch] where a.exists {
                shot("\(name)-notice")
                say("   the phone's notice: " + ([a.label] + a.staticTexts.allElementsBoundByIndex.map { $0.label }).filter { !$0.isEmpty }.joined(separator: " | "))
                a.buttons.element(boundBy: a.buttons.count - 1).tap()
                sleep(2)
                return true
            }
            usleep(500_000)
        }
        say("   no notice from the phone in \(seconds) s")
        return false
    }

    // -- the icon on the Home Screen
    func home(_ name: String) -> [UInt8] {
        XCUIDevice.shared.press(.home)
        sleep(4)
        let icon = phone.icons.matching(named(["مسلم", "Muslim"])).firstMatch
        // page by page; one swipe too many ends in the App Library (run 52250374621), and the home button leads back from it
        for _ in 0..<3 where !(icon.exists && icon.isHittable) {
            sleep(4)
            if icon.exists && icon.isHittable { break }
            phone.swipeLeft(); sleep(4)
        }
        if !(icon.exists && icon.isHittable) { XCUIDevice.shared.press(.home); sleep(6) }
        shot("\(name)-home")
        guard icon.exists, icon.isHittable else { check(false, "\(name): the icon is on the Home Screen"); return [] }
        let img = icon.screenshot().image
        try? icon.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(shots)/icon-\(name).png"))
        // the icon alone, within its round corners: the name under it is the same for all, and the wallpaper round it is another where the
        // icon stands in another place (run 52232728058: the same icon, 2.4 apart by its corners; within them 0.0, and the lantern 14)
        guard let cg = img.cgImage else { return [] }
        let side = CGFloat(min(cg.width, cg.height)), edge = (side * 0.14).rounded()
        guard let sq = cg.cropping(to: CGRect(x: edge, y: edge, width: side - 2 * edge, height: side - 2 * edge)) else { return [] }
        var px = [UInt8](repeating: 0, count: 32 * 32 * 4)
        px.withUnsafeMutableBytes { p in
            let c = CGContext(data: p.baseAddress, width: 32, height: 32, bitsPerComponent: 8, bytesPerRow: 128, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
            c.interpolationQuality = .high
            c.draw(sq, in: CGRect(x: 0, y: 0, width: 32, height: 32))
        }
        try? Data(px).write(to: URL(fileURLWithPath: "\(shots)/icon-\(name).rgb"))
        return px
    }
    /** How far two icons are apart: the mean of their colours' distances, 0 the same picture. */
    func apart(_ a: [UInt8], _ name: String) -> Double {
        guard let d = try? Data(contentsOf: URL(fileURLWithPath: "\(shots)/icon-\(name).rgb")), d.count == a.count, !a.isEmpty else { return -1 }
        return Double(zip(a, d).reduce(0) { $0 + abs(Int($1.0) - Int($1.1)) }) / Double(a.count)
    }
    func same(_ a: [UInt8], _ name: String, _ what: String) {
        let d = apart(a, name)
        check(d >= 0 && d < 2, "\(what) (\(String(format: "%.1f", d)) from \(name))")
    }
    /** Another picture than each of those named, that were taken (the same one is 0.0 apart; the lantern alone in the arch, 7.1). The Home
     *  Screen of a slow simulator takes its time: looked at again for a minute. */
    func other(_ name: String, _ names: [String], _ what: String) {
        var d = names.map { _ in -1.0 }
        for _ in 0..<6 {
            let a = home(name)
            d = names.map { apart(a, $0) }
            if d.allSatisfy({ $0 > 4 }) { break }
            sleep(6)
        }
        check(d.allSatisfy { $0 > 4 }, "\(what) (" + zip(names, d).map { "\(String(format: "%.1f", $1)) from \($0)" }.joined(separator: ", ") + ")")
    }

    /** An ordinary day: the icon of the shop, no question, then «العاجية» chosen in the settings. */
    func testChoose() {
        app.launch()
        sleep(2)
        let first = home("first")
        open()
        sleep(12)
        check(!yes.exists, "an ordinary day: nothing is asked")
        let set = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "الإعدادات")).firstMatch
        if !set.waitForExistence(timeout: 60) {
            shot("choose-home")
            say("   what the home has: " + app.webViews.buttons.allElementsBoundByIndex.prefix(12).map { $0.label }.joined(separator: " | "))
        }
        check(set.exists, "the settings' button on the home")
        set.tap()
        sleep(4)
        let ivory = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "العاجية")).firstMatch
        for _ in 0..<14 where !(ivory.exists && ivory.isHittable) { app.swipeUp(velocity: .slow); usleep(700_000) }
        shot("choose-settings")
        check(ivory.exists && ivory.isHittable, "«العاجية» in the settings, under the finger")
        ivory.tap()
        _ = notice("choose", 10)
        shot("choose-after")
        other("ivory", ["first"], "«العاجية» is on the Home Screen")
        _ = first
    }

    /** In Ramadan: the question once the home is at rest, «نعم», and the lantern's icon on the Home Screen. */
    func testAsked() {
        open()
        check(yes.waitForExistence(timeout: 40), "in Ramadan: the question comes on the home at rest")
        // (the page is in the phone's tree before a slow machine has drawn it: run 52232728058's picture was of the home under it)
        sleep(12)
        shot("asked")
        for (what, b) in [("نعم، بدّلها", yes), ("أبقِ أيقونتي", no)] {
            check(b.isHittable && b.frame.height >= 43.5 && b.frame.maxY <= app.frame.maxY && b.frame.minX >= 0 && b.frame.maxX <= app.frame.maxX, "the question: «\(what)» whole and under the finger \(b.frame)")
        }
        yes.tap()
        _ = notice("ramadan", 12)
        check(!yes.exists, "«نعم»: the page closes")
        sleep(2)
        shot("asked-after")
        other("ramadan", ["ivory", "first"], "Ramadan's icon is on the Home Screen")
    }
    /** Opened again in Ramadan: no question, no notice, the same icon. */
    func testStays() {
        open()
        check(!notice("stays", 15), "opened again in Ramadan: no notice")
        check(!yes.exists, "opened again in Ramadan: no question")
        same(home("stays"), "ramadan", "Ramadan's icon still there")
    }
    /** The Fitr, announced: its icon by itself. */
    func testEid() {
        open()
        _ = notice("eid", 20)
        check(!yes.exists, "the Fitr: no question again")
        shot("eid-after")
        // the date in the arch was cut in bands in one picture (run 52241906629): looked at again, and again half a minute on
        sleep(5); shot("eid-after-2"); sleep(30); shot("eid-after-3")
        other("eid", ["ramadan", "ivory", "first"], "the Eid's icon is on the Home Screen, by itself")
    }
    /** The home on a day, as it stands: seven pictures in a minute and a half (cloud.sh homes). */
    func testHome() {
        open()
        sleep(8)
        for i in 1...7 {
            shot("home-\(env["SHOT_TAG"] ?? "")-\(i)")
            sleep(i < 4 ? 4 : 24)
        }
        check(app.webViews.firstMatch.exists, "the home stands")
    }
    /** After it: the person's own, by itself. */
    func testBack() {
        open()
        _ = notice("back", 20)
        check(!yes.exists, "after the Eid: no question")
        shot("back-after")
        same(home("back"), "ivory", "«العاجية» is back on the Home Screen, by itself")
        open()
        check(!notice("back-again", 12), "opened once more: no notice")
    }
    /** The other answer: nothing changes, and it is not asked again. */
    func testNo() {
        open()
        check(yes.waitForExistence(timeout: 40), "a second person, in Ramadan: the question")
        no.tap()
        check(!notice("no", 8), "«أبقِ أيقونتي»: no notice")
        same(home("no"), "first", "«أبقِ أيقونتي»: the icon as it was")
        open()
        sleep(12)
        check(!yes.exists, "«أبقِ أيقونتي»: opened again, not asked again")
    }
}
