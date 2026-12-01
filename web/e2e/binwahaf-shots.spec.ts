import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HAS_HADITH, hadithLinesOf } from '../../worker/test/hadith-data'
const API = /^https?:\/\/[^/]+\/api\//

// Talal, 1 Dec 2026 10:33 (binwahaf.com and islam.nu): a dhikr's human meaning newly taken from binwahaf.com's edition
// (data/hisn-meanings-bw) or islam.nu's Swedish one (data/hisn-meanings/sv.json), in each language that gained one, at
// 390 px: the meaning under the Arabic, as the book prints it, with its credit naming the site (or islam.nu and
// IslamHouse) and linking the book's page. A situation of «أذكار المواقف» where there is one, else the morning or evening
// list (its adhkar mocked from data/processed as the Worker answers them; no request leaves the page).
//   cd web && BASE_URL=http://localhost:5241 BW34_LANGS=sv,uz,tr npx playwright test e2e/binwahaf-shots.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
type HisnFile = { lang: string; source: { url: string; by: string | null; site?: string }; rows: Record<string, { text: string }> }
const SHOTS = path.join(ROOT, 'relay/w1/0072-review-queue/add269/shots-binwahaf')
const LANGS = (process.env.BW34_LANGS ?? '').split(',').filter(Boolean)
const FILE = (lang: string) => read<HisnFile>(lang === 'sv' ? 'data/hisn-meanings/sv.json' : `data/hisn-meanings-bw/${lang}.json`)
const CREDIT = (lang: string) => (lang === 'sv' ? / · islam\.nu · IslamHouse$/ : / · binwahaf\.com$/)
const HL = new Map(read<{ highlights: { id: string; segments: string[] }[] }>('data/adhkar-highlights.json').highlights.map((h) => [h.id, h.segments]))

async function quiet(page: Page, ids: string[]) {
  type Row = { id: string; lang: string; title: string | null; hadeeth: string; grade: string; attribution: string; tier: string; version: string }
  const rows = (HAS_HADITH ? hadithLinesOf(ids) : []).filter((l) => l.trim()).map((l) => JSON.parse(l) as Row)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname !== '/api/adhkar/301') return r.abort()
    const items = ids.flatMap((id) => {
      const ar = rows.find((x) => x.id === id && x.lang === 'ar')
      return ar ? [{ id, title: ar.title, text: ar.hadeeth, grade: ar.grade, attribution: ar.attribution, tier: ar.tier, version: ar.version, highlights: HL.get(id) ?? [], count: null }] : []
    })
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ category: '301', items }) })
  })
}

for (const lang of LANGS)
  test(`${lang}: a meaning newly taken from binwahaf.com or islam.nu, under its Arabic, credited`, async ({ page }) => {
    const file = FILE(lang)
    const fresh = Object.keys(file.rows)
    expect(fresh.length, lang).toBeGreaterThan(0)
    fs.mkdirSync(SHOTS, { recursive: true })
    const mq = fresh.find((k) => k.startsWith('mq:'))
    if (mq) {
      const sit = mq.slice(3).replace(/-\d+$/, '')
      await quiet(page, [])
      await page.goto(`/mawaqif/${sit}?lang=${lang}`)
      const m = page.locator('.mq-card').getByTestId(`hisn-${mq}`)
      // the page shows one item at a time: «next» until the item's meaning is on it
      await expect(page.locator('.mq-card')).toBeVisible()
      for (let n = 0; n < 16 && !(await m.count()); n++) {
        const next = page.getByTestId('mq-next')
        if (!(await next.count())) break
        await next.click()
      }
      await expect(m.locator('.txt')).toHaveText(file.rows[mq].text)
      await expect(m.getByTestId('hisn-credit').first()).toHaveAttribute('href', file.source.url)
      await expect(m.getByTestId('hisn-credit').first()).toHaveText(CREDIT(lang))
      await m.scrollIntoViewIfNeeded()
      const box = await m.boundingBox()
      expect(box!.x + box!.width).toBeLessThanOrEqual(390)
      await page.screenshot({ path: path.join(SHOTS, `${lang}-mawaqif-${sit}-390.png`) })
      return
    }
    const k = fresh.find((x) => /^(morning|evening):/.test(x))
    test.skip(!k || !HAS_HADITH, 'no new row in the lists, or data/processed absent')
    const [part, id] = k!.split(':')
    await quiet(page, [id])
    await page.goto(`/today/adhkar?lang=${lang}&part=${part}`)
    const m = page.locator(`.tool-card[data-hadith="${id}"]`).getByTestId(`hisn-${k}`)
    await expect(m.locator('.txt')).toHaveText(file.rows[k!].text)
    await expect(m.getByTestId('hisn-credit').first()).toHaveAttribute('href', file.source.url)
    await expect(m.getByTestId('hisn-credit').first()).toHaveText(CREDIT(lang))
    await m.scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(SHOTS, `${lang}-${part}-${id}-390.png`) })
  })
