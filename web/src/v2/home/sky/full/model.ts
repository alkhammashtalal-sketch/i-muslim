// The full sky's pure choices (add-on 0072-add220 §4, add223), apart from its component so the tests read them alone.
import { skyTimeOf } from '../engine/astro'
import type { FullTime } from '../engine/full'
import type { SkyState } from '../../sky-state'
import type { SkyWeather } from '../weather'
import type { FullPicture } from '../engine/load'

/** The app's six states → the five skies of the full look (Asr keeps the day's photograph, warmer). Without a city,
 *  by the Sun's altitude at the stand-in place, as the instruments do. */
export function fullTimeOf(state: SkyState | null, sunAlt: number, evening: boolean): FullTime {
  if (state === 'asr') return 'asr'
  return skyTimeOf(state, sunAlt, evening)
}

const HEAVY: ReadonlySet<SkyWeather> = new Set<SkyWeather>(['cloudy', 'rain', 'thunder', 'fog', 'dust'])
/** The day's open sky (decision 265 (أ), the Main and Weather boards approved in add220 §0 and add223): by day and at
 *  Asr, clear, partly cloudy, after the rain or with no weather known, the boards' blue with the thin photographed
 *  wisps (`cloud-wisp`, `cloud-alto`), not the grey `sky-day` photograph. */
export const openDay = (time: FullTime, wx: SkyWeather | null) => (time === 'day' || time === 'asr') && !(wx && HEAVY.has(wx))

/** The photograph a sky draws: none at night (the real sky) or on the open day (the boards' blue, openDay); the
 *  overcast photograph under every heavy sky; else the hour's own (Fajr, Maghrib). */
export function photoOf(time: FullTime, wx: SkyWeather | null): FullPicture | null {
  if (time === 'night') return null
  if (wx && HEAVY.has(wx)) return 'sky-cloudy'
  if (openDay(time, wx)) return null
  return time === 'fajr' ? 'sky-fajr' : time === 'maghrib' ? 'sky-maghrib' : 'sky-day'
}

/** The pictures the full sky decodes for this hour and weather: its photograph, and its clouds (the wisps on the open
 *  day, the cloud layers otherwise; none in fog or dust, their own air). */
export function picturesOf(time: FullTime, wx: SkyWeather | null): FullPicture[] {
  const p = photoOf(time, wx)
  const out: FullPicture[] = p ? [p] : []
  if (wx === 'fog' || wx === 'dust') return out
  if (openDay(time, wx)) out.push('cloud-alto', 'cloud-wisp')
  else out.push(time === 'night' ? 'cloud-kl-night' : 'cloud-kl-day', time === 'night' ? 'cloud-rg-night' : 'cloud-rg-day')
  return out
}

/** Low power as far as the page can know it: a battery at 20 % or less and not charging, or the data saver on. */
export function lowPower(b: { level: number; charging: boolean } | null, saveData: boolean): boolean {
  return saveData || (!!b && !b.charging && b.level <= 0.2)
}

/** What moves now (add220 §4 «Fallbacks»): only on screen, in front, not at rest, and not still. */
export const moves = (o: { onScreen: boolean; front: boolean; idle: boolean; still: boolean }) => o.onScreen && o.front && !o.idle && !o.still

/** Maghrib's pill (add223 «Ideas»): from the moment of Maghrib for about ten minutes, never with a still sky. */
export const MAGHRIB_PILL_MS = 10 * 60_000
export const maghribPill = (now: number, maghrib: number | null, still: boolean) => !still && maghrib != null && now >= maghrib && now < maghrib + MAGHRIB_PILL_MS

/** Thunder's flashes (add220 §4, WCAG 2.3.1): the next one at least 8 s after the last, never three in a second. */
export const FLASH_GAP_MS = 8000
export const nextFlashIn = (r: number) => FLASH_GAP_MS + Math.max(0, Math.min(1, r)) * 6000

/** The scroll (add-on 0072-add247 §2.1): a line's opacity from its top's distance under the header's foot (px; negative:
 *  under the header) and its height: whole while its top is below the header (so at rest nothing is faded, however
 *  near the header the first line sits), gone when its middle reaches the header's foot. */
export function fadeOf(d: number, h: number): number {
  const half = Math.max(1, h / 2)
  return Math.max(0, Math.min(1, (d + half) / half))
}
/** The header's cap: from 50 px before the sky's foot reaches the header's foot (`past` −50) to 10 px after (+10). */
export const capOf = (past: number) => Math.max(0, Math.min(1, (past + 50) / 60))
