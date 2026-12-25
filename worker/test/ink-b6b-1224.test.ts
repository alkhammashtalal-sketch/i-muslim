// «حبر»'s sixth batch, its second half (relay/w1/topics/design-system-ink.md §4; all-pages-1224.md; the boards
// final-review-1224/ramadan-ink/ of 24 Dec), web/src/theme/{ramadan,journey,occasions,display}, in the way of ink-b3-1224.test.ts and
// ink-b5-1224.test.ts:
//   1 nothing the ornate screen says is missing from «حبر», found by the machine: both drawings of the same state are
//     rendered in every interface language: every text and every name for a screen reader of the one is in the other, at
//     least as many times; and nothing new is said, but where a line below names it (each a word the app has already);
//   2 Ramadan's own: its arc by the countdown's two ends, its phases, one filled button; no date and no Eid reckoned here;
//   3 the corrections of the fourth batch: the qibla's mark and the number under it, «شارك كبطاقة» by the answer's text, the
//     listening line on a line of its own;
//   4 the style sheets: every rule under a class of its own, no shadow, no gradient, nothing under 13 px, no letter-spacing,
//     no colour but the root's names;
//   5 each screen comes in by one lazy way behind its switches, beside its ornate drawing.
// The look itself, the contrast on the screen, 320 points and «مزخرف» untouched are web/e2e/ink-screens-1224.spec.ts.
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
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', new MemStorage())
vi.stubGlobal('location', new URL('https://example.invalid/today/ramadan'))
vi.stubGlobal('navigator', { onLine: true, language: 'ar', languages: ['ar'], userAgent: 'node' })
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined }, hasAttribute: () => false }
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined, querySelector: () => null })
vi.stubGlobal('window', Object.assign(new EventTarget(), { location: globalThis.location, localStorage: store, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), setTimeout, clearTimeout }))
vi.stubGlobal('__APP_VERSION__', '1.4.0')
vi.stubGlobal('__API_BASE__', '')
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
/** Whether the pages are drawn in the app here, where «منبّه السحور» shows. */
const phone = { native: false }
vi.mock('../../web/src/native/platform', async (orig) => ({ ...(await orig<object>()), isNative: () => phone.native, platform: () => (phone.native ? 'ios' : 'web') }))
const ALL_ROWS = ['adhan', 'adhkar', 'reminders', 'name'] as const
const view: { kind: 'fresh' | 'upgrade'; rows: readonly string[]; fajr: boolean } = { kind: 'fresh', rows: ALL_ROWS, fajr: true }
vi.mock('../../web/src/native/permission-journey-device', async (orig) => ({
  ...(await orig<object>()),
  journeyView: () => ({ ...view, rows: [...view.rows] }),
  featuresNow: () => ({ alerts: true, adhanAlways: true, fajrAlarm: false }),
}))
// each page hands its two drawings to in-style.tsx: caught here, so what is compared is what the page gives
let given: { ink: { props: Record<string, unknown> }; ornate: unknown } | null = null
vi.mock('../../web/src/v2/in-style', async (orig) => ({ ...(await orig<object>()), InStyle: (p: never) => ((given = p), null) }))
// the switches as the build has them when each page's file is read
vi.stubEnv('VITE_THEME_INK', 'on')
vi.stubEnv('VITE_POLISH_TIMES', 'on')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { prayerOptions, resolvePrayer, loadPrayerChoices } = await import('../../web/src/v2/daily/store')
const { fill, num, timeOf } = await import('../../web/src/v2/daily/format')
const { bareTime } = await import('../../web/src/v2/polish/times/times-format')
const { TODAY } = await import('../../web/src/v2/daily/strings-today')
const { ymdIn } = await import('../../web/src/daily/prayer')
const { timesAt } = await import('../../web/src/occasions/occasion-store')
const { countdownAt, countdownSpan, hoursMinutes, monthTable, ramadanShownState } = await import('../../web/src/v2/daily/ramadan/ramadan-model')
const { numLocale } = await import('../../web/src/v2/daily/ramadan/RamadanPage')
const { RAMADAN } = await import('../../web/src/v2/daily/ramadan/strings-ramadan')
const { RAMADAN_PARTS } = await import('../../web/src/v2/daily/ramadan/parts/strings')
const { default: RamadanPremium } = await import('../../web/src/v2/polish/times/RamadanPremium')
const { default: RamadanInk } = await import('../../web/src/theme/ramadan/RamadanInk')
const { khatmaGoalId } = await import('../../web/src/v2/ramadan/khatma')
const { nextLine, nextParts } = await import('../../web/src/native/SuhoorSettings')
const { JourneyPage } = await import('../../web/src/v2/journey/Journey')
const { default: JourneyInk } = await import('../../web/src/theme/journey/JourneyInk')
const { OccasionPage } = await import('../../web/src/v2/daily/reminders/OccasionPage')
const { default: OccasionPremium } = await import('../../web/src/v2/polish/times/OccasionPremium')
const { default: OccasionInk } = await import('../../web/src/theme/occasions/OccasionInk')
const { ReminderPage } = await import('../../web/src/v2/daily/reminders/ReminderPage')
const { default: ReminderInk } = await import('../../web/src/theme/occasions/ReminderInk')
const { ReaderDisplayPage } = await import('../../web/src/v2/reading/ReaderDisplay')
const { default: DisplayInk } = await import('../../web/src/theme/display/DisplayInk')
const { QiblaDial } = await import('../../web/src/v2/polish/qibla/QiblaDial')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'
import type { RamadanView } from '../../web/src/v2/daily/ramadan/RamadanPage'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
})
beforeEach(() => {
  given = null
  phone.native = false
  store.clear()
})

const LANGS = INTERFACE_LANGS as readonly Lang[]
const render = (lang: Lang, node: unknown) => {
  root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
  return renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never))
}
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim()
/** What a page says: its runs of text, its whole text as it is read, and the names it gives a screen reader. */
function says(html: string) {
  const runs = [...html.matchAll(/>([^<]+)</g)].map((m) => flat(decode(m[1]))).filter((x) => x && !/^[·✦|–—-]$/.test(x))
  const text = flat(decode(html.replace(/<(\/?)(small|b|i|em|span|bdi|a|strong|svg|path|circle|g)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' \u0001 ')))
  const names = [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => flat(decode(m[1]))).filter(Boolean)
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
function compare(what: string, pair: (lang: Lang) => readonly [was: string, now: string, own?: readonly string[]], min = 6): string[] {
  const bad: string[] = []
  for (const lang of LANGS) {
    const [was, now, own = []] = pair(lang)
    expect(says(was).runs.length, `${what} ${lang}: the ornate screen speaks`).toBeGreaterThan(min)
    for (const m of missing(was, now)) bad.push(`${what} ${lang}: ${m}`)
    for (const a of added(was, now)) if (!own.map(flat).includes(a)) bad.push(`${what} ${lang}: new «${a}»`)
  }
  return bad
}
const filled = (html: string) => html.match(/class="ik-btn(?![^"]*is-line)[^"]*"/g)?.length ?? 0

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps', country: 'SA' } as never as { lat: number; lng: number; timeZone: string }
const OPTS = prayerOptions(resolvePrayer(loadPrayerChoices(), RIYADH as never))
/** The page's own state at a moment, by its own functions (RamadanPage.tsx). */
function ramadanAt(lang: Lang, iso: string, { place = true, shown = true } = {}): RamadanView {
  const now = new Date(iso)
  const at = place ? RIYADH : null
  const state = ramadanShownState(now, RIYADH.timeZone, 0, shown, timesAt(at as never, OPTS), 'maghrib')!
  const countdown = at && state.phase === 'ramadan' ? countdownAt(at, now, state.ramadan.days, OPTS) : null
  const s = TODAY[lang]
  return {
    state,
    hasPlace: !!at,
    placeName: at ? 'الرياض' : null,
    rows: at ? monthTable(at, state.ramadan.days, OPTS) : null,
    countdown,
    methodLine: fill(s.methodLine, { m: s.methods.UmmAlQura }),
    today: ymdIn(countdown ? countdown.at : now, RIYADH.timeZone),
    now,
    tz: RIYADH.timeZone,
    arc: at && countdown ? countdownSpan(at, countdown, OPTS) : null,
    openPlace: () => undefined,
    toAdhkar: () => undefined,
    parts: { state, place: at as never, now, offset: 0, opts: OPTS },
    sheets: null,
  }
}
const SIX = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
/** Both drawings of the page then: the ornate one's times without «ص/م» in its table, as «حبر»'s columns have them, and what «حبر» has
 *  of its own: the fast's length, a column of the ornate page's other view, and the arc's two ends. */
function ramadan(lang: Lang, v: RamadanView): [string, string, string[]] {
  const table = (s: string) => {
    const i = s.indexOf('<table')
    if (i < 0) return s
    let t = s.slice(i)
    for (const r of v.rows ?? []) for (const k of SIX) t = t.replaceAll(timeOf(r[k], lang, v.tz), bareTime(r[k], lang, v.tz))
    return s.slice(0, i) + t
  }
  const now = render(lang, h(RamadanInk, { v }))
  const span = v.arc ? [timeOf(v.arc.from, lang, v.tz), timeOf(v.arc.to, lang, v.tz), TODAY[lang].prayers.fajr, TODAY[lang].prayers.maghrib] : []
  return [table(render(lang, h(RamadanPremium, { v }))), now, [RAMADAN[lang].colFast, ...(v.rows ?? []).map((r) => hoursMinutes(r.fastMs, numLocale(lang))), ...span]]
}
const AT = {
  'Ramadan, an hour before the iftar': '2027-02-15T16:06:00+03:00',
  'Ramadan at noon, the iftar folded': '2027-02-15T12:00:00+03:00',
  'a night of Ramadan': '2027-02-15T21:01:00+03:00',
  'before a suhoor’s end': '2027-02-16T04:20:00+03:00',
  'Sha’ban': '2027-01-25T10:00:00+03:00',
  'a day that may be the thirtieth or the Eid': '2027-03-09T10:00:00+03:00',
}
const plan = () => {
  store.setItem('muslim.reading.v1', JSON.stringify({ bookmarks: [], notes: [], ward: { days: 14, done: 7, reminder: false, since: '2027-02-08T00:00:00Z' }, favReciters: [] }))
  store.setItem('muslim.goals.v1', JSON.stringify([{ id: khatmaGoalId(1448), title: 'ختمة رمضان', createdAt: '2027-02-08', doneDays: [], target: 30, reminder: { on: true, times: ['20:15'], repeat: 'daily', weekdays: [], start: '2027-02-08', span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot: 0 } }]))
}

describe('1. nothing missing, nothing new: «رمضان»', () => {
  for (const [name, iso] of Object.entries(AT))
    it(`${name}: every text, time and name of the ornate page, in every language`, () => {
      expect(compare(name, (lang) => ramadan(lang, ramadanAt(lang, iso, { shown: !name.startsWith('Sha') && !name.startsWith('a day') })))).toEqual([])
    })
  it('in the app, with a plan of two khatmas under way: the suhoor’s alarm and its state, the plan, its pages, its reminder and its moves', () => {
    phone.native = true
    plan()
    expect(compare('khatma', (lang) => ramadan(lang, ramadanAt(lang, AT['Ramadan, an hour before the iftar'])))).toEqual([])
    const now = render('ar', h(RamadanInk, { v: ramadanAt('ar', AT['Ramadan, an hour before the iftar']) }))
    for (const id of ['ramadan-suhoor', 'ramadan-adhkar', 'khatma-read', 'khatma-edit', 'khatma-done', 'ramadan-view-suhoor', 'ramadan-view-all', 'ramadan-send', 'ramadan-court']) expect(now, id).toContain(`data-testid="${id}"`)
    expect(filled(now)).toBe(1)
    // its grade is «حسن», which is not shared (v2/cards/shareable.ts; Talal, 24 December, 14:28): no button for it here either
    expect(now).not.toContain('mq-cards')
  })
  it('with no place: the city asked for, no countdown and no table, and its button alone is filled', () => {
    expect(compare('no place', (lang) => ramadan(lang, ramadanAt(lang, AT['Ramadan, an hour before the iftar'], { place: false })))).toEqual([])
    const now = render('ar', h(RamadanInk, { v: ramadanAt('ar', AT['Ramadan, an hour before the iftar'], { place: false }) }))
    expect(now).not.toMatch(/ramadan-table|ramadan-countdown/)
    expect(filled(now)).toBe(1)
  })
  it('a phone with no Umm al-Qura calendar: the page’s own line alone', () => {
    const v = { ...ramadanAt('ar', AT['Sha’ban']), state: null }
    expect(says(render('ar', h(RamadanInk, { v }))).text).toContain(RAMADAN.ar.noCalendar)
  })
})

describe('2. Ramadan’s own', () => {
  const page = (iso: string, lang: Lang = 'ar', o = {}) => render(lang, h(RamadanInk, { v: ramadanAt(lang, iso, o) }))
  it('the arc from the fast’s Fajr to its Maghrib, or the evening’s Maghrib to the suhoor’s end: where now is, both ends with their own times', () => {
    const v = ramadanAt('ar', AT['Ramadan, an hour before the iftar'])
    const day = page(AT['Ramadan, an hour before the iftar'])
    const f = (v.now.getTime() - v.arc!.from.getTime()) / (v.arc!.to.getTime() - v.arc!.from.getTime())
    expect(Number(/data-now="([\d.]+)"/.exec(day)![1])).toBeCloseTo(f, 3)
    expect(day).not.toMatch(/data-night/)
    expect(says(day).text).toContain(`الفجر ${timeOf(v.arc!.from, 'ar', v.tz)}`)
    expect(says(day).text).toContain(`المغرب ${timeOf(v.arc!.to, 'ar', v.tz)}`)
    const night = page(AT['a night of Ramadan'])
    expect(night).toMatch(/data-night/)
    expect(night).toMatch(/data-kind="suhoor"/)
    // the page writes the two ends itself, for a reader too: the picture of them has no horizon and no name
    for (const html of [day, night]) expect(html).not.toMatch(/ik-arc-line|ik-arc-ends|ik-arc-name/)
  })
  it('the year stands on the day where its sentence ends with the month’s name, else on a line of its own; never twice', () => {
    for (const lang of LANGS) {
      const html = page(AT['Ramadan, an hour before the iftar'], lang)
      const y = num(1448, lang)
      const head = says(/<section class="ri-head".*?<\/section>/s.exec(html)![0]).text
      expect(times(head, y), lang).toBe(1)
      expect(head, lang).toContain(flat(fill(RAMADAN[lang].yearTitle, { y })))
    }
  })
  it('while nobody has said whether the day is the thirtieth or the Eid: the month’s name and the line on the announcement; no day, no count, no fast’s length', () => {
    const html = page(AT['a day that may be the thirtieth or the Eid'], 'ar', { shown: false })
    expect(html).toContain('data-phase="off"')
    const head = /<section class="ri-head".*?<\/section>/s.exec(html)![0]
    expect(says(head).runs).toEqual(['رمضان ١٤٤٨', TODAY.ar.courtLine])
    expect(html).not.toMatch(/ramadan-day|ramadan-countdown|data-now=/)
  })
  it('nothing of the calendar or of the prayers’ times is reckoned here: the page’s rows, state and lines alone', () => {
    const code = ['ramadan/RamadanInk.tsx', 'occasions/OccasionInk.tsx', 'occasions/ReminderInk.tsx'].map((f) => read(`web/src/theme/${f}`).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')).join('\n')
    expect(code).not.toMatch(/dayTimes|hijriParts|islamic|dayWord|Umm|deviceStorage|localStorage/)
    // and no word of its own
    expect(code).not.toMatch(/[\u0600-\u06ff]/)
  })
  it('when the suhoor’s alarm rings next: its hour on a line of its own between its two lines, no word of the line lost, and the line whole where a word holds to the hour', () => {
    const at = new Date('2027-02-16T04:24:00+03:00')
    const n = { at, fajr: new Date('2027-02-16T05:09:00+03:00'), inDays: 1, day: { y: 2027, m: 2, d: 16 }, timeZone: 'Asia/Riyadh' } as never as Parameters<typeof nextLine>[0]
    expect(nextParts(n, 'ar')).toEqual(['يرنّ غدًا', timeOf(at, 'ar', 'Asia/Riyadh'), `وأذان الفجر ${timeOf(new Date('2027-02-16T05:09:00+03:00'), 'ar', 'Asia/Riyadh')}.`])
    let split = 0
    for (const lang of LANGS) {
      const p = nextParts(n, lang)
      if (!p) continue
      split++
      const letters = (s: string) => s.replace(/[\s\p{P}]/gu, '')
      expect(letters(p.join('')), lang).toBe(letters(nextLine(n, lang)))
    }
    expect(split).toBeGreaterThan(20)
  })
})

describe('1. nothing missing, nothing new: the first opening', () => {
  const IOS26 = { os: 'ios' as const, iosMajor: 26, appleCriticalEntitlement: false }
  const both = (lang: Lang): [string, string] => {
    given = null
    render(lang, h(JourneyPage, { lang, onDone: () => undefined, device: IOS26 }))
    const { ink, ornate } = given!
    return [render(lang, ornate), render(lang, h(JourneyInk as never, ink.props as never))]
  }
  it('a fresh install: what is on with its ticks, the Fajr alarm with its switch, what the phone will ask, the two buttons', () => {
    view.kind = 'fresh'
    expect(compare('fresh', both, 12)).toEqual([])
    const [, now] = both('ar')
    expect(filled(now)).toBe(1)
    for (const id of ['journey', 'journey-on', 'journey-fajr', 'journey-fajr-state', 'journey-fajr-switch', 'journey-perms', 'journey-start', 'journey-later']) expect(now, id).toContain(`data-testid="${id}"`)
    // a dialog named by its title, from which a screen reader starts
    expect(now).toMatch(/role="dialog" aria-modal="true" aria-labelledby="([^"]+-t)"/)
    expect(now).toMatch(/<h1 id="[^"]+-t" tabindex="-1">/)
  })
  it('an update: each row with its switch', () => {
    view.kind = 'upgrade'
    expect(compare('upgrade', both, 12)).toEqual([])
    for (const r of ALL_ROWS) expect(both('en')[1]).toMatch(new RegExp(`aria-checked="true"[^>]*data-testid="journey-row-${r}"`))
    view.kind = 'fresh'
  })
  it('the button and «لاحقًا» stay at the screen’s foot, out of what moves', () => {
    const [, now] = both('ar')
    expect(now.indexOf('<footer')).toBeGreaterThan(now.indexOf('journey-perms'))
    expect(now.slice(now.indexOf('<footer'))).toMatch(/journey-start[\s\S]*journey-later/)
  })
})

describe('1. nothing missing, nothing new: the occasions and the reminders', () => {
  for (const id of ['ramadan', 'ashura', 'arafah', 'eidFitr', 'eidAdha'] as const)
    it(`${id}: every text and name of the ornate page, in every language`, () => {
      expect(compare(id, (lang) => [render(lang, h(OccasionPremium, { id })), render(lang, h(OccasionInk, { id }))], 2)).toEqual([])
      given = null
      render('ar', h(OccasionPage, { id }))
      expect(given!.ink.props).toEqual({ id })
    })
  it('an Eid is not said to be «بحسب التقويم», a season is; and one filled button', () => {
    const own = (id: 'eidFitr' | 'ashura') => render('ar', h(OccasionInk, { id }))
    expect(own('eidFitr')).not.toContain('oi-by')
    expect(own('ashura')).toContain('oi-by')
    for (const id of ['eidFitr', 'ashura'] as const) expect(filled(own(id))).toBe(1)
  })
  for (const kind of ['friday', 'fastBid', 'fastMonThu', 'nameDay'])
    it(`${kind}: the page’s own elements, in every language`, () => {
      vi.stubGlobal('location', new URL(`https://example.invalid/today/reminder/${kind}`))
      const pair = (lang: Lang): [string, string] => {
        given = null
        render(lang, h(ReminderPage))
        const { ink, ornate } = given!
        return [render(lang, ornate), render(lang, h(ReminderInk as never, ink.props as never))]
      }
      expect(compare(kind, pair, 2)).toEqual([])
      vi.stubGlobal('location', new URL('https://example.invalid/today/ramadan'))
    })
})

describe('1. nothing missing, nothing new: «الخط والحجم»', () => {
  it('the panel itself, whole, in every language', () => {
    const pair = (lang: Lang): [string, string] => {
      given = null
      render(lang, h(ReaderDisplayPage))
      const { ink, ornate } = given!
      return [render(lang, ornate), render(lang, h(DisplayInk as never, ink.props as never))]
    }
    expect(compare('display', pair, 10)).toEqual([])
  })
})

describe('3. the corrections of the fourth batch', () => {
  const dial = (bearing: number, style: string) => {
    root.dataset.style = style
    const html = render('ar', h(QiblaDial as never, { bearing, heading: 0, live: false, aligned: false } as never))
    root.dataset.style = 'ink'
    return html
  }
  it('no number of the dial under the qibla’s mark: within 14 degrees of it «حبر» has none, the others all; the ornate dial keeps every one', () => {
    const at = (html: string, n: number) => says(html).runs.includes(num(n, 'ar'))
    // Riyadh’s, 243.8: over «٢٤٠»
    expect(at(dial(243.8, 'ornate'), 240)).toBe(true)
    const ink = dial(243.8, 'ink')
    expect(at(ink, 240)).toBe(false)
    for (const n of [30, 60, 120, 150, 210, 300, 330]) expect(at(ink, n), String(n)).toBe(true)
    // half-way between two: neither is under it
    const between = dial(225, 'ink')
    for (const n of [210, 240]) expect(at(between, n), String(n)).toBe(true)
  })
  it('the line to the mark ends before a side’s letter that stands in its way, and goes to the mark elsewhere; the ornate line always does', () => {
    const reach = (html: string) => {
      const m = /<line x1="180" y1="180" x2="([\d.]+)" y2="([\d.]+)"/.exec(html)
      return Math.round(Math.hypot(Number(m![1]) - 180, Number(m![2]) - 180))
    }
    // straight south, and Madinah's 176: through «ج»
    for (const b of [180, 176, 90, 274, 359]) expect([b, reach(dial(b, 'ink')), reach(dial(b, 'ornate'))]).toEqual([b, 92, 150])
    for (const b of [243.8, 190, 225, 78]) expect([b, reach(dial(b, 'ink'))]).toEqual([b, 150])
  })
  it('«شارك كبطاقة» stands with the text shown, under it, in «حبر»; where it was in the ornate card', () => {
    const cards = read('web/src/components/Cards.tsx')
    const row = /<div className="cd-make-row">\s+<MakeCardsButton onClick=\{\(\) => setCards\(answerCards\(res, question, lang, content, t\)\)\} \/>\s+<\/div>/.source
    expect(cards).toMatch(new RegExp(`<SourceLine source=[^\\n]*\\n\\s+\\{import\\.meta\\.env\\.VITE_THEME_INK === 'on' && up && q === shownQuote \\? \\(\\s+<>\\s+${row}`))
    expect(cards).toMatch(new RegExp(`\\{!\\(import\\.meta\\.env\\.VITE_THEME_INK === 'on' && up\\) && \\(\\s+${row}`))
  })
  it('the listening line is on a line of its own in the box, over nothing', () => {
    const css = read('web/src/theme/ask/ask-ink.css')
    expect(css).toMatch(/\.mic-status\.is-visible,\n[^{]*\.voice-bar \{[^}]*flex: 0 0 100%/)
  })
})

const SHEETS = ['ramadan/ramadan-ink.css', 'journey/journey-ink.css', 'occasions/occasions-ink.css', 'display/display-ink.css'].map((f) => `web/src/theme/${f}`)
/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports, @container) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports|container)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}
describe('4. the style sheets', () => {
  it('every rule names a class of the kit or of its screen', () => {
    const own = /(^|[\s>+~(\]]|[a-z])\.(ik|ri|ji|oi|di)(-[a-z-]+)?(?![\w-])/
    for (const f of SHEETS) for (const { sel } of rules(read(f))) for (const one of sel.split(',').map((x) => x.trim())) expect(own.test(one), `${f}: ${one}`).toBe(true)
  })
  it('no shadow but a hairline drawn inside, no gradient, no motion, no letter-spacing, nothing under 13 px', () => {
    for (const f of SHEETS)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const at = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, at).toMatch(/^(none|inset 0 (0 0 )?[\d.]+(px)? ?(0 )?)/)
          expect(v, at).not.toMatch(/gradient/)
          expect(k, at).not.toMatch(/^(animation|transition|letter-spacing)/)
          if (k === 'font-size') {
            const n = /^([\d.]+)rem$/.exec(v)
            expect(n, at).not.toBeNull()
            expect(Number(n![1]) * 16, at).toBeGreaterThanOrEqual(13)
          }
        }
  })
  it('no colour but the root’s names', () => {
    for (const f of SHEETS) for (const { sel, decl } of rules(read(f))) for (const [k, v] of decl) expect(v, `${f} ${sel} { ${k} }`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
  })
  it('the words of the two sheets are the app’s: nothing of them is written in the style', () => {
    for (const f of SHEETS) for (const { decl } of rules(read(f))) for (const [k, v] of decl) if (k === 'content') expect(v, f).toMatch(/^(''|none)$/)
  })
})

describe('4b. seen in the pictures', () => {
  it('a fold points down when closed and up when open, from left to right as from right to left', () => {
    const css = read('web/src/theme/ramadan/ramadan-ink.css')
    // named under the page's own class, over the daily screens' mirrored chevron ([dir='ltr'] .dt-chev, today.css)
    expect(css).toMatch(/\.ri-fatwa \.rm-fatwa-rest > summary > svg \{\n {2}transform: rotate\(-90deg\)/)
    expect(css).toMatch(/\.ri-fatwa \.rm-fatwa-rest\[open\] > summary > svg \{\n {2}transform: rotate\(90deg\)/)
    const adhkar = read('web/src/theme/adhkar/adhkar-ink.css')
    expect(adhkar).toMatch(/\.ai \.mq-full > summary::after \{[^}]*transform: rotate\(45deg\)/)
    expect(adhkar).toMatch(/\.ai \.mq-full\[open\] > summary::after \{[^}]*transform: rotate\(-135deg\)/)
  })
  it('the Complex’s Hafs has a mark of its own at the ye of Urdu: that name is in the app’s letters there', () => {
    // (the panel's dress is shared with the reading's sheet: theme/reader/sheets-ink.css)
    expect(read('web/src/theme/reader/sheets-ink.css')).toMatch(/\[lang='ur'\] :is\(dialog\.sheet, \.di\) \.rdd-font-hafs \{\n {2}font-family: var\(--font-ui\)/)
  })
})

describe('5. the one way in', () => {
  it('each page beside its ornate drawing, lazily, its switches written in the line', () => {
    const TIMES = "import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_TIMES === 'on'"
    const INK = "import.meta.env.VITE_THEME_INK === 'on'"
    const ways: [string, string, string, string, string][] = [
      ['web/src/v2/daily/ramadan/RamadanPage.tsx', 'RamadanInk', TIMES, '../../../theme/ramadan/RamadanInk', 'ornate={page} />\n  }\n  if (RamadanPremium)\n'],
      ['web/src/v2/daily/reminders/OccasionPage.tsx', 'OccasionInk', TIMES, '../../../theme/occasions/OccasionInk', 'ornate={page} /> : page'],
      ['web/src/v2/daily/reminders/ReminderPage.tsx', 'ReminderInk', INK, '../../../theme/occasions/ReminderInk', '{page.props.children}</ReminderInk>} ornate={page} /> : page'],
      ['web/src/v2/journey/Journey.tsx', 'JourneyInk', INK, '../../theme/journey/JourneyInk', 'ornate={page} />\n  }\n  return page'],
      ['web/src/v2/reading/ReaderDisplay.tsx', 'DisplayInk', INK, '../../theme/display/DisplayInk', '{page.props.children[1]}</DisplayInk>} ornate={page} /> : page'],
    ]
    for (const [f, X, on, from, end] of ways) {
      expect(read(f), f).toContain(`const ${X} = ${on} ? lazy(() => import('${from}')) : null`)
      expect(read(f), f).toContain(end)
    }
  })
  it('the home keeps its look: its mark is lifted while the first opening covers it, and put back as it ends', () => {
    expect(read('web/src/theme/journey/JourneyInk.tsx')).toMatch(/useLayoutEffect\(\(\) => \{\n\s+coverHome\(true\)\n\s+return \(\) => coverHome\(false\)\n\s+\}, \[\]\)/)
  })
  it('the sections’ state stays in the page’s own file, asked for by a context alone: without the switch it keeps no parameter of it', () => {
    const parts = read('web/src/v2/daily/ramadan/parts/RamadanParts.tsx')
    for (const k of ['iftar', 'fasting', 'khatma']) expect(parts).toContain(`const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).${k} : undefined`)
    expect(RAMADAN_PARTS.ar.iftarTitle).toBe('عند الإفطار')
  })
})
