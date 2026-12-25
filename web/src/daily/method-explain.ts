// «كيف تُحسب المواقيت» (add-on 0072-add174 §2, idea #3 of research-1.3): what the times page says of its own
// calculation, read from the parameters the times are computed with (prayer.ts methodParams, adhan 4.4.4), never
// written from memory: the Fajr and Isha angles (or Isha's minutes after Maghrib), Maghrib at sunset or by its angle,
// the Asr shadow of the chosen school, the minutes the method itself adds, Umm al-Qura's Ramadan Isha, the seasonal
// twilight of the Moonsighting Committee's method, and the high-latitude rule where the place is far from the equator. Pure, no
// React: worker/test/times-explain-0072-add174.test.ts.
import { HighLatitudeRule, Madhab } from 'adhan'
import { methodParams, ramadanIshaApplies, type AsrSchool, type LatLng, type Method } from './prayer'

export type Timed = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type MethodFacts = {
  method: Method
  /** The sun's depression below the horizon at Fajr, in degrees. */
  fajrAngle: number
  /** Isha by the sun's depression, or a fixed interval after Maghrib (Umm al-Qura, Qatar). */
  isha: { kind: 'angle'; deg: number } | { kind: 'interval'; min: number }
  /** Maghrib at sunset, or by the sun's depression (Tehran). */
  maghrib: { kind: 'sunset' } | { kind: 'angle'; deg: number }
  /** Asr: the shadow's length over its noon length, in object lengths (1 the majority's, 2 the Hanafi). */
  asrShadow: 1 | 2
  asrSchool: AsrSchool
  /** The minutes the method itself adds to a time (adhan's methodAdjustments), in the day's order; none when it adds none. */
  adds: [Timed, number][]
  /** Umm al-Qura: Isha two hours after Maghrib in Ramadan (prayer.ts). */
  ramadanIsha: boolean
  /** The Moonsighting Committee's method: Fajr and Isha follow the season (adhan's seasonal twilight). */
  seasonal: boolean
  /** Past 48° north or south (the seventh of the night, prayer.ts): Fajr and Isha may come from a part of the night. */
  highLatitude: boolean
}

const ORDER: readonly Timed[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']

/** The facts of a method and an Asr school, at a place when one is given (for the high-latitude rule). */
export function methodFacts(method: Method, asrSchool: AsrSchool, at?: LatLng): MethodFacts {
  const p = methodParams(method, asrSchool, at)
  return {
    method,
    fajrAngle: p.fajrAngle,
    isha: p.ishaInterval > 0 ? { kind: 'interval', min: p.ishaInterval } : { kind: 'angle', deg: p.ishaAngle },
    maghrib: p.maghribAngle > 0 ? { kind: 'angle', deg: p.maghribAngle } : { kind: 'sunset' },
    // adhan's shadowLength: the Shafi'i (the majority's) 1, the Hanafi 2
    asrShadow: p.madhab === Madhab.Hanafi ? 2 : 1,
    asrSchool,
    adds: ORDER.filter((k) => p.methodAdjustments[k]).map((k) => [k, p.methodAdjustments[k]] as [Timed, number]),
    ramadanIsha: ramadanIshaApplies(method),
    // adhan's own branch for this method (PrayerTimes: seasonAdjustedMorningTwilight / EveningTwilight)
    seasonal: p.method === 'MoonsightingCommittee',
    highLatitude: !!at && p.highLatitudeRule === HighLatitudeRule.SeventhOfTheNight,
  }
}
