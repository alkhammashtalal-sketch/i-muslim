import fs from 'node:fs'
import path from 'node:path'
import { test, type Page } from '@playwright/test'
import { pastWelcome } from './past-welcome'
import { nativeApp } from './helpers/native-offline'
import { openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// The audit of «بلا إنترنت» (B11 of release 1.3): every screen and sheet of the native build, opened with no
// connection on a phone that has never been online since install, at 390 px, in Arabic, English and French. For each:
// what left for the network (refused), the alerts and the text the reader sees, and a picture. The findings are read by
// hand into relay/w1/0072-review-queue/offline-1.3/audit.md. Runs only with OFFLINE_AUDIT=<dir> (the pictures and
// findings.json go there).
//   cd web && npm run build:native && BASE_URL=http://localhost:4141 OFFLINE_AUDIT=<dir> npx playwright test e2e/offline-1.3-audit.spec.ts --project mobile
const OUT = process.env.OFFLINE_AUDIT ?? ''
test.skip(!OUT, 'OFFLINE_AUDIT=<dir> only')
test.use({ serviceWorkers: 'block' })
test.setTimeout(600_000)

const settings = (p: Page) => p.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
/** The page's own scrolling boxes moved down by `y` (the home page scrolls inside its frame, not the window). */
const scrollAll = (p: Page, y: number) =>
  p.evaluate((dy) => {
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
      if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 50) el.scrollTop = dy
    }
    window.scrollTo(0, dy)
  }, y)
type Screen = { name: string; url: string; open?: (p: Page) => Promise<unknown> }
export const AUDIT_SCREENS: Screen[] = [
  { name: 'home', url: '/' },
  { name: 'home-2', url: '/', open: (p) => scrollAll(p, 800) },
  { name: 'home-3', url: '/', open: (p) => scrollAll(p, 1600) },
  { name: 'home-4', url: '/', open: (p) => scrollAll(p, 2400) },
  { name: 'home-5', url: '/', open: (p) => scrollAll(p, 3200) },
  { name: 'settings', url: '/', open: settings },
  { name: 'ask', url: '/', open: async (p) => (await p.locator('#q:visible').fill('ما أركان الإسلام؟'), await p.locator('button.send:visible').click()) },
  { name: 'language', url: '/language' },
  { name: 'library', url: '/quran' },
  { name: 'sura-2', url: '/quran/2' },
  { name: 'ayah-2-255', url: '/quran/2/255' },
  { name: 'ayah-sheet', url: '/quran/2', open: (p) => p.locator('.ayah-num').nth(4).click() },
  { name: 'word-sheet', url: '/quran/page/3', open: (p) => p.locator('[data-word], .qw, .mushaf-word').nth(3).click({ timeout: 5000 }) },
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
  { name: 'book-usul', url: '/book/usul' },
  { name: 'hadith-5503', url: '/hadith/5503' },
  { name: 'today', url: '/today' },
  { name: 'wird', url: '/today/wird' },
  { name: 'times', url: '/today/times' },
  { name: 'qibla', url: '/today/qibla' },
  { name: 'adhkar', url: '/today/adhkar?part=morning' },
  { name: 'tasbih', url: '/today/tasbih' },
  { name: 'calendar', url: '/today/calendar' },
  { name: 'ramadan', url: '/today/ramadan' },
  { name: 'names', url: '/today/names' },
  { name: 'name-day', url: '/today/name' },
  { name: 'name-1', url: '/today/name/1' },
  { name: 'salaf-share', url: '/today/salaf/1/share' },
  { name: 'goals', url: '/today/goals' },
  { name: 'mawaqif', url: '/mawaqif' },
  { name: 'sources', url: '/sources' },
  { name: 'translations', url: '/today/translations' },
  { name: 'about', url: '/#about' },
  { name: 'starter', url: '/start/salah' },
  { name: 'newmuslim', url: '/today/newmuslim' },
  { name: 'lesson-wudu', url: '/today/lesson/wudu' },
  { name: 'lesson-prayer', url: '/today/lesson/prayer' },
  { name: 'lesson-hajj', url: '/today/lesson/hajj' },
  { name: 'lesson-tajweed', url: '/today/lesson/tajweed' },
  { name: 'mosques', url: '/today/mosques' },
  { name: 'selftest', url: '/today/selftest' },
  { name: 'reminder-friday', url: '/today/reminder/friday' },
]

const LANGS = (process.env.OFFLINE_LANGS ?? 'ar,en,fr').split(',')
for (const lang of LANGS)
  test(`offline audit (${lang})`, async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await pastWelcome(page)
    const { refused } = await nativeApp(context, page, { lang })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
    const findings: Record<string, unknown>[] = []
    const only = process.env.OFFLINE_ONLY?.split(',')
    for (const s of AUDIT_SCREENS) {
      if (only && !only.includes(s.name)) continue
      refused.length = 0
      errors.length = 0
      let openError = ''
      try {
        await page.goto(`${s.url}${s.url.includes('?') ? '&' : '?'}lang=${lang}`.replace(/\?lang=(.*)#about/, '#about'), { timeout: 20000 })
        const start = page.getByTestId('welcome-start')
        if (await start.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
          await start.click({ timeout: 8000 }).catch(() => undefined)
          await start.waitFor({ state: 'hidden', timeout: 8000 }).catch(() => undefined)
        }
        await page.waitForTimeout(1500)
        if (s.open) await s.open(page)
      } catch (e) {
        openError = String(e).split('\n')[0].slice(0, 200)
      }
      await page.waitForTimeout(3000)
      const seen = await page.evaluate(() => {
        const vis = (el: Element) => {
          const r = (el as HTMLElement).getBoundingClientRect()
          return r.width > 0 && r.height > 0
        }
        const alerts = [...document.querySelectorAll('[role="alert"], .banner-offline, .error, .err, [class*="error"], [class*="offline"]')].filter(vis).map((e) => (e as HTMLElement).innerText.trim().slice(0, 160)).filter(Boolean)
        const busy = [...document.querySelectorAll('[aria-busy="true"], .spinner, .loading, [class*="skeleton"]')].filter(vis).length
        const dialog = document.querySelector('[role="dialog"]:not([hidden])') as HTMLElement | null
        const main = (dialog ?? document.querySelector('main') ?? document.body) as HTMLElement
        const failed = [...new Set(((window as unknown as { __failed?: string[] }).__failed ?? []).map((f) => f.replace(/\?.*? /, ' ')))]
        return { failed, alerts: [...new Set(alerts)].slice(0, 8), busy, text: main.innerText.replace(/\s+/g, ' ').trim().slice(0, 400), len: main.innerText.length }
      })
      await page.screenshot({ path: path.join(OUT, `${lang}-${s.name}.png`), timeout: 15000 }).catch(() => undefined)
      console.log(`${lang} ${s.name}: failed ${seen.failed.length}, alerts ${seen.alerts.length}${openError ? `, open: ${openError}` : ''}`)
      findings.push({ lang, screen: s.name, url: s.url, openError, refusedCount: new Set(refused).size, errors: [...errors], ...seen })
    }
    fs.writeFileSync(path.join(OUT, `findings-${lang}${process.env.OFFLINE_TAG ?? ""}.json`), JSON.stringify(findings, null, 1))
  })
