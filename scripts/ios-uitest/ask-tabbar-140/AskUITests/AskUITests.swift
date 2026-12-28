// ask-tabbar-140, review condition 4, with real taps: on the «اسأل» start screen (B19, VITE_POLISH_ASK=on) the question
// box tapped brings the software keyboard up (the simulator's hardware keyboard off), and the box stays wholly in
// sight above the keyboard with the floating bar of tabs never over it. Drives the installed TEST build (VITE_SKY_TEST=1)
// by its identifier; the app's own /sky-test.json opens it on /ask in the shot's language. Its shots and the measured
// frames go to SHOTS_DIR on the Mac. Run (the app installed on a booted simulator, ~/.lock-sim held):
//   TEST_RUNNER_SHOTS_DIR=<dir> TEST_RUNNER_SHOT_TAG=<tag> xcodebuild test -project scripts/ios-uitest/ask-tabbar-140/AskUITests.xcodeproj \
//     -scheme AskUITests -destination "id=<simulator udid>" -derivedDataPath <tmp>
// Real-device behaviour is not this test: «ينتظر جهاز طلال».
// fix-f4-kb-1221 (CLAUDE.md §8 «حتى لا يتكرر» 4): the status area with the keyboard up is compared pixel for pixel with
// the same area before the tap (the page at rest): no page text may pass under the clock. FIELD=searchField or textField
// takes the first such field (the library's or the settings' search) instead of the question box, OPEN=<label> taps
// that button first (the settings' sheet); STATUS_PT overrides the status area's height (20 pt on the SE, 62 on the
// 17 Pro Max).
import XCTest
import UIKit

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

    /** The status area's height in points: the SE's 20, else the notched phones' 62 (the 17 Pro Max), or STATUS_PT. */
    func statusPt(_ screen: CGRect) -> CGFloat {
        if let v = env["STATUS_PT"], let d = Double(v) { return CGFloat(d) }
        return screen.height <= 667 ? 20 : 62
    }

    /** The status area of two shots compared: the share of its pixels that differ by more than 40 (of 255) in a channel,
     *  outside the status bar's own glyphs (the clock, the signal, the battery), which both shots carry alike. */
    func statusDiff(_ a: XCUIScreenshot, _ b: XCUIScreenshot, pt: CGFloat) -> (share: Double, worst: Int) {
        func rgba(_ img: UIImage) -> (data: [UInt8], w: Int, h: Int) {
            let cg = img.cgImage!
            let w = cg.width, h = cg.height
            var data = [UInt8](repeating: 0, count: w * h * 4)
            let ctx = CGContext(data: &data, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
            ctx.draw(cg, in: CGRect(x: 0, y: 0, width: w, height: h))
            return (data, w, h)
        }
        let x = rgba(a.image), y = rgba(b.image)
        let scale = CGFloat(x.w) / app.frame.width
        let rows = min(Int(pt * scale), x.h, y.h)
        var bad = 0, all = 0, worst = 0
        for r in 0..<rows {
            for c in 0..<min(x.w, y.w) {
                let i = (r * x.w + c) * 4, j = (r * y.w + c) * 4
                var d = 0
                for k in 0..<3 { d = max(d, abs(Int(x.data[i + k]) - Int(y.data[j + k]))) }
                all += 1
                worst = max(worst, d)
                if d > 40 { bad += 1 }
            }
        }
        return (all == 0 ? 0 : Double(bad) / Double(all), worst)
    }

    func testBoxOverTheKeyboard() throws {
        app.launch()
        // OPEN: a button to tap first (the settings' sheet, by its label); FIELD: the kind of field to type in
        if let open = env["OPEN"], !open.isEmpty {
            // any kind: a button that opens a dialog (aria-haspopup) comes to XCTest as a pop-up button
            let b = app.descendants(matching: .any)[open].firstMatch
            XCTAssertTrue(b.waitForExistence(timeout: 20), "the button «\(open)»")
            sleep(2)
            b.tap()
            sleep(3)
        }
        let kind = env["FIELD"] ?? "textView"
        let field = kind == "searchField" ? app.searchFields.firstMatch : kind == "textField" ? app.textFields.firstMatch : app.textViews.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 20), "the field (\(kind)) on the page")
        sleep(3)
        let rest = XCUIScreen.main.screenshot()
        try? rest.pngRepresentation.write(to: URL(fileURLWithPath: "\(shots)/\(tag)-rest-sim.png"))
        // a field that rests behind the floating bar (the reciters' search on the SE in Arabic): the page moved up first, as a person
        // does, or the press is the bar's own (cloud run 52298371401 pressed «اسأل», and the home came)
        for _ in 0..<3 where app.links.allElementsBoundByIndex.contains(where: { !$0.frame.isEmpty && $0.frame.intersects(field.frame) }) {
            app.swipeUp(velocity: .slow)
            sleep(2)
        }
        let at = field.frame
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
        XCTAssertGreaterThanOrEqual(f.minY, screen.minY, "the box's top on the screen: \(line)")
        XCTAssertLessThanOrEqual(f.maxY, k.minY + 0.5, "the box above the keyboard: \(line)")
        XCTAssertTrue(over.isEmpty, "the bar never over the box: \(line)")
        // the page at its own scale: WebKit enlarges it for a field under 16 px, and its edge is cut (cloud run 51630045008)
        XCTAssertEqual(f.width, at.width, accuracy: 1, "the page not enlarged (the field \(at) at rest): \(line)")
        XCTAssertEqual(f.minX, at.minX, accuracy: 1, "the page not moved sideways (the field \(at) at rest): \(line)")
        app.typeText("ما")
        sleep(1)
        shot("typed")
        XCTAssertLessThanOrEqual(field.frame.maxY, kb.frame.minY + 0.5, "still above the keyboard after typing")
        // the field whole over the keyboard's own bar too (the «Done» row, not in the keyboard's frame), and not covered by
        // the page's sticky head (the reciters' search on the SE, fix-f4-kb-1221)
        let bar = app.toolbars.firstMatch
        let top = bar.exists ? min(bar.frame.minY, kb.frame.minY) : kb.frame.minY
        XCTAssertLessThanOrEqual(field.frame.maxY, top + 0.5, "the field whole over the keyboard's bar (top \(top))")
        XCTAssertTrue(field.isHittable, "the field not covered: \(field.frame)")
        // §8 «حتى لا يتكرر» 4: the status area with the keyboard up is the page's own, as at rest
        let typed = XCUIScreen.main.screenshot()
        let pt = statusPt(screen)
        var d = statusDiff(rest, typed, pt: pt)
        var against = "rest"
        // or as the same page moved, without the keyboard: a premium page's painted header is its small self then (the
        // library, scrolled to its search), and its picture may still have been on its way when the first shot was taken
        if d.share >= 0.01 {
            let done = app.toolbars.firstMatch.buttons.allElementsBoundByIndex.last
            if let done, done.exists { done.tap() }
            _ = kb.waitForNonExistence(timeout: 5)
            app.swipeUp()
            sleep(2)
            let moved = XCUIScreen.main.screenshot()
            try? moved.pngRepresentation.write(to: URL(fileURLWithPath: "\(shots)/\(tag)-moved-sim.png"))
            XCTAssertFalse(app.keyboards.firstMatch.exists, "the page moved with no keyboard, for the comparison")
            let m = statusDiff(moved, typed, pt: pt)
            if m.share < d.share { d = m; against = "moved" }
        }
        let full = "{\"screen\":\"\(screen)\",\"field\":\"\(f)\",\"keyboard\":\"\(k)\",\"tabsInSight\":\(tabs.count),\"tabsOverField\":\(over.count),\"statusPt\":\(pt),\"statusAgainst\":\"\(against)\",\"statusDiffShare\":\(d.share),\"statusDiffWorst\":\(d.worst)}"
        try? full.write(toFile: "\(shots)/\(tag)-frames.json", atomically: true, encoding: .utf8)
        XCTAssertLessThan(d.share, 0.01, "the status area with the keyboard up as the page alone has it, at rest or moved: \(full)")
    }
}
