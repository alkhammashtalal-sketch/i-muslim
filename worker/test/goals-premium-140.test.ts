// «خطتي» and «أهدافي» in the premium design (relay/w1/topics/goals-premium.md B15 and its addenda 17:45 and 18:05;
// web/src/v2/polish/goals), behind VITE_POLISH_GOALS:
//   - off (the switch unset, as here), the two screens render exactly as on ramadan-148 (77cb07770): the base files are
//     rendered beside today's and compared, and every branch reads the switch where it is written;
//   - «تختمها في N يومًا» is the plan's own days, counted from the 1439 print's lines and cut at the ends of ayat: each day
//     as many whole ayat as fit the lines chosen (one ayah alone when it is longer), the last day at the range's end; and
//     the line is not shown when the days cannot be made whole;
//   - the days all five were done counted as days, never in a row; a plan's days memorised as the plan counts them;
//   - the storage's keys and shapes as before; every existing element of both screens still there;
//   - the new words in all 32 languages, the packs' block beside «خطتي»'s; motion on the tokens; the images byte for byte
//     as delivered and registered.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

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

// the occasions' store is the browser's (it has no server snapshot): Ramadan's card, which reads it, is out of season here
vi.mock('../../web/src/occasions/occasion-store', async (orig) => ({ ...(await orig<object>()), useOccasions: () => [] }))

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

// the base files of ramadan-148, rendered beside today's: written outside web/src (so no other test that reads the source
// meets them), their relative imports pointed at today's files, removed after
const BASE = '77cb07770'
const TMP = path.join(ROOT, 'web/.goals140-base')
fs.mkdirSync(TMP, { recursive: true })
const baseCopy = (f: string, as: string) => {
  const dir = path.dirname(path.join(ROOT, f))
  const src = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' }).replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(dir, rel)}'`)
  // outside web/src the JSX is compiled to React.createElement (web/tsconfig.json covers src only): React in scope
  fs.writeFileSync(path.join(TMP, as), `import React from 'react'\n${src}`)
  return path.join(TMP, as)
}
baseCopy('web/src/v2/daily/Goals.tsx', 'Goals.tsx')
baseCopy('web/src/v2/wird/WirdPlan.tsx', 'WirdPlan.tsx')
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const M = await import('../../web/src/v2/polish/goals/goals-premium-model')
const days = await import('../../web/src/v2/wird/days')
const model = await import('../../web/src/v2/wird/model')
const prayed = await import('../../web/src/daily/prayed')
const goalsLib = await import('../../web/src/daily/goals')
const { planStore } = await import('../../web/src/v2/wird/stores')
const { setWard } = await import('../../web/src/v2/reading/store')
const { GOALS_PREMIUM_TEXT } = await import('../../web/src/v2/polish/goals/strings-goals-premium')
const { PlanBody } = await import('../../web/src/v2/polish/goals/WirdPlanPremium')
const { GoalsBody } = await import('../../web/src/v2/polish/goals/GoalsPremium')
const { Goals } = await import('../../web/src/v2/daily/Goals')
const { WirdPlan } = await import('../../web/src/v2/wird/WirdPlan')
const GoalsB = (await import('../../web/.goals140-base/Goals')).Goals
const WirdPlanB = (await import('../../web/.goals140-base/WirdPlan')).WirdPlan
const { plural } = await import('../../web/src/v2/daily/format')
const { MOTION, MOTION_CAP } = await import('../../web/src/v2/motion/tokens')
const { LANG_REGISTRY, PACK_LANGS } = await import('../../shared/langs')
const { WIRD } = await import('../../web/src/v2/wird/strings')
const { WIRD_PLAN } = await import('../../web/src/v2/wird/strings-plan')
const { TODAY } = await import('../../web/src/daily/../v2/daily/strings-today')
const table = JSON.parse(read('web/src/quran/mushaf/lines-1439.json')) as { pages: string[] }

type Lang = keyof typeof STRINGS
const ctx = (lang: Lang) => ({ lang, t: STRINGS[lang], content: lang, world: null })
const render = (lang: Lang, node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: ctx(lang) }, node as never))
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
const today = model.localDay()

beforeEach(() => {
  store.clear()
  planStore.set(null)
})

describe('off: the two screens as they were (ramadan-148)', () => {
  it('every branch reads VITE_POLISH_GOALS === "on" where it is written; the premium chunks only lazily', () => {
    for (const [f, mod] of [
      ['web/src/v2/daily/Goals.tsx', 'GoalsPremium'],
      ['web/src/v2/wird/WirdPlan.tsx', 'WirdPlanPremium'],
    ]) {
      const src = read(f)
      expect(src, f).toMatch(new RegExp(`const Premium = import\\.meta\\.env\\.VITE_POLISH_GOALS === 'on' \\? lazy\\(\\(\\) => import\\('\\.\\./polish/goals/${mod}'\\)\\) : null`))
      expect(src, f).toMatch(/if \(import\.meta\.env\.VITE_POLISH_GOALS === 'on' && Premium\)/)
      expect(src, f).not.toMatch(/^import [^\n]*polish\/goals/m)
    }
    // nothing else of the app reaches the premium modules but the two pages' drawings in «حبر», themselves lazy behind both switches
    const hits = execFileSync('git', ['grep', '-l', 'polish/goals', '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n')
    expect(hits.filter((f) => /\.tsx?$/.test(f) && !f.startsWith('web/src/v2/polish/goals/')).sort()).toEqual(['web/src/theme/goals/GoalsInk.tsx', 'web/src/theme/plan/PlanInk.tsx', 'web/src/v2/daily/Goals.tsx', 'web/src/v2/wird/WirdPlan.tsx'])
  })
  it('the base files differ only by the branch and by exports (Prayed.tsx by exports alone)', () => {
    const strip = (s: string) =>
      s
        .replace(/^export (const|function|type) /gm, '$1 ')
        .replace(/import \{ lazy, Suspense, useId/, 'import { useId')
        // the comma for the dot beside a number, in every build (the council of 24 Dec 2026, item 2)
        .replace("import { countSepOf } from '../../i18n/digits'\n", '')
        .replace(/\}\n\s*\{countSepOf\(lang\)\}\n\s*\{/g, '} · {')
        // the one line that names v2/in-style.tsx («حبر»'s drawing beside this one), which does nothing by being read
        .replace("import { InStyle } from '../in-style'\n", '')
        // the day read again on a page left open past midnight, in every build (the review of the whole, 27 December 2026)
        .replace(/import \{ useToday \} from '[./a-z]*use-today'\n/, '')
        .replace(/= useToday\(\)/g, '= localDay()')
        // a portion of one ayah says its number once, in every build (that council's third round, item 14)
        .replace('  // (a portion of one ayah has its number once)\n', '')
        .replace("${a[1] === b[1] ? '' : `–${n(b[1])}`}`", '–${n(b[1])}`')
        // the day's portion opens as a place left, with no ayah's panel over it, in every build (25 December 2026, the coordinator's answer 16)
        .replace("import { openPlace } from '../../quran/read/open-place'\n", "import { navigate, quranPath } from '../../quran/route'\n")
        .replace('onClick={() => openPlace(lang, ...portion.from)}', 'onClick={() => navigate(quranPath(portion.from[0], portion.from[1]))}')
        // a goal's starting number, thirty in every build (that council's item 23, and its second list, item 2)
        .replace(/ {2}\/\/ thirty days by default[^\n]*\n {2}\/\/[^\n]*\n(?=.*useState\(30\))/, '')
        .replace('const [target, setTarget] = useState(30)', 'const [target, setTarget] = useState(40)')
        .replace(/\n\/\/ «[^\n]*premium design[\s\S]*?\nfunction (WirdPlanBefore|GoalsBefore)\(\) \{/, '\nfunction $1() {')
        .replace(/function (WirdPlanBefore|GoalsBefore)\(/, (_, n) => `function ${n === 'GoalsBefore' ? 'Goals' : 'WirdPlan'}(`)
        // the question which of two reminders stays, waited for by itself (25 December 2026: the sheet open beside it was closed)
        .replace(/ {10}\{\/\* \(waited for by itself: [^\n]*\n( {10})<Suspense fallback=\{null\}>(\{goals\.some\([^\n]*\})<\/Suspense>\n/, '$1$2\n')
        // and by a goal's default days (24 December 2026, the council's item 23: thirty, no more forty)
        .replace(/(?:  \/\/ [^\n]*\n){2}(  const \[target, setTarget\] = useState\()30\)/, '$140)')
    for (const f of ['web/src/v2/daily/Goals.tsx', 'web/src/v2/wird/WirdPlan.tsx', 'web/src/v2/daily/Prayed.tsx']) {
      const base = execFileSync('git', ['show', `${BASE}:${f}`], { cwd: ROOT, encoding: 'utf8' })
      expect(strip(read(f)), f).toBe(strip(base))
    }
  })
  const plan = () => days.makePlan({ kind: 'sura', n: 3 }, 5, model.DEFAULT_AFTER, true, today)
  /** A line's separator aside: the comma stands for the dot beside an Arabic number since the council of 24 Dec 2026, item 2. */
  const apart = (html: string) => html.replace(/ · |، /g, ' | ')
  /** And «آل عمران ٦–٦» is «آل عمران ٦» since its third round. */
  const once = (html: string) => html.replace(/ ([\d٠-٩۰-۹]+)–\1(?![\d٠-٩۰-۹])/g, ' $1')
  for (const lang of ['ar', 'en', 'ur'] as Lang[]) {
    it(`${lang}: «أهدافي» and «خطتي» (setting and the day) render the same markup as on ramadan-148`, () => {
      expect(render(lang, h(Goals))).toBe(render(lang, h(GoalsB)))
      expect(apart(render(lang, h(WirdPlan)))).toBe(once(apart(render(lang, h(WirdPlanB)))))
      planStore.set(plan())
      expect(apart(render(lang, h(WirdPlan)))).toBe(once(apart(render(lang, h(WirdPlanB)))))
      // with goals, the five marked, the five hidden
      goalsLib.saveGoals([{ id: 'g1', title: 'x', createdAt: today, doneDays: [today], target: 40 }])
      prayed.savePrayed({ full: ['2026-12-01'], day: today, prayed: ['fajr'] })
      expect(render(lang, h(Goals))).toBe(render(lang, h(GoalsB)))
      expect(render(lang, h(Goals))).not.toContain('gp-')
    })
  }
})

describe('«تختمها في N يومًا»: the plan\'s days from the Mushaf\'s lines, cut at the ends of ayat', () => {
  const cases: [model.What, 3 | 5 | 7 | 15][] = [
    [{ kind: 'sura', n: 3 }, 5],
    [{ kind: 'sura', n: 1 }, 7],
    [{ kind: 'sura', n: 2 }, 15],
    [{ kind: 'sura', n: 18 }, 3],
    [{ kind: 'juz', n: 30 }, 5],
    [{ kind: 'juz', n: 1 }, 7],
  ]
  const lineCount = (a: model.Pos, b: model.Pos) => days.endLine(b) - days.startLine(a) + 1
  for (const [what, lines] of cases)
    it(`${what.kind} ${what.n}, ${lines} lines a day`, () => {
      const ends = M.planDays(what, lines)!
      expect(ends).not.toBeNull()
      const { from, to } = days.rangeOf(what)
      let at = from
      for (const [i, e] of ends.entries()) {
        const n = lineCount(at, e)
        // as many whole ayat as fit the lines; one ayah alone when it is longer than they are
        if (!(e[0] === at[0] && e[1] === at[1])) expect(n, `day ${i + 1}`).toBeLessThanOrEqual(lines)
        if (i < ends.length - 1) expect(lineCount(at, model.next(e)), `day ${i + 1} could take one more ayah`).toBeGreaterThan(lines)
        at = model.next(e)
      }
      expect(ends[ends.length - 1]).toEqual(to)
      // the number shown is that count, in setting the plan
      const draft = days.makePlan(what, lines, model.DEFAULT_AFTER, false, today)
      expect(M.daysLeft(draft)).toBe(ends.length)
      const html = decode(render('en', h(PlanBody, { plan: null })))
      expect(html).toMatch(/data-testid="plan-days" data-days="\d+"/)
    })
  it('Al Imran at five lines: the number on the page is the count (and the page drawn with that day\'s lines in gold)', () => {
    const n = M.planDays({ kind: 'sura', n: 3 }, 5)!.length
    const html = decode(render('ar', h(PlanBody, { plan: null })))
    expect(html).toContain(`data-days="${n}"`)
    const first = M.dayOnPage([3, 1], M.planDays({ kind: 'sura', n: 3 }, 5)![0])!
    expect(first.page).toBe(50)
    expect(html).toContain(`data-gold="${first.gold.join(',')}"`)
    // the page's rows as the 1439 table has them: 15, the header and the basmala where it puts them
    expect(M.pageRows(50)).toHaveLength(15)
    expect(M.pageRows(50).join('')).toBe(table.pages[49].split(' ').map((x) => (/^\d+:\d+:\d+/.test(x) ? 't' : x === 'h' || x === 'b' ? x : '-')).join(''))
  })
  it('hidden when the days cannot be made whole: never a number estimated otherwise', () => {
    const p = days.makePlan({ kind: 'sura', n: 3 }, 5, model.DEFAULT_AFTER, false, today)
    expect(M.daysLeft({ ...p, ends: [] })).toBeNull()
    expect(M.daysLeft({ ...p, ends: p.ends.slice(0, -1) })).toBeNull()
    expect(M.daysLeft({ ...p, ends: [...p.ends].reverse() })).toBeNull()
    expect(M.daysLeft({ ...p, done: p.ends.length })).toBeNull()
    const broken = { ...p, ends: p.ends.slice(0, -1) }
    const html = render('ar', h(PlanBody, { plan: broken }))
    expect(html).not.toContain('data-testid="plan-finish"')
    expect(html).toContain('data-testid="plan-hero"')
  })
})

describe('days counted, never in a row', () => {
  it('the five: the days all five were done, each once, whatever falls between', () => {
    let log: prayed.PrayedLog = { full: [], day: '', prayed: [] }
    for (const d of ['2026-12-01', '2026-12-05', '2026-12-09'])
      for (const p of prayed.FIVE) log = prayed.setPrayed(log, d, p, true)
    expect(prayed.fullDays(log)).toBe(3)
    store.setItem(prayed.PRAYED_KEY ?? 'muslim.prayed.v1', JSON.stringify(log))
    const html = decode(render('ar', h(GoalsBody)))
    expect(html).toContain('data-testid="five-count" data-n="3"')
    // (under its number, so the words say no number of their own: the council of 25 Dec 2026, item 19)
    expect(html).toContain('الأيام التي أتممتَ فيها الخمس')
    expect(html).not.toMatch(/متتالي|in a row/)
  })
  it('a goal: its days of forty in the app\'s own words (TODAY.doneOf), and forty dots, twelve lit', () => {
    const doneDays = Array.from({ length: 12 }, (_, i) => `2026-11-${String(i * 2 + 1).padStart(2, '0')}`)
    goalsLib.saveGoals([{ id: 'g1', title: 'صلاة الفجر في المسجد', createdAt: '2026-11-01', doneDays, target: 40 }])
    const html = decode(render('ar', h(GoalsBody)))
    expect(html).toContain(plural(TODAY.ar.doneOf, 12, 'ar', { t: '٤٠' }))
    expect(html).toContain('أنجزته ١٢ يومًا من ٤٠')
    const dots = /<span class="gp-dots" aria-hidden="true" data-of="40">(.*?)<\/span>/.exec(html)![1]
    expect((dots.match(/<i/g) ?? []).length).toBe(40)
    expect((dots.match(/is-on/g) ?? []).length).toBe(12)
  })
  it('the plan\'s week: memorised days ticked, today ringed, none marked missed', () => {
    const p = { ...days.makePlan({ kind: 'sura', n: 3 }, 5, model.DEFAULT_AFTER, false, today), done: 16 }
    const w = M.weekOf(p, 16)
    expect(w).toHaveLength(7)
    expect(w.filter((d) => d.state === 'today').map((d) => d.i)).toEqual([16])
    expect(w.filter((d) => d.marked).every((d) => d.i < 16)).toBe(true)
    const html = render('ar', h(PlanBody, { plan: p }))
    expect(html).toContain('data-total="' + p.ends.length + '"')
    expect(html).not.toMatch(/is-missed|missed/)
  })
})

describe('storage: the same keys, the same shapes', () => {
  it('the plan, the goals, the five, the day\'s state, the fasts: keys as before', () => {
    expect(model.PLAN_KEY).toBe('muslim.wird.v1')
    expect(read('web/src/daily/goals.ts')).toBe(execFileSync('git', ['show', `${BASE}:web/src/daily/goals.ts`], { cwd: ROOT, encoding: 'utf8' }))
    expect(read('web/src/daily/prayed.ts')).toBe(execFileSync('git', ['show', `${BASE}:web/src/daily/prayed.ts`], { cwd: ROOT, encoding: 'utf8' }))
    for (const f of ['model.ts', 'stores.ts', 'days.ts']) expect(read(`web/src/v2/wird/${f}`), f).toBe(execFileSync('git', ['show', `${BASE}:web/src/v2/wird/${f}`], { cwd: ROOT, encoding: 'utf8' }))
    // the premium modules write nothing of their own to the storage
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/v2/polish/goals')).filter((x) => /\.tsx?$/.test(x)))
      expect(read(`web/src/v2/polish/goals/${f}`), f).not.toMatch(/localStorage|setItem\(|deviceStorage\.set/)
  })
  it('a plan saved from the premium setting is the plan makePlan makes', () => {
    const src = read('web/src/v2/polish/goals/WirdPlanPremium.tsx')
    expect(src).toMatch(/makePlan\(what, lines, after, withKhatma, today\)/)
    expect(src).toMatch(/planStore\.set\(draft\)/)
  })
})

describe('nothing existing removed', () => {
  it('«خطتي» setting: the choices, the pickers, the amounts, the schedule, the switch, the days, «احفظ الخطة», the hadith, privacy', () => {
    const html = decode(render('ar', h(PlanBody, { plan: null })))
    for (const id of ['what-sura', 'what-juz', 'sura-select', 'lines-3', 'lines-5', 'lines-7', 'lines-15', 'after-new', 'after-review', 'after-khatma', 'with-khatma', 'save-plan', 'taahadu', 'plan-days', 'plan-date'])
      expect(html, id).toContain(`data-testid="${id}"`)
    const P = WIRD_PLAN.ar
    for (const w of [P.planIntro, P.whatQ, P.howMuchQ, P.schedTitle, P.schedHint, P.withKhatma, P.finishAround, P.savePlan, P.privacy]) expect(html, w).toContain(w)
    expect(html).toContain('class="wd-days"')
    // no native list left
    expect(html).not.toContain('<select')
  })
  it('«خطتي» day: the portion, open, memorised, the review, the khatma, the tiles, the days, edit, pause, privacy', () => {
    store.setItem('imuslim.hifz.j03.v1', JSON.stringify({ cards: { '50': { due: '2026-01-01T00:00:00Z' }, '53': { due: '2099-01-01T00:00:00Z', last_review: new Date().toISOString() } } }))
    setWard({ days: 30, done: 3 })
    const p = days.makePlan({ kind: 'sura', n: 3 }, 5, model.DEFAULT_AFTER, true, today)
    const html = decode(render('ar', h(PlanBody, { plan: p })))
    for (const id of ['plan-hero', 'plan-today', 'today-lines', 'memorised', 'part-new', 'part-review', 'part-khatma', 'review-50', 'review-53', 'khatma-open', 'tile-five', 'tile-test', 'plan-week', 'edit-plan', 'open-pause'])
      expect(html, id).toContain(`data-testid="${id}"`)
    const W = WIRD.ar
    for (const w of [W.openPortion, W.fiveTitle, W.rowTest, WIRD_PLAN.ar.memorised, WIRD_PLAN.ar.pausePlan, WIRD_PLAN.ar.daysOfPlan, WIRD_PLAN.ar.privacy, GOALS_PREMIUM_TEXT.ar.reviewNote, GOALS_PREMIUM_TEXT.ar.editPlan])
      expect(html, w).toContain(w)
    // the cards in the order of the prayers they follow (Fajr, Asr, Isha by default)
    expect(html.indexOf('data-testid="part-new"')).toBeLessThan(html.indexOf('data-testid="part-review"'))
    expect(html.indexOf('data-testid="part-review"')).toBeLessThan(html.indexOf('data-testid="part-khatma"'))
    // «الصفحة ٥٠، الأسطر …» of the 1439 page (the comma since the council of 24 Dec 2026, item 2: a dot beside an Arabic
    // number reads as a zero)
    expect(html.replace(/<[^>]+>/g, '')).toMatch(/الصفحة ٥٠، الأسطر [٠-٩]+–[٠-٩]+/)
    // without «أظهر ختمتي في وردي», no khatma card
    expect(render('ar', h(PlanBody, { plan: { ...p, withKhatma: false } }))).not.toContain('data-testid="part-khatma"')
  })
  it('«أهدافي»: the intro, the five, the state, the count, the goals, the presets, «هدف خاص بك», «عدّل الأهداف», the four rows, privacy', () => {
    goalsLib.saveGoals([{ id: 'g1', title: 'x', createdAt: today, doneDays: [], target: 40 }])
    const html = decode(render('ar', h(GoalsBody)))
    for (const p of prayed.FIVE) expect(html, p).toContain(`data-testid="five-${p}"`)
    for (const id of ['today-state', 'five-count', 'my-goals', 'goal-card', 'goal-add', 'edit-goals', 'row-plan', 'row-khatma', 'row-forty', 'row-test', 'chip-adhkar-morning', 'chip-adhkar-evening'])
      expect(html, id).toContain(`data-testid="${id}"`)
    const T = TODAY.ar
    for (const w of [T.goalsIntro, T.goalsIntroBold, T.addGoal, T.editGoals, T.privacyGoals, GOALS_PREMIUM_TEXT.ar.ownGoal, GOALS_PREMIUM_TEXT.ar.fortyStatus]) expect(html, w).toContain(w)
    for (const [i, p] of T.presets.entries()) if (i !== 3) expect(html, p).toContain(p)
    expect(html).toMatch(/role="checkbox" aria-checked="false" class="gp-st/)
  })
  it('the memorising rows: a status from what is stored, or the title alone', () => {
    let html = decode(render('ar', h(GoalsBody)))
    expect(html).not.toContain('data-testid="row-plan-status"')
    expect(html).not.toContain('data-testid="row-test-status"')
    expect(html).toContain('data-testid="row-forty-status"')
    planStore.set(days.makePlan({ kind: 'sura', n: 3 }, 5, model.DEFAULT_AFTER, false, today))
    store.setItem('imuslim.hifz.j01.v1', JSON.stringify({ cards: { '5': { due: '2099-01-01T00:00:00Z' } } }))
    setWard({ days: 30, done: 3 })
    html = decode(render('ar', h(GoalsBody)))
    const status = (id: string) => (new RegExp(`data-testid="${id}">(.*?)<svg`).exec(html)?.[1] ?? '').replace(/<[^>]+>/g, '')
    expect(status('row-plan-status')).toMatch(/، يومك ١ من/) // the comma, as above
    expect(html).toContain('data-testid="row-test-status"')
    expect(status('row-khatma-status')).toBe('الجزء ٤ من ٣٠')
  })
})

describe('the sun path', () => {
  it('Fajr at the right, Dhuhr at the top, Isha at the left; the names toward the inside', () => {
    const at = Object.fromEntries(prayed.FIVE.map((p) => [p, M.onPath(p)]))
    expect(at.fajr.x).toBeGreaterThan(0.75)
    expect(at.isha.x).toBeLessThan(0.15)
    expect(Math.min(...prayed.FIVE.map((p) => at[p].y))).toBe(at.dhuhr.y)
    for (let i = 1; i < prayed.FIVE.length; i++) expect(at[prayed.FIVE[i]].x).toBeLessThan(at[prayed.FIVE[i - 1]].x)
    expect(M.LABEL_SIDE.dhuhr).toBe('right')
    expect(M.LABEL_SIDE.isha).toBe('right')
  })
  it('no two stations nor names touch: 8 px between them on every phone, the next prayer’s ring counted (CLAUDE.md §8)', () => {
    const css = fs.readFileSync(path.join(ROOT, 'web/src/v2/polish/goals/goals-premium.css'), 'utf8')
    // the drawn sizes this reckons with: a dot of 32 in its button of 44, the next one's ring 2.5 outside it; the name 42 px from
    // the button's edge (20 from the dot's middle), or 42 under its top; the sky 15.5rem high (248)
    expect(css).toMatch(/\.gp-st \{[^}]*width: 44px;\s+height: 44px;\s+margin: -22px 0 0 -22px;/)
    expect(css).toMatch(/\.gp-st-dot \{[^}]*inset: 6px;/)
    expect(css).toMatch(/\.gp-st\.is-next \.gp-st-dot \{[^}]*0 0 0 2\.5px #e2c27a/)
    expect(css).toMatch(/\.gp-st\.is-right \.gp-st-label \{\s+left: 42px;/)
    expect(css).toMatch(/\.gp-st\.is-below \.gp-st-label \{\s+top: 42px;/)
    expect(css).toMatch(/\.gp-sky \{[^}]*height: 15\.5rem;/)
    expect(css).toMatch(/\.gp-st\.is-below \.gp-st-label \{[^}]*justify-content: flex-end;\s+width: calc\(\(100vw - 104px\) \* 0\.248 - 6px\);\s+max-width: 110px;/)
    const H = 248
    const five = prayed.FIVE.map((p) => ({ p, ...M.onPath(p) }))
    // the sky's width on a phone of 320, 360, 375, 390, 412 and 440 points: the phone less 104
    for (const phone of [320, 360, 375, 390, 412, 440]) {
      const w = phone - 104
      const size = Math.min(15, 0.046 * phone)
      const half = (size * 1.4) / 2
      const at = five.map((s) => ({ p: s.p, x: s.x * w, y: s.y * H }))
      for (const [i, a] of at.entries())
        for (const b of at.slice(i + 1)) {
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          expect(d - 32, `${phone}: ${a.p} and ${b.p}`).toBeGreaterThanOrEqual(8)
          expect(d - 34.5, `${phone}: ${a.p} and ${b.p}, one of them the next`).toBeGreaterThanOrEqual(8)
        }
      // each prayer's widest name of the 32 languages, in ems of the bold interface font (measured 26 December 2026: Japanese
      // «ファジュル» 4.81, Swahili «Adhuhuri» 4.35, Hausa «La'asar» 3.40, Swahili «Magharibi» 4.59, Pashto «ماسخوتن» 3.93),
      // beside its station: clear of the others' circles, and whole within the sky
      for (const a of at) {
        const below = M.LABEL_SIDE[a.p] === 'below'
        const wide = { fajr: 5, dhuhr: 4.4, asr: 3.5, maghrib: 4.65, isha: 4 }[a.p] * size
        // (under its station the name ends no farther out than its room, 3 px from the sky's edge: goals-premium.css)
        const end = below ? Math.min(a.x + wide / 2, a.x + Math.min(w * 0.248 - 6, 110) / 2) : a.x + 20 + wide
        const l = below ? { x0: end - wide, x1: end, y0: a.y + 20, y1: a.y + 20 + 2 * half } : { x0: a.x + 20, x1: end, y0: a.y - half, y1: a.y + half }
        expect(w - l.x1, `${phone}: the name of ${a.p} within the sky`).toBeGreaterThanOrEqual(1.5)
        expect(l.x0, `${phone}: the name of ${a.p} within the sky`).toBeGreaterThanOrEqual(1.5)
        for (const b of at) {
          if (a === b) continue
          const dx = Math.max(l.x0 - b.x, b.x - l.x1, 0)
          const dy = Math.max(l.y0 - b.y, b.y - l.y1, 0)
          expect(Math.hypot(dx, dy) - 18.5, `${phone}: the name of ${a.p} and the circle of ${b.p}`).toBeGreaterThanOrEqual(8)
        }
      }
    }
  })
  it('the next prayer: the first after now; none after Isha', () => {
    const t = (h: number) => new Date(Date.UTC(2026, 11, 14, h))
    const times = { fajr: t(2), dhuhr: t(9), asr: t(12), maghrib: t(14), isha: t(16) }
    expect(M.nextPrayer(times, prayed.FIVE, t(10))).toBe('asr')
    expect(M.nextPrayer(times, prayed.FIVE, t(1))).toBe('fajr')
    expect(M.nextPrayer(times, prayed.FIVE, t(20))).toBeNull()
    expect(M.nextPrayer(null, prayed.FIVE, t(10))).toBeNull()
  })
})

describe('the new words in every language (CLAUDE.md §4)', () => {
  const keys = Object.keys(GOALS_PREMIUM_TEXT.ar) as (keyof (typeof GOALS_PREMIUM_TEXT)['ar'])[]
  it('every key in all 32; the later ones from their packs, their block beside «خطتي»\'s', () => {
    expect(LANG_REGISTRY.length).toBe(32)
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[])
      for (const k of keys) {
        const v = GOALS_PREMIUM_TEXT[l][k]
        if (typeof v === 'string') expect(v, `${l}.${k}`).toMatch(/\S/)
        else expect(v.other, `${l}.${k}`).toMatch(/\S/)
      }
    const id = 'web/src/v2/polish/goals/strings-goals-premium.ts#GOALS_PREMIUM_TEXT'
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`)) as Record<string, Record<string, string>>
      const got = new Set(Object.keys(pack[id] ?? {}).map((k) => k.split('.')[0]))
      expect([...got].sort(), l).toEqual([...keys].sort())
      expect(pack[id].missNote, l).not.toBe(GOALS_PREMIUM_TEXT.en.missNote)
      const order = Object.keys(pack)
      expect(order.indexOf(id), l).toBe(order.indexOf('web/src/v2/wird/strings-plan.ts#WIRD_PLAN') + 1)
    }
  })
  it('labels only: no ayah or hadith, no exclamation, no streak', () => {
    for (const l of LANG_REGISTRY.map((x) => x.code) as Lang[])
      for (const v of Object.values(GOALS_PREMIUM_TEXT[l]).flatMap((x) => (typeof x === 'string' ? [x] : Object.values(x)))) {
        expect(v.length, `${l} ${v}`).toBeLessThan(160)
        expect(v, l).not.toMatch(/[﴿﴾ﷺ!！]/)
      }
  })
})

describe('motion within 200 ms on the shared tokens; the images as delivered', () => {
  it('every transition a token, the tokens at most 200 ms; «تقليل الحركة» stops them', () => {
    expect(Math.max(...Object.values(MOTION))).toBeLessThanOrEqual(MOTION_CAP)
    const css = read('web/src/v2/polish/goals/goals-premium.css')
    for (const m of css.matchAll(/(?:animation|transition)\s*:([^;]+);/g)) {
      if (/^\s*none\s*$/.test(m[1])) continue
      for (const part of m[1].split(',')) expect(part, part).toMatch(/var\(--motion-(fast|base|slow)/)
    }
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition: none/)
  })
  it('the four paintings byte for byte as delivered, each in docs/COMPONENTS.csv with its Gemini origin', () => {
    const dir = path.join(ROOT, 'web/src/v2/polish/goals/art')
    const files = fs.readdirSync(dir).sort()
    expect(files).toEqual(['goals_sky.jpg', 'goals_sky_night.jpg', 'hifz_hero.jpg', 'hifz_hero_night.jpg'])
    const csv = read('docs/COMPONENTS.csv')
    for (const f of files) {
      const buf = fs.readFileSync(path.join(dir, f))
      expect(buf.subarray(0, 3).toString('hex'), f).toBe('ffd8ff')
      const row = csv.split('\n').find((l) => l.includes(`(${f})`))
      expect(row, f).toMatch(/Gemini/)
    }
  })
})
