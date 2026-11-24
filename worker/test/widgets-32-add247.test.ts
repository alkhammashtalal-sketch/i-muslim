// Add-on 0072-add247 §1 (1.3.1 build 32): the widgets open exactly what they show, turn their pages in the widget, have
// as many pages as their text needs, and write Arabic from the right. Here:
//   - the links: each widget's link (as the Swift widgets build them, Paging.swift MWLink) opens the exact item in the
//     app, with its page (web/src/native/widget-links.ts, the routes the app has);
//   - the adhkar widget's block (web/src/native/widget-adhkar.ts) and the order shared with the app;
//   - the Swift side: every text widget pages through MWPagedRegion with its item's link, the buttons on iOS 17 only,
//     the qudsi's narrator once, no left-aligned Arabic;
//   - the renders (web/scripts/widget-render-32.sh, relay/w1/0072-review-queue/widgets-32/report.json): every widget at
//     every size in Arabic, Urdu and English, each page's link opening its exact item, and its pages, joined, the whole
//     text with nothing repeated or lost.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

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

const { widgetTarget, namePartOf, mawaqifItemOf, NAME_PART_SELECTOR } = await import('../../web/src/native/widget-links')
const { adhkarBlock, adhkarOrder, saveAdhkarOrder, loadAdhkarOrder } = await import('../../web/src/native/widget-adhkar')
const { cardOfPath } = await import('../../web/src/v2/home/yourday/open-card')
const { mawaqifRoute, firstStep, situations, stepsOf, boxText } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { widgetPath } = await import('../../web/src/native/NativeDevice')
const { MAWAQIF_WIDGET } = await import('../../web/src/native/widget-data')

/** As the Swift MWLink.paged builds a page's link. */
const paged = (url: string, page: number, extra: [string, string][] = []) =>
  url + (url.includes('?') ? '&' : '?') + [...extra.map(([k, v]) => `${k}=${v}`), `wp=${page + 1}`].join('&')

describe('a tap opens exactly what the widget shows (add247 §1.1)', () => {
  it('the qudsi of the day: its own page, whole, at the page shown', () => {
    const r = widgetTarget(paged('imuslim://today/qudsi/12', 1))!
    expect(r.target).toEqual({ kind: 'qudsi', n: 12 })
    expect(r.route).toEqual({ view: 'today', tool: 'qudsi' })
    expect(r.page).toBe(2)
  })

  it('this name, on the page shown: the name’s page, at the part (evidence, hadith, tafsir, reading)', () => {
    for (const part of ['ayah', 'hadith', 'meaning', 'reading']) {
      const r = widgetTarget(paged('imuslim://today/name/34', 3, [['part', part]]))!
      expect(r.target).toEqual({ kind: 'name', n: 34, part })
      expect(r.route).toEqual({ view: 'today', tool: 'name' })
      expect(r.page).toBe(4)
      expect(NAME_PART_SELECTOR[part]).toBeTruthy()
    }
    expect(namePartOf('?part=nothing&wp=1')).toBeNull()
  })

  it('this hadith, this ayah, this saying', () => {
    expect(widgetTarget(paged('imuslim://hadith/4814', 0))!).toMatchObject({ target: { kind: 'hadith', id: '4814' }, route: { view: 'hadith', id: '4814' }, page: 1 })
    expect(widgetTarget(paged('imuslim://quran/2/37', 2))!).toMatchObject({ target: { kind: 'ayah', sura: 2, aya: 37 }, route: { view: 'quran', sura: 2, aya: 37 }, page: 3 })
    expect(widgetTarget(paged('imuslim://today/salaf/7', 0))!).toMatchObject({ target: { kind: 'salaf', n: 7 }, route: { view: 'today', tool: 'salaf' } })
  })

  it('this adhkar category, at the dhikr shown: the situation’s page opens at it', () => {
    const r = widgetTarget(paged('imuslim://mawaqif/travel', 4, [['i', '3']]))!
    expect(r.target).toEqual({ kind: 'mawaqif', id: 'travel', item: 3 })
    expect(r.route).toEqual({ view: 'today', tool: 'mawaqif' })
    const route = mawaqifRoute('/mawaqif/travel', '?i=3&wp=5')
    expect(route).toEqual({ page: 'situation', id: 'travel', step: null, item: 3 })
    const steps = stepsOf(situations().find((s) => s.id === 'travel')!)
    expect(firstStep(steps, null, 3)).toBe(3)
    expect(firstStep(steps, null, 999)).toBe(0) // an index the situation has not: its first
    expect(mawaqifItemOf('?i=x')).toBeNull()
  })

  it('the app keeps the link’s query for the page (NativeDevice), and a card’s link may carry one', () => {
    expect(widgetPath('imuslim://today/name/5?part=meaning&wp=3')).toBe('/today/name/5?part=meaning&wp=3')
    expect(cardOfPath('/card/shareAjr?wp=1')).toBe('shareAjr')
    expect(cardOfPath('/card/shareAjr')).toBe('shareAjr')
    const nd = read('web/src/native/NativeDevice.tsx')
    expect(nd).toContain("if (isAndroid() || path.includes('?')) history.replaceState(history.state, '', location.pathname)")
    expect(read('web/src/v2/daily/names/NamePage.tsx')).toContain('showNamePart(location.search)')
  })

  it('the Swift widgets build these links: the item with its page, every text widget', () => {
    const v = read(`${W}/PagedViews.swift`)
    expect(read(`${W}/Paging.swift`)).toContain('static func qudsi(_ n: Int) -> String { "imuslim://today/qudsi/\\(n)" }')
    expect(v).toContain('link: { p, _ in MWLink.paged(MWLink.qudsi(q.n), page: p) }')
    expect(v).toContain('link: { p, _ in MWLink.paged(hadith.url, page: p) }')
    expect(v).toContain('link: { p, _ in MWLink.paged(ayah.url, page: p) }')
    expect(v).toContain('link: { p, _ in MWLink.paged(MWLink.salaf(c.n), page: p) }')
    expect(v).toContain('link: { p, part in MWLink.paged(day.url, page: p, extra: [("part", part)]) }')
    expect(v).toContain('return MWLink.paged(c.url, page: page, extra: [("i", "\\(i)")])')
    // the whole widget opens the item too (the header, the margins), never the bare app
    expect(read(`${W}/MoreWidgets.swift`)).toContain('content.muslimURL(MoreNow.qudsi(entry.data, entry.date).map { MWLink.qudsi($0.n) } ?? "imuslim://today")')
  })
})

describe('the adhkar widget’s pages (add247 §1.4)', () => {
  it('every reviewed category, each dhikr in the hadith’s own words with its count, our line in the reader’s language', () => {
    for (const lang of ['ar', 'en', 'ur'] as const) {
      const b = adhkarBlock(lang, [])!
      expect(b.cats.length).toBeGreaterThan(20)
      const travel = b.cats.find((c) => c.id === 'travel')!
      const sit = situations().find((s) => s.id === 'travel')!
      const said = sit.stages.flatMap((s) => s.items).filter((x) => boxText(x.segments).trim())
      expect(travel.items.map((x) => x.text)).toEqual(said.map((x) => boxText(x.segments)))
      expect(travel.items.map((x) => x.count)).toEqual(said.map((x) => (x.count && x.count > 1 ? x.count : null)))
      expect(travel.items[0].intro).toBe(said[0].intro[lang])
      expect(travel.url).toBe('imuslim://mawaqif/travel')
      // the takhrij as the table writes it is Arabic: only in Arabic
      expect(travel.items.every((x) => (lang === 'ar' ? x.attribution !== null : x.attribution === null))).toBe(true)
      // the screen reader's count line, in the reader's language (add247-widget-strings.json adhkarWidget.countLabel)
      expect(b.countLabel).toBe({ ar: 'عدد المرات: {n}', en: '{n} times', ur: '{n} مرتبہ' }[lang])
    }
  })

  it('the order: the reader’s chosen ones first as set in the widget, then the grid’s seven, then the rest', () => {
    const all = ['a', 'travel', 'sleep', 'food', 'b']
    expect(adhkarOrder(all, ['food', 'b'])).toEqual(['food', 'b', 'travel', 'sleep', 'a'])
    expect(adhkarOrder(all, ['nothing'])).toEqual(['travel', 'sleep', 'food', 'a', 'b'])
    expect(MAWAQIF_WIDGET[0]).toBe('travel')
  })

  it('the order set in the widget comes back to the app through the App Group, and is kept', () => {
    localStorage.clear()
    expect(saveAdhkarOrder(null)).toBe(false)
    expect(saveAdhkarOrder('sleep,travel')).toBe(true)
    expect(loadAdhkarOrder()).toEqual(['sleep', 'travel'])
    expect(saveAdhkarOrder('sleep,travel')).toBe(false)
    expect(adhkarBlock('ar')!.order.slice(0, 2)).toEqual(['sleep', 'travel'])
    expect(read('web/ios/App/App/WidgetBridgePlugin.swift')).toContain('UserDefaults(suiteName: Self.group)?.string(forKey: "adhkarWidget.order")')
    expect(read(`${W}/PageIntents.swift`)).toContain('static let key = "adhkarWidget.order"')
    expect(read('web/src/native/widget-data.ts')).toContain("if (platform() === 'ios') saveAdhkarOrder(await WidgetBridge.adhkarOrder?.().then((r) => r.order, () => null))")
  })

  it('iOS 17: an AppIntentConfiguration of the same kind as the grid; before it, the grid', () => {
    const i = read(`${W}/PageIntents.swift`)
    expect(i).toContain('AppIntentConfiguration(kind: MuslimKind.mawaqif, intent: AdhkarWidgetIntent.self, provider: AdhkarPagesProvider())')
    expect(i).toContain('var categories: [AdhkarCategoryEntity]?')
    const w = read(`${W}/Widgets.swift`)
    expect(w).toMatch(/if #available\(iOS 17\.0, \*\) \{\s*MuslimWidgetsBundle17\.main\(\)\s*\} else \{\s*MuslimWidgetsBundle\.main\(\)/)
    expect(w).toContain('MawaqifPagesWidget()')
    expect(w).toContain('        MawaqifWidget()')
  })
})

describe('the Swift side: paging, buttons, direction (add247 §1.2–§1.5)', () => {
  const paging = read(`${W}/Paging.swift`)
  const views = read(`${W}/PagedViews.swift`)

  it('the pages are the text divided by the box’s real size, at whole lines, nothing fixed', () => {
    expect(paging).toContain('CTTypesetterSuggestLineBreak(ts, i, w)')
    expect(paging).toContain('GeometryReader { geo in')
    expect(paging).toContain('let count = max(1, all.count)')
    // the name: every page of the data, no longer the first two, no fixed three
    const names = read(`${W}/NameViews.swift`)
    expect(names).toContain('NamePagedBox(data: data, day: day, family: "large"')
    expect(names).toContain('NamePagedBox(data: data, day: day, family: "medium"')
    expect(names.slice(names.indexOf('struct NameMediumView'))).not.toContain('NameNow.mediumPages(day)')
  })

  it('«السابق» and «التالي» are App Intents on iOS 17; before it the first page and a tap', () => {
    const i = read(`${W}/PageIntents.swift`)
    expect(i).toContain('struct TurnWidgetPageIntent: AppIntent')
    expect(i).toContain('static let openAppWhenRun: Bool = false')
    expect(i).toMatch(/if #available\(iOS 17\.0, \*\) \{\s*self\.environment\(\\\.mwInteractive, true\)\.environment\(\\\.mwTurnButton, MWTurnButtons\.make\(\)\)\s*\} else \{\s*self\.environment\(\\\.mwInteractive, false\)/)
    expect(read(`${W}/MoreWidgets.swift`)).toContain('.mwPaging()')
    expect(paging).toContain('let current = interactive ? min(max(0, override ?? storedPage), count - 1) : 0')
  })

  it('Arabic right to left, right-aligned or centred, never left; the qudsi’s narrator once', () => {
    // the fragment's alignment: centre or leading, under the text's own direction (leading is right in Arabic)
    expect(paging).toContain('.multilineTextAlignment(block.center ? .center : .leading)')
    expect(paging).toContain('.environment(\\.layoutDirection, block.rtl ? .rightToLeft : .leftToRight)')
    for (const f of ['Paging.swift', 'PagedViews.swift']) expect(read(`${W}/${f}`), f).not.toContain('.multilineTextAlignment(.trailing)')
    // the old qudsi body aligned its RTL text to the trailing edge (the left): gone
    expect(read(`${W}/MoreViews.swift`)).not.toContain('.multilineTextAlignment(ar ? .trailing : .leading)')
    expect(views).toContain('let narr = ar ? MWNarrator.line(q.narrator, text: q.text) : nil')
  })
})

/** The renders' report (web/scripts/widget-render-32.swift), committed beside the snapshots. */
type Page = { page: number; url: string; fragments: { block: number; part: string; text: string }[] }
type Entry = { widget: string; family: string; lang: string; device: string; pages: number; item: Record<string, string | number>; blocks: { part: string; text: string }[]; shown: Page[] }
// relay/ is outside git: the report is read where the renders wrote it (WIDGET_REPORT_32 from a worktree).
const REPORT = process.env.WIDGET_REPORT_32 ?? path.join(ROOT, 'relay/w1/0072-review-queue/widgets-32/report.json')
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

describe.runIf(fs.existsSync(REPORT))('the renders: every widget, every size, Arabic, Urdu and English (add247 §1, §5.2)', () => {
  const report = fs.existsSync(REPORT) ? (JSON.parse(fs.readFileSync(REPORT, 'utf8')) as Entry[]) : []

  it('covers the text widgets in the three languages at their sizes', () => {
    const seen = new Set(report.map((e) => `${e.widget}-${e.family}-${e.lang}`))
    for (const w of ['qudsi', 'hadith', 'ayah', 'salaf', 'name', 'adhkar'])
      for (const f of ['medium', 'large'])
        for (const l of ['ar', 'ur', 'en']) expect(seen.has(`${w}-${f}-${l}`), `${w}-${f}-${l}`).toBe(true)
  })

  it('each page’s link opens the exact item, at that page', () => {
    for (const e of report)
      for (const p of e.shown) {
        const r = widgetTarget(p.url)
        const tag = `${e.widget}-${e.family}-${e.lang}-${e.device} page ${p.page}`
        expect(r, tag).not.toBeNull()
        expect(r!.page, tag).toBe(p.page + 1)
        const t = r!.target
        switch (e.widget) {
          case 'qudsi':
            expect(t, tag).toEqual({ kind: 'qudsi', n: e.item.n })
            break
          case 'hadith':
            expect(t, tag).toEqual({ kind: 'hadith', id: String(e.item.id) })
            break
          case 'ayah':
            expect(t, tag).toEqual({ kind: 'ayah', sura: e.item.sura, aya: e.item.aya })
            break
          case 'salaf':
            expect(t, tag).toEqual({ kind: 'salaf', n: e.item.n })
            break
          case 'name':
            expect(t, tag).toEqual({ kind: 'name', n: e.item.n, part: p.fragments[0]?.part ?? null })
            break
          case 'adhkar': {
            const [cat, i] = p.fragments[0].part.split(':')
            expect(t, tag).toEqual({ kind: 'mawaqif', id: cat, item: Number(i) })
            break
          }
        }
        expect(['qudsi', 'hadith', 'quran', 'today', 'mawaqif']).toContain(r!.route.view === 'today' ? 'today' : r!.route.view)
      }
  })

  it('the pages, joined, are each text whole: nothing repeated, nothing left out, never a cut word', () => {
    for (const e of report) {
      const tag = `${e.widget}-${e.family}-${e.lang}-${e.device}`
      expect(e.shown.length, tag).toBe(e.pages)
      // fragments in page order, grouped by their block (block i ↔ blocks[i])
      const byBlock = new Map<number, string[]>()
      for (const p of e.shown) for (const f of p.fragments) byBlock.set(f.block, [...(byBlock.get(f.block) ?? []), f.text])
      e.blocks.forEach((b, i) => {
        if (!norm(b.text)) return
        const joined = (byBlock.get(i) ?? []).map(norm)
        expect(norm(joined.join(' ')), `${tag} block ${i}`).toBe(norm(b.text))
        // every break between two pages falls between words: each piece is whole words of the text
        const words = norm(b.text).split(' ')
        let at = 0
        for (const piece of joined) {
          const pw = piece.split(' ')
          expect(words.slice(at, at + pw.length), `${tag} block ${i}`).toEqual(pw)
          at += pw.length
        }
      })
    }
  })

  it('the page counts are the texts’ own: a long hadith has more pages than a short one at the same size, never a fixed 3', () => {
    const counts = new Set(report.map((e) => e.pages))
    expect(counts.size).toBeGreaterThan(2)
  })
})

// WIDGET_SAMPLES_32=<dir>: the files the renders read (web/scripts/widget-render-32.sh): the 0053 «fit» samples in
// Arabic, Urdu and English (Taif, 14 October 2026; the longest ayah and hadith of the fit set), each with the 1.3.1 block
// (the qudsi from the app's own bundle, generated from data/processed), the adhkar block, the salaf sayings, and the
// name of the day as the Worker serves it (worker/src/names-day.ts, both switches on), its ayah and hadith from
// data/processed as the Worker's D1 holds them; the ayah's and the hadith's meanings in English and Urdu from the same
// files (Sahih International and the Urdu translation the reader serves; HadeethEnc's own rows).
describe.runIf(!!process.env.WIDGET_SAMPLES_32)('widget build-32 samples', () => {
  it('writes sample-ar.json, sample-ur.json, sample-en.json', async () => {
    const out = process.env.WIDGET_SAMPLES_32!
    fs.mkdirSync(out, { recursive: true })
    const { handleNamesDay } = await import('../src/names-day')
    const more = await import('../../web/src/native/widget-more')
    const names = await import('../../web/src/native/widget-names')
    const { WIDGET_STRINGS } = await import('../../web/src/native/widget-strings')
    const lines = (f: string) => fs.readFileSync(path.join(ROOT, 'data/processed', f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
    const quran = new Map(lines('quran.jsonl').map((r) => [r.id as string, r]))
    const hadiths = lines('hadith.jsonl') as { lang: string; id: string; hadeeth: string; grade?: string; attribution?: string; version?: string; title?: string }[]
    const urAyah = new Map(lines('ayah_translations.jsonl').filter((r) => r.lang === 'ur').map((r) => [`${r.sura}:${r.aya}`, r]))
    const strip = (h: string) => h.replace(/<\/p>\s*<p>/g, '\n\n').replace(/<[^>]+>/g, '').trim()
    const json = (o: unknown) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } })
    vi.stubGlobal('fetch', async (u: string) => {
      const url = new URL(String(u), 'https://x')
      if (url.pathname.startsWith('/api/names/'))
        return (await handleNamesDay(new Request(url), { NAMES_ENRICHED: 'on', NAMES_READINGS: 'on' } as never, url)) ?? new Response('', { status: 404 })
      let m = /^\/api\/passage\/(quran:\d+:\d+)$/.exec(url.pathname)
      if (m) {
        const r = quran.get(m[1])
        if (!r) return new Response('', { status: 404 })
        const paragraphs = strip(r.saadi ?? '').split('\n\n').filter(Boolean)
        return json({ id: r.id, text: r.text, text_en: r.text_en, ref: r.ref, url: r.url, source: 'ksu', ayah: { sura: r.sura, aya: r.aya, page: r.page, suraName: r.sura_name, suraAyat: 0 }, tafsir: [{ key: 'saadi', name: 'تفسير السعدي', text: paragraphs.join('\n\n'), paragraphs, ref: r.ref, url: r.url }] })
      }
      m = /^\/api\/adhkar\/hadith\/(\d+)$/.exec(url.pathname)
      if (m) {
        const ar = hadiths.find((h) => h.lang === 'ar' && h.id === m![1])
        if (!ar) return new Response('', { status: 404 })
        const lang = url.searchParams.get('lang') ?? 'ar'
        const tr = lang !== 'ar' ? hadiths.find((h) => h.lang === lang && h.id === m![1]) : null
        return json({ id: ar.id, title: ar.title ?? null, text: ar.hadeeth, grade: ar.grade ?? null, attribution: ar.attribution ?? null, tier: 'a', version: ar.version ?? null, translation: tr ? { lang, text: tr.hadeeth, title: tr.title ?? null, grade: tr.grade ?? null, attribution: tr.attribution ?? null } : undefined })
      }
      m = /^\/qudsi\/([a-z]+)\.json$/.exec(url.pathname)
      if (m) {
        const f = path.join(ROOT, 'web/public/qudsi', `${m[1]}.json`)
        return fs.existsSync(f) ? new Response(fs.readFileSync(f), { headers: { 'content-type': 'application/json' } }) : new Response('', { status: 404 })
      }
      throw new Error(`offline: ${url.pathname}`)
    })
    vi.useFakeTimers({ toFake: ['Date'] })
    const now = new Date('2026-10-14T11:03:00Z')
    vi.setSystemTime(now)
    const st = localStorage as unknown as MemStorage
    const base0 = process.env.WIDGET_BASE ?? path.join(ROOT, 'out/v2-shots/0053')
    for (const lang of ['ar', 'ur', 'en'] as const) {
      st.clear()
      st.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
      const base = JSON.parse(fs.readFileSync(path.join(base0, `sample-${lang}-fit.json`), 'utf8'))
      const S = WIDGET_STRINGS[lang] as Record<string, unknown>
      for (const k of ['ayahOfDay', 'hadithOfDay', 'nextPage', 'prevPage', 'navPage', 'share', 'continueInApp', 'nameOfDay']) if (S[k] !== undefined) base.labels[k] = S[k]
      // the ayah's and the hadith's meanings as the app writes them outside Arabic (widget-meaning-d17)
      for (const d of base.days) {
        const am = /quran\/(\d+)\/(\d+)/.exec(d.ayah?.url ?? '')
        if (am && lang === 'en') d.ayah.meaning = { text: quran.get(`quran:${am[1]}:${am[2]}`)?.text_en, lang: 'en', source: 'Sahih International' }
        if (am && lang === 'ur') {
          const u = urAyah.get(`${am[1]}:${am[2]}`)
          if (u) d.ayah.meaning = { text: u.text, lang: 'ur', source: u.translator }
        }
        const hm = /hadith\/(\d+)/.exec(d.hadith?.url ?? '')
        const tr = hm && lang !== 'ar' ? hadiths.find((h) => h.lang === lang && h.id === hm[1]) : null
        if (tr) d.hadith.meaning = { text: tr.hadeeth, lang, source: 'HadeethEnc.com' }
      }
      base.nameDays = await names.nameWidgetDays(now, lang, lang, (WIDGET_STRINGS[lang] as { of?: string }).of ?? '{n} / {t}')
      base.salafDays = names.salafWidgetDays(now, 3)
      base.more = await more.buildMore(now, lang, lang, { lat: 21.2703, lng: 40.4158 }, base.days, 0)
      fs.writeFileSync(path.join(out, `sample-${lang}.json`), JSON.stringify(base))
      expect(base.nameDays.length, lang).toBeGreaterThan(0)
      expect(base.more.adhkar.cats.length).toBeGreaterThan(0)
    }
    vi.useRealTimers()
  }, 120_000)
})
