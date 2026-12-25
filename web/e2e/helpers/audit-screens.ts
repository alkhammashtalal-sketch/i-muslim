// The audit's screens and its page setup (add-on 0072-add151 §2), shared by the visual and press audit
// (e2e/v2-0072-visual-audit.spec.ts) and the digits sweep in the ten languages (e2e/v2-0072-digits.spec.ts, add-on
// 0072-add152 §1).
import fs from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'
import kaaba from '../fixtures/answer-kaaba.json' with { type: 'json' }
import { digits, geometry, mark, pressHooks, snapshot, touchables } from '../visual-audit-check'
import { noTip } from './no-tip'
import { openRow } from './reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.
import { qudsiRoute } from './worker-data'

export const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }

export type Screen = { name: string; url: string; open?: (p: Page) => Promise<unknown> }
const settings = (p: Page) => p.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
export const SCREENS: Screen[] = [
  { name: 'home', url: '/' },
  { name: 'settings', url: '/', open: settings },
  { name: 'look', url: '/', open: async (p) => (await settings(p), p.getByTestId('home-look-settings').scrollIntoViewIfNeeded()) },
  {
    name: 'answer',
    url: '/',
    open: async (p) => {
      await p.locator('#q:visible').fill('لماذا يعبد المسلمون الكعبة؟')
      await p.locator('button.send:visible').click()
      await p.locator('.turn article.card .v2-tbox').first().waitFor({ timeout: 15000 })
    },
  },
  { name: 'language', url: '/language' },
  { name: 'library', url: '/quran' },
  { name: 'sura', url: '/quran/2' },
  { name: 'sura-end', url: '/quran/114' },
  { name: 'ayah', url: '/quran/2/255' },
  { name: 'ayah-sheet', url: '/quran/2', open: (p) => p.locator('.ayah-num').nth(4).click() },
  { name: 'masahif', url: '/quran/2', open: (p) => openRow(p, 'masahif') },
  { name: 'mushaf-page', url: '/quran/page/50' },
  { name: 'search', url: '/quran/search' },
  { name: 'reciters', url: '/quran/reciters' },
  { name: 'downloads', url: '/quran/downloads' },
  { name: 'display', url: '/quran/display' },
  { name: 'ward', url: '/quran/ward' },
  { name: 'saved', url: '/quran/saved' },
  { name: 'hifz', url: '/quran/hifz' },
  { name: 'books', url: '/books' },
  { name: 'hadith', url: '/hadith/5503' },
  { name: 'today', url: '/today' },
  { name: 'times', url: '/today/times' },
  { name: 'qibla', url: '/today/qibla' },
  { name: 'adhkar', url: '/today/adhkar?part=morning' },
  { name: 'tasbih', url: '/today/tasbih' },
  { name: 'calendar', url: '/today/calendar' },
  { name: 'names', url: '/today/names' },
  { name: 'goals', url: '/today/goals' },
  { name: 'mawaqif', url: '/mawaqif' },
  { name: 'sources', url: '/sources' },
  { name: 'about', url: '/#about' },
  { name: 'starter', url: '/start/salah' },
  { name: 'lesson-tajweed', url: '/today/lesson/tajweed' },
  { name: 'lesson-prayer', url: '/today/lesson/prayer' },
  // the figure held still (the lesson's own `still`, its movement drawn once): on a machine with no graphics card each
  // frame of the movement is seconds of the page's time, and no press is answered in its 6 s (51573848995: none of nine;
  // 51572378105, the same lesson on a quicker machine: all of them). No check here is of the movement.
  // Its page is made again once the figure stands (lesson.js render): what is looked at and pressed is the page a reader
  // stays with, never one about to be replaced (51758293163: three of its controls were gone between the mark and the press).
  { name: 'lesson-wudu', url: '/today/lesson/wudu?still=1', open: (p) => p.locator('#lsn-wudu[data-ready="1"]').waitFor({ state: 'attached', timeout: 30000 }) },
]

/** Findings that are not bugs to fix here: each with the reason (README of add-on 0072-add151). A finding matches when
 *  it starts with the key's kind and holds the key's text. */
export const KNOWN: { kind: string; has: string; why: string }[] = (() => {
  const f = path.resolve('e2e/visual-audit-known.json')
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as { kind: string; has: string; why: string }[]) : []
})()
export const known = (finding: string) => KNOWN.some((k) => finding.includes(k.kind) && finding.includes(k.has))

// Declared as the page's own functions (geometry and mark call touchables), each also as window.__va_<name>.
export const HELPERS = [touchables, geometry, digits, snapshot, mark].map((f) => `${f.toString()}\nwindow.__va_${f.name} = ${f.name};`).join('\n')

/** The answers that are not failures of a screen: «not here», in the status the Worker itself gives for it, which the app
 *  shows nothing for. Any other status of these routes is a failure, and so is any other route.
 *  - /api/explain: answered so by setup() below (no model call);
 *  - /api/push/key before the server has its push keys (worker/src/push/routes.ts), and /api/qf/{extras,page,mushaf} while
 *    QF_EXTRAS or QF_PAGES is off (worker/src/qf-extras.ts): each is off by a 404. The gate's own server has none of them;
 *  - /api/qf/{translit,katheer-en} while Quran Foundation does not answer our server (worker/src/qf.ts). */
const ABSENT: { status: number; route: RegExp }[] = [
  { status: 404, route: /^\/api\/(explain|push\/key|qf\/(extras|page\/\d+|mushaf\/.+))$/ },
  { status: 503, route: /^\/api\/qf\/(translit|katheer-en)\/[\d/]+$/ },
]

export async function setup(page: Page, lang: string, font: 'md' | 'lg', failures: string[]) {
  await page.addInitScript(
    ([p, l, f]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: f, simple: false }))
      ;(globalThis as { __mawaqifPreview?: boolean }).__mawaqifPreview = true
    },
    [RIYADH, lang, font] as const,
  )
  // The answer's first-time tip dims the page once per device (its own spec tests it).
  await noTip(page)
  await page.addInitScript(pressHooks)
  await page.addInitScript({ content: HELPERS })
  // Nothing leaves the page but /api (vite's proxy to next, read-only): no third party is called by a sweep of presses.
  // A question or a report is answered here, never sent (no model call, no write on next).
  const aborted = new Set<string>()
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => (aborted.add(r.request().url()), r.abort()))
  // (The last route added is asked first: the catch-all goes first.)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => (r.request().method() === 'GET' ? r.fallback() : r.fulfill({ json: { ok: true } })))
  await page.route('**/api/ask', (r) => r.fulfill({ json: { ...kaaba, answer_lang: lang } }))
  await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
  await qudsiRoute(page)
  // A language outside the 32 is not made by a press of its row (its first choice is a paid translation on the server): the
  // Worker's own «none» and «capped» (worker/src/anylang/pack.ts, ui.ts), and the app stays in English.
  await page.route(/\/api\/anylang\/(pack|ui)\?/, (r) => {
    const q = new URL(r.request().url())
    const lang = q.searchParams.get('lang')
    return r.fulfill({ json: q.pathname.endsWith('/pack') ? { lang, status: 'none' } : { lang, version: 'none', part: 0, parts: 1, status: 'capped', strings: {} } })
  })
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const t = m.text()
    if ([...aborted].some((u) => t.includes(u)) || /ERR_FAILED|Failed to load resource/.test(t)) return
    failures.push(`console: ${t.slice(0, 200)}`)
  })
  page.on('pageerror', (e) => failures.push(`pageerror: ${e.message.slice(0, 200)}`))
  page.on('requestfailed', (r) => {
    if (aborted.has(r.url()) || /ERR_ABORTED/.test(r.failure()?.errorText ?? '')) return
    failures.push(`request-failed: ${r.method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')} ${r.failure()?.errorText ?? ''}`)
  })
  page.on('response', (r) => {
    if (r.status() < 400 || ABSENT.some((a) => a.status === r.status() && a.route.test(new URL(r.url()).pathname))) return
    failures.push(`http ${r.status()}: ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`)
  })
}

export async function load(page: Page, s: Screen, lang: string) {
  const q = `lang=${lang}`
  await page.goto(s.url.includes('#') ? s.url.replace('#', `?${q}#`) : `${s.url}${s.url.includes('?') ? '&' : '?'}${q}`).catch(() => {})
  await page.locator('#root > *').first().waitFor({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  if (s.open) {
    await s.open(page)
    await page.waitForTimeout(700)
  }
}

