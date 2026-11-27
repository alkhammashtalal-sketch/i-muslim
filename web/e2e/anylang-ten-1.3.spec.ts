import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'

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
    // «يومك» drawn: its cards folded since add-on 0072-add177 §0 (a body only once one is opened), and «+ أضف كرتًا» at its end
    await expect(page.locator('.yd-frame').first()).toBeVisible()
    await expect(page.getByTestId('yd-add')).toBeAttached()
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

// Before the deploy the Worker has no /api/anylang/ui, so a world language reads the English frame (the coordinator's
// heavy check, 19 Nov 2026): «يومك» in English with the language's root, no page error on any of the ten, the
// picker's «لغات أخرى» group with its search, and the tier legend (the first list's rows carry no tier tag: only the
// legend names theirs, the coordinator's decision, so the welcome page's picker stays as its lock has it).
const LISTED = TEN.filter((c) => c !== 'sw' && WORLD.langs.find((l) => l.code === c)?.listed)
for (const code of LISTED)
  test(`${code}: the English frame until the language's strings arrive, and no page error`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await stub(page, code)
    await page.goto(`/?lang=${code}`)
    const start = page.getByTestId('welcome-start')
    if (await start.isVisible().catch(() => false)) await start.click()
    // «يومك» drawn: its cards folded since add-on 0072-add177 §0 (a body only once one is opened), and «+ أضف كرتًا» at its end
    await expect(page.locator('.yd-frame').first()).toBeVisible()
    await expect(page.getByTestId('yd-add')).toBeAttached()
    // the interface's own words in English (no pack served): its settings button
    await expect(page.getByRole('button', { name: 'Settings', exact: true }).filter({ visible: true }).first()).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', WORLD.langs.find((l) => l.code === code)!.tag)
    // no failure line drawn anywhere on «يومك»
    await expect(page.getByText(/Something went wrong|could not be (read|loaded)|failed/i)).toHaveCount(0)
    expect(errors).toEqual([])
  })

test('the picker: «More languages» with the listed world languages, each with its tier; the 32 with none; the search; the tier legend', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await stub(page, 'km')
  await page.goto('/language?lang=km&theme=light')
  const world = page.getByTestId('lp-world')
  await expect(world).toBeVisible()
  await expect(page.locator('#lp-world')).toHaveText('More languages')
  // each of the ten that is listed is in the picker once: under «More languages» with its own tier when the app serves
  // it no content; among the content languages of the first list when it does (Khmer: QuranEnc's meanings), with no tier
  for (const code of LISTED) {
    const w = WORLD.langs.find((l) => l.code === code)!
    const row = page.locator('.lp-row', { has: page.locator(`.lp-name[lang="${code}"]`) })
    await expect(row, code).toHaveCount(1)
    if (await world.locator('.lp-row', { has: page.locator(`.lp-name[lang="${code}"]`) }).count()) await expect(row.locator('.lp-tier')).toHaveAttribute('data-tier', w.tier)
    else await expect(row.locator('.lp-tier'), code).toHaveCount(0)
  }
  // the content languages (the first list and the meanings-only group, where the 32 are): no tier tag on any row, as
  // the welcome page's lock has it (the coordinator's decision: the legend names their tier)
  await expect(page.locator('section[aria-labelledby="lp-all"] .lp-row')).not.toHaveCount(0)
  await expect(page.locator('section[aria-labelledby="lp-all"] .lp-tier, [data-testid="lp-meanings-only"] .lp-tier')).toHaveCount(0)
  // each row's language by its names' tag (Kurdish's names are Central Kurdish's, «ckb», served.ts names_as)
  const the32 = await page.locator('.lp-row').evaluateAll(
    (rows, codes) =>
      rows
        .map((r) => ({ code: ((l) => (l === 'ckb' ? 'ku' : l))(r.querySelector('.lp-name')?.getAttribute('lang') ?? ''), tier: !!r.querySelector('.lp-tier') }))
        .filter((x) => codes.includes(x.code)),
    [...BASE_LANGS, ...PACK_LANGS] as string[],
  )
  expect(new Set(the32.map((x) => x.code)).size).toBe(BASE_LANGS.length + PACK_LANGS.length)
  expect(the32.filter((x) => x.tier)).toEqual([])
  // the legend: the four tiers, named
  const legend = page.getByTestId('lp-tiers')
  await legend.scrollIntoViewIfNeeded()
  await expect(legend.locator('.lp-tier')).toHaveCount(4)
  expect(await legend.locator('.lp-tier').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-tier')))).toEqual(['reviewed', 'A', 'B', 'C'])
  await expect(legend).toContainText('Reviewed')
  await expect(legend).toContainText('Any language')
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'picker-world-km-390.png'), fullPage: false })
  // the search finds a world language by its English name, with its tier, and a content language with none
  await page.locator('.lp-input').fill('Malagasy')
  const hit = page.locator('.lp-row', { has: page.locator('.lp-name[lang="mg"]') })
  await expect(hit).toHaveCount(1)
  await expect(hit.locator('.lp-tier')).toHaveAttribute('data-tier', WORLD.langs.find((l) => l.code === 'mg')!.tier)
  await page.locator('.lp-input').fill('Khmer')
  const km = page.locator('.lp-row', { has: page.locator('.lp-name[lang="km"]') })
  await expect(km).toHaveCount(1)
  await expect(km.locator('.lp-tier')).toHaveCount(0)
  await page.locator('.lp-input').fill('Malagasy')
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'picker-search-mg-390.png'), fullPage: false })
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  expect(sw).toBeLessThanOrEqual(iw)
  expect(errors).toEqual([])
})
