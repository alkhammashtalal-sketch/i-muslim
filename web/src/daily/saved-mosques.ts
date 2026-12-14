// «مسجدي» and «جامع الجمعة» (relay/w1/topics/mosques-premium.md, addendum 14 Dec 18:40 items 2, 4, 5 and 9), on the device
// only: each the mosque's name (or none, as OpenStreetMap or Apple Maps gave it), its street and its coordinates, so both
// stay shown with no connection; and «نبّهني وقت الخروج»: its switch, the margin before the adhan (5, 10, 15 or 20
// minutes, 10 by default) and the prayers it is for (all five by default). Nothing here leaves the phone: the walk is
// worked out from these coordinates on the device (v2/polish/mosques/mosques-model.ts), never by a service.
// Read and written only by the premium mosques screen and, for the alerts, by the device's plan (native/device.ts), both
// in a build with VITE_POLISH_MOSQUES=on. No side effect at import.
import { deviceStorage } from '../storage/device'
import type { Mosque } from './mosques'

export const MOSQUES_KEY = 'muslim.mosques.v1'
/** The window event after a save (the screen's parts read it again). */
export const MOSQUES_EVENT = 'muslim:mosques'

export type PrayerOfFive = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export const FIVE_PRAYERS: readonly PrayerOfFive[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
export type SavedMosque = Pick<Mosque, 'id' | 'name' | 'street' | 'lat' | 'lng'>
export type LeavePrefs = { on: boolean; min: number; prayers: PrayerOfFive[] }
export type MosquePrefs = { mine: SavedMosque | null; jumua: SavedMosque | null; leave: LeavePrefs }

/** The margins offered between arriving and the adhan. */
export const LEAVE_MARGINS = [5, 10, 15, 20] as const
export const LEAVE_DEFAULTS: LeavePrefs = { on: false, min: 10, prayers: [...FIVE_PRAYERS] }
export const leaveMargin = (n: unknown) => ((LEAVE_MARGINS as readonly number[]).includes(n as number) ? (n as number) : LEAVE_DEFAULTS.min)

const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
function readMosque(v: unknown): SavedMosque | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (typeof o.id !== 'string' || !num(o.lat) || !num(o.lng) || Math.abs(o.lat as number) > 90 || Math.abs(o.lng as number) > 180) return null
  return { id: o.id, name: typeof o.name === 'string' && o.name.trim() ? o.name : null, street: typeof o.street === 'string' && o.street.trim() ? o.street : null, lat: o.lat as number, lng: o.lng as number }
}

/** The stored choice, cleaned: anything unreadable reads as nothing saved and the alert off. */
export function readMosquePrefs(v: unknown): MosquePrefs {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  const l = o.leave && typeof o.leave === 'object' ? (o.leave as Record<string, unknown>) : {}
  const prayers = Array.isArray(l.prayers) ? FIVE_PRAYERS.filter((p) => (l.prayers as unknown[]).includes(p)) : [...FIVE_PRAYERS]
  return { mine: readMosque(o.mine), jumua: readMosque(o.jumua), leave: { on: l.on === true, min: leaveMargin(l.min), prayers } }
}

export function loadMosquePrefs(storage: Pick<Storage, 'getItem'> = deviceStorage): MosquePrefs {
  try {
    return readMosquePrefs(JSON.parse(storage.getItem(MOSQUES_KEY) ?? 'null'))
  } catch {
    return readMosquePrefs(null)
  }
}

export function saveMosquePrefs(p: MosquePrefs, storage: Pick<Storage, 'setItem'> = deviceStorage) {
  try {
    // stored cleaned: the five fields of each mosque and the alert's own, nothing else of a list's row
    storage.setItem(MOSQUES_KEY, JSON.stringify(readMosquePrefs(p)))
  } catch {}
  try {
    globalThis.dispatchEvent?.(new Event(MOSQUES_EVENT))
  } catch {}
}

/** «مسجدي» kept from a mosque of the list (its name, street and coordinates, nothing else). */
export const keepMosque = (m: SavedMosque): SavedMosque => ({ id: m.id, name: m.name ?? null, street: m.street ?? null, lat: m.lat, lng: m.lng })
