// The app's titles in the phone's own search (row ب4 of the delivery list; the reviewer's steps, review-spotlight-1224.md
// (أ)): the app opened once and left a minute, for the titles are written twenty seconds after the start; then the app shut,
// the words typed in the phone's search, the result pressed, and the page seen. No page is given to the app beforehand: the
// result alone may open it. The lines go to SHOTS_DIR/journey.txt, read by cloud.sh.
import XCTest

final class AskUITests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.alkhammashtalal.imuslim")
    let phone = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let search = XCUIApplication(bundleIdentifier: "com.apple.Spotlight")
    let env = ProcessInfo.processInfo.environment
    var shots: String { env["SHOTS_DIR"] ?? "/tmp" }

    func say(_ s: String) {
        let url = URL(fileURLWithPath: "\(shots)/journey.txt")
        let had = (try? String(contentsOf: url, encoding: .utf8)) ?? ""
        try? (had + s + "\n").write(to: url, atomically: true, encoding: .utf8)
    }
    @discardableResult func check(_ ok: Bool, _ what: String) -> Bool {
        say("\(ok ? "PASS" : "FAIL") \(what)")
        XCTAssertTrue(ok, what)
        return ok
    }
    func shot(_ name: String) {
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(shots)/\(name).png"))
    }
    func thing(_ words: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
    }

    /** What is typed, the result's name whole, and the words the right page has; `not`: words it may not have. */
    func find(_ tag: String, _ typed: String, _ title: String, _ page: [String], not: [String] = []) {
        app.terminate()
        _ = app.wait(for: .notRunning, timeout: 20)
        XCUIDevice.shared.press(.home); sleep(2)
        XCUIDevice.shared.press(.home); sleep(2)
        phone.swipeDown(); sleep(3)
        let field = search.descendants(matching: .any).matching(identifier: "SpotlightSearchField").firstMatch
        let open = field.waitForExistence(timeout: 20)
        if !open { shot("lost-\(tag)"); say("   the search has: " + search.debugDescription.prefix(1500)) }
        guard check(open, "\(tag): the phone's search opens") else { return }
        field.tap()
        let was = (field.value as? String) ?? ""
        if !was.isEmpty, was.count < 40 { field.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: was.count)) }
        field.typeText(typed); sleep(6)
        shot("\(tag)-1-typed")
        // the app's own item, by its whole title; the web's suggestions only hold the words
        let whole = NSPredicate(format: "label == %@ OR label BEGINSWITH %@ OR label BEGINSWITH %@", title, title + ",", title + "،")
        var hit = search.descendants(matching: .any).matching(whole).firstMatch
        for _ in 0..<6 where !hit.exists { sleep(5); hit = search.descendants(matching: .any).matching(whole).firstMatch }
        if !hit.exists {
            let names = search.descendants(matching: .any).allElementsBoundByIndex.prefix(80).map { $0.label }.filter { !$0.isEmpty }
            say("   results there: " + Array(NSOrderedSet(array: names)).map { "\($0)" }.joined(separator: " | "))
        }
        guard check(hit.exists, "\(tag): «\(typed)» finds «\(title)»") else { return }
        hit.tap()
        check(app.wait(for: .runningForeground, timeout: 40), "\(tag): the result opens the app, which was shut")
        var all = true
        for w in page { let there = thing(w).waitForExistence(timeout: 60); if !there { say("   not on the page: \(w)") }; all = all && there }
        sleep(4)
        shot("\(tag)-2-page")
        if !all { say("   the page has: " + app.webViews.staticTexts.allElementsBoundByIndex.prefix(24).map { $0.label }.joined(separator: " | ")) }
        check(all, "\(tag): on its own page (\(page.joined(separator: "، ")))")
        for w in not { check(!app.webViews.buttons.matching(NSPredicate(format: "label == %@", w)).firstMatch.exists, "\(tag): no «\(w)» there") }
        check(!app.buttons.matching(NSPredicate(format: "label == %@", "ابدأ")).firstMatch.exists, "\(tag): no welcome over it")
    }

    func testFind() {
        app.launch()
        let enter = app.buttons.matching(NSPredicate(format: "label == %@", "ابدأ")).firstMatch
        check(enter.waitForExistence(timeout: 120), "the app opens on its welcome")
        sleep(3); enter.tap()
        // the titles are written twenty seconds after the start, the suras' names from the server where the build has none
        sleep(90)
        shot("home")
        find("kahf", "الكهف", "سورة الكهف", ["١١٠"])
        find("sleep", "أذكار النوم", "أذكار • النوم", ["النوم"], not: ["السابق"])
        find("qibla", "القبلة", "القبلة", ["القبلة"])
    }
}
