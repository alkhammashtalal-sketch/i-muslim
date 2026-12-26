// The art kit on the pages (relay/w1/topics/all-pages-1224.md §1, §2), on a build with VITE_ART_KIT=on, at the largest
// iPhone's 440 × 956 with 3 pixels a point, the clock at noon in Riyadh:
//   1 clear: every raster the page draws (each <img>, each SVG <image>, each CSS background, ::before's and ::after's too),
//     its own pixels for each point it is really drawn at, measured in the browser with every size, fit and transform
//     counted: under 2 fails, under 2.5 is logged. What was under 2 before the kit is declared with its reason in
//     art-kit-1224-known.json («قديم معروف») and fails once it is worse than declared. Nine deformations laid on the live
//     page must each be caught, so the measure cannot pass whatever is drawn. (worker/test/art-kit-clear-1224.test.ts
//     holds the numbers written in the source, no more.)
//   2 the page stands alone: with the pieces' script cut, their style sheet cut, or the app's own page sent in their place
//     (as the server answers for a file gone with an old release), every page has all its words in the same places and no
//     error leaves it; with the pictures alone cut, no broken picture and no rule is drawn;
//   3 the room is kept: the pieces' file held back (3 seconds on «المواقيت» and «النوم»), then the pictures held 3 seconds: no
//     box of the page moves when they come, and the layout shift is 0.02 at most: since the first drawing where the page's
//     words are the app's own; since the pieces came where some come later and push the page as they always did (`comes`),
//     its whole logged there, beside what the same page moves with the switch off (OFF_URL, a build without it);
//   4 «المواقيت»: the page is read in the order it is seen; the first city set keeps its button and the focus;
//   5 with no connection, the service worker's own copy draws the four pictures.
// The home in part 1 is measured on any build; the rest needs the switch (ART_KIT=1). SHOTS=<dir> saves the scenes.
// In the gate's premium run most of these pages are drawn by their premium pages' own code, which has no piece: the whole of
// it runs there on a build of its own, the store's with the switch alone (OWN_URL; web/scripts/gate-specs.mjs OWN), and the
// pages that the premium build still draws by these parts are measured in that build too.
//   cd web && VITE_ART_KIT=on npx vite build --outDir <on> && npx vite preview --outDir <on> --port <p>
//   ART_KIT=1 BASE_URL=http://localhost:<p> [OFF_URL=http://localhost:<p2>] SHOTS=<dir> npx playwright test e2e/art-kit-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { fakeRecitation } from './helpers/fake-recitation'
import { openRow } from './helpers/reader-options'
import { workerRoutes } from './helpers/worker-data'
import { ORNATE } from '../playwright.config'
import KNOWN from './art-kit-1224-known.json' with { type: 'json' }
import tasbih from '../../data/tasbih-after-prayer.json' with { type: 'json' }

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

// the gate's premium run: a build with the switch alone, the store's, and the premium one (gate-web.yml, release-flags.json)
const OWN = process.env.OWN_URL ?? ''
if (OWN) test.use({ baseURL: OWN, storageState: { cookies: [], origins: [...ORNATE.origins, { ...ORNATE.origins[0], origin: OWN }] } })
const KIT = process.env.ART_KIT === '1' || !!OWN || process.env.RELEASE_FLAGS === 'premium'
const needsKit = () => test.skip(!KIT, 'a build with VITE_ART_KIT=on (ART_KIT=1)')
const OFF = process.env.OFF_URL ?? (process.env.RELEASE_FLAGS === 'premium' ? (process.env.OLD_URL ?? '') : '')
const SHOTS = process.env.SHOTS ?? ''
const NOON = '2026-12-24T12:00:00+03:00'
const NIGHT = '2026-12-24T21:30:00+03:00'
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }

/** Under this it fails; under the second it is logged. */
const LEAST = 2
const CLEAR = 2.5

type Piece = 'ilm-divider' | 'ilm-headpiece' | 'ilm-frame' | 'ilm-ring'
/** `comes`: what of the page's own is read after its first drawing, and moves it with the switch on or off. */
type Scene = { key: string; url: string; piece: Piece; words: string; comes?: string; open?: (page: Page) => Promise<void> }
const PAGES: Scene[] = [
  { key: 'times', url: '/today/times', piece: 'ilm-headpiece', words: '.dt-next-name' },
  { key: 'ward', url: '/quran/ward', piece: 'ilm-headpiece', words: '.rd-ward-big', comes: 'its first ayah' },
  { key: 'newmuslim', url: '/today/newmuslim', piece: 'ilm-headpiece', words: '.dt-intro' },
  { key: 'adhkar', url: '/today/adhkar', piece: 'ilm-divider', words: '.tool-chips' },
  { key: 'calendar', url: '/today/calendar', piece: 'ilm-divider', words: '.dt-cal-day', comes: 'the day’s hadiths' },
  { key: 'goals', url: '/today/goals', piece: 'ilm-divider', words: '.dt-main' },
  { key: 'mosques', url: '/today/mosques', piece: 'ilm-divider', words: '.dt-main' },
  { key: 'books', url: '/books', piece: 'ilm-divider', words: '.lib-h1' },
  { key: 'quran', url: '/quran', piece: 'ilm-divider', words: '.reader-index', comes: 'the suras' },
  { key: 'sleep', url: '/mawaqif/sleep', piece: 'ilm-frame', words: '.mq-words' },
  { key: 'istikhara', url: '/mawaqif/istikhara', piece: 'ilm-frame', words: '.mq-words', comes: 'its virtue' },
  { key: 'hadith', url: '/hadith/4560', piece: 'ilm-frame', words: '.hd-text', comes: 'the hadith' },
  { key: 'salaf', url: '/today/salaf/6', piece: 'ilm-frame', words: '.sl-text' },
  { key: 'tasbih', url: '/today/tasbih', piece: 'ilm-ring', words: '.tasbih-ring .n' },
  {
    key: 'player',
    url: '/quran/1',
    piece: 'ilm-ring',
    words: '.np-name',
    comes: 'the sura',
    // «…» at the page's head, then «التكرار والسرعة…»: the way to it since the reader of 24 December (reader-1224)
    open: (page) => openRow(page, 'repeat'),
  },
]
const only = (keys: string[]) => PAGES.filter((p) => keys.includes(p.key))

const PIECES = /\/assets\/ornament-[\w-]+\.(?:js|css)$/
const PICTURES = /\/assets\/(?:headpiece|divider|corner|ring)-[\w-]+\.webp$/
const ART = '.ilm-divider, .ilm-head-art, .ilm-frame-art, .ilm-ring-art'

/** Opens a page with every request but the preview's own stopped; `errors` gathers what leaves the page. */
async function open(page: Page, p: { url: string; words: string; open?: (page: Page) => Promise<void> }, o: { at?: string; look?: string; noPlace?: boolean } = {}) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.setFixedTime(new Date(o.at ?? NOON))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, json: {} }))
  await workerRoutes(page, undefined, { samples: true })
  // the tasbih's hadiths are not in the repository's samples: a stand-in row of the app's own data, the very phrases its
  // words are cut by (data/tasbih-after-prayer.json), with no other word
  for (const id of new Set([tasbih.id, ...tasbih.words.map((w) => w.id)]))
    await page.route(new RegExp(`/api/adhkar/hadith/${id}(\\?|$)`), (r) =>
      r.fulfill({ json: { id, text: [...(id === tasbih.id ? tasbih.steps.flatMap((x) => [x.phrase, x.label ?? '']) : []), ...tasbih.words.filter((w) => w.id === id).map((w) => w.phrase)].filter(Boolean).join(' '), attribution: '', grade: '', url: '' } }),
    )
  await fakeRecitation(page)
  await page.addInitScript(
    ([place, look]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, ...(look ? { look } : {}) }))
      const w = window as unknown as { __shift: number; __shifts: string[] }
      w.__shift = 0
      w.__shifts = []
      new PerformanceObserver((l) => {
        for (const e of l.getEntries() as unknown as { value: number; sources?: { node?: Element }[] }[]) {
          w.__shift += e.value
          w.__shifts.push(`${e.value.toFixed(4)} ${(e.sources ?? []).map((s) => (s.node as HTMLElement | undefined)?.className || s.node?.nodeName).join(' | ')}`)
        }
      }).observe({ type: 'layout-shift', buffered: true })
    },
    [o.noPlace ? null : RIYADH, o.look ?? ''] as const,
  )
  await page.goto(p.url)
  if (p.open) await p.open(page)
  await page.locator(p.words).first().waitFor()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  return errors
}

/** The piece whole on the page: its pictures come and seen. */
async function dressed(page: Page, piece: Piece) {
  const art = page.getByTestId(piece).first().locator(ART).first()
  await expect(art).toBeVisible()
  await expect
    .poll(() => page.getByTestId(piece).first().evaluate((e) => [...e.querySelectorAll('img')].every((i) => !i.className.includes('ilm') || (i.complete && i.naturalWidth > 0))))
    .toBe(true)
}
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled' })
}

// ── 1 clear ──
type Raster = { file: string; how: string; at: string; own: number; shown: number; ratio: number }

/** Runs in the page: every raster drawn now, with the fewest of its own pixels it has for a point, across or down. One it
 *  cannot read has the ratio NaN, which fails: nothing is passed over in silence. */
function rasters(): Promise<Raster[]> {
  const sizes = new Map<string, Promise<[number, number] | null>>()
  const own = (u: string) => {
    let p = sizes.get(u)
    if (!p) {
      p = new Promise((ok) => {
        const i = new Image()
        i.onload = () => ok([i.naturalWidth, i.naturalHeight])
        i.onerror = () => ok(null)
        i.src = u
      })
      sizes.set(u, p)
    }
    return p
  }
  const vector = (u: string) => /\.svg(?:[?#]|$)|^data:image\/svg/i.test(u)
  const file = (u: string) => (u.startsWith('data:') ? u.slice(0, 40) : new URL(u, location.href).pathname.replace(/-[\w-]{8}(\.\w+)$/, '$1'))
  const where = (e: Element) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className ? `.${e.className.trim().split(/\s+/).join('.')}` : ''}`
  /** How much an element's own points are enlarged on the screen: its transforms and its ancestors', and zoom. */
  const grown = (e: Element, pseudo?: string): [number, number] => {
    let x = 1
    let y = 1
    const add = (s: CSSStyleDeclaration) => {
      const m = new DOMMatrixReadOnly(s.transform === 'none' ? '' : s.transform)
      x *= Math.hypot(m.a, m.b)
      y *= Math.hypot(m.c, m.d)
      if (s.scale && s.scale !== 'none') {
        const [a, b = a] = s.scale.split(' ').map(Number)
        x *= a
        y *= b
      }
    }
    if (pseudo) add(getComputedStyle(e, pseudo))
    for (let n: Element | null = e; n; n = n.parentElement) add(getComputedStyle(n))
    const z = (e as Element & { currentCSSZoom?: number }).currentCSSZoom ?? 1
    return [x * z, y * z]
  }
  const layers = (v: string) => {
    const out: string[] = []
    let deep = 0
    let from = 0
    for (let i = 0; i < v.length; i++) {
      if (v[i] === '(') deep++
      else if (v[i] === ')') deep--
      else if (v[i] === ',' && !deep) {
        out.push(v.slice(from, i).trim())
        from = i + 1
      }
    }
    return [...out, v.slice(from).trim()]
  }
  const length = (v: string, whole: number) => (/^[\d.]+px$/.test(v) ? parseFloat(v) : /^[\d.]+%$/.test(v) ? (parseFloat(v) * whole) / 100 : NaN)
  /** A picture's size on a box, by background-size or object-fit. */
  const laid = (fit: string, [bw, bh]: [number, number], [nw, nh]: [number, number]): [number, number] => {
    if (fit === 'cover' || fit === 'contain' || fit === 'scale-down') {
      const k = Math[fit === 'cover' ? 'max' : 'min'](bw / nw, bh / nh)
      const s = fit === 'scale-down' ? Math.min(1, k) : k
      return [nw * s, nh * s]
    }
    if (fit === 'fill') return [bw, bh]
    if (fit === 'none') return [nw, nh]
    const [a, b = 'auto'] = fit.split(' ')
    if (a === 'auto' && b === 'auto') return [nw, nh]
    const w = a === 'auto' ? NaN : length(a, bw)
    const h = b === 'auto' ? NaN : length(b, bh)
    if (a === 'auto') return [(h * nw) / nh, h]
    if (b === 'auto') return [w, (w * nh) / nw]
    return [w, h]
  }
  const found: Promise<Raster>[] = []
  const put = (u: string, how: string, at: string, box: [number, number], fit: string, [kx, ky]: [number, number]) => {
    if (vector(u)) return
    found.push(
      own(u).then((n) => {
        if (!n) return { file: file(u), how, at, own: 0, shown: 0, ratio: NaN }
        const [w, h] = laid(fit, box, n)
        const across = n[0] / (w * kx)
        const down = n[1] / (h * ky)
        return { file: file(u), how, at, own: n[0], shown: Math.round(w * kx), ratio: Number.isNaN(across) || Number.isNaN(down) ? NaN : Math.min(across, down) }
      }),
    )
  }
  const px = (v: string) => parseFloat(v) || 0
  for (const e of document.querySelectorAll('*')) {
    const s = getComputedStyle(e)
    if (!e.getClientRects().length || s.visibility === 'hidden') continue
    if (e instanceof HTMLImageElement) {
      const u = e.currentSrc || e.src
      const box: [number, number] = [e.offsetWidth - px(s.borderLeftWidth) - px(s.borderRightWidth) - px(s.paddingLeft) - px(s.paddingRight), e.offsetHeight - px(s.borderTopWidth) - px(s.borderBottomWidth) - px(s.paddingTop) - px(s.paddingBottom)]
      if (u && box[0] > 0 && box[1] > 0) put(u, 'img', where(e), box, s.objectFit, grown(e))
    } else if (e instanceof SVGImageElement) {
      // its box on the screen, transforms in it
      const r = e.getBoundingClientRect()
      const a = e.preserveAspectRatio.baseVal
      const fit = a.align === SVGPreserveAspectRatio.SVG_PRESERVEASPECTRATIO_NONE ? 'fill' : a.meetOrSlice === SVGPreserveAspectRatio.SVG_MEETORSLICE_SLICE ? 'cover' : 'contain'
      if (r.width > 0 && r.height > 0) put(e.href.baseVal, 'svg image', where(e.ownerSVGElement ?? e), [r.width, r.height], fit, [1, 1])
    }
    for (const pseudo of [undefined, '::before', '::after']) {
      const b = pseudo ? getComputedStyle(e, pseudo) : s
      if (!b.backgroundImage.includes('url(') || (pseudo && (b.content === 'none' || b.display === 'none'))) continue
      let box: [number, number]
      if (pseudo) {
        const sides = b.boxSizing === 'border-box' ? [-px(b.borderLeftWidth) - px(b.borderRightWidth), -px(b.borderTopWidth) - px(b.borderBottomWidth)] : [px(b.paddingLeft) + px(b.paddingRight), px(b.paddingTop) + px(b.paddingBottom)]
        box = [parseFloat(b.width) + sides[0], parseFloat(b.height) + sides[1]]
      } else {
        const h = e as HTMLElement
        const r = e.getBoundingClientRect()
        box = [(h.offsetWidth ?? r.width) - px(b.borderLeftWidth) - px(b.borderRightWidth), (h.offsetHeight ?? r.height) - px(b.borderTopWidth) - px(b.borderBottomWidth)]
      }
      if (!(box[0] > 0 && box[1] > 0) && !Number.isNaN(box[0])) continue
      if (b.backgroundAttachment.includes('fixed')) box = [innerWidth, innerHeight]
      const fits = layers(b.backgroundSize)
      layers(b.backgroundImage).forEach((l, i) => {
        const u = l.match(/^url\("(.*)"\)$/s)?.[1].replace(/\\(.)/g, '$1')
        if (u) put(u, 'background', where(e) + (pseudo ?? ''), box, fits[i % fits.length], grown(e, pseudo))
        else if (l.includes('url(')) found.push(Promise.resolve({ file: l.slice(0, 60), how: 'background', at: where(e), own: 0, shown: 0, ratio: NaN }))
      })
    }
  }
  return Promise.all(found)
}

/** The worst of each file on the page, the least clear first; the whole page is passed over, so what is drawn only once it
 *  is reached is drawn. */
async function measure(page: Page): Promise<Raster[]> {
  const all: Raster[] = []
  const high = await page.evaluate(() => (document.querySelector('.scroll, .dt-screen') ?? document.scrollingElement)!.scrollHeight)
  for (let y = 0; y < Math.min(high, 6000); y += 800) {
    await page.evaluate((y) => (document.querySelector('.scroll, .dt-screen') ?? document.scrollingElement)!.scrollTo(0, y), y)
    await page.waitForTimeout(120)
    all.push(...(await page.evaluate(rasters)))
  }
  const worst = new Map<string, Raster>()
  for (const r of all) {
    const w = worst.get(r.file)
    if (!w || Number.isNaN(r.ratio) || r.ratio < w.ratio) worst.set(r.file, r)
  }
  return [...worst.values()].sort((a, b) => (Number.isNaN(a.ratio) ? -1 : a.ratio) - (Number.isNaN(b.ratio) ? -1 : b.ratio))
}
const line = (r: Raster) => `${r.file} ${r.ratio.toFixed(2)} px a point (${r.own} px at ${r.shown} points, ${r.how}, ${r.at})`

/** Fails under LEAST but for what is declared, logs under CLEAR. */
function judge(key: string, list: Raster[]) {
  const bad: string[] = []
  for (const r of list) {
    if (r.ratio >= CLEAR) continue
    const known = KNOWN.find((k) => k.page === key && k.file === r.file)
    const failed = !(r.ratio >= LEAST) && !(known && r.ratio >= known.least)
    if (failed) bad.push(line(r))
    const say = `${key}: ${line(r)}${failed ? '' : known ? ` — ${known.list}` : ' — logged, under 2.5'}`
    test.info().annotations.push({ type: failed ? 'unclear' : 'logged', description: say })
    console.log(say)
  }
  expect(bad, `${key}: drawn with fewer than ${LEAST} of its own pixels a point`).toEqual([])
}

const LOOKS = ['mihrab', 'codex1', 'sky1', 'sky2', 'sky3', 'sky'] as const
for (const look of LOOKS)
  for (const [time, at] of look === 'mihrab' ? [['day', NOON], ['night', NIGHT]] : [['day', NOON]])
    test(`1 clear: the home, ${look}, ${time}`, async ({ page }) => {
      await open(page, { url: '/?lang=ar', words: 'main, [data-testid=mihrab-home]' }, { at, look })
      await page.waitForTimeout(1500)
      const list = await measure(page)
      expect(list.length, 'the home draws its pictures').toBeGreaterThan(1)
      judge('home', list)
    })

for (const p of PAGES)
  test(`1 clear: ${p.key}`, async ({ page }) => {
    needsKit()
    await open(page, p)
    await dressed(page, p.piece)
    await shot(page, `on-${p.key}`)
    const list = await measure(page)
    const art = { 'ilm-headpiece': 'headpiece', 'ilm-divider': 'divider', 'ilm-frame': 'corner', 'ilm-ring': 'ring' }[p.piece]
    expect(list.map((r) => r.file), 'the piece’s own picture is measured').toContain(`/assets/${art}.webp`)
    judge(p.key, list)
  })

// the pages with no premium page of their own: the same parts, in the build that has every premium screen on
for (const p of only(['ward', 'sleep', 'istikhara', 'hadith']))
  test(`1 clear, with every premium screen on: ${p.key}`, async ({ page }) => {
    test.skip(!OWN, 'the gate’s premium run, where this spec has a build of its own beside it')
    await open(page, { ...p, url: `${process.env.BASE_URL}${p.url}` })
    await dressed(page, p.piece)
    judge(p.key, await measure(page))
  })

test('1 clear: nine deformations of the live page are each caught', async ({ page }) => {
  needsKit()
  // [what, the page, the style laid on it, the file it blurs]
  const DEFORMED: [string, string, string, string][] = [
    ['a wider corner', 'sleep', '.ilm-corner { width: 180px !important; height: 199px !important }', '/assets/corner.webp'],
    ['a corner stretched one way', 'sleep', '.ilm-corner { height: 190px !important }', '/assets/corner.webp'],
    ['the frame enlarged by a transform', 'sleep', '.ilm-frame-art { transform: scale(1.7) }', '/assets/corner.webp'],
    ['the page zoomed', 'sleep', '.mq-card { zoom: 1.7 }', '/assets/corner.webp'],
    ['a ground laid as cover', 'sleep', ".mq-card { background: url('/art/paper3x.webp') center / cover }", '/art/paper3x.webp'],
    ['a ground with no size', 'sleep', ".mq-card { background: url('/art/lapis3x.webp') }", '/art/lapis3x.webp'],
    ['a ground in per cent, on ::before', 'sleep', ".mq-card::before { content: ''; display: block; height: 40px; background: url('/art/lapis3x.webp') 0 0 / 160% auto }", '/art/lapis3x.webp'],
    ['a wider ring', 'tasbih', '[data-testid=ilm-ring] { width: 440px !important; max-width: none !important }', '/assets/ring.webp'],
  ]
  for (const key of ['sleep', 'tasbih']) {
    const p = PAGES.find((x) => x.key === key)!
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await open(page, p)
    await dressed(page, p.piece)
    const before = await page.evaluate(rasters)
    expect(before.filter((r) => !(r.ratio >= LEAST)).map(line), `${key} as it is`).toEqual([])
    for (const [what, at, css, file] of DEFORMED.filter((d) => d[1] === key)) {
      const style = await page.addStyleTag({ content: css })
      const caught = (await page.evaluate(rasters)).filter((r) => !(r.ratio >= LEAST)).map((r) => r.file)
      expect(caught, `${at}: ${what}`).toContain(file)
      await style.evaluate((s) => (s as Element).remove())
    }
  }
  // the ninth: a smaller file in the ring's place, every number written in the source as it was
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.route(/\/assets\/ring-[\w-]+\.webp$/, (r) => r.fulfill({ contentType: 'image/webp', path: path.resolve(import.meta.dirname, '../public/looks/mihrab-rtl-day.webp') }))
  const tasbih = PAGES.find((x) => x.key === 'tasbih')!
  await open(page, tasbih)
  await dressed(page, tasbih.piece)
  expect((await page.evaluate(rasters)).filter((r) => !(r.ratio >= LEAST)).map((r) => r.file), 'tasbih: a smaller file in the ring’s place').toContain('/assets/ring.webp')
})

// ── 2 and 3: the page stands alone, in its own room ──
/** Every box of the page but the pieces' own, by its place in the page, with its words. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const walk = (e: Element, at: string) => {
      if (e.matches('.ilm, script, style')) return
      const r = e.getBoundingClientRect()
      const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')
      out.push(`${at}${e.tagName.toLowerCase()} ${[r.left, r.top, r.width, r.height].map((v) => v.toFixed(1)).join(' ')} ${own}`)
      let i = 0
      for (const c of e.children) if (!c.matches('.ilm')) walk(c, `${at}${i++}/`)
    }
    walk(document.getElementById('root')!, '')
    for (const d of document.querySelectorAll('body > dialog, body > [data-sheet]')) walk(d, 'body:')
    return out
  })
/** The boxes once the page is still: its words in, its fonts drawn (two readings alike, 400 ms apart). */
async function still(page: Page) {
  let last = await boxes(page)
  for (let i = 0; i < 25; i++) {
    await page.waitForTimeout(400)
    const now = await boxes(page)
    if (now.length === last.length && now.every((v, k) => v === last[k])) return now
    last = now
  }
  return last
}
const shift = (page: Page) => page.evaluate(() => [(window as unknown as { __shift: number }).__shift, (window as unknown as { __shifts: string[] }).__shifts] as const)

/** Holds the requests that match until let go. */
async function hold(page: Page, what: RegExp) {
  let go = () => {}
  const gate = new Promise<void>((r) => (go = r))
  let asked = 0
  await page.route(what, async (r) => {
    asked++
    await gate
    await r.continue().catch(() => undefined)
  })
  return { go, asked: () => asked }
}

for (const p of PAGES)
  test(`2–3 ${p.key}: the same boxes and words before the pieces, with them and without them; shift ≤ 0.02`, async ({ page, context }) => {
    needsKit()
    // the pieces' file held 3 seconds
    const held = await hold(page, PIECES)
    const errors = await open(page, p)
    await page.waitForTimeout(p.key === 'times' || p.key === 'sleep' ? 3000 : 900)
    expect(held.asked(), 'the pieces were asked for').toBeGreaterThan(0)
    await expect(page.locator(ART)).toHaveCount(0)
    const before = await still(page)
    const [first] = await shift(page)
    await shot(page, `late-${p.key}-1-before`)
    held.go()
    await dressed(page, p.piece)
    const after = await still(page)
    await shot(page, `late-${p.key}-2-after`)
    expect(after, 'no box moved when the pieces came').toEqual(before)
    const [moved, what] = await shift(page)
    let off = ''
    if (OFF && p.comes) {
      const without = await context.newPage()
      await open(without, { ...p, url: `${OFF}${p.url}` })
      await still(without)
      off = `; ${(await shift(without))[0].toFixed(4)} with the switch off, as ${p.comes} came`
      await without.close()
    }
    const say = `${p.key}: shift ${moved.toFixed(4)} since the first drawing, ${(moved - first).toFixed(4)} since the pieces came${off}`
    test.info().annotations.push({ type: 'shift', description: say })
    console.log(say)
    expect(moved - first, `since the pieces came: ${what.join('\n')}`).toBeLessThanOrEqual(0.02)
    if (!p.comes) expect(moved, what.join('\n')).toBeLessThanOrEqual(0.02)
    expect(errors).toEqual([])
    // the pieces' script cut: the page as it was before they came
    const cut = await context.newPage()
    await cut.route(PIECES, (r) => r.abort())
    const cutErrors = await open(cut, p)
    const alone = await still(cut)
    await shot(cut, `cut-${p.key}`)
    await expect(cut.locator('.ilm')).toHaveCount(0)
    expect(alone, 'the same page with the pieces’ file cut').toEqual(before)
    expect(cutErrors, 'no error leaves the page').toEqual([])
  })

for (const [how, act] of [
  ['the style sheet alone cut', async (page: Page) => page.route(/\/assets\/ornament-[\w-]+\.css$/, (r) => r.abort())],
  ['the app’s page sent in the script’s place (a new release)', async (page: Page) => page.route(/\/assets\/ornament-[\w-]+\.js$/, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>مسلم</title>' }))],
] as const)
  test(`2 ${how}: the words stand, nothing half drawn`, async ({ context }) => {
    needsKit()
    // «المكتبة» asks for the pieces six times on one page (the divider and its sections' stars)
    for (const p of only(['times', 'adhkar', 'sleep', 'tasbih', 'books'])) {
      const page = await context.newPage()
      await act(page)
      const errors = await open(page, p)
      await page.waitForTimeout(1200)
      await expect(page.locator(p.words).first()).toBeVisible()
      await expect(page.locator('.ilm'), p.key).toHaveCount(0)
      expect(errors, p.key).toEqual([])
      // and on the next page of the same visit
      await page.evaluate(() => (history.pushState(null, '', '/mawaqif/sleep'), dispatchEvent(new PopStateEvent('popstate'))))
      await page.locator('.mq-words').first().waitFor()
      await page.waitForTimeout(500)
      await expect(page.locator('.ilm'), `${p.key}, then النوم`).toHaveCount(0)
      expect(errors, p.key).toEqual([])
      await page.close()
    }
  })

test('3 the style sheet alone held: no piece is laid without it, however many ask', async ({ page }) => {
  needsKit()
  const held = await hold(page, /\/assets\/ornament-[\w-]+\.css$/)
  const books = PAGES.find((x) => x.key === 'books')!
  await open(page, books)
  await page.waitForTimeout(1500)
  expect(held.asked()).toBe(1)
  await expect(page.locator('.ilm')).toHaveCount(0)
  const before = await still(page)
  held.go()
  await dressed(page, books.piece)
  expect(await page.locator('.ilm-star-mini').count()).toBeGreaterThan(2)
  expect(await still(page)).toEqual(before)
})

test('2 the pictures cut: no broken picture and no rule; 3 held 3 seconds: nothing seen, nothing moved, then whole', async ({ context }) => {
  needsKit()
  for (const p of only(['times', 'adhkar', 'sleep', 'tasbih'])) {
    const cut = await context.newPage()
    await cut.route(PICTURES, (r) => r.abort())
    const errors = await open(cut, p)
    await cut.waitForTimeout(1500)
    await shot(cut, `nopictures-${p.key}`)
    await expect(cut.locator(`${ART}, .ilm-rules, .ilm-corner`), `${p.key}: the piece is gone whole`).toHaveCount(0)
    expect(await cut.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth && i.getClientRects().length).map((i) => i.src)), `${p.key}: no broken picture`).toEqual([])
    const alone = await still(cut)
    expect(errors).toEqual([])
    await cut.close()

    const late = await context.newPage()
    const held = await hold(late, PICTURES)
    await open(late, p)
    await late.waitForTimeout(3000)
    expect(held.asked(), `${p.key}: the picture was asked for`).toBeGreaterThan(0)
    for (const a of await late.locator(`${ART}, .ilm-rules, .ilm-corner`).all()) await expect(a, `${p.key}: not seen until it is whole`).toBeHidden()
    expect(await still(late), `${p.key}: waiting for its picture`).toEqual(alone)
    await shot(late, `latepictures-${p.key}-1-before`)
    const [first] = await shift(late)
    held.go()
    await dressed(late, p.piece)
    await shot(late, `latepictures-${p.key}-2-after`)
    expect(await still(late), `${p.key}: with its picture`).toEqual(alone)
    const [moved, what] = await shift(late)
    console.log(`${p.key}, pictures late: shift ${(moved - first).toFixed(4)} since they came, ${moved.toFixed(4)} in all`)
    expect(moved - first, what.join('\n')).toBeLessThanOrEqual(0.02)
    await late.close()
  }
})

// ── 4 the order ──
for (const [time, at] of [['noon', NOON], ['after midnight', '2026-12-24T01:00:00+03:00'], ['after sunrise', '2026-12-24T06:40:00+03:00'], ['after Isha', NIGHT]])
  test(`4 «المواقيت», ${time}: read in the order it is seen, the next prayer before the time now`, async ({ page }) => {
    needsKit()
    await open(page, PAGES[0], { at })
    await dressed(page, 'ilm-headpiece')
    const seen = await page.getByTestId('ilm-headpiece').evaluate((e) => {
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
      const out: { text: string; top: number }[] = []
      while (w.nextNode()) {
        const n = w.currentNode
        if (!n.textContent?.trim() || n.parentElement!.closest('details:not([open]) > :not(summary)')) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        out.push({ text: n.textContent.trim(), top: Math.round(r.getBoundingClientRect().bottom) })
      }
      return out
    })
    for (let i = 1; i < seen.length; i++) expect(seen[i].top, `«${seen[i].text}» after «${seen[i - 1].text}»`).toBeGreaterThanOrEqual(seen[i - 1].top - 12)
    const parts = await page.locator('.dt-next > *').evaluateAll((l) => l.map((e) => e.className))
    expect(parts.slice(0, 4)).toEqual(['dt-muted', 'dt-next-row', 'dt-next-in', 'dt-next-sep'])
    expect(parts[4]).toMatch(/^dt-now-line/)
    await shot(page, `order-${time.replace(/ /g, '-')}`)
  })

test('4 «المواقيت»: the first city keeps the place’s button, and the focus on it', async ({ page }) => {
  needsKit()
  await open(page, { url: '/today/times', words: '.dt-place-btn' }, { noPlace: true })
  await expect(page.getByTestId('ilm-headpiece'), 'no place: no headpiece').toHaveCount(0)
  const button = page.locator('.dt-place-btn')
  await button.evaluate((e) => ((e as HTMLElement & { mark?: boolean }).mark = true))
  await button.focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').locator('input[type=search]').fill('الرياض')
  await page.getByRole('dialog').locator('.dt-city-list button').first().click()
  await dressed(page, 'ilm-headpiece')
  expect(await button.evaluate((e) => [(e as HTMLElement & { mark?: boolean }).mark === true, document.activeElement === e]), 'the same button, still focused').toEqual([true, true])
})

// ── 5 offline ──
test.describe('5 with no connection', () => {
  test.use({ serviceWorkers: 'allow' })
  test('the service worker’s own copy draws the pieces', async ({ page, context }) => {
    needsKit()
    await open(page, { url: '/?lang=ar', words: 'main, [data-testid=mihrab-home]' })
    const kept = await page.evaluate(async () => {
      await navigator.serviceWorker.ready
      const names = async () => {
        const c = (await caches.keys()).find((k) => k.includes('precache'))
        return c ? (await (await caches.open(c)).keys()).map((r) => new URL(r.url).pathname) : []
      }
      return names()
    })
    // («حبر»'s own cuts of two of them, headpiece-five and divider-five, are in the copy too in a build that has that style)
    const pictures = kept.filter((u) => PICTURES.test(u) && !u.includes('-five-'))
    expect(pictures, 'the four pictures in the first visit’s copy').toHaveLength(4)
    await page.close()
    await context.setOffline(true)
    // the ring's two pages read their words from the server: its picture is asked for by itself, below
    for (const p of only(['times', 'adhkar', 'sleep'])) {
      const q = await context.newPage()
      const errors: string[] = []
      q.on('pageerror', (e) => errors.push(e.message))
      await q.addInitScript((place) => {
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      }, RIYADH)
      await q.goto(p.url)
      await q.locator(p.words).first().waitFor()
      await dressed(q, p.piece)
      await shot(q, `offline-${p.key}`)
      expect(errors, p.key).toEqual([])
      if (p.key === 'sleep')
        expect(
          await q.evaluate((l) => Promise.all(l.map((u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = u }))), pictures.sort()),
          'the four, read with no connection: corner, divider, headpiece, ring',
        ).toEqual([300, 690, 1290, 857])
      await q.close()
    }
  })
})
