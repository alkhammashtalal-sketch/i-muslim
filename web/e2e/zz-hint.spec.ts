import { test, type Page } from '@playwright/test'
import path from 'node:path'
import { ORNATE } from '../playwright.config'
// A probe, never merged: on a day that is no occasion itself, the home with the next occasion's line alone (as it is) and with
// the medallion's hint over it (as with the compass on): where the next prayer's line then stands against the app's bar.
//   npx vite build && npx vite preview
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
const SHOTS = process.env.SHOTS
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const ALL = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'am', 'az', 'bs', 'de', 'fa', 'ha', 'it', 'ja', 'ku', 'ml', 'ps', 'pt', 'ru', 'so', 'sw', 'ta', 'th', 'tl', 'uz', 'vi', 'yo', 'zh']
const FEW = ['ar', 'en', 'de', 'ta', 'ml', 'tr', 'fr']
const BOTH = '.mh-page[data-line] .mh-qlabel.is-off{display:block!important}.mh-page[data-line] .mh-qlabel.is-off + .mh-occ{margin-top:5px!important}'
const RUNS = [
  [390, 844, 47, 34, ALL],
  [375, 812, 50, 34, ALL],
  [440, 956, 62, 34, FEW],
  [360, 740, 0, 0, FEW],
  [375, 667, 20, 0, FEW],
] as const
async function measure(page: Page) {
  return page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)?.getBoundingClientRect()
    const g = document.createElement('canvas').getContext('2d')!
    const foot = (q: string) => {
      const el = document.querySelector(q)
      if (!el) return NaN
      const cs = getComputedStyle(el)
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const m = g.measureText(el.textContent!.trim())
      const range = document.createRange()
      range.selectNodeContents(el)
      const r = [...range.getClientRects()].pop()!
      return r.top + (r.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) + m.actualBoundingBoxDescent
    }
    const p = document.querySelector<HTMLElement>('.mh-page')!
    const bar = box('.v2-nav')!.top
    const r1 = (v: number) => Math.round(v * 10) / 10
    return {
      next: r1(bar - Math.max(foot('.mh-next-name'), foot('.mh-next-in'))),
      band: r1(bar - (box('.mh-next .mh-band-svg > rect')?.bottom ?? NaN)),
      pill: r1(bar - (box('.mh-occ')?.bottom ?? NaN)),
      cut: getComputedStyle(p).getPropertyValue('--mh-cut'),
      name: p.style.getPropertyValue('--mh-name') || '1',
      hint: document.querySelector('[data-testid=mihrab-kaaba-label]')?.textContent,
      line: document.querySelector('[data-testid=mihrab-occasion]')?.textContent,
    }
  })
}
for (const [w, h, top, bottom, langs] of RUNS)
  test(`probe: ${w} by ${h}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the phone')
    test.setTimeout(900_000)
    await page.setViewportSize({ width: w, height: h })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
    await page.clock.install({ time: new Date('2027-01-25T10:00:00+03:00') })
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.addInitScript((p) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('muslim.welcome.v1', '1')
    }, RIYADH)
    await page.addInitScript((css) => {
      if (!location.search.includes('both')) return
      const put = () => {
        const s = document.createElement('style')
        s.textContent = css
        document.documentElement.append(s)
      }
      if (document.documentElement) put()
      else new MutationObserver((_, o) => document.documentElement && (o.disconnect(), put())).observe(document, { childList: true })
    }, BOTH)
    for (const lang of langs)
      for (const how of ['now', 'both']) {
        await page.goto(`/?lang=${lang}&probe=${how}`)
        await page.waitForSelector('[data-testid=mihrab-occasion]')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        console.log('HINT', JSON.stringify({ w, h, lang, how, ...(await measure(page)) }))
        if (SHOTS && ['ar', 'en', 'de'].includes(lang)) await page.screenshot({ path: path.join(SHOTS, `hint-${w}x${h}-${lang}-${how}.png`) })
      }
  })
