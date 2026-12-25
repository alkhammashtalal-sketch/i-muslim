import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

// Add-on 0072-add169 §٢, «احفظ فيديو» in a browser (web/src/v2/cards/video/export.ts): the fan recorded from a canvas by
// MediaRecorder, in a type the browser records (isTypeSupported), with no server.
//   - the progress bar and its line «يُصنع الفيديو: …» while it is made, the fan still;
//   - the file downloaded: a video type (MP4 first, else WebM), 1080 × 1920, as long as the set's cards at 3 s each
//     (the closing card last), and with no audio track (CLAUDE.md §11);
//   - «تقليل الحركة»: the same length (plain cuts);
//   - then «حُفظ…»'s line for a browser («نُزِّل الفيديو إلى جهازك») and «شارك» to pass the file on.
// VIDEO_OUT=<dir>, or SHOTS (a run of named specs on GitHub), keeps the sample video and the screenshots of the progress
// for the review.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-video --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'sura']))
const OUT = process.env.VIDEO_OUT || process.env.SHOTS || ''

async function open(page: Page, lang: string, still: boolean) {
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/quran/2/255?lang=${lang}&theme=light`)
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.locator('[data-ayah="quran:2:255"]')).toBeVisible()
  await panel.getByTestId('make-cards').click()
  const fan = page.getByTestId('cards-preview')
  await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return fan
}

/** The video's facts as the browser plays it: its size and length (a recorder's WebM may carry no length: then read
 *  at its end), from the downloaded bytes. */
async function played(page: Page, bytes: Buffer, type: string) {
  return page.evaluate(
    async ({ b64, type }) => {
      const bin = atob(b64)
      const u8 = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i)
      const v = document.createElement('video')
      v.muted = true
      v.preload = 'metadata'
      v.src = URL.createObjectURL(new Blob([u8], { type }))
      await new Promise<void>((ok, bad) => {
        v.onloadedmetadata = () => ok()
        v.onerror = () => bad(new Error('video error ' + v.error?.code))
      })
      if (!Number.isFinite(v.duration)) {
        v.currentTime = 1e7
        await new Promise<void>((ok) => (v.ondurationchange = () => Number.isFinite(v.duration) && ok()))
      }
      return { w: v.videoWidth, h: v.videoHeight, s: v.duration }
    },
    { b64: bytes.toString('base64'), type },
  )
}

for (const still of [false, true])
  test(`«احفظ فيديو»: the fan recorded, a video 1080 × 1920, 3 s a card, no sound${still ? ' («تقليل الحركة»: plain cuts)' : ''}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'one run is enough: the recording is the same')
    test.setTimeout(120_000)
    const fan = await open(page, 'ar', still)
    const n = Number(await fan.getAttribute('data-count'))
    expect(n).toBeGreaterThan(2)
    expect(n).toBeLessThanOrEqual(20)
    // the browser records a canvas, in a type it takes
    const type = await page.evaluate(() => ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) ?? '')
    expect(type).not.toBe('')
    const btn = page.getByTestId('cards-video')
    await expect(btn).toHaveText('احفظ فيديو')
    const download = page.waitForEvent('download', { timeout: 90_000 })
    await btn.click()
    const making = page.getByTestId('cards-making')
    await expect(making).toBeVisible()
    await expect(making.getByRole('progressbar')).toHaveAttribute('aria-label', /^يُصنع الفيديو: /)
    await expect(fan).toHaveAttribute('data-turning', 'false')
    await expect(btn).toBeDisabled()
    // part way
    await expect.poll(async () => Number(await making.getByRole('progressbar').getAttribute('aria-valuenow')), { timeout: 30_000 }).toBeGreaterThan(20)
    if (OUT && !still) {
      fs.mkdirSync(OUT, { recursive: true })
      await making.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(OUT, 'web-progress-ar-390.png') })
    }
    const d = await download
    const file = await d.path()
    const bytes = fs.readFileSync(file)
    const name = d.suggestedFilename()
    const mp4 = bytes.subarray(4, 8).toString('latin1') === 'ftyp'
    const webm = bytes.readUInt32BE(0) === 0x1a45dfa3
    expect(mp4 || webm).toBe(true)
    expect(name).toMatch(mp4 ? /-video\.mp4$/ : /-video\.webm$/)
    expect(type.startsWith(mp4 ? 'video/mp4' : 'video/webm')).toBe(true)
    // no audio track: no sound handler in an MP4, no audio codec in a WebM
    const raw = bytes.toString('latin1')
    if (mp4) {
      expect(/hdlr[\s\S]{8}vide/.test(raw)).toBe(true)
      expect(/hdlr[\s\S]{8}soun/.test(raw)).toBe(false)
    }
    else for (const a of ['A_OPUS', 'A_VORBIS', 'A_AAC']) expect(raw.includes(a)).toBe(false)
    const v = await played(page, bytes, mp4 ? 'video/mp4' : 'video/webm')
    expect(v.w).toBe(1080)
    expect(v.h).toBe(1920)
    // each card 3 s, the closing card's whole 3 s included (a recorder's start and stop within half a second)
    expect(Math.abs(v.s - n * 3)).toBeLessThan(0.6)
    // the line for a browser, and «شارك» to pass the file on
    const done = page.getByTestId('cards-video-done')
    await expect(done).toHaveAttribute('data-saved', 'downloaded')
    await expect(done).toHaveAttribute('data-count', '1')
    await expect(done).toContainText('نُزِّل الفيديو إلى جهازك')
    await expect(page.getByTestId('cards-video-share')).toBeVisible()
    await expect(page.getByTestId('cards-video-clips')).toHaveCount(0)
    await expect(btn).toBeEnabled()
    if (OUT) {
      fs.mkdirSync(OUT, { recursive: true })
      fs.copyFileSync(file, path.join(OUT, `web-sample${still ? '-still' : ''}.${mp4 ? 'mp4' : 'webm'}`))
      if (!still) {
        await done.scrollIntoViewIfNeeded()
        await page.screenshot({ path: path.join(OUT, 'web-done-ar-390.png') })
      }
      fs.writeFileSync(path.join(OUT, `web-sample${still ? '-still' : ''}.json`), JSON.stringify({ type, cards: n, width: v.w, height: v.h, seconds: v.s, bytes: bytes.length }, null, 1) + '\n')
    }
  })

// Decision 103: «احفظ الكل»، «احفظ فيديو»، «شارك» in one row under the fan, as the approved board, «شارك» the filled one;
// the row holds in the longer languages down to 320 px, no label cut or out of its button.
for (const [w, h] of [
  [390, 844],
  [375, 667],
  [360, 800],
  [320, 640],
] as const)
  test(`the three buttons in one row under the fan at ${w}×${h}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'the phones’ sizes')
    test.setTimeout(300_000)
    await page.setViewportSize({ width: w, height: h })
    for (const lang of ['ar', 'en', 'ur', 'de', 'ru', 'ta', 'ml', 'fr']) {
      const fan = await open(page, lang, true)
      const row = await page.locator('.cd-buttons > button').evaluateAll((bs) =>
        bs.map((b) => {
          const r = b.getBoundingClientRect()
          return { id: b.getAttribute('data-testid'), top: r.top, left: r.left, right: r.right, primary: b.classList.contains('rd-primary'), over: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1 }
        }),
      )
      expect(row.map((b) => b.id)).toEqual(['cards-save', 'cards-video', 'cards-share'])
      for (const b of row) {
        expect(Math.abs(b.top - row[0].top), `${lang} ${b.id} in the row`).toBeLessThan(1)
        expect(b.over, `${lang} ${b.id} holds its label`).toBe(false)
        expect(b.left).toBeGreaterThanOrEqual(0)
        expect(b.right).toBeLessThanOrEqual(w)
      }
      expect(row.map((b) => b.primary)).toEqual([false, false, true])
      // under the fan
      const fb = (await fan.boundingBox())!
      expect(row[0].top).toBeGreaterThan(fb.y)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
      if (OUT && lang === 'ar' && w === 390) {
        fs.mkdirSync(OUT, { recursive: true })
        await page.locator('.cd-buttons').scrollIntoViewIfNeeded()
        await page.screenshot({ path: path.join(OUT, 'row-ar-390.png') })
      }
    }
  })
