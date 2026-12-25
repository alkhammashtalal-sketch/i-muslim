import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { routeCdn } from './helpers/packages'
import { workerRoutes } from './helpers/worker-data'
import { openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// Quran Foundation compliance for 1.4.0 (QUEUE B4ب; RND-06 items 10 and 11): a print's page words from the regular API
// are held for the visit only, never kept on the device; a downloaded print reads offline from its Content Sync copy
// alone; and the «mushaf-pages» copies of builds before 1.4.0 are deleted at start. Runs on a built app (vite build, or
// `vite build --mode native` with VITE_API_BASE on localhost) with /api mocked: QF is never asked, and no QF content is
// used. The page-1 words are MOCK data as in qf-0072-add71.spec.ts: the Complex's own words of al-Fatiha with page 1's
// glyph codes in the font's order. The 1422 print's fonts come from web/public/qcf (helpers/packages.ts).
//   cd web && npm run build && npx vite preview --port 5241 --strictPort &
//   BASE_URL=http://localhost:5241 npx playwright test e2e/qf-compliance-140.spec.ts --project=mobile
// «A later visit with no way to QF's content» is a reload with every /api/qf request and QF's CDN failing; our own
// routes (the Complex's text) still answer, since a browser has no offline copy of the suras (that is the native app's).
// A built app with no service worker cannot reload under context.setOffline.
const ROOT = path.resolve(import.meta.dirname, '../..')
const PUB = path.join(ROOT, 'web/public')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const UTH = path.join(PUB, 'uthmani/hafs.json')
const HERE = [QURAN, UTH, path.join(PUB, 'qcf/v2/p1.woff2'), path.join(PUB, 'qcf/v2/p604.woff2'), path.join(PUB, 'qcf/surah-names-v1.woff2')].every((f) => fs.existsSync(f))
test.use({ serviceWorkers: 'block' })

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; text: string }
const rows: Row[] = HERE ? fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row).filter((r) => r.sura <= 2) : []
const hafs = HERE ? (JSON.parse(fs.readFileSync(UTH, 'utf8')) as { suras: { ayat: { words: string[] }[] }[] }) : { suras: [] }
type W = { s: number; a: number; p: number; t: string; c: string; l: number; u: string; q: string }
/** Page 1's mock words: al-Fatiha's Complex words then each end (its number in Arabic-Indic digits, as the print's check
 *  wants: qcf-match.ts endNumberOk), glyph codes from U+FC41 in order, six to a line from line 2. */
function page1(): W[] {
  let code = 0xfc41
  let n = 0
  const out: W[] = []
  for (let a = 1; a <= 7; a++) {
    const ws = hafs.suras[0].ayat[a - 1].words
    ws.forEach((w, j) => out.push({ s: 1, a, p: j + 1, t: 'word', c: String.fromCodePoint(code++), l: 2 + Math.floor(n++ / 6), u: w, q: w }))
    const num = String(a).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))
    out.push({ s: 1, a, p: ws.length + 1, t: 'end', c: String.fromCodePoint(code++), l: 2 + Math.floor(n++ / 6), u: num, q: num })
  }
  return out
}
const SOURCE = { name: 'Quran Foundation', url: 'https://quran.foundation' }

/** The API as a server with QF's pages on. `sync`: Content Sync on (page 1 as above, the other pages a filler row that
 *  never matches the Complex, so only page 1 can draw), or off (404 «sync_off»). Returns the QF paths asked. */
async function api(page: Page, sync: boolean) {
  const asked: string[] = []
  await page.route(/\/api\/suras$/, (r) => r.fulfill({ json: [1, 2].map((n) => ({ n, name: rows.find((x) => x.sura === n)!.sura_name, ayat: rows.filter((x) => x.sura === n).length, page: rows.find((x) => x.sura === n)!.page })) }))
  await page.route(/\/api\/sura\/(\d+)/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split('/').pop())
    const ayat = rows.filter((x) => x.sura === n)
    return r.fulfill({ json: { n, name: ayat[0].sura_name, basmala: n === 1 ? null : 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', ayat: ayat.map((a) => ({ aya: a.aya, id: a.id, text: a.text, page: a.page })) } })
  })
  await page.route(/\/api\/(explain|mukhtasar|reviewed|asbab|sources)/, (r) => r.fulfill({ status: 404, json: {} }))
  await page.route(/\/api\/qf\//, (r) => {
    const u = new URL(r.request().url())
    asked.push(u.pathname)
    if (u.pathname === '/api/qf/extras') return r.fulfill({ json: { reciters: false, pages: true, sync } })
    if (u.pathname === '/api/qf/page/1') return r.fulfill({ json: { page: 1, words: page1(), font: 'v2', source: SOURCE } })
    const m = u.pathname.match(/^\/api\/qf\/mushaf\/(v1|v2)$/)
    if (m) {
      if (!sync) return r.fulfill({ status: 404, json: { ok: false, error: 'sync_off' } })
      const from = Number(u.searchParams.get('from'))
      const to = Number(u.searchParams.get('to'))
      const pages: Record<string, W[]> = {}
      for (let n = from; n <= to; n++) pages[String(n)] = n === 1 ? page1() : [{ s: 2, a: 1, p: 1, t: 'word', c: 'x', l: 1, u: 'x', q: 'x' }]
      return r.fulfill({ json: { codes: m[1], resource: { group: 'mushafs', id: 1 }, sync_sequence: 1, fetched: new Date().toISOString(), pages, source: SOURCE } })
    }
    return r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } })
  })
  return asked
}
/** Downloads the 1422 print through «المصاحف» (the person's own press), chooses it, and sees page 1 drawn. */
async function downloadAndRead(page: Page, words: 'synced' | 'unavailable') {
  await page.goto('/quran/1?lang=ar')
  await openRow(page, 'masahif')
  const card = page.locator('dialog.sheet[open]').getByTestId('print-v2')
  await card.getByTestId('download-v2').click()
  const row = card.getByTestId('pkg-v2')
  await expect(row).toHaveAttribute('data-status', 'ready', { timeout: 240_000 })
  await expect(row).toHaveAttribute('data-words', words)
  await card.locator('.ms-pick').click()
  await expect(page.getByTestId('mushaf-reader')).toHaveAttribute('data-edition', 'v2', { timeout: 30_000 })
  await expect(page.locator('.mp[data-page="1"] .mw').first()).toBeVisible({ timeout: 30_000 })
}
/** A later visit with no way to QF's content: every /api/qf request and QF's CDN fail (routes added last are tried first). */
async function laterVisitOffline(page: Page) {
  const asked: string[] = []
  await page.route(/\/api\/qf\//, (r) => {
    asked.push(new URL(r.request().url()).pathname)
    return r.abort('internetdisconnected')
  })
  await page.route('https://verses.quran.foundation/**', (r) => r.abort('internetdisconnected'))
  await page.reload()
  return asked
}

// The two tests of a downloaded print need its fonts and the Complex's text, outside git; the third needs neither.
test.describe('a downloaded 1422 print', () => {
  test.skip(!HERE, 'needs data/processed/quran.jsonl, the Uthmanic layer and web/public/qcf (outside git)')

  test('a downloaded print with no Content Sync copy: a page read online is not drawn again on a later visit without QF; nothing kept', async ({ page }) => {
    test.setTimeout(360_000)
    await routeCdn(page)
    await api(page, false)
    await downloadAndRead(page, 'unavailable')
    // The regular API's answer was not put anywhere on the device.
    expect(await page.evaluate(() => caches.has('mushaf-pages'))).toBe(false)
    await laterVisitOffline(page)
    // What the app shows when a print's words cannot be had: the sura in the Complex's text (Quran.tsx → SuraView).
    await expect(page.locator('.mushaf[data-mushaf=hafs] .mushaf-text')).toBeVisible({ timeout: 30_000 })
    await expect(page.getByTestId('mushaf-reader')).toHaveCount(0)
    await expect(page.locator('.mp .mw')).toHaveCount(0)
    expect(await page.evaluate(() => caches.has('mushaf-pages'))).toBe(false)
  })

  test('a downloaded print with its Content Sync copy: drawn on a later visit without QF, nothing asked of the page API', async ({ page }) => {
    test.setTimeout(360_000)
    await routeCdn(page)
    const online = await api(page, true)
    await downloadAndRead(page, 'synced')
    // Its words came by Content Sync (13 answers). The page API may be read while the copy is made, in memory only.
    expect(online.filter((p) => p.startsWith('/api/qf/mushaf/v2')).length).toBe(13)
    const offline = await laterVisitOffline(page)
    await expect(page.getByTestId('mushaf-reader')).toHaveAttribute('data-edition', 'v2', { timeout: 30_000 })
    await expect(page.locator('.mp[data-page="1"] .mw').first()).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('.mp[data-page="1"] .mp-fallback')).toHaveCount(0)
    expect(offline.filter((p) => p.startsWith('/api/qf/page/'))).toEqual([])
  })
})

// QF's pages switched off on our server (QF_PAGES, docs/REMOTE-SWITCHES.md; so on next since 13 December 2026): the
// prints' downloads, 48 to 98 MB each, would hold fonts no page could be drawn with. None is offered then, and the line
// a downloaded print shows stands in its place, in Arabic and outside it; with the pages on, and before the server has
// answered, the downloads are there. The Indo-Pak mushaf is the app's own package: offered either way.
for (const lang of ['ar', 'en'] as const)
  test(`the server's pages off: no print's download is offered, and the line says why (${lang})`, async ({ page }) => {
    let pages: boolean | null = false
    let cdn = 0
    await page.route('https://verses.quran.foundation/**', (r) => (cdn++, r.abort()))
    await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
    // al-Fatiha from the repository's samples (or the rows here), so the reader and its «…» are up
    await workerRoutes(page, ['sura'], { samples: true })
    await page.route(/\/api\/qf\/extras$/, (r) => (pages === null ? r.abort('internetdisconnected') : r.fulfill({ json: { reciters: true, pages, sync: true } })))
    const sheet = page.locator('dialog.sheet[open]')
    const open = async () => {
      await page.goto(`/quran/1?lang=${lang}`)
      await openRow(page, 'masahif')
      await expect(sheet.getByTestId('print-v2')).toBeVisible({ timeout: 30_000 })
    }
    await open()
    const prints = sheet.locator('[data-testid^="print-v"]')
    const n = await prints.count()
    expect(n).toBeGreaterThanOrEqual(2)
    await expect(sheet.locator('[data-testid^="pages-off-"]')).toHaveCount(n)
    await expect(sheet.getByTestId('pages-off-v2')).toHaveText({ ar: 'صفحات هذه الطبعة لا تصل الآن. يُعرض نص المجمع بخطه.', en: 'This print’s pages cannot be reached now. The Complex’s text is shown in its font.' }[lang])
    await expect(sheet.locator('[data-testid^="download-v"], [data-testid^="preview-btn-v"]')).toHaveCount(0)
    await expect(sheet.getByTestId('download-indopak')).toBeVisible()
    if (process.env.SHOTS) {
      await sheet.getByTestId('print-v2').scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${process.env.SHOTS}/prints-off-${lang}-${test.info().project.name}.png` })
    }
    for (const on of [true, null]) {
      pages = on
      await open()
      await expect(sheet.getByTestId('download-v2')).toBeVisible()
      await expect(sheet.locator('[data-testid^="pages-off-"]')).toHaveCount(0)
    }
    expect(cdn, 'nothing asked of the prints\' own host').toBe(0)
  })

test('the «mushaf-pages» copies an earlier build kept are deleted at start; the downloads\' store stays', async ({ page }) => {
  // No fonts and no Quran data: every /api answer is a 404 of ours, QF's extras off.
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) =>
    new URL(r.request().url()).pathname === '/api/qf/extras' ? r.fulfill({ json: { reciters: false, pages: false, sync: false } }) : r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }),
  )
  await page.goto('/quran?lang=ar')
  await page.evaluate(async () => {
    await (await caches.open('mushaf-pages')).put(`${location.origin}/api/qf/page/5`, new Response('{"page":5,"words":[],"font":"v2"}', { headers: { 'x-kept': String(Date.now()) } }))
    await (await caches.open('mushaf-packages')).put(`${location.origin}/__mushaf-packages__/test.json`, new Response('{}'))
  })
  await page.reload()
  // A few seconds after start (App.tsx), never waited for by the first screen.
  await expect.poll(() => page.evaluate(() => caches.has('mushaf-pages')), { timeout: 15_000 }).toBe(false)
  expect(await page.evaluate(() => caches.has('mushaf-packages'))).toBe(true)
})
