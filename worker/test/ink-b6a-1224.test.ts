// «حبر»'s sixth batch, its first section (relay: BATCH-6.md أ; design-system-ink.md §4; all-pages-1224.md; the boards hadith.png and
// salaf.png of 24 Dec, ink-1-plan-today.png and ink-2-plan-setup.png), web/src/theme/{hadith,salaf,names,reader,plan,about}, in
// the way of ink-b5-1224.test.ts:
//   1 nothing the ornate screen says is missing from «حبر», found by the machine: both drawings of the same state rendered in
//     every interface language, every text and every name for a screen reader of the one in the other, at least as many times;
//     and nothing new is said, but where a line below names it. The numbers' digits and what parts them are the ink's own
//     (the council of 24 Dec, items 2 and 12), so they are read alike on both sides;
//   2 a page that is given the ornate page's own parts is given all of them, and its head beside them;
//   3 a weak hadith never in the manuscript's frame; one filled button; no «·» between two Arabic numbers;
//   4 the style sheets: every rule under a class of its own, no shadow, no gradient, nothing under 13 px, no letter-spacing, no
//     colour but the root's names;
//   5 each screen comes in by one lazy way behind its switches, beside its ornate drawing.
// The look itself, the contrast on the screen, 320 points and «مزخرف» untouched are web/e2e/ink-screens-1224.spec.ts; the
// headpiece's words off its vines, web/e2e/ink-b6a-1224.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
  key = (i: number) => [...this.m.keys()][i] ?? null
  get length() {
    return this.m.size
  }
}
const store = new MemStorage()
const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/today/salaf'))
vi.stubGlobal('navigator', { onLine: true, language: 'ar', languages: ['ar'], userAgent: 'node' })
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined }, hasAttribute: () => false }
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined, querySelector: () => null })
vi.stubGlobal('window', Object.assign(new EventTarget(), { location: globalThis.location, localStorage: store, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), setTimeout, clearTimeout }))
vi.stubGlobal('__APP_VERSION__', '1.4.0')
vi.stubGlobal('__API_BASE__', '')
vi.stubGlobal('__ROOTS_DATA__', ['qul'])
vi.stubGlobal('__ASK_MOCK__', false)
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
// closed until «شارك كبطاقة» is pressed, and drawn on the document's body, which a rendering to a string has not
vi.mock('../../web/src/v2/cards/LazyCardsSheet', () => ({ CardsSheet: () => null }))
// the book's files are read as it opens; here its samples in the repository, twenty hadiths of three chapters
vi.mock('../../web/src/v2/riyad/riyad-data', () => ({ useRiyad: () => book }))
// each page hands its two drawings to in-style.tsx: caught here, so what is compared is what the page gives
type Given = { ink: { type: unknown; props: Record<string, unknown> }; ornate: { props: { children: unknown } }; locked?: boolean }
let given: Given | null = null
vi.mock('../../web/src/v2/in-style', async (orig) => ({ ...(await orig<object>()), InStyle: (p: never) => ((given = p), null) }))
// the switches as the build has them when each page's file is read
for (const k of ['VITE_THEME_INK', 'VITE_POLISH_EMPTY', 'VITE_POLISH_GOALS', 'VITE_POLISH_ASK']) vi.stubEnv(k, 'on')

const sample = (l: string) => JSON.parse(read(`data/samples/riyad-book/${l}.json`))
const arabic = (() => {
  const b = sample('ar')
  const babs = b.babs.map((x: { hadiths: number[] }) => ({ ...x, hadiths: x.hadiths.filter((n) => b.hadiths[n]) }))
  return { ...b, babs, kitabs: [{ ...b.kitabs[0], babs: babs.map((x: { n: number }) => x.n) }] }
})()
let book = { ar: arabic, own: null as unknown, en: null as unknown, ready: true }

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { default: SalafPremium } = await import('../../web/src/v2/polish/empty/SalafPremium')
const { default: SalafInk } = await import('../../web/src/theme/salaf/SalafInk')
const { default: RiyadHadithPremium } = await import('../../web/src/v2/polish/empty/RiyadHadithPremium')
const { default: RiyadHadithInk } = await import('../../web/src/theme/hadith/RiyadHadithInk')
const { RiyadBook } = await import('../../web/src/v2/riyad/RiyadBook')
const { default: RiyadInk } = await import('../../web/src/theme/hadith/RiyadInk')
const { HadithPage } = await import('../../web/src/v2/hadith/HadithPage')
const { default: HadithInk } = await import('../../web/src/theme/hadith/HadithInk')
const { Forty } = await import('../../web/src/v2/wird/Forty')
const { default: FortyInk } = await import('../../web/src/theme/hadith/FortyInk')
const { QudsiPage } = await import('../../web/src/v2/home/qudsi/QudsiPage')
const { default: QudsiInk } = await import('../../web/src/theme/hadith/QudsiInk')
const { Names } = await import('../../web/src/v2/daily/names/Names')
const { default: NamesInk } = await import('../../web/src/theme/names/NamesInk')
const { NamePage } = await import('../../web/src/v2/daily/names/NamePage')
const { default: NameInk } = await import('../../web/src/theme/names/NameInk')
const { default: SavedWithAnswers } = await import('../../web/src/v2/polish/ask/SavedWithAnswers')
const { default: SavedInk } = await import('../../web/src/theme/reader/SavedInk')
const { SearchPage } = await import('../../web/src/quran/mushaf/SearchPage')
const { default: SearchInk } = await import('../../web/src/theme/reader/SearchInk')
const { HifzPlan } = await import('../../web/src/quran/mushaf/HifzViews')
const { default: HifzInk } = await import('../../web/src/theme/reader/HifzInk')
const { AboutTranslations } = await import('../../web/src/v2/sources/AboutTranslations')
const { default: TranslationsInk } = await import('../../web/src/theme/about/TranslationsInk')
const { default: WirdPlanPremium } = await import('../../web/src/v2/polish/goals/WirdPlanPremium')
const { default: PlanInk } = await import('../../web/src/theme/plan/PlanInk')
const { WIRD_PLAN } = await import('../../web/src/v2/wird/strings-plan')
const { GOALS_PREMIUM_TEXT } = await import('../../web/src/v2/polish/goals/strings-goals-premium')
const { FiveMinutes } = await import('../../web/src/v2/wird/FiveMinutes')
const { default: FiveInk } = await import('../../web/src/theme/plan/FiveInk')
const { planStore } = await import('../../web/src/v2/wird/stores')
const { makePlan } = await import('../../web/src/v2/wird/days')
const { localDay } = await import('../../web/src/v2/wird/model')
const { SALAF_CARDS, salafSaidBy } = await import('../../web/src/v2/daily/salaf/salaf-model')
const { riyadParts } = await import('../../web/src/v2/riyad/riyad-parts')
const Reading = await import('../../web/src/v2/reading/store')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
})
beforeEach(() => {
  given = null
  at('/today/salaf')
  planStore.set(null)
})
const at = (p: string) => {
  const u = new URL(p, 'https://example.invalid')
  vi.stubGlobal('location', u)
  Object.assign(globalThis.window as object, { location: u })
}

const LANGS = INTERFACE_LANGS as readonly Lang[]
/** (The words that a line's end does not part are a box each in a text, v2/hadith/adab.tsx: taken off here, so that a text is read whole and
 *  every letter of it compared.) */
const PIECE = /<span style="display:inline-block;max-width:100%">([^<]*)<\/span>/g
const render = (lang: Lang, node: unknown) => {
  root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
  return renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never)).replace(PIECE, '$1')
}
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
/** One line, its digits the Latin ones and what parts its numbers one mark, whichever drawing wrote it. */
const flat = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[\s\u00a0\u202f]+/g, ' ')
    .replace(/ [·✦] |، /g, ' · ')
    // an ayah's reference is «البقرة: ٢٥٥» in «حبر» wherever it is, and «البقرة، ٢٥٥» on the ornate saved (the council of 25 Dec 2026, item 18)
    .replace(/([\p{L}\u2069]): (?=\d)/gu, '$1 · ')
    .trim()
/** What a page says: its runs of text (a separator or a «✕» alone is a mark, drawn in «حبر»), its whole text as it is read,
 *  and the names it gives a screen reader. */
function says(html: string) {
  const runs = [...html.matchAll(/>([^<]+)</g)].map((m) => flat(decode(m[1]))).filter((x) => x && !/^[·✦|–—✕،-]$/.test(x))
  const text = flat(decode(html.replace(/<(\/?)(small|b|i|em|span|bdi|a|strong|svg|path|circle|g)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' \u0001 ')))
  // (the ornate «محفوظاتي» leaves its lists' number unwritten, «（{n}）», in Chinese and Japanese: the name alone is read)
  const names = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => flat(decode(m[1])).replace('（{n}）', '')).filter(Boolean)
  return { runs, text, names }
}
const times = (hay: string, needle: string) => hay.split(needle).length - 1
/** The runs and the names of `was` that `now` does not have as many times (in its text, or as a name). */
function missing(was: string, now: string): string[] {
  const a = says(was)
  const b = says(now)
  const said = `${b.text} \u0001 ${b.names.join(' \u0001 ')}`
  const out: string[] = []
  for (const r of new Set([...a.runs, ...a.names])) {
    const n = a.runs.filter((x) => x === r).length || 1
    if (times(said, r) < n) out.push(`«${r}» ${n} → ${times(said, r)}`)
  }
  return out
}
/** The runs of `now` that are nowhere in `was`. */
const added = (was: string, now: string) => {
  const a = says(was)
  const all = `${a.text} \u0001 ${a.names.join(' \u0001 ')}`
  return [...new Set(says(now).runs)].filter((r) => !all.includes(r))
}
/** Both drawings of a screen, in every language: what the second leaves out, and what it says of its own. */
function compare(what: string, pair: (lang: Lang) => [was: string, now: string], min = 6): string[] {
  const bad: string[] = []
  for (const lang of LANGS) {
    const [was, now] = pair(lang)
    expect(says(was).runs.length, `${what} ${lang}: the ornate screen speaks`).toBeGreaterThan(min)
    for (const m of missing(was, now)) bad.push(`${what} ${lang}: ${m}`)
    for (const a of added(was, now)) bad.push(`${what} ${lang}: new «${a}»`)
  }
  return bad
}
/** The page's two drawings, as it gives them. */
const both = (Page: unknown, Ink: unknown, props: object = {}) => (lang: Lang): [string, string] => {
  given = null
  render(lang, h(Page as never, props as never))
  const { ink, ornate } = given!
  return [render(lang, ornate), render(lang, h(Ink as never, ink.props as never))]
}

const PLAN = () => ({ ...makePlan({ kind: 'sura', n: 3 }, 5, { new: 'fajr', review: 'asr', khatma: 'isha' }, true, localDay()), done: 4 })

describe('1. nothing missing, nothing new', () => {
  it('«من أقوال السلف»: the day’s, and another day’s by its number', () => {
    expect(compare('salaf', (lang) => [render(lang, h(SalafPremium)), render(lang, h(SalafInk))], 150)).toEqual([])
    at('/today/salaf/3')
    expect(compare('salaf 3', (lang) => [render(lang, h(SalafPremium)), render(lang, h(SalafInk))], 150)).toEqual([])
  })
  it('«رياض الصالحين»: every hadith of the samples, with its translation outside Arabic, and the page that waits', () => {
    for (const x of Object.values(arabic.hadiths) as { n: number }[]) {
      const p = (lang: Lang) => ({ book: arabic, h: x, own: ['tr', 'fa', 'ru'].includes(lang) ? sample(lang) : null, en: lang === 'ar' ? null : sample('en') })
      expect(compare(`hadith ${x.n}`, (lang) => [render(lang, h(RiyadHadithPremium, p(lang) as never)), render(lang, h(RiyadHadithInk, p(lang) as never))], 8), String(x.n)).toEqual([])
    }
    const none = { book: null, h: null, own: null, en: null }
    expect(compare('waiting', (lang) => [render(lang, h(RiyadHadithPremium, none)), render(lang, h(RiyadHadithInk, none))], 1)).toEqual([])
  }, 60_000)
  it('its index and its chapters', () => {
    at('/today/riyad')
    expect(compare('riyad', both(RiyadBook, RiyadInk), 12)).toEqual([])
    for (const n of [1, 2]) {
      at(`/today/riyad/${n}`)
      expect(compare(`chapter ${n}`, both(RiyadBook, RiyadInk), 20)).toEqual([])
    }
  }, 60_000)
  it('«خطتي»: setting a plan, its daily face with the khatma, a pause, a plan done', () => {
    const pair = (lang: Lang): [string, string] => [render(lang, h(WirdPlanPremium)), render(lang, h(PlanInk))]
    // the opening line's second sentence, that the days end at the ends of ayat, is said once and whole under the plan's lines (the council's
    // third round, 14): the first alone opens the page (in Thai, which writes no stop, the line stays whole)
    const first = (lang: Lang) => WIRD_PLAN[lang].planIntro.split(/(?<=[.。۔।።])/u)[0]
    expect(compare('no plan', pair, 40)).toEqual(LANGS.filter((l) => first(l) !== WIRD_PLAN[l].planIntro).map((l) => `no plan ${l}: «${flat(WIRD_PLAN[l].planIntro)}» 1 → 0`))
    for (const l of LANGS) {
      const runs = says(render(l, h(PlanInk))).runs
      for (const said of [first(l), GOALS_PREMIUM_TEXT[l].ayahEnds]) expect(runs.filter((r) => r === flat(said)), `${l}: ${said}`).toHaveLength(1)
    }
    expect(LANGS.filter((l) => first(l) === WIRD_PLAN[l].planIntro).length).toBeLessThanOrEqual(1)
    const p = PLAN()
    planStore.set(p)
    expect(compare('today', pair, 40)).toEqual([])
    planStore.set({ ...p, doneOn: localDay() })
    expect(compare('memorised', pair, 40)).toEqual([])
    planStore.set({ ...p, pause: { from: localDay(), until: 'resume', keepKhatma: true } })
    expect(compare('paused', pair, 30)).toEqual([])
    planStore.set({ ...p, done: p.ends.length, withKhatma: false })
    expect(compare('done', pair, 20)).toEqual([])
  }, 60_000)
  it('«جلسة خمس دقائق», with no plan and with one', () => {
    expect(compare('five', both(FiveMinutes, FiveInk), 6)).toEqual([])
    planStore.set(PLAN())
    expect(compare('five with a plan', both(FiveMinutes, FiveInk), 12)).toEqual([])
  })
  it('«محفوظاتي»: its tabs, empty and with what is kept', () => {
    const pair = (lang: Lang): [string, string] => [render(lang, h(SavedWithAnswers)), render(lang, h(SavedInk))]
    expect(compare('saved, empty', pair, 4)).toEqual([])
    Reading.toggleBookmark(2, 255, { cut: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ', more: true })
    expect(compare('saved', pair, 6)).toEqual([])
  })
  it('the search’s field stands alone in the kit’s box: one box, one glass, in each look', () => {
    for (const lang of LANGS)
      for (const html of both(SearchPage, SearchInk)(lang)) {
        const boxes = html.split(/(?=<div[^>]* role="search")/).slice(1)
        expect(boxes.length, lang).toBe(1)
        const box = boxes[0].slice(0, boxes[0].indexOf('</div>'))
        expect([box.split('<svg').length - 1, box.split('<input').length - 1, box.split('<div').length - 1], lang).toEqual([1, 1, 1])
      }
  })
  it('the search, the memorised pages, the translations: every text and name of the ornate page', () => {
    expect(compare('search', both(SearchPage, SearchInk), 2)).toEqual([])
    // with no page in it yet, what opens the Mushaf: the app's own words (the council's third round, 15)
    expect(compare('hifz', both(HifzPlan, HifzInk), 4)).toEqual(LANGS.map((l) => `hifz ${l}: new «${flat(STRINGS[l].readQuran)}»`))
    expect(compare('translations', both(AboutTranslations, TranslationsInk), 6)).toEqual([])
  })
})

describe('2. a page given the ornate page’s own parts is given all of them', () => {
  // what the head writes is the ornate head's: its title and its way back, and «شارك مع المصدر» where it stands
  const parts = (Page: unknown, props: object = {}) => {
    given = null
    render('ar', h(Page as never, props as never))
    return { all: ([] as unknown[]).concat(given!.ornate.props.children as never), ink: given!.ink }
  }
  it('the hadith, «الأربعون», the qudsi hadith, a name: the same children, none left out', () => {
    const hadith = parts(HadithPage, { id: '4560' })
    expect(hadith.ink.props.children).toBe((given!.ornate.props as { children: unknown }).children)
    for (const P of [Forty, QudsiPage, NamePage]) {
      const x = parts(P)
      expect(x.ink.props.children).toBe(given!.ornate.props.children)
      expect(x.ink.props.title).toBe((given!.ornate.props as unknown as { title: string }).title)
    }
  })
  it('the names: their list’s own parts, their sheet, and the head’s two lines', () => {
    const x = parts(Names)
    const [head, main, sheet] = x.all as { props: { title: string; sub: string; children: unknown } }[]
    expect(x.ink.props.children).toBe(main.props.children)
    expect(x.ink.props.sheet).toBe(sheet)
    expect([x.ink.props.title, x.ink.props.sub]).toEqual([head.props.title, head.props.sub])
  })
  it('each ink page puts every part it is given, but the head it takes the place of', () => {
    const X = h('p', null, 'أ')
    for (const [Ink, props] of [[HadithInk, { id: '1', title: 'ع', onBack: () => undefined, share: null, children: [h('i'), X, X, X] }], [FortyInk, { title: 'ع', children: X }], [QudsiInk, { title: 'ع', children: X }], [NameInk, { title: 'ع', at: '1', children: X }], [NamesInk, { title: 'ع', sub: 'ب', sheet: X, children: [X, h('div', { role: 'search' }, X), X, X] }]] as [unknown, { children: unknown }][]) {
      const want = JSON.stringify(props.children).split('"أ"').length - 1 + (Ink === NamesInk ? 1 : 0)
      expect(render('ar', h(Ink as never, props as never)).split('>أ<').length - 1).toBe(want)
    }
  })
})

describe('3. the rules of the texts', () => {
  const framed = (html: string) => [...html.matchAll(/<div class="ik-frame">[\s\S]*?<div class="ik-frame-in">([\s\S]*?)<\/div>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, '')))
  it('a hadith of the book: its Prophet’s words alone in the frame, the parts joined the edition’s text letter for letter', () => {
    for (const x of Object.values(arabic.hadiths) as { n: number; text: string }[]) {
      const html = render('ar', h(RiyadHadithInk, { book: arabic, h: x, own: null, en: null } as never))
      const p = riyadParts(x.text)
      expect(framed(html), String(x.n)).toEqual([p.matn])
      const text = decode(html.slice(html.indexOf('data-testid="riyad-text"')).split('</blockquote>')[0].replace(/^[^>]*>/, '').replace(/<[^>]+>/g, ''))
      expect(text, String(x.n)).toBe(p.isnad + p.matn + p.after + p.notes.join(''))
    }
  })
  it('a weak one never in the frame: its own warning line, its badge, and no cards of it', () => {
    const x = { ...arabic.hadiths['1'], weak: true, grade: 'ضعيف', attribution: 'رواه الترمذي' }
    const html = render('ar', h(RiyadHadithInk, { book: arabic, h: x, own: null, en: null } as never))
    expect(framed(html)).toEqual([])
    expect(html).toMatch(/class="ryi-weak"/)
    expect(html).toMatch(/grade-badge is-weak/)
    expect(html).not.toContain('riyad-cards-1')
    // and on the hadith's own page the frame is laid round what is not weak alone, whichever build draws it
    expect(read('web/src/theme/hadith/HadithInk.tsx')).toContain('of=".hd-frame:not(.is-weak) > .hd-text"')
  })
  // (a text with words that a line's end does not part is one box, v2/hadith/adab.tsx)
  const said = (x: string) => (/عبد |رضي الله/.test(x) ? `<span role="text">${x}</span>` : x)
  it('«قال فلان», or «يُروى عن فلان، ولا يثبت», over and in every row as the review decided; the saying in the frame, whole', () => {
    for (const c of SALAF_CARDS) {
      at(`/today/salaf/${c.n}`)
      const html = render('ar', h(SalafInk))
      expect(framed(html), String(c.n)).toEqual([c.text])
      expect(decode(html), String(c.n)).toContain(`<p class="sli-by">${said(salafSaidBy(c))}</p>`)
      for (const x of SALAF_CARDS) expect(decode(html)).toContain(`<span class="ik-row-s">${said(salafSaidBy(x))}</span>`)
    }
    // no saying of the list is cut
    const css = read('web/src/theme/salaf/salaf-ink.css')
    expect(css).not.toMatch(/line-clamp|ellipsis/)
  })
  it('no «·» nor «✦» between two numbers whose zero is a dot, in both looks', () => {
    const wrong = /[٠-٩۰-۹][^·✦،.\u0001]{0,24} [·✦] [^·✦،.\u0001]{0,3}[٠-٩۰-۹]/
    planStore.set(PLAN())
    for (const lang of ['ar', 'ur', 'fa', 'ps', 'ku'] as Lang[])
      for (const C of [PlanInk, SalafInk, SavedInk, WirdPlanPremium, SalafPremium, SavedWithAnswers]) {
        const html = render(lang, h(C))
        expect(decode(html.replace(/<[^>]+>/g, ' \u0001 ')).replace(/[\s\u00a0]+/g, ' '), `${lang}`).not.toMatch(wrong)
      }
  })
  it('one filled button on a page, whatever the state', () => {
    const filled = (html: string) => html.match(/class="(ik-btn(?![^"]*is-line)|dt-btn dt-btn-primary)[^"]*"/g)?.length ?? 0
    for (const C of [PlanInk, SalafInk, SavedInk]) expect(filled(render('ar', h(C)))).toBeLessThanOrEqual(1)
    const p = PLAN()
    for (const s of [p, { ...p, doneOn: localDay() }, { ...p, pause: { from: localDay(), until: 'resume' as const, keepKhatma: true } }, { ...p, done: p.ends.length }]) {
      planStore.set(s)
      expect(filled(render('ar', h(PlanInk)))).toBeLessThanOrEqual(1)
    }
    for (const n of ['1', '2', '20']) expect(filled(render('ar', h(RiyadHadithInk, { book: arabic, h: arabic.hadiths[n], own: null, en: null } as never)))).toBeLessThanOrEqual(1)
  })
})

const SHEETS = ['hadith/hadith-ink.css', 'hadith/riyad-ink.css', 'hadith/qudsi-ink.css', 'hadith/forty-ink.css', 'salaf/salaf-ink.css', 'names/names-ink.css', 'names/name-ink.css', 'reader/saved-ink.css', 'reader/search-ink.css', 'reader/hifz-ink.css', 'plan/plan-ink.css', 'plan/quote-ink.css', 'plan/five-ink.css', 'about/translations-ink.css'].map((f) => `web/src/theme/${f}`)
/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}
describe('4. the style sheets', () => {
  it('every rule names a class of its own screen', () => {
    const own = /(^|[\s>+~(\]])\.(hdi|ryi|qdi|fti|sli|nmi|nci|svi|sqi|hzi|pli|wqi|fvi|tri)(-[a-z-]+)?(?![\w-])/
    for (const f of SHEETS) for (const { sel } of rules(read(f))) for (const one of sel.split(',').map((x) => x.trim())) expect(own.test(one), `${f}: ${one}`).toBe(true)
  })
  it('no shadow but a hairline drawn inside, no gradient, no motion, no letter-spacing, nothing under 13 px, no text cut', () => {
    for (const f of SHEETS)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const where = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, where).toMatch(/^(none|inset 0 (0 0 )?[\d.]+(px)? ?(0 )?)/)
          expect(v, where).not.toMatch(/gradient|ellipsis/)
          expect(k, where).not.toMatch(/^(animation|transition)|line-clamp/)
          if (k === 'letter-spacing') expect(v, where).toBe('normal')
          if (k === 'font-size') {
            const n = /^(?:min\()?([\d.]+)rem(?:, [\d.]+vw\))?$/.exec(v)
            expect(n, where).not.toBeNull()
            expect(Number(n![1]) * 16, where).toBeGreaterThanOrEqual(13)
          }
        }
  })
  it('no colour but the root’s names', () => {
    for (const f of SHEETS) for (const { sel, decl } of rules(read(f))) for (const [k, v] of decl) expect(v, `${f} ${sel} { ${k} }`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
  })
})

describe('5. the one way in', () => {
  it('each page beside its ornate drawing, lazily, its switches written in the line', () => {
    const ways: [string, string, string, string?][] = [
      ['web/src/v2/hadith/HadithPage.tsx', 'HadithInk', '../../theme/hadith/HadithInk'],
      ['web/src/v2/riyad/RiyadBook.tsx', 'RiyadInk', '../../theme/hadith/RiyadInk'],
      ['web/src/v2/riyad/RiyadBook.tsx', 'HadithInk', '../../theme/hadith/RiyadHadithInk', 'EMPTY'],
      ['web/src/v2/wird/Forty.tsx', 'FortyInk', '../../theme/hadith/FortyInk'],
      ['web/src/v2/home/qudsi/QudsiPage.tsx', 'QudsiInk', '../../../theme/hadith/QudsiInk'],
      ['web/src/v2/daily/salaf/SalafPage.tsx', 'SalafInk', '../../../theme/salaf/SalafInk', 'EMPTY'],
      ['web/src/v2/daily/names/Names.tsx', 'NamesInk', '../../../theme/names/NamesInk'],
      ['web/src/v2/daily/names/NamePage.tsx', 'NameInk', '../../../theme/names/NameInk'],
      ['web/src/quran/Quran.tsx', 'SavedInk', '../theme/reader/SavedInk', 'ASK'],
      ['web/src/quran/mushaf/SearchPage.tsx', 'SearchInk', '../../theme/reader/SearchInk'],
      ['web/src/quran/mushaf/HifzViews.tsx', 'HifzInk', '../../theme/reader/HifzInk'],
      ['web/src/v2/sources/AboutTranslations.tsx', 'TranslationsInk', '../../theme/about/TranslationsInk'],
      ['web/src/v2/wird/WirdPlan.tsx', 'PlanInk', '../../theme/plan/PlanInk', 'GOALS'],
      ['web/src/v2/wird/FiveMinutes.tsx', 'FiveInk', '../../theme/plan/FiveInk'],
    ]
    for (const [f, X, from, polish] of ways) expect(read(f), f).toContain(`const ${X} = import.meta.env.VITE_THEME_INK === 'on'${polish ? ` && import.meta.env.VITE_POLISH_${polish} === 'on'` : ''} ? lazy(() => import('${from}')) : null`)
  })
  it('on the home the name’s card and its ayat keep their look: their other drawing is for a page alone', () => {
    for (const f of ['web/src/v2/daily/names/NameCard.tsx', 'web/src/v2/daily/names/Names.tsx']) expect(read(f), f).toMatch(/<InStyle\n\s+locked\n\s+part\n\s+ink=\{<HafsAyah/)
  })
})
