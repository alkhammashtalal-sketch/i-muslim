// The phone's heading for the premium «القبلة» (B20): the Qibla screen's own engine (v2/daily/Qibla.tsx start, word for
// word in what it does), nothing new: in the iOS app the device's heading (native/heading.ts, no permission asked) with
// its accuracy; elsewhere the browser's compass after its permission (daily/qibla.ts askCompassPermission), the absolute
// event on Android and webkitCompassHeading (and webkitCompassAccuracy) on Apple devices, each smoothed along the circle
// (daily/qibla.ts smoothHeading); no reading within 2 s means no compass. Started only by the user's tap, stopped when
// the screen closes. The readings use the place chosen now (its declination), as the screen does.
import { useEffect, useRef, useState } from 'react'
import { askCompassPermission, headingFromNative, smoothHeading, trueFromAndroidAlpha, trueFromIosHeading } from '../../../daily/qibla'
import type { Place } from '../../../daily/location'
import { isAndroid, isNative } from '../../../native/platform'

export type Sensor = 'idle' | 'on' | 'denied' | 'none'

export function useQiblaSensor(place: Place | null) {
  const [heading, setHeading] = useState<number | null>(null)
  const [accuracy, setAccuracy] = useState<number | null>(null)
  const [sensor, setSensor] = useState<Sensor>('idle')
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  const placeRef = useRef(place)
  useEffect(() => {
    placeRef.current = place
  }, [place])

  const start = async () => {
    if (!place) return
    const take = (h: number) => setHeading((prev) => smoothHeading(prev, h))
    // The Android app has no QiblaHeading plugin (it is iOS code): it takes the browser's Android compass event below.
    if (isNative() && !isAndroid()) {
      const { startNativeHeading } = await import('../../../native/heading')
      const off = await startNativeHeading((r) => {
        take(headingFromNative(r, placeRef.current ?? place))
        setAccuracy(r.accuracy)
      }).catch(() => null)
      if (!off) return setSensor('none')
      stop.current = off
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
      const ev = e as DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number }
      const h = ev.webkitCompassHeading
      if (h == null || Number.isNaN(h)) return
      got = true
      take(trueFromIosHeading(h, placeRef.current ?? place))
      if (ev.webkitCompassAccuracy != null) setAccuracy(ev.webkitCompassAccuracy)
    }
    window.addEventListener('deviceorientationabsolute' as 'deviceorientation', onAbs)
    window.addEventListener('deviceorientation', onRel)
    stop.current = () => {
      window.removeEventListener('deviceorientationabsolute' as 'deviceorientation', onAbs)
      window.removeEventListener('deviceorientation', onRel)
    }
    setSensor('on')
    setTimeout(() => {
      if (!got) {
        stop.current?.()
        setSensor('none')
      }
    }, 2000)
  }
  return { heading, accuracy, sensor, start }
}
