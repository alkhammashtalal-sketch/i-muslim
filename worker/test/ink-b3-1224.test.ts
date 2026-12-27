// «حبر»'s third batch (relay/w1/topics/design-system-ink.md §4; all-pages-1224.md; the boards wird.png, goals.png,
// newmuslim.png, prayer.png and prayer-step.png of 24 Dec), web/src/theme/{ward,goals,newmuslim,lessons}, in the way of
// ink-screens-1224.test.ts:
//   1 nothing the ornate screen says is missing from «حبر», found by the machine: both drawings of the same state are
//     rendered, the state the screen itself hands over, in every interface language: every text and every name for a screen
//     reader of the one is in the other, at least as many times. No list of strings is written here;
//   2 and nothing new is said;
//   3 the sacred texts letter for letter as our data has them, in their own elements;
//   4 nothing counted that was not: no score, no streak, no share (CLAUDE.md §11);
//   5 the style sheets: every rule under a class of its own, no shadow, no gradient, nothing under 13 px, no letter-spacing,
//     no colour but the root's names;
//   6 each screen comes in by one lazy way behind both switches, beside its ornate chunk.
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
vi.stubGlobal('location', new URL('https://example.invalid/today/goals'))
const root = { dataset: { style: 'ink', ink: 'day' } as Record<string, string>, dir: 'rtl', style: { setProperty: () => undefined, removeProperty: () => undefined } }
vi.stubGlobal('document', { documentElement: root, visibilityState: 'visible', addEventListener: () => undefined, removeEventListener: () => undefined })
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
vi.mock('../../web/src/occasions/occasion-store', async (orig) => ({ ...(await orig<object>()), useOccasions: () => [] }))
// each screen hands its two drawings to in-style.tsx: caught here, so what is compared is what the screen gives
let given: { ink: { props: Record<string, unknown> }; ornate: unknown } | null = null
vi.mock('../../web/src/v2/in-style', () => ({ InStyle: (p: never) => ((given = p), null) }))
// the switch as the build has it when each screen's file is read
vi.stubEnv('VITE_THEME_INK', 'on')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { INTERFACE_LANGS, PACK_LANGS } = await import('../../shared/langs')
const { Ward } = await import('../../web/src/v2/reading/Ward')
const { setWard } = await import('../../web/src/v2/reading/store')
const { default: WardInk } = await import('../../web/src/theme/ward/WardInk')
const goalsLib = await import('../../web/src/daily/goals')
const prayedLib = await import('../../web/src/daily/prayed')
const { default: GoalsPremium } = await import('../../web/src/v2/polish/goals/GoalsPremium')
const { default: GoalsInk } = await import('../../web/src/theme/goals/GoalsInk')
const { qadaStore, todayStore } = await import('../../web/src/v2/wird/stores')
const nm = await import('../../web/src/starter/new-muslim/store')
const nmRemind = await import('../../web/src/starter/new-muslim/premium/nm-remind-prefs')
const { NM_STEPS, stepById } = await import('../../web/src/starter/new-muslim/data')
const { AYAT, HADITH, loadLangTexts } = await import('../../web/src/starter/new-muslim/texts')
const { default: NewMuslimPremium, TextFrame } = await import('../../web/src/starter/new-muslim/premium/NewMuslimPremium')
const { default: NewMuslimInk, StepText, PlanDays } = await import('../../web/src/theme/newmuslim/NewMuslimInk')
const { NM } = await import('../../web/src/starter/new-muslim/strings')
const { pagesPerPrayer } = await import('../../web/src/v2/wird/per-prayer')
const { stepOf } = await import('../../web/src/theme/lessons/LessonsInk')
import type { Lang } from '../../shared/api'
import type { Pack } from '../../web/src/i18n/pack-core'
import type { WardView } from '../../web/src/v2/reading/Ward'

beforeAll(() => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Pack)
})
beforeEach(() => {
  store.clear()
  given = null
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

describe('1–2. nothing missing, nothing new: «وِردي»', () => {
  const both = (lang: Lang, over: Partial<WardView> = {}): [string, string] => {
    given = null
    render(lang, h(Ward))
    const { ink, ornate } = given! as unknown as { ink: { props: { v: WardView } }; ornate: unknown }
    return [render(lang, ornate), render(lang, h(WardInk as never, { v: { ...ink.props.v, ...over } }))]
  }
  for (const [name, w] of Object.entries({
    'the fifth juz of thirty': { days: 30, done: 4, reminder: true },
    'a length of one’s own, past sixty': { days: 90, done: 31, reminder: false },
    'three days, the least': { days: 3, done: 0, reminder: false },
    'the whole khatma read': { days: 7, done: 7, reminder: false },
  }))
    it(`${name}: every text and name of the ornate page, in every language`, () => {
      setWard(w)
      expect(compare(name, (lang) => both(lang))).toEqual([])
    })
  it('the portion’s first words as they were cut, in their own element, right to left', () => {
    setWard({ days: 30, done: 4 })
    const [, now] = both('de', { today: { name: 'x', range: 'y', perPrayer: 0, first: { cut: '۞ وَالْمُحْصَنَاتُ مِنَ', more: true } } })
    expect(decode(now)).toMatch(/<p class="wi-first" lang="ar" dir="rtl" role="text" data-testid="ward-first">۞ وَالْمُحْصَنَاتُ مِنَ …<\/p>/)
  })
  it('about how many pages after each prayer: in Arabic the noun follows its number; no form of it is a number twice', () => {
    expect([1, 2, 4, 10, 11, 17, 40].map((n) => pagesPerPrayer(n, 'ar'))).toEqual([
      'نحو صفحة بعد كل صلاة',
      'نحو صفحتين بعد كل صلاة',
      'نحو ٤ صفحات بعد كل صلاة',
      'نحو ١٠ صفحات بعد كل صلاة',
      'نحو ١١ صفحة بعد كل صلاة',
      'نحو ١٧ صفحة بعد كل صلاة',
      'نحو ٤٠ صفحة بعد كل صلاة',
    ])
    for (const lang of LANGS) for (const n of [1, 4, 40]) expect(pagesPerPrayer(n, lang), `${lang} ${n}`).not.toMatch(/\{|undefined/)
  })
  it('a mark for each portion, the read before today’s, up to sixty; one bar past it; the same number for a reader', () => {
    setWard({ days: 30, done: 4 })
    const marks = /<div class="wi-parts" aria-hidden="true">(.*?)<\/div>/.exec(both('ar')[1])![1]
    expect(marks.match(/<i/g)).toHaveLength(30)
    expect(marks.match(/is-read/g)).toHaveLength(4)
    expect(marks.match(/is-today/g)).toHaveLength(1)
    setWard({ days: 90, done: 31 })
    const [was, now] = both('ar')
    expect(now).not.toContain('wi-parts')
    const bar = (s: string) => /role="progressbar"[^>]*aria-valuemax="(\d+)"[^>]*aria-valuenow="(\d+)"/.exec(s)!.slice(1)
    expect(bar(now)).toEqual(bar(was))
  })
  it('one filled button, whatever the state', () => {
    for (const w of [{ days: 30, done: 4 }, { days: 7, done: 7 }]) {
      setWard(w)
      expect(both('ar')[1].match(/class="ik-btn(?![^"]*is-line)[^"]*"/g)).toHaveLength(1)
    }
  })
})

describe('1–2. nothing missing, nothing new: «أهدافي»', () => {
  const today = (() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()
  const seed: Record<string, () => void> = {
    'nothing yet': () => undefined,
    'two goals, two prayers, days done': () => {
      goalsLib.saveGoals([
        { id: 'g1', title: 'x1', createdAt: today, doneDays: [today], target: 40 },
        { id: 'g2', title: 'x2', createdAt: today, doneDays: [], target: 100, note: 'y2' },
      ])
      prayedLib.savePrayed({ full: [`${today.slice(0, 8)}01`], day: today, prayed: ['fajr', 'dhuhr'] })
    },
    'the five hidden, the fasts to make up shown': () => {
      goalsLib.saveGoals([{ id: 'g1', title: 'x1', createdAt: today, doneDays: [], target: 30 }])
      prayedLib.savePrayed({ full: [], day: today, prayed: [], hidden: true })
      qadaStore.set({ owed: 5, made: 2, year: 1447, shown: true })
    },
    travelling: () => todayStore.set({ state: 'travel', day: today, keep: false, how: ['qasr'] }),
    ill: () => todayStore.set({ state: 'ill', day: today, keep: false }),
    'the five not asked': () => todayStore.set({ state: 'hayd', day: today, keep: false }),
  }
  beforeEach(() => {
    qadaStore.set({ owed: 0, made: 0 })
    todayStore.set({ state: 'home', day: '', keep: true })
  })
  for (const [name, f] of Object.entries(seed))
    it(`${name}: every text and name of the ornate page, in every language`, () => {
      f()
      expect(compare(name, (lang) => [render(lang, h(GoalsPremium)), render(lang, h(GoalsInk))], 20)).toEqual([])
    })
  it('4. what is counted is what was: no score, no streak, no share, in any language’s page', () => {
    seed['two goals, two prayers, days done']()
    for (const lang of ['ar', 'en', 'ur', 'de'] as const) {
      const html = render(lang, h(GoalsInk))
      expect(says(html).text, lang).not.toMatch(/[%٪]|streak|score|points|in a row|متتالي|سلسلة|نقاط|مستوى/i)
      // each prayer a checkbox, two of them checked; a check for each goal
      expect(html.match(/role="checkbox"/g), lang).toHaveLength(7)
      expect(html.match(/aria-checked="true"/g), lang).toHaveLength(3)
    }
  })
})

describe('1–3. nothing missing, nothing new: «المسلم الجديد»', () => {
  const page = (C: unknown, lang: Lang, step?: string) => render(lang, h(C as never, { step: step && stepById(step), lang } as never))
  const at = (day: number, o: { paused?: boolean; steps?: string[]; remind?: boolean } = {}) => {
    store.setItem(nm.KEY, JSON.stringify({ steps: o.steps ?? [], plan: { on: day > 0, paused: !!o.paused, day: Math.max(1, day), seen: Array.from({ length: Math.max(0, day - 1) }, (_, i) => i + 1) }, q: {} }))
    nm.resetCache()
    nmRemind.resetRemindCache()
    if (o.remind !== undefined) nmRemind.saveRemind({ on: o.remind, mode: 'asr', clock: '17:00' })
    ;(globalThis as { __nmRemindersHere?: unknown }).__nmRemindersHere = o.remind === undefined ? undefined : true
  }
  const states: Record<string, () => void> = {
    'the first time': () => at(0),
    'the plan’s fourth day, a step opened, the reminder on': () => at(4, { steps: ['shahada'], remind: true }),
    'a review day, the reminder off': () => at(7, { steps: ['shahada', 'tahara'], remind: false }),
    'the plan paused': () => at(12, { paused: true, steps: ['shahada'] }),
    'the thirtieth day, every step opened': () => at(30, { steps: NM_STEPS.map((x) => x.id) }),
  }
  for (const [name, f] of Object.entries(states))
    it(`${name}: every text and name of the ornate page, in every language`, () => {
      f()
      // but the two at the end of «أيام الخطة», a sheet not open here (the council's second list, item 21; the test after these)
      const inSheet = LANGS.flatMap((l) => [NM[l].pause, NM[l].restart].map((w) => `${name} ${l}: «${flat(w)}» 1 → 0`))
      expect(compare(name, (lang) => [page(NewMuslimPremium, lang), page(NewMuslimInk, lang)], 20).filter((x) => !inSheet.includes(x))).toEqual([])
    })
  it('under the button the day’s two moves alone; the plan’s own two at the end of its days, in every language, and no pause of a plan at rest', () => {
    for (const lang of LANGS) {
      states['the plan’s fourth day, a step opened, the reminder on']()
      const html = page(NewMuslimInk, lang)
      const links = [.../<div class="ni-links">(.*?)<\/div>/.exec(html)![1].matchAll(/data-testid="([^"]+)"/g)].map((m) => m[1])
      expect(links, lang).toEqual(['nm-plan-next', 'nm-plan-skip'])
      expect(html, lang).not.toMatch(/nm-plan-(pause|restart)/)
      for (const paused of [false, true]) {
        at(12, { paused })
        const sheet = render(lang, h(PlanDays, { lang, plan: nm.getState().plan, onDay: () => undefined, onPause: () => undefined, onRestart: () => undefined }))
        expect(sheet.match(/data-day="/g), lang).toHaveLength(30)
        const end = /<\/ol><div class="ni-links ni-plan-end">(.*)<\/div>$/.exec(sheet)![1]
        expect(says(end).runs, `${lang} ${paused ? 'at rest' : 'under way'}`).toEqual((paused ? [NM[lang].restart] : [NM[lang].pause, NM[lang].restart]).map(flat))
      }
    }
    // the words of the day's two moves, the council's own
    expect([NM.ar.next, NM.ar.skip]).toEqual(['أتممت اليوم', 'تخطَّ اليوم'])
  })
  it('each of the six steps: every text and name of the ornate page, in every language', () => {
    at(4, { steps: ['shahada'] })
    for (const s of NM_STEPS) expect(compare(s.id, (lang) => [page(NewMuslimPremium, lang, s.id), page(NewMuslimInk, lang, s.id)], 8), s.id).toEqual([])
  })
  it('the texts of the steps: the ayah and the hadith alone in the frame, letter for letter; their meaning outside it; all that the ornate frame says', async () => {
    const ids = [...new Set(NM_STEPS.flatMap((s) => s.texts as string[]))]
    expect(ids.length).toBeGreaterThan(8)
    for (const lang of LANGS) {
      const tr = await loadLangTexts(lang)
      for (const id of ids) {
        const [was, now] = [TextFrame, StepText].map((C) => render(lang, h(C as never, { id, lang, tr } as never)))
        expect([...missing(was, now), ...added(was, now)], `${lang} ${id}`).toEqual([])
        const text = id.startsWith('hadith:') ? HADITH[id.slice(7) as keyof typeof HADITH].text : AYAT[id as keyof typeof AYAT].text
        const inside = /<div class="ik-frame-in">([\s\S]*?)<\/div>/.exec(now)![1]
        expect(decode(inside.replace(/<[^>]+>/g, '')), `${lang} ${id}`).toBe(text)
      }
    }
  })
  // item 18 of the second list: an ayah in the mushaf's own face, as the answer's and the home's, and not the hadith's
  // (the Complex's file is not in git: its face on the screen is web/e2e/ink-screens-1224.spec.ts's)
  it('an ayah of a step: our data’s text alone until the Complex’s file comes; then its words in its Hafs font, and our data’s text for a reader', async () => {
    const { HafsAyah } = await import('../../web/src/theme/newmuslim/HafsAyah')
    const a = AYAT['quran:47:19' as keyof typeof AYAT]
    const until = render('ar', h(HafsAyah, { sura: 47, aya: 19, text: a.text }))
    expect(until.replace(/<\/?span[^>]*>/g, '')).toBe(`<p class="ma ma-text" lang="ar" dir="rtl" data-face="text" data-ayah="quran:47:19">${a.text}</p>`)
    // one box in its frame, and one stop for VoiceOver
    expect(until).toMatch(/^<p [^>]*><span role="text">.*<\/span><\/p>$/s)
    // a pause mark, written apart from its word in our data, never begins a line: in every ayah of the steps
    for (const id of Object.keys(AYAT)) {
      const x = AYAT[id as keyof typeof AYAT]
      const html = render('ar', h(HafsAyah, { sura: x.sura, aya: x.aya, text: x.text }))
      const marks = x.text.match(/ [\u06D6-\u06DC]+(?=\s|$)/g)?.length ?? 0
      expect(html.match(/<span style="white-space:nowrap">\S+ [\u06D6-\u06DC]+<\/span>/g)?.length ?? 0, id).toBe(marks)
      expect(decode(html.replace(/<[^>]+>/g, '')), id).toBe(x.text)
    }
    const src = read('web/src/theme/newmuslim/HafsAyah.tsx')
    // (its words of tawhid whole on their line, in either text: quran/waqf.tsx)
    expect(src).toContain('<span aria-hidden="true">{ayahTied(complexText(own))}</span>')
    expect(src).toContain('<span className="sr-only">{text}</span>')
    expect(src).toContain("addMushafFont('hafs')")
  })
  it('thirty days marked and none counted; one filled button, whatever the state', () => {
    for (const f of Object.values(states)) {
      f()
      const html = page(NewMuslimInk, 'ar')
      expect(html.match(/class="ik-btn(?![^"]*is-line)[^"]*"/g)?.length ?? 0).toBeLessThanOrEqual(1)
      expect(says(html).text).not.toMatch(/[%٪]|متتالي|سلسلة|نقاط/)
    }
    for (const s of NM_STEPS) {
      const html = page(NewMuslimInk, 'ar', s.id)
      expect(html.match(/class="ik-btn(?![^"]*is-line)[^"]*"/g), s.id).toHaveLength(1)
      // «شارك كبطاقة» of the step's texts, in the gold line (item 23)
      expect(html, s.id).toMatch(/<button[^>]*class="ik-btn is-line is-gold"[^>]*data-testid="nm-cards"/)
    }
  })
})

describe('the lessons', () => {
  it('where a step is, read from the lesson’s own words in every language: the step, and of how many', () => {
    const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
    expect(stepOf(`الخطوة ${ar(2)} من ${ar(14)}`)).toEqual({ step: 2, total: 14 })
    expect(stepOf('Step 26 of 26')).toEqual({ step: 26, total: 26 })
    const dir = path.join(ROOT, 'web/src/lessons/tr')
    let n = 0
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      const said = Object.values(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Record<string, unknown>).filter((v): v is string => typeof v === 'string' && v.includes('{n}') && v.includes('{total}'))
      if (said.length) n++
      for (const v of said) expect(stepOf(v.replace('{n}', '7').replace('{total}', '29')), `${f}: ${v}`).toEqual({ step: 7, total: 29 })
    }
    expect(n).toBeGreaterThan(20)
    expect(stepOf('')).toEqual({ step: 0, total: 0 })
  })
})

const SHEETS = ['ward/ward-ink.css', 'goals/goals-ink.css', 'newmuslim/newmuslim-ink.css', 'lessons/lessons-ink.css'].map((f) => `web/src/theme/${f}`)
/** The CSS as [selector, declarations] pairs, the conditional groups (@media, @supports) opened. */
function rules(css: string): { sel: string; decl: [string, string][] }[] {
  const out: { sel: string; decl: [string, string][] }[] = []
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(media|supports)[^{]+\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, '$2')
  for (const m of src.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    out.push({ sel: m[1].trim().replace(/\s+/g, ' '), decl: m[2].split(/;(?![^(]*\))/).map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]) })
  return out
}
describe('5. the style sheets', () => {
  it('every rule names a class of the kit or of its screen', () => {
    const own = /(^|[\s>+~(])(\.(ik|wi|gi|ni|li)(-[a-z-]+)?|input\.(wi|ni)-[a-z-]+)(?![\w-])/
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
            // in the phone's own unit; a heading may be held to the screen's width, never under 13 px
            const n = /^(?:min\()?([\d.]+)rem(?:, [\d.]+vw\))?$/.exec(v)
            expect(n, at).not.toBeNull()
            expect(Number(n![1]) * 16, at).toBeGreaterThanOrEqual(13)
          }
        }
  })
  it('no colour but the root’s names', () => {
    for (const f of SHEETS) for (const { sel, decl } of rules(read(f))) for (const [k, v] of decl) expect(v, `${f} ${sel} { ${k} }`).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
  })
})

describe('6. the one way in', () => {
  it('each screen beside its ornate drawing, lazily, its switches written in the line', () => {
    const lazyOf: [string, string][] = [
      ['web/src/v2/reading/Ward.tsx', "const WardInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/ward/WardInk')) : null"],
      ['web/src/v2/daily/Goals.tsx', "const GoalsInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_GOALS === 'on' ? lazy(() => import('../../theme/goals/GoalsInk')) : null"],
      ['web/src/starter/new-muslim/NewMuslim.tsx', "const NmInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_NEWMUSLIM === 'on' ? lazy(() => import('../../theme/newmuslim/NewMuslimInk')) : null"],
      ['web/src/lessons/LessonScreen.tsx', "const LessonInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_LESSONS === 'on' ? lazy(() => import('../theme/lessons/LessonsInk')) : null"],
    ]
    for (const [f, line] of lazyOf) {
      expect(read(f), f).toContain(line)
      expect(read(f), f).toMatch(/ornate=\{ornate\}\s*\/>/)
    }
  })
  it('a reader’s page takes the whole screen by two classes, put back as it is left (kit/shell.ts)', () => {
    const src = read('web/src/theme/kit/shell.ts')
    expect(src.match(/classList\.add\(/g)).toHaveLength(2)
    expect(src.match(/classList\.remove\(/g)).toHaveLength(2)
  })
})
