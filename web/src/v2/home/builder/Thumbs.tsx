// «صمّم صفحتك»'s thumbnails (add-on 0072-add256 §4): each option drawn from the real skin with the reader's own data
// (the city, the times, the Name of the day), never a picture of text, so they hold in every language. One page is
// drawn at a time, off screen, by the home's own page (MihrabHome in preview mode); once its chunks are in, the section's
// box is copied as still markup and the live page goes, so a row of options costs one live page at most. Kept per skin,
// language and size (and the city: a new city or language draws them again). Lazy: only the options on screen and one
// beyond ask for a drawing; until theirs is ready, a paper placeholder. The same pictures serve «مظهر يومك» (thumbs255):
// its looks of add255, «تصميمي» and the entry card's two pages (sky/LookSettings.tsx), so no look is a picture of text.
// A ready look is not drawn (Talal 16 Dec §1, the coordinator's decision): its ground is a picture with no word in it,
// shipped in the app, and its words are set over it live in the reader's language (pictureOf, thumb-text.tsx).
import { Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { usePlace } from '../../daily/place'
import type { LookDef } from '../sections/registry'
import { langMeta } from '../../../i18n'
import { ThumbWords, useThumbWords, useWidth, type LookWords, type WordFrame, type WordNode } from './thumb-text'
import PICTURES from './pictures.json'
import './thumbs.css'

type Shot = { html: string; top: number; height: number }
/** The cache: by `${look}:${skins}|${section}|${lang}|${city}` (the size is the scale it is shown at, so one drawing serves
 *  every size of the same section). Bounded: the oldest go first. */
const cache = new Map<string, Shot>()
const CACHE_MAX = 48
type Job = { key: string; def: LookDef; section: string }
const queue: Job[] = []
const subs = new Set<() => void>()
let version = 0
const tell = () => {
  version++
  for (const f of subs) f()
}
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
const snap = () => version

/** For the tests: how many drawings are kept. */
export const thumbCacheSize = () => cache.size

function want(key: string, def: LookDef, section: string) {
  if (cache.has(key) || queue.some((q) => q.key === key)) return
  queue.push({ key, def, section })
  tell()
}
function drop(key: string) {
  const i = queue.findIndex((q) => q.key === key)
  if (i >= 0) queue.splice(i, 1)
}

const keyOf = (def: LookDef, section: string, lang: string, city: string) => `${def.id}:${Object.values(def.skins).join(',')}|${section}|${lang}|${city}`

/** One picture: the section of the look `def`'s page ('page': the page from its top), scaled to `w`×`h`. Used by the
 *  builder's options (with builder/model.ts defOf) and by «مظهر يومك»'s looks and entry card (LookSettings.tsx). */
export function Thumb(p: { def: LookDef; section: string; lang: string; w: number; h: number }) {
  const pic = pictureOf(p.def, p.section, p.lang)
  return pic ? <PicThumb pic={pic} lang={p.lang} w={p.w} h={p.h} /> : <LiveThumb {...p} />
}

/** A ready look: its ground (a picture with no word in it, shipped in the app), by night where a night's ground was drawn
 *  and the home is at night now (CLAUDE.md §8 «ضوء الوقت», the same engine: sunpath.ts phaseOf), and its words set over it, live, in the reader's
 *  language (thumb-text.tsx). Nothing fetched, nothing copied from a page: the same offline and online. */
function PicThumb({ pic, lang, w, h }: { pic: Picture; lang: string; w: number; h: number }) {
  const box = useRef<HTMLSpanElement>(null)
  const [el, setEl] = useState<HTMLSpanElement | null>(null)
  useLayoutEffect(() => setEl(box.current), [])
  const bw = useWidth(el, w)
  const { words, phase } = useThumbWords(lang)
  // the night's ground where one was drawn (the app ships the day's alone: looks-pictures.ts LOOK_PHASES)
  const ph = pic.words[phase] ? phase : 'day'
  return (
    <span ref={box} className="bd-thumb is-pic is-ready" style={{ width: w, height: h }} data-thumb="ready" data-phase={ph} aria-hidden="true">
      <img className="bd-thumb-img" src={`${pic.src}-${ph}.webp`} alt="" draggable={false} decoding="async" />
      <ThumbWords look={pic.words[ph]!} words={words} bw={bw} lang={lang} dir={pic.dir} />
    </span>
  )
}

type Stored = { html: number[]; arc: LookWords['arc'] }
type Pictures = { dict: string[]; frames: WordFrame[]; looks: Record<string, ({ parts: string } & Record<'rtl' | 'ltr', { day: Stored; night?: Stored }>) | undefined> }
/** A ready look's ground (without its light: `${src}-day.webp`, and `${src}-night.webp` where drawn) and its words' frames. */
export type Picture = { src: string; words: { day: LookWords; night?: LookWords }; dir: 'rtl' | 'ltr' }
/** pictures.json, its long values (fonts, shadows) and its frames kept once: put back in place once. */
let expanded: Pictures | null = null
function pictures(): Pictures {
  if (expanded) return expanded
  const p = PICTURES as unknown as Pictures
  const walk = (n: WordNode) => {
    for (const [k, v] of Object.entries(n.st)) if (v.startsWith('@')) n.st[k] = p.dict[Number(v.slice(1))]
    n.k?.forEach(walk)
  }
  for (const f of p.frames) walk(f.n)
  return (expanded = p)
}
/** A ready look's grounds and the frames of its words (web/scripts/looks-pictures.ts, pictures.json; Talal 16 Dec §1,
 *  the coordinator's decision: no copy of the page, nothing drawn while the grid scrolls, nothing fetched), if it was
 *  drawn with these very parts; else null, and the preview is drawn live. */
export function pictureOf(def: LookDef, section: string, lang: string): Picture | null {
  // VITE_THUMBS_LIVE=1: a build that draws every preview live, the measure's reference (scripts/looks-pictures-diff.ts)
  if (section !== 'page' || import.meta.env.VITE_THUMBS_LIVE === '1') return null
  const all = pictures()
  const p = all.looks[def.id]
  if (!p || p.parts !== Object.values(def.skins).join(',')) return null
  const dir = langMeta(lang as never).dir === 'rtl' ? 'rtl' : 'ltr'
  const of = (s: Stored): LookWords => ({ html: s.html.map((i) => all.frames[i]), arc: s.arc })
  const night = p[dir].night
  return { src: `/looks/${def.id}-${dir}`, words: { day: of(p[dir].day), ...(night ? { night: of(night) } : {}) }, dir }
}

/** A preview drawn live: a still copy of the part of the page it shows. */
function LiveThumb({ def, section, lang, w, h }: { def: LookDef; section: string; lang: string; w: number; h: number }) {
  const [place] = usePlace()
  const city = place ? `${place.lat.toFixed(2)},${place.lng.toFixed(2)}` : '-'
  const key = keyOf(def, section, lang, city)
  useSyncExternalStore(subscribe, snap)
  const shot = cache.get(key)
  const box = useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = useState(false)
  // visible, or one option beyond the edge (a thumbnail's width across, its height down the grid): only then is it
  // drawn, and only then is its still in the page (Talal 16 Dec §1: a still off screen is let go, kept as markup)
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver !== 'function') return setSeen(true)
    const io = new IntersectionObserver((l) => setSeen(l.some((e) => e.isIntersecting)), { rootMargin: `${h + 10}px ${w + 10}px` })
    io.observe(el)
    return () => io.disconnect()
  }, [w, h])
  useEffect(() => {
    if (!seen || shot) return
    want(key, def, section)
    return () => drop(key)
  }, [seen, shot, key]) // eslint-disable-line react-hooks/exhaustive-deps
  // the drawn width (a card that grows with the screen: its own width)
  const [bw, setBw] = useState(w)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const set = () => el.clientWidth > 0 && setBw(el.clientWidth)
    set()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(set) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  const k = bw / 430
  // the section fills the width; its top at the picture's top (the whole page from its top)
  const y = shot ? shot.top : 0
  return (
    <span ref={box} className={`bd-thumb${shot ? ' is-ready' : ''}`} style={{ width: w, height: h }} data-thumb={shot ? 'ready' : 'wait'} aria-hidden="true">
      {shot && seen && <Still html={shot.html} style={{ transform: `scale(${k}) translateY(${-y}px)` }} />}
    </span>
  )
}

/** The drawing's still markup. The app's Content-Security-Policy (style-src 'self', index.html in the native build and
 *  _headers on the web) blocks every style="" attribute parsed from markup, so the page's own inline styles (the hero's
 *  height, --s, the sky's colours, the clouds) would be lost and the picture would collapse to the sections under the
 *  hero. Each one is applied again through the CSSOM, which the policy allows. */
export function restyle(root: ParentNode) {
  for (const el of root.querySelectorAll<HTMLElement | SVGElement>('[style]')) {
    const css = el.getAttribute('style') ?? ''
    el.removeAttribute('style')
    el.style.cssText = css
  }
}
function Still({ html, style }: { html: string; style: CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = html
    restyle(el)
  }, [html])
  return <span ref={ref} className="bd-thumb-in" style={style} />
}

/** How much of the page a 'page' picture shows from its top, at the board's 430: the tallest picture (the builder's
 *  183×340) shows 799; what lies below is never in a still. */
const PAGE_SHOWN = 860

/** The drawing's markup without what lies wholly outside [from, to) of its height: a copy, cut by the live page's own
 *  boxes (what is fixed to the screen stays). */
export function shown(live: HTMLElement, from: number, to: number): string {
  const copy = live.cloneNode(true) as HTMLElement
  const base = live.getBoundingClientRect().top
  const gone: Element[] = []
  const walk = (a: Element, b: Element) => {
    const ac = a.children
    const bc = b.children
    for (let i = 0; i < ac.length && i < bc.length; i++) {
      const r = ac[i].getBoundingClientRect()
      const out = (r.width > 0 || r.height > 0) && (r.top - base >= to || r.bottom - base <= from) && getComputedStyle(ac[i]).position !== 'fixed'
      if (out) gone.push(bc[i])
      else walk(ac[i], bc[i])
    }
  }
  walk(live, copy)
  for (const g of gone) g.remove()
  return copy.innerHTML
}

/** Draws the queued thumbnails one at a time, off screen, with the home's own page. */
export function ThumbFactory({ page }: { page: (def: LookDef) => ReactNode }) {
  useSyncExternalStore(subscribe, snap)
  const job = queue[0]
  return job ? <Drawing key={job.key} job={job} page={page} /> : null
}

function Drawing({ job, page }: { job: Job; page: (def: LookDef) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    let alive = true
    let tries = 0
    const done = () => {
      const i = queue.findIndex((q) => q.key === job.key)
      if (i >= 0) queue.splice(i, 1)
      tell()
    }
    const look = () => {
      if (!alive) return
      const el = ref.current
      const pg = el?.querySelector<HTMLElement>('.mh-page')
      // its chunks in (no is-loading), then a beat for the fonts and the day's data
      if (!el || !pg || pg.classList.contains('is-loading')) {
        if (++tries < 60) return void setTimeout(look, 100)
        return done()
      }
      setTimeout(() => {
        if (!alive) return
        const base = el.getBoundingClientRect().top
        let top = 0
        let height = el.scrollHeight
        if (job.section !== 'page') {
          const rects = [...el.querySelectorAll<HTMLElement>(`[data-bsec="${job.section}"]`)].flatMap((s) => [...s.children].map((c) => c.getBoundingClientRect())).filter((r) => r.height > 0)
          if (rects.length) {
            top = Math.min(...rects.map((r) => r.top)) - base
            height = Math.max(...rects.map((r) => r.bottom)) - base - top
          }
        }
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
        // still markup of the part a picture shows only (Talal 16 Dec §1: each still was the whole page, its full height,
        // and a grid of them held a dozen pages); no test ids (the page's own stay unique) and no focusable parts
        const to = job.section === 'page' ? PAGE_SHOWN : top + height
        cache.set(job.key, { html: shown(el, top, to).replace(/ data-testid="[^"]*"/g, ''), top, height })
        done()
      }, 350)
    }
    look()
    return () => {
      alive = false
    }
  }, [job.key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className="bd-factory bd-page" inert aria-hidden="true">
      {/* the home's own file, where it has not come yet, is waited for here, not by the settings that stand open */}
      <Suspense fallback={null}>{page(job.def)}</Suspense>
    </div>
  )
}
