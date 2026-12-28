// What the first opening of 1.4.0 tells (web/src/v2/journey/Journey.tsx), on the iPhone simulator with real presses: the page
// after «ابدأ» on a new install and on an update, both buttons whole and pressable, the phone's own requests answered one after
// another, the page closing by itself, and that it does not come again. The lines go to SHOTS_DIR/journey.txt, read by cloud.sh.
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
    /** A button of the page by its name in either language. */
    func button(_ names: [String]) -> XCUIElement { app.buttons.matching(NSPredicate(format: "label IN %@", names)).firstMatch }
    var enter: XCUIElement { button(["ابدأ", "Start"]) }
    var ok: XCUIElement { button(["موافق، ابدأ", "OK, start"]) }
    var later: XCUIElement { button(["لاحقًا", "Later"]) }

    func pastTheWelcome() {
        XCTAssertTrue(enter.waitForExistence(timeout: 120), "«ابدأ» on the welcome")
        // a finger this machine is slow to lift is a long press to the page, not a press (28 December, an SE: 5.9 s on the glass and the
        // welcome stood): pressed again then, and only then. A quick press that does nothing is the app's fault, and falls below.
        for _ in 0..<3 {
            sleep(3)
            let since = Date()
            enter.tap()
            let held = Date().timeIntervalSince(since)
            if held < 3 || gone(enter, 8) { return }
            say(String(format: "   «ابدأ» pressed again: the machine held the finger %.1f s and the welcome stands", held))
        }
    }
    /** The page is up; brought to its foot, both buttons are whole on the glass and take a finger. */
    func pageStands(_ name: String) {
        check(ok.waitForExistence(timeout: 90), "\(name): the page is up after «ابدأ»")
        sleep(3)
        shot("\(name)-top")
        say("   \(name) says: " + app.webViews.staticTexts.allElementsBoundByIndex.prefix(60).map { $0.label }.filter { !$0.isEmpty }.joined(separator: " | "))
        for _ in 0..<4 where !(later.exists && later.isHittable && later.frame.maxY < app.frame.maxY - 8) { app.swipeUp() }
        settle(later)
        shot("\(name)-foot")
        for (what, b) in [("موافق", ok), ("لاحقًا", later)] {
            check(b.isHittable && b.frame.height >= 43.5 && b.frame.maxY <= app.frame.maxY && b.frame.minX >= 0 && b.frame.maxX <= app.frame.maxX, "\(name): «\(what)» whole and under the finger \(b.frame)")
        }
    }
    /** At rest: a page thrown past its end comes back by itself, and a finger put where a button stood on the way lands beside it (27
     *  December: «OK, start» 28 points higher than where it came to rest, and the phone was asked nothing). */
    func settle(_ e: XCUIElement) {
        var was = CGRect.zero, same = 0
        for _ in 0..<40 where same < 3 {
            let now = e.frame
            same = now == was ? same + 1 : 0
            was = now
            usleep(400_000)
        }
        if same < 3 { say("   the page did not come to rest in 16 s") }
    }
    func gone(_ e: XCUIElement, _ s: TimeInterval) -> Bool {
        for _ in 0..<Int(s * 2) { if !e.exists { return true }; usleep(500_000) }
        return !e.exists
    }

    /** A new install, «موافق»: every request the phone makes is allowed, in the order it makes them. */
    func testNew() {
        app.launch()
        shot("new-welcome")
        pastTheWelcome()
        pageStands("new")
        ok.tap()
        var asked: [String] = [], since = Date(), waits: [Int] = []
        let end = Date().addingTimeInterval(240)
        while Date() < end {
            let a = phone.alerts.firstMatch
            if a.exists {
                waits.append(Int(Date().timeIntervalSince(since)))
                shot("new-asked-\(asked.count + 1)")
                let b = a.buttons.matching(NSPredicate(format: "label IN %@", ["Allow While Using App", "Allow", "السماح أثناء استخدام التطبيق", "السماح أثناء استخدام التطبيق", "السماح", "Continue", "OK"])).firstMatch
                asked.append(a.label)
                if b.exists { b.tap() } else { say("   no button known on: " + a.buttons.allElementsBoundByIndex.map { $0.label }.joined(separator: " | ")); a.buttons.element(boundBy: a.buttons.count - 1).tap() }
                since = Date()
                sleep(2)
            } else if !ok.exists { break }
            usleep(500_000)
        }
        say("   the phone asked: " + (asked.isEmpty ? "nothing" : asked.joined(separator: " || ")))
        say("   seconds from the press to each question: " + waits.map { "\($0)" }.joined(separator: ", "))
        check(!asked.isEmpty, "new: the phone was asked")
        check(gone(ok, 5), "new: every request answered, the page closes by itself on the app")
        say("   seconds from the last answer to the page's closing, as far as it was watched: \(Int(Date().timeIntervalSince(since)))")
        sleep(6)
        shot("new-after")
        XCUIDevice.shared.press(.home)
        sleep(3)
    }

    /** An update, one of the new things switched off, «لاحقًا»: nothing is asked, and the page closes. */
    func testUpdate() {
        app.launch()
        pastTheWelcome()
        check(ok.waitForExistence(timeout: 90), "update: the page is up")
        let s = app.switches.allElementsBoundByIndex
        say("   the switches: " + s.map { "\($0.label)=\($0.value ?? "")" }.joined(separator: " | "))
        check(s.count >= 4, "update: a switch for each new thing")
        if let name = s.last(where: { $0.label.contains("أسماء الله") || $0.label.contains("Name of Allah") }) {
            name.tap()
            sleep(1)
            check("\(name.value ?? "")" == "0", "update: a new thing switched off is off (\(name.value ?? ""))")
        } else { check(false, "update: the row of the Names") }
        pageStands("update")
        later.tap()
        let pressed = Date()
        check(gone(later, 60), "update: «لاحقًا» closes the page")
        say("   seconds from «لاحقًا» to the page's closing: \(Int(Date().timeIntervalSince(pressed)))")
        sleep(5)
        check(!phone.alerts.firstMatch.exists, "update: the phone is asked nothing after «لاحقًا»")
        shot("update-after")
        XCUIDevice.shared.press(.home)
        sleep(3)
    }

    /** Opened again: past the welcome there is the app and no page. */
    func testAgain() {
        app.launch()
        pastTheWelcome()
        sleep(12)
        shot("\(env["SHOT_TAG"] ?? "again")-again")
        check(!ok.exists && !later.exists, "\(env["SHOT_TAG"] ?? ""): opened again, the page does not come again")
    }
}
