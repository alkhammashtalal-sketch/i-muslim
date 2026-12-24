import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Decision 410 question 2 (Talal, 1 Dec 02:37: «موافق»): under the rain's supplication and the after-rain words on
// «السماء», outside Arabic, the two lines every dhikr has (add-on 0072-add266): the reading, then the meaning or the
// line «no approved translation in your language yet». Checked on the iPhone 16e and the SE, at day and at night, in the
// look «السماء» (full/SkyFull.tsx) and an instrument («الخليلي», SkyTop.tsx), in ar en hi tr ru bn:
//   - outside Arabic the block is there, with its reading (data-from) and its meaning or the «none» line; in Arabic it is
//     not (the line above stays as it was: the first screen's lock, Arabic, is untouched);
//   - the overlap rule (add-on 0072-add263; Talal: no two lines touch, tails and diacritics never the next line): no two
//     line boxes of the rain's texts intersect; each line's ink (its font's measured ascent and descent) fits its line
//     pitch; the block does not ride on the line above it nor run off the screen; nothing covers its lines.
// Shots to SAY410_SHOTS (default test-results/say410).
//   vite dev (VITE_API_PROXY to the next Worker), then:
//   BASE_URL=http://127.0.0.1:<port> [SAY410_SHOTS=<dir>] npx playwright test e2e/sky-rain-say-410.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'the mobile project; the devices are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.describe.configure({ mode: 'parallel' })

const SHOTS = process.env.SAY410_SHOTS ?? path.resolve(import.meta.dirname, '../../test-results/say410')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const DEVICES = [
  { name: '16e', w: 390, h: 844, dpr: 3 },
  { name: 'se', w: 375, h: 667, dpr: 2 },
] as const
// 20 November (10 Jumada II): no occasion's line, which takes the rain line's place on the sky
const TIMES = { day: '2026-11-20T10:00:00+03:00', night: '2026-11-20T22:00:00+03:00' } as const
const LANGS = (process.env.SAY410_LANGS ?? 'ar,en,hi,tr,ru,bn').split(',')
// «السماء» (full/SkyFull.tsx) and an instrument, «الخليلي» (SkyTop.tsx): the two that draw the rain's line (the default,
// «السماء في المحراب», has its own top without it)
const LOOKS = (process.env.SAY410_LOOKS ?? 'sky,khalil').split(',')
const RAIN = { cloud: 96, precip: 0.8, code: 61, temp: 19 }
const PARTLY = { cloud: 40, precip: 0, code: 2, temp: 23 }

async function setup(page: Page, at: string, lang: string, look: string, after: boolean) {
  await page.clock.setFixedTime(new Date(at))
  const t0 = Date.parse(at) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|api\.open-meteo\.com)/, (r) => r.abort())
  await page.route('https://api.open-meteo.com/**', (r) => {
    const now = Date.parse(at)
    const rainy = (i: number) => !after || (Date.parse(time[i] + ':00Z') < now - 30 * 60_000 && Date.parse(time[i] + ':00Z') > now - 3 * 3600_000)
    const col = (k: keyof typeof RAIN) => time.map((_, i) => (rainy(i) ? RAIN[k] : PARTLY[k]))
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, cloud_cover: col('cloud'), precipitation: col('precip'), weather_code: col('code'), temperature_2m: col('temp') } }) })
  })
  await page.addInitScript(
    ([place, look, lang]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look }))
    },
    [RIYADH, look, lang] as const,
  )
}

/** The overlap rule on the rain's texts (the line and its block): the findings, empty when none. */
function lines(): string[] {
  const out: string[] = []
  const roots = [...document.querySelectorAll('.sky-rain-line, .sky-rain-say')]
  type L = { el: Element; r: DOMRect; key: string }
  const all: L[] = []
  const canvas = document.createElement('canvas').getContext('2d')!
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent?.trim()) continue
      const el = n.parentElement!
      const cs = getComputedStyle(el)
      const range = document.createRange()
      range.selectNodeContents(n)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5)
      // the lines of this text: its rects, merged by their top
      const rows = new Map<number, DOMRect>()
      for (const r of rects) {
        const k = Math.round(r.top)
        const p = rows.get(k)
        rows.set(k, p ? new DOMRect(Math.min(p.left, r.left), Math.min(p.top, r.top), Math.max(p.right, r.right) - Math.min(p.left, r.left), Math.max(p.bottom, r.bottom) - Math.min(p.top, r.top)) : r)
      }
      for (const [k, r] of rows) all.push({ el, r, key: `${el.className || el.tagName}@${k}` })
      // the ink of its letters (their tails and marks) within the line's pitch: measured at ten times the size, so the
      // letters' own outline counts and not the machine's whole pixels (Linux rounds a letter's edges out to them: the
      // source line at 19 px, 21.5 up and 12.4 down in the font, came out 22 + 13 = 35 over a pitch of 34.2)
      canvas.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * 10}px ${cs.fontFamily}`
      const m = canvas.measureText(n.textContent)
      const ink = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 10
      const pitch = cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : parseFloat(cs.lineHeight)
      if (rows.size > 1 && ink > pitch + 0.5) out.push(`ink ${ink.toFixed(1)} > pitch ${pitch.toFixed(1)}: «${n.textContent.slice(0, 30)}»`)
    }
  }
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i].r, b = all[j].r
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      if (x > 0.5 && y > 0.5 && Math.abs(a.top - b.top) > 1) out.push(`lines touch: ${all[i].key} / ${all[j].key} (${y.toFixed(1)} px)`)
    }
  const vw = document.documentElement.clientWidth
  for (const root of roots) {
    const r = root.getBoundingClientRect()
    if (r.left < -0.5 || r.right > vw + 0.5) out.push(`off the screen: ${root.className} ${Math.round(r.left)}..${Math.round(r.right)} of ${vw}`)
  }
  const line = document.querySelector('.sky-rain-line')?.getBoundingClientRect()
  const say = document.querySelector('.sky-rain-say')?.getBoundingClientRect()
  if (line && say && say.top < line.bottom - 0.5) out.push(`the block rides on the line: ${say.top.toFixed(1)} < ${line.bottom.toFixed(1)}`)
  // nothing covers the block's lines
  for (const p of document.querySelectorAll('.sky-rain-say p')) {
    p.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
    const r = p.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + Math.min(r.width / 2, 20), r.top + r.height / 2)
    if (hit && !p.contains(hit) && !hit.contains(p)) out.push(`covered: «${p.textContent?.slice(0, 20)}» by ${hit.className || hit.tagName}`)
  }
  return out
}

for (const d of DEVICES)
  for (const [when, at] of Object.entries(TIMES))
    for (const look of LOOKS)
      for (const after of [false, true])
        test.describe(`${d.name} ${when} ${look} ${after ? 'after the rain' : 'rain'}`, () => {
          test.use({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: d.dpr })
          for (const lang of LANGS)
            test(lang, async ({ page }) => {
              await setup(page, at, lang, look, after)
              await page.goto(`/?lang=${lang}`)
              const line = page.locator(after ? '[data-testid=sky-after-rain-line]' : '[data-testid=sky-rain-line]').first()
              await expect(line).toBeVisible({ timeout: 30_000 })
              const block = page.locator(after ? '[data-testid=sky-after-rain-say]' : '[data-testid=sky-rain-say]')
              if (lang === 'ar') {
                await page.waitForTimeout(1500)
                await expect(block).toHaveCount(0)
              } else {
                await expect(block).toBeVisible({ timeout: 15_000 })
                await expect(block.getByTestId('dhikr-say')).toHaveAttribute('data-from', /^(book|hadeethenc|auto)$/)
                await expect(block.getByTestId('dhikr-meaning').or(block.getByTestId('dhikr-none')).first()).toBeVisible()
              }
              await page.evaluate(() => document.fonts.ready)
              await line.scrollIntoViewIfNeeded()
              await page.waitForTimeout(300)
              const found = await page.evaluate(lines)
              fs.mkdirSync(SHOTS, { recursive: true })
              const name = `${d.name}-${when}-${look}-${after ? 'after' : 'rain'}-${lang}`
              fs.writeFileSync(path.join(SHOTS, `${name}.json`), JSON.stringify({ found }, null, 1))
              await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
              expect(found).toEqual([])
            })
        })
