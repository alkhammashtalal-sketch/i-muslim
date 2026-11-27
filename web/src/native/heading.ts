// The phone's heading in the iOS app (reply 0043 د): the local Capacitor plugin QiblaHeading
// (web/ios/App/App/QiblaHeadingPlugin.swift) reads CLLocationManager on the device. It needs no motion permission (the
// web view's compass event asked one that named «localhost») and gives the true heading when iOS has one. The web keeps
// the browser's compass events (web/src/v2/daily/Qibla.tsx).
//
// The soak of add255 (soak255): Capacitor's iOS bridge keeps every listener's callback in its own table for the app's
// life (native-bridge.js `callbacks`: a listener's entry goes only when the native side answers with `save: false`,
// which removeListener never does). The callback held the screen's reading handler, so each home (and qibla screen)
// that ever started the compass stayed in memory with its whole page: about 250 old homes in 45 minutes, the WebContent
// memory 127 → 566 MB. So the bridge is given only a small relay, and the relay lets go of the handler when the readings
// stop: what the bridge keeps is then a closure over nothing.
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export type NativeHeading = { trueHeading: number; magneticHeading: number; accuracy: number }
type Plugin = {
  start(): Promise<{ available: boolean }>
  stop(): Promise<void>
  addListener(event: 'heading', f: (r: NativeHeading) => void): Promise<PluginListenerHandle>
}
const QiblaHeading = registerPlugin<Plugin>('QiblaHeading')

/** The callback handed to the bridge: it calls `sink` while there is one; `cut()` lets the handler go. */
export function relay(onReading: (r: NativeHeading) => void) {
  let sink: ((r: NativeHeading) => void) | null = onReading
  return {
    listener: (r: NativeHeading) => sink?.(r),
    cut: () => {
      sink = null
    },
  }
}

/** Starts the readings; returns the function that stops them, or null when the device has no compass. */
export async function startNativeHeading(onReading: (r: NativeHeading) => void): Promise<(() => void) | null> {
  const r = relay(onReading)
  const handle = await QiblaHeading.addListener('heading', r.listener)
  let available = false
  try {
    available = (await QiblaHeading.start()).available
  } catch {
    available = false
  }
  if (!available) {
    r.cut()
    await handle.remove()
    return null
  }
  return () => {
    r.cut()
    void handle.remove()
    void QiblaHeading.stop()
  }
}
