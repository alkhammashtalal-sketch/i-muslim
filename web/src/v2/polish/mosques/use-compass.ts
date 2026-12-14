// The phone's heading for «حولك» (addendum 14 Dec 18:40 item 6): the Qibla screen's own engine (v2/daily/Qibla.tsx
// start), nothing new: in the iOS app the device's heading (native/heading.ts, no permission asked); elsewhere the
// browser's compass after its permission (daily/qibla.ts askCompassPermission), the absolute event on Android and
// webkitCompassHeading on Apple devices, each smoothed along the circle; no reading within 2 s means no compass. Started
// only by the user's tap, stopped when the screen closes.
import { useCallback, useEffect, useRef, useState } from 'react'
import { askCompassPermission, headingFromNative, smoothHeading, trueFromAndroidAlpha, trueFromIosHeading } from '../../../daily/qibla'
import { isAndroid, isNative } from '../../../native/platform'

export type Sensor = 'off' | 'on' | 'denied' | 'none'
type At = { lat: number; lng: number }

export function useCompass(place: At | null): { heading: number | null; sensor: Sensor; start: () => Promise<void>; stop: () => void } {
  const [heading, setHeading] = useState<number | null>(null)
  const [sensor, setSensor] = useState<Sensor>('off')
  const off = useRef<(() => void) | null>(null)
  const placeRef = useRef(place)
  placeRef.current = place
  const stop = useCallback(() => {
    off.current?.()
    off.current = null
    setSensor('off')
    setHeading(null)
  }, [])
  useEffect(() => () => off.current?.(), [])
  const start = useCallback(async () => {
    const at = placeRef.current
    if (!at || off.current) return
    const take = (h: number) => setHeading((prev) => smoothHeading(prev, h))
    if (isNative() && !isAndroid()) {
      const { startNativeHeading } = await import('../../../native/heading')
      const o = await startNativeHeading((r) => take(headingFromNative(r, placeRef.current ?? at))).catch(() => null)
      if (!o) return setSensor('none')
      off.current = o
      return setSensor('on')
    }
    const perm = await askCompassPermission()
    if (perm === 'denied') return setSensor('denied')
    let got = false
    const onAbs = (e: DeviceOrientationEvent) => {
      if (e.alpha == null) return
      got = true
      take(trueFromAndroidAlpha(e.alpha))
    }
    const onRel = (e: DeviceOrientationEvent) => {
      const h = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading
      if (h == null || Number.isNaN(h)) return
      got = true
      take(trueFromIosHeading(h, placeRef.current ?? at))
    }
    window.addEventListener('deviceorientationabsolute' as 'deviceorientation', onAbs)
    window.addEventListener('deviceorientation', onRel)
    off.current = () => {
      window.removeEventListener('deviceorientationabsolute' as 'deviceorientation', onAbs)
      window.removeEventListener('deviceorientation', onRel)
    }
    setSensor('on')
    setTimeout(() => {
      if (!got && off.current) {
        off.current()
        off.current = null
        setSensor('none')
      }
    }, 2000)
  }, [])
  return { heading, sensor, start, stop }
}
