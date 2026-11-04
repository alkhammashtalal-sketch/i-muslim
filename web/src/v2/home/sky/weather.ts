// «سماء» (add-on 0072-add140 §5): the weather of the user's city in the sky. Open-Meteo (open-meteo.com: free, no key,
// open data, CC BY 4.0), hourly cloud cover, precipitation, rain and temperature, fetched in the background once an
// hour at most and kept on the device; nothing waits for it: with no answer (offline, a refusal) the sky is drawn as
// before («غائم جزئيًا», the approved look) and no temperature is shown.
// - Privacy: only the city's position, rounded to 0.1° (about 11 km), is sent; nothing else.
// - The four states: clear (cloud cover under 20%), partly cloudy (under 65%), cloudy, rain (0.1 mm or more in the
//   hour, or a rain or drizzle weather code).
import { deviceStorage } from '../../../storage/device'

export type Weather = 'clear' | 'partly' | 'cloudy' | 'rain'
export type WeatherNow = { state: Weather; cloud: number; rain: number; temp: number | null; at: string }
type Stored = { lat: number; lng: number; fetched: number; time: string[]; cloud: number[]; precip: number[]; rain: number[]; code: number[]; temp: number[] }

// a cache, not the person's data: outside the muslim.* keys (not copied to iCloud or the backup file)
export const WEATHER_KEY = 'sky-weather-cache.v1'
export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast'
const HOUR = 3_600_000
const round1 = (x: number) => Math.round(x * 10) / 10

/** The state of one hour (pure; tested). */
export function weatherOf(cloud: number, precip: number, code: number | null = null): Weather {
  const rainy = precip >= 0.1 || (code != null && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)))
  if (rainy) return 'rain'
  if (cloud < 20) return 'clear'
  if (cloud < 65) return 'partly'
  return 'cloudy'
}

export function weatherUrl(lat: number, lng: number) {
  const q = new URLSearchParams({
    latitude: String(round1(lat)),
    longitude: String(round1(lng)),
    hourly: 'cloud_cover,precipitation,rain,weather_code,temperature_2m',
    timezone: 'UTC',
    forecast_days: '2',
    past_days: '1',
  })
  return `${OPEN_METEO}?${q}`
}

function read(): Stored | null {
  try {
    const s = JSON.parse(deviceStorage.getItem(WEATHER_KEY) ?? 'null') as Stored | null
    return s && Array.isArray(s.time) ? s : null
  } catch {
    return null
  }
}
/** The hour of `now` in what is kept for this place (within 3 hours of the forecast's grid), or null. */
export function hourOf(s: Stored | null, lat: number, lng: number, now: Date): WeatherNow | null {
  if (!s || Math.abs(s.lat - round1(lat)) > 0.05 || Math.abs(s.lng - round1(lng)) > 0.05) return null
  const t = now.getTime()
  let best = -1, bd = Infinity
  for (let i = 0; i < s.time.length; i++) {
    const d = Math.abs(Date.parse(`${s.time[i]}:00Z`) - t)
    if (d < bd) (bd = d), (best = i)
  }
  if (best < 0 || bd > 3 * HOUR) return null
  return { state: weatherOf(s.cloud[best], s.precip[best], s.code[best]), cloud: s.cloud[best], rain: s.rain[best], temp: Number.isFinite(s.temp[best]) ? s.temp[best] : null, at: s.time[best] }
}

let inflight: Promise<void> | null = null
/** What is known now for the place (from the device), and a refresh in the background when it is an hour old. */
export function weatherNow(lat: number, lng: number, now = new Date(), onFresh?: () => void): WeatherNow | null {
  const s = read()
  const stale = !s || Math.abs(s.lat - round1(lat)) > 0.05 || Math.abs(s.lng - round1(lng)) > 0.05 || now.getTime() - s.fetched > HOUR
  if (stale && !inflight && typeof fetch === 'function' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    inflight = (async () => {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
        const t = setTimeout(() => ctrl?.abort(), 8000)
        const r = await fetch(weatherUrl(lat, lng), { signal: ctrl?.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
        clearTimeout(t)
        if (!r.ok) return
        const j = (await r.json()) as { hourly?: { time: string[]; cloud_cover: number[]; precipitation: number[]; rain: number[]; weather_code: number[]; temperature_2m: number[] } }
        const h = j.hourly
        if (!h?.time?.length) return
        const keep: Stored = { lat: round1(lat), lng: round1(lng), fetched: Date.now(), time: h.time, cloud: h.cloud_cover, precip: h.precipitation, rain: h.rain, code: h.weather_code, temp: h.temperature_2m }
        deviceStorage.setItem(WEATHER_KEY, JSON.stringify(keep))
        onFresh?.()
      } catch {
        // offline or refused: the sky as it is
      } finally {
        inflight = null
      }
    })()
  }
  return hourOf(s, lat, lng, now)
}

/** The temperature beside the time line (add-on 0072-add140 §5): two versions for Talal to compare, off by default. */
export type TempVariant = 'off' | 'line'
export const SKY_TEMPERATURE: TempVariant = 'off'
/** For the comparison on a device: «sky-temperature.v1» = "line" shows it; anything else, the constant. */
export function tempVariant(): TempVariant {
  try {
    return deviceStorage.getItem('sky-temperature.v1') === 'line' ? 'line' : SKY_TEMPERATURE
  } catch {
    return SKY_TEMPERATURE
  }
}
