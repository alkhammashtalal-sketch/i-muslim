import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// Decision 29 of 1.3, item A9 (relay/w1/0072-review-queue/decisions-1.3.md): «اشرح لي بلغتي» in the ayah sheet for the
// 23 languages whose method-2 work is reviewed, none for the eight drafts. At 390 wide on a plain web build, our
// server's routes answered here (no Worker, no model, nothing from the network): /api/passage from data/processed,
// /api/explain mocked (switch on, mock mode). Held:
//   - Chinese 2:255: the button shows under al-Muyassar; pressed, it posts {id, lang: zh} and shows the text with
//     «شرح آلي» and «ترجمة آلية» in Chinese;
//   - Amharic 2:255 (a draft): the switch is on, yet no button, and nothing is posted.
//   cd web && BASE_URL=http://localhost:<port> npx playwright test e2e/explain-langs-1.3.spec.ts --project=mobile
// SHOTS=<dir> saves a picture per case.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, '390 px only')
const SHOTS = process.env.SHOTS ?? ''
const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const HAVE = fs.existsSync(path.join(PROCESSED, 'quran.jsonl'))
test.skip(!HAVE, 'needs data/processed (outside git)')

type Row = Record<string, string>
const quran = new Map<string, Row>()
function quranRow(id: string): Row | undefined {
  if (!quran.size)
    for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n')) {
      const m = line.match(/^\{"id": ?"(quran:(1|2):\d+)"/)
      if (m) quran.set(m[1], JSON.parse(line))
    }
  return quran.get(id)
}
const strings = (lang: string) =>
  (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${lang}.json`), 'utf8')) as Record<string, Record<string, string>>)['web/src/i18n#STRINGS']
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(300)
  await page.screenshot({ path: path.join(SHOTS, name) })
}
const ZH_TEXT = '这节经文说明只有安拉配受崇拜，他永生不灭，从不睡眠。（测试文字）'

async function serve(page: Page) {
  const posted: string[] = []
  let status = 0
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => r.fulfill({ status: 404, json: { ok: false } }))
  // the reviewed translation of al-Muyassar (static files): none here, so the only button is the machine explanation's
  await page.route('**/explain/**', (r) => r.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' }))
  await page.route(/\/api\/suras$/, (r) =>
    r.fulfill({ json: [1, 2].map((n) => ({ n, name: quranRow(`quran:${n}:1`)!.sura_name, ayat: n === 1 ? 7 : 286, page: Number(quranRow(`quran:${n}:1`)!.page) })) }),
  )
  await page.route('**/api/sura/*', (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = [...Array(n === 1 ? 7 : 286)].map((_, i) => quranRow(`quran:${n}:${i + 1}`)!).map((q) => ({ aya: Number(q.aya), id: q.id, text: q.text, page: Number(q.page) }))
    return r.fulfill({ json: { n, name: quranRow(`quran:${n}:1`)!.sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat } })
  })
  await page.route('**/api/passage/*', (r) => {
    const u = new URL(r.request().url())
    const id = decodeURIComponent(u.pathname.split('/').pop()!)
    const q = quranRow(id)
    if (!q || u.searchParams.get('with')) return r.fulfill({ status: 404, json: { ok: false } })
    const [, s, a] = id.split(':').map(Number)
    return r.fulfill({
      json: {
        id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true,
        ayah: { sura: s, aya: a, page: Number(q.page), suraName: q.sura_name, suraAyat: s === 1 ? 7 : 286, urlEn: q.url_en },
        tafsir: [{ key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, paragraphs: [q.muyassar], ref: '', url: q.url }],
      },
    })
  })
  await page.route('**/api/explain', (r) => {
    if (r.request().method() === 'GET') {
      status++
      return r.fulfill({ json: { enabled: true, mode: 'mock' } })
    }
    posted.push(r.request().postData() ?? '')
    return r.fulfill({ json: { text: ZH_TEXT, fromCache: false, mock: true, source: { name: 'التفسير الميسر', url: quranRow('quran:2:255')!.url } } })
  })
  return { posted, status: () => status }
}

test('Chinese 2:255 (reviewed): the button shows, posts {id, lang: zh}, and shows the labelled text', async ({ page }) => {
  const t = strings('zh')
  const { posted } = await serve(page)
  await page.goto('/quran/2/255?lang=zh&theme=light')
  const sheet = page.locator('dialog.sheet[open]')
  await expect(sheet.locator('#muyassar-h')).toBeVisible()
  const btn = sheet.getByRole('button', { name: t.explainMine })
  await expect(btn).toBeVisible()
  await shot(page, 'zh-2-255-button-390.png')
  await btn.click()
  const box = sheet.locator('section.explain-box')
  await expect(box.locator('p.explanation')).toHaveText(ZH_TEXT)
  await expect(box).toContainText(t.machineExplanation)
  await expect(box).toContainText(t.badgeMT)
  expect(posted.map((p) => JSON.parse(p))).toEqual([{ id: 'quran:2:255', lang: 'zh' }])
  await box.scrollIntoViewIfNeeded()
  await shot(page, 'zh-2-255-box-390.png')
  const w = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }))
  expect(w.doc).toBeLessThanOrEqual(w.win)
})

test('Amharic 2:255 (a method-2 draft): the switch is on, yet no button and nothing posted', async ({ page }) => {
  const t = strings('am')
  const { posted, status } = await serve(page)
  await page.goto('/quran/2/255?lang=am&theme=light')
  const sheet = page.locator('dialog.sheet[open]')
  await expect(sheet.locator('#muyassar-h')).toBeVisible()
  await expect.poll(status).toBeGreaterThan(0)
  await page.waitForTimeout(800)
  await expect(sheet.getByRole('button', { name: t.explainMine })).toHaveCount(0)
  await expect(sheet.locator('.explain-btn')).toHaveCount(0)
  await expect(sheet.locator('section.explain-box')).toHaveCount(0)
  expect(posted).toEqual([])
  await shot(page, 'am-2-255-390.png')
})
