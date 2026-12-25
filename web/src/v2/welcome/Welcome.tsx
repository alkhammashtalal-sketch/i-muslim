// The welcome page (0048-add2, add3; Talal 14 October 09:59–10:25): the approved board «٢ الجديدة», its painting
// (welcome-B5 since add257; lossless, its own pixels) under the whole screen, the first run only. On it, by the board's
// own places (percent of the painting): «مسلم» on the disc, the tagline (until add257), the language pill between the
// moon and the sun, «ابدأ» (ب) between Talal's two marks, and the marks. The painting fills the screen within 2% of its
// shape (every recent iPhone); a shorter screen shows it whole at full height with the sky's colour beside it, never
// cut, never stretched more.
// 0049: «مسلم» by its ink, not its line box, on the disc's centre (as on the app's icon); «ابدأ» a word alone; and on every
// launch after the first (the app's, not a browser tab's) the page shows for a second and a half without its buttons,
// then fades to the home, a touch cutting it short.
// 0061: the launch screen is this page as first drawn (the painting, «مسلم», the marks; web/scripts/launch-image.mjs),
// held until the page under it is the same; what changes with the language then comes in softly.
// 0072-add3: the painting inside the safe area (under the Dynamic Island or the notch, above the home indicator), the
// painting's own lapis edge around it, and on the iPhone no status bar on this page.
// 0072-add257 (Talal, 27 November 17:12): the painting welcome-B5 (the ayah ring round the shamsa, the arch lowered, the
// lamp hanging from its apex: all its own pixels); no tagline; the pill between the lamp and the ring; the ayah's
// reference under the ring, and the reference again for the screen reader (not the ayah's words: CLAUDE.md §11, pending
// Talal's answer to decision 379). On an iPhone with a Dynamic Island or a notch
// (the top inset 44 or more) the painting runs edge to edge, and on the Dynamic Island phones measured in ./island.ts a
// gold rim and two leaves round the island. The SE, the iPad, Android and the web as before (add3).
// The premium welcome (relay/w1/topics/welcome-premium.md; Talal 11 December 17:01 and 17:49 «جميله موافق»): the garden
// painting (welcome-premium, the medallion smaller and lower, no ring), and the ayah in a gilded cloud under the moon and
// the sun drawn live (./AyahCloud.tsx), «سورة الرعد» under it; the buttons and the marks as they were. B5 is kept whole,
// chosen by VITE_WELCOME_DESIGN=b5 (./design.ts).
// B8 «القوس من الورد» (relay/w1/topics/welcome-flower-arch.md; Talal 13 December 16:34–17:03), chosen by
// VITE_WELCOME_DESIGN=flower until reviewed: the arch of flowers painting, its top by what sits in the middle of the
// screen's top edge (./flower.ts): under an island, a notch or a punch hole the lantern's chain hangs from it with a gold
// cap, edge to edge; elsewhere the rosette painting, the status bar hidden on this page. The cloud in the medallion's
// cream with «مسلم»'s ink. The buttons, the marks, «مسلم» and the cloud's places as in the premium welcome.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useI18n } from '../../i18n'
import type { Lang } from '../../../../shared/api'
import { orNothing } from '../../lazy-screens'
import { launchReady } from '../../native/launch'
import { isAndroid, isNative } from '../../native/platform'
import { OVER, useClockOver } from '../../native/status-bar'
import { shortNativeName } from '../lang/served'
import { worldLang } from '../../../../shared/world-langs'
import { WELCOME } from './strings'
import { RING_AYAH } from './ring-ayah'
import { islandOf, IslandOrnament, type Rect } from './island'
import { DESIGNS, WELCOME_DESIGN } from './design'
import { drawnInkY } from './ink'
import { CAP, CHAIN, CHAIN_SIDE, CHAIN_X, CREAM_SRC, EDGE_SRC, ROSETTE_SRC, SHADE, SKY_SRC, capPath, centreHole, chainClip, cutoutOf, flowerTop, frameOf, notchOf, notchSkyOf, skyOf, type Cutout, type FlowerTop } from './flower'
import { IslandFrame, SkyPatch } from './island-frame'
import { AyahCloud, creamDrawn } from './AyahCloud'
import { useOccasionArt } from '../occasions-art/look'
import { AYAH_END } from './cloud'
import { arabicDigits, fmt, numFmt } from '../../quran/format'
import './welcome.css'

/** The painting's own shape (1320 × 2857). */
export const ART_RATIO = 1320 / 2857
/** The screen's unsafe edges (env(safe-area-inset-*)): the Dynamic Island or the notch above, the home indicator below. */
export type Insets = { top: number; right: number; bottom: number; left: number }
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
/** The welcome page edge to edge (add257 §3): an iPhone with a Dynamic Island or a notch, known by its top inset. */
export const EDGE_TOP = 44
export const edgeToEdge = (ios: boolean, safeTop: number) => ios && safeTop >= EDGE_TOP

/** The ayah's reference under the ring (add257 §2.3), as the ayah panel writes it (quran/AyahSheet.tsx): in Arabic the
 *  sura's name and the number («الرعد ١٧»), in every other language the panel's own «Surah 13, ayah 17». */
export function ringRef(lang: Lang, t: { ayahSheetTitle: string }): string {
  const { sura, aya, suraName } = RING_AYAH
  if (lang === 'ar') return `${suraName} ${arabicDigits(aya)}`
  const num = numFmt(lang)
  return fmt(t.ayahSheetTitle, { s: num(sura), a: num(aya) })
}

/** Its box on a screen of vw × vh, inside the safe area (0072-add3: nothing over the arch's top, the home indicator not
 *  over the marks): that whole area within 2% of the shape, else whole at its height (or width), centred in it. Around
 *  it, the painting's own lapis edge (welcome.css). Never cut, never stretched more. */
export function artBox(vw: number, vh: number, safe: Insets = NO_INSETS, top = false) {
  const w = vw - safe.left - safe.right
  const h = vh - safe.top - safe.bottom
  const r = w / h
  if (Math.abs(r / ART_RATIO - 1) <= 0.02) return { left: safe.left, top: safe.top, width: w, height: h }
  if (r > ART_RATIO) {
    const width = h * ART_RATIO
    return { left: safe.left + (w - width) / 2, top: safe.top, width, height: h }
  }
  const height = w / ART_RATIO
  // `top`: the flower arch on a screen taller than it (a Pixel 7's 412 × 915) hangs from the safe area's top, so the
  // screen's top is the painting's own sky, never a band with an edge under the status area (CLAUDE.md §8 «حتى لا
  // يتكرر» 4); what is left is below it, on the page's ground (welcome.css), with the navigation bar's inset
  return { left: safe.left, top: top ? safe.top : safe.top + (h - height) / 2, width: w, height }
}

/** What is kept under the flower arch of Android's navigation bar: the meadow below the two marks goes on behind the bar, their foot (95.4%
 *  of the painting) three points above it at the least, its own buttons some 14 further down. Counted whole, a bar of three buttons left the
 *  painting four to six points short of each side of most screens of 19.5:9 and 20:9, and the river stopped before the edge. `vh`: the
 *  screen's height; `bottom`: the bar's inset. */
export const barUnder = (vh: number, bottom: number) => Math.max(0, vh - (vh - bottom - 3) / 0.954)

const IcGlobe = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9M12 3C9.5 5.6 8.2 8.6 8.2 12s1.3 6.4 3.8 9" />
  </svg>
)

/** The design drawn (./design.ts): its painting, and its disc's centre measured from its pixels (0049 أ). */
const DESIGN = DESIGNS[WELCOME_DESIGN]
const PREMIUM = WELCOME_DESIGN === 'premium'
/** B8, the flower arch: the premium welcome's places and cloud, its own painting and top (./flower.ts). */
const FLOWER = WELCOME_DESIGN === 'flower'
/** The welcomes with the gilded cloud of the ayah (premium, and the flower arch after it). */
const CLOUDED = PREMIUM || FLOWER
/** «المناسبات» on this page (islamic-art-1224.md, approved 24 December 12:03): two lanterns under the cloud and the crescent lit in
 *  Ramadan, two stars and the sun on an Eid announced; the page itself as it is. Nothing without the switch, read lazily with it. */
const WelcomeOccasion = import.meta.env.VITE_OCC_LANTERNS === 'on' && CLOUDED ? lazy(orNothing(() => import('../occasions-art/WelcomeOccasion'))) : null
/** In a browser, ?wltop=chain|rosette chooses the flower arch's top (the launch image and the tests); never in the app. */
const askedTop = () => (isNative() ? null : new URLSearchParams(window.location.search).get('wltop'))
const DISC = DESIGN.disc
/** The label under the cloud (the spec: «سورة الرعد»), in Arabic; in every other language the reference as before. */
export function cloudLabel(lang: Lang, t: { ayahSheetTitle: string }): string {
  return lang === 'ar' ? `سورة ${RING_AYAH.suraName}` : ringRef(lang, t)
}
/** The cloud's name for the screen reader: the reference alone, in the ayah panel's own words (quran/AyahSheet.tsx's
 *  ayahSheetTitle: «سورة الرعد: ١٧», «Surah 13, ayah 17», in every language); never the ayah (CLAUDE.md §11). */
export function cloudA11y(lang: Lang, t: { ayahSheetTitle: string }): string {
  const { sura, aya, suraName } = RING_AYAH
  if (lang === 'ar') return fmt(t.ayahSheetTitle, { name: `سورة ${suraName}`, a: arabicDigits(aya) })
  const num = numFmt(lang)
  return fmt(t.ayahSheetTitle, { s: num(sura), a: num(aya) })
}
/** The brief welcome of a later launch (0049 ب): its time, then a fade (none with reduced motion). */
const BRIEF_MS = 1500
const FADE_MS = 180
/** The page's text face (tokens.css --font-text), named for fonts.load. */
const TEXT_FONT = "'Amiri Arabic', 'IBM Plex Sans Arabic', serif"

/** Where the ink of «مسلم» falls relative to the start of its line and its baseline (canvas metrics, the element's font). */
function inkOf(el: HTMLElement) {
  const cs = getComputedStyle(el)
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return null
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  const m = ctx.measureText(el.textContent?.trim() ?? '')
  if (!(m.actualBoundingBoxAscent > 0)) return null
  return { cx: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, cy: (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2 }
}

/** The middle of Talal's two marks, of the painting's height (welcome.css .wl-mark: from 89%, 6.4% high; their own ink
 *  is centred in that box, measured from the app's shots). */
const MARKS_MID = 0.89 + 0.064 / 2
/** The flower arch (B8): beside the painting, where the screen is wider than it, each of its rows goes on in its own
 *  edge colour (./flower.ts EDGE_SRC: the lapis, the river, the meadow), over the painting's rows only; the painting
 *  over it, not stretched. Through the CSSOM (CSP style-src 'self'), not welcome.css: the first screen's style sheet
 *  stays inside its budget (worker/test/budget-0072-add160.test.ts). */
const S_EDGE: CSSProperties = { position: 'absolute', left: 0, right: 0, backgroundImage: `url(${EDGE_SRC})`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', pointerEvents: 'none' }

export function Welcome({ mode = 'first', onStart, onLanguage, onDone }: { mode?: 'first' | 'brief'; onStart: () => void; onLanguage: () => void; onDone?: () => void }) {
  const brief = mode === 'brief'
  const { t, lang, content, world } = useI18n()
  // the language button's name: the world language's own while one is the interface (add-on 0072-add179 §1), else the
  // content language's, as in build 17
  const pillName = world ? (worldLang(world)?.native ?? world) : shortNativeName(content)
  const pillLang = world ? (worldLang(world)?.tag ?? world) : content
  const w = WELCOME[lang]
  const ref = ringRef(lang, t)
  const label = CLOUDED ? cloudLabel(lang, t) : ref
  const start = useRef<HTMLButtonElement>(null)
  const occasion = import.meta.env.VITE_OCC_LANTERNS === 'on' ? useOccasionArt() : null // eslint-disable-line react-hooks/rules-of-hooks
  const scene = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState(() => artBox(window.innerWidth, window.innerHeight, NO_INSETS, FLOWER))
  // The screen and its top inset, for the edge-to-edge page and the island's rim (add257 §3, §4).
  const [screen, setScreen] = useState({ w: window.innerWidth, h: window.innerHeight, top: 0 })
  // B8: the flower arch's top (null until known: on Android the cutout comes from the system a moment after load, and
  // the painting is not drawn before, so it never changes under the reader's eyes) and the punch hole Android reports.
  const [top, setTop] = useState<FlowerTop | null>(null)
  const hole = useRef<{ known: boolean; rect: Rect | null }>({ known: !isAndroid(), rect: null })
  const refit = useRef<() => void>(() => undefined)
  // the painting chosen, for the launch screen's wait (the <img> is not there before its top is known)
  const chosen = useRef<{ promise: Promise<string>; resolve: (src: string) => void } | null>(null)
  if (!chosen.current) {
    let resolve: (src: string) => void = () => undefined
    const promise = new Promise<string>((r) => (resolve = r))
    chosen.current = { promise, resolve }
  }
  // The safe area, read from a box set by env(safe-area-inset-*) (welcome.css .wl-safe) and again whenever it changes:
  // the insets change as the status bar is hidden below, with no resize of the window.
  const safe = useRef<HTMLDivElement>(null)
  // The fits below are measured again once the fonts have come (a name measured in the fallback font was cut after).
  const [fonts, setFonts] = useState(0)
  useEffect(() => {
    let alive = true
    void document.fonts?.ready.then(() => alive && setFonts((n) => n + 1))
    const again = () => alive && setFonts((n) => n + 1)
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => {
      alive = false
      document.fonts?.removeEventListener?.('loadingdone', again)
    }
  }, [])
  useLayoutEffect(() => {
    const fit = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const s = safe.current?.getBoundingClientRect()
      const insets = s && s.width > 0 && s.height > 0 ? { top: s.top, right: vw - s.right, bottom: vh - s.bottom, left: s.left } : NO_INSETS
      // add257 §3: on an iPhone with a Dynamic Island or a notch the painting from the screen's top edge to its bottom
      // edge, the island or the notch over its top frieze; the SE, the iPad, Android and the web inside the safe area.
      const edge = edgeToEdge(isNative() && !isAndroid(), insets.top)
      setScreen((x) => (x.w === vw && x.h === vh && x.top === insets.top ? x : { w: vw, h: vh, top: insets.top }))
      // B8: the flower arch's top; on Android the painting from the screen's top edge too, whatever sits there (a punch hole
      // in the middle, the chain hung from it, or one at a corner, over the rosette): the status bar is hidden on this page,
      // yet the system's top inset still counts the hole, and kept it left a flat band over the painting with an edge
      // under it (CLAUDE.md §8 «حتى لا يتكرر» 4). The navigation bar's inset kept below.
      let android = false
      if (FLOWER && hole.current.known) {
        const ft = flowerTop({ ios: isNative() && !isAndroid(), android: isAndroid(), safeTop: insets.top, hole: hole.current.rect, asked: askedTop() })
        android = isAndroid()
        setTop(ft)
      }
      setBox((b) => {
        const n = edge ? artBox(vw, vh, NO_INSETS, FLOWER) : android ? artBox(vw, vh, { ...insets, top: 0, bottom: barUnder(vh, insets.bottom) }, FLOWER) : artBox(vw, vh, insets, FLOWER)
        return n.left === b.left && n.top === b.top && n.width === b.width && n.height === b.height ? b : n
      })
    }
    fit()
    refit.current = fit
    window.addEventListener('resize', fit)
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    if (safe.current) seen?.observe(safe.current)
    return () => {
      window.removeEventListener('resize', fit)
      seen?.disconnect()
    }
  }, [])
  // B8 on Android: the system's cutouts, once, then the top chosen (./flower.ts centreHole).
  useEffect(() => {
    if (!FLOWER || !isAndroid()) return
    let alive = true
    void import('../../native/android/bars').then(async (b) => {
      const c = await b.androidCutouts()
      if (!alive) return
      hole.current = { known: true, rect: centreHole(c.rects, c.width, c.height) }
      refit.current()
    })
    return () => {
      alive = false
    }
  }, [])
  const paintSrc = FLOWER ? (top === 'chain' ? DESIGN.src : top === 'rosette' ? ROSETTE_SRC : null) : DESIGN.src
  useEffect(() => {
    if (paintSrc) chosen.current!.resolve(paintSrc)
  }, [paintSrc])
  // No focus is set on «ابدأ» at load (0055 ب): WebKit draws a focus-visible ring for a programmatic focus before any
  // touch, which framed the word. A keyboard reaches it by Tab, and only then is the ring drawn.
  // «مسلم» by its ink (0049 أ): the centre of the word's drawn letters, the meem's tail with them, on the disc's centre.
  const name = useRef<HTMLHeadingElement>(null)
  const base = useRef<HTMLSpanElement>(null)
  const [shift, setShift] = useState({ x: 0, y: 0 })
  useLayoutEffect(() => {
    const el = name.current
    const b = base.current
    if (!el || !b) return
    // Measured from the line box's centre; React's own transform put back as it was (it would not set it again).
    const before = el.style.transform
    el.style.transform = 'translate(-50%, -50%)'
    const ink = inkOf(el)
    const r = el.getBoundingClientRect()
    const baseline = b.getBoundingClientRect().top
    el.style.transform = before
    if (!ink) return
    const art = el.parentElement!.getBoundingClientRect()
    setShift({ x: art.left + DISC.x * art.width - (r.left + ink.cx), y: art.top + DISC.y * art.height - (baseline + ink.cy) })
  }, [box.width, box.height, fonts])
  // The launch screen (0061) is this page as it is drawn, with «مسلم» and the two marks and without what changes with the
  // language (the reference under the ring, since add257; on the first run the pill and «ابدأ»). It goes only once the
  // page under it is the same: the painting decoded (an <img>, so WebKit does not paint the page without it while it
  // decodes, as it did a CSS background), the two marks decoded, and the fonts loaded (named, since a face not yet used is not waited for by
  // fonts.ready), then two frames drawn. Then the reference comes in (welcome.css), and the brief welcome's second and a
  // half counts from then. A safety in the app after 3.5 s (the launch screen goes by itself after 4); in a browser tab
  // nothing covers the page, so the reference does not wait more than 0.8 s.
  const paint = useRef<HTMLImageElement>(null)
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    let alive = true
    const decoded = (src: string) => {
      const i = new Image()
      i.src = src
      return i.decode().catch(() => undefined)
    }
    const f = document.fonts
    const font = (spec: string, text: string) => f?.load(spec, text).catch(() => undefined)
    const ready = Promise.all([
      // the painting (the flower arch's once its top is known), and the flower arch's chain, cream and edge with it
      // (the page's own <img>, decoded as the premium welcome's is: a separate Image of the same file left the iPhone
      // drawing the page for 2 s without its painting after the launch screen went, B8's first simulator run)
      FLOWER
        ? chosen.current!.promise.then(() => Promise.all([paint.current?.decode().catch(() => undefined), decoded(CHAIN.src), decoded(CREAM_SRC), Promise.race([creamDrawn, new Promise((r) => setTimeout(r, 1500))]), decoded(EDGE_SRC), decoded(SKY_SRC)]))
        : paint.current?.decode().catch(() => undefined),
      decoded('/brand/logo-i.png'),
      decoded('/brand/logo-palm.png'),
      font(`700 50px ${TEXT_FONT}`, 'مسلم'),
      font(`600 11px 'IBM Plex Sans Arabic'`, ref),
      // the cloud's ayah, its end and the label under it (premium, flower)
      CLOUDED && font(`700 20px ${TEXT_FONT}`, RING_AYAH.text),
      CLOUDED && font(`400 20px ${TEXT_FONT}`, `${AYAH_END} ${label}`),
      !brief && font(`700 26px ${TEXT_FONT}`, w.start),
      !brief && font(`500 15px 'IBM Plex Sans Arabic'`, pillName),
    ]).then(() => f?.ready)
    void Promise.race([ready, new Promise((r) => setTimeout(r, isNative() ? 3500 : 800))]).then(() => {
      // «مسلم» measured again in its own face before the page is shown.
      if (alive) setFonts((n) => n + 1)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          launchReady()
          if (alive) setDrawn(true)
        }),
      )
    })
    return () => {
      alive = false
    }
    // Only at load: the launch screen goes once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // A later launch (0049 ب): a second and a half, then a short fade to the home; a touch cuts it short.
  const [leaving, setLeaving] = useState(false)
  const done = useRef(false)
  const finish = () => {
    if (done.current) return
    done.current = true
    onDone?.()
  }
  const going = useRef(false)
  const leave = () => {
    if (!brief || going.current) return
    going.current = true
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish()
    else {
      setLeaving(true)
      setTimeout(finish, FADE_MS + 40) // in case transitionend does not come
    }
  }
  const leaveNow = useRef(leave)
  useEffect(() => {
    leaveNow.current = leave
  })
  useEffect(() => {
    if (!brief || !drawn) return
    const t = setTimeout(() => leaveNow.current(), BRIEF_MS)
    return () => clearTimeout(t)
  }, [brief, drawn])
  // The language's name whole inside the pill's 104/440 (add3): a long one («Indonesia») set smaller to fit, never cut.
  const pill = useRef<HTMLSpanElement>(null)
  const [fit, setFit] = useState(1)
  useLayoutEffect(() => {
    const el = pill.current
    if (!el) return
    // The globe does not scale with it: smaller by steps until the name is whole (scrollWidth within the pill).
    const before = el.style.getPropertyValue('--fit')
    let f = 1
    el.style.setProperty('--fit', '1')
    const room = (box.width * 104) / 440
    if (el.scrollWidth > room) f = Math.max(0.6, (room - 2) / el.scrollWidth)
    el.style.setProperty('--fit', String(f))
    while (f > 0.6 && el.scrollWidth > el.clientWidth) {
      f = Math.max(0.6, f - 0.02)
      el.style.setProperty('--fit', String(f))
    }
    el.style.setProperty('--fit', before)
    setFit(f)
  }, [box.width, content, pillName, fonts])
  // «ابدأ» likewise within the room between the marks (140 of 440): a long word («Commencer») set smaller, never over a mark.
  const [fitStart, setFitStart] = useState(1)
  useLayoutEffect(() => {
    const el = start.current
    if (!el) return
    // Measured at full size, then React's value put back (it would not set the same value again).
    const before = el.style.getPropertyValue('--fit')
    el.style.setProperty('--fit', '1')
    const room = (box.width * 140) / 440
    const need = el.scrollWidth
    el.style.setProperty('--fit', before)
    setFitStart(need > room ? Math.max(0.6, (room - 2) / need) : 1)
  }, [box.width, lang, fonts])
  // «ابدأ» by its ink on the marks' row (CLAUDE.md §8; welcome-premium-3 §4.4): its box from 90% (44 at least, to press)
  // set the word 2–3 pt high on the largest phones and 5–8 pt low on the SE, by the shots. The middle of its drawn letters
  // is put on the middle of the two marks, measured in the page, in every language and size; the box goes with it.
  const [startDy, setStartDy] = useState(0)
  useLayoutEffect(() => {
    const el = start.current
    const node = el?.querySelector('span')?.firstChild
    if (!el || !(node instanceof Text)) return
    // Measured where the style sheet puts it; React's value put back (it would not set the same value again).
    const before = el.style.transform
    el.style.transform = 'translateX(-50%)'
    const ink = drawnInkY(node)
    const art = el.parentElement!.getBoundingClientRect()
    el.style.transform = before
    if (!ink) return
    // a half device pixel is as fine as the screen draws
    const step = 1 / (2 * (window.devicePixelRatio || 1))
    setStartDy(Math.round((art.top + MARKS_MID * art.height - (ink.top + ink.bottom) / 2) / step) * step)
  }, [box.width, box.height, lang, fonts, fitStart])
  // The reference under the ring on one line within 60% of the painting's width (add257 §2.3; add255 §5): a long one set
  // smaller to fit, never cut.
  const refEl = useRef<HTMLParagraphElement>(null)
  const [fitRef, setFitRef] = useState(1)
  useLayoutEffect(() => {
    const el = refEl.current
    if (!el) return
    const before = el.style.getPropertyValue('--fit')
    el.style.setProperty('--fit', '1')
    const room = box.width * 0.6
    const need = el.scrollWidth
    el.style.setProperty('--fit', before)
    setFitRef(need > room ? Math.max(0.6, (room - 2) / need) : 1)
  }, [box.width, lang, fonts, label])
  // Light status-bar text over the sky while this page is up (add2 §4), whatever is under it, and Android's bars with it
  // (reply 0066). On the iPhone the status bar is hidden on this page alone (0072-add3: the clock and the battery sat on
  // the gold ornament), and shown again as the page goes.
  useClockOver('night', OVER.welcome)
  useEffect(() => {
    if (!isNative()) return
    // B8: on Android the flower arch hides the status bar on this page too (the rosette's clock, as on the iPhone)
    const ios = !isAndroid() || FLOWER
    let done = false
    void import('@capacitor/status-bar').then(({ StatusBar, Animation }) => {
      if (done) return
      if (ios) void StatusBar.hide({ animation: Animation.None }).catch(() => undefined)
    })
    return () => {
      done = true
      void import('@capacitor/status-bar').then(({ StatusBar }) => {
        if (ios) void StatusBar.show().catch(() => undefined)
      })
    }
  }, [])
  // Sizes are the board's at 440 wide, in proportion to the painting's width.
  const u = box.width / 440
  // The island's rim (add257 §4): the Dynamic Island phones of the table alone, never a guessed one.
  const island = isNative() && !isAndroid() ? islandOf(screen.w, screen.h, screen.top) : null
  // B8: the cutout the flower arch's chain hangs from (null: none measured, the chain whole to the top edge)
  const cut: Cutout | null = FLOWER && top === 'chain' ? cutoutOf({ ios: isNative() && !isAndroid(), island, notch: isNative() && !isAndroid() ? notchOf(screen.w, screen.h, screen.top) : null, hole: hole.current.rect }) : null
  // The island's setting (./flower.ts, welcome-island.md): the gold frame round a measured island; the clear sky round
  // it, round a measured notch and round Android's hole; nothing more anywhere else.
  const frame = cut?.kind === 'island' && cut.rect ? frameOf(cut.rect) : null
  const skyCut = FLOWER && top === 'chain' ? (cut?.rect ?? (isNative() && !isAndroid() ? notchSkyOf(screen.w, screen.h, screen.top) : null)) : null
  const sky = skyCut ? skyOf(skyCut, box.top) : null
  return (
    <div
      className={`wl${CLOUDED ? ' wl-premium' : ''}${FLOWER ? ' wl-flower' : ''}${brief ? ' wl-brief' : ''}${drawn ? ' wl-drawn' : ''}${leaving ? ' wl-leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={w.label}
      data-testid="welcome"
      data-mode={mode}
      data-design={WELCOME_DESIGN}
      data-top={FLOWER ? (top ?? undefined) : undefined}
      onPointerDown={brief ? leave : undefined}
      onTransitionEnd={(e) => e.target === e.currentTarget && leaving && finish()}
    >
      <div className="wl-safe" ref={safe} aria-hidden="true" />
      {/* only where the painting leaves room beside it: never under the painting while a slow phone decodes it */}
      {FLOWER && box.left >= 0.5 && <div className="wl-edge" aria-hidden="true" data-testid="welcome-flower-edge" style={{ ...S_EDGE, top: box.top, height: box.height }} />}
      <div className="wl-art" ref={scene} dir="ltr" style={{ left: box.left, top: box.top, width: box.width, height: box.height, ['--u' as string]: `${u}px` }}>
        {paintSrc && <img className="wl-paint" ref={paint} src={paintSrc} alt="" aria-hidden="true" decoding="sync" draggable={false} />}
        {sky && <SkyPatch sky={sky} box={box} />}
        {FLOWER && top === 'chain' && <FlowerChain clip={chainClip(cut, box.top, box.height)} side={sky ? CHAIN_SIDE : 0} />}
        {import.meta.env.VITE_OCC_LANTERNS === 'on' && WelcomeOccasion && occasion && (
          <Suspense fallback={null}>
            <WelcomeOccasion art={occasion} scene={scene} u={u} height={box.height} />
          </Suspense>
        )}
        {!brief && (
        <button
          type="button"
          className="wl-lang"
          onClick={onLanguage}
          aria-label={`${t.language}: ${pillName}`}
          data-testid="welcome-lang"
        >
          <span className="wl-lang-pill" ref={pill} style={{ ['--fit' as string]: String(fit) }}>
            <IcGlobe />
            <bdi lang={pillLang}>{pillName}</bdi>
          </span>
        </button>
        )}
        <h1 className="wl-name" lang="ar" ref={name} style={{ transform: `translate(calc(-50% + ${shift.x}px), calc(-50% + ${shift.y}px))` }}>
          مسلم
          <span className="wl-base" ref={base} aria-hidden="true" />
        </h1>
        {/* add257 §2.4: after «مسلم» the screen reader hears the reference of the ayah painted round the shamsa, in the
            interface's language, and not the ayah's words: CLAUDE.md §11 («ممنوع أي تلاوة آلية لنص القرآن أبدًا»)
            governs, the coordinator's decision pending Talal's answer to decision 379 (the order asked for the ayah). The
            premium welcome names its cloud so instead (AyahCloud's role="img" and aria-label, cloudA11y), once. */}
        {!CLOUDED && (
          <p className="wl-sr" lang={lang} data-testid="welcome-ayah-ref">
            {ref}
          </p>
        )}
        {CLOUDED ? (
          <AyahCloud u={u} fonts={fonts} label={label} labelLang={lang} labelRef={refEl} labelFit={fitRef} a11y={cloudA11y(lang, t)} look={FLOWER ? 'flower' : 'premium'} />
        ) : (
          <p className="wl-ref" lang={lang} ref={refEl} aria-hidden="true" data-testid="welcome-ref" style={{ ['--fit' as string]: String(fitRef) }}>
            {ref}
          </p>
        )}
        <span className="wl-mark wl-mark-i" role="img" aria-label={t.logoI} />
        {!brief && (
          <button type="button" ref={start} className="wl-start" onClick={onStart} data-testid="welcome-start" style={{ ['--fit' as string]: String(fitStart), transform: `translate(-50%, ${startDy}px)` }}>
            <span>{w.start}</span>
          </button>
        )}
        <span className="wl-mark wl-mark-palm" role="img" aria-label={t.logoPalm} />
      </div>
      {FLOWER && paintSrc && screen.h - box.top - box.height >= 0.5 && <FlowerFoot src={paintSrc} box={box} h={screen.h - box.top - box.height} />}
      {island && !FLOWER && <IslandOrnament island={island} w={screen.w} h={screen.h} />}
      {frame ? <IslandFrame frame={frame} w={screen.w} h={screen.h} /> : cut?.rect && <FlowerCap cut={cut} x={box.left + (CHAIN_X / 1320) * box.width} w={screen.w} h={screen.h} />}
    </div>
  )
}

/** Under the flower arch, on a screen taller than it (most Android phones, 20:9: some 20 points and more): its meadow goes on to the
 *  screen's foot, where it ended in a straight line over the page's lapis (CLAUDE.md §8 «حتى لا يتكرر» 4). The painting's own last strip
 *  of grass, under the marks, laid again under itself, turned left for right and then back, so that no tuft stands over its twin; each
 *  comes in over FOOT_FADE. The same picture, so nothing more is read or decoded. */
const FOOT_STRIP = 0.0617
const FOOT_FADE = 18
function FlowerFoot({ src, box, h }: { src: string; box: { left: number; top: number; width: number; height: number }; h: number }) {
  const strip = FOOT_STRIP * box.height
  const step = strip - FOOT_FADE
  const mask = `linear-gradient(180deg, rgba(0, 0, 0, 0) 0, rgb(0, 0, 0) ${FOOT_FADE}px)`
  return (
    <div className="wl-foot" aria-hidden="true" data-testid="welcome-flower-foot" style={{ position: 'absolute', left: 0, right: 0, top: box.top + box.height - FOOT_FADE, height: h + FOOT_FADE, overflow: 'hidden', pointerEvents: 'none' }}>
      {/* beside a painting narrower than the screen, the edge strip's last rows go on as they do beside it */}
      {box.left >= 0.5 && <div style={{ ...S_EDGE, top: FOOT_FADE, height: box.height, transform: 'scaleY(-1)' }} />}
      {Array.from({ length: Math.ceil(h / step) }, (_, i) => (
        <div key={i} style={{ position: 'absolute', left: box.left, width: box.width, top: i * step, height: strip, overflow: 'hidden', WebkitMaskImage: mask, maskImage: mask, transform: i % 2 ? undefined : 'scaleX(-1)' }}>
          <img src={src} alt="" draggable={false} style={{ position: 'absolute', left: 0, bottom: 0, width: box.width, height: box.height, maxWidth: 'none' }} />
        </div>
      ))}
    </div>
  )
}

/** B8: the chain painting's own chain (./flower.ts CHAIN), in the painting's box, hidden down to `clip` px from its top
 *  (just under the cutout's foot), so below it the page is the chain painting to the pixel; `side` of its columns hidden on
 *  each side where the clear sky lies under it (./flower.ts CHAIN_SIDE). */
function FlowerChain({ clip, side }: { clip: number; side: number }) {
  return (
    <img
      className="wl-chain"
      src={CHAIN.src}
      alt=""
      aria-hidden="true"
      draggable={false}
      data-testid="welcome-chain"
      data-clip={clip.toFixed(2)}
      style={{
        position: 'absolute',
        left: `${(CHAIN.x / 1320) * 100}%`,
        top: `${(CHAIN.y / 2857) * 100}%`,
        width: `${(CHAIN.w / 1320) * 100}%`,
        height: `${(CHAIN.h / 2857) * 100}%`,
        clipPath: `inset(${clip.toFixed(2)}px ${(side / CHAIN.w) * 100}% 0)`,
        pointerEvents: 'none',
      }}
    />
  )
}

/** B8: the gold cap at the cutout's foot on the chain's axis `x`, and round an island or a punch hole a soft darkening
 *  above and beside it, none under it (mock-island.png); in the screen's own points, nothing to touch. It comes in with
 *  the pill and «ابدأ» (welcome.css .wl-isle), not in the launch screen. */
function FlowerCap({ cut, x, w, h }: { cut: Cutout; x: number; w: number; h: number }) {
  const r = cut.rect!
  const foot = r.y + r.h
  const shade = cut.kind !== 'notch'
  return (
    <svg className="wl-isle wl-cap" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" focusable="false" data-testid="welcome-flower-cap" data-kind={cut.kind}>
      <defs>
        <linearGradient id="wl-cap-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0c4" />
          <stop offset=".5" stopColor="#f0d58f" />
          <stop offset="1" stopColor="#8f6a26" />
        </linearGradient>
        {shade && (
          <>
            <filter id="wl-cap-blur" x="-50%" y="-200%" width="200%" height="500%">
              <feGaussianBlur stdDeviation={SHADE.blur} />
            </filter>
            <linearGradient id="wl-cap-fade" gradientUnits="userSpaceOnUse" x1="0" y1={r.y + r.h / 2} x2="0" y2={foot}>
              <stop offset="0" stopColor="#fff" />
              <stop offset="1" stopColor="#000" />
            </linearGradient>
            <mask id="wl-cap-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
              <rect x="0" y="0" width={w} height={h} fill="url(#wl-cap-fade)" />
            </mask>
          </>
        )}
      </defs>
      {shade && (
        <g mask="url(#wl-cap-mask)">
          <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={Math.min(r.h, r.w) / 2} fill="#000" opacity={SHADE.opacity} filter="url(#wl-cap-blur)" />
        </g>
      )}
      <circle cx={x} cy={foot + CAP.ringY} r={CAP.ring} fill="none" stroke="url(#wl-cap-g)" strokeWidth={CAP.stroke} />
      <path d={capPath(x, foot)} fill="url(#wl-cap-g)" />
    </svg>
  )
}

