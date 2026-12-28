// The Mushaf's reading screen on the iPhone simulator with real presses (row ب1 of the delivery list): a sura read on, the app
// shut and opened, at the same ayah; «…» with its rows; the way of reading there and back at the same ayah; the prints, the
// size; «من أول السورة»; an ayah's own panel. The lines go to SHOTS_DIR/journey.txt, read by cloud.sh.
import XCTest

final class AskUITests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.alkhammashtalal.imuslim")
    let env = ProcessInfo.processInfo.environment
    var shots: String { env["SHOTS_DIR"] ?? "/tmp" }
    var tag: String { env["SHOT_TAG"] ?? "" }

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
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(shots)/\(tag)-\(name).png"))
    }
    func all(_ words: String) -> XCUIElementQuery {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", words))
    }
    func thing(_ words: String) -> XCUIElement { all(words).firstMatch }
    /** The ayah at the top of the screen, as the bar's bookmark says it («علامة: الآية ١٢»): the line «من الآية ١٢» itself is kept from a
     *  screen reader, for the play button says it, and so from this test (run 52306896201: the page there, its line not found). */
    func from() -> String {
        let e = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "علامة: الآية ")).firstMatch
        return e.waitForExistence(timeout: 60) ? e.label.replacingOccurrences(of: "علامة: ", with: "") : ""
    }
    /** The bars go as one reads down, and come back with a small move up. */
    func bars() { app.swipeDown(velocity: .slow); sleep(2) }
    func start() -> Bool {
        app.launch()
        let there = from() != ""
        if !there { shot("lost"); say("   the page has: " + app.webViews.staticTexts.allElementsBoundByIndex.prefix(20).map { $0.label }.joined(separator: " | ")) }
        sleep(5)
        return there
    }
    func options() -> Bool {
        let b = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "خيارات")).firstMatch
        guard b.waitForExistence(timeout: 20), b.isHittable else { shot("lost-options"); say("   buttons there: " + app.webViews.buttons.allElementsBoundByIndex.prefix(24).map { $0.label }.joined(separator: " | ")); return false }
        b.tap(); sleep(3)
        return thing("طريقة القراءة").waitForExistence(timeout: 15)
    }
    func shut() {
        let x = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS %@", "إغلاق")).firstMatch
        if x.exists, x.isHittable { x.tap() }
        sleep(2)
    }

    /** Each sheet of the options as it opens, a picture a second (cloud.sh, «sheets» in LIST): in run 52328266359 the size's was a plain grey screen,
     *  the bar and the text gone with it, four seconds after the press, and the ways' and the prints' had not come yet. */
    func testSheets() {
        guard check(start(), "the sura opens") else { return }
        for (n, row) in [("ways", "طريقة القراءة"), ("prints", "المصاحف"), ("size", "الخط والحجم"), ("size-again", "الخط والحجم")] {
            guard check(options(), "«…» before \(n)") else { return }
            thing(row).tap()
            let t = Date()
            for i in 1...12 {
                shot("sheet-\(n)-\(String(format: "%02d", i))")
                say("   \(n) \(i): \(String(format: "%.1f", Date().timeIntervalSince(t))) s")
                usleep(700_000)
            }
            shut()
        }
    }

    /** The last place alone, three times over, each from where the one before left it (cloud.sh, «why» in LIST): told, not judged. */
    func testPlace() {
        var kept = true
        // the fourth time near the sura's end, where the browser takes the page back as the text grows shorter (review-reader-place-1228.md: the
        // place was written as the sura's start): to its foot, and back by two slow moves
        for n in 1...4 {
            // (a sura that never came is a fall, not a pass of nothing: run 52364047211, the machine without a network)
            guard check(start(), "\(n): the sura opens") else { return }
            let opened = from()
            for _ in 0..<(n == 1 ? 4 : n == 4 ? 16 : 1) { app.swipeUp(velocity: .fast); usleep(900_000) }
            sleep(2)
            bars()
            if n == 4 { bars() }
            let left = from()
            sleep(4)
            app.terminate()
            guard check(start(), "\(n): opened again") else { return }
            let again = from()
            say("   \(n): opened at «\(opened)», left at «\(left)», opened again at «\(again)»")
            shot("place-\(n)")
            sleep(3)
            app.terminate()
            guard check(start(), "\(n): opened with nothing read") else { return }
            let still = from()
            say("   \(n): and with nothing read, opened at «\(still)»")
            shot("place-\(n)-still")
            if again != left || still != left || left == "" { kept = false }
            sleep(3)
            app.terminate()
        }
        check(kept, "each time opened at the ayah it was left at, and still there with nothing read")
    }

    func testRead() {
        guard check(start(), "the sura opens, and the bar says the ayah at its top") else { return }
        shot("1-opened")
        let first = from()
        check(first == "الآية ١", "at its first ayah: «\(first)»")

        for _ in 0..<4 { app.swipeUp(velocity: .fast); usleep(900_000) }
        sleep(2)
        shot("2-read-on")
        bars()
        let left = from()
        check(left != "الآية ١" && left != "", "read on: «\(left)»")
        shot("3-bars-back")
        sleep(3)
        app.terminate()
        guard check(start(), "opened again after the app was shut") else { return }
        shot("4-again")
        check(from() == left, "at the ayah it was left at: «\(from())», left at «\(left)»")

        guard check(options(), "«…» opens its rows") else { return }
        shot("5-options")
        for row in ["القارئ", "طريقة القراءة", "المصاحف", "القراءات", "الخط والحجم", "تكرار الآيات", "السورة على جهازك", "من أول السورة", "عن هذه الطبعة والتلاوة"] {
            check(thing(row).exists, "a row: «\(row)»")
        }
        thing("طريقة القراءة").tap(); sleep(3)
        shot("6-ways")
        let ayat = thing("آية آية")
        if check(ayat.waitForExistence(timeout: 15) && ayat.isHittable, "the two ways of reading") {
            ayat.tap(); sleep(4)
            shut()
            shot("7-ayat")
            check(from() == left, "the ayat, at the same ayah: «\(from())»")
        }
        for (n, row) in [("8-prints", "المصاحف"), ("9-size", "الخط والحجم")] {
            guard check(options(), "«…» again") else { return }
            thing(row).tap(); sleep(4)
            shot(n)
            shut()
        }
        guard check(options(), "«…» for the beginning") else { return }
        let begin = thing("من أول السورة")
        for _ in 0..<3 where !begin.isHittable { app.swipeUp(velocity: .slow); sleep(1) }
        begin.tap(); sleep(4)
        check(from() == "الآية ١", "«من أول السورة»: «\(from())»")
        shot("10-beginning")
    }
}
