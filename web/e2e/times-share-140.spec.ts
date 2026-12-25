// Sharing the month table (relay/w1/topics/times-premium.md, add-on 15 Dec 03:55 item 5), on a build with
// VITE_POLISH_TIMES=on: the icon button in the premium month header (target >= 44), the sheet with the image, the share
// (the Web Share API with files, stubbed to capture the file) or the download where the browser cannot share files,
// the PNG decoded at 1080 wide, in ar, en and ur at 390 and 320. No request leaves the page.
//   cd web && VITE_POLISH_TIMES=on npx vite build --outDir <on> && npx vite preview --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> npx playwright test e2e/times-share-140.spec.ts --project=mobile
import { expect, test, type Page } from '@playwright/test'
import { ORNATE } from '../playwright.config'

test.use({ storageState: ORNATE })

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.setTimeout(240_000)

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA' }
const NAMES = { ar: 'الرياض', en: 'Riyadh', ur: 'ریاض' } as const
type L = keyof typeof NAMES

async function open(page: Page, lang: L, canShareFiles: boolean) {
  const outside: string[] = []
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => (outside.push(r.request().url()), r.abort()))
  await page.clock.setFixedTime(new Date('2026-12-13T09:00:00Z'))
  await page.addInitScript(
    ([l, name, can]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', source: 'city', country: 'SA', name }))
      const w = window as unknown as { __shared: { name: string; type: string; size: number; title?: string }[] }
      w.__shared = []
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d: { files?: File[] }) => can && !!d.files?.length })
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (d: { files?: File[]; title?: string }) => {
          for (const f of d.files ?? []) w.__shared.push({ name: f.name, type: f.type, size: f.size, title: d.title })
          ;(window as unknown as { __blob: File | undefined }).__blob = d.files?.[0]
        },
      })
    },
    [lang, NAMES[lang], canShareFiles] as const,
  )
  await page.addLocatorHandler(page.getByTestId('welcome-start'), (s) => s.click())
  await page.goto('/today/month')
  await page.getByTestId('month-table').waitFor({ timeout: 60_000 })
  await page.evaluate(() => document.fonts.ready)
  return outside
}

for (const width of [390, 320])
  for (const lang of ['ar', 'en', 'ur'] as const)
    test.describe(`${lang} at ${width}`, () => {
      test.use({ viewport: { width, height: 800 } })

      test('the header button, its target, and the shared PNG', async ({ page }) => {
        const outside = await open(page, lang, true)
        const btn = page.getByTestId('month-share')
        await expect(btn).toBeVisible()
        const box = (await btn.boundingBox())!
        // (to the thousandth: 44 is told as 43.999998 where the button stands on a part of a pixel)
        expect(Math.round(box.width * 1000) / 1000).toBeGreaterThanOrEqual(44)
        expect(Math.round(box.height * 1000) / 1000).toBeGreaterThanOrEqual(44)
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        // in the month's header, above the table
        expect(box.y).toBeLessThan((await page.getByTestId('month-table').boundingBox())!.y)
        expect(await btn.getAttribute('aria-label')).toBeTruthy()
        await btn.click()
        await expect(page.getByTestId('month-share-image')).toBeVisible({ timeout: 60_000 })
        await page.getByTestId('month-share-go').click()
        await expect.poll(() => page.evaluate(() => (window as any).__shared.length)).toBe(1)
        const f = await page.evaluate(() => (window as any).__shared[0] as { name: string; type: string; size: number })
        expect(f.type).toBe('image/png')
        expect(f.name).toMatch(/^prayer-times-2026-12\.png$/)
        const dims = await page.evaluate(async () => {
          const b = (window as any).__blob as File
          const bmp = await createImageBitmap(b)
          return { w: bmp.width, h: bmp.height }
        })
        expect(dims.w).toBe(1080)
        expect(dims.h).toBeGreaterThan(1900)
        expect(outside, 'no request left the page').toEqual([])
      })

      test('a browser that cannot share files downloads the PNG', async ({ page }) => {
        await open(page, lang, false)
        await page.getByTestId('month-share').click()
        await expect(page.getByTestId('month-share-image')).toBeVisible({ timeout: 60_000 })
        const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('month-share-go').click()])
        expect(dl.suggestedFilename()).toBe('prayer-times-2026-12.png')
        const buf = await (await import('node:fs/promises')).readFile((await dl.path())!)
        expect(buf.subarray(1, 4).toString()).toBe('PNG')
        expect(buf.readUInt32BE(16)).toBe(1080)
        expect(buf.readUInt32BE(20)).toBeGreaterThan(1900)
      })
    })
