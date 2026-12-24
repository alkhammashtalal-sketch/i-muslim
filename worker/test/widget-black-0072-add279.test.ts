// Add-on 0072-add279 §1 (Talal 3 Dec 10:46): the large adhkar widget of 1.3.1 turned black on his phone (2 Dec 23:49).
// The widget must never be black or empty: one decoded copy of the app's file shared by every widget of the extension
// (WidgetData.swift WidgetStore/WidgetDecodeCache), the sections with a dhikr in them only, a choice of sections that no
// longer exist read as all of them, and when nothing of the app's can be shown the fixed dhikr (AdhkarNav.swift
// AdhkarFallback), one of the app's own adhkar copied byte for byte. The Swift is compiled here on the Mac and run; the
// fixed dhikr is checked against data/mawaqif.json and data/hisn-meanings/en.json; the views' wiring is read from the
// Swift. The home countdown uses the reader's digits like the rest of the widget (Talal's «5:29:46» among Arabic digits).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const W = 'web/ios/App/MuslimWidgets'

const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canSwift = process.platform === 'darwin' && has('xcrun', ['--find', 'swiftc'])

const MAIN = `import Foundation
let a = CommandLine.arguments
func out(_ o: [String: Any]) {
    let d = try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])
    print(String(data: d, encoding: .utf8)!)
}
let list = { (x: String) in x.split(separator: ",").map(String.init) }
switch a[1] {
case "decode":
    // decode <file>: what every widget reads, never a crash
    if let d = WidgetStore.decode(FileManager.default.contents(atPath: a[2])) {
        let cats = d.more?.adhkar?.cats ?? []
        out(["ok": true, "lang": d.lang, "more": d.more != nil, "cats": cats.count, "items": cats.reduce(0) { $0 + $1.items.count }])
    } else {
        out(["ok": false])
    }
case "cache":
    // sixteen widgets asking at once decode once; a new stamp decodes again; no file is never kept
    let c = WidgetDecodeCache<Int>()
    let lock = NSLock()
    var ran = 0
    DispatchQueue.concurrentPerform(iterations: 16) { _ in
        _ = c.value(stamp: "a") { lock.lock(); ran += 1; lock.unlock(); usleep(20_000); return 1 }
    }
    let same = c.decodes
    _ = c.value(stamp: "b") { 2 }
    let kept = c.value(stamp: "b") { 3 } ?? -1
    c.clear()
    let again = c.value(stamp: "b") { 4 } ?? -1
    _ = c.value(stamp: "") { nil }
    _ = c.value(stamp: "") { nil }
    out(["same": same, "ran": ran, "kept": kept, "again": again, "total": c.decodes])
case "stamp":
    // stamp <file>: a file written again (atomically, as the app does) with the same bytes is a new file
    let u = URL(fileURLWithPath: a[2])
    let s0 = WidgetFileStamp.of(u)
    let bytes = try! Data(contentsOf: u)
    try! bytes.write(to: u, options: .atomic)
    let s1 = WidgetFileStamp.of(u)
    out(["first": s0, "second": s1, "none": WidgetFileStamp.of(URL(fileURLWithPath: a[2] + ".missing"))])
case "shown":
    // shown <order> <id:1|0,…> <chosen>
    let secs = list(a[3]).map { p -> (id: String, filled: Bool) in let q = p.split(separator: ":"); return (String(q[0]), q[1] == "1") }
    print(AdhkarNav.shown(order: list(a[2]), sections: secs, chosen: a.count > 4 ? list(a[4]) : []).joined(separator: ","))
case "reload":
    // reload <0|1> <day starts,> <now>
    print(Int(AdhkarNav.reloadAfter(hasSections: a[2] == "1", dayStarts: list(a[3]).compactMap { Double($0) }, now: Double(a[4])!)))
case "fallback":
    let p = AdhkarFallback.page(lang: a[2])
    out(["name": p.name, "intro": p.intro, "text": p.text, "attribution": p.attribution ?? NSNull(), "meaning": p.meaning ?? NSNull(),
         "credit": p.credit ?? NSNull(), "url": p.url, "hadith": AdhkarFallback.hadith, "grade": AdhkarFallback.grade,
         "intros": AdhkarFallback.intros, "names": AdhkarFallback.names])
case "navfb":
    // navfb <family> <taps…>: the fixed dhikr's pages through the App Group store, as AdhkarNavIntent turns them
    let suite = "adhkar-fb-test-\\(getpid())"
    let d = UserDefaults(suiteName: suite)!
    let scope = AdhkarNavStore.fallbackScope(family: a[2])
    for t in a.dropFirst(3) {
        let n = Int(t.dropFirst())!
        let s = AdhkarNavStore.apply(t.first == "n" ? .next(pages: n) : .prev(pages: n), scope, d)
        print(s.encoded)
    }
    d.removePersistentDomain(forName: suite)
default:
    print("?")
}
`

describe('the black adhkar widget (add279 §1): the Swift compiled on the Mac', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-black-'))
  const bin = path.join(dir, 'w279')
  const run = (...a: string[]) => execFileSync(bin, a, { encoding: 'utf8' }).trim()
  const json = (...a: string[]) => JSON.parse(run(...a))
  const file = (name: string, body: string | Buffer) => {
    const f = path.join(dir, name)
    fs.writeFileSync(f, body)
    return f
  }
  let payload: (lang: 'ar' | 'en', more: boolean) => Promise<Record<string, unknown>>

  beforeAll(async () => {
    const { adhkarBlock } = await import('../../web/src/native/widget-adhkar')
    // the shape the app writes (WidgetData.swift), with the app's own adhkar block; what the views need of the rest
    // is not what is checked here
    payload = async (lang, more) => {
      const part = { title: '', progress: '', none: '', fraction: 0, url: 'imuslim://today/adhkar' }
      const base: Record<string, unknown> = {
        v: 1, lang, rtl: lang === 'ar', built: 1_796_000_000_000, place: null,
        labels: { nextPrayer: '', remaining: '', after: '', ayahOfDay: '', hadithOfDay: '', tasbih: '', adhkarNow: '', cont: '', openApp: '', noPlace: '', names: {} },
        days: [],
        tasbih: { steps: [], step: 0, n: 0, after: false, total: 0, day: '', digits: lang === 'ar' ? '٠١٢٣٤٥٦٧٨٩' : '0123456789' },
        adhkar: { day: '', morning: part, evening: part },
      }
      if (more)
        base.more = {
          v: 1, look: 'sky', names: {},
          labels: { lastReading: '', fastingNext: '', fastingNone: '', hifz: '', noPlan: '', noKhatma: '', weather: {}, weatherTitle: '', qudsi: '', wird: '', khatma: '', fasting: '', shareTitle: '', shareSub: '', shareApp: '' },
          qudsiDays: [], fasting: [], links: [], share: { url: '' },
          adhkar: adhkarBlock(lang, []),
        }
      return base
    }
    if (!canSwift) return
    fs.mkdirSync(path.join(dir, 'src'))
    for (const f of ['AdhkarNav.swift', 'WidgetData.swift']) fs.copyFileSync(path.join(ROOT, W, f), path.join(dir, 'src', f))
    // the iftar's days in the widgets' file are the plan's own type (Shared/PrayerPlan.swift IftarPlan, Ramadan 1.4.0)
    fs.copyFileSync(path.join(ROOT, 'web/ios/App/Shared/PrayerPlan.swift'), path.join(dir, 'src', 'PrayerPlan.swift'))
    fs.writeFileSync(path.join(dir, 'src/main.swift'), MAIN)
    execFileSync('xcrun', ['swiftc', '-O', '-o', bin, ...['main.swift', 'AdhkarNav.swift', 'WidgetData.swift', 'PrayerPlan.swift'].map((f) => path.join(dir, 'src', f))], { stdio: 'pipe' })
  }, 240_000)

  it.runIf(canSwift)('the app’s file decodes with every section (Arabic and English); a 1.3 file with no 1.3.1 block decodes too', async () => {
    const ar = json('decode', file('ar.json', JSON.stringify(await payload('ar', true))))
    expect(ar).toMatchObject({ ok: true, lang: 'ar', more: true })
    expect(ar.cats).toBeGreaterThanOrEqual(20)
    expect(ar.items).toBeGreaterThan(ar.cats)
    expect(json('decode', file('en.json', JSON.stringify(await payload('en', true))))).toMatchObject({ ok: true, lang: 'en', cats: ar.cats })
    // a file written before build 32 (no «more»): decodes, and the widget shows the fixed dhikr, not a grid or nothing
    expect(json('decode', file('old.json', JSON.stringify(await payload('ar', false))))).toEqual({ ok: true, lang: 'ar', more: false, cats: 0, items: 0 })
  })

  it.runIf(canSwift)('no file, an empty one, half a file (a write cut short) or garbage: nil, never a crash', async () => {
    const full = JSON.stringify(await payload('ar', true))
    expect(json('decode', path.join(dir, 'none.json'))).toEqual({ ok: false })
    expect(json('decode', file('empty.json', ''))).toEqual({ ok: false })
    expect(json('decode', file('half.json', full.slice(0, full.length >> 1)))).toEqual({ ok: false })
    expect(json('decode', file('garbage.json', Buffer.from([0xff, 0xfe, 0x00, 0x7b])))).toEqual({ ok: false })
    expect(json('decode', file('wrong.json', '{"v":"one"}'))).toEqual({ ok: false })
  })

  it.runIf(canSwift)('one decoded copy for the whole extension: sixteen widgets at once decode once; a new file decodes again', () => {
    expect(json('cache')).toEqual({ same: 1, ran: 1, kept: 2, again: 4, total: 5 })
    const st = json('stamp', file('stamp.json', '{"a":1}'))
    expect(st.first).not.toBe('')
    expect(st.second).not.toBe(st.first) // the app's atomic write is a new file even with the same bytes
    expect(st.none).toBe('')
  })

  it.runIf(canSwift)('sections: an empty one is never shown; a choice of ids that no longer exist is every section, never none', () => {
    expect(run('shown', 'travel,sleep,home', 'travel:1,sleep:0,home:1')).toBe('travel,home')
    expect(run('shown', 'travel,sleep,home', 'travel:1,sleep:0,home:1', 'sleep')).toBe('travel,home') // chosen but empty
    expect(run('shown', 'travel,sleep,home', 'travel:1,sleep:1,home:1', 'evening,night')).toBe('travel,sleep,home') // ids of another version
    expect(run('shown', 'home,travel', 'travel:1,home:1', 'travel')).toBe('travel')
    expect(run('shown', '', 'travel:0,sleep:0', '')).toBe('') // nothing to show: the fixed dhikr
  })

  it.runIf(canSwift)('reload: the next day’s start or 3 hours, whichever is first (across midnight, two days on); nothing to show: 30 minutes', () => {
    const day = 86_400_000
    const h = 3_600_000
    const mid1 = Date.UTC(2026, 11, 2, 21) // 3 Dec 00:00 in Riyadh
    const now = mid1 - 11 * 60_000 // 2 Dec 23:49, Talal's screenshot
    const days = [mid1 - day, mid1, mid1 + day, mid1 + 2 * day].join(',')
    expect(Number(run('reload', '1', days, String(now)))).toBe(mid1) // midnight first
    expect(Number(run('reload', '1', days, String(mid1 + 1)))).toBe(mid1 + 1 + 3 * h) // then every 3 h, not 24
    // walked on two days from 23:49: never more than 3 h apart, and each midnight is a reload
    let t = now
    const seen: number[] = []
    while (t < now + 2 * day) {
      const n = Number(run('reload', '1', days, String(t)))
      expect(n - t).toBeLessThanOrEqual(3 * h)
      expect(n).toBeGreaterThan(t)
      seen.push(n)
      t = n
    }
    expect(seen).toContain(mid1)
    expect(seen).toContain(mid1 + day)
    expect(Number(run('reload', '1', [mid1 - day].join(','), String(now)))).toBe(now + 3 * h)
    expect(Number(run('reload', '0', [mid1].join(','), String(now)))).toBe(now + 30 * 60_000)
  })

  it.runIf(canSwift)('the fixed dhikr turns its pages as a section does (no list behind it)', () => {
    expect(run('navfb', 'small', 'n3', 'n3', 'n3', 'p3').split('\n')).toEqual(['v1|0|majlis|1', 'v1|0|majlis|2', 'v1|0|majlis|0', 'v1|0|majlis|0'])
  })

  it.runIf(canSwift)('the fixed dhikr is the app’s own, byte for byte: data/mawaqif.json «majlis», HadeethEnc 66257, and the English Hisn meaning', async () => {
    const doc = JSON.parse(read('data/mawaqif.json')) as { situations: { id: string; name: Record<string, string>; stages: { items: Record<string, unknown>[] }[] }[] }
    const s = doc.situations.find((x) => x.id === 'majlis')!
    const item = s.stages[0].items[0] as { hadith: string; segments: string[]; grade: string; attribution: string; intro: Record<string, string> }
    const hisn = JSON.parse(read('data/hisn-meanings/en.json')) as { source: { title: string; by: string | null }; rows: Record<string, { text: string }> }
    const { hisnCredit } = await import('../../web/src/v2/daily/adhkar/hisn-model')
    const ar = json('fallback', 'ar')
    expect(ar.text).toBe(item.segments[0])
    expect(Buffer.from(ar.text).equals(Buffer.from(item.segments[0]))).toBe(true)
    expect([ar.hadith, ar.grade, ar.attribution]).toEqual([item.hadith, item.grade, item.attribution])
    expect(item.grade).toBe('صحيح')
    expect(ar.intros).toEqual(item.intro)
    expect(ar.names).toEqual(s.name)
    expect([ar.name, ar.intro, ar.meaning, ar.credit, ar.url]).toEqual([s.name.ar, item.intro.ar, null, null, 'imuslim://mawaqif/majlis'])
    const en = json('fallback', 'en')
    expect([en.text, en.attribution, en.intro, en.name]).toEqual([item.segments[0], null, item.intro.en, s.name.en])
    expect(en.meaning).toBe(hisn.rows['mq:majlis-0'].text)
    expect(en.credit).toBe(hisnCredit(hisn.source.title, hisn.source.by))
    // one of the ten: its own line; a language outside them: the English line, never Arabic outside Arabic
    expect(json('fallback', 'ur').intro).toBe(item.intro.ur)
    expect(json('fallback', 'sw')).toMatchObject({ intro: item.intro.en, name: s.name.en, attribution: null, meaning: hisn.rows['mq:majlis-0'].text })
    // the app shows the same dhikr in the same words where the reader opens it from the widget
    const { adhkarBlock } = await import('../../web/src/native/widget-adhkar')
    const app = adhkarBlock('ar', [])!.cats.find((c) => c.id === 'majlis')!
    expect(app.items[0]).toMatchObject({ text: ar.text, intro: ar.intro, attribution: ar.attribution })
    expect(app.url).toBe(ar.url)
  })
})

describe('the wiring (read from the Swift)', () => {
  const paged = read(`${W}/PagedViews.swift`)
  const body = paged.slice(paged.indexOf('struct AdhkarPagesView'), paged.indexOf('// MARK: the list'))

  it('the adhkar widget with nothing of the app’s to show draws the fixed dhikr as a section, never the old grid or a bare card', () => {
    expect(body).toContain('AdhkarPagesModel.fallback(lang: look.lang)')
    expect(body).not.toContain('MawaqifView(data: data)')
    expect(body).not.toContain('QuietCard(')
    expect(paged).toContain('AdhkarNav.shown(order: a.order, sections: sections, chosen: ids)')
  })

  it('every provider reads the one shared copy; the adhkar widget reads the file again soon when it shows the fixed dhikr', () => {
    const data = read(`${W}/WidgetData.swift`)
    expect(data).toMatch(/static func load\(\) -> WidgetData\? \{\s*guard let url = url else \{ return nil \}\s*return cache\.value\(stamp: WidgetFileStamp\.of\(url\)\)/)
    const intents = read(`${W}/PageIntents.swift`)
    expect(intents).toContain('let next = AdhkarPagesModel.reload(data, now: now)')
    expect((intents.match(/WidgetStore\.load\(\)/g) ?? []).length).toBe(3) // the entity query once, the snapshot, the timeline
  })

  it('the paper is one picture tiled by the renderer (not nine copies), with the per-tile drawing kept for the Mac renderer', () => {
    const theme = read(`${W}/Theme.swift`)
    expect(theme).toContain('.resizable(resizingMode: .tile)')
    expect(theme).toContain('images.named[name] == nil ? MWTile.image(name, tile: CGSize(width: w, height: h)) : nil')
  })

  it('§8: the pager’s pill and the grade badge are centred by their ink, measured with CoreText in the fonts they draw', () => {
    const theme = read(`${W}/Theme.swift`)
    expect(theme).toContain('let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)')
    expect(theme).toContain('return (descent - ascent) / 2 + (ink.maxY + ink.minY) / 2')
    expect(theme).toContain('.offset(y: MWInk.offset(text, font: MWFont.plexName(.semibold), 11 * s))')
    expect(read(`${W}/NameViews.swift`)).toContain('.offset(y: MWInk.offset(text, font: MWFont.plexName(.semibold), 12 * s))')
  })

  it('the home screen’s countdown is in the reader’s digits, as the lock screen’s and every other number (Talal’s «5:29:46»)', () => {
    const views = read(`${W}/Views.swift`) + read(`${W}/MoreViews.swift`)
    expect(views).not.toContain('.environment(\\.locale, Locale(identifier: "en_US_POSIX"))')
    expect((views.match(/Countdown\.text\(to: next\.at, now: date, live: live, digits: live \? nil : MWDigits\.of\(next\.time\.text\)\)/g) ?? []).length).toBe(3)
    expect((views.match(/\.environment\(\\\.locale, MWDigits\.locale\(MWDigits\.of\(next\.time\.text\)\)\)/g) ?? []).length).toBe(3)
  })
})
