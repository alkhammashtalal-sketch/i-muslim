import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { workerRoutes } from './helpers/worker-data'

// Two pictures no build draws left what is built (vite.config.ts UNDRAWN_ART; relay/w1/topics/final-review-1224.md أ5).
// The share cards must be what they were, pixel by pixel: every approved design at every size, drawn by the built app
// («vite preview») once as it is now, without the two files, and once with both given back to it. Nothing asks for them
// either time, and no picture of /art/ is missing. (It stays: a picture taken out of the builds later is caught here.)
//   npx vite preview --port 8804 ; BASE_URL=http://localhost:8804 npx playwright test cards-art-built-1224 --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
test.describe.configure({ timeout: 900_000 })

const web = path.resolve(import.meta.dirname, '..')
const UNDRAWN = JSON.parse(fs.readFileSync(path.join(web, 'vite.config.ts'), 'utf8').match(/const UNDRAWN_ART = (\[[^\]]*\])/)![1].replaceAll("'", '"')) as string[]
const STYLES = JSON.parse(fs.readFileSync(path.join(web, 'src/v2/cards/model.ts'), 'utf8').match(/export const STYLES: Style\[\] = (\[[^\]]+\])/)![1].replace(/'/g, '"')) as string[]
const SHAPES = ['post', 'story', 'snap', 'square'] as const
const NAME = 44
const EPOCH = Date.parse('2026-10-22T09:00:00Z')

/** The builder on the name's page, and every design at this size: the pixels of each card the fan shows, as one digest. */
async function round(page: Page, shape: (typeof SHAPES)[number]) {
  const asked: string[] = []
  const missing: string[] = []
  const onRequest = (r: { url(): string }) => void (UNDRAWN.some((f) => r.url().includes(f)) && asked.push(r.url()))
  const onResponse = (r: { url(): string; status(): number; headers(): Record<string, string> }) => {
    const u = new URL(r.url())
    if (/^\/(art|looks|sky)\//.test(u.pathname) && (r.status() >= 400 || /text\/html/.test(r.headers()['content-type'] ?? ''))) missing.push(u.pathname)
  }
  page.on('request', onRequest)
  page.on('response', onResponse)
  await page.goto(`/today/name/${NAME}?lang=ar&theme=light`)
  await expect(page.getByTestId('name-day')).toBeVisible()
  await page.getByTestId('name-cards').click()
  const fan = page.getByTestId('cards-preview')
  await expect(fan).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  await page.locator('.cd-pick .rd-tabs').first().getByRole('tab').nth(SHAPES.indexOf(shape)).click()
  const drawn: Record<string, string> = {}
  for (const style of STYLES) {
    const r = page.locator(`[data-testid="cards-styles"] [role="radio"][data-style="${style}"]`)
    await r.scrollIntoViewIfNeeded()
    await r.click()
    await expect(r).toHaveAttribute('aria-checked', 'true')
    await expect
      .poll(
        () =>
          fan.evaluate((pv: HTMLElement) => {
            const imgs = [...pv.querySelectorAll('img.cd-thumb')] as HTMLImageElement[]
            return `${pv.dataset.shape} ${pv.dataset.ready} ${pv.dataset.flip} ${imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0)}`
          }),
        { timeout: 60_000, message: `${shape} ${style}` },
      )
      .toBe(`${shape} true 0 true`)
    drawn[style] = await fan.evaluate(async (pv: HTMLElement) => {
      const out: string[] = [String(pv.dataset.style)]
      for (const i of pv.querySelectorAll<HTMLImageElement>('img.cd-thumb')) {
        await i.decode()
        const c = document.createElement('canvas')
        c.width = i.naturalWidth
        c.height = i.naturalHeight
        const x = c.getContext('2d')!
        x.drawImage(i, 0, 0)
        const d = await crypto.subtle.digest('SHA-256', x.getImageData(0, 0, c.width, c.height).data)
        out.push(`${c.width}x${c.height}:${[...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('')}`)
      }
      return out.join(' ')
    })
  }
  page.off('request', onRequest)
  page.off('response', onResponse)
  return { drawn, asked, missing }
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await workerRoutes(page, ['passage', 'hadith', 'adhkar', 'sura'], { samples: true })
  await namesRoute(page, { quoted: false })
  await page.clock.setFixedTime(new Date(EPOCH + (NAME - 1) * 86_400_000))
})

for (const shape of SHAPES)
  test(`the share cards without the two pictures are the cards with them, pixel by pixel, and nothing asks for them (${shape})`, async ({ page }) => {
    expect(UNDRAWN).toEqual(['welcome-B5.webp', 'card-art-B4.webp'])
    expect(STYLES.length).toBeGreaterThanOrEqual(23)
    // the build under test has neither (the preview answers an address it does not have with the app's own page)
    for (const f of UNDRAWN) expect((await page.request.get(`/art/${f}`)).headers()['content-type'] ?? '', f).not.toContain('image/')
    const now = await round(page, shape)
    for (const f of UNDRAWN) await page.route(`**/art/${f}`, (r) => r.fulfill({ path: path.join(web, 'public/art', f), contentType: 'image/webp' }))
    const before = await round(page, shape)
    expect(now.asked, 'asked for').toEqual([])
    expect(before.asked, 'asked for, where they are given').toEqual([])
    expect(now.missing, 'missing').toEqual([])
    expect(Object.keys(now.drawn)).toEqual(STYLES)
    expect(now.drawn).toEqual(before.drawn)
    // the digests are of real cards: a design's own, never one picture for all
    expect(new Set(Object.values(now.drawn)).size).toBeGreaterThan(STYLES.length / 2)
  })
