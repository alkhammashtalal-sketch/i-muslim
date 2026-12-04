import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { pinLook } from './helpers/look'
import { LIGHTS, skyLightLayers, type Light } from '../src/v2/daily/names/time-light'
import { paperLightLayers } from '../src/v2/daily/names/paper-light'
import { dayObject } from '../src/daily/prayer'

// «ضوء الوقت» on «هو الله» (add-on 0072-add283, Talal 4 Dec 11:06; CLAUDE.md §8): the name's page (/today/name/43,
// «الشهيد», the board's own name) and the open card's pages in «يومك», at the six times of Riyadh on 22 October 2026 (the
// sky shots' times: Fajr 05:05, morning 08:00, Dhuhr 12:15, Asr 15:45, Maghrib 17:40, night 21:30), in ar and en, and a
// third right-to-left (ur) and left-to-right (fr) language (§8):
//   the state is the widget's (day-clock.ts, the prayer engine), the layers are SkyLight's and the board's;
//   every text keeps AA on its ground, read pixel by pixel (the text made transparent, the worst tenth of the ground
//   under its line: 4.5, or 3 for large text; the measure of e2e/home-wcard-0072-add220.spec.ts);
//   the framed texts (the buttons, the pills, the name in its disc) are centred by their ink (§8: the gap above and under
//   the ink within 1.5 px or 4 % of the frame's height);
//   no horizontal scroll; the text the same in every light; a bound crossed while the page is open changes the light;
//   nothing moves longer than 200 ms, and nothing with reduced motion.
// The names' routes from data/names-daily.json (names-stub.ts), the ayat from data/processed/quran.jsonl (outside git).
//   npx vite --port 5283 & BASE_URL=http://localhost:5283 [SHOTS=dir] npx playwright test e2e/names283-time-light.spec.ts --project=mobile
const ROOT = path.resolve(import.meta.dirname, '../..')
const QURAN = path.join(process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed'), 'quran.jsonl')
test.skip(!fs.existsSync(QURAN), 'needs data/processed/quran.jsonl (outside git)')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })

const SHOTS = process.env.SHOTS ?? ''
/** NAMES283_LIGHTS=asr,night: only these lights (a quicker run while looking at one). */
const ONLY = process.env.NAMES283_LIGHTS ? (process.env.NAMES283_LIGHTS.split(',') as Light[]) : null
const N = 43
const TIMES: Record<Light, string> = { fajr: '05:05', morning: '08:00', dhuhr: '12:15', asr: '15:45', maghrib: '17:40', night: '21:30' }
const at = (hhmm: string) => new Date(`2026-10-22T${hhmm}:00+03:00`)
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const RTL = new Set(['ar', 'ur'])

type Row = { id: string; sura: number; aya: number; page: number; sura_name: string; ref: string; url: string; url_en?: string; text: string; text_en?: string; muyassar?: string }
let ayat: Map<string, Row> | null = null
function ayah(id: string): Row | undefined {
  if (!ayat) {
    ayat = new Map()
    for (const line of fs.readFileSync(QURAN, 'utf8').split('\n')) if (line.trim()) {
      const r = JSON.parse(line) as Row
      ayat.set(r.id, r)
    }
  }
  return ayat.get(id)
}

async function setup(page: Page, lang: string, time: string, o: { run?: boolean; home?: boolean } = {}) {
  // the clock installed (timers run with it) so a bound crossed while open can be shown; the date fixed otherwise
  if (o.run) await page.clock.install({ time: at(time) })
  else await page.clock.setFixedTime(at(time))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/passage/'), (r) => {
    const id = decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop() ?? '')
    const q = ayah(id)
    if (!q) return r.fulfill({ status: 404, json: { ok: false } })
    return r.fulfill({
      json: {
        id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true,
        ayah: { sura: q.sura, aya: q.aya, page: q.page, suraName: q.sura_name, suraAyat: 22 },
        tafsir: q.muyassar ? [{ key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, ref: '', url: q.url }] : [],
      },
    })
  })
  await namesRoute(page, { enriched: true, quoted: false })
  await page.route((u) => u.pathname.startsWith('/api/'), (r, req) => (/^\/api\/(passage|names)\//.test(new URL(req.url()).pathname) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
  await page.addInitScript(
    ([place, lang, home]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      if (home) {
        const key = 'muslim.home.cards.v1'
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ cards: [{ id: 'name', on: true, size: 'compact' }], tilesOff: [], v: 3 }))
      }
    },
    [RIYADH, lang, !!o.home] as const,
  )
}

async function namePage(page: Page, lang: string, light: Light, o: { run?: boolean } = {}) {
  await setup(page, lang, TIMES[light], o)
  await page.goto(`/today/name/${N}?lang=${lang}&theme=light`)
  const card = page.getByTestId('name-page').getByTestId('name-day')
  await expect(card).toHaveAttribute('data-n', String(N))
  await expect(card.locator('.nc-sec').first()).toBeVisible()
  await settled(page, card)
  return card
}

/** The box settled: its texts loaded and its fonts drawn, the same size three times in a row. */
async function stable(box: Locator) {
  for (let i = 0, last = '', same = 0; i < 40 && same < 2; i++) {
    await box.page().waitForTimeout(250)
    const b = JSON.stringify(await box.evaluate((x) => [x.scrollHeight, x.getBoundingClientRect().width]))
    same = b === last ? same + 1 : 0
    last = b
  }
}

/** The fonts and the shamsa's picture loaded, the name fitted, the card at its full size. */
async function settled(page: Page, card: Locator) {
  await page.evaluate(() => document.fonts.ready)
  await card.locator('.nc-shamsa-art').evaluate((img: HTMLImageElement) => (img.complete ? null : new Promise((r) => (img.onload = r))))
  await stable(card)
}

/** The page's scroller (the screen's own, .dt-screen; the home's .scroll), moved by `dy`. */
async function scrollBy(card: Locator, dy: number) {
  await card.evaluate((x, dy) => ((x.closest('.dt-screen') ?? x.closest('.scroll') ?? document.scrollingElement) as HTMLElement).scrollBy(0, dy), dy)
  await card.page().waitForTimeout(150)
}

const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled' })
}

/** Each layer as the page holds it equals the one expected (both read back through the browser's own serializer). */
async function sameLayers(box: Locator, sel: string, want: { background: string; blend: string }[]) {
  const got = await box.evaluate(
    (root, [sel, want]) => {
      const els = [...root.querySelectorAll<HTMLElement>(sel)]
      const norm = (bg: string) => {
        const d = document.createElement('span')
        d.style.background = bg
        return d.style.background
      }
      return { n: els.length, bad: els.flatMap((e, i) => (!want[i] || e.style.background !== norm(want[i].background) || getComputedStyle(e).mixBlendMode !== want[i].blend ? [`${i}: ${e.style.background} ${getComputedStyle(e).mixBlendMode} ≠ ${want[i]?.background} ${want[i]?.blend}`] : [])) }
    },
    [sel, want] as const,
  )
  expect(got.n).toBe(want.length)
  expect(got.bad).toEqual([])
}

/** No page wider than the screen, and nothing in the card wider than the card. */
async function noSideways(page: Page, card: Locator) {
  const r = await card.evaluate((x) => {
    const sc = (x.closest('.dt-screen') ?? x.closest('.scroll') ?? document.scrollingElement) as HTMLElement
    const doc = document.scrollingElement as HTMLElement
    return { doc: doc.scrollWidth - doc.clientWidth, sc: sc.scrollWidth - sc.clientWidth, card: x.scrollWidth - x.clientWidth }
  })
  expect(r.doc, 'the page scrolls sideways').toBeLessThanOrEqual(1)
  expect(r.sc, 'the screen scrolls sideways').toBeLessThanOrEqual(1)
  expect(r.card, 'the card is wider than itself').toBeLessThanOrEqual(1)
}

type TextBox = { t: string; x: number; y: number; w: number; h: number; fs: number; fw: number; color: string }
/** Every text of the box on its own ground (the measure of e2e/home-wcard-0072-add220.spec.ts): the texts made
 *  transparent, the ground under each line read pixel by pixel in slices of the screen as the reader scrolls (so the
 *  paper's light is where it is on the phone), the worst tenth against the text's colour; 4.5, or 3 for large text. */
async function contrast(page: Page, box: Locator) {
  const VH = page.viewportSize()!.height
  await stable(box)
  const found = await box.evaluate((root) => {
    root.setAttribute('data-measure', '')
    const r0 = root.getBoundingClientRect()
    const texts: TextBox[] = []
    for (const e of root.querySelectorAll<HTMLElement>('*')) {
      const cs = getComputedStyle(e)
      if (cs.visibility === 'hidden' || cs.display === 'none' || e.closest('.sr-only, details:not([open]) > :not(summary)')) continue
      const r = e.getBoundingClientRect()
      if (r.width <= 1 || r.height <= 1) continue
      // an ayah marker's number on its own ground, the white heart inside the azure ring (radius 5.3 of 26 at its
      // centre, Ornaments.tsx #mkp): the square inside that ring, not the line box, which reaches past the medallion's
      // lobes to the ground round it
      const mk = e.matches('.mkp-n') ? e.closest('.mkp') : null
      if (e.closest('.mkp') && !mk) continue
      if (mk) {
        const m = mk.getBoundingClientRect()
        const side = (m.width * (2 * 5.3)) / 26 / Math.SQRT2
        texts.push({ t: e.textContent!.trim(), x: m.left + (m.width - side) / 2 - r0.left, y: m.top + (m.height - side) / 2 - r0.top, w: side, h: side, fs: parseFloat(cs.fontSize), fw: parseInt(cs.fontWeight), color: cs.color })
        continue
      }
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !n.textContent!.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        for (const q of range.getClientRects()) {
          if (q.width < 1) continue
          texts.push({ t: n.textContent!.trim().slice(0, 28), x: q.left - r0.left, y: q.top - r0.top, w: q.width, h: q.height, fs: parseFloat(cs.fontSize), fw: parseInt(cs.fontWeight), color: cs.color })
        }
      }
    }
    return { texts, height: r0.height }
  })
  await page.addStyleTag({ content: '[data-measure], [data-measure] * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important } [data-measure] *::selection { background: none }' })
  const slices: { top: number; src: string }[] = []
  for (let y0 = 0; ; y0 += VH - 320) {
    const top = await box.evaluate((root, y) => {
      const sc = (root.closest('.dt-screen') ?? root.closest('.scroll') ?? document.scrollingElement) as HTMLElement
      sc.scrollTop += root.getBoundingClientRect().top + y - 160
      return root.getBoundingClientRect().top
    }, y0)
    await page.waitForTimeout(120)
    const bb = (await box.boundingBox())!
    const pic = await page.screenshot({ clip: { x: bb.x, y: 0, width: bb.width, height: VH }, animations: 'disabled', scale: 'css' })
    slices.push({ top, src: `data:image/png;base64,${pic.toString('base64')}` })
    if (process.env.DEBUG_CONTRAST) fs.writeFileSync(`/private/tmp/claude-501/-Users-talal-i-muslim/6fc53cb9-13ae-4010-8e9a-c4adc20e8235/scratchpad/slice-${y0}.png`, pic)
    if (y0 + VH - 320 >= found.height || top + found.height <= VH - 80) break
  }
  const res = await page.evaluate(
    async ([slices, texts, VH, DEBUG]) => {
      const pics = await Promise.all(
        slices.map(async (sl) => {
          const im = await new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src: sl.src }))
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return { top: sl.top, c, g }
        }),
      )
      const lum = (r: number, gg: number, b: number) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b)
      }
      const bad: string[] = []
      let n = 0
      let worst = 99
      for (const o of texts) {
        const [r, gg, b] = o.color.match(/[\d.]+/g)!.map(Number)
        const lt = lum(r, gg, b)
        // a slice that holds the whole line clear of the screen's header and bottom bar
        const p = pics.find((q) => q.top + o.y >= 130 && q.top + o.y + o.h <= VH - 90)
        if (!p) continue
        const x0 = Math.max(0, Math.floor(o.x))
        const y0 = Math.max(0, Math.floor(p.top + o.y))
        const w = Math.max(1, Math.min(p.c.width - x0, Math.ceil(o.w)))
        const h = Math.max(1, Math.min(p.c.height - y0, Math.ceil(o.h)))
        const d = p.g.getImageData(x0, y0, w, h).data
        const ls: number[] = []
        for (let i = 0; i < d.length; i += 4) ls.push(lum(d[i], d[i + 1], d[i + 2]))
        ls.sort((a, z) => a - z)
        const bg = lt > 0.4 ? ls[Math.floor(ls.length * 0.9)] : ls[Math.floor(ls.length * 0.1)]
        const cr = (Math.max(lt, bg) + 0.05) / (Math.min(lt, bg) + 0.05)
        const large = o.fs >= 24 || (o.fs >= 18.66 && o.fw >= 700)
        n++
        worst = Math.min(worst, cr)
        if (cr < (large ? 3 : 4.5)) bad.push(`«${o.t}» ${cr.toFixed(2)} < ${large ? 3 : 4.5}${DEBUG ? ` slice ${pics.indexOf(p)} top ${p.top} oy ${o.y.toFixed(1)} box ${x0},${y0} ${w}×${h} lums ${ls[0].toFixed(3)} ${ls[Math.floor(ls.length * 0.1)].toFixed(3)} ${ls[Math.floor(ls.length / 2)].toFixed(3)} ${lt.toFixed(3)}` : ''}`)
      }
      return { n, bad, worst }
    },
    [slices, found.texts, VH, !!process.env.DEBUG_CONTRAST] as const,
  )
  await page.evaluate(() => {
    document.querySelectorAll('style').forEach((x) => x.textContent?.startsWith('[data-measure]') && x.remove())
    document.querySelectorAll('[data-measure]').forEach((x) => x.removeAttribute('data-measure'))
  })
  return res
}

/** The framed texts centred by their ink (CLAUDE.md §8, 3 Dec): each frame shot as it is and with its text and icons
 *  made transparent; the pixels that differ are the ink; the gap above it and the gap under it within 1.5 px, or 4 % of
 *  the frame's height, and (axes 'both') the gap at its start and at its end the same. The shot is on whole CSS pixels
 *  round the frame at the screen's own scale (a fractional clip is rounded by the browser, which moved the measure by up
 *  to half a pixel on one side), and the frame's edges are placed in it from its box. */
type Ink = { label: string; above: number; under: number; start: number; end: number; h: number; off: boolean }
async function inkCentred(page: Page, frames: Locator, axes: 'y' | 'both' = 'y') {
  const bad: string[] = []
  const all: Ink[] = []
  let n = 0
  for (const f of await frames.all()) {
    if (!(await f.isVisible())) continue
    await f.evaluate((x) => x.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(80)
    const bb = await f.boundingBox()
    if (!bb || bb.height < 8) continue
    const clip = { x: Math.floor(bb.x) - 2, y: Math.floor(bb.y) - 2, width: Math.ceil(bb.x + bb.width) - Math.floor(bb.x) + 4, height: Math.ceil(bb.y + bb.height) - Math.floor(bb.y) + 4 }
    const a = await page.screenshot({ clip, animations: 'disabled' })
    await f.evaluate((x) => x.setAttribute('data-ink-off', ''))
    const tag = await page.addStyleTag({ content: '[data-ink-off], [data-ink-off] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
    const b = await page.screenshot({ clip, animations: 'disabled' })
    await tag.evaluate((x) => x.remove())
    await f.evaluate((x) => x.removeAttribute('data-ink-off'))
    const r = await page.evaluate(
      async ([a, b]) => {
        const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
        const [ia, ib] = await Promise.all([load(a), load(b)])
        const px = (im: HTMLImageElement) => {
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, c.width, c.height)
        }
        const da = px(ia)
        const db = px(ib)
        // the ink: a pixel that changes by more than a third of the frame's strongest ink (the glyphs' own body, not the
        // faint edge of their smoothing, which is wider for a light ink on a dark ground than for a dark one on paper)
        const diff = new Float32Array(da.width * da.height)
        let max = 0
        for (let k = 0; k < diff.length; k++) {
          const i = k * 4
          diff[k] = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2])
          max = Math.max(max, diff[k])
        }
        const th = Math.max(60, max / 3)
        let first = -1
        let last = -1
        let left = da.width
        let right = -1
        for (let y = 0; y < da.height; y++)
          for (let x = 0; x < da.width; x++)
            if (diff[y * da.width + x] > th) {
              if (first < 0) first = y
              last = y
              left = Math.min(left, x)
              right = Math.max(right, x)
            }
        return { w: da.width, first, last, left, right }
      },
      [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
    )
    if (r.first < 0) continue
    n++
    const s = r.w / clip.width
    // the ink's edges from the frame's edges, in CSS px (a pixel's ink reaches its far side)
    const above = r.first / s - (bb.y - clip.y)
    const under = bb.y + bb.height - (clip.y + (r.last + 1) / s)
    const start = r.left / s - (bb.x - clip.x)
    const end = bb.x + bb.width - (clip.x + (r.right + 1) / s)
    const tol = Math.max(1.5, 0.04 * bb.height)
    const label = (await f.innerText()).trim().replace(/\s+/g, ' ').slice(0, 24) || ((await f.getAttribute('class')) ?? '')
    if (process.env.DEBUG_INK) console.log(`INK ${label} ${above.toFixed(2)}/${under.toFixed(2)} ${start.toFixed(2)}/${end.toFixed(2)} in ${Math.round(bb.width)}×${Math.round(bb.height)}`)
    const offY = Math.abs(above - under) > tol + 1e-6
    const offX = axes === 'both' && Math.abs(start - end) > tol + 1e-6
    all.push({ label, above, under, start, end, h: Math.round(bb.height), off: offY || offX })
    if (offY) bad.push(`${label}: above/under ${above.toFixed(1)}/${under.toFixed(1)} px in ${Math.round(bb.height)}`)
    if (offX) bad.push(`${label}: start/end ${start.toFixed(1)}/${end.toFixed(1)} px in ${Math.round(bb.width)}`)
  }
  return { n, bad, all }
}

/** The name's page's framed texts besides the name in its disc (CLAUDE.md §8; Talal 4 Dec 13:20): «استمع» (its pill and
 *  its tap area), «شارك», «اصنع كروتًا», the name in «القواعد المثلى», «اقرأ المزيد», centred both ways; the previous and
 *  next names and «كل الأسماء» up and down (across they keep their start and end, as designed). */
const CENTRED = '.nc-head .nc-listen button, .nc-head .nc-listen .hear-in, .nc-btn, .nc-more'
const EDGED = '.nd-nav a, a.nd-all'

/** Every framed text of the card centred by its ink, hard (CLAUDE.md §8): the centred ones both ways, the edged ones up
 *  and down. */
async function framesCentred(page: Page, card: Locator, what: string) {
  const c = await inkCentred(page, card.locator(CENTRED), 'both')
  const e = await inkCentred(page, card.locator(EDGED), 'y')
  expect(c.n, `${what}: the centred frames`).toBeGreaterThanOrEqual(5)
  expect(e.n, `${what}: the nav's frames`).toBeGreaterThanOrEqual(1)
  expect([...c.bad, ...e.bad], `${what}: off the middle by their ink`).toEqual([])
  return [...c.all, ...e.all]
}

for (const lang of ['ar', 'en', 'ur', 'fr'])
  test(`the name's page in the six lights: ${lang}`, async ({ page }) => {
    test.setTimeout(360_000)
    const rtl = RTL.has(lang)
    const texts: string[] = []
    const report: string[] = []
    // Dhuhr first: its paper has no light (the board's), so its frames are the page as it was, the reference below
    const order: Light[] = ONLY ?? ['dhuhr', ...LIGHTS.filter((x) => x !== 'dhuhr')]
    let noon: Ink[] | null = null
    for (const light of order) {
      const card = await namePage(page, lang, light)
      // the widget's state, from the prayer engine (day-clock.ts)
      await expect(card).toHaveAttribute('data-light', light)
      if (light === 'night') await expect(card).toHaveAttribute('data-night', 'true')
      else await expect(card).not.toHaveAttribute('data-night', 'true')
      await shot(page, `page-${light}-${lang}`)
      // SkyLight's layers on the sky, at the header's own scale and size
      const head = (await card.locator('.nc-head').boundingBox())!
      await sameLayers(card.locator('.nc-head'), '.nc-hl', skyLightLayers(light, head.width / 380, rtl, { w: head.width, h: head.height }))
      // the paper's: the board's by day (none at Dhuhr: one empty layer), the sky's night by night
      const w = (await card.boundingBox())!.width
      const paper = light === 'night' ? skyLightLayers('night', 1, rtl) : paperLightLayers(light, w / 328, rtl)
      await sameLayers(card, ':scope > .tl-pl', paper.length ? paper : [{ background: 'none', blend: 'normal' }])
      if (light === 'night') {
        await expect(card.locator(':scope > .tl-stars')).toBeAttached()
        expect(Number(await card.locator(':scope > .tl-stars').getAttribute('data-count'))).toBeGreaterThan(0)
      } else await expect(card.locator(':scope > .tl-stars')).toHaveCount(0)
      await noSideways(page, card)
      // the paper's light stays with the screen (sticky) as the reader goes down the page
      await scrollBy(card, 900)
      const held = await card.evaluate((x) => {
        const l = x.querySelector<HTMLElement>(':scope > .tl-pl')!.getBoundingClientRect()
        const sc = (x.closest('.dt-screen') as HTMLElement).getBoundingClientRect()
        return Math.abs(l.top - sc.top)
      })
      expect(held, 'the paper’s light held to the screen').toBeLessThanOrEqual(1)
      await shot(page, `page-${light}-${lang}-paper`)
      // every text on its ground; the framed texts centred by their ink
      const c = await contrast(page, card)
      expect(c.n).toBeGreaterThan(15)
      expect(c.bad, `${lang} ${light}`).toEqual([])
      // the name in its disc centred by its ink in every light
      const disc = await inkCentred(page, card.locator('.nc-disc'))
      expect(disc.n).toBe(1)
      expect(disc.bad, `${lang} ${light}: the name in its disc`).toEqual([])
      // every framed text centred by its ink, hard (Talal 4 Dec 13:20: they were 1 to 6 px off before), and the light
      // moving none of them
      const ink = { all: await framesCentred(page, card, `${lang} ${light}`) }
      if (!noon) noon = ink.all
      else
        for (const x of ink.all) {
          const ref = noon.find((y) => y.label === x.label)
          if (ref) expect(Math.abs(x.above - x.under - (ref.above - ref.under)), `${lang} ${light}: «${x.label}» moved off where it stands at Dhuhr`).toBeLessThanOrEqual(1.5)
        }
      report.push(`${light}: ${c.n} texts, worst ${c.worst.toFixed(2)}:1; ${ink.all.length + 1} frames`)
      texts.push(await card.innerText())
    }
    // the light never changes a letter: the same text in the six lights
    for (const t of texts) expect(t).toBe(texts[0])
    test.info().annotations.push({ type: 'gates', description: `${lang}: ${report.join(' | ')}` })
  })

// The same frames at the four widths of §8 (320, 390, 768, 1440), by day and by night (Talal 4 Dec 13:20).
for (const lang of ['ar', 'en', 'ur', 'fr'])
  test(`the name's page's framed texts by their ink at 320, 390, 768 and 1440: ${lang}`, async ({ browser }) => {
    test.setTimeout(240_000)
    for (const width of [320, 390, 768, 1440])
      for (const light of ['dhuhr', 'night'] as const) {
        const desk = width >= 1024
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 2, isMobile: !desk, hasTouch: !desk, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block', locale: 'ar' })
        const page = await ctx.newPage()
        const card = await namePage(page, lang, light)
        await expect(card).toHaveAttribute('data-light', light)
        await framesCentred(page, card, `${lang} ${width} ${light}`)
        await ctx.close()
      }
  })

test('a bound crossed while the page is open: Asr turns to Maghrib with no reload', async ({ page }) => {
  // Riyadh's Maghrib that day from the prayer engine itself (Umm al-Qura, as the app resolves «تلقائي» for Riyadh)
  const maghrib = dayObject(RIYADH, { y: 2026, m: 10, d: 22 }, { method: 'UmmAlQura' }).pt.maghrib
  const start = new Date(maghrib.getTime() - 2 * 60_000).toLocaleTimeString('en-GB', { timeZone: 'Asia/Riyadh', hour: '2-digit', minute: '2-digit' })
  await setup(page, 'ar', start, { run: true })
  await page.goto(`/today/name/${N}?lang=ar&theme=light`)
  const card = page.getByTestId('name-page').getByTestId('name-day')
  await expect(card).toHaveAttribute('data-light', 'asr')
  const before = await card.innerText()
  // three minutes on, past Maghrib: the one timer of day-clock.ts fires at the bound
  await page.clock.runFor(3 * 60_000)
  await expect(card).toHaveAttribute('data-light', 'maghrib')
  await expect(card.locator('.nc-head .nc-hl')).toHaveCount(2)
  expect(await card.innerText()).toBe(before)
})

test('motion: nothing longer than 200 ms, nothing with reduced motion', async ({ page, browser }) => {
  const durations = (card: Locator) =>
    card.evaluate((el) =>
      [el, ...el.querySelectorAll('*')].flatMap((x) => {
        const cs = getComputedStyle(x)
        return [...cs.transitionDuration.split(','), ...cs.animationDuration.split(',')].map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000))
      }),
    )
  for (const light of ['night', 'asr'] as const) {
    const card = await namePage(page, 'ar', light)
    expect(Math.max(...(await durations(card)))).toBeLessThanOrEqual(200)
    // the light's own layers never move
    for (const d of await card.locator('.nc-hl, .tl-pl, .tl-stars').evaluateAll((xs) => xs.map((x) => [getComputedStyle(x).transitionDuration, getComputedStyle(x).animationName])))
      expect(d).toEqual(['0s', 'none'])
  }
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' })
  const p2 = await ctx.newPage()
  const card = await namePage(p2, 'ar', 'maghrib')
  expect(Math.max(...(await durations(card)))).toBe(0)
  await ctx.close()
})

test('«يومك»: the open card’s pages warm by day and are sky by night (ar)', async ({ page }) => {
  test.setTimeout(240_000)
  await pinLook(page, 'sky')
  let pills: Ink[] | null = null
  for (const light of ['dhuhr', ...LIGHTS.filter((x) => x !== 'dhuhr')] as Light[]) {
    await setup(page, 'ar', TIMES[light], { home: true })
    await page.goto('/?lang=ar&theme=light')
    const head = page.locator('.yd-frame[data-card="name"] > .yd-kc[aria-expanded]')
    await expect(head).toBeVisible({ timeout: 20_000 })
    if ((await head.getAttribute('aria-expanded')) === 'false') await head.click()
    const body = page.getByTestId('wc-name-body')
    const pg = body.locator('.wc-page')
    await expect(pg).toHaveAttribute('data-light', light)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    const w = (await pg.boundingBox())!.width
    const want = light === 'night' ? [{ background: "#0f1f45 url('/art/sky-lapis.png') center / cover no-repeat", blend: 'normal' }, ...skyLightLayers('night', 1, true)] : paperLightLayers(light, w / 328, true)
    await sameLayers(pg, ':scope > .tl-pl', want.length ? want : [{ background: 'none', blend: 'normal' }])
    if (light === 'night') expect(Number(await pg.locator(':scope > .tl-stars').getAttribute('data-count'))).toBeGreaterThan(0)
    await noSideways(page, body)
    await body.evaluate((x) => x.scrollIntoView({ block: 'start' }))
    await page.waitForTimeout(150)
    if (SHOTS) await body.screenshot({ path: path.join(SHOTS, `yourday-${light}-ar.png`), animations: 'disabled' })
    const c = await contrast(page, body)
    expect(c.n).toBeGreaterThan(3)
    expect(c.bad, light).toEqual([])
    const ink = await inkCentred(page, body.locator('.wc-pill'))
    if (!pills) pills = ink.all
    else
      for (const x of ink.all) {
        const ref = pills.find((y) => y.label === x.label)
        if (ref) expect(Math.abs(x.above - x.under - (ref.above - ref.under)), `${light}: «${x.label}»`).toBeLessThanOrEqual(1.5)
      }
  }
})
