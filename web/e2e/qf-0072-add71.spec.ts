import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import config from '../src/config/recitation.json' with { type: 'json' }
import { ALL_RECITERS } from './helpers/all-reciters'
// Quran Foundation's al-Shuraim: mp3quran's is on the list too since 1.3 (add-on 0072-add160 §ب3), with his riwaya
// line; QF's row has none.
const qfShuraim = (page: import('@playwright/test').Page) => page.locator('.rd-reciter', { hasText: 'سعود الشريم', hasNot: page.locator('.rd-row-sub') })
import { fakeRecitation } from './helpers/fake-recitation'
import { routeCdn } from './helpers/packages'

// Add-on 0072-add71: Quran Foundation's ten reciters and QCF V2 pages behind the server's flag QF_EXTRAS. Runs on a
// plain web build (vite build + preview) with /api mocked: «off» answers 404 as the worker does by default; «on»
// answers in the shapes of worker/src/qf-extras.ts. QF itself is never asked (the app never calls it).
// The QCF page answer is MOCK data: the glyph codes are page 1's own code points in their order in the real font file
// (web/public/qcf/v2/p1.woff2, from QF's CDN), set on the Complex's words of al-Fatiha; the line breaks are this
// test's, not QF's layout data (no keys here).
//   cd web && BASE_URL=http://localhost:5241 npx playwright test e2e/qf-0072-add71.spec.ts --project=mobile
const ROOT = path.resolve(import.meta.dirname, '../..')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const UTH = path.join(ROOT, 'web/public/uthmani/hafs.json')
const QCF = path.join(ROOT, 'web/public/qcf/v2/p1.woff2')
test.skip(!fs.existsSync(QURAN) || !fs.existsSync(UTH), 'needs data/processed/quran.jsonl and the Uthmanic layer (outside git)')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; text: string; text_en?: string; muyassar?: string }
const rows: Row[] = fs.existsSync(QURAN) ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.sura <= 2) : []
const hafs = fs.existsSync(UTH) ? (JSON.parse(fs.readFileSync(UTH, 'utf8')) as { suras: { ayat: { words: string[] }[] }[] }) : { suras: [] }

/** Mock words of a page: each ayah's Complex words then its end, glyph codes from U+FC41 in order (the font's cmap). */
function qcfWords(sura: number, ayat: number[], linesOf: number[][]) {
  let code = 0xfc41
  const out: { s: number; a: number; p: number; t: string; c: string; l: number; u: string; q: string }[] = []
  ayat.forEach((a, i) => {
    const ws = hafs.suras[sura - 1].ayat[a - 1].words
    ws.forEach((w, j) => out.push({ s: sura, a, p: j + 1, t: 'word', c: String.fromCodePoint(code++), l: linesOf[i][j], u: w, q: w }))
    out.push({ s: sura, a, p: ws.length + 1, t: 'end', c: String.fromCodePoint(code++), l: linesOf[i][ws.length], u: '', q: '' })
  })
  return out
}
// Lines by word index (the end marker last), this test's own breaks.
const lineMap = (sura: number, ayat: number[], perLine: number, first: number) => {
  let n = 0
  return ayat.map((a) => Array.from({ length: hafs.suras[sura - 1].ayat[a - 1].words.length + 1 }, () => first + Math.floor(n++ / perLine)))
}

async function api(page: Page, flag: 'on' | 'off', o: { sync?: boolean; mismatch?: boolean } = {}) {
  const asked: string[] = []
  await page.route(/\/api\/suras$/, (r) => r.fulfill({ json: [1, 2].map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }))
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page })) } })
  })
  await page.route(/\/api\/(explain|mukhtasar|reviewed|asbab)/, (r) => r.fulfill({ status: 404, json: {} }))
  await page.route(/\/api\/sources\/status/, (r) => r.fulfill({ status: 404, json: {} }))
  await page.route(/\/api\/qf\//, (r) => {
    const u = new URL(r.request().url())
    asked.push(u.pathname)
    if (flag === 'off') return r.fulfill({ status: 404, json: { ok: false, error: 'off' } })
    if (u.pathname === '/api/qf/extras') return r.fulfill({ json: { reciters: true, pages: true, sync: !!o.sync } })
    if (u.pathname === '/api/qf/reciters')
      return r.fulfill({
        json: {
          reciters: [
            { read: 100010, qf: 10, mp3quran: 31, name: { ar: 'سعود الشريم', en: 'Saud Al-Shuraim' }, suras: Array.from({ length: 114 }, (_, i) => i + 1), offline: !!o.sync },
            { read: 100020, qf: 20, mp3quran: 118, name: { ar: 'محمود خليل الحصري', en: 'Mahmoud Khalil Al-Husary' }, suras: Array.from({ length: 114 }, (_, i) => i + 1), offline: !!o.sync },
          ],
          candidates: [],
          source: { name: 'Quran Foundation', url: 'https://quran.foundation' },
        },
      })
    const rec = u.pathname.match(/^\/api\/qf\/recitation\/(\d+)\/(\d+)$/)
    if (rec)
      return r.fulfill({
        json: { sura: Number(rec[2]), read: 100000 + Number(rec[1]), qf: Number(rec[1]), audio: `https://download.quranicaudio.com/qdc/test/${rec[2]}.mp3`, bytes: 1, ayat: Array.from({ length: 300 }, (_, i) => [i + 1, 500 + i * 7000, 7400 + i * 7000]), words: {} },
      })
    if (u.pathname === '/api/qf/page/1') {
      const ayat = [1, 2, 3, 4, 5, 6, 7]
      const words = qcfWords(1, ayat, lineMap(1, ayat, 6, 2))
      if (o.mismatch) words[1].q = words[1].u = 'ٱللَّهِۦ'
      return r.fulfill({ json: { page: 1, words, font: 'v2', source: { name: 'Quran Foundation', url: 'https://quran.foundation' } } })
    }
    return r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } })
  })
  return asked
}
/** Opens a sura from the Quran index inside the app. Since Talal's decision of 5 Nov 2026 the QCF glyphs in «صفحة» are
 *  an added choice («بخط صفحات طبعة ١٤٢٢هـ» in «المصاحف», off by default; pageMode turns it on here) whose fonts come
 *  from QF's CDN (answered from web/public/qcf, helpers/packages.ts): the app asks whether the pages are on when the
 *  sura opens with the choice on, shows the Complex's text meanwhile, and draws the glyphs once the answer is in. */
async function openSuraInApp(page: Page, n: number, flag: 'on' | 'off') {
  void flag
  await routeCdn(page)
  await page.goto('/quran?lang=ar')
  await page.evaluate((to) => {
    history.pushState(null, '', to)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, `/quran/${n}`)
}
const pageMode = (page: Page) => page.addInitScript(() => localStorage.getItem('imuslim.reader.v1') || localStorage.setItem('imuslim.reader.v1', JSON.stringify({ mode: 'mushaf', qcfText: true })))

test.describe('flag off (the default): nothing changes', () => {
  test('«القرّاء»: mp3quran\'s list alone, no Quran Foundation line', async ({ page }) => {
    const asked = await api(page, 'off')
    await page.goto('/quran/reciters?lang=ar')
    await expect(page.locator('.rd-reciter')).toHaveCount(ALL_RECITERS.length)
    await page.waitForTimeout(500)
    await expect(page.locator('.rd-reciter')).toHaveCount(ALL_RECITERS.length)
    await expect(page.getByTestId('qf-reciters-credit')).toHaveCount(0)
    expect(asked).toEqual(['/api/qf/extras'])
  })
  test('«صفحة»: the Complex\'s text as before, no QCF page, no credit, and no page asked', async ({ page }) => {
    const asked = await api(page, 'off')
    await pageMode(page)
    await openSuraInApp(page, 1, 'off')
    await expect(page.locator('.mushaf[data-mushaf=hafs] .mushaf-text')).toBeVisible()
    await expect(page.locator('.qcf-page')).toHaveCount(0)
    await expect(page.getByTestId('qcf-credit')).toHaveCount(0)
    await expect(page.getByText('تقسيم الأسطر ينتظر مصدره')).toHaveCount(0)
    expect(asked.filter((p) => p.startsWith('/api/qf/page'))).toEqual([])
  })
  test('«المصادر والشكر»: no Quran Foundation row', async ({ page }) => {
    await api(page, 'off')
    await page.goto('/sources?lang=ar')
    await expect(page.locator('.sr-list').first()).toBeVisible()
    await page.waitForTimeout(500)
    // Its own row (QUL's row names Quran Foundation in its own text, and stays).
    await expect(page.locator('[data-source=qf]')).toHaveCount(0)
  })
})

test.describe('flag on: they appear', () => {
  test('«القرّاء»: the Quran Foundation reciters after mp3quran\'s, with the credit line', async ({ page }) => {
    await api(page, 'on')
    await page.goto('/quran/reciters?lang=ar')
    await expect(page.locator('.rd-reciter')).toHaveCount(ALL_RECITERS.length + 2)
    await expect(qfShuraim(page)).toBeVisible()
    await expect(page.getByTestId('qf-reciters-credit')).toContainText('Quran Foundation')
    if (SHOTS) {
      await page.getByTestId('qf-reciters-credit').scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, 'd-reciters-qf-ar.png') })
    }
  })
  test('a Quran Foundation reciter plays in the same player, his audio from the URL our server gave, credited', async ({ page }) => {
    await api(page, 'on')
    await fakeRecitation(page)
    const qfAudio: string[] = []
    await page.route(/download\.quranicaudio\.com/, (r) => {
      qfAudio.push(r.request().url())
      return r.fulfill({ status: 200, contentType: 'audio/mpeg', body: fs.readFileSync(path.join(import.meta.dirname, 'fixtures/silence-8s.mp3')) })
    })
    await page.goto('/quran/reciters?lang=ar')
    await qfShuraim(page).locator('.rd-reciter-pick').click()
    // Content Sync not open (QF_SYNC off): no download, said plainly.
    await expect(page.getByTestId('qf-no-offline')).toContainText('للاستماع بالاتصال فقط')
    if (SHOTS) await page.getByTestId('mushaf-download').screenshot({ path: path.join(SHOTS, 'd-no-offline-ar.png') })
    await page.goto('/quran/1?lang=ar')
    await page.locator('.listen-bar .listen-main').click()
    await expect.poll(() => qfAudio.some((u) => u.endsWith('/qdc/test/1.mp3'))).toBe(true)
    await expect(page.getByTestId('qf-recitation-credit').first()).toContainText('التلاوة بصوت سعود الشريم من')
    await expect(page.getByTestId('qf-recitation-credit').first().locator('a')).toHaveText('Quran Foundation')
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'd-player-qf-ar.png') })
    await page.locator('.listen-bar .listen-stop').click()
  })
  test('«صفحة»: matching pages in the QCF V2 page font, by the Madinah lines, with «من Quran Foundation»; the tap as before', async ({ page }) => {
    test.skip(!fs.existsSync(QCF), 'needs web/public/qcf (scripts/qf/mushaf-assets.mjs)')
    await api(page, 'on')
    await pageMode(page)
    await openSuraInApp(page, 1, 'on')
    await expect(page.locator('.qcf-page[data-qcf-page="1"]')).toBeVisible()
    await expect(page.locator('.qcf-page .qcf-word')).toHaveCount(29)
    await expect(page.locator('.qcf-page .qcf-end')).toHaveCount(7)
    expect(await page.locator('.qcf-page').evaluate((el) => getComputedStyle(el).fontFamily)).toContain('QCF v2 p1')
    await expect.poll(() => page.evaluate(() => document.fonts.check('30px "QCF v2 p1"', 'ﱁ'))).toBe(true)
    await expect(page.getByTestId('qcf-credit')).toContainText('خطوط صفحات المصحف من')
    await expect(page.getByTestId('qcf-credit').locator('a')).toHaveText('Quran Foundation')
    await expect(page.getByText('تقسيم الأسطر ينتظر مصدره')).toHaveCount(0)
    if (SHOTS) await page.locator('.mushaf section').first().screenshot({ path: path.join(SHOTS, 'd-qcf-page1-ar.png') })
    await page.locator('#a-3').click()
    await expect(page.locator('dialog.sheet[open]')).toBeVisible()
    await page.keyboard.press('Escape')
    // Al-Baqara: no QCF answer for its pages in this test, so the whole sura keeps the Complex's text.
    await page.evaluate(() => {
      history.pushState(null, '', '/quran/2')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await expect(page.locator('.mushaf[data-mushaf=hafs] .mushaf-text').first()).toBeVisible()
    await expect(page.locator('.qcf-page')).toHaveCount(0)
  })
  test('a page with one word off keeps the Complex\'s text (the fallback), and says nothing of QF', async ({ page }) => {
    test.skip(!fs.existsSync(QCF), 'needs web/public/qcf (scripts/qf/mushaf-assets.mjs)')
    await api(page, 'on', { mismatch: true })
    await pageMode(page)
    await openSuraInApp(page, 1, 'on')
    await expect(page.locator('.mushaf[data-mushaf=hafs] .mushaf-text')).toBeVisible()
    await expect(page.locator('.qcf-page')).toHaveCount(0)
    await expect(page.getByTestId('qcf-credit')).toHaveCount(0)
  })
  test('«المصادر والشكر»: the Quran Foundation row', async ({ page }) => {
    await api(page, 'on')
    await page.goto('/sources?lang=ar')
    await expect(page.locator('[data-source=qf]')).toBeVisible()
    if (SHOTS) {
      await page.locator('[data-source=qf]').scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, 'd-sources-qf-ar.png') })
    }
  })
})
