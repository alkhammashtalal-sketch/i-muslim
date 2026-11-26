// The parts a look's chunk gives the home (add-on 0072-add255 §3): each chunk (codex/Codex1.tsx, glass/Sky1.tsx, …)
// exports `PARTS`, its section skins by id, and `bodySkin`, the frame of «يومك»'s sections it draws. MihrabHome.tsx
// loads a chunk only when the look (or an address override) uses one of its skins, and gives every part the same data,
// computed once (behaviour and data live once, §1).
import type { ComponentType, ReactNode } from 'react'
import type { YourDaySkin } from './context'
import type { SkyKey, Times } from '../mihrab/sunpath'
import type { PrayerKey } from '../mihrab/geo'
import type { MihrabHeader } from '../mihrab/MihrabHome'

/** What every hero is given (the data of the default look's hero, made once). */
export type HeroInfo = {
  header: MihrabHeader
  lang: string
  /** the city, or nothing */
  city: string | null
  /** «٢٧°» (one isolate), or nothing */
  temp: string | null
  /** «صحو», or nothing */
  weather: string | null
  hijri: { day: string; month: string; year: string } | null
  gDate: string
  /** the occasion's pill, or nothing */
  occasion: ReactNode
  /** the golden Kaaba (§2.6) and its line */
  kaaba: ReactNode
  kaabaLabel: ReactNode
  /** the sky of the hour and whether it is day (§2.3) */
  sky: SkyKey
  day: boolean
  times: Times | null
  now: Date
  next: PrayerKey | null
  /** each prayer's time as the hero writes it (no «ص/م») */
  at: Record<PrayerKey, string>
  /** reduced motion */
  still: boolean
}
/** `kaaba`, `kaabaLabel`, `occasion`: for a card that draws them (the Sky ٢ and ٣ cards); null when another section does */
export type NextProps = { lang: string; times: Times | null; now: Date; onCity: () => void; kaaba?: ReactNode; kaabaLabel?: ReactNode; occasion?: ReactNode }
export type AskProps = { children: ReactNode; dormant: boolean; onAsk?: (q: string) => void }

export type Part =
  /** `occasion`: the hero draws the occasion's pill (the band then does not); `rulesTop`: where the mushaf's margin
   *  rules start on the paper (the board's y at 430; none without it on a paper look that has none) */
  | { kind: 'hero'; C: ComponentType<{ d: HeroInfo }>; height: number; cls: string; occasion?: boolean; rulesTop?: number }
  /** `qibla`: the card draws the golden Kaaba and the occasion (the hero then does not) */
  | { kind: 'next'; C: ComponentType<NextProps>; qibla?: boolean }
  | { kind: 'ask'; C: ComponentType<AskProps>; band?: string }
  | { kind: 'footer'; C: ComponentType<{ text: string }> }
  | { kind: 'base'; C: ComponentType<{ sky: SkyKey }> }
  | { kind: 'band'; C: ComponentType<{ d: HeroInfo }> }

export type LookChunk = {
  PARTS: Record<string, Part>
  /** «يومك»'s tiles, the Name and the cards under this chunk's skins (ids it does not know: null) */
  bodySkin: (lang: string, three: { tiles: string; name: string; cards: string }) => YourDaySkin
  /** the body skin ids it draws */
  BODY: readonly string[]
}

/** A look's own sky at the hour (the sky lives once, §1): the board's by day (its gradient as it is), the stage-A state
 *  of the hour otherwise (THEMES: before Fajr, after Maghrib, night), with the clouds dimmed as stage A dims them. */
export function skyAt(sky: SkyKey, themes: Record<SkyKey, { sky: string; clouds: number; cfilter: string }>): { bg?: string; cloud: (o: number) => { opacity: number; filter?: string } } {
  if (sky === 'noon' || sky === 'maghrib') return { cloud: (o) => ({ opacity: o }) }
  const T = themes[sky]
  return { bg: `linear-gradient(180deg,${T.sky})`, cloud: (o) => ({ opacity: +(o * T.clouds).toFixed(2), ...(T.cfilter ? { filter: T.cfilter } : {}) }) }
}
