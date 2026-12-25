// The pictures of «التصاميم الجاهزة» (Talal 16 Dec, relay/w1/topics/talal-1216-review.md §1; the coordinator's decision
// of 16 Dec 18:07: one shared picture per look, no word in it, nothing fetched): each ready look's page from its top,
// drawn once per reading direction (and per light of the day when asked, CLAUDE.md §8 «ضوء الوقت»: by day at 09:10, by
// night at 22:00; below) when the app is built, with every word the page writes hidden (its ground, frames and ornaments only), kept
// small in web/public/looks/<look>-<dir>-day.webp (-night.webp) and shipped in the app. The words are set over
// it live in the reader's language (builder/thumb-text.tsx), where the page sets them and as it sets them: this script
// measures each word's frame on the page itself (its box, how it grows with a longer text, and its type) and keeps
// them in web/src/v2/home/builder/pictures.json.
// A look not in the list, or drawn with other parts (the default's arch or crest, «تصميمي», the builder's options), is
// drawn live as before (Thumbs.tsx LiveThumb).
//   (in web/) npx vite build && npx vite preview --port <p> &   then   BASE_URL=http://localhost:<p> npx tsx scripts/looks-pictures.ts
// Under the web lock (the skill heavy-locks). Draw them again whenever a look's ground changes: the unit suite
// (worker/test/crash-talal1216.test.ts) and the memory gate check the fingerprint (looks-pictures-hash.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from 'playwright'
import { HOME_LOOKS, NEW_LOOKS } from '../src/v2/home/sky/look'
import { lookOf } from '../src/v2/home/sections/registry'
import { MANIFEST, sourcesHash } from './looks-pictures-hash.mjs'

const BASE = process.env.BASE_URL ?? ''
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+/.test(BASE)) throw new Error('BASE_URL: a local preview of this build (vite preview)')
const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(WEB, 'public/looks')
// the board's 430 wide, 1.5 times as tall (the tallest preview that takes a picture, «مظهر يومك»'s 58×86, shows 1.48);
// kept at twice the grid's 144 (three to a row on a phone draw it at 120–130)
const W = 430
const H = 645
const PIC_W = Number(process.env.PIC_W ?? 288)
const PIC_Q = Number(process.env.PIC_Q ?? 0.62)
export const DAY = '2026-12-16T09:10:00+03:00'
/** The night's ground: after Isha in Makkah (the home's sky is «night», its phase night: sunpath.ts skyOf, phaseOf). */
export const NIGHT = '2026-12-16T22:00:00+03:00'
// The night's grounds are drawn only when asked (LOOK_PHASES=day,night): with them the Android app's folder is over its
// limit (worker/test/budget-0072-add160.test.ts FOLDER_LIMIT; 20 Dec: 54,914 bytes more against 35,678 free), so the
// app ships the day's, and a preview takes the night's ground wherever pictures.json has one (Thumbs.tsx)
const PHASES = Object.fromEntries(
  (process.env.LOOK_PHASES ?? 'day').split(',').map((p) => [p, ({ day: DAY, night: NIGHT } as Record<string, string>)[p]]),
)
const PLACE = { lat: 21.427, lng: 39.826, timeZone: 'Asia/Riyadh', source: 'city', name: 'مكة المكرمة', nameLang: 'ar' }
const looks = HOME_LOOKS.filter((l) => (NEW_LOOKS as readonly string[]).includes(l))
/** Each direction drawn in its reference language. */
export const DIRS = { rtl: 'ar', ltr: 'en' } as const

/** Opens a look's page at the fixed day, in `lang`, ready and still. */
export async function openLook(page: Page, base: string, look: string, lang: string, place: object | null = PLACE, at: string = DAY) {
  await page.clock.install({ time: new Date(at) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => r.abort())
  await page.addInitScript(
    ([lang, look, place]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, look }))
    },
    [lang, look, place] as const,
  )
  await page.goto(`${base}/?lang=${lang}`)
  await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 30_000 })
  await page.clock.runFor(4500)
  await page.locator('[data-testid=mihrab-home]:not(.is-loading)').waitFor({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  // the page alone, as a preview draws it: not the app's tab bar over it
  await page.addStyleTag({ content: '.v2-nav { display: none !important; }' })
  await page.clock.runFor(1500)
}

// In the page: every word in the picture's height, its slot, its frame and the frame's type; then every frame hidden.
const RECORD = `(() => {
  const H = ${H}
  const PROPS = ['display','flex-direction','flex-wrap','justify-content','align-items','align-self','align-content','row-gap','column-gap','flex-grow','flex-shrink','flex-basis','order','text-align','direction','unicode-bidi','white-space','overflow-wrap','word-break','font-family','font-size','font-weight','font-style','line-height','font-feature-settings','font-variant-numeric','letter-spacing','word-spacing','text-transform','color','-webkit-text-fill-color','-webkit-text-stroke-width','-webkit-text-stroke-color','text-shadow','opacity','background-color','background-image','-webkit-background-clip','background-clip','background-size','background-position','background-repeat','border-top-width','border-top-style','border-top-color','border-right-width','border-right-style','border-right-color','border-bottom-width','border-bottom-style','border-bottom-color','border-left-width','border-left-style','border-left-color','border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius','box-shadow','padding-top','padding-right','padding-bottom','padding-left','margin-top','margin-right','margin-bottom','margin-left','min-width','max-width','min-height','box-sizing','vertical-align','text-decoration-line']
  const DEF = { 'flex-grow':'0','flex-shrink':'1','flex-basis':'auto','order':'0','row-gap':'normal','column-gap':'normal','opacity':'1','background-color':'rgba(0, 0, 0, 0)','background-image':'none','box-shadow':'none','text-shadow':'none','-webkit-text-stroke-width':'0px','min-width':'auto','max-width':'none','min-height':'auto','unicode-bidi':'normal','letter-spacing':'normal','word-spacing':'0px','text-transform':'none','font-style':'normal','font-feature-settings':'normal','font-variant-numeric':'normal','vertical-align':'baseline','text-decoration-line':'none','overflow-wrap':'normal','word-break':'normal','align-self':'auto','align-content':'normal','background-size':'auto','background-position':'0% 0%','background-repeat':'repeat','background-clip':'border-box','-webkit-background-clip':'border-box' }
  const camel = (p) => (p.startsWith('-webkit-') ? 'Webkit-' + p.slice(8) : p).replace(/-(.)/g, (_, c) => c.toUpperCase())
  const INHERITED = /^(text-align|direction|white-space|overflow-wrap|word-break|font-.*|line-height|letter-spacing|word-spacing|text-transform|color|-webkit-text-.*|text-shadow)$/
  const FLEX = /^(flex-direction|flex-wrap|justify-content|align-items|align-content|row-gap|column-gap)$/
  const MORE_DEF = { 'flex-direction':'row','flex-wrap':'nowrap','justify-content':'normal','align-items':'normal','box-sizing':'border-box','white-space':'normal','line-height':'normal','text-align':'start','font-weight':'400' }
  const full = (el) => { const cs = getComputedStyle(el); const m = {}; for (const p of PROPS) m[p] = cs.getPropertyValue(p); return m }
  const styleOf = (el, parent) => {
    const m = full(el)
    const st = {}
    const flex = /flex|grid/.test(m.display)
    for (const p of PROPS) {
      const v = m[p]
      if (v === '' || p === 'direction') continue
      if (INHERITED.test(p)) {
        if (parent ? parent[p] === v : MORE_DEF[p] === v || DEF[p] === v) continue
        if ((p === '-webkit-text-fill-color' || p === '-webkit-text-stroke-color') && v === m.color) continue
      } else {
        if (DEF[p] === v || MORE_DEF[p] === v) continue
        if (FLEX.test(p) && !flex) continue
        if (p === 'display' && v === 'block') continue
      }
      if (/^(margin|padding|border-.*-width)/.test(p) && v === '0px') continue
      if (/^border-.*-(style|color)$/.test(p) && m[p.replace(/(style|color)$/, 'width')] === '0px') continue
      if (/radius$/.test(p) && v === '0px') continue
      if (!parent && /^margin/.test(p)) continue
      st[camel(p)] = v
    }
    // one border and one radius when the four sides agree
    const sides = ['Top', 'Right', 'Bottom', 'Left']
    for (const k of ['Width', 'Style', 'Color']) {
      const vs = sides.map((sd) => st['border' + sd + k])
      if (vs[0] !== undefined && vs.every((v) => v === vs[0])) { sides.forEach((sd) => delete st['border' + sd + k]); st['border' + k] = vs[0] }
    }
    const rs = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((c) => 'border' + c + 'Radius')
    if (st[rs[0]] !== undefined && rs.every((r) => st[r] === st[rs[0]])) { const v = st[rs[0]]; rs.forEach((r) => delete st[r]); st.borderRadius = v }
    return { st, m }
  }
  const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim())
  const els = []
  const walk = (el) => {
    const r = el.getBoundingClientRect()
    if (own(el).length && r.top < H && r.bottom > 0 && r.width > 1 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.v2-nav, .sr-only')) els.push(el)
    for (const c of el.children) walk(c)
  }
  walk(document.body)
  const slotOf = (el) => {
    const cls = el.getAttribute('class') || ''
    const t = el.textContent.trim()
    if (el.closest('.wordmark')) return null
    if (el.tagName.toLowerCase() === 'text') return 'arc:' + el.getAttribute('data-label')
    if (el.closest('[data-testid=mihrab-lang]')) return 'lang'
    if (el.closest('[data-testid=mihrab-occasion]')) return 'occ'
    if (el.closest('[data-testid=home-prayer-now]')) return 'now'
    if (/-city\\b/.test(cls)) return 'city'
    if (/-hday\\b/.test(cls)) return 'hday'
    if (/-hmonth\\b/.test(cls)) return 'hmonth'
    if (/-gdate\\b/.test(cls)) return 'gdate'
    if (/\\bmh-qlabel\\b/.test(cls)) return 'qlabel'
    if (/-sunan\\b/.test(cls)) return 'sunan'
    if (/-next-in\\b/.test(cls)) return 'nextIn'
    if (el.closest('[class*=-next-name]')) return /[0-9\\u0660-\\u0669\\u06f0-\\u06f9:]/.test(t) ? 'nextNameAt' : 'nextName'
    if (el.closest('h2') && el.closest('[data-testid=mihrab-next]')) return 'nextTitle'
    throw new Error('a word with no slot: ' + cls + ' «' + t + '»')
  }
  const inline = (e) => /^inline($| )/.test(getComputedStyle(e).display) && getComputedStyle(e).display !== 'inline-block' && getComputedStyle(e).display !== 'inline-flex'
  const decorated = (e) => { const cs = getComputedStyle(e); return cs.backgroundImage !== 'none' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.borderTopWidth !== '0px' }
  const rect = (e) => e.getBoundingClientRect()
  const doubled = (el, f) => {
    const nodes = own(el)
    const old = nodes.map((n) => n.textContent)
    nodes.forEach((n) => (n.textContent = n.textContent + ' ' + n.textContent.trim()))
    const out = f()
    nodes.forEach((n, i) => (n.textContent = old[i]))
    return out
  }
  const arc = []
  const words = []
  for (const el of els) {
    const slot = slotOf(el)
    if (!slot) continue
    if (slot.startsWith('arc:')) {
      const cs = getComputedStyle(el)
      arc.push({ s: slot, x: +el.getAttribute('x'), y: +el.getAttribute('y'), a: el.getAttribute('text-anchor') || 'start', fs: parseFloat(el.getAttribute('font-size')), fw: el.getAttribute('font-weight'), fill: el.getAttribute('fill'), stroke: el.getAttribute('stroke'), sw: +el.getAttribute('stroke-width') })
      el.style.visibility = 'hidden'
      continue
    }
    words.push({ el, slot })
  }
  // each word's frame: its first box that is not inline, then up through boxes that grow with it and are drawn (a pill)
  const frameOf = (el) => {
    let f = el
    while (f.parentElement && inline(f)) f = f.parentElement
    for (;;) {
      const p = f.parentElement
      if (!p || !decorated(p) && !/inline/.test(getComputedStyle(p).display)) break
      const b = rect(p).width
      const a = doubled(el, () => rect(p).width)
      if (Math.abs(a - b) < 0.5) break
      f = p
    }
    return f
  }
  const fr = words.map((w) => ({ ...w, f: frameOf(w.el) }))
  // words whose frames move each other (one line, or one row that wraps) share their nearest common box
  const group = fr.map((_, i) => i)
  const find = (i) => (group[i] === i ? i : (group[i] = find(group[i])))
  for (let i = 0; i < fr.length; i++) {
    const before = fr.map((w) => rect(w.f))
    const after = doubled(fr[i].el, () => fr.map((w) => rect(w.f)))
    // on one line: moved along it, not pushed down by a line above that wraps (that push is kept as measured)
    for (let j = 0; j < fr.length; j++) if (j !== i && Math.abs(after[j].left - before[j].left) > 0.5 && Math.abs(after[j].top - before[j].top) < 0.5) group[find(j)] = find(i)
  }
  const lca = (a, b) => { let x = a; while (x && !x.contains(b)) x = x.parentElement; return x }
  const roots = new Map()
  fr.forEach((w, i) => { const g = find(i); roots.set(g, roots.has(g) ? lca(roots.get(g), w.f) : w.f) })
  const frames = []
  // each box with its size at the page's own text size, to tell which grow with the reader's text size (rem)
  const sized = []
  for (const [g, root] of roots) {
    const mine = fr.filter((_, i) => find(i) === g)
    const r0 = rect(root)
    // how the frame takes a longer word: its width, its edges
    let wGrow = false, lMove = false, rMove = false, tMove = false, hGrow = false
    for (const w of mine) {
      const r1 = doubled(w.el, () => rect(root))
      if (Math.abs(r1.width - r0.width) > 0.5) wGrow = true
      if (Math.abs(r1.left - r0.left) > 0.5) lMove = true
      if (Math.abs(r1.right - r0.right) > 0.5) rMove = true
      if (Math.abs(r1.top - r0.top) > 0.5) tMove = true
      if (Math.abs(r1.height - r0.height) > 0.5) hGrow = true
    }
    const at = {}
    if (!wGrow) { at.l = r0.left; at.w = r0.width } else if (!lMove) at.l = r0.left; else if (!rMove) at.r = ${W} - r0.right; else at.cx = (r0.left + r0.right) / 2
    if (!tMove) at.t = r0.top; else at.cy = (r0.top + r0.bottom) / 2
    if (!hGrow) at.h = r0.height
    // a frame that grows: its room, up to the inner edge of the first box around it that does not grow with it
    if (wGrow) {
      let A = root.parentElement
      while (A && A.parentElement) {
        const b = rect(A).width
        if (mine.every((w) => Math.abs(doubled(w.el, () => rect(A).width) - b) < 0.5)) break
        A = A.parentElement
      }
      const ra = rect(A)
      const pc = getComputedStyle(A)
      const inL = ra.left + parseFloat(pc.paddingLeft)
      const inR = ra.right - parseFloat(pc.paddingRight)
      at.mw = at.l != null ? inR - r0.left : at.r != null ? r0.right - inL : 2 * Math.min(at.cx - inL, inR - at.cx)
    }
    const k = root.offsetWidth ? r0.width / root.offsetWidth : 1
    if (Math.abs(k - 1) > 0.01) at.k = k
    // the tree from the frame down to its words, each with its type
    const keep = new Set()
    for (const w of mine) { let x = w.el; while (x && x !== root) { keep.add(x); x = x.parentElement } }
    const node = (el, parent) => {
      const { st, m } = styleOf(el, parent)
      const n = { st }
      sized.push([el, n, parseFloat(m['font-size'])])
      const w = mine.find((m) => m.el === el)
      if (w) n.s = w.slot
      if (/(^|\\s)(mh-fit|[a-z0-9]+-t)(\\s|$)/.test(el.getAttribute('class') || '')) {
        n.fit = 1
        // its size before the page shrank it to fit (the overlay fits it again, in the reader's language)
        const k = parseFloat(getComputedStyle(el).getPropertyValue('--fit'))
        if (k > 0 && k < 1) n.st.fontSize = Math.round((parseFloat(m['font-size']) / k) * 100) / 100 + 'px'
      }
      if (el.tagName.toLowerCase() === 'bdi') n.bdi = 1
      const kids = [...el.children].filter((c) => keep.has(c)).map((c) => node(c, m))
      if (kids.length) n.k = kids
      return n
    }
    frames.push({ at: Object.fromEntries(Object.entries(at).map(([a, v]) => [a, Math.round(v * 10) / 10])), n: node(root, null) })
    root.style.visibility = 'hidden'
  }
  // the words that grow with the reader's text size on the page (its CSS in rem) grow so in the preview; the others
  // (the hero's numeral, its lines in px) keep their size there as on the page
  const rootFs = document.documentElement.style.fontSize
  document.documentElement.style.fontSize = '20px'
  for (const [el, n, fs] of sized) if (Math.abs(parseFloat(getComputedStyle(el).fontSize) - fs) > 0.5) n.tx = 1
  document.documentElement.style.fontSize = rootFs
  for (const w of fr) w.el.style.visibility = 'hidden'
  return { html: frames, arc }
})()`

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' })
  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT, { recursive: true })
  type N = { st: Record<string, string>; k?: N[]; tx?: 1 }
  type Rec = { html: { at: unknown; n: N }[]; arc: unknown[] }
  const words: Record<string, Record<string, Record<string, Rec>>> = {}
  let bytes = 0
  for (const [phase, at] of Object.entries(PHASES))
    for (const [dir, lang] of Object.entries(DIRS)) {
      const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: lang })
      for (const look of looks) {
        const page = await ctx.newPage()
        // the mihrab with its sky whole, cut at the picture's height: in a phone's window its foot gives points to the lines under
        // the belt (home/mihrab/foot.ts)
        if (look.startsWith('mihrab')) await page.setViewportSize({ width: W, height: 1400 })
        await openLook(page, BASE, look, lang, PLACE, at)
        const rec = (await page.evaluate(RECORD)) as Rec
        ;((words[look] ??= {})[dir] ??= {})[phase] = rec
        await page.clock.runFor(300)
        const png = await page.screenshot({ clip: { x: 0, y: 0, width: W, height: H }, animations: 'disabled', caret: 'hide' })
        const webp = await page.evaluate(
          async ([b64, w, q]) => {
            const img = new Image()
            img.src = `data:image/png;base64,${b64}`
            await img.decode()
            const c = document.createElement('canvas')
            c.width = w
            c.height = Math.round((img.naturalHeight * w) / img.naturalWidth)
            const x = c.getContext('2d')!
            x.imageSmoothingQuality = 'high'
            x.drawImage(img, 0, 0, c.width, c.height)
            return c.toDataURL('image/webp', q).split(',')[1]
          },
          [png.toString('base64'), PIC_W, PIC_Q] as const,
        )
        const buf = Buffer.from(webp, 'base64')
        fs.writeFileSync(path.join(OUT, `${look}-${dir}-${phase}.webp`), buf)
        bytes += buf.length
        console.log(`looks-pictures: ${look}-${dir}-${phase} ${buf.length} bytes, ${rec.html.length} frames, ${rec.arc.length} path words`)
        await page.close()
      }
      await ctx.close()
    }
  await browser.close()
  const recs = Object.values(words).flatMap((l) => Object.values(l).flatMap((d) => Object.values(d)))
  const each = (f: (n: N) => void) => {
    const walk = (n: N) => (f(n), n.k?.forEach(walk))
    for (const r of recs) for (const fr of r.html) walk(fr.n)
  }
  // the fonts: the page's own faces first, then the app's interface stack for the reader's language (tokens.css
  // --font-ui; fonts-bnhi.css), never the bare system fonts (the iOS 26.3 web view draws Bengali and Devanagari through
  // system-ui as empty boxes)
  const GENERIC = /^(system-ui|-apple-system|"?Segoe UI"?|sans-serif|serif)$/
  each((n) => {
    if (n.st.fontFamily) n.st.fontFamily = [...n.st.fontFamily.split(',').map((f) => f.trim()).filter((f) => !GENERIC.test(f)), 'var(--font-ui)'].join(', ')
  })
  // the long values met more than once (the fonts, the shadows) kept once, by their number
  const count = new Map<string, number>()
  each((n) => Object.values(n.st).forEach((v) => v.length > 20 && count.set(v, (count.get(v) ?? 0) + 1)))
  const dict = [...count].filter(([, c]) => c > 1).map(([v]) => v)
  each((n) => {
    for (const [k, v] of Object.entries(n.st)) if (dict.includes(v)) n.st[k] = `@${dict.indexOf(v)}`
  })
  // the frames kept once (most are the same by day and by night), each look's by their number
  const frames: string[] = []
  const idx = (f: unknown) => {
    const k = JSON.stringify(f)
    const i = frames.indexOf(k)
    return i >= 0 ? i : frames.push(k) - 1
  }
  const lookWords = (l: string) =>
    Object.fromEntries(Object.entries(words[l]).map(([dir, ph]) => [dir, Object.fromEntries(Object.entries(ph).map(([p, r]) => [p, { html: r.html.map(idx), arc: r.arc }]))]))
  const looksOut = Object.fromEntries(looks.map((l) => [l, { parts: Object.values(lookOf(l).skins).join(','), ...lookWords(l) }]))
  const manifest = {
    _about: 'The pictures of «التصاميم الجاهزة» (Talal 16 Dec §1; the coordinator, 16 Dec 18:07): web/public/looks/<look>-<dir>-day.webp (and -night where drawn), each look’s ground with no word in it, drawn by web/scripts/looks-pictures.ts from the code whose fingerprint is `sources` (looks-pictures-hash.mjs); `looks`: each look’s parts when drawn (a look with other parts is drawn live) and, per direction and light, the frames of its words (numbers in `frames`; builder/thumb-text.tsx).',
    sources: sourcesHash(),
    day: DAY,
    ...(PHASES.night ? { night: NIGHT } : {}),
    size: [PIC_W, Math.round((H * PIC_W) / W)],
    dict,
    frames: frames.map((f) => JSON.parse(f)),
    looks: looksOut,
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest) + '\n')
  console.log(`looks-pictures: ${looks.length} looks × 2 directions × ${Object.keys(PHASES).join(' and ')}, ${bytes} bytes; ${MANIFEST} ${fs.statSync(MANIFEST).size} bytes`)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) void main()
