// «حبر»'s day and night (relay/w1/topics/design-system-ink.md §5; QUEUE 15 Dec 03:45 §2), pure: «الحبر والورق» from
// Fajr to Maghrib and «الليل» from Maghrib to Fajr, from the app's own prayer-times engine for the saved place; where
// those cannot be had (no Fajr or Maghrib at a high latitude), the astronomical sunrise and sunset; where the Sun does
// not rise or set that day, or there is no place, 06:00 and 18:00 local. The light of the time inside each: «الفجر»
// until sunrise, «الضحى» until Asr, «العصر» until Maghrib; the night's first half «أول الليل», then «آخر الليل», and its
// last sixth «السَّحَر».
// The setting «المظهر»: auto with Fajr and Maghrib (the default), the phone's setting, always day, always night.
// The switch (createInkSwitch) moves only when it is asked to, on the app's opening, its return from the background, a
// move between screens or a change of the setting: no timer, so the page never changes under a reader's eyes.
// Tested in worker/test/ink-foundation-140.test.ts. Behind VITE_THEME_INK alone (theme/ink-runtime.ts).

export type InkStyle = 'ornate' | 'ink'
export type Appearance = 'auto' | 'system' | 'day' | 'night'
export type Variant = 'day' | 'night'
export type InkLight = 'fajr' | 'duha' | 'asr' | 'early' | 'late' | 'sahar'
export const APPEARANCES: readonly Appearance[] = ['auto', 'system', 'day', 'night']
export const INK_LIGHTS: readonly InkLight[] = ['fajr', 'duha', 'asr', 'early', 'late', 'sahar']

export type Ymd = { y: number; m: number; d: number }
/** The place as the app keeps it (daily/location.ts Place): what this engine reads of it. */
export type InkPlace = { lat: number; lng: number; timeZone: string }
/** The day's moments from the prayer-times engine (daily/prayer.ts DayTimes), any of them possibly invalid. */
export type DayMoments = { fajr: Date; sunrise: Date; asr: Date; maghrib: Date }
/** Where the day's bounds came from. */
export type Source = 'prayer' | 'sun' | 'clock'
/** One day's bounds: day from `dawn` to `dusk`; `sunrise` and `asr` split the day's light, when known. */
export type DayBounds = { dawn: Date; dusk: Date; sunrise: Date | null; asr: Date | null; source: Source }
export type InkState = { style: InkStyle; variant: Variant; light: InkLight; source: Source }

const ok = (d: Date | null | undefined): d is Date => d instanceof Date && Number.isFinite(d.getTime())
const MIN = 60_000

/** The calendar day of `at` in a time zone (as daily/prayer.ts ymdIn), or in the device's own zone without one. */
export function ymdOf(at: Date, timeZone?: string): Ymd {
  if (!timeZone) return { y: at.getFullYear(), m: at.getMonth() + 1, d: at.getDate() }
  const p = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(at)
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return { y: n('year'), m: n('month'), d: n('day') }
}
export const addDays = ({ y, m, d }: Ymd, k: number): Ymd => {
  const t = new Date(Date.UTC(y, m - 1, d + k))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}

/** The zone's offset from UTC at `at`, in minutes. */
function offsetMin(at: Date, timeZone: string): number {
  const p = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(at)
  const n = (t: string) => Number(p.find((x) => x.type === t)?.value)
  return (Date.UTC(n('year'), n('month') - 1, n('day'), n('hour') % 24, n('minute'), n('second')) - Math.floor(at.getTime() / 1000) * 1000) / MIN
}
/** `h`:00 on a calendar day, local to the zone (or the device without one). */
export function atLocal(day: Ymd, h: number, timeZone?: string): Date {
  if (!timeZone) return new Date(day.y, day.m - 1, day.d, h)
  const guess = Date.UTC(day.y, day.m - 1, day.d, h)
  const first = guess - offsetMin(new Date(guess), timeZone) * MIN
  return new Date(guess - offsetMin(new Date(first), timeZone) * MIN)
}

/** The astronomical sunrise and sunset (the Sun's upper limb at the horizon with refraction, −0.833°) of a calendar day
 *  at a place, by NOAA's sunrise equation; null when the Sun does not rise or does not set that day. */
export function sunTimes(day: Ymd, lat: number, lng: number): { rise: Date; set: Date } | null {
  const rad = Math.PI / 180
  // days since J2000.0 at the place's local noon
  const jd = Date.UTC(day.y, day.m - 1, day.d, 12) / 86_400_000 + 2_440_587.5
  const n = Math.round(jd - 2_451_545.0 + 0.0008 - lng / 360)
  const jStar = n - lng / 360
  const M = (357.5291 + 0.98560028 * jStar) % 360
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad)
  const lambda = (M + C + 180 + 102.9372) % 360
  const jTransit = 2_451_545.0 + jStar + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * lambda * rad)
  const sinDec = Math.sin(lambda * rad) * Math.sin(23.4397 * rad)
  const cosDec = Math.cos(Math.asin(sinDec))
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sinDec) / (Math.cos(lat * rad) * cosDec)
  if (!(cosH >= -1 && cosH <= 1)) return null
  const H = Math.acos(cosH) / rad
  const toDate = (j: number) => new Date(Math.round((j - 2_440_587.5) * 86_400_000))
  return { rise: toDate(jTransit - H / 360), set: toDate(jTransit + H / 360) }
}

/** One day's bounds: the prayer times' Fajr and Maghrib; else the Sun's rise and set; else 06:00 and 18:00. */
export function boundsOn(day: Ymd, place: InkPlace | null, moments: (day: Ymd) => DayMoments | null): DayBounds {
  if (place) {
    const t = moments(day)
    if (t && ok(t.fajr) && ok(t.maghrib) && t.fajr.getTime() < t.maghrib.getTime())
      return { dawn: t.fajr, dusk: t.maghrib, sunrise: ok(t.sunrise) ? t.sunrise : null, asr: ok(t.asr) ? t.asr : null, source: 'prayer' }
    const s = sunTimes(day, place.lat, place.lng)
    if (s && s.rise.getTime() < s.set.getTime()) return { dawn: s.rise, dusk: s.set, sunrise: null, asr: null, source: 'sun' }
  }
  const tz = place?.timeZone
  return { dawn: atLocal(day, 6, tz), dusk: atLocal(day, 18, tz), sunrise: null, asr: null, source: 'clock' }
}

/** The time's own variant and light at `now`, from the bounds of the day before, the day and the day after. */
export function naturalAt(now: Date, place: InkPlace | null, moments: (day: Ymd) => DayMoments | null): { variant: Variant; light: InkLight; source: Source } {
  const today = ymdOf(now, place?.timeZone)
  const b = boundsOn(today, place, moments)
  const t = now.getTime()
  if (t >= b.dawn.getTime() && t < b.dusk.getTime()) {
    const len = b.dusk.getTime() - b.dawn.getTime()
    const sunrise = b.sunrise ?? new Date(b.dawn.getTime() + len / 12)
    const asr = b.asr ?? new Date(b.dawn.getTime() + (len * 2) / 3)
    const light: InkLight = t < sunrise.getTime() ? 'fajr' : t >= asr.getTime() ? 'asr' : 'duha'
    return { variant: 'day', light, source: b.source }
  }
  // the night: from yesterday's Maghrib to today's Fajr, or from today's Maghrib to tomorrow's
  const [from, to] = t < b.dawn.getTime() ? [boundsOn(addDays(today, -1), place, moments).dusk, b.dawn] : [b.dusk, boundsOn(addDays(today, 1), place, moments).dawn]
  const span = to.getTime() - from.getTime()
  const f = span > 0 ? (t - from.getTime()) / span : 0
  return { variant: 'night', light: f < 1 / 2 ? 'early' : f < 5 / 6 ? 'late' : 'sahar', source: b.source }
}

/** «المظهر» over the time's own variant: auto follows it; the phone's setting, always day and always night decide the
 *  variant, and the light is the time's own when it is of that variant, else the variant's middle one. */
export function inkStateAt(style: InkStyle, appearance: Appearance, now: Date, place: InkPlace | null, moments: (day: Ymd) => DayMoments | null, systemDark: boolean): InkState {
  const nat = naturalAt(now, place, moments)
  const want: Variant = appearance === 'day' ? 'day' : appearance === 'night' ? 'night' : appearance === 'system' ? (systemDark ? 'night' : 'day') : nat.variant
  const light: InkLight = want === nat.variant ? nat.light : want === 'day' ? 'duha' : 'early'
  return { style, variant: want, light, source: nat.source }
}

/** What asks the switch to look again: never a timer. */
export type Reason = 'open' | 'resume' | 'navigate' | 'setting'
export const REASONS: readonly Reason[] = ['open', 'resume', 'navigate', 'setting']

export type SwitchDeps = {
  now: () => Date
  prefs: () => { style: InkStyle; appearance: Appearance }
  place: () => InkPlace | null
  moments: (day: Ymd) => DayMoments | null
  systemDark: () => boolean
  apply: (s: InkState, reason: Reason) => void
}
const same = (a: InkState | null, b: InkState) => !!a && a.style === b.style && a.variant === b.variant && a.light === b.light

/** The switch: it reads the time, the place and the setting only when `refresh` is called with one of its reasons,
 *  and applies a state only when it differs from the one shown. */
export function createInkSwitch(deps: SwitchDeps) {
  let shown: InkState | null = null
  return {
    refresh(reason: Reason): InkState {
      if (!REASONS.includes(reason)) return shown ?? inkStateAt('ornate', 'auto', deps.now(), null, () => null, false)
      const p = deps.prefs()
      const next = inkStateAt(p.style, p.appearance, deps.now(), deps.place(), deps.moments, deps.systemDark())
      if (!same(shown, next)) {
        shown = next
        deps.apply(next, reason)
      }
      return shown!
    },
    shown: () => shown,
  }
}

/** The page's colours for the bars: the background under the status bar, and whether its text is light. */
export const BAR_OF: Record<Variant, { theme: string; scheme: 'light' | 'dark' }> = {
  day: { theme: '#F4EFE5', scheme: 'light' },
  night: { theme: '#0D1828', scheme: 'dark' },
}
/** The deeper night's background (late night and «السحر»), as tokens-ink.css draws it. */
export const LATE_NIGHT_BG = '#0A1322'
export const themeColorOf = (s: InkState) => (s.variant === 'night' && s.light !== 'early' ? LATE_NIGHT_BG : BAR_OF[s.variant].theme)

/** The night's still stars, eighteen, the same every night, and none behind a word: they stand over the page's title alone,
 *  in the phone's status area (a star on the ra of «ربِّ» made it a zay, one among the month's digits a zero; the council of
 *  24 Dec, item 1). Clear of that area's own clock and battery too: along its foot, under them, and at its two edges beside
 *  them. x in % of the width, `up` in points from the area's foot, radius 0.5–1, opacity 0.18–0.5. */
export const STARS_H = 60
export function inkStars(seed = 7): { x: number; up: number; r: number; o: number }[] {
  let s = seed >>> 0
  const rnd = () => ((s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0) / 4_294_967_296)
  const R = [0.5, 0.6, 0.7, 0.8, 1.0]
  return Array.from({ length: 18 }, (_, i) => {
    const foot = i < 12
    // along the foot one in each twelfth of the width, so they neither crowd nor stand in a row; at the edges, by turns
    const x = foot ? 2 + ((i + rnd()) * 96) / 12 : i % 2 ? 1 + rnd() * 4 : 95 + rnd() * 4
    const up = foot ? 1.5 + rnd() * 9.5 : 13 + rnd() * (STARS_H - 15)
    return { x: Math.round(x * 10) / 10, up: Math.round(up * 10) / 10, r: R[Math.floor(rnd() * R.length)], o: Math.round((0.18 + rnd() * 0.32) * 100) / 100 }
  })
}
