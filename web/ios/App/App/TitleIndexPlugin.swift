import Capacitor
import CoreSpotlight
import UniformTypeIdentifiers

// The iPhone's search (QUEUE 24 December 11:43 item 3): the suras' names, the adhkar's situations and the app's pages,
// titles alone, from web/src/native/title-index.ts, which holds the list and its rules. Each item's identifier is the
// app's own link; a tap opens it as a widget's link does (SceneDelegate.swift, QuickActions.deliver), the app closed or
// not. Nothing of the person's is in the index, and it stays on the device (Core Spotlight's items are private to it).

enum TitleIndex {
    static let domain = "com.alkhammashtalal.imuslim.titles"
    /// An index of its own by name: only a named one keeps a client state (developer.apple.com/documentation/corespotlight/
    /// cssearchableindex, «beginBatch()»), the mark of the list it holds. A phone restored from a backup has no index and
    /// so no mark, and the list is written again; a mark in UserDefaults would have come back without it.
    static let index = CSSearchableIndex(name: "titles")

    /// The app's link of a tapped search result, or nil for any other activity.
    static func url(_ activity: NSUserActivity) -> URL? {
        guard activity.activityType == CSSearchableItemActionType,
              let id = activity.userInfo?[CSSearchableItemActivityIdentifier] as? String,
              let url = URL(string: id), url.scheme == "imuslim" else { return nil }
        return url
    }

    static func item(url: String, title: String, keywords: [String]) -> CSSearchableItem {
        let set = CSSearchableItemAttributeSet(contentType: .text)
        set.title = title
        set.keywords = keywords
        let item = CSSearchableItem(uniqueIdentifier: url, domainIdentifier: domain, attributeSet: set)
        // The default is a month: the titles stay for as long as the app does.
        item.expirationDate = .distantFuture
        return item
    }

    /// Replaces the list, unless the index holds it already. Answers whether it was written.
    static func update(mark: String, items: [CSSearchableItem], done: @escaping (Bool, Error?) -> Void) {
        guard CSSearchableIndex.isIndexingAvailable() else { return done(false, nil) }
        let state = Data(mark.utf8)
        index.fetchLastClientState { had, _ in
            if had == state { return done(false, nil) }
            // All of it, not by the domain: only so is the mark forgotten too (CSSearchableIndex.h). Stopped between the
            // two, the index would keep the old list's mark with nothing in it, and that list never be written again.
            index.deleteAllSearchableItems { error in
                if let error { return done(false, error) }
                index.beginBatch()
                index.indexSearchableItems(items)
                index.endBatch(withClientState: state) { error in done(error == nil, error) }
            }
        }
    }
}

@objc(TitleIndexPlugin)
public class TitleIndexPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TitleIndexPlugin"
    public let jsName = "TitleIndex"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        guard let mark = call.getString("mark"), !mark.isEmpty, let list = call.getArray("items") as? [JSObject] else {
            return call.reject("mark and items")
        }
        let items = list.compactMap { o -> CSSearchableItem? in
            guard let url = o["url"] as? String, url.hasPrefix("imuslim://"), let title = o["title"] as? String, !title.isEmpty else { return nil }
            return TitleIndex.item(url: url, title: title, keywords: (o["keywords"] as? [JSValue])?.compactMap { $0 as? String } ?? [])
        }
        TitleIndex.update(mark: mark, items: items) { written, error in
            if let error { return call.reject(error.localizedDescription) }
            call.resolve(["written": written])
        }
    }
}
