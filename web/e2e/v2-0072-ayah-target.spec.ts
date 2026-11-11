import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// final-1.2 decision 1 (add-on 0072-add163 §٦, the window's recommendation): the ayah markers in the adhkar are a
// target of 44 px or more, and nothing moves: the padding is taken back by the margin, so the lines and the markers
// stand where they stood (measured here against the same page with the rule switched off).
//   cd web && BASE_URL=http://localhost:4221 npx playwright test e2e/v2-0072-ayah-target.spec.ts --project=mobile
// Runs on a plain web build (vite build + vite preview): the adhkar and the suras are answered here from the data as
// stored, with the evening list's dhikr of the last three suras (6082, data/adhkar-split.json).
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')
test.skip(!fs.existsSync(QURAN), 'needs data/processed/quran.jsonl (outside git)')
test.use({ serviceWorkers: 'block' })

type Row = { id: string; kind: string; sura: number; aya: number; page: number; sura_name: string; text: string }
const rows: Row[] = fs.existsSync(QURAN)
  ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.sura >= 112)
  : []

async function api(page: Page) {
  await page.route(/\/api\/adhkar\/\d+\?/, (r) =>
    r.fulfill({ json: { category: 'morning-evening', items: [{ id: '6082', title: null, text: '…', grade: null, attribution: null, tier: 'sahih', version: null, highlights: [] }] } }),
  )
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: [112, 113, 114].map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }),
  )
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: null, ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page })) } })
  })
}

type Box = { x: number; y: number; w: number; h: number }
const boxes = (page: Page) =>
  page.evaluate(() => {
    const r = (el: Element) => {
      const b = el.getBoundingClientRect()
      return { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }
    }
    return {
      buttons: [...document.querySelectorAll('.dhikr-ayat .ayah-num')].map(r),
      marks: [...document.querySelectorAll('.dhikr-ayat .ayah-num > *')].map(r),
      lines: [...document.querySelectorAll('.dhikr-ayat')].map(r),
    }
  })

for (const lang of ['ar', 'en']) {
  test(`adhkar (${lang}): every ayah marker 44 px or more, drawn where it was`, async ({ page }) => {
    await api(page)
    await page.goto(`/today/adhkar?lang=${lang}&part=evening`)
    await expect(page.locator('.dhikr-ayat .ayah-num').first()).toBeVisible()
    const now = await boxes(page)
    expect(now.buttons.length).toBeGreaterThan(0)
    for (const b of now.buttons as Box[]) {
      expect(b.w).toBeGreaterThanOrEqual(44)
      expect(b.h).toBeGreaterThanOrEqual(44)
    }
    // The same page without the rule: the markers and the lines as before.
    await page.addStyleTag({ content: '.dhikr-ayat .ayah-num { padding: 0 !important; margin: 0 0.05em !important; }' })
    const before = await boxes(page)
    // within half a pixel (the margin's calc rounds a tenth of a pixel differently)
    const near = (a: Box[], b: Box[]) => {
      expect(a.length).toBe(b.length)
      a.forEach((x, i) => (['x', 'y', 'w', 'h'] as const).forEach((k) => expect(Math.abs(x[k] - b[i][k])).toBeLessThanOrEqual(0.5)))
    }
    near(now.marks, before.marks)
    near(now.lines, before.lines)
    expect(before.buttons.every((b) => b.w < 44)).toBe(true)
  })
}
