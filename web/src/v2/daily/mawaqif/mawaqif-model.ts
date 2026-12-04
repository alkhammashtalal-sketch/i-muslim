// «أذكار المواقف» (reply 0050): the situations and their adhkar from data/mawaqif.json, each dhikr a hadith's own words.
// Nothing is shown until the coordinator has reviewed the table (status «reviewed»); a test may show the draft by
// setting globalThis.__mawaqifPreview (e2e only, as the word meanings' sample).
import data from '../../../../../data/mawaqif.json'
import type { Lang } from '../../../../../shared/api'
import { localizeData } from '../../../i18n/pack-core'
import { mawaqifShown } from './mawaqif-shown'
import type { QuranRange } from '../adhkar/adhkar-model'

export type MawaqifItem = {
  hadith: string
  kind: 'say' | 'action' | 'quran'
  segments: string[]
  /** «quran»: the suras (or ayat) recited, from the Mushaf data (0049-add1 ج). */
  quran?: QuranRange[]
  quranLinks?: boolean
  /** Parallel to segments: the narrator's words kept in place inside the box, set smaller (0050-add1 ج, 3293). */
  asides?: boolean[]
  count?: number
  grade: string
  attribution: string | null
  /** A line of the takhrij itself, cut from `attribution` as written, shown under the box (0072-add38 §1: 6177, where
   *  the box ends before the words the takhrij says are not in the sound narrations). */
  note?: string
  intro: Record<Lang, string>
  /** add-on 0072-add279 (batch 2): proposed to the coordinator; in no situation until the review takes the mark off */
  proposed?: string
}
export type MawaqifStage = { id: string | null; name?: Record<Lang, string>; items: MawaqifItem[] }
export type Situation = { id: string; icon: string; name: Record<Lang, string>; proposed?: boolean; stages: MawaqifStage[] }
type Doc = { status: string; situations: Situation[] }
// The situations' names and intro lines in the later languages from their packs (web/src/i18n/pack-core.ts).
const DOC = localizeData('data/mawaqif.json', data) as unknown as Doc

// Shown once reviewed, or in a test's preview (mawaqif-shown.ts: the home page asks it without the situations' texts).
export { mawaqifShown }
// add-on 0072-add279: a proposed item is left out (it is the last of its situation, so the others keep their places and
// their keys «mq:<situation>-<index>»), unless a test previews it (e2e only, as the adhkar's __adhkar279Preview).
const preview279 = () => !!(globalThis as { __adhkar279Preview?: boolean }).__adhkar279Preview
let shownCache: { preview: boolean; list: Situation[] } | null = null
function shownSituations(): Situation[] {
  const preview = preview279()
  if (shownCache?.preview !== preview)
    shownCache = { preview, list: DOC.situations.map((s) => ({ ...s, stages: s.stages.map((st) => ({ ...st, items: st.items.filter((it) => !it.proposed || preview) })) })) }
  return shownCache.list
}
export const situations = (): Situation[] => (mawaqifShown() ? shownSituations() : [])
export const situation = (id: string) => situations().find((s) => s.id === id) ?? null

/** One page of a situation: a stage's item, in order, across the stages. */
export type MawaqifStep = { stage: MawaqifStage; item: MawaqifItem; index: number }
export const stepsOf = (s: Situation): MawaqifStep[] =>
  s.stages.flatMap((stage) => stage.items.map((item) => ({ stage, item }))).map((x, index) => ({ ...x, index }))

/** The words of a box: the segments joined by a comma, nothing of ours between (as the adhkar's, 0049 د). */
export const boxText = (segs: string[]) => segs.reduce((acc, x) => (acc ? `${acc}${/[،,.؛:]$/.test(acc) ? ' ' : '، '}${x}` : x), '')

/** /mawaqif, /mawaqif/auto, /mawaqif/<situation> (the app's link imuslim://mawaqif/<situation>?step=<stage>). */
/** …and ?i=<n>, the n-th dhikr of the situation (0-based), where the adhkar widget's page was (add-on 0072-add247 §1.1). */
export function mawaqifRoute(pathname: string, search: string): { page: 'grid' } | { page: 'auto' } | { page: 'situation'; id: string; step: string | null; item?: number } | null {
  const m = /^\/mawaqif(?:\/([a-z_]+))?\/?$/.exec(pathname)
  if (!m) return null
  if (!m[1]) return { page: 'grid' }
  if (m[1] === 'auto') return { page: 'auto' }
  const q = new URLSearchParams(search)
  const i = q.get('i')
  return { page: 'situation', id: m[1], step: q.get('step'), ...(i && /^\d{1,3}$/.test(i) ? { item: Number(i) } : {}) }
}

/** The page a situation opens at: the widget's dhikr, else its stage's first, else the first. */
export function firstStep(steps: MawaqifStep[], step: string | null, item?: number | null): number {
  if (item != null && item >= 0 && item < steps.length) return item
  return Math.max(0, step ? steps.findIndex((x) => x.stage.id === step) : 0)
}

/** The adhkar page's sections from this table (0050 ب): travel, sleep with waking, the restroom, food; and fasting all
 *  year (add-ons 0072-add34 §ب8, 0072-add38 §1). */
export const ADHKAR_SECTIONS = { travel: ['travel'], sleep: ['sleep', 'waking'], toilet: ['toilet'], food: ['food'], fasting: ['fasting'] } as const
export type AdhkarSection = keyof typeof ADHKAR_SECTIONS
export const isSection = (c: string): c is AdhkarSection => c in ADHKAR_SECTIONS
export const sectionsShown = (): AdhkarSection[] => (mawaqifShown() ? (Object.keys(ADHKAR_SECTIONS) as AdhkarSection[]).filter((k) => ADHKAR_SECTIONS[k].some((id) => situation(id))) : [])
export const sectionItems = (k: AdhkarSection): { situation: Situation; step: MawaqifStep }[] =>
  ADHKAR_SECTIONS[k].flatMap((id) => {
    const s = situation(id)
    return s ? stepsOf(s).map((step) => ({ situation: s, step })) : []
  })
