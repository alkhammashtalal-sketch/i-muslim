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

    /** «٩ من ١٢», as the reading mode says it. */
    func place() -> String? {
        app.webViews.staticTexts.matching(NSPredicate(format: "label MATCHES %@", "[٠-٩]+ من [٠-٩]+")).allElementsBoundByIndex.first?.label
    }

    struct Seen { let label: String; let frame: CGRect }
    /** All that the phone's search shows with a name, but the keyboard's keys; the marks of direction taken out of the names. */
    func seen() -> [Seen] {
        guard let root = try? search.snapshot() else { return [] }
        var out: [Seen] = []
        func walk(_ e: XCUIElementSnapshot) {
            if e.elementType == .keyboard { return }
            let bare = String(e.label.unicodeScalars.filter { !(0x200B...0x200F).contains($0.value) && !(0x202A...0x202E).contains($0.value) && !(0x2066...0x2069).contains($0.value) })
            if bare.count > 1 { out.append(Seen(label: bare, frame: e.frame)) }
            e.children.forEach(walk)
        }
        walk(root)
        return out
    }
    /** The app's own result: under the app's name in the list, never the browser's suggestion of the same words over it (run 52349805314 pressed
     *  that one for «القبلة»), with every word of the title in it. */
    func own(_ title: String) -> Seen? {
        let all = seen()
        guard let head = all.first(where: { $0.label == "مسلم" && $0.frame.height < 60 }) else { return nil }
        let words = title.split(separator: " ").map(String.init).filter { $0 != "•" }
        return all.filter { x in x.frame.minY >= head.frame.maxY - 4 && x.frame.height < 140 && words.allSatisfy { x.label.contains($0) } }.min { $0.frame.minY < $1.frame.minY }
    }

    /** What is typed, the result's name whole, and the words the right page has; `first`: it stands on the first of its adhkar. `shut`: the app
     *  closed before the search, or left behind it as it was. */
    func find(_ tag: String, _ typed: String, _ title: String, _ page: [String], first: Bool = false, shut: Bool = true) {
        if shut {
            app.terminate()
            _ = app.wait(for: .notRunning, timeout: 20)
        }
        XCUIDevice.shared.press(.home); sleep(2)
        XCUIDevice.shared.press(.home); sleep(2)
        phone.swipeDown(); sleep(3)
        let field = search.descendants(matching: .any).matching(identifier: "SpotlightSearchField").firstMatch
        let open = field.waitForExistence(timeout: 20)
        if !open { shot("lost-\(tag)"); say("   the search has: " + search.debugDescription.prefix(1500)) }
        guard check(open, "\(tag): the phone's search opens") else { return }
        field.tap()
        // the last words out by the field's own button: iOS 18.5 keeps them, and the new ones were typed on to them (run 52354258462)
        let clear = search.buttons.matching(NSPredicate(format: "label == %@", "Clear text")).firstMatch
        if clear.waitForExistence(timeout: 3) { clear.tap(); sleep(1); if !clear.exists { field.tap() } }
        field.typeText(typed); sleep(6)
        shot("\(tag)-1-typed")
        say("   the field has: \((field.value as? String) ?? "nothing")")
        var hit = own(title)
        for _ in 0..<6 where hit == nil { sleep(5); hit = own(title) }
        say("   results there: " + seen().map { "\($0.label) @\(Int($0.frame.midY))" }.joined(separator: " | "))
        guard check(hit != nil, "\(tag): «\(typed)» finds «\(title)» under the app's name"), let at = hit?.frame else { return }
        say("   pressed: \(hit!.label) @\(Int(at.midX)),\(Int(at.midY))")
        search.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: at.midX, dy: at.midY)).tap()
        check(app.wait(for: .runningForeground, timeout: 40), "\(tag): the result opens the app, which was \(shut ? "shut" : "behind")")
        var all = true
        for w in page { let there = thing(w).waitForExistence(timeout: 60); if !there { say("   not on the page: \(w)") }; all = all && there }
        sleep(4)
        shot("\(tag)-2-page")
        say("   the page has: " + app.webViews.staticTexts.allElementsBoundByIndex.prefix(24).map { $0.label }.joined(separator: " | "))
        check(all, "\(tag): on its own page (\(page.joined(separator: "، ")))")
        // the first dhikr: the old screen has no «السابق» there; the reading mode says «١ من ١٢» and its «السابق» cannot be pressed (run 52363991632)
        if first {
            let before = app.webViews.buttons.matching(NSPredicate(format: "label == %@", "السابق")).firstMatch
            let count = place()
            say("   the place: \(count ?? "not told"); «السابق»: \(before.exists ? (before.isEnabled ? "to be pressed" : "off") : "none")")
            check(before.exists ? !before.isEnabled && count?.hasPrefix("١ من") == true : true, "\(tag): on the first dhikr")
        }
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
        find("sleep", "أذكار النوم", "أذكار • النوم", ["النوم"], first: true)
        // the app left on a later dhikr of another list, and behind: the result opens its own page from the start (review-spotlight-1224.md)
        if #available(iOS 16.4, *) {
            app.terminate(); _ = app.wait(for: .notRunning, timeout: 20)
            XCUIDevice.shared.system.open(URL(string: "imuslim://mawaqif/travel?i=9&wp=1")!)
            check(app.wait(for: .runningForeground, timeout: 60) && thing("السفر").waitForExistence(timeout: 90), "behind: a widget's link opens the traveller's adhkar")
            sleep(6); shot("behind-0-travel")
            let at = place()
            say("   the place there: \(at ?? "not told")")
            check(at != nil && at?.hasPrefix("١ من") == false, "behind: on a later dhikr of them")
            find("behind", "أذكار النوم", "أذكار • النوم", ["النوم"], first: true, shut: false)
        }
        // (words of its own page: the home has «القبلة» too)
        find("qibla", "القبلة", "القبلة", ["بينك وبين مكة"])
    }
}
