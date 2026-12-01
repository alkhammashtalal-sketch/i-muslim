import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HAS_HADITH, hadithLinesOf } from '../../worker/test/hadith-data'
const API = /^https?:\/\/[^/]+\/api\//

// Add-on 0072-add269: a dhikr's human meaning newly taken from a scanned Hisn al-Muslim edition (two OCR engines, line
// by line), in each language that gained one, at 390 px: the meaning under the Arabic, as the book prints it, with its
// credit linking the IslamHouse item. A situation of «أذكار المواقف» where the language gained one there, else the
// morning list (its adhkar mocked from data/processed as the Worker answers them; no request leaves the page).
//   cd web && BASE_URL=http://localhost:5231 OCR269_LANGS=hi,vi npx playwright test e2e/ocr269-shots.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
type HisnFile = { lang: string; source: { url: string; by: string | null; ocr?: string }; rows: Record<string, { text: string }> }
const SHOTS = path.join(ROOT, 'relay/w1/0072-review-queue/add269/ocr-shots')
const LANGS = (process.env.OCR269_LANGS ?? '').split(',').filter(Boolean)
// the rows that were not in the file before this add-on (build 34's base, widget-say-34), so the shot shows a new one
const BEFORE = (lang: string): Record<string, unknown> => {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, `relay/w1/0072-review-queue/add269/before/${lang}.json`), 'utf8')).rows ?? {}
  } catch {
    return {}
  }
}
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
  test(`${lang}: a meaning newly read from the scanned Hisn al-Muslim, under its Arabic, credited`, async ({ page }) => {
    const file = read<HisnFile>(`data/hisn-meanings/${lang}.json`)
    expect(file.source.ocr ?? '').toMatch(/add-on 0072-add269/)
    const before = BEFORE(lang)
    const fresh = Object.keys(file.rows).filter((k) => !(k in before))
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
    await m.scrollIntoViewIfNeeded()
    await page.screenshot({ path: path.join(SHOTS, `${lang}-${part}-${id}-390.png`) })
  })
