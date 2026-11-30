import Foundation

// «أذكار» in the widget itself (add-on 0072-add264, Talal 29 Nov 20:44): the list of the sections, a section opened
// with a tap, its adhkar page by page with «التالي» and «السابق», and back to the list, all inside the widget (iOS 17's
// Button + App Intent, PageIntents.swift AdhkarNavIntent). The state «list / section / page» is kept in the App Group
// per widget size and choice of sections; a widget set to one section shows that section alone, as build 33 did.
// Foundation only, so worker/test/widget-adhkar-nav-0072-add264.test.ts compiles it with its walk and checks it.

/// Where an adhkar widget is: its list's page (kept while a section is open, so «back» returns to it), the open
/// section (nil on the list), and the page in that section.
struct AdhkarNavState: Equatable {
    var listPage = 0
    var section: String? = nil
    var page = 0

    /// «v1|<list page>|<section or ->|<page>» in the App Group.
    var encoded: String { "v1|\(listPage)|\(section ?? "-")|\(page)" }

    init(listPage: Int = 0, section: String? = nil, page: Int = 0) {
        self.listPage = listPage
        self.section = section
        self.page = page
    }

    init?(encoded: String) {
        let p = encoded.split(separator: "|", omittingEmptySubsequences: false).map(String.init)
        guard p.count == 4, p[0] == "v1", let l = Int(p[1]), let g = Int(p[3]), !p[2].isEmpty else { return nil }
        self.listPage = max(0, l)
        self.section = p[2] == "-" ? nil : p[2]
        self.page = max(0, g)
    }
}

/// What a button in the widget does.
enum AdhkarNavAction: Equatable {
    /// Open a section at its first page.
    case open(String)
    /// Back to the list, at the page it was on.
    case back
    /// «التالي» / «السابق» on what shows now (the list's pages or the section's), of `pages` pages.
    case next(pages: Int)
    case prev(pages: Int)

    /// As an intent's two plain parameters carry it (PageIntents.swift AdhkarNavIntent): «open» with the section's id,
    /// «back», «next» and «prev» with the pages.
    var verb: String {
        switch self {
        case .open: return "open"
        case .back: return "back"
        case .next: return "next"
        case .prev: return "prev"
        }
    }

    static func from(verb: String, item: String, pages: Int) -> AdhkarNavAction? {
        switch verb {
        case "open": return item.isEmpty ? nil : .open(item)
        case "back": return .back
        case "next": return .next(pages: pages)
        case "prev": return .prev(pages: pages)
        default: return nil
        }
    }
}

enum AdhkarNav {
    /// «التالي» from the last page returns to the first, «السابق» stops at the first (NameViews.swift NamePaging, as the
    /// other text widgets turn).
    static func next(_ page: Int, pages: Int) -> Int { pages > 0 ? (min(max(0, page), pages - 1) + 1) % pages : 0 }
    static func prev(_ page: Int, pages: Int) -> Int { pages > 0 ? max(0, min(page, pages - 1) - 1) : 0 }

    static func apply(_ s: AdhkarNavState, _ a: AdhkarNavAction) -> AdhkarNavState {
        var o = s
        switch a {
        case .open(let id):
            o.section = id
            o.page = 0
        case .back:
            o.section = nil
            o.page = 0
        case .next(let n):
            if o.section == nil { o.listPage = next(o.listPage, pages: n) } else { o.page = next(o.page, pages: n) }
        case .prev(let n):
            if o.section == nil { o.listPage = prev(o.listPage, pages: n) } else { o.page = prev(o.page, pages: n) }
        }
        return o
    }

    /// The state to draw with the sections the widget has now: one section chosen is that section alone (no list); a
    /// section no longer there is the list; the list's page within its pages.
    static func resolve(_ s: AdhkarNavState, ids: [String], family: String) -> AdhkarNavState {
        if ids.count == 1 { return AdhkarNavState(listPage: 0, section: ids[0], page: s.section == ids[0] ? s.page : 0) }
        var o = s
        o.listPage = min(max(0, o.listPage), max(0, listPages(ids.count, family: family) - 1))
        if let id = o.section, !ids.contains(id) {
            o.section = nil
            o.page = 0
        }
        return o
    }

    /// Whether the widget has a list to go back to.
    static func hasList(_ ids: [String]) -> Bool { ids.count > 1 }

    /// The list's rows and columns at each size: small 3 × 1, medium 3 × 2, large 6 × 2.
    static func grid(_ family: String) -> (rows: Int, cols: Int) {
        switch family {
        case "small": return (3, 1)
        case "large": return (6, 2)
        default: return (3, 2)
        }
    }

    static func perPage(_ family: String) -> Int { let g = grid(family); return g.rows * g.cols }

    static func listPages(_ count: Int, family: String) -> Int { max(1, (count + perPage(family) - 1) / perPage(family)) }

    /// The sections on one page of the list, in their order.
    static func slice(_ ids: [String], page: Int, family: String) -> [String] {
        let n = perPage(family), a = min(max(0, page) * n, ids.count)
        return Array(ids[a..<min(a + n, ids.count)])
    }

    /// The sections to show, in the app's order (WidgetData.More.adhkar.order, set by the reader in the app,
    /// web/src/v2/daily/mawaqif/WidgetOrder.tsx): the widget's choice, or every section when it chose none; only those
    /// the app wrote.
    static func ordered(order: [String], all: [String], chosen: [String]) -> [String] {
        let known = Set(all)
        var seq: [String] = []
        for id in order + all where known.contains(id) && !seq.contains(id) { seq.append(id) }
        if chosen.isEmpty { return seq }
        let pick = Set(chosen)
        let out = seq.filter { pick.contains($0) }
        return out.isEmpty ? seq : out
    }
}

/// The state kept in the App Group, one per widget size and choice of sections (a widget has no identity of its own).
enum AdhkarNavStore {
    static let key = "adhkarWidget.nav"

    static func scope(family: String, ids: [String]) -> String { "\(family)|\(ids.joined(separator: ","))" }

    static func load(_ scope: String, _ defaults: UserDefaults?) -> AdhkarNavState {
        defaults?.string(forKey: "\(key).\(scope)").flatMap { AdhkarNavState(encoded: $0) } ?? AdhkarNavState()
    }

    static func save(_ s: AdhkarNavState, _ scope: String, _ defaults: UserDefaults?) {
        defaults?.set(s.encoded, forKey: "\(key).\(scope)")
    }

    @discardableResult
    static func apply(_ a: AdhkarNavAction, _ scope: String, _ defaults: UserDefaults?) -> AdhkarNavState {
        let s = AdhkarNav.apply(load(scope, defaults), a)
        save(s, scope, defaults)
        return s
    }
}
