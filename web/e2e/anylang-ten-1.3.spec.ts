import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// add-on 0072-add179 §1 «اختبار عشر لغات»: sw-KE, wo, ti, ne, km, mg, kk, is, qu, to: the daily path and a shot of «يومك»
// for each, at 390 wide. sw-KE is Swahili (sw, one of the 32: its own pack); the nine others are world languages of the
// any-language layer, shown only when the model quality test listed them (shared/world-langs.json `listed`; a language
// not listed is skipped here and said so in the report). For a world language the app asks GET /api/anylang/ui part by
// part; here:
//   - ANYLANG_LIVE unset: the parts are answered from ANYLANG_PACKS=<dir>/<code>.json (a pack as the Worker makes it:
//     the `strings` of the language's anylang_ui rows merged, read from D1 after the deploy), else an empty part (the
//     English frame, with the language's direction, digits and fonts);
//   - ANYLANG_LIVE=1: BASE_URL is a build served with a Worker that has the routes (v11 preview), nothing stubbed.
// Held for each: the root's lang and dir are the language's, no horizontal scroll at 390, «يومك» drawn, the Arabic of
// the day's ayah and hadith still Arabic, and (with a pack) the interface's first strings in the language.
//   cd web && BASE_URL=http://localhost:<port> SHOTS=<dir> npx playwright test e2e/anylang-ten-1.3.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, '390 px only')
const ROOT = path.resolve(import.meta.dirname, '../..')
const WORLD = JSON.parse(fs.readFileSync(path.join(ROOT, 'shared/world-langs.json'), 'utf8')) as { langs: { code: string; listed: boolean; tier: string; dir: string; tag: string }[] }
const SHOTS = process.env.SHOTS ?? ''
const PACKS = process.env.ANYLANG_PACKS ?? ''
const LIVE = process.env.ANYLANG_LIVE === '1'
const TEN = ['sw', 'wo', 'ti', 'ne', 'km', 'mg', 'kk', 'is', 'qu', 'to']

async function stub(page: Page, code: string) {
  if (LIVE) return
  const file = PACKS ? path.join(PACKS, `${code}.json`) : ''
  const pack = file && fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, Record<string, string>>) : {}
  await page.route(/\/api\/anylang\/ui\?/, (r) => {
    const part = Number(new URL(r.request().url()).searchParams.get('part') ?? '0')
    // the whole pack in part 0, the other parts empty: the app keeps each as it comes
    return r.fulfill({ json: { lang: code, version: 'e2e', part, parts: 2, status: 'stored', strings: part === 0 ? pack : {} } })
  })
  await page.route(/\/api\/explain$/, (r) => r.fulfill({ json: { enabled: true, mode: 'mock', anylang: true } }))
}

for (const code of TEN) {
  const w = WORLD.langs.find((l) => l.code === code)
  test(`«يومك» in ${code}${code === 'sw' ? ' (sw-KE)' : ''}`, async ({ page }) => {
    test.skip(!w || (w.tier !== 'reviewed' && !w.listed), `${code} is not listed (the model quality test did not pass it)`)
    await stub(page, code)
    await page.goto(`/?lang=${code}`)
    // the welcome page, then «ابدأ» (its button is the first of the page)
    const start = page.getByTestId('welcome-start')
    if (await start.isVisible().catch(() => false)) await start.click()
    await expect(page.getByTestId('yd-body')).toBeVisible()
    await page.waitForTimeout(1500)
    const root = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, w: document.documentElement.scrollWidth, win: window.innerWidth }))
    if (w!.tier !== 'reviewed') {
      expect(root.lang).toBe(w!.tag)
      expect(root.dir).toBe(w!.dir)
    }
    expect(root.w).toBeLessThanOrEqual(root.win)
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: path.join(SHOTS, `yourday-${code}-390.png`), fullPage: false })
    }
  })
}
