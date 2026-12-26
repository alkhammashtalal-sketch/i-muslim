// «خطتي» and «أهدافي» in the premium design (relay/w1/topics/goals-premium.md B15, addenda 17:45 and 18:05;
// web/src/v2/polish/goals), on a build with VITE_POLISH_GOALS=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes
// (Playwright, not the simulator: so named in the shots, «ليس محاكي»), by day (12:30) and by night (22:00):
//   1 setting a plan: the preview's «تختمها في N يومًا» equal to the plan's days counted from the Mushaf (the model, here
//     in Node), the surah's sheet (a dialog, a radio group, Esc closes it, a choice changes the preview's name, days and
//     gold lines), the amounts change the days, the prayers' sheets; nothing under the clock or the island; ink; sizes;
//   2 the daily face with a saved plan (day 17 of Al Imran at five lines, the review due and reviewed, the khatma shown):
//     the painting by day and by night, the ring, the three cards in the prayers' order, «حفظت ورد اليوم» marks the day,
//     the tiles, «أيام الخطة», «عدّل الخطة» and «أوقف الخطة أيامًا» open their sheets;
//   3 «أهدافي» with goals (one at 12 of 40 days) and twelve full days: the five on the path (Fajr right, Isha left,
//     Dhuhr on top, the next ringed in gold), a prayer marked lapis, the count, the goal cards and their forty dots, the
//     presets, «هدف خاص بك», «عدّل الأهداف», the memorising rows; by night the night sky and light names;
//   4 widths 320 and 390 in ar, en, ur and the three longest languages of the new words; nothing wider than the screen;
//   5 the phone's largest text (--phone-scale 2): nothing wider than the screen, nothing cut.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_GOALS=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5415
//   BASE_URL=http://localhost:5415 SHOTS=<dir> npx playwright test e2e/goals-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { farOff, inkCentred, type Ink } from './helpers/ink'
import { HAVE_ROWS, surasOut, workerRoutes } from './helpers/worker-data'
import { GOALS_PREMIUM_TEXT } from '../src/v2/polish/goals/strings-goals-premium'
import { ORNATE } from '../playwright.config'

// The plan's days counted here on their own from the 1439 print's lines (src/quran/mushaf/lines-1439.json: the first
// word of each line), as days.ts counts them: a day takes the whole ayat that end within its lines (one at the least).
type Pos = [number, number]
const read = (f: string) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'))
const LINES: [number, number, number][] = (read('../src/quran/mushaf/lines-1439.json').pages as string[]).flatMap((p) =>
  p.split(' ').flatMap((x) => {
    const m = /^(\d+):(\d+):(\d+)/.exec(x)
    return m ? [[+m[1], +m[2], +m[3]] as [number, number, number]] : []
  }),
)
const AYAT = read('../src/v2/reading/quran-meta.json').suraAyat as number[]
const JUZ = read('../src/v2/reading/quran-meta.json').juz as Pos[]
const nextOf = ([s, a]: Pos): Pos => (a < AYAT[s] ? [s, a + 1] : [s + 1, 1])
const cmp = (x: number[], y: number[]) => x[0] - y[0] || x[1] - y[1] || (x[2] ?? 1) - (y[2] ?? 1)
const lineAt = (p: Pos) => LINES.reduce((k, l, i) => (cmp(l, p) <= 0 ? i : k), 0)
const endLine = (p: Pos) => {
  if (p[0] === 114 && p[1] === 6) return LINES.length - 1
  const n = nextOf(p)
  const k = lineAt(n)
  return LINES[k][0] === n[0] && LINES[k][1] === n[1] && LINES[k][2] === 1 ? k - 1 : k
}
function rangeOf(what: { kind: 'sura' | 'juz'; n: number }): { from: Pos; to: Pos } {
  if (what.kind === 'sura') return { from: [what.n, 1], to: [what.n, AYAT[what.n]] }
  const from = JUZ[what.n - 1]
  const after = JUZ[what.n]
  return { from, to: !after ? [114, 6] : after[1] > 1 ? [after[0], after[1] - 1] : [after[0] - 1, AYAT[after[0] - 1]] }
}
function endsOf(what: { kind: 'sura' | 'juz'; n: number }, per: number): Pos[] {
  const { from, to } = rangeOf(what)
  const ends: Pos[] = []
  let at = from
  while (cmp(at, to) <= 0) {
    const first = lineAt(at)
    let end = at
    for (let p = at; cmp(p, to) <= 0 && endLine(p) - first + 1 <= per; p = nextOf(p)) end = p
    ends.push(end)
    at = nextOf(end)
  }
  return ends
}
const planDays = (what: { kind: 'sura' | 'juz'; n: number }, per: number) => endsOf(what, per)

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
type Device = { key: string; w: number; h: number; safe: number; bottom: number }
const DEVICES: Device[] = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-14T12:30:00+03:00', night: '2026-12-14T22:00:00+03:00' } as const
const TODAY = '2026-12-14'
const AFTER = { new: 'fajr', review: 'asr', khatma: 'isha' } as const

/** The three languages whose new words are the longest (by their total length). */
const LONGEST = (Object.keys(GOALS_PREMIUM_TEXT) as (keyof typeof GOALS_PREMIUM_TEXT)[])
  .filter((l) => !['ar', 'en', 'ur'].includes(l))
  .map((l) => [l, JSON.stringify(GOALS_PREMIUM_TEXT[l]).length] as const)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 3)
  .map((x) => x[0])

/** The plan of the shots: Al Imran at five lines, from 28 November, sixteen days memorised: today is its 17th. */
const PLAN = { v: 1, what: { kind: 'sura', n: 3 }, lines: 5, after: AFTER, withKhatma: true, from: [3, 1], ends: endsOf({ kind: 'sura', n: 3 }, 5), done: 16, start: '2026-11-28' }
const DAY = (n: number) => `2026-11-${String(n).padStart(2, '0')}`
const GOALS = [
  { id: 'g1', title: 'صلاة الفجر في المسجد', createdAt: '2026-11-01', doneDays: Array.from({ length: 12 }, (_, i) => DAY(i * 2 + 1)), target: 40 },
  { id: 'g2', title: 'أذكار المساء', createdAt: '2026-11-01', doneDays: Array.from({ length: 25 }, (_, i) => DAY(i + 1)), target: 30, adhkar: 'evening' },
]
const FULL = Array.from({ length: 12 }, (_, i) => DAY(i + 2))

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

type Seed = { plan?: boolean; goals?: boolean }
async function open(page: Page, d: Device, lang: string, at: keyof typeof TIMES, url: string, seed: Seed, testId: string) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['sura'], { samples: true })
  // GitHub has the repository's samples alone, with no ayah of al-Mulk: its name here as the reader's data has it
  if (!HAVE_ROWS) await page.route(/\/api\/suras(\?|$)/, (r) => r.fulfill({ json: [...surasOut(), { n: 67, name: 'الملك', ayat: 30, page: 562 }] }))
  await page.addInitScript(
    ([l, s]) => {
      // once a tab and a seed: a page opened again keeps what the test did
      const once = `gp-seeded-${Object.keys(s).join(',')}`
      if (sessionStorage.getItem(once)) return
      sessionStorage.setItem(once, '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
    },
    [lang, seeds(seed)] as const,
  )
  await page.goto(url)
  await expect(page.getByTestId(testId)).toBeVisible({ timeout: 90_000 })
  await expect(page.getByTestId(testId)).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
  await settle(page)
}
function seeds(s: Seed): Record<string, string> {
  const out: Record<string, string> = {}
  if (s.plan) {
    out['muslim.wird.v1'] = JSON.stringify(PLAN)
    // the review: page 50 due, page 53 reviewed today; the khatma at its fourth part
    out['imuslim.hifz.j03.v1'] = JSON.stringify({ cards: { '50': { due: '2026-12-10T00:00:00Z', last_review: '2026-12-03T08:00:00Z' }, '53': { due: '2026-12-20T00:00:00Z', last_review: '2026-12-14T07:00:00+03:00' } } })
    out['muslim.reading.v1'] = JSON.stringify({ bookmarks: [], notes: [], ward: { days: 30, done: 3, reminder: false, since: '2026-12-01' }, favReciters: [] })
  }
  if (s.goals) {
    out['muslim.goals.v1'] = JSON.stringify(GOALS)
    out['muslim.prayed.v1'] = JSON.stringify({ full: FULL, day: TODAY, prayed: ['fajr'] })
  }
  return out
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}
async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  const r = await inkCentred(page, page.locator(sel), axes)
  for (const x of r.all as Ink[])
    INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  // (the Mac judges the 1.5 px, with the phone's own drawing of the fonts: mawaqif 60 passed and goals 38, 26 December 2026)
  if (process.platform !== 'linux') return r.bad
  return farOff(r.bad)
}
async function shot(page: Page, name: string, full = false) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  if (full) {
    // the page scrolls inside .pe: shot it whole by letting it grow for a moment
    const tag = await page.addStyleTag({ content: 'html,body,#root,.app,.v2-shell,.scroll,.dt-screen.pe{height:auto!important;max-height:none!important;overflow:visible!important}' })
    await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`), fullPage: true })
    await tag.evaluate((x) => x.remove())
    return
  }
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}
// in the middle of the screen: the header stays at the top when the page scrolls
const toView = (page: Page, testId: string) => page.getByTestId(testId).first().evaluate((x) => x.scrollIntoView({ block: 'center' }))

/** The header clear of the clock and the island; nothing of the page above it at rest. */
async function clearOfTop(page: Page, d: Device) {
  const title = await page.locator('.ph-title, [data-testid="painted-header"] h1').first().boundingBox()
  expect(title!.y, 'the title under the status bar').toBeGreaterThanOrEqual(d.safe)
  const back = await page.locator('.ph-back').first().boundingBox()
  expect(back!.y, 'the back button under the status bar').toBeGreaterThanOrEqual(d.safe)
}
/** Every text at least 13 px; every target of these screens at least 44. */
async function sizes(page: Page) {
  const small = await page.locator('.pe-main').evaluate((main) => {
    const out: string[] = []
    for (const el of main.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg') || !el.getClientRects().length) continue
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      if (!own) continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden' || el.closest('[aria-hidden="true"]:not(.gp-st-label)')) continue
      if (parseFloat(st.fontSize) < 12.99) out.push(`${el.className} ${st.fontSize} «${el.textContent!.trim().slice(0, 20)}»`)
    }
    return out
  })
  expect(small, 'text under 13 px').toEqual([])
  const tiny = await page
    .locator('.gp-st, .gp-gtick, .gp-chip, .pe-link, .pe-btn, .pe-cta, .gp-when, .gp-amount, .gp-rev-p, .gp-tile, .gp-hrow, .gp-statechip, .mq-seg button, .gp-khatma, .ph-back')
    .evaluateAll((els) => els.filter((e) => e.getClientRects().length).map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => (r as DOMRect).height < 43.5 || (r as DOMRect).width < 43.5).map(([c, r]) => `${c} ${(r as DOMRect).width}×${(r as DOMRect).height}`))
  expect(tiny, 'targets under 44').toEqual([])
}
/** Nothing wider than the screen; no word cut in its box. */
async function fits(page: Page) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const wide: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('.pe-main *')) {
      if (el.closest('svg, .gp-sky') || !el.getClientRects().length) continue
      const b = el.getBoundingClientRect()
      if (b.right > vw + 0.5 || b.left < -0.5) wide.push(`${el.className} ${b.left.toFixed(1)}–${b.right.toFixed(1)}`)
      else if (!el.classList.contains('sr-only') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'hidden')
        wide.push(`cut ${el.className}`)
    }
    // the station names inside the sky
    for (const sky of document.querySelectorAll<HTMLElement>('.gp-sky')) {
      const s = sky.getBoundingClientRect()
      for (const l of sky.querySelectorAll<HTMLElement>('.gp-st-label')) {
        // (the word itself: Fajr's stands in a box of its own, whose room it may pass)
        const word = document.createRange()
        word.selectNodeContents(l)
        const b = word.getBoundingClientRect()
        if (b.left < s.left + 1 || b.right > s.right - 1) wide.push(`label out of the sky «${l.textContent}»`)
      }
    }
    return wide.slice(0, 12)
  })
  expect(r, 'wider than the screen').toEqual([])
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      const G = GOALS_PREMIUM_TEXT[lang]

      test(`1 setting ${tag}: N days from the Mushaf, the pickers, the preview updating; top clear; ink; sizes`, async ({ page }) => {
        await open(page, d, lang, at, '/today/wird', {}, 'wird-plan-premium')
        await clearOfTop(page, d)
        await expect(page.locator('select')).toHaveCount(0)
        const n3 = planDays({ kind: 'sura', n: 3 }, 5)!.length
        await expect(page.getByTestId('plan-days')).toHaveAttribute('data-days', String(n3))
        await shot(page, `plan-setup-${tag}-1-top`)
        // the surah's sheet: a dialog, a radio group, Esc closes it
        await page.getByTestId('sura-select').click()
        const sheet = page.getByRole('dialog')
        await expect(sheet).toBeVisible()
        await expect(sheet.getByRole('radiogroup')).toBeVisible()
        await expect(sheet.getByRole('radio', { checked: true })).toHaveAttribute('data-value', '3')
        await page.waitForTimeout(250)
        await shot(page, `plan-setup-${tag}-2-sura-sheet`)
        await page.keyboard.press('Escape')
        await expect(sheet).toBeHidden()
        // a choice: Al-Mulk (67); the name, the days and the page change
        await page.getByTestId('sura-select').click()
        await sheet.locator('[data-value="67"]').scrollIntoViewIfNeeded()
        await sheet.locator('[data-value="67"]').click()
        await expect(sheet).toBeHidden()
        const n67 = planDays({ kind: 'sura', n: 67 }, 5)!.length
        await expect(page.getByTestId('plan-days')).toHaveAttribute('data-days', String(n67))
        // the surah's name as the reader's data has it, in Arabic in every language
        await expect(page.getByTestId('plan-name')).toContainText('الملك')
        const gold = await page.getByTestId('plan-page').getAttribute('data-gold')
        // the amount: fifteen lines a day
        await page.getByTestId('lines-15').click()
        await expect(page.getByTestId('lines-15')).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByTestId('plan-days')).toHaveAttribute('data-days', String(planDays({ kind: 'sura', n: 67 }, 15)!.length))
        // the day's lines in gold follow the amount
        await expect(page.getByTestId('plan-page')).not.toHaveAttribute('data-gold', gold!)
        // the juz: the switch and its sheet
        await page.getByTestId('what-juz').click()
        await expect(page.getByTestId('gp-switch')).toHaveClass(/is-second/)
        await expect(page.getByTestId('plan-days')).toHaveAttribute('data-days', String(planDays({ kind: 'juz', n: 30 }, 15)!.length))
        await page.getByTestId('juz-select').click()
        await sheet.locator('[data-value="29"]').click()
        await expect(page.getByTestId('plan-days')).toHaveAttribute('data-days', String(planDays({ kind: 'juz', n: 29 }, 15)!.length))
        await page.getByTestId('what-sura').click()
        await page.getByTestId('lines-5').click()
        // the prayers' sheet
        await page.getByTestId('after-review').scrollIntoViewIfNeeded()
        await page.getByTestId('after-review').click()
        await expect(sheet.getByRole('radio', { checked: true })).toHaveAttribute('data-value', 'asr')
        await sheet.locator('[data-value="maghrib"]').click()
        await expect(page.getByTestId('after-review')).toHaveAttribute('data-after', 'maghrib')
        await toView(page, 'plan-preview')
        await settle(page)
        await shot(page, `plan-setup-${tag}-3-preview`)
        await toView(page, 'gp-schedule')
        await settle(page)
        await shot(page, `plan-setup-${tag}-4-schedule`)
        await sizes(page)
        await fits(page)
        const bad = [...(await ink(page, tag, '.pe-cta', 'both')), ...(await ink(page, tag, '.gp-change', 'both')), ...(await ink(page, tag, '.mq-seg button', 'both')), ...(await ink(page, tag, '.pe-cart', 'y')), ...(await ink(page, tag, '.gp-amount-l', 'y'))]
        expect(bad, `${tag}: centred by ink`).toEqual([])
      })

      test(`2 the daily face ${tag}: painting, ring, three cards, marking the day, tiles, the week, edit and pause`, async ({ page }) => {
        await open(page, d, lang, at, '/today/wird', { plan: true }, 'wird-plan-premium')
        await clearOfTop(page, d)
        await expect(page.getByTestId('gp-ring')).toHaveAttribute('data-value', '16')
        await expect(page.getByTestId('gp-ring')).toHaveAttribute('data-total', String(PLAN.ends.length))
        await expect(page.locator(at === 'night' ? '.gp-hero-night' : '.gp-hero-day')).toBeVisible()
        await expect(page.locator(at === 'night' ? '.gp-hero-day' : '.gp-hero-night')).toBeHidden()
        await expect(page.getByTestId('plan-finish')).toBeVisible()
        await shot(page, `plan-today-${tag}-1-top`)
        const parts = await page.locator('[data-testid^="part-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')))
        expect(parts).toEqual(['part-new', 'part-review', 'part-khatma'])
        await expect(page.getByTestId('review-50')).not.toHaveClass(/is-done/)
        await expect(page.getByTestId('review-53')).toHaveClass(/is-done/)
        await expect(page.getByTestId('today-lines')).toContainText(lang === 'ar' ? 'الصفحة' : 'Page')
        await toView(page, 'part-new')
        await settle(page)
        await shot(page, `plan-today-${tag}-2-cards`)
        await page.getByTestId('memorised').click()
        await expect(page.getByTestId('memorised')).toHaveAttribute('aria-pressed', 'true')
        await expect(page.getByTestId('gp-ring')).toHaveAttribute('data-value', '17')
        await expect(page.locator('.gp-week-days li')).toHaveCount(7)
        await expect(page.locator('.gp-week-days li[data-state="today"]')).toHaveCount(1)
        await expect(page.locator('.gp-week-days li.is-missed')).toHaveCount(0)
        await toView(page, 'tile-five')
        await settle(page)
        await shot(page, `plan-today-${tag}-3-week`)
        await page.getByTestId('edit-plan').click()
        await expect(page.getByTestId('edit-sheet')).toBeVisible()
        await page.waitForTimeout(250)
        await shot(page, `plan-today-${tag}-4-edit-sheet`)
        await page.keyboard.press('Escape')
        await page.getByTestId('open-pause').click()
        await expect(page.getByTestId('pause-sheet')).toBeVisible()
        await page.keyboard.press('Escape')
        await page.getByTestId('memorised').click()
        await expect(page.getByTestId('gp-ring')).toHaveAttribute('data-value', '16')
        await sizes(page)
        await fits(page)
        const bad = [...(await ink(page, tag, '.gp-acts .pe-btn', 'y')), ...(await ink(page, tag, '.gp-ring-n', 'both')), ...(await ink(page, tag, '.gp-day', 'both')), ...(await ink(page, tag, '.gp-rev-p .gp-tick', 'both'))]
        expect(bad, `${tag}: centred by ink`).toEqual([])
        expect(G.dayOf).toContain('{n}')
      })

      test(`3 «أهدافي» ${tag}: the sun path, a prayer marked, the count, goals at 12 of 40, presets, rows`, async ({ page }) => {
        await open(page, d, lang, at, '/today/goals', { goals: true }, 'goals-premium')
        await clearOfTop(page, d)
        await expect(page.locator(at === 'night' ? '.gp-sky-night' : '.gp-sky-day')).toBeVisible()
        const box = async (p: string) => (await page.getByTestId(`five-${p}`).boundingBox())!
        const [fa, dh, as, ma, is] = await Promise.all(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(box))
        expect(fa.x).toBeGreaterThan(dh.x)
        expect(dh.x).toBeGreaterThan(as.x)
        expect(as.x).toBeGreaterThan(ma.x)
        expect(ma.x).toBeGreaterThan(is.x)
        for (const b of [fa, as, ma, is]) expect(dh.y).toBeLessThan(b.y)
        await expect(page.getByTestId('five-fajr')).toHaveAttribute('aria-checked', 'true')
        // the next prayer at 12:30 in Riyadh is Asr; after Isha none
        await expect(page.locator('.gp-st.is-next')).toHaveCount(at === 'day' ? 1 : 0)
        if (at === 'day') await expect(page.locator('.gp-st.is-next')).toHaveAttribute('data-testid', 'five-asr')
        await expect(page.getByTestId('five-count')).toHaveAttribute('data-n', '12')
        await toView(page, 'gp-five')
        await settle(page)
        await shot(page, `goals-${tag}-1-sky`)
        await page.getByTestId('five-dhuhr').click()
        await expect(page.getByTestId('five-dhuhr')).toHaveAttribute('aria-checked', 'true')
        await expect(page.getByTestId('five-dhuhr').locator('.gp-st-dot')).toHaveCSS('background-color', 'rgb(30, 58, 107)')
        const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.prayed.v1')!))
        expect(stored.prayed).toEqual(['fajr', 'dhuhr'])
        expect(Object.keys(stored).sort()).toEqual(['day', 'full', 'prayed'])
        await page.getByTestId('five-dhuhr').click()
        await expect(page.getByTestId('five-dhuhr')).toHaveAttribute('aria-checked', 'false')
        // the goals: 12 of 40 with forty dots, twelve lit
        const card = page.getByTestId('goal-card').first()
        await expect(card.getByTestId('goal-count')).toContainText(lang === 'ar' ? '١٢' : '12')
        await expect(card.locator('.gp-dots i')).toHaveCount(40)
        await expect(card.locator('.gp-dots i.is-on')).toHaveCount(12)
        await card.getByRole('checkbox').click()
        await expect(card.getByRole('checkbox')).toHaveAttribute('aria-checked', 'true')
        await expect(card.locator('.gp-dots i.is-on')).toHaveCount(13)
        await card.getByRole('checkbox').click()
        await toView(page, 'my-goals')
        await settle(page)
        await shot(page, `goals-${tag}-2-goals`)
        await expect(page.getByTestId('chip-adhkar-morning')).toBeVisible()
        await expect(page.getByTestId('chip-adhkar-evening')).toHaveCount(0)
        await expect(page.getByTestId('goal-add')).toContainText(G.ownGoal)
        await page.getByTestId('goal-add').click()
        await expect(page.getByTestId('goal-name')).toBeVisible()
        await page.keyboard.press('Escape')
        await page.getByTestId('edit-goals').click()
        await expect(page.getByTestId('hide-five')).toBeVisible()
        await page.getByTestId('edit-goals').click()
        await toView(page, 'row-plan')
        await settle(page)
        await shot(page, `goals-${tag}-3-hifz`)
        await page.getByTestId('today-state').click()
        await expect(page.getByRole('dialog')).toBeVisible()
        await page.keyboard.press('Escape')
        await sizes(page)
        await fits(page)
        const bad = [...(await ink(page, tag, '.gp-st-dot', 'both')), ...(await ink(page, tag, '.gp-statechip', 'y')), ...(await ink(page, tag, '.gp-chip', 'both')), ...(await ink(page, tag, '.gp-gtick .gp-tick', 'both')), ...(await ink(page, tag, '.gp-medal-n', 'both')), ...(await ink(page, tag, '.gp-five .pe-cart', 'y'))]
        expect(bad, `${tag}: centred by ink`).toEqual([])
        if (d.key === 'iphone-17-pro-max') await shot(page, `goals-${tag}-0-whole`, true)
      })
    }

// 4 widths 320 and 390 in ar, en, ur and the three longest; 5 the largest text
for (const w of [320, 390])
  // (and Japanese, whose name for Fajr is the widest under the sun's path)
  for (const lang of new Set(['ar', 'en', 'ur', ...LONGEST, 'ja'] as const)) {
    const d: Device = { key: `w${w}`, w, h: 800, safe: 47, bottom: 34 }
    test(`4 width ${w} ${lang}: the setting, the daily face and «أهدافي» fit`, async ({ page }) => {
      await open(page, d, lang, 'day', '/today/wird', { plan: true, goals: true }, 'wird-plan-premium')
      await fits(page)
      await sizes(page)
      if (['ar', 'en'].includes(lang) || w === 320) await shot(page, `width-${w}-${lang}-plan-today`)
      await page.goto('/today/goals')
      await expect(page.getByTestId('goals-premium')).toBeVisible({ timeout: 60_000 })
      await settle(page)
      await fits(page)
      await sizes(page)
      await toView(page, 'gp-five')
      if (['ar', 'en'].includes(lang) || w === 320) await shot(page, `width-${w}-${lang}-goals`)
      await page.evaluate(() => localStorage.removeItem('muslim.wird.v1'))
      await page.goto('/today/wird')
      await expect(page.getByTestId('plan-preview')).toBeVisible({ timeout: 60_000 })
      await settle(page)
      await fits(page)
      await sizes(page)
      if (w === 320) await shot(page, `width-${w}-${lang}-plan-setup`)
    })
  }

for (const lang of ['ar', 'en'] as const)
  test(`5 the largest text ${lang}: nothing wider than the screen, nothing cut`, async ({ page }) => {
    const d = DEVICES[0]
    for (const [url, id, seed] of [
      ['/today/wird', 'wird-plan-premium', {}],
      ['/today/wird', 'wird-plan-premium', { plan: true }],
      ['/today/goals', 'goals-premium', { goals: true }],
    ] as const) {
      await open(page, d, lang, 'day', url, seed, id)
      await page.addStyleTag({ content: ':root{--phone-scale:2 !important}' })
      await settle(page)
      await fits(page)
      await clearOfTop(page, d)
      await shot(page, `big-text-${lang}-${id}-${'plan' in seed ? 'today' : 'goals' in seed ? 'goals' : 'setup'}`)
    }
  })
