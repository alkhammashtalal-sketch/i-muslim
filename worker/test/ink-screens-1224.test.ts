// «حبر»'s kit and its first screens (relay/w1/topics/design-system-ink.md §4; all-pages-1224.md; the boards times.png,
// times-night.png, ink-4-month.png, adhkar.png and dhikr.png of 24 Dec, then tasbih.png, calendar.png, library.png and
// shelves.png), web/src/theme/{kit,times,adhkar,tasbih,calendar,library}:
//   1 nothing the ornate screen says is missing from «حبر», found by the machine: both drawings of the same state are
//     rendered, in every interface language and at seven moments of the day (the times), for a month with a Hijri month's
//     start in it, for the adhkar's home on both of its choices, and for every dhikr of the three lists in the reading
//     mode; every text and every name for a screen reader of the one is in the other, at least as many times. No list of
//     strings is written here;
//   2 and nothing new is said: what «حبر» adds is a word the app already has in that language (named beside the test);
//   3 «قوس اليوم»: the day from Fajr to Maghrib and the night from Maghrib to Fajr, on both sides of midnight, the marks in
//     their order, mirrored for a left-to-right page, none where the day has no such bounds; the next prayer's name clear;
//   4 a time split round its day period keeps every character, in every language;
//   5 the style sheets: every rule under a class of its own, no shadow, no gradient but the scroll's mask, nothing that
//     moves but the tasbih's two moments, no letter-spacing, nothing under 13 px, no colour but the root's names and the few named here;
//   6 every control of the kit is centred by its ink (the frames), and every screen comes in by one lazy way behind the
//     switches, beside its ornate chunk.
// The look itself, the contrast on the screen, 320 points and «مزخرف» untouched are web/e2e/ink-screens-1224.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'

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
vi.stubGlobal('localStorage', new MemStorage())
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined } }
// (the reply's page tells the style's runtime that it shows, and that reads the page's meta tags: here there are none)
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', querySelector: () => null, addEventListener: () => undefined, removeEventListener: () => undefined })
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
/** What the phone's compass says to the qibla's page here. */
const phone: { heading: number | null; accuracy: number | null; sensor: string } = { heading: null, accuracy: null, sensor: 'idle' }
vi.mock('../../web/src/v2/polish/qibla/use-qibla-sensor', () => ({ useQiblaSensor: () => ({ ...phone, start: async () => undefined }) }))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { dayTimes, ymdIn } = await import('../../web/src/daily/prayer')
const { prayerState } = await import('../../web/src/v2/daily/prayer-state')
const { prayerOptions, resolvePrayer } = await import('../../web/src/v2/daily/store')
const { isCurrentRowOf } = await import('../../web/src/v2/daily/row-marks')
const { isFridayYmd } = await import('../../web/src/v2/daily/sunan')
const { fill, gregorianText, hijriWritten, num, timeOf } = await import('../../web/src/v2/daily/format')
const { TODAY } = await import('../../web/src/v2/daily/strings-today')
const { bareTime } = await import('../../web/src/v2/polish/times/times-format')
const { civilNoon, monthRows } = await import('../../web/src/v2/daily/month/month-model')
const { LIB } = await import('../../web/src/library/strings-library')
const { MONTH } = await import('../../web/src/v2/daily/month/strings-month')
const { MAWAQIF } = await import('../../web/src/v2/daily/mawaqif/strings-mawaqif')
const { situations } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { TOOLS } = await import('../../web/src/v2/daily/strings-tools')
const { currentLine, currentNow } = await import('../../web/src/v2/polish/times/now-lines')
const { FOCUS_TEXT } = await import('../../web/src/v2/daily/adhkar/focus/strings-focus')
const { INK_TEXT } = await import('../../web/src/theme/strings-ink')
const { PRAYER_NOW } = await import('../../web/src/v2/daily/strings-prayer-now')
const { groupsOf } = await import('../../web/src/v2/polish/mawaqif/mawaqif-premium')
const { PARTS, partItems } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { default: TimesPremium } = await import('../../web/src/v2/polish/times/TimesPremium')
const { default: MonthPremium } = await import('../../web/src/v2/polish/times/MonthPremium')
const { AdhkarHome } = await import('../../web/src/v2/polish/mawaqif/AdhkarPremium')
const { default: AdhkarFocus, SheetBody } = await import('../../web/src/v2/daily/adhkar/focus/AdhkarFocus')
const { PartCard } = await import('../../web/src/v2/daily/adhkar/Adhkar')
const { default: TimesInk } = await import('../../web/src/theme/times/TimesInk')
const { Star: OrnamentStar } = await import('../../web/src/v2/ornament/Star')
const { default: MonthInk } = await import('../../web/src/theme/times/MonthInk')
const { AdhkarHomeInk } = await import('../../web/src/theme/adhkar/AdhkarInk')
const { default: FocusInk } = await import('../../web/src/theme/adhkar/FocusInk')
const { Drawn: TasbihDrawn } = await import('../../web/src/theme/tasbih/TasbihInk')
const { IndexInk } = await import('../../web/src/theme/library/IndexInk')
const { clothRoom, clothShelves } = await import('../../web/src/theme/library/spines')
const { linesIn, shelfModel, spineTitle, textLength } = await import('../../web/src/library/premium/shelf-model')
const { Shelves } = await import('../../web/src/library/premium/Shelves')
const { QuranIndex } = await import('../../web/src/quran/QuranIndex')
const { InkDraw } = await import('../../web/src/v2/in-style')
const { default: CalendarInk } = await import('../../web/src/theme/calendar/CalendarInk')
const { default: CalendarPremium } = await import('../../web/src/v2/polish/calendar/CalendarPremium')
const { monthAround, noon } = await import('../../web/src/v2/daily/calendar-model')
const { default: MosquesPremium } = await import('../../web/src/v2/polish/mosques/MosquesPremium')
const { default: MosquesInk } = await import('../../web/src/theme/mosques/MosquesInk')
const { QIBLA_PREMIUM_TEXT } = await import('../../web/src/v2/polish/qibla/strings-qibla-premium')
const { default: QiblaPremium } = await import('../../web/src/v2/polish/qibla/QiblaPremium')
const { default: QiblaInk } = await import('../../web/src/theme/qibla/QiblaInk')
const { createContext } = await import('../../web/node_modules/react')
const { ListenAyah } = await import('../../web/src/listen/Listen')
// the answer card's context, which listen/Listen.tsx makes behind VITE_POLISH_ASK
;(ListenAyah as { askCard?: unknown }).askCard ??= createContext(null)
const { default: AskPremium, AskLoading } = await import('../../web/src/v2/polish/ask/AskPremium')
const { default: AskInk } = await import('../../web/src/theme/ask/AskInk')
const { ASK_PREMIUM_TEXT } = await import('../../web/src/v2/polish/ask/strings-ask-premium')
const { MY_CALENDAR_TEXT } = await import('../../web/src/native/my-calendar-strings')
const { dayKey, MY_FASTS_KEY, ymdOfDate } = await import('../../web/src/native/my-calendar')
const { fastDayLocal } = await import('../../web/src/v2/daily/fasting-model')
const { TASBIH_DEFAULTS, tasbihSteps, tasbihWords } = await import('../../web/src/v2/daily/tasbih/tasbih-model')
const { countView } = await import('../../web/src/v2/polish/tasbih/tasbih-premium-model')
const { TASBIH_PREMIUM_TEXT } = await import('../../web/src/v2/polish/tasbih/strings-tasbih-premium')
const { arcPoint, arcRound, dayArc, labelAt, MOON_GAP } = await import('../../web/src/theme/kit/day-arc')
const { InkChip, InkChips, InkRow, InkSwitch, InkTime } = await import('../../web/src/theme/kit/parts')
const { KIT_FRAMES } = await import('../../web/src/theme/kit/frames')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'
import type { ToolHadith } from '../../web/src/v2/daily/api'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
  // the reading mode's branch for «حبر» is behind the build's switch
  vi.stubEnv('VITE_THEME_INK', 'on')
})

const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } as never }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim()
/** What a page says: its runs of text, its whole text as it is read (an inline element joins its words, any other parts
 *  them), and the names it gives a screen reader. */
function says(html: string) {
  const runs = [...html.matchAll(/>([^<]+)</g)].map((m) => flat(decode(m[1]))).filter((x) => x && !/^[·✦|–—-]$/.test(x))
  const text = flat(decode(html.replace(/<(\/?)(small|b|i|em|span|tspan|bdi|a|strong|svg|path|circle|g)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' \u0001 ')))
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
/** The text itself of a line of `missing` («…» 1 → 0). */
const wordOf = (m: string) => /^«(.*)» \d+ → \d+$/s.exec(m)?.[1] ?? m
/** The runs of `now` that are nowhere in `was`. */
const added = (was: string, now: string) => {
  const a = says(was)
  const all = `${a.text} \u0001 ${a.names.join(' \u0001 ')}`
  return [...new Set(says(now).runs)].filter((r) => !all.includes(r))
}

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps', country: 'SA' } as const
const CHOICES = { choice: 'auto', asrChoice: 'auto' } as const
const MOMENTS: Record<string, string> = {
  'before Fajr, past midnight': '2026-12-15T02:30:00+03:00',
  'after sunrise, a forbidden time': '2026-12-15T06:35:00+03:00',
  Duha: '2026-12-15T09:00:00+03:00',
  Dhuhr: '2026-12-15T13:05:00+03:00',
  Asr: '2026-12-15T15:30:00+03:00',
  Isha: '2026-12-15T21:38:00+03:00',
  'Friday at noon': '2026-12-18T12:10:00+03:00',
}
const noop = () => undefined
function view(lang: Lang, iso: string, o: { app?: boolean } = {}) {
  const now = new Date(iso)
  const state = prayerState(RIYADH as never, now, CHOICES as never)
  const tz = RIYADH.timeZone
  return {
    place: RIYADH,
    placeName: RIYADH.name,
    state,
    now,
    t: (d: Date) => timeOf(d, lang, tz),
    tz,
    friday: isFridayYmd(ymdIn(now, tz)),
    choices: CHOICES,
    prefs: resolvePrayer(CHOICES as never, RIYADH as never),
    setSheet: noop,
    isCurrentRow: (n: string) => isCurrentRowOf(state, n),
    bells: !!o.app,
    push: { bells: ['fajr', 'maghrib'], ward: false },
    toggleBell: async () => undefined,
    bellMsg: o.app ? TODAY[lang].bellNoPlace : null,
    adhanOf: (n: string) => (o.app && n !== 'sunrise' ? `/${n}.m4a` : null),
    anyAdhan: !!o.app,
    playing: null,
    playAdhan: noop,
    sheets: null,
  } as never
}

describe('1–2. nothing missing, nothing new: the times', () => {
  for (const [name, iso] of Object.entries(MOMENTS))
    it(`${name}: every text and name of the ornate screen, in every language; the app's bells and adhan with them`, () => {
      const bad: string[] = []
      for (const lang of INTERFACE_LANGS as readonly Lang[]) {
        root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
        for (const app of [false, true]) {
          const v = view(lang, iso, { app })
          const was = render(lang, h(TimesPremium as never, { v }))
          const now = render(lang, h(TimesInk as never, { v }))
          expect(says(was).runs.length, `${lang}: the ornate screen speaks`).toBeGreaterThan(40)
          const cur = (v as { state: ReturnType<typeof prayerState> }).state.now
          // where the current row says the end itself («حتى ٢:٤٧»), the last line keeps its first words alone (the council of
          // 24 Dec 2026, item 11: one time stood four times on the screen)
          const whole = says(now).runs.some((t) => t === flat(fill(TODAY[lang].until, { b: timeOf(cur.currentEndsAt!, lang, RIYADH.timeZone) }))) ? flat(currentLine(v as never, lang)!) : null
          if (whole) expect(says(now).runs, lang).toContain(flat(currentNow(v as never, lang)!))
          for (const m of missing(was, now)) if (wordOf(m) !== whole) bad.push(`${lang} ${app ? 'app' : 'web'}: ${m}`)
          // what it adds: «حتى …» under the current time (TODAY.until), and the arc's ends and next mark, the prayers' own names
          const own = new Set([...Object.values(TODAY[lang].prayers), ...(cur.currentEndsAt ? [fill(TODAY[lang].until, { b: timeOf(cur.currentEndsAt, lang, RIYADH.timeZone) })] : [])].map(flat))
          for (const a of added(was, now)) if (!own.has(a)) bad.push(`${lang}: new «${a}»`)
        }
      }
      expect(bad).toEqual([])
    })
  it('Asr and Isha are never said to end: no «until» under their time (go.md §1), and their whole line under the rows', () => {
    for (const lang of ['ar', 'en', 'ur'] as const)
      for (const [name, has] of [['Dhuhr', true], ['Asr', false], ['Isha', false]] as const) {
        const html = render(lang, h(TimesInk as never, { v: view(lang, MOMENTS[name]) }))
        expect(html.includes('ti-row-until'), `${lang} ${name}`).toBe(has)
        expect(html).toContain('data-testid="prayer-now-line"')
        expect(html.match(/class="ik-now" data-testid="ti-now"/g), `${lang} ${name}: one mark`).toHaveLength(1)
      }
  })
  it('no place yet: the city asked for, no times, in both', () => {
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const v = { ...(view(lang, MOMENTS.Dhuhr) as object), place: null, placeName: null, state: null } as never
      expect(missing(render(lang, h(TimesPremium as never, { v })), render(lang, h(TimesInk as never, { v }))), lang).toEqual([])
    }
  })
})

describe('1–2. nothing missing, nothing new: the month', () => {
  it('December 2026, with 1 Rajab in it, in every language: every day, date, time and word of the ornate table', () => {
    const bad: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[])
      for (const shift of [0, 1]) {
        const prefs = resolvePrayer(CHOICES as never, RIYADH as never)
        const rows = monthRows(RIYADH as never, 2026, 12, prayerOptions(prefs), 0)
        const v = {
          rows,
          hasPlace: true,
          title: gregorianText(civilNoon({ y: 2026, m: 12, d: 1 }), lang, { month: 'long', year: 'numeric' }, 'UTC'),
          hijriTitle: hijriWritten(civilNoon(rows[14].day), lang, { month: 'long', year: 'numeric' }, 'UTC') ?? '',
          placeLine: `${RIYADH.name} · ${fill(TODAY[lang].methodLine, { m: TODAY[lang].methods[prefs.method] })}`,
          shift,
          setShift: noop,
          isToday: (r: { day: { d: number } }) => r.day.d === 15,
          hijriAt: (r: { day: never }) => civilNoon(r.day),
          tz: RIYADH.timeZone,
          openPlace: noop,
          share: noop,
          sheets: null,
        } as never
        const was = render(lang, h(MonthPremium as never, { v }))
        const now = render(lang, h(MonthInk as never, { v }))
        expect(says(was).runs.length).toBeGreaterThan(31 * 8)
        for (const m of missing(was, now)) bad.push(`${lang}: ${m}`)
        // what it adds: the page's own title over the month's (MONTH.title)
        for (const a of added(was, now)) if (a !== flat(MONTH[lang].title)) bad.push(`${lang}: new «${a}»`)
      }
    expect(bad).toEqual([])
  })
})

describe('1–2. nothing missing, nothing new: the adhkar', () => {
  it('the home, on both of its choices, in every language: the times, the 28 situations by group, the sections', () => {
    const bad: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[])
      for (const choice of ['mawaqif', 'duas'] as const) {
        const p = { choice, onChoice: noop, onOpen: noop } as never
        const was = render(lang, h(AdhkarHome as never, p))
        const now = render(lang, h(AdhkarHomeInk as never, p))
        for (const m of missing(was, now)) bad.push(`${lang} ${choice}: ${m}`)
        // what it adds: how many each group holds (mawaqif/ink/addendum.md 3)
        const counts = new Set(groupsOf(situations()).map((g) => num(g.items.length, lang)))
        for (const a of added(was, now)) if (!counts.has(a)) bad.push(`${lang} ${choice}: new «${a}»`)
        const ids = (s: string) => [...s.matchAll(/href="\/mawaqif\/([a-z]+)"/g)].map((m) => m[1])
        expect(ids(now), `${lang}: the same situations, in the same order`).toEqual(ids(was))
      }
    expect(bad).toEqual([])
  })

  // the lists from the repository's own reviewed segments and counts (data/processed is outside git): the words to say are
  // built by the app's own functions, as from the Worker's answer
  const all = new Map((JSON.parse(read('data/adhkar-highlights.json')) as { highlights: { id: string; segments: string[] }[] }).highlights.map((x) => [x.id, x.segments]))
  const counts = new Map((JSON.parse(read('data/adhkar-counts.json')) as { counts: { id: string; count: number; evidence: string }[] }).counts.map((x) => [x.id, x]))
  const items: ToolHadith[] = (JSON.parse(read('data/adhkar-split.json')) as { items: { id: string }[] }).items.map(({ id }) => ({
    id,
    title: null,
    text: (all.get(id) ?? []).join(' … '),
    grade: 'صحيح',
    attribution: 'رواه مسلم',
    tier: '1',
    version: null,
    highlights: all.get(id) ?? [],
    count: counts.has(id) ? { n: counts.get(id)!.count, evidence: counts.get(id)!.evidence } : null,
  })) as never
  for (const part of PARTS)
    it(`the reading mode, ${part}: every dhikr's line, words, grade, takhrij, count and buttons, letter for letter, in every language`, () => {
      const list = partItems(items, part)
      expect(list.length).toBeGreaterThan(0)
      const bad: string[] = []
      for (const lang of INTERFACE_LANGS as readonly Lang[])
        for (const x of list) {
          const p = { part, items: list, error: false, onRetry: noop, opened: x.id, say: null, notes: null, m2: null, onList: noop, onPart: noop, onHome: noop } as never
          const was = render(lang, h(AdhkarFocus as never, p))
          const now = render(lang, h(FocusInk as never, p))
          expect(was, `${lang} ${x.id}`).toContain(`data-hadith="${x.id}"`)
          expect(now, `${lang} ${x.id}`).toContain(`data-hadith="${x.id}"`)
          const s = TOOLS[lang]
          const f = FOCUS_TEXT[lang]
          const total = x.count?.n
          // one filled button (the council of 24 Dec 2026, item 3): the circle's «٠/٣» stands on it as «٠ من ٣», and the line
          // under it names the button for the counted and the uncounted alike
          const counted = total ? fill(f.ofN, { n: num(0, lang), of: num(total, lang) }) : null
          const under = fill(INK_TEXT[lang].tapDone, { done: s.done })
          const inPlace = new Set([...(total ? [`${num(0, lang)}/${num(total, lang)}`] : []), total ? s.tapEach : f.markHint].map(flat))
          for (const m of missing(was, now)) if (!inPlace.has(wordOf(m))) bad.push(`${lang} ${x.id}: ${m}`)
          for (const t of [s.done, under, ...(counted ? [counted] : [])]) if (!says(now).runs.includes(flat(t))) bad.push(`${lang} ${x.id}: no «${t}»`)
          // what it adds: the page's name, the other lists' names, «المواقف», and the source line the list has
          const own = new Set([s.adhkarTitle, s.cat.morning, s.cat.evening, s.cat.night, MAWAQIF[lang].grid, s.hadithSource, s.done, under, ...(counted ? [counted] : [])].map(flat))
          for (const a of added(was, now)) if (!own.has(a) && !flat(s.hadithNo).split('{n}').every((w) => a.includes(w.trim()))) bad.push(`${lang} ${x.id}: new «${a}»`)
        }
      expect(bad).toEqual([])
    })
  // the council of 24 Dec 2026, second list, item 1: who reads the morning's wording and «رواه مسلم» under it reads, there and
  // then, that the hadith has the evening's. The list's card is one component in both looks
  it('3008’s morning wording says so on the list’s card itself, right under the source, folded or open, and once; no other dhikr has the line', () => {
    const morning = partItems(items, 'morning')
    expect(morning.filter((x) => x.composed).map((x) => x.id)).toEqual(['3008'])
    for (const part of PARTS)
      for (const x of partItems(items, part))
        for (const lang of INTERFACE_LANGS as readonly Lang[]) {
          const line = `<p class="dhikr-composed" data-testid="composed-${x.id}">`
          const own = part === 'morning' && x.id === '3008'
          for (const open of [false, true]) {
            const html = render(lang, h(PartCard as never, { h: x, part, say: null, notes: null, m2: null, open }))
            expect(html.split('dhikr-composed').length - 1, `${lang} ${part} ${x.id} open ${open}`).toBe(own ? 1 : 0)
            if (!own) continue
            // the source's own block, then the line, before the button that opens the hadith
            const src = html.indexOf('<div class="dhikr-src">')
            expect(html.slice(html.indexOf('</div>', src), html.indexOf('</div>', src) + 6 + line.length)).toBe(`</div>${line}`)
            expect(html.indexOf(line)).toBeLessThan(html.indexOf('class="dhikr-more"'))
            expect(flat(says(html).text)).toContain(flat(TOOLS[lang].composedLine))
          }
          // and the reading mode's sheet does not say again what its screen says
          expect(render(lang, h(SheetBody as never, { h: x, part, notes: null, fold: true }))).not.toContain('dhikr-composed')
        }
  })
  // item 2 of that list: forty, for Fajr, was read as the hadith of the forty prayers
  it('a goal is thirty days as it opens, in both looks; the three choices stay, and a goal already kept keeps its own number', () => {
    for (const f of ['web/src/v2/daily/Goals.tsx', 'web/src/v2/polish/goals/use-goals.tsx']) expect(read(f), f).toMatch(/const \[target, setTarget\] = useState\(30\)/)
    expect(read('web/src/v2/daily/Goals.tsx')).toContain('export const TARGETS = [30, 40, 100]')
  })
})

describe('1–2. the tasbih: the screen’s own state, drawn whole', () => {
  // the phrases the screen cuts from its hadiths (data/tasbih-after-prayer.json), as their stand-in texts
  const d = JSON.parse(read('data/tasbih-after-prayer.json')) as { id: string; words: { id: string; phrase: string }[]; steps: { phrase: string; label?: string }[] }
  const parts: Record<string, string[]> = { [d.id]: d.steps.flatMap((x) => [x.phrase, ...(x.label ? [x.label] : [])]) }
  for (const w of d.words) (parts[w.id] ??= []).push(w.phrase)
  const texts = Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, { id, title: null, text: p.join(' … '), grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null, highlights: [], count: null }]))
  const words = tasbihWords(texts)
  const steps = tasbihSteps(texts)
  const say = (k: string) => ({ text: `say ${k}`, lang: 'en' })
  const v = (o: object, lang: Lang, more: object = {}) => {
    const st = { ...TASBIH_DEFAULTS, total: 243, ...o }
    return { st, texts, error: false, retry: noop, words, steps, ...countView(st as never, words, steps), say: null, sayOf: (k: string) => (lang === 'ar' ? null : say(k)), currentKey: null, flash: 0, glow: 0, tap: noop, change: noop, reset: noop, pickWord: noop, setLimit: noop, toggleAfter: noop, onPageTap: noop, focus: false, setFocus: noop, root: { current: null }, chips: { current: null }, focusOpen: { current: null }, ...more } as never
  }
  it('counting: the words, the count and its limit, the choices, «بعد الصلاة» with its steps, the total, the vibration and the hadith, in every language', () => {
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const s = TOOLS[lang]
      const P = TASBIH_PREMIUM_TEXT[lang]
      const html = render(lang, h(TasbihDrawn as never, { v: v({ n: 12 }, lang) }))
      const { text, names } = says(html)
      const all = `${text} \u0001 ${names.join(' \u0001 ')}`
      const want = [s.tasbihTitle, ...words, s.customDhikr, num(12, lang), fill(s.ofN, { n: num(33, lang) }), fill(s.countAria, { n: num(12, lang), of: num(33, lang) }), s.tapHint, num(33, lang), num(100, lang), s.limitNone, s.reset, s.afterPrayer, P.start, P.focus, P.limit, s.wordsGroup, s.autoNext, s.todayTotal, fill(s.tasbihUnit, { n: num(243, lang) }), s.vibrate, s.hadithSource, 'صحيح', 'رواه مسلم', ...steps.map((x) => x.label ?? x.words), ...(lang === 'ar' ? [] : ['say tasbih:w0', 'say tasbih:s3'])]
      for (const w of want) expect(all, `${lang}: ${w}`).toContain(flat(String(w)))
      // the 33 dots, the twelve counted gold, one halo; the number shown is the one the state holds and no other is added
      expect(html.match(/class="sb-dot[ "]/g)).toHaveLength(33)
      expect(html.match(/class="sb-dot is-on/g)).toHaveLength(12)
      expect(html.match(/class="sb-halo"/g)).toHaveLength(1)
    }
  })
  it('«بعد الصلاة» running: its steps over the words, the first done and its count kept, the second counted; no chips then', () => {
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const html = render(lang, h(TasbihDrawn as never, { v: v({ after: true, step: 1, n: 21 }, lang) }))
      expect(html.match(/class="sb-step is-(done|cur|next)"/g)?.map((x) => /is-(\w+)/.exec(x)![1])).toEqual(['done', 'cur', 'next', 'next'])
      expect(html).toContain('aria-current="step"')
      expect(html).not.toContain('data-testid="tasbih-chip"')
      expect(says(html).text).toContain(flat(TOOLS[lang].autoNext))
      expect(says(html).text).toContain(flat(num(21, lang)))
    }
  })
  it('not come yet, or not to be had: the page’s own words for each, and the way to ask again', () => {
    expect(says(render('ar', h(TasbihDrawn as never, { v: v({}, 'ar', { texts: null }) }))).text).toContain(TOOLS.ar.loading)
    const html = render('ar', h(TasbihDrawn as never, { v: v({}, 'ar', { texts: null, error: true }) }))
    expect(says(html).text).toContain(TOOLS.ar.failed)
    expect(says(html).text).toContain(TOOLS.ar.retry)
  })
  it('the count stays the screen’s own: this drawing keeps none, reads none and writes none', () => {
    const src = read('web/src/theme/tasbih/TasbihInk.tsx').replace(/\/\/[^\n]*/g, '')
    expect(src).not.toMatch(/deviceStorage|localStorage|tasbihTap|useState/)
  })
})

describe('1–2. nothing missing, nothing new: the calendar', () => {
  // the 13th of December 2026 is 4 Rajab 1448: a month with the white days, a Friday past and a Monday to come; and 1 Ramadan's
  // month, with its days owed, the Eid's «لا يُصام» after it
  const at = (iso: string, more: object = {}) => {
    const today = noon(new Date(iso))
    const month = monthAround(today, 0)!
    return { month, fasts: new Map(month.map((d) => [d.date.getTime(), fastDayLocal(d.date, 0)])), offset: 0, today, selected: today, select: noop, step: noop, device: { day: true, many: true }, openAdjust: noop, openWhy: noop, openOccasions: noop, sheets: null, ...more } as never
  }
  for (const [name, iso] of [['Rajab', '2026-12-13T13:05:00+03:00'], ['Ramadan', '2027-02-20T13:05:00+03:00'], ['Shawwal', '2027-03-12T13:05:00+03:00']] as const)
    it(`${name}: every day with its two numbers and its name for a reader, the marks, the key, the tiles, today, tomorrow and «القادم», in every language`, () => {
      const bad: string[] = []
      for (const lang of INTERFACE_LANGS as readonly Lang[]) {
        root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
        const v = at(iso)
        const was = render(lang, h(CalendarPremium as never, { v }))
        const now = render(lang, h(CalendarInk as never, null, h(CalendarPremium as never, { v })))
        expect(says(was).runs.length).toBeGreaterThan(80)
        // (no day fasted yet: «هذا الشهر: ٠» is not said in «حبر», the second list, item 11; the test after these)
        const none = flat(MY_CALENDAR_TEXT[lang].monthCount.replace('{n}', num(0, lang)))
        for (const m of missing(was, now)) if (wordOf(m) !== none) bad.push(`${lang}: ${m}`)
        for (const a of added(was, now)) bad.push(`${lang}: new «${a}»`)
        // the marks, day by day, and the same day pressed and current
        const days = (html: string, c: string) => [...html.matchAll(new RegExp(`<button type="button" class="${c}-day([^"]*)"([^>]*)>`, 'g'))].map((m) => [/data-h="(\d+)"/.exec(m[2])![1], /data-fast="(\w+)"/.exec(m[2])?.[1] ?? '', /aria-label="([^"]*)"/.exec(m[2])![1], /aria-pressed="(\w+)"/.exec(m[2])![1], m[2].includes('aria-current="date"'), m[1].includes('is-white')])
        expect(days(now, 'cl'), lang).toEqual(days(was, 'cp'))
      }
      expect(bad).toEqual([])
    })
  // the council of 24 Dec 2026, second list, item 11: a zero alone beside a word was read as a stray dot
  it('the days fasted this month: their number where there is one, and no line for none', () => {
    const v = at('2026-12-13T13:05:00+03:00') as unknown as { month: { date: Date }[] }
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const line = (n: number) => flat(MY_CALENDAR_TEXT[lang].monthCount.replace('{n}', num(n, lang)))
      const said = () => /data-testid="cp-fasted-count">([^<]*)</.exec(render(lang, h(CalendarInk as never, null, h(CalendarPremium as never, { v }))))?.[1]
      expect(said(), lang).toBeUndefined()
      localStorage.setItem(MY_FASTS_KEY, JSON.stringify({ fasted: v.month.slice(2, 5).map((d) => dayKey(ymdOfDate(d.date))), made: [], owed: 0 }))
      expect(flat(decode(said() ?? '')), lang).toBe(line(3))
      localStorage.removeItem(MY_FASTS_KEY)
    }
  })
  // item 17: under «٨» a hollow circle read as «٨٥», a dot as a zero
  it('a day’s fasting in three shapes that are no digit, the key’s the very same: a gold star, a dash, a cross; no circle, no dot', () => {
    const css = rules(read('web/src/theme/calendar/calendar-ink.css'))
    const of = (sel: string) => Object.fromEntries(css.filter((r) => r.sel.split(', ').includes(sel)).flatMap((r) => r.decl))
    const star = of('.cl-mk.is-rec')
    expect([star.width, star.height, star.background]).toEqual(['6px', '6px', 'var(--gold)'])
    expect(star['clip-path'].match(/%\s[\d.]+%/g)).toHaveLength(16)
    const dash = of('.cl-mk.is-one')
    expect([dash.width, dash.height]).toEqual(['8px', '1.6px'])
    const bars = [of('.cl-mk.is-not::before'), of('.cl-mk.is-not::after')]
    expect(bars.map((b) => b.transform)).toEqual(['rotate(45deg)', 'rotate(-45deg)'])
    for (const s of ['.cl-mk', '.cl-mk.is-rec', '.cl-mk.is-one', '.cl-mk.is-not', '.cl .cl-lead .dt-cal-dot', '.cl .cl-lead .dt-cal-mark.is-not', '.cl .cl-lead .dt-cal-mark.is-single']) expect(of(s)['border-radius'] ?? '0', s).not.toBe('50%')
    // the key names the three by the same shapes its days have
    const html = render('ar', h(CalendarInk as never, null, h(CalendarPremium as never, { v: at('2027-02-20T13:05:00+03:00') })))
    const key = /<div class="cl-key">([\s\S]*?)<\/div>/.exec(html)![1]
    expect([...key.matchAll(/<i class="cl-mk is-(\w+)" aria-hidden="true"><\/i>([^<]+)/g)].map((m) => m[1])).toEqual(['rec', 'not', 'one'])
  })
  it('a phone with no Umm al-Qura calendar: the page says so, in the screen’s own words', () => {
    for (const lang of ['ar', 'en', 'ur'] as const) expect(says(render(lang, h(CalendarInk as never))).text).toContain(flat(TODAY[lang].noUmmAlQura))
  })
})

describe('1–2. nothing missing, nothing new: the library', () => {
  const suras = [
    { n: 1, name: 'الفاتحة', ayat: 7 },
    { n: 2, name: 'البقرة', ayat: 286 },
    { n: 114, name: 'الناس', ayat: 6 },
  ]
  const view = (o: object = {}) => ({ suras, failed: false, shown: suras, jump: null, q: '', setQ: noop, submit: noop, by: 'suras', setBy: noop, last: null, lastSura: null, badLink: false, ...o })
  it('the index as it opens, in every language: its four, the lessons, the search, the two orders, the note', () => {
    vi.stubGlobal('location', { pathname: '/quran', href: 'http://localhost/quran' })
    vi.stubGlobal('sessionStorage', new MemStorage())
    const bad: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const was = render(lang, h(QuranIndex as never))
      const now = render(lang, h(InkDraw.Provider, { value: { suras: IndexInk } } as never, h(QuranIndex as never)))
      expect(now, `${lang}: «حبر»'s drawing`).toContain('class="lbi-index"')
      // (the page's switch of the two tabs, over the index in both looks, is the page's: LibraryInk.tsx)
      const own = new Set([STRINGS[lang].tabQuran, STRINGS[lang].navLibrary, LIB[lang].tab].map(flat))
      for (const m of missing(was, now)) if (![...own].some((x) => m.startsWith(`«${x}»`))) bad.push(`${lang}: ${m}`)
      for (const a of added(was, now)) bad.push(`${lang}: new «${a}»`)
    }
    expect(bad).toEqual([])
  })
  it('the suras, where to go on from, a reference found, nothing found, not to be had, still coming', () => {
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const t = STRINGS[lang]
      const say = (o?: object) => says(render(lang, h(IndexInk as never, view(o)))).text
      const all = say()
      for (const s of suras) for (const w of [s.name, num(s.n, lang)]) expect(all, `${lang} ${s.n}`).toContain(flat(w))
      const last = say({ last: { sura: 2, aya: 255 }, lastSura: suras[1] })
      expect(last.indexOf('البقرة'), `${lang}: first on the page`).toBeLessThan(last.indexOf('الفاتحة'))
      expect(say({ jump: { sura: suras[1], aya: 255 }, shown: [suras[1]] })).toContain('البقرة')
      expect(say({ q: 'x', shown: [] })).toContain(flat(t.suraNoResults))
      expect(say({ suras: null, shown: [], failed: true })).toContain(flat(t.errConnection))
      expect(say({ suras: null, shown: [] })).toContain(flat(t.readerLoading))
      expect(say({ badLink: true })).toContain(flat(t.readerNotFound))
    }
  })
  it('the shelves: the same component and so the same words; the cloth’s spines the same books, titles, colours, ribbons and order, none cut and none out of the row', () => {
    const books = (JSON.parse(read('data/library.json')) as { books: { id: string; group: string; title: string }[]; groups: string[] })
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const was = shelfModel(books.books as never, books.groups as never, lang)
      const now = clothShelves(books.books as never, books.groups as never, lang)
      const flatten = (x: typeof was) => x.map((shelf) => shelf.map((g) => [g.group, g.books.map((b) => [b.book.id, b.spine.leather, b.spine.ribbon, b.spine.text, b.spine.textLang])]))
      expect(flatten(now as never), lang).toEqual(flatten(was))
      for (const b of now.flat().flatMap((g) => g.books)) {
        const { text } = spineTitle(b.book as never, lang)
        expect(b.spine.text).toBe(text)
        expect(linesIn(text, b.spine.size, clothRoom(b.spine.h), textLength), `${lang}: ${text}`).toBeLessThanOrEqual(b.spine.lines)
        expect(b.spine.w).toBeGreaterThanOrEqual(44)
        expect(b.spine.h, `${lang}: ${text}`).toBeLessThanOrEqual(230)
      }
      const [a, c] = [render(lang, h(Shelves as never)), render(lang, h(InkDraw.Provider, { value: { shelves: clothShelves } } as never, h(Shelves as never)))]
      expect(missing(a, c), lang).toEqual([])
      expect(added(a, c), lang).toEqual([])
    }
  })
})

describe('1–2. nothing missing, nothing new: the mosques', () => {
  const near = (id: string, name: string | null, dLat: number, street: string | null = null) => ({ id, name, street, lat: RIYADH.lat + dLat, lng: RIYADH.lng })
  const leave = { on: true, min: 10, prayers: ['fajr', 'asr'] }
  const SAVED: Record<string, unknown> = {
    'no place yet': null,
    'nothing kept': {},
    '«مسجدي» and «جامع الجمعة»': { mine: near('a', 'مسجد الرحمة', 0.003), jumua: near('b', null, 0.006, 'شارع الأمير'), leave },
    'the kept one far from here': { mine: near('a', 'جامع بعيد', 0.09), jumua: null, leave },
  }
  for (const [name, kept] of Object.entries(SAVED))
    it(`${name}: every text and name of the ornate page, in every language`, () => {
      vi.useFakeTimers({ now: new Date('2026-12-15T12:31:00+03:00') })
      const bad: string[] = []
      for (const lang of INTERFACE_LANGS as readonly Lang[]) {
        root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
        localStorage.clear()
        if (kept) localStorage.setItem('muslim.place.v1', JSON.stringify(RIYADH))
        if (kept && 'mine' in (kept as object)) localStorage.setItem('muslim.mosques.v1', JSON.stringify(kept))
        const was = render(lang, h(MosquesPremium as never))
        const now = render(lang, h(MosquesInk as never, null, h(MosquesPremium as never)))
        expect(says(was).runs.length, lang).toBeGreaterThan(kept ? 6 : 4)
        // the way to the prayer has its name for a reader, as its board shows no title over it
        for (const m of missing(was, now)) bad.push(`${lang}: ${m}`)
        // what it adds: «غيّر المكان», written where the ornate page only names it
        for (const a of added(was, now)) if (a !== flat(QIBLA_PREMIUM_TEXT[lang].changePlace)) bad.push(`${lang}: new «${a}»`)
      }
      vi.useRealTimers()
      localStorage.clear()
      expect(bad).toEqual([])
    })
})

describe('1–2. nothing missing, nothing new: the qibla', () => {
  // the qibla of Riyadh is 244° from north
  const STATES: Record<string, Partial<typeof phone> & { place?: null; app?: boolean }> = {
    'no place yet': { place: null },
    'the compass not started, in the app': { app: true },
    'far to the right': { sensor: 'on', heading: 200, accuracy: 5 },
    'a little to the left': { sensor: 'on', heading: 254, accuracy: 5 },
    'facing it, its compass weak': { sensor: 'on', heading: 244, accuracy: 60 },
    'the compass refused': { sensor: 'denied' },
    'no compass in this phone': { sensor: 'none' },
  }
  for (const [name, o] of Object.entries(STATES))
    it(`${name}: every text and name of the ornate page, in every language, but the numbers round its dial; and the same state on the dial of «حبر»`, () => {
      vi.useFakeTimers({ now: new Date('2026-12-15T12:31:00+03:00') })
      Object.assign(phone, { heading: null, accuracy: null, sensor: 'idle' }, o)
      Object.assign(globalThis, { __qiblaRemindersHere: !!o.app })
      const bad: string[] = []
      for (const lang of INTERFACE_LANGS as readonly Lang[]) {
        root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
        localStorage.clear()
        if (o.place !== null) localStorage.setItem('muslim.place.v1', JSON.stringify(RIYADH))
        const was = render(lang, h(QiblaPremium as never))
        // (the board's dial has no number round it, only the ticks: the council's third round, 11)
        const bare = was.replace(/<text [^>]*font-size="11"[^>]*>[^<]*<\/text>/g, '')
        const now = render(lang, h(QiblaInk as never, null, h(QiblaPremium as never)))
        expect(says(bare).runs.length, lang).toBeGreaterThan(6)
        for (const m of missing(bare, now)) bad.push(`${lang}: ${m}`)
        // what it adds: the reminder's own words, which the ornate page gives a reader alone
        const own = [QIBLA_PREMIUM_TEXT[lang].remind, QIBLA_PREMIUM_TEXT[lang].remindSub].map(flat)
        for (const a of added(was, now)) if (!own.includes(a)) bad.push(`${lang}: new «${a}»`)
        // its name for a reader, the turn it shows, and what it draws of it: the Kaaba, the arc, the degrees or ✓
        const dial = (html: string) => {
          const svg = /<svg class="dt-compass[\s\S]*?<\/svg>/.exec(html)![0]
          return { name: /aria-label="([^"]*)"/.exec(svg)![1], turn: /data-turn="([^"]*)"/.exec(svg)?.[1], has: ['qd-kaaba', 'qd-arc', 'qd-centre', 'qd-ok'].filter((x) => svg.includes(`data-testid="${x}"`)), is: /class="([^"]*)"/.exec(svg)![1].includes('is-ok') }
        }
        expect(now, lang).toContain('class="dt-compass qd qdi')
        expect(dial(now), lang).toEqual(dial(was))
      }
      vi.useRealTimers()
      localStorage.clear()
      delete (globalThis as { __qiblaRemindersHere?: boolean }).__qiblaRemindersHere
      expect(bad).toEqual([])
    })
})

describe('1–2. nothing missing, nothing new: «اسأل»', () => {
  const kept = JSON.stringify({ type: 'answer' })
  const RECENT = [
    { id: 'a', q: 'لماذا يعبد المسلمون الكعبة؟', at: Date.parse('2026-12-15T10:00:00+03:00'), lang: 'ar', raw: kept },
    { id: 'b', q: 'ما هي أركان الإسلام؟', at: Date.parse('2026-12-14T10:00:00+03:00'), lang: 'ar' },
    { id: 'c', q: 'What is Islam?', at: Date.parse('2026-12-02T10:00:00+03:00'), lang: 'en' },
  ]
  const props = (lang: Lang, o: object = {}) => {
    const box = h('div', { className: 'composer' }, h('textarea', { 'aria-label': STRINGS[lang].inputLabel }))
    return { turns: [], online: true, busy: false, onAsk: noop, onOpen: noop, onRetry: noop, onNewChat: noop, onSettings: noop, onLang: noop, langLabel: 'العربية', langAria: 'اللغة: العربية', composer: box, renderRes: () => h('p', { className: 'card' }, 'x'), ...o }
  }
  const page = (lang: Lang, o: object = {}) => {
    const { onOpen, onNewChat, ...p } = props(lang, o)
    return { ...p, open: onOpen, newChat: onNewChat, reply: (x: { status: string; stage?: 'search' | 'review' }) => (x.status === 'loading' ? h(AskLoading, { stage: x.stage ?? 'search' }) : p.renderRes()) }
  }
  const STARTS: Record<string, { store?: Record<string, unknown>; props?: object }> = {
    'as it first opens': {},
    'with what was asked before: today, yesterday and a date': { store: { 'muslim.ask.recent.v1': RECENT } },
    'not keeping what is asked': { store: { 'muslim.ask.recent.v1': RECENT, 'muslim.ask.prefs.v1': { keepRecent: false, autoRetry: true } } },
    'with no connection': { props: { online: false } },
  }
  for (const [name, o] of Object.entries(STARTS))
    it(`the start, ${name}: every text and name of the ornate page, in every language`, () => {
      vi.useFakeTimers({ now: new Date('2026-12-15T12:31:00+03:00') })
      const bad: string[] = []
      for (const lang of INTERFACE_LANGS as readonly Lang[]) {
        root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
        localStorage.clear()
        for (const [k, v] of Object.entries(o.store ?? {})) localStorage.setItem(k, JSON.stringify(v))
        const was = render(lang, h(AskPremium as never, props(lang, o.props) as never))
        const now = render(lang, h(AskInk as never, { p: page(lang, o.props) } as never))
        expect(says(was).runs.length, lang).toBeGreaterThan(8)
        expect(was.includes(ASK_PREMIUM_TEXT[lang].recentTitle), `${lang}: the recent list`).toBe(name.startsWith('with what'))
        for (const m of missing(was, now)) bad.push(`${lang}: ${m}`)
        for (const a of added(was, now)) bad.push(`${lang}: new «${a}»`)
      }
      vi.useRealTimers()
      localStorage.clear()
      expect(bad).toEqual([])
    })
  it('a conversation: the question under «سؤالك», its two honest steps while it waits, the ways out; but the app’s name before each reply, which its board has not', () => {
    const bad: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[])
      for (const [status, stage] of [['loading', 'search'], ['loading', 'review'], ['done']] as const) {
        root.dir = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr'
        const turns = [{ id: 1, q: 'ما القبلة؟', status: 'done' }, { id: 2, q: 'لماذا يعبد المسلمون الكعبة؟', status, stage }]
        const was = render(lang, h(AskPremium as never, props(lang, { turns, busy: status === 'loading' }) as never)).replace(/<p class="ak-who"[\s\S]*?<\/p>/g, '')
        const now = render(lang, h(AskInk as never, { p: page(lang, { turns, busy: status === 'loading' }) } as never))
        expect(says(was).runs.length, lang).toBeGreaterThan(5)
        for (const m of missing(was, now)) bad.push(`${lang} ${status}: ${m}`)
        for (const a of added(was, now)) bad.push(`${lang} ${status}: new «${a}»`)
      }
    expect(bad).toEqual([])
  })
})

describe('3. «قوس اليوم»', () => {
  const opts = prayerOptions(resolvePrayer(CHOICES as never, RIYADH as never))
  const day = (d: number) => dayTimes(RIYADH, { y: 2026, m: 12, d }, opts)
  const [y, t, m] = [day(14), day(15), day(16)]
  const at = (iso: string) => dayArc(new Date(iso), t, y, m)!
  const f = (x: Date, a: Date, b: Date) => (x.getTime() - a.getTime()) / (b.getTime() - a.getTime())
  it('by day from Fajr to Maghrib: sunrise, Dhuhr and Asr where their times put them, past and to come', () => {
    const a = at('2026-12-15T13:05:00+03:00')
    expect(a).toMatchObject({ night: false, from: 'fajr', to: 'maghrib' })
    expect(a.marks.map((x) => [x.key, x.past])).toEqual([['sunrise', true], ['dhuhr', true], ['asr', false]])
    expect(a.now).toBeCloseTo(f(new Date('2026-12-15T13:05:00+03:00'), t.fajr, t.maghrib), 9)
    for (const x of a.marks) expect(x.f).toBeCloseTo(f(t[x.key], t.fajr, t.maghrib), 9)
  })
  it('by night from Maghrib to Fajr: this evening’s to tomorrow’s Fajr, and past midnight yesterday’s to today’s', () => {
    const a = at('2026-12-15T21:38:00+03:00')
    expect(a).toMatchObject({ night: true, from: 'maghrib', to: 'fajr' })
    expect(a.marks.map((x) => x.key)).toEqual(['isha', 'midnight', 'lastThird'])
    expect(a.marks[1].f).toBeCloseTo(0.5, 2)
    expect(a.marks[2].f).toBeCloseTo(2 / 3, 2)
    expect(a.now).toBeCloseTo(f(new Date('2026-12-15T21:38:00+03:00'), t.maghrib, m.fajr), 9)
    const b = at('2026-12-15T02:30:00+03:00')
    expect(b.now).toBeCloseTo(f(new Date('2026-12-15T02:30:00+03:00'), y.maghrib, t.fajr), 9)
    expect(b.marks.every((x) => x.past)).toBe(true)
  })
  it('the two sides of Fajr and of Maghrib; none where the day has no such bounds', () => {
    const one = 60_000
    expect(dayArc(new Date(t.fajr.getTime() - one), t, y, m)!.night).toBe(true)
    expect(dayArc(new Date(t.fajr.getTime() + one), t, y, m)!.night).toBe(false)
    expect(dayArc(new Date(t.maghrib.getTime() - one), t, y, m)!.night).toBe(false)
    expect(dayArc(new Date(t.maghrib.getTime() + one), t, y, m)!.night).toBe(true)
    const none = { ...t, fajr: new Date(NaN), maghrib: new Date(NaN) }
    expect(dayArc(new Date('2026-12-15T13:05:00+03:00'), none, y, m)).toBeNull()
    expect(dayArc(new Date('2026-12-15T21:38:00+03:00'), t, y, null)).toBeNull()
  })
  it('begins where the reading begins: the right in a right-to-left page, mirrored in the other', () => {
    expect(arcPoint(0, true).x).toBeGreaterThan(arcPoint(1, true).x)
    for (let k = 0; k <= 10; k++) {
      const [a, b] = [arcPoint(k / 10, true), arcPoint(k / 10, false)]
      expect(a.x + b.x).toBeCloseTo(342, 6)
      expect(a.y).toBeCloseTo(b.y, 9)
    }
  })
  // the council of 24 Dec 2026, item 5: the line ran through the open side of the crescent
  it('by night the line ends 17 from the crescent’s middle, on both sides of it, wherever it stands', () => {
    expect(MOON_GAP).toBe(17)
    for (const rtl of [true, false])
      for (let k = 0; k <= 100; k++) {
        const now = k / 100
        const c = arcPoint(now, rtl)
        const off = (f: number) => Math.hypot(arcPoint(f, rtl).x - c.x, arcPoint(f, rtl).y - c.y)
        const { gone, rest } = arcRound(now, MOON_GAP, rtl)
        // a piece is left out only where the arc's own end is nearer than that
        expect(gone === null, `${k} gone`).toBe(off(0) < MOON_GAP - 0.01)
        expect(rest === null, `${k} rest`).toBe(off(1) < MOON_GAP - 0.01)
        for (const p of [gone, rest]) {
          if (!p) continue
          expect(Math.min(off(p[0]), off(p[1])), `${k}`).toBeGreaterThanOrEqual(MOON_GAP - 0.01)
          expect(Math.min(off(p[0]), off(p[1])), `${k}`).toBeLessThan(MOON_GAP + 0.6)
        }
      }
    // by day the Sun covers its own line
    expect(arcRound(0.4, 0, true)).toEqual({ gone: [0, 0.4], rest: [0.4, 1] })
  })
  it('the next prayer’s name: over its mark, under it only where the mark is high, never on the Sun', () => {
    expect(labelAt(0.8, 0.66, true).under).toBe(false)
    expect(labelAt(0.55, 0.2, true).under).toBe(true)
    expect(labelAt(0.8, 0.79, true).y).toBeLessThan(labelAt(0.8, 0.5, true).y)
  })
})

describe('4. a time with its day period small beside it keeps every character', () => {
  it('in every language, at every hour', () => {
    const bad: string[] = []
    for (const lang of INTERFACE_LANGS as readonly Lang[])
      for (let k = 0; k < 24; k++) {
        const d = new Date(Date.UTC(2026, 11, 15, k, 7))
        const full = timeOf(d, lang, 'Asia/Riyadh')
        const html = render(lang, h(InkTime as never, { full, bare: bareTime(d, lang, 'Asia/Riyadh') } as never))
        if (decode(html.replace(/<[^>]+>/g, '')) !== full) bad.push(`${lang} ${k}: ${html} / ${full}`)
      }
    expect(bad).toEqual([])
  })
})

const SHEETS = ['kit/kit.css', 'times/times-ink.css', 'adhkar/adhkar-ink.css', 'tasbih/tasbih-ink.css', 'calendar/calendar-ink.css', 'library/library-ink.css', 'mosques/mosques-ink.css', 'qibla/qibla-ink.css', 'ask/ask-ink.css'].map((f) => `web/src/theme/${f}`)
/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g, '').replace(/@(media|supports)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}

describe('5. the style sheets', () => {
  it('every rule names a class of the kit or of its screen, or stands under the root’s data-style="ink"', () => {
    const own = /(^|[\s>+~(])(\.(ik|ti|mi|ai|al|as|af|sb|cl|lbi|mo|qb|aq)(-[a-z-]+)?)(?![\w-])/
    for (const f of SHEETS)
      for (const { sel } of rules(read(f)))
        for (const one of sel.split(/,(?![^(]*\))/).map((x) => x.trim())) expect(own.test(one) || one.startsWith(":root[data-style='ink']"), `${f}: ${one}`).toBe(true)
  })
  it('no shadow but a hairline drawn inside, no gradient but the scroll’s mask, no motion but a dhikr’s entrance and the tasbih’s two, no letter-spacing, nothing under 13 px but the drawn «✦»', () => {
    for (const f of SHEETS)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const at = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, at).toMatch(/^(none|inset 0 (0 0 )?[\d.]+(px)? ?(0 )?|inset 2px 0 0 rgba)/)
          if (/gradient/.test(v)) expect(/mask/.test(k) || /var\(--surface\), var\(--surface\)/.test(v), at).toBe(true)
          // what moves: the next dhikr coming in where the engine has no view transition (AdhkarFocus `enter`); and in the
          // tasbih the dot just counted and a round's end, 200 ms at most (CLAUDE.md §11); none of them with less motion
          if (k === 'animation' && /^\.sb-/.test(sel)) expect(v === 'none' || Number(/ (\d+)ms /.exec(v)?.[1]) <= 200, at).toBe(true)
          else if (/^animation/.test(k)) expect(sel, at).toMatch(/^(\.af \[data-enter='(left|right|fade)'\](, )?)+$/)
          // (`transition: none` takes one away that the ornate sheet gave the same element)
          else if (!(k === 'transition' && v === 'none')) expect(k, at).not.toMatch(/^(transition|letter-spacing)/)
          // (the number in the tasbih's dial is a part of the dial's width)
          if (k === 'font-size' && !/dt-sunan-sep/.test(sel) && !/^(\[dir='rtl'\] )?\.sb \.sb-n|^\.sb-of$/.test(sel)) {
            // (`min(…rem, …vw)`: a display word that stops growing where it would no longer keep whole; `min(…rem, …px)`: a
            // number in its star)
            const n = /^(?:min\()?([\d.]+)rem(?:$|, [\d.]+(?:vw|px)\)$)/.exec(v)
            expect(n, at).not.toBeNull()
            expect(Number(n![1]) * 16, at).toBeGreaterThanOrEqual(13)
          }
        }
  })
  // the council of 24 Dec 2026, item 7: a control's edge was 1.3 to 1 (WCAG 1.4.11 asks 3)
  it('the eight-pointed star is two squares, one turned on the other: every point a right angle, large, filled and small, and no hole in it', () => {
    // (the council of 24 Dec 2026, second list, item 4: sharp-pointed and pierced, the small one was read as the settings' cog)
    for (const p of [{ size: 52 }, { size: 52, now: true }, {}]) {
      const html = renderToStaticMarkup(h(OrnamentStar as never, p as never))
      expect(html).not.toContain('<circle')
      const at = /<path d="M([^"]+)Z"/.exec(html)![1].split('L').map((x) => x.split(' ').map(Number))
      expect(at).toHaveLength(16)
      for (let i = 0; i < 16; i += 2) {
        const [a, b, c] = [at[(i + 15) % 16], at[i], at[(i + 1) % 16]]
        const [u, v] = [Math.atan2(a[1] - b[1], a[0] - b[0]), Math.atan2(c[1] - b[1], c[0] - b[0])]
        const turn = Math.abs(((((u - v) * 180) / Math.PI + 540) % 360) - 180)
        expect(turn, `point ${i / 2}`).toBeGreaterThan(89.7)
        expect(turn, `point ${i / 2}`).toBeLessThan(90.3)
      }
    }
  })
  it('every ring round a control is drawn in --edge; the hairline rings that stay are round what is not pressed', () => {
    // (the chosen part of a split switch has no ring of its own inside its field's edge: the second list, item 7; the days still to
    // come in «المسلم الجديد» are in --edge too, its item 9)
    const still = ['.mo-say-ic', '.v2-tip', '.cl-white-key', '.cl .cp-medal-sheet', '.cl .cp-moon circle', '.lbp-sp', '.pill', '.ik-arc-line', '.sb-line', '.lsn']
    const all = [...new Set([...SHEETS, 'web/src/theme/ink-components.css', ...['ward/ward', 'goals/goals', 'newmuslim/newmuslim', 'tasbih/tasbih', 'calendar/calendar', 'library/library', 'lessons/lessons'].map((x) => `web/src/theme/${x}-ink.css`)])]
    const bad: string[] = []
    for (const f of all)
      for (const { sel, decl } of rules(read(f)))
        for (const [, v] of decl) if (/inset 0 0 0 1px var\(--hair\)|^1px solid var\(--hair\)$/.test(v) && !decl.some(([k]) => /^border-(top|bottom|block|inline)/.test(k)) && !still.some((x) => sel.includes(x))) bad.push(`${f} ${sel}`)
    expect(bad).toEqual([])
  })
  it('what is off is in the quiet grey alone: the switches, the bell and the beads still to come; what is on, and every other edge, is not (the second list, item 6; the council’s third round, 10)', () => {
    const off = [...SHEETS, 'web/src/theme/ink-components.css', ...['goals/goals', 'ward/ward', 'newmuslim/newmuslim', 'tasbih/tasbih', 'calendar/calendar', 'library/library', 'lessons/lessons'].map((x) => `web/src/theme/${x}-ink.css`)]
    const uses = [...new Set(off)].flatMap((f) => rules(read(f)).filter(({ decl }) => decl.some(([, v]) => v.includes('var(--off)'))).map(({ sel }) => sel.replace(":root[data-style='ink']:not([data-ink-home]) ", '')))
    expect([...new Set(uses)].sort()).toEqual(['.gi .wd-switch::before', '.ik-page.aq .aq-reply .ak-sw::before', '.sb-dots .sb-dot', '.switch::before', '.ti-bell'])
  })
  // item 11: one time stood four times on the times' screen; the last line keeps its first words, a sentence in every language
  it('«وقت الظهر قائم» is what stands before the dash, in every language, with the prayer and no time', () => {
    for (const lang of INTERFACE_LANGS as readonly Lang[]) {
      const parts = PRAYER_NOW[lang].currentLine.split(' — ')
      expect(parts.length, lang).toBe(2)
      expect(parts[0], lang).toContain('{p}')
      expect(parts[0], lang).not.toMatch(/\{[tr]\}/)
      expect(parts[1], lang).toContain('{t}')
    }
  })
  it('no colour but the root’s names, the white of the filled star, the star’s own gold, the breath of gold under the words to say, and the books’ cloth', () => {
    const found = new Set<string>()
    for (const f of SHEETS)
      for (const { decl } of rules(read(f)))
        for (const [k, v] of decl) if (!/mask/.test(k)) for (const c of v.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? []) found.add(c)
    // library/ink/addendum.md 1, 4: the five cloths, their gold, the title's, the ribbon, and the light at the hinge
    const cloth = ['#24365a', '#5e2629', '#2c4537', '#6e4527', '#202429', '#c9a86a', '#e2c68b', '#9e3a30', 'rgba(255, 255, 255, 0.06)']
    expect([...found].sort()).toEqual(['#fff', '#b8913f', 'rgba(163, 130, 75, 0.14)', 'rgba(205, 174, 114, 0.16)', ...cloth].sort())
    // the star before a part of an answer (theme/ask) is the one before the page's own sections
    expect(read('web/src/v2/ornament/ornament.css')).toMatch(/\.ilm-star-mini path \{\s*fill: #b8913f;/)
  })
  it('Markazi’s faces hold no Latin letter: the Arabic files’ «A» is never drawn', () => {
    const css = read('web/src/theme/fonts/markazi.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1])
    // the three of the letters, then its digits alone, each as wide as its ink (markazi-digits-1225.test.ts)
    expect(faces.map((f) => /font-weight: (\d+)/.exec(f)![1])).toEqual(['400', '500', '600', '400', '500', '600'])
    for (const f of faces.slice(3)) expect(f).toContain('unicode-range: U+0660-0669, U+06F0-06F9;')
    for (const f of faces.slice(0, 3)) {
      const ranges = /unicode-range: ([^;]+);/.exec(f)![1].split(',').map((r) => r.trim().replace('U+', '').split('-').map((x) => parseInt(x, 16)))
      const covers = (c: number) => ranges.some(([a, b = a]) => c >= a && c <= b)
      for (const ch of 'AZazÁĂ0-') expect(covers(ch.codePointAt(0)!), ch).toBe(false)
      for (const ch of 'العصر٢٠٢٦۲۰ٹڈےگ ') expect(covers(ch.codePointAt(0)!), ch).toBe(true)
    }
  })
})

describe('the screens’ effects', () => {
  it('none hands React what a scroll answers: in newer engines it is a promise, and the page falls when the effect is cleaned', () => {
    const walk = (d: string): string[] => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : []))
    const files = walk('web/src')
    expect(files.length).toBeGreaterThan(300)
    for (const f of files) expect(read(f), f).not.toMatch(/use(?:Layout)?Effect\(\(\) => [^{(\n]*\bscroll(?:To|By|IntoView)?\(/)
  })
})

// the council of 24 Dec 2026, its second list's last part: Arabic alone, in both looks
describe('the council’s words', () => {
  it('as it wrote them; and the two names it kept', async () => {
    const { READING } = await import('../../web/src/v2/reading/strings')
    const { NO_ARABIC_VOICE } = await import('../../web/src/listen/strings')
    const { CARDS } = await import('../../web/src/v2/cards/strings')
    const { NM } = await import('../../web/src/starter/new-muslim/strings')
    const { MQ_PREMIUM_TEXT } = await import('../../web/src/v2/polish/mawaqif/strings-mawaqif-premium')
    const { pagesPerPrayer } = await import('../../web/src/v2/wird/per-prayer')
    const { sunanLine } = await import('../../web/src/v2/daily/sunan')
    expect([READING.ar.wardReminderSub, NO_ARABIC_VOICE, CARDS.ar.makeWhole, pagesPerPrayer(4, 'ar'), LIB.ar.intro, TOOLS.ar.cat['302'], TOOLS.ar.cat['308'], NM.ar.next, NM.ar.skip, sunanLine('dhuhr', 'ar')!.text]).toEqual([
      'يظهر التذكير عند فتح التطبيق',
      'لا صوت عربيًّا في جهازك. ثبّته من إعدادات الجهاز',
      'شارك الدرس كله',
      'نحو ٤ صفحات بعد كل صلاة',
      'كل كتاب ينقل منه التطبيق، بعنوانه ومؤلفه ورابطه.',
      'أذكار في كل وقت',
      'ما يطرأ عليك',
      'أتممت اليوم',
      'تخطَّ اليوم',
      'قبلها ٤، الفرض ٤، بعدها ٢',
    ])
    expect([MQ_PREMIUM_TEXT.ar.tabMawaqif, MQ_PREMIUM_TEXT.ar.tabDuas]).toEqual(['أذكار', 'أدعية'])
    // the Arabic voice's sentence is said in the Arabic interface of the Arabic voice alone
    expect(read('web/src/listen/Listen.tsx')).toContain("const line = lang === 'ar' && tag.split('-')[0] === 'ar' ? NO_ARABIC_VOICE : LISTEN[lang].installVoice.replace('{lang}', langName(tag, lang))")
  })
})

describe('6. the frames, and the one way in', () => {
  it('every control of the kit is centred by its ink', () => {
    for (const k of ['.ik-btn', '.ik-chip', '.ik-seg button', '.ik-ib', '.ik-star', '.ik-disc']) expect(Object.keys(KIT_FRAMES)).toContain(k)
    expect(read('web/src/theme/kit/Page.tsx')).toMatch(/import\('\.\.\/\.\.\/v2\/ink-nudge'\)/)
  })
  it('each screen beside its ornate chunk, lazily, both switches written in the line; the ornate drawing is what there was', () => {
    const lazyOf: [string, RegExp][] = [
      ['web/src/v2/daily/PrayerTimes.tsx', /const TimesInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_TIMES === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/theme\/times\/TimesInk'\)\) : null/],
      ['web/src/v2/daily/month/MonthPage.tsx', /const MonthInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_TIMES === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/\.\.\/theme\/times\/MonthInk'\)\) : null/],
      ['web/src/v2/daily/adhkar/Adhkar.tsx', /const FocusInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_ADHKAR_FOCUS === '1' \? lazy\(\(\) => import\('\.\.\/\.\.\/\.\.\/theme\/adhkar\/FocusInk'\)\) : null/],
      ['web/src/v2/daily/adhkar/Adhkar.tsx', /const HomeInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_EMPTY === 'on' \? lazy/],
      ['web/src/v2/daily/adhkar/Adhkar.tsx', /const ListInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_EMPTY === 'on' \? lazy/],
      ['web/src/v2/daily/tasbih/Tasbih.tsx', /const TasbihInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_TASBIH === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/\.\.\/theme\/tasbih\/TasbihInk'\)\) : null/],
      ['web/src/v2/daily/Calendar.tsx', /const CalendarInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_CALENDAR === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/theme\/calendar\/CalendarInk'\)\) : null/],
      ['web/src/v2/daily/Mosques.tsx', /const MosquesInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_QIBLA === 'on' && import\.meta\.env\.VITE_POLISH_MOSQUES === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/theme\/mosques\/MosquesInk'\)\) : null/],
      ['web/src/v2/daily/Qibla.tsx', /const QiblaInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_QIBLA === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/theme\/qibla\/QiblaInk'\)\) : null/],
      // (its file is itself behind VITE_POLISH_ASK, App.tsx)
      ['web/src/v2/polish/ask/AskPremium.tsx', /const AskInk = import\.meta\.env\.VITE_THEME_INK === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/\.\.\/theme\/ask\/AskInk'\)\) : null/],
      // (its file is itself behind VITE_POLISH_LIBRARY, App.tsx)
      ['web/src/library/premium/LibraryPremium.tsx', /const LibraryInk = import\.meta\.env\.VITE_THEME_INK === 'on' \? lazy\(\(\) => import\('\.\.\/\.\.\/theme\/library\/LibraryInk'\)\) : null/],
      // (its foot reads the adhkar's focus words, so that one's own switch too: its value is '1')
      ['web/src/v2/daily/mawaqif/Mawaqif.tsx', /const SitInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_EMPTY === 'on' && import\.meta\.env\.VITE_ADHKAR_FOCUS === '1' \? lazy/],
    ]
    for (const [f, re] of lazyOf) expect(read(f), f).toMatch(re)
    // a state handed over through the context: asked for behind the switch alone, so nothing of it is left without it
    for (const [f, k] of [['web/src/v2/polish/tasbih/TasbihPremium.tsx', 'tasbih'], ['web/src/v2/polish/calendar/CalendarPremium.tsx', 'calendar'], ['web/src/quran/QuranIndex.tsx', 'suras'], ['web/src/v2/polish/mosques/MosquesPremium.tsx', 'mosques'], ['web/src/v2/polish/qibla/QiblaPremium.tsx', 'qibla']])
      expect(read(f), f).toMatch(new RegExp(`const draw = import\\.meta\\.env\\.VITE_THEME_INK === 'on' \\? useContext\\(InkDraw\\)\\.${k} : undefined\\n\\s+if \\(import\\.meta\\.env\\.VITE_THEME_INK === 'on' && draw\\)`))
    // the reading mode's other drawing is folded out of a build without the switch
    expect(read('web/src/v2/daily/adhkar/focus/AdhkarFocus.tsx')).toContain("if (import.meta.env.VITE_THEME_INK === 'on' && draw) {")
    // and the file that chooses does nothing by being read, so a build without the switch is the one before it, byte for byte
    const config = read('web/vite.config.ts')
    expect(config).toContain('const IN_STYLE = /[\\\\/]src[\\\\/]v2[\\\\/]in-style\\.tsx$/')
    expect(config).toContain('transform: { filter: { id: IN_STYLE }, handler: () => ({ moduleSideEffects: false }) }')
    // and stands in a file of its own, so a screen that reads it asks for no other screen's code
    expect(config).toContain("{ name: 'in-style', test: IN_STYLE, priority: 60, includeDependenciesRecursively: false }")
    // «مزخرف»: nothing round the ornate drawing
    expect(read('web/src/v2/in-style.tsx')).toMatch(/: ornate\n\}/)
  })
})

describe('7. the kit’s row and chips (the review of 1b8483695)', () => {
  type El = { type: unknown; props: Record<string, unknown> & { children?: unknown } }
  it('a row that goes somewhere is a real link: a plain press is the app’s own move, one that asks for another tab the browser’s', () => {
    const html = render('ar', h(InkRow as never, { title: 'المواقيت', href: '/today/times', onClick: noop, testId: 'r' } as never))
    expect(html).toMatch(/^<a class="ik-row is-link" href="\/today\/times" data-testid="r">/)
    expect(html).toContain('ik-chev')
    let went = 0
    const row = (InkRow as unknown as (p: object) => El)({ title: 'x', href: '/a', onClick: () => went++ })
    const press = (o: object) => {
      let kept = true
      ;(row.props.onClick as (e: object) => void)({ button: 0, metaKey: false, ctrlKey: false, shiftKey: false, preventDefault: () => (kept = false), ...o })
      return kept
    }
    expect([press({}), went]).toEqual([false, 1])
    expect([press({ metaKey: true }), press({ ctrlKey: true }), press({ shiftKey: true }), press({ button: 1 }), went]).toEqual([true, true, true, true, 1])
  })
  it('a control at a row’s end stands beside what the row opens, never inside its press, and is named by the row’s title', () => {
    const end = h(InkSwitch as never, { on: true, onChange: noop, labelledBy: 't' } as never)
    for (const [o, tag] of [[{ onClick: noop }, 'button'], [{ href: '/a', onClick: noop }, 'a']] as const) {
      const html = render('ar', h(InkRow as never, { title: 'التذكير', titleId: 't', end, testId: 'r', ...o } as never))
      expect(html).toMatch(/^<div class="ik-row has-end">/)
      const open = html.slice(html.indexOf('class="ik-row-go"'), html.indexOf(`</${tag}>`))
      expect(open).toContain('<span class="ik-row-t" id="t">')
      expect(open).not.toContain('role="switch"')
      expect(html.slice(html.indexOf(`</${tag}>`))).toMatch(/role="switch" class="switch" aria-checked="true" aria-labelledby="t"/)
      expect(html, 'no arrow where a control stands').not.toContain('ik-chev')
    }
    const still = render('ar', h(InkRow as never, { title: 'التذكير', end, testId: 'r' } as never))
    expect(still).toMatch(/^<div class="ik-row has-end" data-testid="r"><span class="ik-row-go">/)
  })
  it('the chips’ group is read by its label and the chosen chip’s words; one of many choices by its label', () => {
    const chips = (many: boolean) => render('ar', h(InkChips as never, { label: 'الأقسام', many } as never, h(InkChip as never, { on: false } as never, 'أذكار الصباح'), h(InkChip as never, { on: true } as never, 'أذكار الليل')))
    const html = chips(false)
    const [, id, by] = /role="group" id="([^"]+)" aria-label="الأقسام" aria-labelledby="([^"]+)"/.exec(html)!
    expect(by).toBe(`${id} ${id}-on`)
    expect(html.match(new RegExp(`id="${id}-on"`, 'g'))).toHaveLength(1)
    expect(html).toMatch(new RegExp(`aria-pressed="true" id="${id}-on"[^>]*>أذكار الليل`))
    expect(chips(true)).not.toMatch(/labelledby|-on"/)
  })
  it('a foot stands over the floating bar where it shows, and at the screen’s end where the page put the bar away', () => {
    const css = Object.fromEntries(rules(read('web/src/theme/kit/kit.css')).map((x) => [x.sel, Object.fromEntries(x.decl)]))
    expect(css[".has-v2-nav .ik-page:not([data-bar-away]) .ik-foot"]['padding-bottom']).toBe('calc(var(--v2-nav-h, 60px) + 36px + env(safe-area-inset-bottom))')
    expect(css['.ik-foot'].padding).toBe('10px var(--ik-side) calc(14px + env(safe-area-inset-bottom))')
    expect(css[":root[data-style='ink'][data-ik-foot] .polish-fade"].visibility).toBe('hidden')
  })
})
