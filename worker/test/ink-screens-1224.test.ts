// «حبر»'s kit and its first screens (relay/w1/topics/design-system-ink.md §4; all-pages-1224.md; the boards times.png,
// times-night.png, ink-4-month.png, adhkar.png and dhikr.png of 24 Dec), web/src/theme/{kit,times,adhkar}:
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
//     moves, no letter-spacing, nothing under 13 px, no colour but the root's names and the few named here;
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
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined })
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))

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
const { MONTH } = await import('../../web/src/v2/daily/month/strings-month')
const { MAWAQIF } = await import('../../web/src/v2/daily/mawaqif/strings-mawaqif')
const { situations } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { TOOLS } = await import('../../web/src/v2/daily/strings-tools')
const { groupsOf } = await import('../../web/src/v2/polish/mawaqif/mawaqif-premium')
const { PARTS, partItems } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { default: TimesPremium } = await import('../../web/src/v2/polish/times/TimesPremium')
const { default: MonthPremium } = await import('../../web/src/v2/polish/times/MonthPremium')
const { AdhkarHome } = await import('../../web/src/v2/polish/mawaqif/AdhkarPremium')
const { default: AdhkarFocus } = await import('../../web/src/v2/daily/adhkar/focus/AdhkarFocus')
const { default: TimesInk } = await import('../../web/src/theme/times/TimesInk')
const { default: MonthInk } = await import('../../web/src/theme/times/MonthInk')
const { AdhkarHomeInk } = await import('../../web/src/theme/adhkar/AdhkarInk')
const { default: FocusInk } = await import('../../web/src/theme/adhkar/FocusInk')
const { arcPoint, dayArc, labelAt } = await import('../../web/src/theme/kit/day-arc')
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
          for (const m of missing(was, now)) bad.push(`${lang} ${app ? 'app' : 'web'}: ${m}`)
          // what it adds: «حتى …» under the current time (TODAY.until), and the arc's ends and next mark, the prayers' own names
          const cur = (v as { state: ReturnType<typeof prayerState> }).state.now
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
          for (const m of missing(was, now)) bad.push(`${lang} ${x.id}: ${m}`)
          // what it adds: the page's name, the other lists' names, «المواقف», «التالي», and the source line the list has
          const s = TOOLS[lang]
          const own = new Set([s.adhkarTitle, s.cat.morning, s.cat.evening, s.cat.night, MAWAQIF[lang].grid, MAWAQIF[lang].next, s.hadithSource].map(flat))
          for (const a of added(was, now)) if (!own.has(a) && !flat(s.hadithNo).split('{n}').every((w) => a.includes(w.trim()))) bad.push(`${lang} ${x.id}: new «${a}»`)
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

const SHEETS = ['kit/kit.css', 'times/times-ink.css', 'adhkar/adhkar-ink.css'].map((f) => `web/src/theme/${f}`)
/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}

describe('5. the style sheets', () => {
  it('every rule names a class of the kit or of its screen, or stands under the root’s data-style="ink"', () => {
    const own = /(^|[\s>+~(])(\.(ik|ti|mi|ai|al|as|af)(-[a-z-]+)?)(?![\w-])/
    for (const f of SHEETS)
      for (const { sel } of rules(read(f)))
        for (const one of sel.split(',').map((x) => x.trim())) expect(own.test(one) || one.startsWith(":root[data-style='ink']"), `${f}: ${one}`).toBe(true)
  })
  it('no shadow but a hairline drawn inside, no gradient but the scroll’s mask, no motion but a dhikr’s entrance, no letter-spacing, nothing under 13 px but the drawn «✦»', () => {
    for (const f of SHEETS)
      for (const { sel, decl } of rules(read(f)))
        for (const [k, v] of decl) {
          const at = `${f} ${sel} { ${k}: ${v} }`
          if (k === 'box-shadow') expect(v, at).toMatch(/^(none|inset 0 (0 0 )?[\d.]+(px)? ?(0 )?)/)
          if (/gradient/.test(v)) expect(/mask/.test(k) || /var\(--surface\), var\(--surface\)/.test(v), at).toBe(true)
          expect(k, at).not.toMatch(/^(transition|letter-spacing)/)
          // the one thing that moves: the next dhikr coming in where the engine has no view transition (AdhkarFocus `enter`)
          if (/^animation/.test(k)) expect(sel, at).toMatch(/^(\.af \[data-enter='(left|right|fade)'\](, )?)+$/)
          if (k === 'font-size' && !/dt-sunan-sep/.test(sel)) {
            const n = /^([\d.]+)rem$/.exec(v)
            expect(n, at).not.toBeNull()
            expect(Number(n![1]) * 16, at).toBeGreaterThanOrEqual(13)
          }
        }
  })
  it('no colour but the root’s names, the white of the filled star and the breath of gold under the words to say', () => {
    const found = new Set<string>()
    for (const f of SHEETS)
      for (const { decl } of rules(read(f)))
        for (const [k, v] of decl) if (!/mask/.test(k)) for (const c of v.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? []) found.add(c)
    expect([...found].sort()).toEqual(['#fff', 'rgba(163, 130, 75, 0.14)', 'rgba(205, 174, 114, 0.16)'])
  })
  it('Markazi’s faces hold no Latin letter: the Arabic files’ «A» is never drawn', () => {
    const css = read('web/src/theme/fonts/markazi.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const faces = [...css.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1])
    expect(faces.map((f) => /font-weight: (\d+)/.exec(f)![1])).toEqual(['400', '500', '600'])
    for (const f of faces) {
      const ranges = /unicode-range: ([^;]+);/.exec(f)![1].split(',').map((r) => r.trim().replace('U+', '').split('-').map((x) => parseInt(x, 16)))
      const covers = (c: number) => ranges.some(([a, b = a]) => c >= a && c <= b)
      for (const ch of 'AZazÁĂ0-') expect(covers(ch.codePointAt(0)!), ch).toBe(false)
      for (const ch of 'العصر٢٠٢٦۲۰ٹڈےگ ') expect(covers(ch.codePointAt(0)!), ch).toBe(true)
    }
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
      ['web/src/v2/daily/mawaqif/Mawaqif.tsx', /const SitInk = import\.meta\.env\.VITE_THEME_INK === 'on' && import\.meta\.env\.VITE_POLISH_EMPTY === 'on' \? lazy/],
    ]
    for (const [f, re] of lazyOf) expect(read(f), f).toMatch(re)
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
