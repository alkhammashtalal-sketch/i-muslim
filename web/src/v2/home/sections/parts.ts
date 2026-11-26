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
  /** reduced motion */
  still: boolean
}
export type NextProps = { lang: string; times: Times | null; now: Date; onCity: () => void }
export type AskProps = { children: ReactNode; dormant: boolean }

export type Part =
  /** `occasion`: the hero draws the occasion's pill (the band then does not); `rulesTop`: where the mushaf's margin
   *  rules start on the paper (the board's y at 430; none without it on a paper look that has none) */
  | { kind: 'hero'; C: ComponentType<{ d: HeroInfo }>; height: number; cls: string; occasion?: boolean; rulesTop?: number }
  | { kind: 'next'; C: ComponentType<NextProps> }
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
