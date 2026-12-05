import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HAS_HADITH, hadithLinesOf } from '../../worker/test/hadith-data'

// scope-1.3.2 item 2.4 (decision 444's list): Hisn al-Muslim's meaning of «أصبحنا وأصبح الملك لله» (morning:3008) in French
// and Urdu, at 390 px. French: binwahaf.com's edition (data/hisn-meanings-bw/fr.json), credited «… · binwahaf.com» with
// the book's page. Urdu: no edition read letter for letter (relay/w1/0072-review-queue/translation-search-ur-hisn.md), so
// the line that says no approved translation, never another language's text as if it were the reader's. The adhkar
// list is mocked from data/processed as the Worker answers it (no request leaves the page). SHOT_TAG names the
// screenshot (before/after); with SHOT_TAG=before only the screenshot is taken.
//   cd web && BASE_URL=http://localhost:5241 SHOT_TAG=after SHOTS_DIR=<dir> npx playwright test e2e/hisn-fr-ur-r132.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAS_HADITH, 'data/processed/hadith.jsonl absent')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const API = /^https?:\/\/[^/]+\/api\//
const ROOT = path.resolve(import.meta.dirname, '../..')
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
type HisnFile = { lang: string; source: { url: string; by: string | null; site?: string }; rows: Record<string, { text: string }> }
const HL = new Map(read<{ highlights: { id: string; segments: string[] }[] }>('data/adhkar-highlights.json').highlights.map((h) => [h.id, h.segments]))
type Row = { id: string; lang: string; title: string | null; hadeeth: string; grade: string; attribution: string; tier: string; version: string }
const ID = '3008'
const ROWS = (HAS_HADITH ? hadithLinesOf([ID]) : []).filter((l) => l.trim()).map((l) => JSON.parse(l) as Row)
const TAG = process.env.SHOT_TAG ?? 'after'
const SHOTS = process.env.SHOTS_DIR ?? path.join(ROOT, 'relay/w1/0072-review-queue/rel-1.3.2')

async function quiet(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname !== '/api/adhkar/301') return r.abort()
    const lang = u.searchParams.get('lang') ?? 'ar'
    const ar = ROWS.find((x) => x.id === ID && x.lang === 'ar')!
    const tr = ROWS.find((x) => x.id === ID && x.lang === lang)
    const item = {
      id: ID, title: ar.title, text: ar.hadeeth, grade: ar.grade, attribution: ar.attribution, tier: ar.tier, version: ar.version, highlights: HL.get(ID) ?? [], count: null,
      ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
    }
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ category: '301', items: [item] }) })
  })
}

for (const lang of ['fr', 'ur'] as const)
  test(`${lang}: Hisn al-Muslim under «أصبحنا وأصبح الملك لله» (morning:3008)`, async ({ page }) => {
    await quiet(page)
    await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
    const card = page.locator(`.tool-card[data-hadith="${ID}"]`)
    await expect(card).toBeVisible()
    await expect(card.getByTestId(`box-${ID}`)).toHaveAttribute('lang', 'ar')
    const m = card.getByTestId(`hisn-morning:${ID}`)
    await expect(m).toBeVisible()
    if (TAG !== 'before') {
      if (lang === 'fr') {
        const bw = read<HisnFile>('data/hisn-meanings-bw/fr.json')
        await expect(m.locator('.txt')).toHaveText(bw.rows[`morning:${ID}`].text)
        await expect(m.locator('.txt')).toHaveAttribute('lang', 'fr')
        await expect(m.getByTestId('dhikr-none')).toHaveCount(0)
        const a = m.getByTestId('hisn-credit').first()
        await expect(a).toHaveAttribute('href', bw.source.url)
        await expect(a).toHaveText(/ · binwahaf\.com$/)
      } else {
        await expect(m.getByTestId('dhikr-none')).toBeVisible()
        if (await m.locator('.txt').count()) await expect(m.locator('.txt').first()).toHaveAttribute('lang', 'en')
      }
      const box = await m.boundingBox()
      expect(box!.x + box!.width).toBeLessThanOrEqual(390)
    }
    await m.scrollIntoViewIfNeeded()
    fs.mkdirSync(SHOTS, { recursive: true })
    await page.screenshot({ path: path.join(SHOTS, `hisn-${lang}-morning-3008-390-${TAG}.png`) })
  })
