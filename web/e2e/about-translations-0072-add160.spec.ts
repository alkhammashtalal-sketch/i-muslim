import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { numberLocale } from '../src/i18n/digits'
import { ABOUT_TR as INLINE } from '../src/v2/sources/about-translations-strings'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// «عن الترجمات» (add-on 0072-add160 §ج5) at 390 wide, in Arabic, English, Urdu, Swahili and Japanese: opened from
// «المصادر والشكر», it says in the reader's language which texts people translated and who (the source's link), which a
// machine did (the interface, the lessons' own words), and what is still in Arabic alone or with English only, with the
// numbers of web/src/i18n/about-tr/<code>.json (the audit's); the two fixed lines; «أبلغ عن خطأ» opens the report on
// «ترجمة». No network: the server's routes are refused (the page needs none), and nothing scrolls sideways.
//   BASE_URL=http://localhost:<port> npx playwright test e2e/about-translations-0072-add160.spec.ts --project=mobile
// SHOTS=<dir> saves one picture per language (<lang>.png, the whole page at 390 wide).
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: 390 wide')
const SHOTS = process.env.SHOTS ?? ''

const TABLE = 'web/src/v2/sources/about-translations-strings.ts#ABOUT_TR'
type S = (typeof INLINE)['en']
/** The page's words: the ten's from the module, a later language's from its pack (English's shape). */
function stringsOf(lang: string): S {
  // the ten's own keys (a later language's key on the table reads English until its pack is registered)
  if (Object.keys(INLINE).includes(lang)) return INLINE[lang as keyof typeof INLINE]
  const flat = (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${lang}.json`), 'utf8')) as Record<string, Record<string, string>>)[TABLE]
  const g = Object.fromEntries(Object.entries(flat).filter(([k]) => k.startsWith('g.')).map(([k, v]) => [k.slice(2), v]))
  return { ...(Object.fromEntries(Object.entries(flat).filter(([k]) => !k.startsWith('g.'))) as unknown as S), g: g as S['g'] }
}
type Counts = { human: number; machine: number; englishOnly: number; arabicOnly: number; absent: number }
const summaryOf = (lang: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/about-tr/${lang}.json`), 'utf8')) as { meaning: { source: string; key?: string }; audit: Record<string, Counts> }

async function open(page: Page, lang: string, errors: string[]) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => r.fulfill({ status: 404, json: { ok: false } }))
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`/sources?lang=${lang}&theme=light`)
  const entry = page.getByTestId('about-translations-entry')
  await expect(entry).toBeVisible({ timeout: 20_000 })
  await entry.click()
  await expect(page).toHaveURL(/\/today\/translations(\?|$)/)
}

for (const lang of ['ar', 'en', 'ur', 'sw', 'ja'] as const)
  test(`${lang}: «عن الترجمات» from «المصادر والشكر»`, async ({ page }) => {
    const s = stringsOf(lang)
    const sum = summaryOf(lang)
    const nf = new Intl.NumberFormat(numberLocale(lang as never), { useGrouping: false })
    const errors: string[] = []
    await open(page, lang, errors)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(s.title)

    // the two fixed lines
    const always = page.locator('[data-section="always"]')
    await expect(always).toContainText(s.alwaysArabic)
    await expect(always).toContainText(s.alwaysNoMt)

    // translated by people, each with its source
    const human = page.locator('[data-section="human"]')
    if (lang === 'ar') {
      await expect(always).toContainText(s.allOriginal)
      await expect(human).toHaveCount(0)
    } else {
      await expect(human.locator('h2')).toHaveText(s.humanTitle)
      const meaning = human.locator('[data-item="meaning"]')
      await expect(meaning).toContainText(s.meaning)
      if (sum.meaning.source === 'quranenc') await expect(meaning.getByRole('link')).toHaveAttribute('href', new RegExp(`^https://quranenc\\.com/[a-z]{2}/browse/${sum.meaning.key}$`))
      else await expect(meaning.getByRole('link')).toHaveAttribute('href', 'https://quran.ksu.edu.sa/')
      await expect(human.locator('[data-item="hadeethenc"] a')).toHaveAttribute('href', 'https://hadeethenc.com/')
    }

    // by machine: the interface wherever no native speaker reviewed it, and the lessons' own words
    const machine = page.locator('[data-section="machine"]')
    if (lang === 'ar') await expect(machine).toHaveCount(0)
    else if (lang === 'en') await expect(machine.locator('[data-item="interface"]')).toHaveCount(0)
    else {
      await expect(machine.locator('h2')).toHaveText(s.machineTitle)
      await expect(machine.locator('[data-item="interface"]')).toContainText(s.interfaceMt)
      await expect(machine.locator('[data-item="lessons"]')).toContainText(nf.format(sum.audit.lessons.machine))
    }

    // still in Arabic, or with English only: the audit's numbers, group by group
    const barrier = page.locator('[data-section="barrier"]')
    if (lang === 'ar') await expect(barrier).toHaveCount(0)
    else
      for (const field of ['arabicOnly', 'englishOnly', 'absent'] as const) {
        const groups = Object.entries(sum.audit).filter(([, c]) => c[field] > 0)
        const list = barrier.locator(`[data-barrier="${field}"]`)
        await expect(list).toHaveCount(groups.length ? 1 : 0)
        for (const [g, c] of groups) await expect(list.locator(`[data-group="${g}"] .at-num`)).toHaveText(nf.format(c[field]))
      }

    // nothing sideways, no error
    const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))
    expect(w.doc).toBeLessThanOrEqual(w.win)
    expect(errors).toEqual([])
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      // the page scrolls inside the app's frame, not the document: the window is made as tall as its content
      const h = await page.evaluate(() =>
        Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('*')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.scrollHeight + e.getBoundingClientRect().top)),
      )
      await page.setViewportSize({ width: 390, height: Math.ceil(h) })
      await page.screenshot({ path: path.join(SHOTS, `${lang}.png`) })
      await page.setViewportSize({ width: 390, height: 844 })
    }

    // «أبلغ عن خطأ»: the existing report, on «ترجمة»
    await page.getByTestId('about-translations-report').click()
    const sheet = page.locator('dialog[open]')
    await expect(sheet.locator('input[value="translation"]')).toBeChecked()
  })
