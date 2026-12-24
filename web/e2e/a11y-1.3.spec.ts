// Full accessibility, B8 of release 1.3 (add-on 0072-add160 §ب8, add163 §٥ #9): axe-core's WCAG 2.x A/AA rules on
// every main screen and sheet at 390 px, in Arabic, English and Urdu (right-to-left and left-to-right). A serious or
// critical violation fails, unless it is in the reasoned list below. The report of before → after per screen is
// relay/w1/0072-review-queue/a11y-1.3/audit.md.
//   BASE_URL=http://localhost:<port> npx playwright test e2e/a11y-1.3.spec.ts --project mobile
//   A11Y_REPORT=<dir>: every violation of every impact written to <dir>/<lang>-<screen>.json, and nothing fails.
import fs from 'node:fs'
import path from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import { noTip } from './helpers/no-tip'
import { pastWelcome } from './past-welcome'
import { workerRoutes } from './helpers/worker-data'
import { openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })
// the reader's /api reads (the suras, the ayat and their tafsir, the hadiths) from the rows D1 is loaded from (data/processed,
// PROCESSED_DIR): a preview of this branch's build answers them with no server (e2e/helpers/worker-data.ts)
test.beforeEach(({ page }) => workerRoutes(page))

const REPORT = process.env.A11Y_REPORT ?? ''
/** The King Fahd Complex's words, each a button that opens the word's sheet: built before a build, never in git. */
const HAVE_WORDS = fs.existsSync(path.resolve(import.meta.dirname, '../public/uthmani/hafs.json'))
const ONLY = process.env.A11Y_ONLY ? new Set(process.env.A11Y_ONLY.split(',')) : null
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const MANIFEST = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/sounds/manifest.json'), 'utf8'))

type Screen = { name: string; url: string; ready?: string; app?: boolean; open?: (p: Page) => Promise<unknown> }
const settings = (p: Page) => p.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
const sheet = (p: Page) => p.locator('dialog.sheet[open]').first().waitFor({ timeout: 15000 })
const SCREENS: Screen[] = [
  // the default home, «السماء في المحراب» since add-on 0072-add255 §2 («الأصلي»'s date card is hidden under it)
  { name: 'home', url: '/', ready: '[data-testid=mihrab-home]' },
  { name: 'settings', url: '/', open: async (p) => (await settings(p), await p.locator('dialog[open] .segmented').first().waitFor()) },
  {
    name: 'adhan-settings',
    url: '/',
    app: true,
    open: async (p) => {
      await settings(p)
      const sec = p.getByTestId('adhan-settings')
      await sec.scrollIntoViewIfNeeded()
      await sec.getByTestId('adhan-dhuhr').click()
      await sec.getByTestId('adhan-dhuhr-panel').waitFor()
    },
  },
  {
    name: 'ask',
    url: '/',
    open: async (p) => {
      await p.locator('#q:visible').fill('لماذا يعبد المسلمون الكعبة؟')
      await p.locator('button.send:visible').click()
      await p.locator('.turn article.card .v2-tbox').first().waitFor({ timeout: 15000 })
    },
  },
  { name: 'language', url: '/language' },
  { name: 'today', url: '/today', ready: '.dt-today, main' },
  { name: 'library', url: '/quran' },
  { name: 'sura', url: '/quran/2', ready: '.ayah-num' },
  { name: 'ayah-tafsir-sheet', url: '/quran/2/255', open: sheet },
  {
    name: 'word-sheet',
    url: '/quran/2/2',
    open: async (p) => {
      await sheet(p)
      await p.locator('dialog.sheet[open]').getByTestId('ayah-words').getByRole('button').nth(1).click()
      await p.getByTestId('word-sheet').waitFor({ timeout: 15000 })
    },
  },
  { name: 'masahif', url: '/quran/2', ready: '.ayah-num', open: async (p) => (await openRow(p, 'masahif'), await sheet(p)) },
  { name: 'mushaf-page', url: '/quran/page/50' },
  { name: 'reciters', url: '/quran/reciters' },
  { name: 'search', url: '/quran/search' },
  { name: 'display', url: '/quran/display' },
  { name: 'hifz', url: '/quran/hifz' },
  { name: 'hadith', url: '/hadith/5503' },
  { name: 'books', url: '/books' },
  { name: 'adhkar', url: '/today/adhkar?part=morning' },
  { name: 'mawaqif', url: '/mawaqif' },
  { name: 'tasbih', url: '/today/tasbih' },
  { name: 'names', url: '/today/names' },
  { name: 'name', url: '/today/name/1' },
  { name: 'salaf', url: '/today/salaf/6/share', open: sheet },
  { name: 'lesson-wudu', url: '/today/lesson/wudu' },
  { name: 'lesson-prayer', url: '/today/lesson/prayer' },
  { name: 'lesson-tajweed', url: '/today/lesson/tajweed' },
  { name: 'starter', url: '/start/salah' },
  { name: 'newmuslim', url: '/today/newmuslim' },
  { name: 'times', url: '/today/times', ready: '.dt-time' },
  { name: 'qibla', url: '/today/qibla' },
  { name: 'calendar', url: '/today/calendar', ready: '.dt-cal-day' },
  {
    name: 'cards',
    url: '/quran/112/1',
    open: async (p) => {
      await sheet(p)
      await p.locator('dialog.sheet[open]').getByTestId('make-cards').click()
      await p.getByTestId('cards-preview').waitFor({ timeout: 30000 })
    },
  },
  { name: 'sources', url: '/sources' },
  { name: 'translations', url: '/today/translations' },
  { name: 'about', url: '/#about' },
]

/** Findings kept on purpose, each with its reason (rule id and a part of the node's HTML). All are WCAG 2.5.3
 *  «Label in Name» as axe reads it (the visible words in the same order, as one run, inside the name). */
const KNOWN: { rule: string; html: string; why: string }[] = [
  {
    rule: 'label-content-name-mismatch',
    html: 'class="ayah-num"',
    why: 'the ayah marker shows its number in the digits the reader chose for the Mushaf (١٠); the name says the same number in the interface language\'s digits (10, ۱۰) with its sura, so the screen reader pronounces it; the Quran\'s words are never in the name (CLAUDE.md §11, add-on 0072-add150 §3)',
  },
  {
    rule: 'label-content-name-mismatch',
    html: 'class="dc-zone" href="/quran/',
    why: 'the ayah of the day: the link shows the ayah, whose words are not read by the machine voice (CLAUDE.md §11, add-on 0072-add150 §3); it is named by the reference line it shows («صفحة الآية: الرعد · ٩ · مكية»)',
  },
  {
    rule: 'label-content-name-mismatch',
    html: 'class="dt-cal-day',
    why: 'a calendar day shows two numbers, its Hijri and Gregorian day; the name gives each with its month and the weekday (A4 of e2e/v2-0072-a11y.spec.ts), in the order shown, with the month between them',
  },
  {
    rule: 'label-content-name-mismatch',
    html: 'data-testid="count-',
    why: 'a dhikr counter shows only its numbers («0/3»); the name says them with what they count («عددت مرة: ٠ من ٣»), both numbers in the order shown',
  },
  {
    rule: 'label-content-name-mismatch',
    html: 'class="tasbih-ring"',
    why: 'the tasbih ring shows only its numbers; the name says them with what they count, as the dhikr counter',
  },
]
const known = (rule: string, html: string) => KNOWN.some((k) => k.rule === rule && html.includes(k.html))

/** The iPhone app (Capacitor's platform «ios», its plugins answered here), for the screens only the app shows. */
async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.addInitScript(() => {
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: {
        status: () => ({ ready: {} }),
        prepare: () => ({ ok: true }),
        channels: () => ({ ready: {} }),
        timeSensitive: () => ({ setting: 'notSupported' }),
        voices: () => ({ voices: [] }),
        preview: () => ({ ok: true }),
        stopPreview: () => ({}),
      },
      AdhanAlarm: { available: () => ({ supported: false, auth: 'notDetermined', scheduled: 0 }) },
      FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
      LocalNotifications: {
        checkPermissions: () => ({ display: 'granted' }),
        requestPermissions: () => ({ display: 'granted' }),
        getPending: () => ({ notifications: [] }),
        cancel: () => ({}),
        schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
      },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
    }
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, options: unknown) => answers[plugin]?.[method]?.(options) ?? {},
      nativeCallback: () => 'cb',
    }
  })
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}

async function load(page: Page, s: Screen, lang: string) {
  await page.addInitScript(
    ([p, l]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    },
    [RIYADH, lang] as const,
  )
  await noTip(page)
  if (s.app) await asIosApp(page)
  // Nothing leaves the page but /api (vite's proxy, read-only); a question is answered here, never sent.
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => (r.request().method() === 'GET' ? r.fallback() : r.fulfill({ json: { ok: true } })))
  await page.route('**/api/ask', (r) => r.fulfill({ json: { ...kaaba, answer_lang: lang } }))
  await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
  const q = `lang=${lang}&theme=light`
  await page.goto(s.url.includes('#') ? s.url.replace('#', `?${q}#`) : `${s.url}${s.url.includes('?') ? '&' : '?'}${q}`)
  await page.locator(s.ready ?? '#root > *').first().waitFor({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
  if (s.open) await s.open(page)
  // A «…يُحمَّل» line is a moment, not the screen: the check waits for it to go (it fades in, and was once measured
  // half drawn).
  await page
    .waitForFunction(() => ![...document.querySelectorAll('[role="status"]')].some((e) => /…\s*$/.test(e.textContent ?? '')), null, { timeout: 10000 })
    .catch(() => {})
  await page.waitForTimeout(600)
}

type Finding = { rule: string; impact: string; help: string; targets: string[]; html: string[] }

/** In the page: Arabic-script text a screen reader reaches whose language is not Arabic (its nearest `lang` is the
 *  interface's), so the reader's voice would not switch to Arabic for it. Each by its element, once. */
function arabicOutOfLang(): string[] {
  const out = new Set<string>()
  const root = document.querySelector('dialog[open]') ?? document.body
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent ?? ''
    if (!/[ء-يٱ-ۓ]/.test(text)) continue
    const el = n.parentElement
    if (!el || el.closest('[aria-hidden="true"], [inert], script, style, template, title')) continue
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || cs.visibility === 'hidden') continue
    const lang = (el.closest('[lang]')?.getAttribute('lang') ?? '').toLowerCase()
    if (/^(ar|ur|fa|ps|ku|ckb|sd|ug)\b/.test(lang)) continue
    const cls = typeof el.className === 'string' ? el.className.split(/\s+/)[0] : ''
    out.add(`${el.tagName.toLowerCase()}${cls ? '.' + cls : ''} lang=${lang || '∅'}: ${text.trim().slice(0, 40)}`)
  }
  return [...out]
}

// Arabic, English and Urdu; A11Y_LANGS=de,fa,… runs the same screens in any of the 32 (their labels from their packs).
const LANGS = (process.env.A11Y_LANGS ?? 'ar,en,ur').split(',')
for (const lang of LANGS)
  for (const s of SCREENS) {
    if (ONLY && !ONLY.has(s.name)) continue
    test(`${lang} ${s.name}: no serious or critical axe violation (390 px)`, async ({ page }) => {
      test.skip(!HAVE_WORDS && s.name === 'word-sheet', 'the Complex\'s words (public/uthmani, built from files outside git) are not here: this sheet is checked on the Mac')
      test.setTimeout(90_000)
      await load(page, s, lang)
      // A sheet is checked alone: the page under it is inert while it is open.
      const open = await page.locator('dialog[open]').count()
      let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      if (open) builder = builder.include('dialog[open]')
      const r = await builder.analyze()
      const all: Finding[] = r.violations.map((v) => ({
        rule: v.id,
        impact: v.impact ?? 'minor',
        help: v.help,
        targets: v.nodes.map((n) => n.target.join(' ')),
        html: v.nodes.map((n) => n.html.slice(0, 160)),
      }))
      // In a left-to-right language, every Arabic text is marked Arabic, so the screen reader reads it in an Arabic voice.
      const ltr = !/^(ar|ur|fa|ps|ku|ckb|sd|ug)$/.test(lang)
      const langs = ltr ? await page.evaluate(arabicOutOfLang) : []
      if (REPORT) {
        fs.mkdirSync(REPORT, { recursive: true })
        fs.writeFileSync(path.join(REPORT, `${lang}-${s.name}.json`), JSON.stringify(all, null, 1))
        if (ltr) fs.writeFileSync(path.join(REPORT, `${lang}-${s.name}.lang.json`), JSON.stringify(langs, null, 1))
        const review = r.incomplete.map((v) => ({ rule: v.id, impact: v.impact ?? 'minor', nodes: v.nodes.length }))
        fs.writeFileSync(path.join(REPORT, `${lang}-${s.name}.review.json`), JSON.stringify(review, null, 1))
        return
      }
      const bad = all
        .filter((f) => f.impact === 'serious' || f.impact === 'critical')
        .flatMap((f) => f.targets.map((t, i) => (known(f.rule, f.html[i] ?? '') ? '' : `${f.impact} ${f.rule}: ${t} ${f.html[i] ?? ''}`)).filter(Boolean))
      expect(bad, bad.join('\n')).toEqual([])
    })
  }
