// The golden Kaaba in the centre of the band (add-on 0072-add255 §2.6, board QiblaKaaba, gen8 kaaba + medal_svg): the
// app's Kaaba (dark faces, gold edges, gold hizam and door), upright in the lapis disc of the gold 8-point star. Its
// compass is the qibla gem's (../sky/qibla-gem.ts createGem: the Qibla page's heading source, its smoothing and its
// aligned threshold), running only while the medallion is on screen and the app in front (watchActive). A tap always
// opens the Qibla page, which asks for the permission or the calibration.
import { useEffect, useId, useRef, useState } from 'react'
import type { Lang } from '../../../../../shared/api'
import { qiblaBearing } from '../../../daily/qibla'
import type { LatLng } from '../../../daily/prayer'
import { tapLight } from '../../../native/haptics'
import { isAndroid, isNative } from '../../../native/platform'
import { fill, num } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { createGem, watchActive, QIBLA_PATH, type GemState } from '../sky/qibla-gem'
import { pickSource } from '../sky/QiblaGem'
import { G, G2, GD, GL, kaabaPolys, starPts } from './geo'
import { arrowAngle, kaabaStateOf, type KaabaState } from './kaaba-state'
import { mihrabText, qiblaDegText } from './strings'
import { locationRefused } from '../../../daily/location'
import { langMeta } from '../../../i18n'

const OFF: GemState = { sensor: 'off', heading: null, turn: null, aligned: false, note: null }

/** Location turned off for the app (the iOS app only; asks nothing): the Kaaba is then off. */
async function locationOff(): Promise<boolean> {
  const { Geolocation } = await import('@capacitor/geolocation')
  try {
    return locationRefused(await Geolocation.checkPermissions())
  } catch {
    return true
  }
}

/** gen8.kaaba at (cx, cy), scale s. */
function KaabaShape({ cx, cy, s }: { cx: number; cy: number; s: number }) {
  const k = kaabaPolys(cx, cy, s)
  return (
    <g data-testid="mihrab-kaaba-cube">
      <polygon points={k.top} fill="#2b2820" stroke={GL} strokeWidth={k.sw} strokeLinejoin="round" />
      <polygon points={k.left} fill="#191712" stroke={GL} strokeWidth={k.sw} strokeLinejoin="round" />
      <polygon points={k.right} fill="#0f0e0b" stroke={GL} strokeWidth={k.sw} strokeLinejoin="round" />
      <polygon points={k.bl} fill={GL} />
      <polygon points={k.br} fill="#c9a45a" />
      <polygon points={k.door} fill="#d8b46a" opacity=".95" />
    </g>
  )
}

/** gen8.medal_svg: the 76 × 76 medallion in a state, the arrow at `angle` (degrees clockwise from the top). */
export function Medal({ state, angle }: { state: KaabaState; angle: number | null }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true" className="mh-medal-svg">
      <defs>
        <radialGradient id={`${id}k`} cx=".5" cy=".42" r=".6">
          <stop offset="0" stopColor="#22417f" />
          <stop offset="1" stopColor="#0e2150" />
        </radialGradient>
        <radialGradient id={`${id}h`}>
          <stop offset="0" stopColor="#ffe3a0" stopOpacity=".75" />
          <stop offset="1" stopColor="#ffe3a0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <polygon points={starPts(38, 38, 37)} fill={G} stroke={GD} strokeWidth=".8" />
      <polygon points={starPts(38, 38, 32)} fill="none" stroke={GL} strokeWidth=".7" />
      <circle cx="38" cy="38" r="26" fill={`url(#${id}k)`} stroke={GL} strokeWidth="1.2" />
      {state === 'facing' && <circle cx="38" cy="38" r="25" fill={`url(#${id}h)`} data-testid="mihrab-kaaba-glow" />}
      {state !== 'off' ? (
        <>
          <circle cx="38" cy="38" r="20.5" fill="none" stroke={G2} strokeWidth=".5" strokeDasharray="1 2.6" opacity=".8" />
          <g transform={`rotate(${(angle ?? 0).toFixed(1)} 38 38)`} data-testid="mihrab-kaaba-arrow" data-angle={(angle ?? 0).toFixed(1)}>
            <path d="M38 13.2 L42.6 21.6 L38 19.8 L33.4 21.6 Z" fill={GL} stroke={GD} strokeWidth=".5" strokeLinejoin="round" />
          </g>
          <KaabaShape cx={38} cy={40.5} s={0.92} />
        </>
      ) : (
        <KaabaShape cx={38} cy={38.5} s={1.12} />
      )}
    </svg>
  )
}

/** The medallion and its label, live. `place`: the reader's place (none: off). `test`: a heading source for the tests
 *  (window.__mihrabHeading, set before the page loads) in place of the device's. */
export function KaabaMedal({ place, lang, onLabel }: { place: LatLng | null; lang: Lang; onLabel: (s: { state: KaabaState; text: string }) => void }) {
  const t = mihrabText(lang)
  const btn = useRef<HTMLButtonElement>(null)
  const [gem, setGem] = useState<GemState>(OFF)
  const placeRef = useRef(place)
  useEffect(() => {
    placeRef.current = place
  }, [place])
  const has = !!place
  useEffect(() => {
    if (!has) return
    const ios = isNative() && !isAndroid()
    const testSource = (globalThis as { __mihrabHeading?: Parameters<typeof createGem>[0]['source'] }).__mihrabHeading
    const g = createGem({
      bearing: () => (placeRef.current ? qiblaBearing(placeRef.current) : 0),
      source: testSource ?? pickSource(() => placeRef.current ?? { lat: 21.4225, lng: 39.8262 }),
      locationOff: ios ? locationOff : undefined,
      haptic: tapLight,
      onState: setGem,
    })
    const el = btn.current
    const observe = (cb: (v: boolean) => void) => {
      if (!el || typeof IntersectionObserver === 'undefined') return () => undefined
      const io = new IntersectionObserver((l) => cb(l[l.length - 1]?.isIntersecting ?? true))
      io.observe(el)
      return () => io.disconnect()
    }
    const unwatch = watchActive(document, observe, g.setActive)
    return () => {
      unwatch()
      g.dispose()
      setGem(OFF)
    }
  }, [has])
  const state = kaabaStateOf(gem, has)
  const angle = arrowAngle(state, gem)
  const deg = place ? num(Math.round(qiblaBearing(place)) % 360, lang) : ''
  // the word under it, read by the page's own measure (foot.ts): while the compass rests, off the screen or behind another app, and till
  // it reads again, the word is the one it had, so the page is not laid anew under a finger that only scrolls by (and on a short phone,
  // whose hint is not shown in Ramadan, moved by a line). «facing» is true of the moment alone: it rests as the bearing.
  const rests = has && (gem.sensor === 'off' || gem.sensor === 'starting')
  const had = useRef<KaabaState | null>(null)
  const word = rests && had.current ? (had.current === 'facing' ? 'active' : had.current) : state
  useEffect(() => {
    had.current = word
  }, [word])
  const text = word === 'facing' ? t.facing : word === 'active' ? qiblaDegText(t.qiblaDeg, deg, langMeta(lang).dir === 'rtl') : t.tapToEnable
  const aria = state === 'facing' ? t.ariaFacing : state === 'active' ? fill(t.ariaActive, { deg }) : t.ariaOff
  useEffect(() => onLabel({ state: word, text }), [word, text]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button ref={btn} type="button" className="mh-medal" aria-label={aria} onClick={() => openToday(QIBLA_PATH)} data-testid="mihrab-kaaba" data-state={state} data-sensor={gem.sensor}>
      <Medal state={state} angle={angle} />
    </button>
  )
}
