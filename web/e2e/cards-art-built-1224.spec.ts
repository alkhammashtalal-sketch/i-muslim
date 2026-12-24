import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { workerRoutes } from './helpers/worker-data'

// Two pictures no build draws left the two apps (vite.config.ts UNDRAWN_ART; relay/w1/topics/final-review-1224.md أ5): the
// share cards must draw without them. Every approved design at every size, drawn by the built app («vite preview»): nothing
// asks for either picture, no picture of /art/ is missing, and each design draws a card of its own (one that cannot hold
// the text at a size is drawn in another, and the picker says so: model.ts drawnIn). (The cards' pixels are
// what they were: the build's scripts, styles and fonts are the same bytes before and after, review-size-1224. The test
// stays: a picture taken out of the apps later while a card still draws it is caught here.)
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
  const unfit: string[] = []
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
    if ((await r.getAttribute('data-fits')) === 'false') unfit.push(style)
  }
  page.off('request', onRequest)
  page.off('response', onResponse)
  return { drawn, unfit, asked, missing }
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await workerRoutes(page, ['passage', 'hadith', 'adhkar', 'sura'], { samples: true })
  await namesRoute(page, { quoted: false })
  await page.clock.setFixedTime(new Date(EPOCH + (NAME - 1) * 86_400_000))
})

for (const shape of SHAPES)
  test(`every approved share card is drawn without the two pictures that left the apps: nothing asks for them, nothing is missing (${shape})`, async ({ page }) => {
    expect(UNDRAWN).toEqual(['welcome-B5.webp', 'card-art-B4.webp'])
    expect(STYLES.length).toBeGreaterThanOrEqual(23)
    const now = await round(page, shape)
    expect(now.asked, 'asked for').toEqual([])
    expect(now.missing, 'missing').toEqual([])
    expect(Object.keys(now.drawn)).toEqual(STYLES)
    // real cards: the design that drew them (the fan's own word) and their digests
    const cards = STYLES.map((style) => ({ style, by: now.drawn[style].split(' ')[0], px: now.drawn[style].split(' ').slice(1).join(' ') }))
    expect(cards.filter((c) => !/^\d{3,}x\d{3,}:[0-9a-f]{64}/.test(c.px))).toEqual([])
    // drawn in another design only where the picker says this one does not hold the text at this size
    expect(cards.filter((c) => c.by !== c.style && !now.unfit.includes(c.style)).map((c) => `${c.style} drawn in ${c.by}`)).toEqual([])
    expect(cards.filter((c) => c.by === c.style).length, 'designs drawn as themselves').toBeGreaterThanOrEqual(shape === 'square' ? 19 : STYLES.length)
    // one design, one set of pixels; two designs, two sets
    expect(new Set(cards.map((c) => `${c.by} ${c.px}`)).size).toBe(new Set(cards.map((c) => c.by)).size)
    expect(new Set(cards.map((c) => c.px)).size).toBe(new Set(cards.map((c) => c.by)).size)
  })
