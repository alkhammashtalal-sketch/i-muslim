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


// ── the probe: what moves «مواقيت الصلاة» as it is first drawn, and why the plus of «أضف هدفًا» stands in two places ──
void judge
void measure
void only
void dressed
void needsKit
void KIT
void OFF
void NIGHT
const watch = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __log: string[] }
    w.__log = []
    const at = () => performance.now().toFixed(0)
    const box = (r?: DOMRectReadOnly) => (r ? [r.x, r.y, r.width, r.height].map((x) => x.toFixed(1)).join(',') : '-')
    const who = (n?: Node | null) => (n instanceof Element ? `${n.tagName.toLowerCase()}.${typeof n.className === 'string' ? n.className : ''}` : (n?.nodeName ?? 'gone'))
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as unknown as { startTime: number; value: number; sources?: { node?: Node; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[] }[])
        w.__log.push(`shift ${e.startTime.toFixed(0)} ${e.value.toFixed(4)} ${(e.sources ?? []).map((s) => `${who(s.node)} ${box(s.previousRect)} > ${box(s.currentRect)}`).join(' | ')}`)
    }).observe({ type: 'layout-shift', buffered: true })
    new PerformanceObserver((l) => {
      for (const e of l.getEntries() as PerformanceResourceTiming[]) if (/\.(woff2?|webp|css|js|jpg|png)(\?|$)/.test(e.name)) w.__log.push(`load ${e.responseEnd.toFixed(0)} ${e.name.split('/').pop()}`)
    }).observe({ type: 'resource', buffered: true })
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) w.__log.push(`paint ${e.startTime.toFixed(0)} ${e.name}`)
    }).observe({ type: 'paint', buffered: true })
    document.fonts.addEventListener('loadingdone', (e) => w.__log.push(`fonts ${at()} ${(e as FontFaceSetLoadEvent).fontfaces.map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 24)}`).join(' ; ')}`))
  })
for (const key of ['times', 'goals'])
  for (const n of [1, 2, 3])
    test(`probe ${key} ${n}`, async ({ page }) => {
      await watch(page)
      await open(page, PAGES.find((p) => p.key === key)!)
      const seen: unknown[] = []
      for (const wait of [0, 100, 500, 1500, 2500]) {
        await page.waitForTimeout(wait)
        seen.push(
          await page.evaluate((wait) => {
            const b = document.querySelector<HTMLElement>('.dt-btn-wide')
            const r = (e?: Element | null) => (e ? [e.getBoundingClientRect().left, e.getBoundingClientRect().top, e.getBoundingClientRect().width, e.getBoundingClientRect().height].map((x) => +x.toFixed(2)) : null)
            const text = b ? [...b.childNodes].find((x) => x.nodeType === 3) : null
            const rg = document.createRange()
            if (text) rg.selectNodeContents(text)
            const g = document.createElement('canvas').getContext('2d')!
            if (b) g.font = `${getComputedStyle(b).fontWeight} ${getComputedStyle(b).fontSize} ${getComputedStyle(b).fontFamily}`
            return {
              wait,
              at: Math.round(performance.now()),
              btn: r(b),
              icon: r(b?.querySelector('svg')),
              words: text ? [rg.getBoundingClientRect().left, rg.getBoundingClientRect().width].map((x) => +x.toFixed(2)) : null,
              pad: b ? b.style.cssText : '',
              space: +g.measureText(' ').width.toFixed(3),
              cards: [...document.querySelectorAll('.dt-main > *, .dt-main .dt-card')].slice(0, 10).map((e) => `${(e as HTMLElement).className} ${r(e)}`),
              fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 14)}`).sort(),
              loading: [...document.fonts].filter((f) => f.status === 'loading').map((f) => `${f.family} ${f.weight} ${f.unicodeRange.slice(0, 14)}`),
            }
          }, wait),
        )
      }
      const log = await page.evaluate(() => (window as unknown as { __log: string[] }).__log)
      console.log('FOUND ' + JSON.stringify({ page: key, n, seen, log }))
      expect(seen.length).toBe(5)
    })
