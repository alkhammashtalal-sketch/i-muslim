// ask-tabbar-140, review condition 4, with real taps: on the «اسأل» start screen (B19, VITE_POLISH_ASK=on) the question
// box tapped brings the software keyboard up (the simulator's hardware keyboard off), and the box stays wholly in
// sight above the keyboard with the floating bar of tabs never over it. Drives the installed TEST build (VITE_SKY_TEST=1)
// by its identifier; the app's own /sky-test.json opens it on /ask in the shot's language. Its shots and the measured
// frames go to SHOTS_DIR on the Mac. Run (the app installed on a booted simulator, ~/.lock-sim held):
//   TEST_RUNNER_SHOTS_DIR=<dir> TEST_RUNNER_SHOT_TAG=<tag> xcodebuild test -project scripts/ios-uitest/ask-tabbar-140/AskUITests.xcodeproj \
//     -scheme AskUITests -destination "id=<simulator udid>" -derivedDataPath <tmp>
// Real-device behaviour is not this test: «ينتظر جهاز طلال».
import XCTest

final class AskUITests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.alkhammashtalal.imuslim")
    let env = ProcessInfo.processInfo.environment
    var shots: String { env["SHOTS_DIR"] ?? "/tmp" }
    var tag: String { env["SHOT_TAG"] ?? "kb" }

    func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        try? png.write(to: URL(fileURLWithPath: "\(shots)/\(tag)-\(name)-sim.png"))
        let a = XCTAttachment(data: png, uniformTypeIdentifier: "public.png"); a.name = name; a.lifetime = .keepAlways; add(a)
    }

    func testBoxOverTheKeyboard() throws {
        app.launch()
        let field = app.textViews.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 20), "the question box on /ask")
        sleep(3)
        field.tap()
        let kb = app.keyboards.firstMatch
        XCTAssertTrue(kb.waitForExistence(timeout: 6), "the software keyboard up")
        sleep(2)
        // the keyboard's own first-run card («slide to type») if the simulator's prefs did not keep it away: tapped through
        for name in ["Continue", "متابعة", "استمرار"] where app.buttons[name].exists { app.buttons[name].tap(); sleep(1) }
        XCTAssertFalse(app.staticTexts["Slide to Type"].exists, "the keyboard, not its «slide to type» card")
        shot("keyboard")
        let screen = app.frame
        let f = field.frame
        let k = kb.frame
        // the bar's tabs (links), where they stand on the screen and not under the keyboard
        let tabs = app.links.allElementsBoundByIndex.map { $0.frame }.filter { !$0.isEmpty && $0.intersects(screen) && !k.contains($0) }
        let over = tabs.filter { $0.intersects(f) }
        let line = "{\"screen\":\"\(screen)\",\"field\":\"\(f)\",\"keyboard\":\"\(k)\",\"tabsInSight\":\(tabs.count),\"tabsOverField\":\(over.count)}"
        try? line.write(toFile: "\(shots)/\(tag)-frames.json", atomically: true, encoding: .utf8)
        XCTAssertGreaterThanOrEqual(f.minY, screen.minY, "the box's top on the screen: \(line)")
        XCTAssertLessThanOrEqual(f.maxY, k.minY + 0.5, "the box above the keyboard: \(line)")
        XCTAssertTrue(over.isEmpty, "the bar never over the box: \(line)")
        app.typeText("ما")
        sleep(1)
        shot("typed")
        XCTAssertLessThanOrEqual(field.frame.maxY, kb.frame.minY + 0.5, "still above the keyboard after typing")
    }
}
