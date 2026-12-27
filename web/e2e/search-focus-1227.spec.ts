// A search says where the writing is: its box's own line changes as the field takes the focus, by day and by night, in each look
// (27 December 2026, the independent review: the reciters' and the Mushaf's showed nothing, and «مزخرف»'s line by night stood on the
// box's edge, lapis on the night's lapis, so its gold went and nothing came).
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const PREMIUM = (process.env.RELEASE_FLAGS ?? 'store') === 'premium'
const SHOTS = process.env.SHOTS ?? ''
const LOOKS = PREMIUM ? (['ink', 'ornate'] as const) : (['store'] as const)

/** The box round the field, the field's own if it stands alone. */
const BOX = '.rd-search, .ik-search, .sp-search, .dt-search'
const boxOf = (page: Page) => page.locator(BOX).filter({ has: page.locator('input') }).first()

for (const look of LOOKS)
  for (const time of ['day', 'night'] as const)
    test(`the searches, ${look}, ${time}: the line round the field answers the focus`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar', timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })
      const page = await ctx.newPage()
      await page.clock.setFixedTime(new Date(time === 'day' ? '2027-01-20T10:30:00+03:00' : '2027-01-20T21:30:00+03:00'))
      await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      await page.addInitScript(([look, time]) => {
        if (location.protocol === 'about:') return
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
        localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
        if (look !== 'store') localStorage.setItem('muslim.style.v1', JSON.stringify({ style: look, appearance: time }))
      }, [look, time] as const)
      const bad: string[] = []
      for (const [key, route] of [['reciters', '/quran/reciters'], ['mushaf', '/quran/search']] as const) {
        await page.goto(route)
        const box = boxOf(page)
        await expect(box, key).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
        await page.waitForTimeout(500)
        const b = (await box.boundingBox())!
        const clip = { x: Math.floor(b.x) - 6, y: Math.floor(b.y) - 6, width: Math.ceil(b.width) + 12, height: Math.ceil(b.height) + 12 }
        const shot = () => page.screenshot({ clip, animations: 'disabled', caret: 'hide' })
        const rest = await shot()
        await box.locator('input').focus()
        await page.waitForTimeout(300)
        const on = await shot()
        if (SHOTS) {
          fs.mkdirSync(SHOTS, { recursive: true })
          fs.writeFileSync(path.join(SHOTS, `search-${look}-${time}-${key}-rest.png`), rest)
          fs.writeFileSync(path.join(SHOTS, `search-${look}-${time}-${key}-on.png`), on)
        }
        // down the middle of the box, from outside it to its field: the least a point of the line must stand out from what is beside it
        // is 3 to 1 (WCAG 2.2, 1.4.11), with the focus on; and the line is not the one at rest
        const [line, moved] = await page.evaluate(async ([a, b]) => {
          const col = async (src: string) => {
            const im = new Image()
            im.src = src
            await im.decode()
            const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
            const g = c.getContext('2d', { willReadFrequently: true })!
            g.drawImage(im, 0, 0)
            const d = g.getImageData(Math.round(c.width / 2), 0, 1, 40).data
            return Array.from({ length: 40 }, (_, y) => [d[y * 4], d[y * 4 + 1], d[y * 4 + 2]])
          }
          const lum = (p: number[]) => {
            const [r, g, b] = p.map((v) => ((v /= 255), v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            return 0.2126 * r + 0.7152 * g + 0.0722 * b
          }
          const ratio = (x: number[], y: number[]) => (Math.max(lum(x), lum(y)) + 0.05) / (Math.min(lum(x), lum(y)) + 0.05)
          const [A, B] = [await col(a), await col(b)]
          const changed = B.map((p, y) => y).filter((y) => Math.max(...B[y].map((v, k) => Math.abs(v - A[y][k]))) > 24)
          // the field's ground, under the line
          const ground = B[36]
          return [Math.max(0, ...changed.map((y) => ratio(B[y], ground))), changed.length] as const
        }, [`data:image/png;base64,${rest.toString('base64')}`, `data:image/png;base64,${on.toString('base64')}`] as const)
        console.log(`LINE ${look} ${time} ${key} ${line.toFixed(1)} ${moved}`)
        if (!moved) bad.push(`${key}: nothing answers the focus`)
        else if (line < 3) bad.push(`${key}: the line stands out ${line.toFixed(1)} to 1, not 3`)
      }
      await ctx.close()
      expect(bad).toEqual([])
    })
