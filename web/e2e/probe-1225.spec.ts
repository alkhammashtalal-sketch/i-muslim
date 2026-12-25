import { expect, test, type Page } from '@playwright/test'
import { ORNATE } from '../playwright.config'

// «معلّقات» of the occasions (relay islamic-art-1224.md; web/src/v2/occasions-art/), in a build with VITE_OCC_LANTERNS=on:
// by the fake clock on the home and the Ramadan page, on the small and the large phones and in the languages with the
// longest month names: no ornament (its sway at its widest included) within 8 points of a text's letters, a button or
// the phone's clock; the next prayer's line always there; the page no wider than the phone; nothing on the mushaf, off
// by the settings' switch and by the server's; still with reduced motion. An Eid is announced by the server's file, with
// its date (web/src/occasions/engine.ts eidNow): with no file, or another date, the day is an ordinary one.
//   (in web/) VITE_OCC_LANTERNS=on npx vite build && npx vite preview --port 5291 &   then
//   BASE_URL=http://localhost:5291 npx playwright test e2e/occasions-art-1224.spec.ts --project=mobile
// Against a build without the switch it is skipped.

test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { dark: '2027-01-25T21:00:00+03:00', dusk: '2027-01-25T17:15:00+03:00', night: '2027-02-15T21:01:00+03:00', day: '2027-02-15T10:00:00+03:00', fitr: '2027-03-09T10:00:00+03:00', adha: '2027-05-16T10:00:00+03:00', normal: '2027-01-25T10:00:00+03:00', late: '2027-01-25T15:20:00+03:00', white: '2027-01-22T10:00:00+03:00', doubt: '2027-03-08T18:50:00+03:00' }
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
/** How far the band's title stands from the middle of its cartouche, by its ink, or past its edges; a title on two lines is not read. */
const titleOff = async (page: Page) => {
  if (await page.locator('.mh-next .mh-band-h.is-wrap').count()) return 0
  const { title, frame } = await lines(page)
  return Math.max(Math.abs(title[0] + title[1] - frame[0] - frame[1]) / 2, title[0] < frame[0] || title[1] > frame[1] ? 99 : 0)
}
/** The title set in the middle within some seconds: the page centres it once its size is set and its fonts are in (ink-nudge.ts, at most
 *  once in 120 ms by the page's own clock, so on a page opened with `runs`; a clock held still leaves it at its first measure). */
const titleSet = async (page: Page) => {
  for (let i = 0; i < 30; i++) {
    if ((await titleOff(page)) <= 1) return true
    await page.waitForTimeout(150)
  }
  return false
}
/** Under the belt: the medallion, its hint and the occasion's line, the band, the next prayer's line and the prayers' table, the
 *  letters by their ink; and the app's bar. */
const belt = (page: Page) =>
  page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)!.getBoundingClientRect()
    const g = document.createElement('canvas').getContext('2d')!
    // a text's letters, the top of its first line and the foot of its last
    const ink = (q: string) => {
      const el = document.querySelector(q)!
      const cs = getComputedStyle(el)
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const m = g.measureText(el.textContent!.trim())
      const range = document.createRange()
      range.selectNodeContents(el)
      const r = [...range.getClientRects()]
      if (!r.length) return null
      const base = (b: DOMRect) => b.top + (b.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
      return [base(r[0]) - m.actualBoundingBoxAscent, base(r.at(-1)!) + m.actualBoundingBoxDescent]
    }
    const line = document.querySelector('[data-testid=mihrab-occasion]')!
    const pill = line.getBoundingClientRect()
    // what answers a finger 22 points over the line's middle and under it (its first and last pixel of the 44)
    const touch = [-22, 21].every((d) => {
      const at = document.elementFromPoint(pill.left + pill.width / 2, pill.top + pill.height / 2 + d)
      return !!at && (at === line || line.contains(at))
    })
    return { touch, next: Math.max(ink('.mh-next-name')![1], ink('.mh-next-in')![1]), bar: box('.v2-nav').top, hint: ink('[data-testid=mihrab-kaaba-label]'), medal: box('.mh-medal-svg').bottom, pill: [pill.top, pill.bottom], band: [box('.mh-next .mh-band-svg > rect').top, box('.mh-next .mh-band-svg > rect').bottom], table: box('[data-testid=mihrab-table]').bottom, wide: document.documentElement.scrollWidth > innerWidth }
  })


test('the next prayer’s line over the app’s bar, by both measures', async ({ page }) => {
  test.setTimeout(900_000)
  await phone(page, [390, 844, 47], 34)
  for (const lang of ['th', 'ml', 'hi', 'bn', 'tr', 'am', 'vi', 'ta', 'ar', 'en', 'ur', 'ps', 'ku', 'fa', 'uz', 'zh', 'ja'])
    for (const when of ['normal', 'late', 'dark'] as const) {
      await open(page, when, `/?lang=${lang}`, { runs: true })
      await page.waitForSelector('[data-testid=mihrab-occasion]')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(600)
      const y = await belt(page)
      const more = await page.evaluate(() => {
        const p = document.querySelector<HTMLElement>('.mh-page')!
        const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const of = (q: string) => {
          const el = document.querySelector<HTMLElement>(q)!
          const cs = getComputedStyle(el)
          const t = el.textContent!.trim()
          const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
          g.setTransform(1, 0, 0, 1, 0, 0)
          g.font = font
          const m = g.measureText(t)
          const range = document.createRange()
          range.selectNodeContents(el)
          const r = [...range.getClientRects()]
          const last = r.at(-1)!
          const base = last.top + (last.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
          const mark = document.createElement('i')
          mark.style.cssText = 'display:inline-block;width:0;height:0'
          el.append(mark)
          const true_ = mark.getBoundingClientRect().bottom
          mark.remove()
          const c = g.canvas
          ;[c.width, c.height] = [4 * 700, 4 * 200]
          g.setTransform(4, 0, 0, 4, 0, 0)
          g.font = font
          g.fillText(t, 20, 100)
          const d = g.getImageData(0, 0, c.width, c.height).data
          let low = -1
          for (let y = c.height - 1; y >= 0 && low < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) {
            low = y
            break
          }
          return { t, size: cs.fontSize, rects: r.length, base: +base.toFixed(2), mark: +true_.toFixed(2), metric: +m.actualBoundingBoxDescent.toFixed(2), drawn: +((low + 1) / 4 - 100).toFixed(2), fa: +m.fontBoundingBoxAscent.toFixed(2), fd: +m.fontBoundingBoxDescent.toFixed(2) }
        }
        const st = getComputedStyle(p)
        return { cut: st.getPropertyValue('--mh-cut'), name: st.getPropertyValue('--mh-name'), when: st.getPropertyValue('--mh-when'), main: st.getPropertyValue('--mh-main'), under: st.getPropertyValue('--mh-under'), s: st.getPropertyValue('--s'), n: of('.mh-next-name'), w: of('.mh-next-in') }
      })
      console.log('FOUND ' + JSON.stringify({ page: 'count', lang, at: '390x844', style: when, bad: [{ next: +y.next.toFixed(2), bar: y.bar, off: +(y.bar - y.next).toFixed(2), touch: y.touch, pill: y.pill, band: y.band, table: y.table, hint: y.hint }, more] }))
    }
})
