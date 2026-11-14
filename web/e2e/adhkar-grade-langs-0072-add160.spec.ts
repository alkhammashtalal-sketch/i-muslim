import { expect, test, type Page } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
import mawaqif from '../../data/mawaqif.json' with { type: 'json' }
import { HAS_HADITH, hadithLinesOf } from '../../worker/test/hadith-data'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// The grade and the takhrij in the reader's language (add-on 0072-add160; CLAUDE.md §1, §3.10), in Urdu, Turkish and
// French: one dhikr of «أذكار الصباح» (3008) and one of «أذكار المواقف» (travel, 5271) show the Arabic grade and
// takhrij as before, and beside them HadeethEnc's own row in the language, verbatim; a situation whose hadith has no
// row in the language (home, 3037, in French) shows the reviewed method 2 line, marked (add-on 0072-add163 §ب). The adhkar list is the Worker's answer built
// here from data/processed as worker/src/adhkar.ts builds it (its unit test, worker/test/adhkar-grade-langs-0072-add160
// .test.ts, checks the Worker itself); «أذكار المواقف» is the app's own data, its language file loaded with the page.
//   cd web && BASE_URL=http://localhost:<port> npx playwright test e2e/adhkar-grade-langs-0072-add160.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAS_HADITH, 'data/processed/hadith.jsonl absent')
test.use({ serviceWorkers: 'block' })

const LANGS = ['ur', 'tr', 'fr'] as const
const DHIKR = '3008'
type Row = { id: string; lang: string; title: string | null; hadeeth: string; grade: string; attribution: string; tier: string; version: string }
const ROWS = new Map(
  (HAS_HADITH ? hadithLinesOf([DHIKR]) : [])
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as Row)
    .map((r) => [r.lang, r]),
)
type Item = { hadith: string; grade: string; attribution: string }
type Sit = { id: string; stages: { id: string | null; items: Item[] }[] }
const SITS = (mawaqif as unknown as { situations: Sit[] }).situations
const first = (id: string) => SITS.find((s) => s.id === id)!.stages[0].items[0]
const fileRow = (lang: string, id: string) =>
  (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../../data/mawaqif-grades/${lang}.json`), 'utf8')) as { rows: Record<string, { grade?: string; attribution?: string }> }).rows[id]

/** Nothing leaves the page; the adhkar list answers as the Worker would, from the hadith's Arabic row and the language's. */
async function quiet(page: Page, lang: string) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname !== '/api/adhkar/301') return r.abort()
    const ar = ROWS.get('ar')!
    const tr = ROWS.get(u.searchParams.get('lang') ?? '')
    return r.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        category: '301',
        items: [
          {
            id: ar.id,
            title: ar.title,
            text: ar.hadeeth,
            grade: ar.grade,
            attribution: ar.attribution,
            tier: ar.tier,
            version: ar.version,
            highlights: [],
            count: null,
            ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
          },
        ],
      }),
    })
  })
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  void lang
}

for (const lang of LANGS)
  test(`${lang}: the language row's grade and takhrij beside the Arabic, on a dhikr and on a mawqif`, async ({ page }) => {
    await quiet(page, lang)
    const dir = lang === 'ur' ? 'rtl' : 'ltr'

    // «أذكار الصباح»: 3008
    const ar = ROWS.get('ar')!
    const tr = ROWS.get(lang)!
    expect(tr, `${lang}: HadeethEnc has 3008`).toBeDefined()
    await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
    const card = page.locator(`.tool-card[data-hadith="${DHIKR}"]`)
    await expect(card).toBeVisible()
    await expect(card.locator('.dhikr-src .tool-badge')).toHaveText(ar.grade)
    await expect(card.locator('.dhikr-src .tool-muted')).toHaveText(ar.attribution)
    await expect(card.locator('.dhikr-src .tool-badge')).toHaveAttribute('lang', 'ar')
    const line = card.getByTestId('src-tr')
    await expect(line).toHaveAttribute('lang', lang)
    await expect(line).toHaveAttribute('dir', dir)
    await expect(line.locator('.tool-badge-tr')).toHaveText(tr.grade)
    await expect(line.locator('.tool-muted-tr')).toHaveText(tr.attribution)
    // nothing machine-made: exactly the row's two fields
    await expect(line.locator('> *')).toHaveCount(2)

    // «أذكار المواقف»: travel, its first dhikr (5271)
    const it = first('travel')
    const row = fileRow(lang, it.hadith)!
    await page.goto(`/mawaqif/travel?lang=${lang}`)
    const mq = page.locator('.mq-card')
    await expect(mq).toHaveAttribute('data-hadith', it.hadith)
    await expect(mq.locator('.mq-src .tool-badge')).toHaveText(it.grade)
    await expect(mq.locator('.mq-src > span[lang="ar"]').first()).toHaveText(it.attribution)
    const mline = mq.getByTestId('src-tr')
    await expect(mline).toHaveAttribute('lang', lang)
    await expect(mline).toHaveAttribute('dir', dir)
    await expect(mline.locator('.tool-badge-tr')).toHaveText(row.grade!)
    await expect(mline.locator('.tool-muted-tr')).toHaveText(row.attribution!)

    // Home, 3037: no French row, and HadeethEnc's Urdu row gives the Arabic grade and takhrij themselves; so the Arabic
    // alone in both, as before. Turkish has its own.
    const home = first('home')
    const hr = fileRow(lang, home.hadith)
    await page.goto(`/mawaqif/home?lang=${lang}`)
    await expect(page.locator('.mq-card')).toHaveAttribute('data-hadith', home.hadith)
    await expect(page.locator('.mq-card .mq-src .tool-badge')).toHaveText(home.grade)
    const own = !!hr && (hr.grade !== home.grade || hr.attribution !== home.attribution)
    expect(own, lang).toBe(lang === 'tr')
    if (own) await expect(page.locator('.mq-card').getByTestId('src-tr').locator('.tool-badge-tr')).toHaveText(hr!.grade!)
    // no row of its own: the reviewed method 2 line in its place, marked «ترجمة آلية» (add-on 0072-add163 §ب)
    else {
      const m = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../../data/method2/web/${lang}.json`), 'utf8')) as { grade: Record<string, string> }
      const line = page.locator('.mq-card').getByTestId('src-tr')
      await expect(line.locator('.tool-badge-tr')).toHaveText(m.grade[home.grade])
      await expect(line.locator('.tool-badge-tr')).toHaveAttribute('data-machine', '')
      await expect(line.getByTestId('m2-mark')).toHaveCount(1)
    }
  })
