// The qibla gem on the home's night horizon (add-on 0072-add247 §4): the NightHome board's cube with its «القبلة» label,
// now a button. While the home is on screen and the app in front, a gold pointer round the cube turns toward the qibla
// with the phone's compass (the qibla screen's sources: the iOS app's QiblaHeading plugin, web/src/native/heading.ts;
// the Android app's and a browser's absolute orientation event); it stops when the gem leaves the screen or the app
// goes to the background. Facing the qibla (±3°): the ring glows and one light tap. The degrees from north under it.
// A tap opens the full qibla screen. When the compass cannot be trusted, one short note above the gem says what to do
// (and, for location, a button to the app's page in Settings). The rules are in qibla-gem.ts.
import { locationRefused } from '../../../daily/location'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Lang } from '../../../../../shared/api'
import { headingFromNative, qiblaBearing, trueFromAndroidAlpha } from '../../../daily/qibla'
import type { LatLng } from '../../../daily/prayer'
import { tapLight } from '../../../native/haptics'
import { isAndroid, isNative } from '../../../native/platform'
import { fill, num } from '../../daily/format'
import { openToday } from '../../daily/Screen'
import { TODAY } from '../../daily/strings-today'
import { HorizonCube } from './QiblaGlyph'
import type { QiblaStyle } from './look'
import { createGem, watchActive, QIBLA_PATH, type GemState, type HeadingSource, type GemNote } from './qibla-gem'
import { gemText } from './qibla-gem-strings'
import './qibla-gem.css'

/** The iOS app: the device's own heading (no permission asked; true with location, else magnetic + WMM2025). */
const nativeSource =
  (at: () => LatLng): HeadingSource =>
  async (on) => {
    const { startNativeHeading } = await import('../../../native/heading')
    return startNativeHeading((r) => on({ heading: headingFromNative(r, at()), accuracy: r.accuracy }))
  }

/** The Android app and a browser that gives it without asking: the absolute orientation (true north), and its tilt. */
const webSource: HeadingSource = async (on) => {
  if (typeof window === 'undefined' || !('ondeviceorientationabsolute' in window)) return null
  const f = (e: DeviceOrientationEvent) => {
    if (e.alpha == null) return
    on({ heading: trueFromAndroidAlpha(e.alpha), beta: e.beta, gamma: e.gamma })
  }
  window.addEventListener('deviceorientationabsolute' as 'deviceorientation', f)
  return () => window.removeEventListener('deviceorientationabsolute' as 'deviceorientation', f)
}

/** The source for this device; Safari on iOS asks its permission only from a tap, so there the gem waits (the tap opens
 *  the qibla screen, which asks). */
export function pickSource(at: () => LatLng): HeadingSource | 'needs-gesture' {
  if (isNative() && !isAndroid()) return nativeSource(at)
  const D = (globalThis as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent
  if (typeof D?.requestPermission === 'function') return 'needs-gesture'
  return webSource
}

/** Location turned off for the app, or location services off (the iOS app only; asks nothing). */
async function locationOff(): Promise<boolean> {
  const { Geolocation } = await import('@capacitor/geolocation')
  try {
    return locationRefused(await Geolocation.checkPermissions())
  } catch {
    return true
  }
}

/** The app's page in the phone's Settings (iOS: «app-settings:», by AppLauncher as elsewhere in the app). */
async function openSettings() {
  const { AppLauncher } = await import('@capacitor/app-launcher')
  await AppLauncher.openUrl({ url: 'app-settings:' }).catch(() => undefined)
}

const OFF: GemState = { sensor: 'off', heading: null, turn: null, aligned: false, note: null }

export default function QiblaGem({ x, y, W, place, lang, label, qibla }: { x: number; y: number; W: number; place: LatLng; lang: Lang; label: string; qibla?: QiblaStyle }) {
  const s = TODAY[lang] ?? TODAY.en
  const g = gemText(lang)
  const btn = useRef<HTMLButtonElement>(null)
  const [st, setSt] = useState<GemState>(OFF)
  const [dismissed, setDismissed] = useState<GemNote | null>(null)
  const [gemH, setGemH] = useState(86)
  // the readings use the place chosen now (its bearing and declination), not the one when the compass started
  const placeRef = useRef(place)
  useEffect(() => {
    placeRef.current = place
  }, [place])
  const bearing = qiblaBearing(place)

  useEffect(() => {
    const ios = isNative() && !isAndroid()
    const gem = createGem({
      bearing: () => qiblaBearing(placeRef.current),
      source: pickSource(() => placeRef.current),
      locationOff: ios ? locationOff : undefined,
      haptic: tapLight,
      onState: setSt,
    })
    const el = btn.current
    const observe = (cb: (v: boolean) => void) => {
      if (!el || typeof IntersectionObserver === 'undefined') return () => undefined
      const io = new IntersectionObserver((l) => cb(l[l.length - 1]?.isIntersecting ?? true))
      io.observe(el)
      return () => io.disconnect()
    }
    const unwatch = watchActive(document, observe, gem.setActive)
    return () => {
      unwatch()
      gem.dispose()
    }
  }, [])

  const note = st.sensor === 'on' && st.note && st.note !== dismissed ? st.note : null
  useLayoutEffect(() => {
    if (note && btn.current) setGemH(btn.current.offsetHeight)
  }, [note])

  const deg = num(Math.round(bearing) % 360, lang)
  const live = st.sensor === 'on' && st.turn != null
  const turn5 = live ? Math.round(Math.abs(st.turn!) / 5) * 5 : 0
  const state = !live ? '' : st.aligned ? `${s.facing}. ` : fill(st.turn! > 0 ? g.turnRightBy : g.turnLeftBy, { d: num(turn5, lang) })
  const aria = fill(g.aria, { qibla: label, deg: fill(s.fromNorth, { d: deg }), state })
  const bw = Math.min(280, W - 32)
  const left = Math.max(16, Math.min(W - 16 - bw, x - bw / 2)) - x

  return (
    <div className="sf-qgem" style={{ left: x, top: y }}>
      {note && (
        <div className="sf-qgem-note" role="status" style={{ left, width: bw, bottom: gemH + 6 } as CSSProperties} data-testid="qibla-gem-note" data-note={note}>
          <p>{g.notes[note]}</p>
          <div className="sf-qgem-note-row">
            {note === 'location' && (
              <button type="button" className="sf-qgem-settings" onClick={() => void openSettings()} data-testid="qibla-gem-settings">
                {g.openSettings}
              </button>
            )}
            <button type="button" className="sf-qgem-close" aria-label={g.dismiss} onClick={() => setDismissed(note)}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
      )}
      <button
        ref={btn}
        type="button"
        className={`sf-qgem-btn${st.aligned ? ' is-aligned' : ''}`}
        aria-label={aria}
        onClick={() => openToday(QIBLA_PATH)}
        data-testid="sky-qibla"
        data-sensor={st.sensor}
      >
        <span className="sf-qibla-label" aria-hidden="true">
          {label}
        </span>
        <span className="sf-qgem-dial" aria-hidden="true">
          <span className="sf-qgem-cube" data-qibla={qibla}>
            <HorizonCube />
          </span>
          {live && (
            <svg className="sf-qgem-pointer" width="40" height="40" viewBox="-20 -20 40 40" style={{ transform: `rotate(${st.turn!.toFixed(1)}deg)` }} focusable="false" data-testid="qibla-gem-pointer">
              <path d="M0-19.5 4.2-12.6H-4.2Z" fill="#f1d391" stroke="#2e1c06" strokeWidth="0.9" strokeLinejoin="round" />
            </svg>
          )}
        </span>
        <span className="sf-qgem-deg" aria-hidden="true">
          {deg}°
        </span>
        <span className="sf-qibla-stem" aria-hidden="true" />
      </button>
    </div>
  )
}
