// Add-on 0072-add286 §2 with real taps: «اسأل» in the bottom bar puts the caret in the question box and brings the
// keyboard up, from the home page, the library and «عن التطبيق». Drives the installed app by its identifier (the app's
// own project has no UI-test target); its shots go to SHOTS_DIR on the Mac. Run (the app installed on a booted simulator):
//   TEST_RUNNER_SHOTS_DIR=<dir> xcodebuild test -project scripts/ios-uitest/ask286/AskUITests.xcodeproj -scheme AskUITests \
//     -destination "id=<simulator udid>" -derivedDataPath <tmp>
// A device of the default set made for the run and deleted after (xcodebuild test sees no other set; web/scripts keep to
// their own). Passed on 5 December 2026 (iPhone 16e, iOS 26.3, ask286): home, library and «عن التطبيق», each with the keyboard up.
import XCTest

final class AskUITests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "com.alkhammashtalal.imuslim")
    let shots = ProcessInfo.processInfo.environment["SHOTS_DIR"] ?? "/tmp"

    func shot(_ name: String) {
        let png = XCUIScreen.main.screenshot().pngRepresentation
        try? png.write(to: URL(fileURLWithPath: "\(shots)/\(name).png"))
        let a = XCTAttachment(data: png, uniformTypeIdentifier: "public.png"); a.name = name; a.lifetime = .keepAlways; add(a)
    }

    func link(_ label: String) -> XCUIElement {
        let l = app.links.matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
        return l
    }

    func keyboardDown() {
        // the keyboard's own «Done» (its accessory bar), then the page pulled down a little so the bar shows again
        for name in ["تم", "Done"] where app.buttons[name].exists { app.buttons[name].tap(); break }
        if app.keyboards.count > 0 { app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.12)).tap() }
        _ = app.keyboards.firstMatch.waitForNonExistence(timeout: 3)
        app.swipeDown()
        sleep(1)
    }

    func askAndCheck(_ from: String) {
        let ask = link("اسأل")
        XCTAssertTrue(ask.waitForExistence(timeout: 10), "«اسأل» in the bar (\(from))")
        ask.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 6), "keyboard up after «اسأل» from \(from)")
        let field = app.textViews.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 3), "question box (\(from))")
        XCTAssertTrue((field.value(forKey: "hasKeyboardFocus") as? Bool) ?? false, "caret in the question box (\(from))")
        app.typeText("ما")
        sleep(1)
        shot("island-ask-from-\(from)")
        XCTAssertTrue(((field.value as? String) ?? "").contains("ما"), "typed into the question box (\(from))")
    }

    func testAskFromBarEverywhere() throws {
        app.launch()
        // the welcome at every launch: «ابدأ»
        let start = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "ابدأ")).firstMatch
        if start.waitForExistence(timeout: 12) { start.tap() }
        // and, at the first opening of 1.4.0, what is newly on (v2/journey): «لاحقًا»
        let later = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", "لاحقًا")).firstMatch
        if later.waitForExistence(timeout: 5) { later.tap() }
        sleep(3)
        shot("island-home-before-tap")
        askAndCheck("home")
        keyboardDown()
        let lib = link("المكتبة")
        XCTAssertTrue(lib.waitForExistence(timeout: 5))
        lib.tap()
        sleep(3)
        shot("island-library-before-tap")
        askAndCheck("library")
        keyboardDown()
        let about = link("عن التطبيق")
        XCTAssertTrue(about.waitForExistence(timeout: 5))
        about.tap()
        sleep(3)
        shot("island-about-before-tap")
        askAndCheck("about")
    }
}
