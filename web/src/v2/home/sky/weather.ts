// «سماء» (add-on 0072-add140 §5, with Talal's conditions of 4 November): the weather of the user's SELECTED city in the
// sky, from Open-Meteo (open-meteo.com: free for non-commercial apps without subscriptions or advertising, no key;
// data CC BY 4.0, credited on «المصادر والشكر»).
// - The saved place: a city chosen from the list, or the position the GPS gave on the user's own tap in the app's place
//   sheet (web/src/daily/location.ts, the permission the app already has); no new permission is asked.
// - Only what the sky needs: hourly cloud cover, precipitation, weather code and the temperature (2 m, °C), in one
//   request. Its position rounded to 0.1° (about
//   11 km); nothing else is sent. From the device directly (Open-Meteo limits each IP address, so our Worker would be
//   the wrong place).
// - At most once an hour per city, kept on the device and used for its whole hour, offline too. A short timeout (6 s);
//   a failure waits 15 minutes before the one next try (no storm of retries). With no answer the approved sky is drawn
//   as it is.
// - The four states: clear (cloud cover under 20%), partly cloudy (under 65%), cloudy, rain (0.1 mm or more in the
//   hour, or a rain, drizzle, shower or thunderstorm code).
import { cacheStorage } from '../../../storage/device'

export type Weather = 'clear' | 'partly' | 'cloudy' | 'rain'
/** `afterRain`: no rain this hour, but rain in one of the AFTER_RAIN_HOURS before it (the Sharia review, add-on
 *  0072-add155 §2.3: the line «مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ» under the sky). */
export type WeatherNow = { state: Weather; cloud: number; precip: number; temp: number | null; at: string; afterRain: boolean; code?: number | null }
type Stored = { lat: number; lng: number; fetched: number; time: string[]; cloud: number[]; precip: number[]; code: number[]; temp?: number[] }

// a cache, not the person's data: outside the muslim.* keys (not copied to iCloud or the backup file), kept in
// cacheStorage so that in the apps it survives a restart and serves offline
export const WEATHER_KEY = 'sky-weather-cache.v1'
export const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast'
export const HOURLY = 'cloud_cover,precipitation,weather_code,temperature_2m'
const HOUR = 3_600_000
const BACKOFF = 15 * 60_000
const TIMEOUT = 6_000
const round1 = (x: number) => Math.round(x * 10) / 10
/** How long after the rain the line stays: the three hours after the last rainy hour. */
export const AFTER_RAIN_HOURS = 3

/** The state of one hour (pure; tested). */
export function weatherOf(cloud: number, precip: number, code: number | null = null): Weather {
  const rainy = precip >= 0.1 || (code != null && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)))
  if (rainy) return 'rain'
  if (cloud < 20) return 'clear'
  if (cloud < 65) return 'partly'
  return 'cloudy'
}

export function weatherUrl(lat: number, lng: number) {
  const q = new URLSearchParams({ latitude: String(round1(lat)), longitude: String(round1(lng)), hourly: HOURLY, timezone: 'UTC', forecast_days: '2', past_days: '1' })
  return `${OPEN_METEO}?${q}`
}

function read(): Stored | null {
  try {
    const s = JSON.parse(cacheStorage.getItem(WEATHER_KEY) ?? 'null') as Stored | null
    return s && Array.isArray(s.time) ? s : null
  } catch {
    return null
  }
}
const samePlace = (s: Stored | null, lat: number, lng: number) => !!s && Math.abs(s.lat - round1(lat)) < 0.05 && Math.abs(s.lng - round1(lng)) < 0.05

/** The hour of `now` in what is kept for this place (within 3 hours of the forecast's grid), or null. */
export function hourOf(s: Stored | null, lat: number, lng: number, now: Date): WeatherNow | null {
  if (!s || !samePlace(s, lat, lng)) return null
  const t = now.getTime()
  let best = -1, bd = Infinity
  for (let i = 0; i < s.time.length; i++) {
    const d = Math.abs(Date.parse(`${s.time[i]}:00Z`) - t)
    if (d < bd) (bd = d), (best = i)
  }
  if (best < 0 || bd > 3 * HOUR) return null
  const temp = s.temp?.[best]
  const state = weatherOf(s.cloud[best], s.precip[best], s.code[best])
  // rain in one of the hours just before this one (the hours are the forecast's grid, one an hour, the past day included)
  let afterRain = false
  for (let k = 1; state !== 'rain' && k <= AFTER_RAIN_HOURS && best - k >= 0; k++) if (weatherOf(s.cloud[best - k], s.precip[best - k], s.code[best - k]) === 'rain') afterRain = true
  return { state, cloud: s.cloud[best], precip: s.precip[best], temp: typeof temp === 'number' && Number.isFinite(temp) ? temp : null, at: s.time[best], afterRain, code: s.code[best] ?? null }
}

/** The eight skies of «السماء» (add-on 0072-add223 «Weather»), from the same hour as the four: thunder for the codes
 *  95–99, fog for 45 and 48 (WMO, as Open-Meteo gives them), after the rain from `afterRain`, dust only where a source
 *  says so (`dust`, off unless the air-quality flag is on: dust.ts); otherwise the four as they are. Pure; tested. */
export type SkyWeather = Weather | 'thunder' | 'fog' | 'after' | 'dust'
export function skyWeatherOf(w: Pick<WeatherNow, 'state' | 'afterRain' | 'code'> | null, dust = false): SkyWeather | null {
  if (!w) return null
  const c = w.code ?? null
  if (c != null && c >= 95 && c <= 99) return 'thunder'
  if (w.state === 'rain') return 'rain'
  if (c === 45 || c === 48) return 'fog'
  if (dust) return 'dust'
  if (w.afterRain) return 'after'
  return w.state
}
/** The skies whose text takes the dark ink (#2b2113) by day, the others white with its shadow (add223 «Ink»). */
export const DARK_INK: ReadonlySet<SkyWeather> = new Set<SkyWeather>(['fog', 'dust', 'cloudy'])

/** Whether a fetch is due: no copy for this city, or a copy fetched in an earlier clock hour; and no failure in the
 *  last 15 minutes (pure; tested). */
export function due(s: Stored | null, lat: number, lng: number, now: number, failedAt: number | null): boolean {
  if (failedAt != null && now - failedAt < BACKOFF) return false
  if (!samePlace(s, lat, lng)) return true
  return Math.floor(now / HOUR) !== Math.floor(s!.fetched / HOUR)
}

let inflight: Promise<void> | null = null
let failedAt: number | null = null
/** What is known now for the selected city (from the device), and one fetch in the background when it is due. */
export function weatherNow(lat: number, lng: number, now = new Date(), onFresh?: () => void): WeatherNow | null {
  const s = read()
  if (due(s, lat, lng, now.getTime(), failedAt) && !inflight && typeof fetch === 'function' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    inflight = (async () => {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
        const t = setTimeout(() => ctrl?.abort(), TIMEOUT)
        const r = await fetch(weatherUrl(lat, lng), { signal: ctrl?.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' })
        clearTimeout(t)
        if (!r.ok) throw new Error(String(r.status))
        const j = (await r.json()) as { hourly?: { time: string[]; cloud_cover: number[]; precipitation: number[]; weather_code: number[]; temperature_2m?: number[] } }
        const h = j.hourly
        if (!h?.time?.length) throw new Error('empty')
        const keep: Stored = { lat: round1(lat), lng: round1(lng), fetched: Date.now(), time: h.time, cloud: h.cloud_cover, precip: h.precipitation, code: h.weather_code, temp: h.temperature_2m }
        cacheStorage.setItem(WEATHER_KEY, JSON.stringify(keep))
        failedAt = null
        onFresh?.()
      } catch {
        // offline, refused or slow: the sky as it is; one next try after the backoff
        failedAt = Date.now()
      } finally {
        inflight = null
      }
    })()
  }
  return hourOf(s, lat, lng, now)
}

/** The hours kept for this place from an hour before `now` up to `ahead` hours after it, each with its state and
 *  temperature, and when they were fetched: what the iOS widget «اليوم» shows before (or without) its own request
 *  (add-on 0072-add246 §2; native/widget-more.ts). Reads the device's copy only; never fetches. Pure on its input. */
export function hoursOf(s: Stored | null, lat: number, lng: number, now: number, ahead = 36): { fetched: number; hours: { at: number; state: Weather; temp: number | null }[] } | null {
  if (!s || !samePlace(s, lat, lng)) return null
  const hours: { at: number; state: Weather; temp: number | null }[] = []
  for (let i = 0; i < s.time.length; i++) {
    const at = Date.parse(`${s.time[i]}:00Z`)
    if (!Number.isFinite(at) || at < now - HOUR || at > now + ahead * HOUR) continue
    const t = s.temp?.[i]
    hours.push({ at, state: weatherOf(s.cloud[i], s.precip[i], s.code[i]), temp: typeof t === 'number' && Number.isFinite(t) ? t : null })
  }
  return hours.length ? { fetched: s.fetched, hours } : null
}
/** hoursOf on the device's copy. */
export const keptHours = (lat: number, lng: number, now = Date.now()) => hoursOf(read(), lat, lng, now)
