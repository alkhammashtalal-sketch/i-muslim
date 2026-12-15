// «التنزيل على الواي فاي فقط» (relay/w1/topics/reciters-premium.md B22 item 7), read only in a build with
// VITE_POLISH_RECITERS=on: quran/downloads.ts loads this module behind the switch and the premium screens read it; off,
// nothing here is in the build and the downloads work as before.
//   - On by default. With it on and the phone on mobile data (Network's connectionType «cellular»; in a browser,
//     navigator.connection), a whole Mushaf or a range «من سورة إلى سورة» pauses before its next sura (the sura on its
//     way finishes: a download in flight cannot be cut), and goes on by itself when the phone is on Wi-Fi.
//   - The wait is kept with the switch (the queue itself is kept by downloads.ts as before), so after the app was closed
//     a queue that was waiting for Wi-Fi goes on by itself on Wi-Fi. A queue the person paused, or one that was running
//     when the app was closed, stays paused until a press, as before (downloads.ts: «nothing downloads without a press»).
//   - With the switch off, nothing waits: the confirmation keeps today's mobile-data warning (MushafDownload).
// The setting is a device's own choice, kept through the storage layer (storage/device.ts) under one key.
import { useSyncExternalStore } from 'react'
import { Network } from '@capacitor/network'
import { connection, downloadsNow, pauseAll, resumeAll, setWifiHold } from '../../../quran/downloads'
import { isNative } from '../../../native/platform'
import { deviceStorage } from '../../../storage/device'

/** The switch and the read whose queue waits for Wi-Fi (null: none waits). */
export const WIFI_KEY = 'imuslim.downloads.wifiOnly.v1'
export type WifiPref = { on: boolean; wait: number | null }
type Store = Pick<Storage, 'getItem' | 'setItem'>
export type Conn = 'wifi' | 'cellular' | 'none' | 'unknown'

const DEFAULT: WifiPref = { on: true, wait: null }

export function loadWifiPref(store: Store = deviceStorage): WifiPref {
  try {
    const v = JSON.parse(store.getItem(WIFI_KEY) ?? 'null') as Partial<WifiPref> | null
    if (!v || typeof v !== 'object') return DEFAULT
    return { on: v.on !== false, wait: Number.isInteger(v.wait) ? (v.wait as number) : null }
  } catch {
    return DEFAULT
  }
}

const listeners = new Set<() => void>()
let snapshot: WifiPref = loadWifiPref()
export function saveWifiPref(p: WifiPref, store: Store = deviceStorage) {
  try {
    store.setItem(WIFI_KEY, JSON.stringify(p))
  } catch {
    // no storage: the choice lasts for this visit
  }
  snapshot = p
  for (const f of listeners) f()
}

/** The switch and the wait, for the screens. */
export function useWifiPref(): WifiPref {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    () => snapshot,
    () => snapshot,
  )
}

/** What the queue does on a connection: the pure rule, tested on its own (worker/test/reciters-premium-140.test.ts).
 *  `queue`: the queue's reciter and whether it is paused (null: no queue). */
export function wifiStep(p: WifiPref, queue: { read: number; paused: boolean } | null, conn: Conn): { pause: boolean; resume: boolean; next: WifiPref } {
  // no queue: no wait to keep
  if (!queue) return { pause: false, resume: false, next: p.wait === null ? p : { ...p, wait: null } }
  if (conn === 'cellular' && p.on && !queue.paused) return { pause: true, resume: false, next: { ...p, wait: queue.read } }
  if (conn === 'wifi' && p.wait === queue.read && queue.paused) return { pause: false, resume: true, next: { ...p, wait: null } }
  return { pause: false, resume: false, next: p }
}

/** Before each sura of a queue (downloads.ts runQueue): true when it paused to wait for Wi-Fi. */
export async function holdForWifi(): Promise<boolean> {
  const p = loadWifiPref()
  const q = downloadsNow().queue
  if (p.on && q && (await connection()) === 'cellular') {
    pauseAll()
    saveWifiPref({ ...p, wait: q.read })
    return true
  }
  // it goes on: any earlier wait is over
  if (p.wait !== null) saveWifiPref({ ...p, wait: null })
  return false
}

/** A change of connection (or the start): pause on mobile data, go on on Wi-Fi. */
export function onConnection(conn: Conn) {
  const q = downloadsNow().queue
  const p = loadWifiPref()
  const s = wifiStep(p, q ? { read: q.read, paused: q.paused } : null, conn)
  // written only when it changes: nothing is stored for a person who never meets the rule
  if (s.next.on !== p.on || s.next.wait !== p.wait) saveWifiPref(s.next)
  if (s.pause) pauseAll()
  if (s.resume) resumeAll()
}

/** The switch. Turned off while a queue waits: it goes on now, on mobile data, as the person chose. Turned on while a
 *  queue runs on mobile data: it pauses after the sura on its way. */
export function setWifiOnly(on: boolean) {
  const p = loadWifiPref()
  const q = downloadsNow().queue
  saveWifiPref({ on, wait: on ? p.wait : null })
  if (!on && p.wait !== null && q?.paused && q.read === p.wait) resumeAll()
  if (on) void connection().then(onConnection)
}

let started = false
/** Once, when downloads.ts is read: the gate, the connection's changes, and a waiting queue resumed on Wi-Fi. */
export function startWifiOnly() {
  if (started) return
  started = true
  setWifiHold(holdForWifi)
  const check = () => void connection().then(onConnection)
  if (isNative()) void Network.addListener('networkStatusChange', (s) => onConnection(s.connectionType)).catch(() => undefined)
  else {
    ;(navigator as { connection?: EventTarget }).connection?.addEventListener?.('change', check)
    window.addEventListener('online', check)
  }
  check()
}
