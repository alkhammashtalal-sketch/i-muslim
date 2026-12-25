import { test, type Page } from '@playwright/test'
// vite preview
// VITE_OCC_LANTERNS=on
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { dark: '2027-01-25T21:00:00+03:00', dusk: '2027-01-25T17:15:00+03:00', night: '2027-02-15T21:01:00+03:00', day: '2027-02-15T10:00:00+03:00', fitr: '2027-03-09T10:00:00+03:00', adha: '2027-05-16T10:00:00+03:00', normal: '2027-01-25T10:00:00+03:00', doubt: '2027-03-08T18:50:00+03:00' }
const PHONES = [
  [320, 640, 0],
  [375, 667, 20],
  [390, 844, 47],
  [440, 956, 62],
] as const

/** Both Eids announced, on the days the clock stands on (WHEN). */
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }

/** `occasions`: the server's file (the two Eids announced by default); null, a phone that never read one. */
async function open(page: Page, when: keyof typeof WHEN, path: string, o: { occasions?: object | null; look?: string; runs?: boolean } = {}) {
  // `runs`: a clock that goes on from there (what is measured again after a while: the ink's centring)
  if (o.runs) await page.clock.install({ time: new Date(WHEN[when]) })
  else await page.clock.setFixedTime(new Date(WHEN[when]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.unroute('**/config/hijri.json')
  await page.route('**/config/hijri.json', (r) => (o.occasions === null ? r.abort() : r.fulfill({ json: { offset: 0, occasions: o.occasions ?? EIDS } })))
  await page.addInitScript(
    ([p, look]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      // the welcome seen: the home is at rest, so what the server's file brings shows as it comes
      localStorage.setItem('muslim.welcome.v1', '1')
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
    },
    [RIYADH, o.look ?? ''] as const,
  )
  await page.goto(path)
}
async function phone(page: Page, [w, h, top]: readonly [number, number, number], bottom = 0) {
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
}
/** The ink of each line's letters (its first line), top and bottom: the lines under the home's belt, and the boxes round them. */
const lines = (page: Page) =>
  page.evaluate(() => {
    const g = document.createElement('canvas').getContext('2d')!
    const box = (q: string) => {
      const r = document.querySelector(q)?.getBoundingClientRect()
      return r ? ([r.top, r.bottom] as const) : null
    }
    const ink = (q: string) => {
      const el = document.querySelector(q)
      const n = el && document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()
      if (!n) return null
      const cs = getComputedStyle(n.parentElement!)
      const m = document.createElement('i')
      m.style.cssText = 'display:inline-block;width:0;height:0'
      n.parentElement!.insertBefore(m, n)
      const base = m.getBoundingClientRect().bottom
      m.remove()
      // the rows its letters are drawn on (the canvas's own measure of a Hindi or a Malayalam line is a point more than its ink)
      const c = g.canvas
      ;[c.width, c.height] = [4 * 500, 4 * 160]
      g.scale(4, 4)
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      g.textAlign = 'center'
      g.fillText(n.textContent!.trim(), 250, 80)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const rows: number[] = []
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) {
        rows.push(y)
        break
      }
      return [base + rows[0] / 4 - 80, base + (rows[rows.length - 1] + 1) / 4 - 80] as const
    }
    const id = (x: string) => `[data-testid=${x}]`
    return { medal: box('.mh-medal-svg')!, label: ink(id('mihrab-kaaba-label'))!, band: box('.mh-next .mh-band-svg > rect')!, frame: box('.mh-next .mh-band-svg [data-frame]')!, title: ink('.mh-next .mh-band-h')!, big: ink(id('occ-big'))!, meaning: ink(id('occ-meaning')), next: ink(id('occ-next'))!, bar: box('.v2-nav')! }
  })

test('probe', async ({ page: first, context }) => {
  test.setTimeout(600_000)
  void first
  for (const [size, bottom, list] of [[[375, 667, 20], 0, ['ml', 'ta', 'hi', 'th', 'bn', 'am', 'en', 'ar']]] as const)
    for (const lang of list) {
      const page = await context.newPage()
      await phone(page, size as unknown as readonly [number, number, number], bottom)
      await open(page, 'night', `/?lang=${lang}`, { runs: true })
      await page.waitForSelector('[data-testid=occ-big]')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(1500)
      const l = await lines(page)
      const more = await page.evaluate(() => {
        const g = document.createElement('canvas').getContext('2d')!
        const p = document.querySelector<HTMLElement>('.mh-page')!
        const one = (q: string) => {
          const el = document.querySelector(q)
          const n = el && (document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text | null)
          if (!n) return null
          const cs = getComputedStyle(n.parentElement!)
          g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
          const m = g.measureText(n.textContent!.trim())
          const range = document.createRange()
          range.selectNodeContents(n)
          const r = range.getClientRects()[0]
          if (!r) return null
          const i = document.createElement('i')
          i.style.cssText = 'display:inline-block;width:0;height:0'
          n.parentElement!.insertBefore(i, n)
          const base = i.getBoundingClientRect().bottom
          i.remove()
          const b = el!.getBoundingClientRect()
          return { t: n.textContent, size: cs.fontSize, n: range.getClientRects().length, box: [b.top, b.bottom], rect: [r.top, r.height], fa: m.fontBoundingBoxAscent, fd: m.fontBoundingBoxDescent, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, base: base - r.top, est: (r.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) }
        }
        const vars = Object.fromEntries(['k', 'title', 'label', 'band', 'big', 'meaning', 'next'].map((x) => [x, p.style.getPropertyValue(`--oa-${x}`)]))
        const nav = document.querySelector('.v2-nav')!.getBoundingClientRect().top
        return { dpr: devicePixelRatio, nav, vars, cut: getComputedStyle(p).getPropertyValue('--mh-cut'), s: getComputedStyle(p).getPropertyValue('--s'), label: one('.mh-qlabel'), big: one('.oh-big'), next: one('.oh-next'), title: one('.mh-next .mh-band-h') }
      })
      console.log(`PROBE ${size[0]} ${lang} ${JSON.stringify({ l, more })}`)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/probe-${size[0]}-${lang}.png` })
      await page.close()
    }
})
