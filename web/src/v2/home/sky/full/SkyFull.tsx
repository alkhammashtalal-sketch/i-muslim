// «السماء» and «النجوم» at the top of the home (add-ons 0072-add220 §4, add221 §2, add223).
// - The sky behind everything up to the page's top, under the header (portalled into .column, moved with the scroll);
//   the date block over it in the page's flow, centred, in add220's fonts and sizes, on the veil (build.py's .scrim).
// - «السماء»: by day the hour's photographed sky, the real cloud layers drifting at 2.5 px/s at most, the NASA Moon lit
//   from the Sun; at night the real sky on a flat horizon (stars to 5.5 with their colours, the band, the air's
//   extinction, the hills), stars and the Moon to tap, pinch to zoom; the qibla on the horizon; the Sun half under the
//   horizon at Maghrib with its pill; the weather's eight skies from weather.ts; rain's streaks and the drops on the
//   glass; thunder's flash.
// - «السماء المرسومة» (the earlier drawn sky, add226 §1) was removed by Talal's word of 16 December (sky/look.ts).
// - The scroll (add-on 0072-add247 §2.1, Talal: «فيه رعشة … ما في تحرك سموث»): the sky lives inside the page's scrolling
//   column, which reaches up under the header, so the web view's own scrolling carries it with the cards, on the
//   compositor, in the same frame. No script moves it any more (it used to follow the scroll event a frame or two late:
//   the shake). As a line of the date block slides under the header it fades (opacity only, in requestAnimationFrame,
//   from positions measured on resize, never on scroll), and a cap of the page's colour fades in behind the header
//   when the sky has passed, so nothing is cut at the header's edge.
// - Calm (CLAUDE.md §11): motion only on screen and in front, 30 fps at most; a still frame with reduced motion, in low
//   power (the app at rest, idle.ts) and without WebGL2 for the glass.
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { langMeta, numberLocale, useI18n } from '../../../../i18n'
import { clockOver } from '../../../../native/status-bar'
import { safeTop } from '../../../../native/safe-top'
import { qiblaBearing } from '../../../../daily/qibla'
import { useHijriOffset } from '../../../daily/hijri-offset'
import { useDayLine, useDaySky } from '../../../daily/day-clock'
import { PlaceSheet, usePlace, usePlaceName } from '../../../daily/place'
import { TODAY } from '../../../daily/strings-today'
import { countSepOf } from '../../../../i18n/digits'
import { courtLine } from '../../../daily/court-line'
import { timeOf } from '../../../daily/format'
import { PUSH_TEXT } from '../../../../daily/notify-text'
import { useEids } from '../../../../occasions/eid-store'
import { cardHijri, occasionWhen } from '../../occasions'
import { Star8 } from '../../mihrab/Star8'
import { CLOCK_LINE } from '../../mihrab/under-clock'
import { HOME } from '../../strings'
import { hadithPath, navigate } from '../../../../quran/route'
import { bodies } from '../engine/astro'
import { drawMilkyWay, drawMoon, drawStars, projectDate, type Hit } from '../engine/draw'
import { DAY_MOON_LOOK, NIGHT_LOOK, bolt, drawFullClouds, drawOpenDay, drawWisps, drawNightAir, drawPhoto, drawSun, drawTone, fullView, streakTile, type FullTime } from '../engine/full'
import { groundAt, lightsOf, type Lights } from '../clock-ground'
import { drawHorizon, drawsHorizon, horizonTop } from '../engine/horizon'
import { fullPictures, loadFull, loadMilkyWay, type FullBundle, type FullPicture } from '../engine/load'
import { attachGestures, type Zoom } from '../gestures'
import { moonCard, starCard, type Card } from '../info'
import { SkyCard } from '../SkyCard'
import { SKY_TEXT, fill } from '../strings'
import { DARK_INK, skyWeatherOf, weatherNow, type WeatherNow } from '../weather'
import { creditText } from '../weather-credit'
import { dustNow } from '../dust'
import { watchIdle } from '../idle'
import QiblaGem from '../QiblaGem'
import type { QiblaStyle } from '../look'
import { openToday } from '../../../daily/Screen'
import { SOURCES_PATH } from '../../../sources/place'
import RAIN from '../../../../../../data/sky-rain.json'
import AFTER_RAIN from '../../../../../../data/sky-after-rain.json'
import { startGlass, type Glass } from './glass'
import { reducedMotion, useOnline, useStill } from './states'
import { capOf, fadeOf, fullTimeOf, maghribPill, moves, nextFlashIn, openDay, photoOf, picturesOf } from './model'
// the cards a tap opens and the rain's line are the instruments' own (sky-top.css), then the full sky's
import '../sky-top.css'
import './sky-full.css'

// the viewer's own chunk: loaded when its pill is pressed, never with the home (budget-0072-add160)
const SkyWhole = lazy(() => import('../viewer/SkyWhole'))
// decision 410 (Talal, 1 Dec): the reading and the meaning under the rain's lines, outside Arabic, loaded when it rains
const SkyRainSay = lazy(() => import('../SkyRainSay'))

/** What fades as it slides under the header: the date block's lines and the marks over the sky. */
const FADED = '.sf-date > *, .sf-moon-tap, .sf-qgem-btn, .sf-line, .sf-open-viewer'
export const STAND_IN = { lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', name: 'مكة المكرمة' }
const toSources = () => openToday(SOURCES_PATH)
/** How far the sky runs under the cards, fading into the page (build.py's sky of 560 px from the page's top). */
const TAIL = 140
/** The band's gain on the home's night (decision 265 (أ) §2): the Night board's band, brighter than render.py's 0.55
 *  because the board shows it at 100° of view where the home shows the whole sky to the zenith. */
const HOME_BAND_GAIN = 0.85

const tempText = (lang: string, c: number) => {
  const n = Math.round(c)
  return (n < 0 ? '−' : '') + new Intl.NumberFormat(numberLocale(lang), { maximumFractionDigits: 0 }).format(Math.abs(n)) + '°'
}

/** `viewer`: the look «النجوم» (release 1.3.1): the same sky, with the pill that opens the full sky viewer. */
export default function SkyFull({ qibla, viewer = false }: { qibla: QiblaStyle; viewer?: boolean }) {
  // the one look this draws (data-look, .is-sky): «السماء المرسومة» was its other, removed on 16 December
  const look = 'sky' as 'sky'
  const { lang } = useI18n()
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  const dir = langMeta(lang).dir
  const east: 1 | -1 = dir === 'rtl' ? 1 : -1
  const daySky = useDaySky()
  const line = useDayLine()
  const [savedPlace, setPlace] = usePlace()
  const placeNow = line.place ?? savedPlace
  // the same object while the place is the same (the clock's pulse reads it anew every 30 s), so the gestures and their
  // pending tap are not set up again
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const place = useMemo(() => placeNow, [placeNow?.lat, placeNow?.lng, placeNow?.timeZone, placeNow?.name])
  const where = place ?? STAND_IN
  const placeName = usePlaceName(place)
  const offset = useHijriOffset()
  const eids = useEids()
  const online = useOnline()
  const still = useStill()
  const [sheet, setSheet] = useState(false)
  const [whole, setWhole] = useState(false)
  const pillRef = useRef<HTMLButtonElement>(null)
  const [tick, setTick] = useState(0)
  const [card, setCard] = useState<Card | null>(null)

  // the clock: every minute (five with reduced motion), and when the app comes back
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && setTick((n) => n + 1), reducedMotion() ? 300_000 : 60_000)
    const vis = () => document.visibilityState === 'visible' && setTick((n) => n + 1)
    document.addEventListener('visibilitychange', vis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  const now = useMemo(() => new Date(), [tick, daySky.state]) // eslint-disable-line react-hooks/exhaustive-deps

  // the weather (weather.ts as it is: Open-Meteo, once an hour, only for a chosen city)
  const [wxNow, setWxNow] = useState<WeatherNow | null>(null)
  const [dusty, setDusty] = useState(false)
  useEffect(() => {
    if (!place) return setWxNow(null)
    setWxNow(weatherNow(place.lat, place.lng, new Date(), () => setWxNow(weatherNow(place.lat, place.lng))))
    setDusty(dustNow(place.lat, place.lng, () => setDusty(dustNow(place.lat, place.lng))))
  }, [place?.lat, place?.lng, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const wx = skyWeatherOf(wxNow, dusty)
  const wet = wx === 'rain' || wx === 'thunder'

  const time: FullTime = useMemo(() => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: where.timeZone }).format(now))
    return fullTimeOf(daySky.state, bodies(now, where).sun.alt, hour >= 12)
  }, [daySky.state, now, where])
  const night = time === 'night'
  const dark = look === 'sky' && !night && time !== 'maghrib' && time !== 'fajr' && !!wx && DARK_INK.has(wx)
  const ink = dark ? 'dark' : 'light'

  // ---- where things are: the section's top in the column (the header's height), its height, the column's width
  const section = useRef<HTMLElement>(null)
  const [geo, setGeo] = useState({ top: 72, h: 360, W: 390, date: 340, under: 0 })
  // where each faded line and the section's foot sit in the scrolling column (measured here, read by the scroll)
  const fades = useRef<{ el: HTMLElement; top: number; h: number }[]>([])
  const foot = useRef(0)
  const under = useRef(0)
  const remeasure = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const el = section.current
    const col = el?.closest('.column') as HTMLElement | null
    const sc = el?.closest('.scroll') as HTMLElement | null
    if (!el || !col) return
    const measure = () => {
      const colTop = col.getBoundingClientRect().top
      const st = sc?.scrollTop ?? 0
      // the column's natural top (the header's foot): where it is now, plus what it was raised by
      const u = sc ? Math.max(0, Math.round(sc.getBoundingClientRect().top - colTop + under.current)) : 0
      if (sc && u !== under.current) {
        under.current = u
        sc.style.setProperty('--sf-under', `${u}px`)
      }
      if (sc && !sc.classList.contains('sf-under')) {
        sc.style.setProperty('--sf-pad', getComputedStyle(sc).paddingTop)
        sc.classList.add('sf-under')
      }
      const scTop = sc ? sc.getBoundingClientRect().top : colTop
      const top = Math.round(el.getBoundingClientRect().top - colTop + st)
      const date = Math.round(el.querySelector<HTMLElement>('.sf-date')?.offsetHeight ?? el.offsetHeight)
      const next = { top, h: Math.round(el.offsetHeight), W: Math.round(col.clientWidth), date, under: u }
      setGeo((g) => (g.top === next.top && g.h === next.h && g.W === next.W && g.date === next.date && g.under === next.under ? g : next))
      foot.current = el.getBoundingClientRect().bottom - scTop + st
      fades.current = [...el.querySelectorAll<HTMLElement>(FADED)].map((f) => {
        const r = f.getBoundingClientRect()
        return { el: f, top: r.top - scTop + st, h: r.height }
      })
      sc?.dispatchEvent(new Event('sf-measured'))
    }
    measure()
    remeasure.current = measure
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    ro?.observe(col)
    const head = col.querySelector<HTMLElement>(':scope > header')
    if (head) ro?.observe(head)
    if (sc) ro?.observe(sc)
    window.addEventListener('resize', measure)
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts
    fonts?.ready?.then(measure, () => {})
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      sc?.classList.remove('sf-under')
      sc?.style.removeProperty('--sf-under')
      sc?.style.removeProperty('--sf-pad')
      under.current = 0
    }
  }, [])
  const W = geo.W
  const H = geo.top + geo.h + TAIL
  const hz = geo.top + geo.h - 22

  // ---- the page around it: the night page (add223 NightHome), the header's ink, the look's name for the CSS
  useEffect(() => {
    const root = document.documentElement
    root.dataset.look = look
    root.dataset.lookTime = time
    root.dataset.lookInk = ink
    if (look === 'sky' && night) root.dataset.lookNight = ''
    else delete root.dataset.lookNight
    if (wet) root.dataset.lookWet = ''
    else delete root.dataset.lookWet
    return () => {
      for (const k of ['look', 'lookTime', 'lookInk', 'lookNight', 'lookWet']) delete root.dataset[k]
    }
  }, [look, time, ink, night, wet])

  // ---- the sky's layers live in the scrolling column (raised under the header), behind its content: the web view
  //      scrolls them with the page (add247 §2.1). The cap behind the header lives in the column.
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [capHost, setCapHost] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    setHost((section.current?.closest('.scroll') as HTMLElement | null) ?? null)
    setCapHost((section.current?.closest('.column') as HTMLElement | null) ?? null)
  }, [])
  const back = useRef<HTMLDivElement>(null)
  // the phone's clock: over the sky in the ink that reads on the drawing itself, where the page has brought it (clock-ground.ts;
  // the header's ink until it is drawn), and over the cap once it is in, as the header's own words (sky-full.css
  // [data-look-capped])
  const clock = useRef<ReturnType<typeof clockOver> | null>(null)
  const lights = useRef<Lights>([])
  const clockAt = useRef({ sky: ink, night, y: 0, line: 0, capped: false })
  const sayClock = useCallback((now: Partial<typeof clockAt.current>) => {
    const u = Object.assign(clockAt.current, now)
    const day = u.capped ? 'paper' : (groundAt(lights.current, u.y + u.line) ?? (u.sky === 'light' ? 'night' : 'paper'))
    clock.current?.to(u.night ? 'night' : day)
  }, [])
  useEffect(() => {
    const c = (clock.current = clockOver('night'))
    return c.drop
  }, [])
  useEffect(() => sayClock({ sky: ink, night }), [ink, night, sayClock])
  const cap = useRef<HTMLDivElement>(null)
  const above = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sc = section.current?.closest('.scroll') as HTMLElement | null
    if (!sc) return
    const root = document.documentElement
    root.dataset.lookUnder = ''
    let raf = 0
    let capped = false
    let moved = false
    const last = new Map<HTMLElement, string>()
    const set = (el: HTMLElement, o: number, whole = '') => {
      const v = o >= 0.995 ? whole : o.toFixed(2)
      if (last.get(el) === v) return
      last.set(el, v)
      el.style.opacity = v
    }
    // opacity only, from positions measured on resize: no layout is read or written here
    const apply = () => {
      raf = 0
      const st = sc.scrollTop, u = under.current
      // the faded lines take their own layers only once the page has moved: at rest at the top the date block is drawn
      // exactly as before (the first-screen lock compares its pixels)
      if (st > 0 !== moved) {
        moved = st > 0
        if (moved) root.dataset.lookMoved = ''
        else delete root.dataset.lookMoved
      }
      for (const f of fades.current) set(f.el, fadeOf(f.top - st - u, f.h))
      const c = capOf(st + u - foot.current)
      if (cap.current) set(cap.current, c, '1')
      if (c >= 0.5 !== capped) {
        capped = c >= 0.5
        if (capped) root.dataset.lookCapped = ''
        else delete root.dataset.lookCapped
      }
      sayClock({ y: st, capped })
    }
    const on = () => (raf ||= requestAnimationFrame(apply))
    sc.addEventListener('scroll', on, { passive: true })
    sc.addEventListener('sf-measured', on)
    apply()
    return () => {
      sc.removeEventListener('scroll', on)
      sc.removeEventListener('sf-measured', on)
      if (raf) cancelAnimationFrame(raf)
      for (const f of fades.current) f.el.style.opacity = ''
      delete root.dataset.lookUnder
      delete root.dataset.lookCapped
      delete root.dataset.lookMoved
    }
  }, [host])
  // on screen and in front: motion runs only then (add220 §4), and the glass stops off screen
  const [onScreen, setOnScreen] = useState(true)
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    const el = section.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((l) => setOnScreen(l[l.length - 1]?.isIntersecting ?? true))
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => watchIdle(setIdle), [])
  const [front, setFront] = useState(() => typeof document === 'undefined' || document.visibilityState === 'visible')
  useEffect(() => {
    const v = () => setFront(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', v)
    return () => document.removeEventListener('visibilitychange', v)
  }, [])
  const moving = moves({ onScreen, front, idle, still })

  // ---- the files
  const [data, setData] = useState<FullBundle | null>(null)
  useEffect(() => {
    if (look !== 'sky') return
    let alive = true
    loadFull().then((d) => alive && setData(d), (e) => console.warn('[sky]', e))
    return () => {
      alive = false
    }
  }, [look])
  const want = useMemo(() => {
    if (look !== 'sky') return [] as FullPicture[]
    return picturesOf(time, wx)
  }, [look, time, wx])
  const [pics, setPics] = useState<{ key: string; p: Partial<Record<FullPicture, CanvasImageSource & { width: number; height: number }>> } | null>(null)
  useEffect(() => {
    if (look !== 'sky') return
    let alive = true
    const key = want.join(' ')
    fullPictures(want).then((p) => alive && setPics({ key, p }), (e) => console.warn('[sky]', e))
    return () => {
      alive = false
    }
  }, [want, look])
  const [mw, setMw] = useState<Awaited<ReturnType<typeof loadMilkyWay>> | null>(null)
  useEffect(() => {
    if (look === 'sky' && night && !mw) loadMilkyWay().then(setMw, () => {})
  }, [look, night, mw])
  const ready = look === 'sky' && !!data && !!pics && pics.key === want.join(' ') && (!night || !!mw)

  // ---- the drawing
  const base = useRef<HTMLCanvasElement>(null)
  const far = useRef<HTMLCanvasElement>(null)
  const near = useRef<HTMLCanvasElement>(null)
  const rainFar = useRef<HTMLCanvasElement>(null)
  const rainNear = useRef<HTMLCanvasElement>(null)
  const glassEl = useRef<HTMLDivElement>(null)
  const flashEl = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState<Zoom>({ k: 1, ox: 0, oy: 0 })
  const zref = useRef(zoom)
  zref.current = zoom
  const hits = useRef<{ hits: Hit[]; moon: { x: number; y: number; r: number } | null }>({ hits: [], moon: null })
  const [marks, setMarks] = useState<{ moon: { x: number; y: number; r: number } | null; qibla: { x: number; y: number } | null; sun: boolean }>({ moon: null, qibla: null, sun: false })
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1)

  useEffect(() => {
    if (!ready || !base.current) return
    const prep = (c: HTMLCanvasElement | null, w = W, h = H, k = dpr) => {
      if (!c) return null
      c.width = Math.round(w * k)
      c.height = Math.round(h * k)
      c.style.width = `${w}px`
      c.style.height = `${h}px`
      const g = c.getContext('2d')!
      g.setTransform(k, 0, 0, k, 0, 0)
      g.clearRect(0, 0, w, h)
      return g
    }
    const t0 = performance.now()
    const g = prep(base.current)!
    const { view, b } = fullView({ W, H, hz, at: now, place: where, time, east, k: zoom.k, ox: zoom.ox, oy: zoom.oy, qibla: place ? qiblaBearing(place) : NaN })
    let starHits: Hit[] = []
    let moon: { x: number; y: number; r: number } | null = null
    const P = pics!.p
    const open = openDay(time, wx)
    if (night) {
      const dim = wet ? 0.7 : wx === 'cloudy' ? 0.85 : 1
      drawNightAir(g, view, W, H, dim)
      const veiled = wet ? 0 : wx === 'cloudy' ? 0.3 : wx === 'fog' ? 0.25 : 1
      if (veiled > 0) {
        drawMilkyWay(g, view, mw!, { ...NIGHT_LOOK, mw: { ...NIGHT_LOOK.mw, gain: HOME_BAND_GAIN, alpha: veiled } }, 0.75)
        starHits = drawStars(g, view, data!.stars, { ...NIGHT_LOOK, star: { ...NIGHT_LOOK.star, alpha: veiled } })
      }
      moon = drawMoon(g, view, data!.moonTex, b, 30, dpr, NIGHT_LOOK)
    } else {
      const ph = photoOf(time, wx)
      const im = ph ? P[ph] : undefined
      if (open) drawOpenDay(g, W, H, east)
      else if (im) drawPhoto(g, im, W, H)
      drawTone(g, W, H, wx, false)
      if (time === 'asr' && !wet) {
        // Asr's warm light low in the west (build.py's .light-asr)
        const x = east === 1 ? W * 0.08 : W * 0.92
        const gr = g.createRadialGradient(x, H * 0.62, 0, x, H * 0.62, 260)
        gr.addColorStop(0, 'rgba(240,176,100,0.32)')
        gr.addColorStop(1, 'rgba(240,176,100,0)')
        g.fillStyle = gr
        g.fillRect(0, 0, W, H)
      }
      if (!wet && wx !== 'fog' && wx !== 'dust' && b.moon.alt > 0) moon = drawMoon(g, view, data!.moonTex, b, 30, dpr, DAY_MOON_LOOK)
    }
    // the Sun at Maghrib (add223 «Ideas»): at its computed place, half under the horizon at the moment itself
    let sun = false
    if (time === 'maghrib' || (time === 'fajr' && b.sun.alt > -2)) {
      const p = projectDate(view, b.sun.ra, b.sun.dec)
      if (p && p[2] > -2 && p[0] > -40 && p[0] < W + 40 && !wet) (drawSun(g, p[0], p[1], 17), (sun = true))
    }
    // the land (add247 §2.2): the real skyline (engine/horizon.ts), its colour by the hour and the weather
    if (drawsHorizon(time)) drawHorizon(g, W, H, hz, time, wx)
    if (night && wx === 'fog') drawTone(g, W, H, 'fog', true)
    // the sky's top colour, for the strip over it when the page is pulled down past its top
    try {
      const d = g.getImageData(Math.round((W / 2) * dpr), 0, 1, 1).data
      above.current?.style.setProperty('--sf-top', `rgb(${d[0]},${d[1]},${d[2]})`)
    } catch {
      // a tainted or lost canvas: the CSS default stays
    }
    hits.current = { hits: starHits, moon }
    // where the brightest stars are, on the pad (for automation and the page tests; no text is shown)
    if (pad.current) pad.current.dataset.stars = starHits.slice(0, 16).map((h) => `${h.x.toFixed(1)},${(h.y - geo.top).toFixed(1)}`).join(' ')
    // the clouds: far behind and near in front, each drawn once and drifted by CSS
    const kl = P[night ? 'cloud-kl-night' : 'cloud-kl-day'], rg = P[night ? 'cloud-rg-night' : 'cloud-rg-day']
    const M = 40
    const gf = prep(far.current, W + 2 * M, H, Math.min(2, dpr))
    const gn = prep(near.current, W + 2 * M, H, Math.min(2, dpr))
    const alto = P['cloud-alto'], wisp = P['cloud-wisp']
    if (open && alto && wisp && gf && gn) {
      gf.translate(M, 0)
      gn.translate(M, 0)
      drawWisps(gf, alto, wisp, W, wx === 'partly', 'behind', east)
      drawWisps(gn, alto, wisp, W, wx === 'partly', 'front', east)
    } else if (kl && rg && gf && gn) {
      gf.translate(M, 0)
      gn.translate(M, 0)
      drawFullClouds(gf, kl, rg, W, H, dpr, wx, night, 'behind', hz - 30)
      drawFullClouds(gn, kl, rg, W, H, dpr, wx, night, 'front', hz - 30)
    }
    // the qibla on the horizon (add223 NightHome), at night, with a chosen city, when it falls inside the view
    let q: { x: number; y: number } | null = null
    if (night && place && zoom.k === 1) {
      const dAz = ((((qiblaBearing(place) - (view.az0 ?? 180)) % 360) + 540) % 360) - 180
      const x = W / 2 - east * view.scale * dAz * (Math.PI / 180)
      if (x > 28 && x < W - 28) q = { x, y: horizonTop(W, hz, x) }
    }
    setMarks({ moon, qibla: q, sun })
    // what the phone's clock stands on, down to where the cap comes in (at night it is dark all the way)
    const over = back.current?.querySelectorAll<HTMLElement>('.sf-veil, .sf-fade')
    lights.current = night ? [] : lightsOf([{ canvas: base.current }, { canvas: far.current, x: M }, { canvas: near.current, x: M }], [...(over ?? [])], W, H)
    sayClock({ line: lights.current.length ? safeTop() * CLOCK_LINE : 0 })
    try {
      performance.measure('sky-full', { start: t0, end: performance.now() })
    } catch {
      // not measurable in this web view
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, W, H, hz, now, time, wx, east, zoom, where.lat, where.lng, place?.lat, place?.lng, dpr])

  // ---- rain: two layers of streaks (a tile twice, falling by one tile with steps: 30 fps), and the glass
  useEffect(() => {
    if (look !== 'sky' || !wet) return
    const tile = (c: HTMLCanvasElement | null, o: Parameters<typeof streakTile>[3]) => {
      if (!c) return
      const t = streakTile(W, H, Math.min(2, dpr), o)
      c.width = t.width
      c.height = t.height * 2
      c.style.width = `${W}px`
      c.style.height = `${H * 2}px`
      const g = c.getContext('2d')!
      g.drawImage(t, 0, 0)
      g.drawImage(t, 0, t.height)
    }
    const light: [number, number, number] = night ? [210, 220, 240] : [235, 240, 250]
    tile(rainFar.current, { n: 300, seed: 5, len: [16, 36], alpha: [0.18, 0.34], width: 0.8, rgb: light })
    tile(rainNear.current, { n: 140, seed: 3, len: [34, 72], alpha: [0.3, 0.55], width: 1.3, rgb: light })
  }, [look, wet, W, H, dpr, night])
  const glass = useRef<Glass | null>(null)
  const [glassOn, setGlassOn] = useState(false)
  useEffect(() => {
    if (look !== 'sky' || !wet || still || !ready || !base.current || !glassEl.current) return
    let alive = true
    startGlass(glassEl.current, base.current, W, H).then((gl) => {
      if (!alive) return gl?.destroy()
      glass.current = gl
      setGlassOn(!!gl)
    })
    return () => {
      alive = false
      glass.current?.destroy()
      glass.current = null
      setGlassOn(false)
    }
    // the sky behind the glass is the base canvas as drawn now; a new hour or size starts it again
  }, [look, wet, still, ready, W, H, time]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => glass.current?.run(moving && glassOn), [moving, glassOn])

  // ---- thunder (codes 95–99): one short flash at most every 8 s, never three in a second (WCAG 2.3.1), none still
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (look !== 'sky' || wx !== 'thunder' || !moving) return
    const c = flashEl.current
    if (c) {
      const g = (c.width = Math.round(W * dpr), (c.height = Math.round(H * dpr)), c.getContext('2d')!)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const x0 = east === 1 ? W * 0.78 : W * 0.22
      g.lineCap = 'round'
      for (const [w, col] of [[7, 'rgba(170,160,255,0.35)'], [2, 'rgba(255,255,255,0.95)']] as const) {
        g.strokeStyle = col
        g.lineWidth = w
        g.beginPath()
        for (const [a, b2, c2, d] of bolt(11, x0, hz * 0.45, x0 - 40, hz)) (g.moveTo(a, b2), g.lineTo(c2, d))
        g.stroke()
      }
    }
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      timer = setTimeout(() => {
        setFlash(true)
        setTimeout(() => setFlash(false), 220)
        next()
      }, nextFlashIn(Math.random()))
    }
    next()
    return () => {
      clearTimeout(timer)
      setFlash(false)
    }
  }, [look, wx, moving, W, H, hz, dpr, east])

  // ---- taps and pinch on the sky (night: stars and the Moon; day: the Moon)
  const pad = useRef<HTMLDivElement>(null)
  const [inner, setInner] = useState('')
  useEffect(() => {
    const el = pad.current
    if (!el || look !== 'sky' || !data) return
    return attachGestures({
      el,
      centre: () => ({ cx: el.clientWidth / 2, cy: el.clientHeight / 2, r: el.clientWidth / 2 }),
      get: () => zref.current,
      live: (z) => {
        const z0 = zref.current, S = z.k / z0.k
        if (night) setInner(`translate(${z.ox - S * z0.ox}px, ${z.oy - S * z0.oy}px) scale(${S})`)
      },
      commit: (z) => {
        setInner('')
        setCard(null)
        if (night) setZoom(z)
      },
      tap: (x, y) => {
        // the pad's coordinates → the sky's (the pad starts at the section's top)
        const bx = x + (el.getBoundingClientRect().left - (back.current?.getBoundingClientRect().left ?? 0)), by = y + geo.top
        glass.current?.wipe(bx, by)
        const m = hits.current.moon
        if (m && Math.hypot(bx - m.x, by - m.y) <= m.r + 14) return setCard(moonCard(new Date(), where, lang, offset))
        let best: Hit | null = null, bs = Infinity
        for (const h of hits.current.hits) {
          const d = Math.hypot(bx - h.x, by - h.y)
          if (d > 18) continue
          const s = d + 3 * h.mag
          if (s < bs) (bs = s), (best = h)
        }
        if (best) setCard(starCard(best.cat, best.i, data.names, data.consInfo, { stars: data.srcStars, names: data.names.source, cons: data.consInfo.source ?? '' }, lang))
        else setCard(null)
      },
      wide: () => setZoom({ k: 1, ox: 0, oy: 0 }),
    })
  }, [data, look, night, geo.top, where, lang, offset])
  // a swipe across the glass wipes it too
  const onMove = useCallback(
    (e: React.PointerEvent) => {
      if (!glass.current || e.buttons === 0) return
      const r = back.current?.getBoundingClientRect()
      if (r) glass.current.wipe(e.clientX - r.left, e.clientY - r.top)
    },
    [],
  )

  // ---- the date block's words
  const s = HOME[lang]
  const { disc: hijri, occasion: occ, unsaid } = useMemo(() => cardHijri(lang, now, offset, eids), [lang, now, offset, eids])
  const gLocale = numberLocale(lang, { ca: 'gregory' })
  const gDate = new Intl.DateTimeFormat(gLocale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
  const cityLine = place ? placeName : lang === 'ar' ? STAND_IN.name : null
  const states = creditText(lang).states as Record<string, string>
  const wxName = wx ? (states[wx] ?? t.wx[wx as keyof typeof t.wx]) : null
  const wxLine = place && wxNow ? [wxName, wxNow.temp != null ? tempText(lang, wxNow.temp) : null].filter(Boolean).join(countSepOf(lang)) : null
  const maghrib = line.today?.maghrib
  const pill = !!place && maghribPill(now.getTime(), maghrib?.getTime() ?? null, still)
  // the occasion's pill in the sky: then the line under the ask card does not say it again (decision 265 (أ) §5)
  const occPill = !!place && !(pill && maghrib) && !!occ && !wet
  useEffect(() => {
    const root = document.documentElement
    if (occPill) root.dataset.lookOcc = ''
    else delete root.dataset.lookOcc
    return () => {
      delete root.dataset.lookOcc
    }
  }, [occPill])
  // the faded lines and marks change with the hour, the weather and the city: measured again once they are in place
  useLayoutEffect(() => remeasure.current(), [marks, cityLine, wxLine, pill, occPill, online, place, wx, viewer, look])
  const push = PUSH_TEXT[lang] ?? PUSH_TEXT.en
  const tt = TODAY[lang]

  const back$ = host
    ? createPortal(
        <>
        {look === 'sky' && <div ref={above} className="sf-above" aria-hidden="true" />}
        <div ref={back} className={`sf-back is-${look} t-${time}${wx ? ` wx-${wx}` : ''}${still ? ' is-still' : ''}${moving ? '' : ' is-paused'}`} style={{ height: H, ['--sf-h' as string]: `${H}px` } as CSSProperties} dir={dir} aria-hidden="true" data-testid="sky-full-back">
            <div className="sf-layers" style={inner ? { transform: inner, transformOrigin: `${W / 2}px ${hz}px` } : undefined}>
              {!ready && <div className="sf-wait" />}
              <canvas ref={base} className="sf-base" />
              <canvas ref={far} className="sf-far" />
              <canvas ref={near} className="sf-near" />
              {/* the glass's own canvas goes in here while it runs (glass.ts: one glass for the app's life) */}
              {wet && <div ref={glassEl} className="sf-glass-host" />}
              {wet && <canvas ref={rainFar} className="sf-rain sf-rain-far" />}
              {wet && <canvas ref={rainNear} className="sf-rain sf-rain-near" />}
              {wx === 'thunder' && <canvas ref={flashEl} className={`sf-flash${flash ? ' is-on' : ''}`} style={{ width: W, height: H }} />}
            </div>
          <div className={`sf-veil${wet ? ' is-rain' : ''}${dark ? ' is-light' : ''}`} style={{ top: geo.top + Math.round(geo.date / 2) - (wet ? 250 : 270) - 14 }} />
          {!night && <div className="sf-fade" />}
          {night && <div className="sf-dusk" />}
        </div>
        </>,
        host,
      )
    : null
  const cap$ = capHost ? createPortal(<div ref={cap} className={`sf-cap t-${time}`} style={{ height: geo.under }} aria-hidden="true" data-testid="sky-cap" />, capHost) : null

  return (
    <>
      {back$}
      {cap$}
      <section ref={section} className={`sky-full is-${look} ink-${ink} t-${time}`} dir={dir} aria-label={fill(t.scene, { place: cityLine ?? STAND_IN.name })} data-testid="sky-full" data-time={time} data-weather={wx ?? ''} data-still={still ? '1' : undefined} data-viewer={viewer ? '1' : undefined}>
        {look === 'sky' && <div ref={pad} className="sf-pad" onPointerMove={onMove} data-testid="sky-pad" />}
        <div className="sf-date">
          {cityLine && <p className="sf-city">{cityLine}</p>}
          {hijri && (
            <>
              <p className="sf-hday">{hijri.day}</p>
              <p className="sf-hmonth">
                {/* «١٤٤٨ هـ» with its space, as the boards write it (decision 265 (أ) §5); the disc's own year
                    (hijri-disc.ts, shared with the widgets) is left as it is */}
                {hijri.month} {hijri.year.replace(/(\S)هـ$/, '$1 هـ')}
              </p>
            </>
          )}
          <p className="sf-gdate">{gDate}</p>
          {wxLine && (
            <p className="sf-wx" data-testid="sky-weather-line">
              {wxLine}
            </p>
          )}
          {!place && <p className="sf-standin">{t.standIn}</p>}
          {!place ? (
            <button type="button" className="sf-pill sf-setcity" onClick={() => setSheet(true)} aria-haspopup="dialog" data-testid="sky-set-city">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21Z" />
                <circle cx="12" cy="10" r="2.4" />
              </svg>
              {tt.setCity}
            </button>
          ) : pill && maghrib ? (
            <p className="sf-pill sf-maghrib" data-testid="sky-maghrib-pill">
              {fill(push.now, { p: push.prayer.maghrib })}
              {countSepOf(lang)}
              <bdi>{timeOf(maghrib, lang, place.timeZone)}</bdi>
            </p>
          ) : unsaid ? (
            // «١ شوال» by the calendar alone: the announcement decides (home/occasions.ts cardHijri)
            <p className="sf-wx" data-testid="sky-eid-note">
              {courtLine(lang)}
            </p>
          ) : occ && !wet ? (
            // the Rain board has no pill: the rain's line takes its place (decision 265 (أ) §4)
            <a className="sf-pill sf-occ" href={hadithPath(occ.occasion.hadithId)} onClick={(e) => (e.preventDefault(), navigate(hadithPath(occ.occasion.hadithId)))} data-testid="sky-occasion">
              <Star8 />
              {s.occ.names[occ.occasion.key]} {occasionWhen(occ.days, s.occ, lang)}
              <svg className="sf-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="m15 6-6 6 6 6" />
              </svg>
            </a>
          ) : null}
          {!online && (
            <p className="sf-offline" role="status" data-testid="sky-offline">
              <span className="sf-dot" aria-hidden="true" />
              {t.offline}
            </p>
          )}
        </div>
        {marks.moon && look === 'sky' && (
          <button
            type="button"
            className="sf-moon-tap"
            style={{ left: marks.moon.x - 22, top: marks.moon.y - geo.top - 22 } as CSSProperties}
            aria-label={t.moon}
            onClick={() => setCard(moonCard(new Date(), where, lang, offset))}
            data-testid="sky-moon"
          />
        )}
        {marks.qibla && look === 'sky' && place && (
          // the qibla gem, live (add247 §4): the NightHome board's mark for both choices («رمز القبلة» A or B is the
          // instruments' compass mark), now a button that turns toward the qibla and opens its screen (QiblaGem.tsx)
          <QiblaGem x={marks.qibla.x} y={marks.qibla.y - geo.top} W={W} place={place} lang={lang} label={t.qiblaLabel} qibla={qibla} />
        )}
        {wx === 'rain' || wx === 'thunder' ? (
          <a className="sky-rain-line sf-line" href={`/hadith/${RAIN.id}`} onClick={(e) => (e.preventDefault(), navigate(`/hadith/${RAIN.id}`))} data-testid="sky-rain-line" lang="ar" dir="rtl">
            <span className="sky-rain-text">{RAIN.hadeeth}</span>
            <span className="sky-rain-ref">
              {RAIN.grade}، {RAIN.attribution}
            </span>
          </a>
        ) : wx === 'after' ? (
          <a className="sky-rain-line sf-line" href={`/hadith/${AFTER_RAIN.id}`} onClick={(e) => (e.preventDefault(), navigate(`/hadith/${AFTER_RAIN.id}`))} data-testid="sky-after-rain-line" lang="ar" dir="rtl">
            <span className="sky-rain-text">«{AFTER_RAIN.words}»</span>
            <span className="sky-rain-ref">
              {AFTER_RAIN.grade}، {AFTER_RAIN.attribution}
            </span>
          </a>
        ) : null}
        {viewer && look === 'sky' && (
          // the look «السماء كلها» (release 1.3.1): the pill that opens the full sky viewer; 44 px, at the sky's bottom edge
          <button ref={pillRef} type="button" className="sf-open-viewer" onClick={() => setWhole(true)} aria-haspopup="dialog" data-testid="sky-open-whole">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
              <circle cx="12" cy="12" r="2" />
            </svg>
            <span>{t.wholeSky}</span>
          </button>
        )}
        {card && <SkyCard board lang={lang} card={card} close={t.close} source={t.source} allSources={t.allSources} onSources={toSources} onClose={() => setCard(null)} />}
      </section>
      {lang !== 'ar' && (wx === 'rain' || wx === 'thunder' || wx === 'after') && (
        // under the sky, not on it (inside it the block reached the horizon's marks, the qibla gem at night), on the
        // line's ivory card as under the instruments (sky-top.css .sky-rain-say)
        <Suspense fallback={null}>
          <SkyRainSay when={wx === 'after' ? 'after' : 'rain'} />
        </Suspense>
      )}
      {whole && (
        <Suspense fallback={null}>
          <SkyWhole
            lang={lang}
            where={where}
            placeName={cityLine ?? STAND_IN.name}
            hijriOffset={offset}
            onClose={() => {
              setWhole(false)
              requestAnimationFrame(() => pillRef.current?.focus({ preventScroll: true }))
            }}
          />
        </Suspense>
      )}
      {sheet && (
        <PlaceSheet
          open={sheet}
          onClose={() => setSheet(false)}
          onPick={(p) => {
            setPlace(p)
            setSheet(false)
          }}
        />
      )}
    </>
  )
}
