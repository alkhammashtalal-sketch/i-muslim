// «غبار» (add-on 0072-add220 §5.1, add223 «Weather»): the dust look, built behind a flag that stays OFF until Talal
// decides. What was checked on 20 November 2026:
// - Open-Meteo's Air Quality API (https://air-quality-api.open-meteo.com/v1/air-quality, `hourly=dust`, µg/m³ near the
//   surface) answers with no key for non-commercial use, from CAMS (global 0.4°, about 45 km; Europe 0.1°).
// - Its terms are the forecast's (free for non-commercial apps without subscriptions or advertising, under 10 000 calls
//   a day), and its data asks for a credit to CAMS (Copernicus) beside Open-Meteo.
// - It is a second host: the app's CSP (connect-src) names api.open-meteo.com only, so turning this on also needs
//   air-quality-api.open-meteo.com there, the credit on «المصادر والشكر», and docs/COMPONENTS.csv. Talal's word first.
// Talal's word, 21 November 2026 00:03 (add-on 0072-add229 §1.1, answering decision 257(أ)): «تأثير الغبار في السماء
// أضيفه ل 1.3». So DUST_LOOK is on, with air-quality-api.open-meteo.com in connect-src (web/public/_headers,
// worker/src/security.ts, and the native builds from _headers), the CAMS credit on «المصادر والشكر», and COMPONENTS.csv.
import { cacheStorage } from '../../../storage/device'

export const DUST_LOOK = true
export const AIR_QUALITY = 'https://air-quality-api.open-meteo.com/v1/air-quality'
/** Dust near the surface from this much (µg/m³) draws the dust look: a proposal, about where visibility drops. */
export const DUST_THRESHOLD = 200
const KEY = 'sky-dust-cache.v1'
const HOUR = 3_600_000
const round1 = (x: number) => Math.round(x * 10) / 10

export const dustUrl = (lat: number, lng: number) =>
  `${AIR_QUALITY}?${new URLSearchParams({ latitude: String(round1(lat)), longitude: String(round1(lng)), hourly: 'dust', timezone: 'UTC', forecast_days: '1', past_days: '0' })}`

/** Whether the hour nearest `now` in an answer is dusty (pure; tested). */
export function dustyAt(time: string[], dust: (number | null)[], now: number, threshold = DUST_THRESHOLD): boolean {
  let best = -1, bd = Infinity
  for (let i = 0; i < time.length; i++) {
    const d = Math.abs(Date.parse(`${time[i]}:00Z`) - now)
    if (d < bd) (bd = d), (best = i)
  }
  const v = best >= 0 && bd <= 3 * HOUR ? dust[best] : null
  return typeof v === 'number' && v >= threshold
}

type Kept = { lat: number; lng: number; fetched: number; time: string[]; dust: (number | null)[] }
let inflight = false
/** The dust now for the city, from the device; one fetch an hour in the background, only with the flag on. */
export function dustNow(lat: number, lng: number, onFresh?: () => void): boolean {
  if (!DUST_LOOK) return false
  let k: Kept | null = null
  try {
    k = JSON.parse(cacheStorage.getItem(KEY) ?? 'null') as Kept | null
  } catch {
    k = null
  }
  const same = !!k && Math.abs(k.lat - round1(lat)) < 0.05 && Math.abs(k.lng - round1(lng)) < 0.05
  if ((!same || Math.floor(Date.now() / HOUR) !== Math.floor(k!.fetched / HOUR)) && !inflight && typeof fetch === 'function') {
    inflight = true
    fetch(dustUrl(lat, lng), { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { hourly?: { time: string[]; dust: (number | null)[] } }) => {
        if (!j.hourly?.time?.length) return
        cacheStorage.setItem(KEY, JSON.stringify({ lat: round1(lat), lng: round1(lng), fetched: Date.now(), time: j.hourly.time, dust: j.hourly.dust }))
        onFresh?.()
      })
      .catch(() => {})
      .finally(() => (inflight = false))
  }
  return same && !!k ? dustyAt(k.time, k.dust, Date.now()) : false
}
