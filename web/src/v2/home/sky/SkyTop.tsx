// «سماء» at the top of «يومك» (relay/w1/0072-talal-sky-options.md): one of the three instruments over the city's sky
// now, chosen in «مظهر يومك». Loaded only when chosen (App.tsx imports this file lazily; its files are fetched then):
// «الأصلي» loads nothing of it.
// - The layers (canvas): the far clouds with the light behind the instrument, the window (its sky, the stars, the
//   rete), the frame (the compass ring or Zaman's ring), the near clouds; the cardinal points as text.
// - The time: the sky's state from the app's own prayer times (day-clock.ts, the date card's), drawn again every minute
//   (every five with reduced motion), so the rete turns with the sidereal time and the stars and the Moon move.
// - Motion (add-on 0072-add138 §9): the clouds drift by CSS transform, at most 6 px a second; the brightest stars
//   twinkle faintly (opacity); nothing else moves. With reduced motion, a still scene.
// - The map (improvement 9): pinch, move, double tap, a tap for the star's or the Moon's card, the whole sky.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useI18n } from '../../../i18n'
import { useClockOver } from '../../../native/status-bar'
import { qiblaBearing } from '../../../daily/qibla'
import { useHijriOffset } from '../../daily/hijri-offset'
import { useDayLine, useDaySky } from '../../daily/day-clock'
import { bodies, skyTimeOf, type SkyTime } from './engine/astro'
import { drawClouds, drawFrame, drawGlow, drawWindow, geometry, type Instrument, type SceneInput } from './engine/scene'
import { loadDeep, loadSky, skyImages, skyImagesFor, type SkyBundle } from './engine/load'
import { LOOKS, SKY_DIRECTION, weatherTone } from './engine/looks'
import type { Catalog, Hit } from './engine/draw'
import { attachGestures, type Zoom } from './gestures'
import { moonCard, starCard, starLabel, type Card } from './info'
import { SKY_TEXT, fill } from './strings'
import { weatherNow, type WeatherNow } from './weather'
import { Marks } from './Marks'
import { QIBLA_DEFAULT, type QiblaStyle } from './look'
import { navigate } from '../../../quran/route'
import RAIN from '../../../../../data/sky-rain.json'
import AFTER_RAIN from '../../../../../data/sky-after-rain.json'
import { SkyCard } from './SkyCard'
import { openToday } from '../../daily/Screen'
import { SOURCES_PATH } from '../../sources/place'
import { usePlaceName } from '../../daily/place'
import { creditText, weatherCard } from './weather-credit'
import { watchIdle } from './idle'

/** «المصادر والشكر», where the full credits live (with their Latin names and licences). */
const toSources = () => openToday(SOURCES_PATH)
import './sky-top.css'
import { numberLocale } from '../../../i18n/digits'

const SkyViewer = lazy(() => import('./SkyViewer'))
// decision 410 (Talal, 1 Dec): the reading and the meaning under the rain's lines, outside Arabic, loaded when it rains
const SkyRainSay = lazy(() => import('./SkyRainSay'))
/** The temperature in the reader's digits, rounded, °C (a true minus sign below zero). */
const tempText = (lang: string, c: number) => {
  const n = Math.round(c)
  return (n < 0 ? '\u2212' : '') + new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 0 }).format(Math.abs(n)) + '°'
}

/** No city yet: the sky is Makkah's (the qibla is not drawn). */
export const STAND_IN = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة' }
/** A named span for Web Inspector and the tests. The options form is User Timing 3 (Chrome 78, Safari 14.1); Android 10's
 *  web view (Chrome 74) throws on it, which took the whole page down, so it is tried and dropped quietly there. */
const measure = (name: string, start: number) => {
  try {
    performance.measure(name, { start, end: performance.now() })
  } catch {
    // not measurable in this web view: nothing to draw depends on it
  }
}
/** The window's outline as a polygon in the block's coordinates (a circle, or Zaman's tilted ellipse), rounded to 0.1 px:
 *  the same points for the CSS clip and for the canvases. */
function windowOutline(c: { r: number } | { a: number; b: number; th: number }, CX: number, CY: number): [number, number][] {
  const pts: [number, number][] = []
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2
    const [x, y] = 'r' in c ? [c.r * Math.cos(a), c.r * Math.sin(a)] : [c.a * Math.cos(a) * Math.cos(c.th) - c.b * Math.sin(a) * Math.sin(c.th), c.a * Math.cos(a) * Math.sin(c.th) + c.b * Math.sin(a) * Math.cos(c.th)]
    pts.push([Math.round((x + CX) * 10) / 10, Math.round((y + CY) * 10) / 10])
  }
  return pts
}
/** What a drawn layer keeps of itself: only the inside of the window (as the CSS clip did), or only its fade at the top
 *  and the foot (as the CSS mask did). Kept in the canvas, so the scroll moves still pictures: on Android 10 the CSS
 *  clip and masks were drawn again at each frame of the receding scale (add-on 0072-add141 §4, measured in v10). */
function keepInside(g: CanvasRenderingContext2D, pts: [number, number][]) {
  g.save()
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = '#000'
  g.beginPath()
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
  g.restore()
}
function fadeEnds(g: CanvasRenderingContext2D, x0: number, w: number, h: number, top: number, foot: number) {
  g.save()
  g.globalCompositeOperation = 'destination-in'
  const gr = g.createLinearGradient(0, 0, 0, h)
  gr.addColorStop(0, 'rgba(0,0,0,0)')
  gr.addColorStop(top / h, '#000')
  gr.addColorStop(1 - foot / h, '#000')
  gr.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = gr
  g.fillRect(x0, 0, w, h)
  g.restore()
}
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const BLOCK = { compass: { h: 386, cy: 200 }, zaman: { h: 350, cy: 222 } }
/** The first screen on a small phone (add-on 0072-add141 §2): the next prayer whole above the tab bar, with this room
 *  between them; the sky is drawn smaller to make that room, never under FIT_MIN of its size (0.6 while the next prayer's
 *  line had one row under its name; with the current prayer said there too, add-on 0072-add271 §4, it has two at 360 px,
 *  and on the smallest phone in the rain it ended under the bar). */
const FIT_GAP = 8
const FIT_MIN = 0.55

/** The temperature as a control (weather-credit.ts, D6): a button that opens the weather's card. */
function TempCredit({ style, label, onCard, children, el }: { style: CSSProperties; label: string; onCard: () => void; children: ReactNode; el?: RefObject<HTMLButtonElement | null> }) {
  return (
    <button ref={el} type="button" className="sky-temp is-credit" style={style} aria-label={label} aria-haspopup="dialog" onClick={onCard} data-testid="sky-temp">
      {children}
    </button>
  )
}

export function useSkyPlace() {
  const { place } = useDayLine()
  return place ?? null
}

export default function SkyTop({ instrument, qibla = QIBLA_DEFAULT }: { instrument: Instrument; qibla?: QiblaStyle }) {
  const { lang } = useI18n()
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const sky = useDaySky()
  const placeNow = useSkyPlace()
  // the same place object while the place is the same (the clock's pulse reads it anew every 30 s), so the gestures
  // and their pending tap are not set up again
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const place = useMemo(() => placeNow, [placeNow?.lat, placeNow?.lng, placeNow?.timeZone, placeNow?.name])
  const where = place ?? STAND_IN
  // the place's name in the interface language (1.3.2 item 2.3), for the scene's label
  const placeNameNow = usePlaceName(place)
  const offset = useHijriOffset()
  // the city's weather (add-on 0072-add140 §5): only for a chosen city, from the device first, refreshed in the background
  const [wx, setWx] = useState<WeatherNow | null>(null)
  const [data, setData] = useState<SkyBundle | null>(null)
  const [failed, setFailed] = useState(false)
  const [deep, setDeep] = useState<Catalog | null>(null)
  const [zoom, setZoom] = useState<Zoom>({ k: 1, ox: 0, oy: 0 })
  const [card, setCard] = useState<Card | null>(null)
  const [wide, setWide] = useState(false)
  const [tick, setTick] = useState(0)
  const [W, setW] = useState(390)
  // the scene's scale on the first screen (1 wherever the next prayer already fits under it)
  const [fit, setFit] = useState(1)
  const fitRef = useRef(1)
  fitRef.current = fit
  const box = useRef<HTMLDivElement>(null)
  // Battery (add-on 0072-add148): the drift and twinkle pause while no part of the sky is on screen (scrolled away),
  // and go on from where they were when it comes back, so nothing changes that can be seen. On Android 10 (im29) a
  // running animation kept the web view drawing every frame even with the sky scrolled out: 20 → 12 frames in 20 s and
  // 8 % → 2 % of a core for the app's process. A data attribute, so React's class names are left alone.
  useEffect(() => {
    const el = box.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((list) => {
      const on = list[list.length - 1]?.isIntersecting ?? true
      if (on) delete el.dataset.off
      else el.dataset.off = '1'
    })
    io.observe(el)
    return () => {
      io.disconnect()
      delete el.dataset.off
    }
  }, [])
  // At rest (add-on 0072-add150 §2, on every device): after 30 s with no touch, no key, no scroll, the same pause, in
  // place; the next sign of the reader, or the app coming back, and they go on from there (idle.ts).
  useEffect(() => {
    const el = box.current
    if (!el) return
    const stop = watchIdle((rest) => {
      if (rest) el.dataset.idle = '1'
      else delete el.dataset.idle
    })
    return () => {
      stop()
      delete el.dataset.idle
    }
  }, [])
  const far = useRef<HTMLCanvasElement>(null)
  const win = useRef<HTMLCanvasElement>(null)
  const twk = useRef<HTMLCanvasElement[]>([])
  const lab = useRef<HTMLCanvasElement>(null)
  const frame = useRef<HTMLCanvasElement>(null)
  const near = useRef<HTMLCanvasElement>(null)
  const rainRef = useRef<HTMLCanvasElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const clipEl = useRef<HTMLDivElement>(null)
  const clipRef = useRef('')
  /** The CSS clip on the window while its drawing is moved (set at once, outside React, during a gesture). */
  const cssClip = (on: boolean) => {
    const el = clipEl.current
    if (!el) return
    el.style.clipPath = on ? clipRef.current : ''
    el.style.setProperty('-webkit-clip-path', on ? clipRef.current : '')
  }
  const pad = useRef<HTMLDivElement>(null)
  const hits = useRef<{ hits: Hit[]; moon: { x: number; y: number; r: number } | null }>({ hits: [], moon: null })
  const zref = useRef(zoom)
  zref.current = zoom
  const [labels, setLabels] = useState<ReturnType<typeof drawFrame>>(null)

  const blk = instrument === 'zaman' ? BLOCK.zaman : BLOCK.compass
  const H = blk.h
  // drawn wider by 1/fit, then scaled by fit: the same scene, edge to edge, only smaller
  const Wd = fit < 1 ? Math.round(W / fit) : W
  const Hs = Math.round(H * fit)
  const CX = Wd / 2, CY = blk.cy
  const time: SkyTime = useMemo(() => {
    // the app's six states → the four looks; without a city, the Sun's altitude over the stand-in place
    if (sky.state) return skyTimeOf(sky.state, 0)
    void tick
    const now = new Date()
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: where.timeZone }).format(now))
    return skyTimeOf(null, bodies(now, where).sun.alt, hour >= 12)
  }, [sky.state, tick, where])
  const L = LOOKS[SKY_DIRECTION][time]
  // the pictures this look, hour and weather draw, decoded; the layers wait for them (and keep their last picture meanwhile)
  const want = skyImagesFor(instrument, time, wx?.state, L.photo?.name)
  const wantKey = want.join(' ')
  const [ready, setReady] = useState('')
  useEffect(() => {
    if (!data) return
    let alive = true
    skyImages(data, wantKey.split(' ') as typeof want).then(() => alive && setReady(wantKey), (e) => console.warn('[sky]', e))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, wantKey])
  const drawable = !!data && ready === wantKey

  // the files, once chosen
  useEffect(() => {
    let alive = true
    loadSky().then((d) => alive && setData(d), (e) => {
      console.warn('[sky]', e)
      if (alive) setFailed(true)
    })
    return () => {
      alive = false
    }
  }, [])
  // the width of the column
  useEffect(() => {
    const el = box.current
    if (!el) return
    const set = () => setW(Math.max(320, Math.round(el.clientWidth)))
    set()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(set) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  // the clock: every minute (five with reduced motion), and when the app comes back
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && setTick((n) => n + 1), reduced() ? 300_000 : 60_000)
    const vis = () => document.visibilityState === 'visible' && setTick((n) => n + 1)
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  // the phone's clock over it, in the header's ink (the sky behind the header stays as the page moves)
  useClockOver(L.ink === 'light' ? 'night' : 'paper')
  // the page's sky behind everything, and the header's ink, while the home shows this look
  useEffect(() => {
    const root = document.documentElement
    root.dataset.look = instrument
    root.dataset.lookTime = time
    root.dataset.lookInk = L.ink
    root.style.setProperty('--look-page', `linear-gradient(180deg, ${L.page.map(([a, c]) => `${weatherTone(c, wx?.state)} ${Math.round(a * 100)}%`).join(', ')})`)
    return () => {
      delete root.dataset.look
      delete root.dataset.lookTime
      delete root.dataset.lookInk
      root.style.removeProperty('--look-page')
    }
  }, [instrument, time, L, wx?.state])
  // the weather: read now and at each tick; a fresh answer from Open-Meteo is drawn when it comes
  useEffect(() => {
    // the saved place, chosen from the list or located by the GPS on the user's own tap (the app's place sheet); only
    // its position rounded to 0.1° leaves the device (weather.ts)
    if (!place) return setWx(null)
    const read = () => setWx(weatherNow(place.lat, place.lng, new Date(), () => setWx(weatherNow(place.lat, place.lng))))
    read()
  }, [place, tick])
  // the scroll (add-on 0072-add140 §3): the instrument recedes (smaller, fainter, a little higher) until it is gone, the
  // clouds part and fade; the page's sky stays. With reduced motion, a plain fade.
  const instr = useRef<HTMLDivElement>(null)
  const instrLabels = useRef<HTMLDivElement>(null)
  const tempBox = useRef<HTMLDivElement>(null)
  // the temperature's button (D6): the keyboard's focus comes back to it when its card closes
  const tempBtn = useRef<HTMLButtonElement>(null)
  const cloudsBox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current?.closest('.scroll') as HTMLElement | null
    if (!el) return
    let raf = 0
    const apply = () => {
      raf = 0
      const p = Math.max(0, Math.min(1, el.scrollTop / (H * 0.85)))
      const still = reduced()
      for (const e of [instr.current, instrLabels.current, tempBox.current]) {
        if (!e) continue
        e.style.opacity = String(1 - p)
        e.style.transform = still || p === 0 ? '' : `translateY(${(-p * 48).toFixed(1)}px) scale(${(1 - 0.32 * p).toFixed(3)})`
      }
      if (cloudsBox.current) {
        cloudsBox.current.style.opacity = String(1 - 0.9 * p)
        cloudsBox.current.style.transform = still || p === 0 ? '' : `translateY(${(-p * 26).toFixed(1)}px) scale(${(1 + 0.18 * p).toFixed(3)})`
      }
    }
    const on = () => (raf ||= requestAnimationFrame(apply))
    el.addEventListener('scroll', on, { passive: true })
    apply()
    return () => {
      el.removeEventListener('scroll', on)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [H])
  // the first screen (add-on 0072-add141 §2): where the next prayer would end with the sky at its full size, against the
  // tab bar's top; the sky gives up what is needed. A keyboard that shortens the window does not shrink the sky, and
  // only the page's own sizes change it, not the scroll. (Android's web view starts taller, before its system bars
  // are taken away: the window's height now counts, not the tallest seen.)
  useLayoutEffect(() => {
    const el = box.current
    const sc = el?.closest('.scroll') as HTMLElement | null
    if (!el || !sc) return
    let tall = 0, raf = 0
    const run = () => {
      raf = 0
      const next = sc.querySelector<HTMLElement>('.dt-nextline')
      if (!next) return
      // the window's height, but not a keyboard's shortening of it (while a field is being typed in, the tallest seen)
      const a = document.activeElement as HTMLElement | null
      const typing = !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)
      tall = typing ? Math.max(tall, window.innerHeight) : window.innerHeight
      const nav = document.querySelector<HTMLElement>('.v2-nav')
      // where the bar stands, not where it is drawn now: hidden while the page is read, it is moved off the screen
      // (add-on 0072-add152 §2), and its height and its distance from the foot stay the same
      const fromFoot = nav ? nav.getBoundingClientRect().height + (parseFloat(getComputedStyle(nav).bottom) || 0) : 0
      const limit = tall - fromFoot - FIT_GAP
      const end = next.getBoundingClientRect().bottom + sc.scrollTop + (H - Math.round(H * fitRef.current))
      const f = end > limit ? Math.max(FIT_MIN, Math.floor((1 - (end - limit) / H) * 1000) / 1000) : 1
      if (f !== fitRef.current) setFit(f)
    }
    // what is measured: the next prayer's line, the rain's line and the tab bar, each watched for its size; and the
    // page above the line, for what comes or goes there (in the apps the line itself comes after the sky, once the
    // saved place is read from the device). And the scrolling page itself: when the welcome page leaves, the page
    // starts 20 px lower and is 20 px shorter, with no change inside it (SE 2 simulator, add146: in rain the next
    // prayer then ended 12 px under the tab bar until something else made the sky fit again).
    // `done` once this effect is cleaned up. The fonts' promise can still call `soon` after it (a font was loading when
    // the look changed), and `watch` then observed a line that had come meanwhile (the full sky's rain line) with this
    // disconnected observer: alive again on a live element, it kept this whole sky (its canvases) for as long as the line
    // stayed (add-on 0072-add252 §2; the soak's retainer: the line → the observer → its callback → this effect).
    let done = false
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => soon()) : null
    const seen: Element[] = []
    const watch = () => {
      for (const e of [sc, sc.querySelector('.dt-nextline'), sc.querySelector('.sky-rain-line'), document.querySelector('.v2-nav')])
        if (e && !seen.includes(e)) (seen.push(e), ro?.observe(e))
    }
    const soon = () => {
      if (done) return
      watch()
      raf ||= requestAnimationFrame(run)
    }
    soon()
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(soon) : null
    mo?.observe(sc, { childList: true, subtree: true })
    window.addEventListener('resize', soon)
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts
    if (fonts && fonts.ready) fonts.ready.then(soon, () => {})
    return () => {
      done = true
      ro?.disconnect()
      mo?.disconnect()
      window.removeEventListener('resize', soon)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [H, wx?.state, W])
  // the fainter stars on the first zoom
  useEffect(() => {
    if (zoom.k > 1.6 && !deep) loadDeep().then(setDeep, () => {})
  }, [zoom.k, deep])

  const input = useCallback(
    (z: Zoom): SceneInput => ({
      instrument,
      time,
      direction: SKY_DIRECTION,
      at: new Date(),
      place: where,
      qibla: place ? qiblaBearing(place) : NaN,
      W: Wd,
      H,
      dpr: Math.min(3, window.devicePixelRatio || 1),
      CX,
      CY,
      k: z.k,
      ox: z.ox,
      oy: z.oy,
      cardsTop: H,
      weather: wx?.state,
    }),
    [instrument, time, where, place, Wd, H, CX, CY, wx?.state],
  )

  // the clouds and the frame: once per look, size and time of the sky
  useEffect(() => {
    if (!data || !drawable) return
    const s = input({ k: 1, ox: 0, oy: 0 })
    const prep = (c: HTMLCanvasElement | null, w: number, x0: number, dpr = s.dpr) => {
      if (!c) return null
      c.width = Math.round(w * dpr); c.height = Math.round(H * dpr)
      c.style.width = `${w}px`; c.style.height = `${H}px`; c.style.left = `${x0}px`
      const g = c.getContext('2d')!
      g.setTransform(dpr, 0, 0, dpr, -x0 * dpr, 0)
      return g
    }
    // the clouds are soft photographs: two device pixels per CSS pixel (add-on 0072-add140 E3)
    const cd = Math.min(2, s.dpr)
    const t0 = performance.now()
    const M = 40 // the drift's room on each side
    const gf = prep(far.current, Wd + 2 * M, -M, cd)
    // the light and the clouds fade out at the block's top (70 px) and foot (60 px), so the page's sky has no edge
    if (gf) {
      drawGlow(gf, { ...s, W: Wd + 2 * M })
      drawClouds(gf, data, { ...s, W: Wd + 2 * M }, 'behind')
      fadeEnds(gf, -M, Wd + 2 * M, H, 70, 60)
    }
    const gn = prep(near.current, Wd + 2 * M, -M, cd)
    if (gn) {
      drawClouds(gn, data, { ...s, W: Wd + 2 * M }, 'front')
      fadeEnds(gn, -M, Wd + 2 * M, H, 70, 60)
    }
    const gr = prep(frame.current, Wd, 0)
    if (gr) setLabels(drawFrame(gr, data, s, { qibla: !!place, style: qibla }))
    // the rain: a few fine streaks on a 48 px tile that falls by its own height (light and sparse, add-on 0072-add140 §5)
    const rc = rainRef.current
    if (rc) {
      if (s.weather === 'rain') {
        rc.width = Math.round(Wd * cd); rc.height = Math.round((H + 48) * cd)
        rc.style.width = `${Wd}px`; rc.style.height = `${H + 48}px`
        const g = rc.getContext('2d')!
        g.setTransform(cd, 0, 0, cd, 0, 0)
        const night = s.time === 'night' || s.time === 'maghrib' || s.time === 'fajr'
        g.strokeStyle = night ? 'rgba(210,220,240,0.32)' : 'rgba(90,110,140,0.32)'
        g.lineWidth = 0.8; g.lineCap = 'round'
        for (let ty = 0; ty < H + 48; ty += 48)
          for (let i = 0; i < Math.round(Wd / 26); i++) {
            const x = ((i * 53.7 + 11) % Wd), y = ty + ((i * 29.3) % 48)
            if (y > H - 30) continue
            g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y + 9); g.stroke()
          }
        fadeEnds(g, 0, Wd, H + 48, 90, 70)
      } else rc.width = rc.height = 0
    }
    measure('sky-layers', t0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, drawable, Wd, H, time, instrument, place?.lat, place?.lng, wx?.state, qibla])

  // the window: every minute and after each zoom
  useEffect(() => {
    if (!data || !drawable) return
    const s = input(zoom)
    const { view, Rin } = geometry(data, s)
    const R = ('r' in view.clip ? view.clip.r : Math.max(view.clip.a, view.clip.b)) + 4
    const x0 = CX - R, y0 = CY - R, n = 2 * R
    const setup = (c: HTMLCanvasElement | null | undefined) => {
      if (!c) return null
      c.width = Math.round(n * s.dpr); c.height = Math.round(n * s.dpr)
      c.style.width = `${n}px`; c.style.height = `${n}px`; c.style.left = `${x0}px`; c.style.top = `${y0}px`
      const g = c.getContext('2d')!
      g.setTransform(s.dpr, 0, 0, s.dpr, -x0 * s.dpr, -y0 * s.dpr)
      g.clearRect(x0, y0, n, n)
      return g
    }
    const g = setup(win.current)
    if (!g) return
    const t0 = performance.now()
    const out = drawWindow(g, data, s, deep ?? undefined)
    const outline = windowOutline(view.clip, CX, CY)
    keepInside(g, outline)
    // measurable on a device (Web Inspector or a test): each redraw of the window
    measure('sky-window', t0)
    hits.current = { hits: out.hits, moon: out.moon }
    // where the Moon and the brightest stars are, on the pad (for automation and the page tests; no text is shown)
    const pd = pad.current
    if (pd) {
      const px = CX - R, py = CY - R
      pd.dataset.moon = out.moon ? `${(out.moon.x - px).toFixed(1)},${(out.moon.y - py).toFixed(1)}` : ''
      pd.dataset.stars = out.hits.slice(0, 6).map((h) => `${(h.x - px).toFixed(1)},${(h.y - py).toFixed(1)}`).join(' ')
    }
    // the faint twinkle: the brightest stars' light again, in three groups that breathe out of step
    twk.current.forEach((c, j) => {
      const tg = setup(c)
      if (!tg || L.look.star.alpha <= 0) return
      tg.globalCompositeOperation = 'lighter'
      for (const h of out.hits) {
        if (h.mag > 2.2 || h.i % 3 !== j) continue
        const r = 2.2 + 2.4 * Math.max(0, 2.2 - h.mag)
        const gr = tg.createRadialGradient(h.x, h.y, 0, h.x, h.y, r)
        gr.addColorStop(0, 'rgba(255,250,235,0.55)'); gr.addColorStop(1, 'rgba(255,250,235,0)')
        tg.fillStyle = gr; tg.beginPath(); tg.arc(h.x, h.y, r, 0, Math.PI * 2); tg.fill()
      }
      keepInside(tg, outline)
    })
    // the names: more of them the closer in (none at the compass's own size, where the canvas is not even kept: one layer
    // fewer for the scroll to carry)
    const named = zoom.k > 1.5 && L.look.star.alpha > 0
    if (!named && lab.current) lab.current.width = lab.current.height = 0
    const lg = named ? setup(lab.current) : null
    if (lg) {
      const lim = 0.6 + 1.6 * Math.log2(zoom.k)
      lg.font = `500 11px 'IBM Plex Sans Arabic', sans-serif`
      lg.textBaseline = 'middle'
      lg.lineJoin = 'round'
      const placed: [number, number, number, number][] = []
      for (const h of out.hits) {
        if (h.mag > lim) continue
        const name = starLabel(h.cat, h.i, data.names, lang)
        if (!name) continue
        const w = lg.measureText(name).width
        const x = h.x + 6, y = h.y - 1
        if (placed.some(([a, b, c, d]) => x < c && x + w > a && y - 8 < d && y + 8 > b)) continue
        placed.push([x, y - 8, x + w, y + 8])
        lg.strokeStyle = 'rgba(4,8,24,0.92)'; lg.lineWidth = 3.2; lg.strokeText(name, x, y)
        lg.fillStyle = '#f3e3b8'; lg.fillText(name, x, y)
      }
      keepInside(lg, outline)
    }
    void Rin
    if (inner.current) inner.current.style.transform = ''
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, drawable, zoom, deep, tick, Wd, H, time, instrument, where.lat, where.lng, lang])

  // the gestures
  useEffect(() => {
    const el = pad.current
    if (!el || !data) return
    const centre = () => {
      const { Rin } = geometry(data, input(zref.current))
      return { cx: el.clientWidth / 2, cy: el.clientHeight / 2, r: Rin }
    }
    return attachGestures({
      el,
      centre,
      get: () => zref.current,
      live: (z) => {
        // move what is drawn by a transform (no drawing during the gesture)
        const z0 = zref.current, S = z.k / z0.k
        cssClip(true)
        if (inner.current) inner.current.style.transform = `translate(${z.ox - S * z0.ox}px, ${z.oy - S * z0.oy}px) scale(${S})`
      },
      commit: (z) => {
        setCard(null)
        if (z.k === zref.current.k && z.ox === zref.current.ox && z.oy === zref.current.oy && inner.current) inner.current.style.transform = ''
        cssClip(z.k > 1)
        setZoom(z)
      },
      tap: (x, y) => {
        // the pad's coordinates → the block's
        const R = el.clientWidth / 2
        const bx = CX - R + x, by = CY - R + y
        const m = hits.current.moon
        if (m && Math.hypot(bx - m.x, by - m.y) <= m.r + 12) return setCard(moonCard(new Date(), where, lang, offset))
        let best: Hit | null = null, bs = Infinity
        for (const h of hits.current.hits) {
          const d = Math.hypot(bx - h.x, by - h.y)
          if (d > 18) continue
          const sc = d + 3 * h.mag
          if (sc < bs) (bs = sc), (best = h)
        }
        if (best) setCard(starCard(best.cat, best.i, data.names, data.consInfo, { stars: data.srcStars, names: data.names.source, cons: data.consInfo.source ?? '' }, lang))
        else setCard(null)
      },
      wide: () => setWide(true),
    })
  }, [data, input, CX, CY, where, lang, offset])

  if (failed) return null
  const geo = data ? geometry(data, input(zoom)) : null
  const Rw = geo ? ('r' in geo.view.clip ? geo.view.clip.r : Math.max(geo.view.clip.a, geo.view.clip.b)) + 4 : 136
  // the window's outline as a CSS clip, only while the drawing is moved by a transform (a gesture, or zoomed in): at rest
  // the canvases hold their own clip (keepInside)
  const clip = geo ? `polygon(${windowOutline(geo.view.clip, CX, CY).map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})` : undefined
  clipRef.current = clip ?? ''
  const zoomed = zoom.k > 1
  const placeName = (place ? placeNameNow : STAND_IN.name) ?? ''
  return (
    <>
      <section ref={box} className={`sky-top is-${instrument} t-${time} ink-${L.ink}${reduced() ? ' is-still' : ''}${wx ? ` wx-${wx.state}` : ''}`} style={{ height: Hs }} aria-label={fill(t.scene, { place: placeName })} data-testid="sky-top" data-time={time} data-weather={wx?.state ?? ''}>
        <div className="sky-fit" style={fit < 1 ? { width: Wd, height: H, transform: `scale(${fit})` } : undefined} data-fit={fit}>
          <div ref={cloudsBox} className="sky-clouds sky-clouds-far" aria-hidden="true">
            <canvas ref={far} className="sky-far" />
          </div>
          <div ref={instr} className="sky-instr" style={{ transformOrigin: `${CX}px ${CY}px` }}>
            <div ref={clipEl} className="sky-clip" style={zoomed ? { clipPath: clip, WebkitClipPath: clip } : undefined} aria-hidden="true">
              <div ref={inner} className="sky-inner" style={{ transformOrigin: `${CX}px ${CY}px` }}>
                <canvas ref={win} className="sky-win" />
                {[0, 1, 2].map((j) => (
                  <canvas key={j} ref={(c) => void (c && (twk.current[j] = c))} className={`sky-twinkle tw-${j}`} />
                ))}
                <canvas ref={lab} className="sky-labels" />
              </div>
            </div>
            <canvas ref={frame} className="sky-frame" aria-hidden="true" />
            <div ref={pad} className="sky-pad" style={{ left: CX - Rw, top: CY - Rw, width: 2 * Rw, height: 2 * Rw }} tabIndex={0} role="application" aria-label={fill(t.scene, { place: placeName })} data-testid="sky-pad" />
          </div>
          <div className="sky-clouds sky-clouds-near" aria-hidden="true">
            <canvas ref={near} className="sky-near" />
            <canvas ref={rainRef} className="sky-rain" />
          </div>
          {/* the direction marks above the near clouds (their bands must not be veiled), receding with the instrument */}
          <div ref={instrLabels} className="sky-instr sky-instr-labels" style={{ transformOrigin: `${CX}px ${CY}px` }}>
            {labels && (
              <Marks pts={labels} t={t} lc={L.ring.label} lb={L.band ?? 'rgba(9,22,64,0.9)'} style={qibla} />
            )}
          </div>
        </div>
        {wx?.temp != null && (
          // the temperature now (Talal's correction of v7): one small quiet number at the top of the sky by the
          // instrument, °C, on its own soft band; nothing at all without a weather answer. Outside the scaled scene (it
          // keeps its size on a small phone), receding with the instrument.
          <div ref={tempBox} className="sky-instr sky-instr-temp" style={{ transformOrigin: `${W / 2}px ${Math.round(CY * fit)}px` }}>
            {/* Open-Meteo's credit (D6, approved: in every build): the same number on the same band, a control; its name
                says the source, and a tap opens the weather's card */}
            <TempCredit style={{ ['--lc' as string]: L.ring.label, ['--lb' as string]: L.band ?? 'rgba(9,22,64,0.9)' }} label={fill(creditText(lang).tempFrom, { n: tempText(lang, wx.temp), name: creditText(lang).name })} onCard={() => wx.temp != null && setCard(weatherCard(wx, tempText(lang, wx.temp), lang))} el={tempBtn}>
              <bdi dir="ltr" aria-hidden="true">{tempText(lang, wx.temp)}</bdi>
            </TempCredit>
          </div>
        )}
        {zoomed && (
          <div className="sky-tools">
            <button type="button" className="sky-btn" onClick={() => setZoom({ k: 1, ox: 0, oy: 0 })} data-testid="sky-reset">
              {t.reset}
            </button>
            <button type="button" className="sky-btn" onClick={() => setWide(true)} data-testid="sky-wide">
              {t.wholeSky}
            </button>
          </div>
        )}
        {card && <SkyCard card={card} close={t.close} source={t.source} allSources={t.allSources} onSources={toSources} onClose={() => {
          setCard(null)
          if (card.kind === 'weather') tempBtn.current?.focus({ preventScroll: true })
        }} />}
        {!place && data && <p className="sky-standin">{t.standIn}</p>}
        {wide && data && (
          <Suspense fallback={null}>
            <SkyViewer data={data} deep={deep} time={time} place={where} lang={lang} offset={offset} onClose={() => setWide(false)} />
          </Suspense>
        )}
      </section>
      {wx?.state === 'rain' && (
        // the rain's supplication: HadeethEnc 65527 as our data holds it (data/sky-rain.json), its grade and takhrij; the
        // hadith's own page on a tap
        <a className="sky-rain-line" href={`/hadith/${RAIN.id}`} onClick={(e) => (e.preventDefault(), navigate(`/hadith/${RAIN.id}`))} data-testid="sky-rain-line" lang="ar" dir="rtl">
          <span className="sky-rain-text">{RAIN.hadeeth}</span>
          <span className="sky-rain-ref">
            {RAIN.grade} · {RAIN.attribution}
          </span>
        </a>
      )}
      {wx?.state === 'rain' && lang !== 'ar' && (
        <Suspense fallback={null}>
          <SkyRainSay when="rain" />
        </Suspense>
      )}
      {wx && wx.state !== 'rain' && wx.afterRain && (
        // after the rain (the Sharia review, add-on 0072-add155 §2.3; Talal, 0072-add156 §1.4): the believer's words in
        // HadeethEnc 65010 as our data holds them (data/sky-after-rain.json), its grade and takhrij; the whole hadith,
        // «من قال مُطرنا بنوء كذا…» with them, on a tap
        <a className="sky-rain-line" href={`/hadith/${AFTER_RAIN.id}`} onClick={(e) => (e.preventDefault(), navigate(`/hadith/${AFTER_RAIN.id}`))} data-testid="sky-after-rain-line" lang="ar" dir="rtl">
          <span className="sky-rain-text">«{AFTER_RAIN.words}»</span>
          <span className="sky-rain-ref">
            {AFTER_RAIN.grade} · {AFTER_RAIN.attribution}
          </span>
        </a>
      )}
      {wx && wx.state !== 'rain' && wx.afterRain && lang !== 'ar' && (
        <Suspense fallback={null}>
          <SkyRainSay when="after" />
        </Suspense>
      )}
    </>
  )
}
