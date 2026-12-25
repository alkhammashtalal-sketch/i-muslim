import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// The Indo-Pak mushaf (add-on 0072-add147 §4): the King Fahd Complex's «حفص نستعليق» on QUL's 15-line pages, an
// optional package in «المصاحف» under «الرسم الهندي/الباكستاني — رواية حفص عن عاصم». Its two files are the app's own
// (web/public/mushaf/indopak, built by scripts/ingest/indopak-build.mjs, outside git), served here by vite:
// The card is in every build since add-on 0072-add157 §6 (its 42 ayat checked against the Complex's print):
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5241 --strictPort
//   BASE_URL=http://localhost:5241 npx playwright test e2e/indopak-0072.spec.ts --project mobile
//   (SHOTS=<folder> for the pictures)
const PUB = path.resolve(import.meta.dirname, '../public')
test.skip(!fs.existsSync(path.join(PUB, 'mushaf/indopak/pages.json')), 'needs web/public/mushaf/indopak (node scripts/ingest/indopak-build.mjs)')
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()!.width}.png` })
}
const sheet = (page: Page) => page.locator('dialog.sheet[open]')
const kept = (page: Page) =>
  page.evaluate(async () => (typeof caches === 'undefined' ? [] : (await (await caches.open('mushaf-packages')).keys()).map((k) => new URL(k.url).pathname).filter((p) => p.includes('/indopak/'))))

async function openSheet(page: Page, lang = 'ar') {
  await page.goto(`/quran/2?lang=${lang}`)
  await openRow(page, 'masahif')
  await expect(sheet(page).getByTestId('print-indopak')).toBeVisible()
}
async function download(page: Page) {
  const card = sheet(page).getByTestId('print-indopak')
  await card.getByTestId('download-indopak').click()
  await expect(card.getByTestId('pkg-indopak')).toHaveAttribute('data-status', 'ready', { timeout: 60_000 })
  return card
}

test('the card: its name, Talal\'s line, its size, nothing on the device until asked', async ({ page }) => {
  await openSheet(page)
  const card = sheet(page).getByTestId('print-indopak')
  await expect(card.getByTestId('indopak-line')).toContainText('الرسم الهندي/الباكستاني — رواية حفص عن عاصم')
  await expect(card).toContainText('مصحف «حفص نستعليق» من مجمع الملك فهد')
  await expect(card.getByTestId('download-indopak')).toHaveText(/نزّل \(.+ م\.ب\)/)
  await expect(card.locator('.ms-pick')).toBeDisabled()
  expect(await kept(page)).toEqual([])
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'indopak-card-ar')
})

test('the online preview: page 3 in the Complex\'s font, checked, nothing kept', async ({ page }) => {
  await openSheet(page)
  const card = sheet(page).getByTestId('print-indopak')
  await card.getByTestId('preview-btn-indopak').click()
  await expect(card.getByTestId('preview-indopak')).toHaveAttribute('data-state', 'ready', { timeout: 30_000 })
  await expect(card.getByTestId('preview-indopak').locator('.mp-ip .mw').first()).toBeVisible()
  expect(await kept(page)).toEqual([])
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'indopak-preview-ar')
})

test('a file that is not its fingerprint is not kept, and the download says so', async ({ page }) => {
  await page.route('**/mushaf/indopak/pages.json', (r) => r.fulfill({ status: 200, body: '{"v":1,"pages":[]}', headers: { 'content-type': 'application/json' } }))
  await openSheet(page)
  const card = sheet(page).getByTestId('print-indopak')
  await card.getByTestId('download-indopak').click()
  await expect(card.getByTestId('pkg-indopak')).toHaveAttribute('data-error', 'integrity')
  await expect(card).toContainText('وصل ملف لا يطابق أصله، فلم يُحفظ وتوقف التنزيل.')
  expect((await kept(page)).sort()).toEqual(['/__mushaf-packages__/indopak/mushaf/indopak/HafsNastaleeq-Ver10.otf', '/__mushaf-packages__/indopak/state.json'])
})

test('download, choose, read: al-Fatiha, al-Baqara, a page mid-mushaf, a tap opens the ayah; then delete', async ({ page }) => {
  test.setTimeout(180_000)
  await openSheet(page)
  const card = await download(page)
  await expect(card).toContainText('على جهازك، وتعمل بلا إنترنت.')
  expect((await kept(page)).sort()).toEqual(['/__mushaf-packages__/indopak/mushaf/indopak/HafsNastaleeq-Ver10.otf', '/__mushaf-packages__/indopak/mushaf/indopak/pages.json', '/__mushaf-packages__/indopak/state.json'])
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'indopak-card-ready-ar')
  await card.locator('.ms-pick').click()
  const reader = page.getByTestId('mushaf-reader')
  await expect(reader).toHaveAttribute('data-edition', 'indopak')

  // Al-Fatiha: the Indo-Pak page 1 (the reader opens at the Madinah page's first ayah).
  await page.goto('/quran/page/1')
  await expect(reader.locator('section.mp-ip')).toHaveAttribute('data-page', '1')
  await expect(reader.locator('.mp-ip .mw-end')).toHaveCount(7)
  await expect(reader.locator('.mp-ip .mp-hdr')).toHaveCount(1)
  // Fifteen lines, none wider than the page, none touching the next (CLAUDE.md §8).
  const fit = async () =>
    reader.locator('.mp-ip').evaluate((sec) => {
      const lines = [...sec.querySelectorAll<HTMLElement>('.mp-line')]
      const body = sec.querySelector<HTMLElement>('.mp-body')!.getBoundingClientRect()
      const over = lines.filter((l) => l.scrollWidth > l.clientWidth + 1 || l.getBoundingClientRect().right > body.right + 1).length
      return { lines: lines.length, over }
    })
  expect((await fit()).over).toBe(0)
  await shot(page, 'indopak-p1-fatiha-ar')

  // Al-Baqara's start: page 2, its title and basmala, then 2:1.
  await page.goto('/quran/page/2')
  await expect(reader.locator('section.mp-ip')).toHaveAttribute('data-page', '2')
  await expect(reader.locator('.mp-ip .mw-end[data-s="2"][data-a="1"]')).toBeVisible()
  expect((await fit()).over).toBe(0)
  await shot(page, 'indopak-p2-baqara-ar')

  // Mid-mushaf: al-Kahf (the Madinah page 294's first ayah, 18:5).
  await page.goto('/quran/page/294')
  await expect(reader.locator('.mp-ip .mw[data-s="18"][data-a="5"]').first()).toBeVisible()
  const mid = Number(await reader.locator('section.mp-ip').getAttribute('data-page'))
  expect(mid).toBeGreaterThan(280)
  expect(mid).toBeLessThan(320)
  expect(await fit()).toEqual({ lines: 15, over: 0 })
  await shot(page, `indopak-p${mid}-kahf-ar`)
  // Two lines never touch: each line's ink inside its own line box (the font's marks included).
  const touching = await reader.locator('.mp-ip').evaluate((sec) => {
    const ls = [...sec.querySelectorAll<HTMLElement>('.mp-line')]
    let n = 0
    for (let i = 1; i < ls.length; i++) {
      const a = ls[i - 1].getBoundingClientRect()
      const b = ls[i].getBoundingClientRect()
      if (b.top < a.bottom - 0.5) n++
    }
    return n
  })
  expect(touching).toBe(0)

  // A tap on an ayah's number opens its panel.
  await reader.locator('.mp-ip .mw-end[data-s="18"][data-a="5"]').click()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
  await page.keyboard.press('Escape')

  // The page turns: the next page is the next Indo-Pak page.
  await page.goto('/quran/page/1')
  await expect(reader.locator('section.mp-ip')).toHaveAttribute('data-page', '1')
  await page.keyboard.press('ArrowLeft')
  await expect(reader.locator('section.mp-ip')).toHaveAttribute('data-page', '2')

  // No connection at all: every request fails; the reader's own slider to page 300 still draws it from the device.
  await page.context().setOffline(true)
  const asked: string[] = []
  await page.route('**/*', (r) => {
    asked.push(r.request().url())
    return r.abort('internetdisconnected')
  })
  await reader.locator('.mp-head, .mp-foot').first().click()
  await reader.locator('.mr-slider input[type=range]').fill('300')
  await expect(reader.locator('section.mp-ip')).toHaveAttribute('data-page', '300')
  await expect(reader.locator('section.mp-ip .mw').first()).toBeVisible()
  expect(asked.filter((u) => u.includes('/mushaf/indopak/'))).toEqual([])
  await shot(page, 'indopak-p300-offline-bars-ar')
  await page.unroute('**/*')
  await page.context().setOffline(false)

  // Delete: back to «نص المصحف بلا صفحات», nothing of it kept.
  // (From the reader's own tools: with this mushaf chosen, «صفحة» opens it.)
  await reader.locator('.mr-tool', { hasText: 'المصاحف' }).click()
  const c2 = sheet(page).getByTestId('print-indopak')
  await c2.getByTestId('delete-indopak').click()
  await c2.getByTestId('delete-yes-indopak').click()
  // The reader closes to «نص المصحف بلا صفحات» at the page being read (the Madinah page of its first ayah).
  await expect(reader).toHaveCount(0)
  await expect.poll(() => kept(page)).toEqual([])
  // The sura being read (al-Kahf or after, from the Indo-Pak page 300), not al-Fatiha.
  await expect(page).toHaveURL(/\/quran\/(1[89]|2[0-9])\//)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}').edition)).toBe('text')
})

test('performance: the download\'s size, the page turn\'s time, the memory, on the mobile viewport', async ({ page }) => {
  test.setTimeout(180_000)
  const manifest = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/quran/mushaf/indopak-manifest.json'), 'utf8'))
  const bytes = manifest.font.bytes + manifest.data.bytes
  // The package: the Complex's font and the 610 pages, under 3 MB (the 1405 print is 48 MB).
  expect(bytes).toBeLessThan(3_000_000)
  await openSheet(page)
  const heap0 = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0)
  const card = await download(page)
  await card.locator('.ms-pick').click()
  const reader = page.getByTestId('mushaf-reader')
  await page.goto('/quran/page/300')
  await expect(reader.locator('section.mp-ip .mw').first()).toBeVisible({ timeout: 20_000 })
  // Twenty page turns, each timed from the key to the new page's words drawn.
  const times: number[] = []
  for (let k = 0; k < 20; k++) {
    const ms = await page.evaluate(
      () =>
        new Promise<number>((done) => {
          const before = document.querySelector('section.mp-ip')?.getAttribute('data-page')
          const t0 = performance.now()
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
          const tick = () => {
            const sec = document.querySelector('section.mp-ip')
            if (sec && sec.getAttribute('data-page') !== before && sec.querySelector('.mw')) requestAnimationFrame(() => done(performance.now() - t0))
            else requestAnimationFrame(tick)
          }
          tick()
        }),
    )
    times.push(ms)
  }
  const heap1 = await page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0)
  times.sort((a, b) => a - b)
  const report = { packageBytes: bytes, turnMsMedian: Math.round(times[10]), turnMsMax: Math.round(times[19]), heapMB: { before: +(heap0 / 1e6).toFixed(1), after: +(heap1 / 1e6).toFixed(1) } }
  console.log(JSON.stringify(report))
  if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'perf-mobile.json'), `${JSON.stringify(report, null, 1)}\n`)
  expect(times[19]).toBeLessThan(1500)
  if (heap1) expect(heap1 - heap0).toBeLessThan(80_000_000)
})

test('the English card', async ({ page }) => {
  await openSheet(page, 'en')
  await expect(sheet(page).getByTestId('indopak-line')).toContainText('Indo-Pak script — Hafs ‘an ‘Asim')
  await expect(sheet(page).getByTestId('download-indopak')).toHaveText(/Download \(.+ MB\)/)
})
