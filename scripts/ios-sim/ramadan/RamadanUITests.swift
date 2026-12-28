// The Ramadan page on the iPhone simulator with real presses, step by step as a person goes (rows 1.21 and 1.22 of the delivery list): from the
// home's count to the page, «عند الإفطار», the suhoor alarm turned on in its sheet, the khatma's plan saved, every time of the month; the Hijri
// date moved a day in the settings and back; and the countdown started from the page and looked for on the Lock Screen itself. The day is the
// test build's own clock (web/src/sky-test.ts), and for the Lock Screen the phone's own (cloud.sh ramadan). The lines go to
// SHOTS_DIR/journey.txt, read by cloud.sh.
import XCTest

final class AskUITests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.alkhammashtalal.imuslim")
    let phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let env = ProcessInfo.processInfo.environment
    var shots: String { env["SHOTS_DIR"] ?? "/tmp" }
    var tag: String { env["SHOT_TAG"] ?? "" }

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
    /** What on the page has these words in its name. */
    func thing(_ words: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
    }
    /** The same without the vowels: to CONTAINS alone, «الظمأُ» does not hold «الظمأ» (run 52293391900). */
    func said(_ words: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[cd] %@", words)).firstMatch
    }
    func button(_ words: String) -> XCUIElement {
        app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
    }
    func names() -> String {
        app.webViews.buttons.allElementsBoundByIndex.prefix(24).map { $0.label }.joined(separator: " | ")
    }
    /** Under the finger, whole: brought up to `limit` moves of the page, a third of the screen each and down or up as it lies: a swipe went past a row
     *  on the SE and never came back to it (run 52316565028). */
    func reach(_ e: XCUIElement, _ what: String, _ limit: Int = 24) -> Bool {
        _ = e.waitForExistence(timeout: 20)
        for _ in 0..<limit where !(e.exists && e.isHittable && e.frame.maxY < app.frame.maxY - 20 && e.frame.minY > 90) {
            let past = e.exists && e.frame.height > 0 && e.frame.minY <= 90
            let from = app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: past ? 0.4 : 0.73))
            from.press(forDuration: 0.05, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: past ? 0.73 : 0.4)), withVelocity: .slow, thenHoldForDuration: 0.2)
            usleep(900_000)
        }
        if !(e.exists && e.isHittable) { say("   it lies at \(e.exists ? "\(e.frame)" : "nowhere") of \(app.frame)") }
        let ok = e.exists && e.isHittable
        if !ok { shot("lost-\(tag)"); say("   buttons there: \(names())"); say("   pop-up buttons there: " + app.webViews.popUpButtons.allElementsBoundByIndex.prefix(24).map { $0.label }.joined(separator: " | ")) }
        check(ok, "\(what): on the page, under the finger")
        return ok
    }
    /** `at`: words of the page the app was told to open on, where no welcome stands before it. */
    func open(_ at: String? = nil) {
        app.launch()
        if let at = at {
            XCTAssertTrue(thing(at).waitForExistence(timeout: 120), "the page opened on: «\(at)»")
            sleep(6)
            return
        }
        let enter = app.buttons.matching(NSPredicate(format: "label IN %@", ["ابدأ"])).firstMatch
        XCTAssertTrue(enter.waitForExistence(timeout: 120), "«ابدأ» on the welcome")
        sleep(3)
        if !enter.waitForExistence(timeout: 20) { shot("open-lost") }
        enter.tap()
        sleep(8)
    }
    /** The phone's own question, allowed: what it says is kept. */
    func allow(_ seconds: Int) {
        for _ in 0..<(seconds * 2) {
            let a = phone.alerts.firstMatch
            if a.exists {
                say("   the phone asks: " + ([a.label] + a.staticTexts.allElementsBoundByIndex.map { $0.label }).filter { !$0.isEmpty }.joined(separator: " | "))
                shot("asks-\(tag)")
                let yes = a.buttons.matching(NSPredicate(format: "label IN %@", ["Allow", "سماح", "السماح"])).firstMatch
                (yes.exists ? yes : a.buttons.element(boundBy: a.buttons.count - 1)).tap()
                sleep(2)
            }
            usleep(500_000)
        }
    }

    /** From the home to the page, and every part of it. */
    func testWay() {
        open()
        shot("way-1-home")
        let count = app.webViews.links.matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", "الإفطار", "المغرب")).firstMatch
        let there = count.waitForExistence(timeout: 40)
        if !there { say("   links there: " + app.webViews.links.allElementsBoundByIndex.prefix(16).map { $0.label }.joined(separator: " | ")) }
        check(there, "the home in Ramadan has the count to iftar («\(there ? count.label : "")»)")
        count.tap()
        sleep(5)
        shot("way-2-page")
        check(thing("من رمضان").waitForExistence(timeout: 30), "the count opens the Ramadan page: «\(thing("من رمضان").label)»")
        check(thing("يبقى على الإفطار").exists, "with what is left until iftar")

        let iftar = button("عند الإفطار")
        if reach(iftar, "«عند الإفطار»") {
            // (within two hours of Maghrib it is open by itself: folded and opened again either way)
            if said("ذهب الظمأ").exists { iftar.tap(); sleep(2); check(!said("ذهب الظمأ").exists, "a press folds it") }
            iftar.tap(); sleep(3)
            shot("way-3-iftar")
            check(said("ذهب الظمأ").exists, "a press opens the words to say")
            iftar.tap(); sleep(2)
        }

        let suhoor = button("منبّه السحور")
        if reach(suhoor, "«منبّه السحور»") {
            check(suhoor.label.contains("مطفأ"), "the suhoor alarm is off by itself: «\(suhoor.label)»")
            suhoor.tap(); sleep(3)
            let sw = app.webViews.switches.firstMatch
            check(sw.waitForExistence(timeout: 20), "its sheet has the switch")
            shot("way-4-suhoor-sheet")
            sw.tap()
            allow(12)
            shot("way-5-suhoor-on")
            say("   the switch says \(String(describing: sw.value))")
            let shut = button("إغلاق")
            check(shut.exists && shut.isHittable, "the sheet's own way out")
            shut.tap(); sleep(3)
            check(button("منبّه السحور").label.contains("قبل الفجر"), "the row says when it rings: «\(button("منبّه السحور").label)»")
            shot("way-6-suhoor-row")
        }

        let plan = button("ابدأ الخطة")
        if reach(plan, "«ابدأ الخطة»") {
            plan.tap(); sleep(3)
            shot("way-7-khatma-sheet")
            let save = button("احفظ الخطة")
            let start = save.exists ? save : app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "ابدأ الخطة")).element(boundBy: max(0, app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "ابدأ الخطة")).count - 1))
            for _ in 0..<4 where !start.isHittable { app.swipeUp(velocity: .slow); sleep(1) }
            start.tap()
            allow(8)
            shot("way-8-khatma-kept")
            check(thing("ورد اليوم من صفحة").waitForExistence(timeout: 20), "the plan is kept, with today's pages: «\(thing("ورد اليوم من صفحة").label)»")
        }

        let all = thing("كل المواقيت")
        if reach(all, "«كل المواقيت»") {
            all.tap(); sleep(3)
            shot("way-9-all-times")
            check(thing("الشروق").exists, "the month's table shows every time")
        }
    }

    /** «ضبط التاريخ الهجري» in the settings: a day back, seen on the Ramadan page, then none again. */
    func testHijri() {
        open()
        let set = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "الإعدادات")).firstMatch
        check(set.waitForExistence(timeout: 60), "the settings' button on the home")
        set.tap(); sleep(4)
        let row = thing("ضبط التاريخ الهجري")
        guard reach(row, "«ضبط التاريخ الهجري»") else { return }
        row.tap(); sleep(3)
        shot("hijri-1-sheet")
        let back = thing("يوم قبله")
        check(back.waitForExistence(timeout: 15) && back.isHittable, "«يوم قبله» in its sheet")
        back.tap(); sleep(3)
        shot("hijri-2-after")
        let said = thing("اليوم بعد الضبط")
        check(said.waitForExistence(timeout: 10) && said.label.contains("٧ رمضان"), "today after it: «\(said.label)»")
        let none = thing("بلا ضبط")
        check(none.exists && none.isHittable, "«بلا ضبط» in its sheet")
        none.tap(); sleep(3)
        check(thing("اليوم بعد الضبط").label.contains("٨ رمضان"), "and back: «\(thing("اليوم بعد الضبط").label)»")
    }

    /** The countdown from the page to the Lock Screen: the phone's own clock stands in Ramadan here, for the Lock Screen counts by it. */
    func testLock() {
        open("يبقى على الإفطار")
        let start = button("اعرض العدّاد على شاشة القفل")
        guard reach(start, "«اعرض العدّاد على شاشة القفل»", 4) else { return }
        shot("lock-1-page")
        check(start.isEnabled, "the button is live within eight hours of Maghrib")
        start.tap()
        allow(5)
        check(thing("العدّاد على شاشة القفل الآن").waitForExistence(timeout: 15) || button("أوقف العدّاد").exists, "the page says it is there")
        shot("lock-2-started")
        XCUIDevice.shared.press(.home); sleep(4)
        shot("lock-3-home-screen")
        let lock = NSSelectorFromString("pressLockButton")
        _ = XCUIDevice.shared.perform(lock); sleep(4)
        _ = XCUIDevice.shared.perform(lock); sleep(5)
        shot("lock-4-lock-screen")
        let on = phone.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", "يبقى على الإفطار")).firstMatch
        let seen = on.waitForExistence(timeout: 20)
        if !seen { say("   the Lock Screen has: " + phone.staticTexts.allElementsBoundByIndex.prefix(20).map { $0.label }.joined(separator: " | ")) }
        check(seen, "«يبقى على الإفطار» on the Lock Screen")
        sleep(3)
        shot("lock-5-lock-screen-again")
        XCUIDevice.shared.press(.home); sleep(4)
    }
}
