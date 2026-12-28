# TitleIndexPlugin.swift made to tell each of its steps, in a TEST build alone (cloud.sh spotlight): in run 52323984236 the plugin was handed the 157
# titles twice and never answered. Which step is silent; does the phone's common index answer where the app's own named one does not; and what does
# each hold a minute later (asked of the index itself, without the search's screen)? What the app does is not changed, only told.
import sys
p = sys.argv[1]
s = open(p, encoding='utf-8').read()
def put(a, b):
    global s
    assert s.count(a) == 1, (a, s.count(a))
    s = s.replace(a, b)
put('''        let state = Data(mark.utf8)
        index.fetchLastClientState { had, _ in
''', '''        let state = Data(mark.utf8)
        titleWhy("fetch: asked")
        titleWhyLater()
        index.fetchLastClientState { had, why in
            titleWhy("fetch: \\(had.map { String(decoding: $0, as: UTF8.self) } ?? "no mark") \\(String(describing: why))")
''')
put('''            index.deleteAllSearchableItems { error in
''', '''            index.deleteAllSearchableItems { error in
                titleWhy("delete: \\(String(describing: error))")
''')
put('''index.endBatch(withClientState: state) { error in done(''', '''index.endBatch(withClientState: state) { error in titleWhy("batch: \\(String(describing: error))"); done(''')
s += '''
private let titleWhyFrom = Date()
private var titleWhyKept: [CSSearchQuery] = []
private func titleWhy(_ words: String) {
    print("TITLEWHY native \\(Int(Date().timeIntervalSince(titleWhyFrom) * 1000)) \\(words)")
    fflush(stdout)
}
private func titleWhyLater() {
    CSSearchableIndex.default().indexSearchableItems([TitleIndex.item(url: "imuslim://quran/19", title: "common index", keywords: [])]) { titleWhy("common index: \\(String(describing: $0))") }
    for after in [15.0, 55.0] {
        DispatchQueue.main.asyncAfter(deadline: .now() + after) {
            var n = 0, some: [String] = []
            let q = CSSearchQuery(queryString: "title == \\"*\\"cd", queryContext: { let c = CSSearchQueryContext(); c.fetchAttributes = ["title"]; return c }())
            q.foundItemsHandler = { items in n += items.count; some += items.prefix(3).compactMap { $0.attributeSet.title } }
            q.completionHandler = { titleWhy("held after \\(Int(after)) s: \\(n) \\(some.prefix(4)) \\(String(describing: $0))") }
            titleWhyKept.append(q); q.start()
        }
    }
}
'''
open(p, 'w', encoding='utf-8').write(s)
