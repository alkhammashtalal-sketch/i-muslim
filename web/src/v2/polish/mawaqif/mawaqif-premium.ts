// The adhkar and situations screen in the premium design (relay/w1/topics/mawaqif-premium.md B10, Talal 13 Dec 20:37–
// 20:45; the approved board (ب), relay/w1/0072-review-queue/design-audit/mawaqif/models_mq_B.html, and its final
// models_final.html), behind VITE_POLISH_EMPTY: what is pure in it, shared by the page (AdhkarPremium.tsx), the adhkar
// page's switch (Adhkar.tsx), the situation's page (Mawaqif.tsx) and the unit test (worker/test/mawaqif-premium-140.test.ts).
// Nothing here holds a dhikr, a hadith or a name of a situation: the situations and their names are data/mawaqif.json's,
// the sections' names the adhkar page's own (strings-tools.ts), the hadiths the Worker's.
import type { AdhkarPart } from '../../daily/adhkar/adhkar-model'
import { ADHKAR_SECTIONS, type AdhkarSection, type Situation } from '../../daily/mawaqif/mawaqif-model'

/** Item 3: the 28 situations in five groups, in the topic's order. `wide`: the group's cards span two columns (fasting). */
export const MQ_GROUPS = [
  { key: 'groupDay', ids: ['waking', 'home', 'toilet', 'mosque', 'adhan', 'food', 'clothes', 'sleep'] },
  { key: 'groupSky', ids: ['travel', 'rain', 'wind', 'crescent'] },
  { key: 'groupFasting', ids: ['fasting', 'iftar'], wide: true },
  { key: 'groupStates', ids: ['distress', 'anger', 'pain', 'calamity', 'fear', 'debt', 'istikhara', 'dream'] },
  { key: 'groupPeople', ids: ['sneeze', 'sick', 'condolence', 'majlis', 'graves', 'marriage'] },
] as const satisfies readonly { key: string; ids: readonly string[]; wide?: boolean }[]
export type GroupKey = (typeof MQ_GROUPS)[number]['key']

/** The groups with the situations the table shows, in order; a group with none of them is left out. */
export function groupsOf(list: Situation[]): { key: GroupKey; wide: boolean; items: Situation[] }[] {
  const by = new Map(list.map((s) => [s.id, s]))
  return MQ_GROUPS.map((g) => ({ key: g.key, wide: 'wide' in g && !!g.wide, items: g.ids.map((id) => by.get(id)).filter((s): s is Situation => !!s) })).filter((g) => g.items.length > 0)
}

/** Item 4: «أذكار وأدعية», HadeethEnc's sections by their current names, in the topic's order. */
export const DUAS_CATS = ['465', '313', '302', '307', '308'] as const
export type DuasCat = (typeof DUAS_CATS)[number]
export const isDuasCat = (c: string): c is DuasCat => (DUAS_CATS as readonly string[]).includes(c)

/** Item 5: the sections that moved into a situation's page, under «أذكار أخرى في الموضوع» (the home and the mosque). */
export const MORE_OF: Readonly<Record<string, '303' | '306'>> = { home: '303', mosque: '306' }

/** Item 1: the three time cards, in the board's order (the morning first, at the start of the line). */
export const TIME_PARTS: readonly AdhkarPart[] = ['morning', 'evening', 'night']

/** Item 2: the switch's two choices, as the page's ?part= names them (the situations' value is the old tab's, so
 *  /mawaqif and its links still land on it). */
export const MQ_HOME = 'mawaqif'
export const DUAS_HOME = 'duas'
export type HomeChoice = typeof MQ_HOME | typeof DUAS_HOME
export const isHome = (c: string | null): c is HomeChoice => c === MQ_HOME || c === DUAS_HOME

/** Item 6: the adhkar page's sections drawn from the situations' table (travel, sleep, the restroom, food, fasting) are
 *  cards on this screen, so the screen offers no button for them. They stay in the code (ADHKAR_SECTIONS, SectionCards)
 *  and an old link to one (?part=travel) still opens it. */
export const HIDDEN_SECTIONS = Object.keys(ADHKAR_SECTIONS) as AdhkarSection[]

/** Everything the premium screen offers to open, in its order: the three lists, the situations by group, the sections. */
export function premiumChoices(list: Situation[]): string[] {
  return [...TIME_PARTS, ...groupsOf(list).flatMap((g) => g.items.map((s) => `mawaqif:${s.id}`)), ...DUAS_CATS]
}

/** The view-transition name the situation's icon carries from its card into its page's header (motion-premium.md B10). */
export const ICON_VT = 'mq-icon'
