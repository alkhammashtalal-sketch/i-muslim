// Add-on 0072-add76 §3: ayat al-kursi in the morning and evening adhkar, under a «في المسألة خلاف» box (CLAUDE.md §3
// rule 11: the fixed sentence, the texts with their references, no choice of ours, and the referral). Its data is
// data/ayat-alkursi.json; nothing is shown until the coordinator has reviewed it and every text in it is complete.
import data from '../../../../../data/ayat-alkursi.json'
import type { AdhkarPart, QuranRange } from './adhkar-model'

/** A text of the box, by its source (CLAUDE.md §2):
 *  - `hadeethenc`: the encyclopedia's hadith by its id (its text, grade, attribution and translation as the adhkar fetch them);
 *  - `sunnah`: sunnah.com (row ي), each field verbatim as on its page, with who graded and the link;
 *  - `dorar`: the name «الدرر السنية» and the page's link only, never a grade copied from its pages (add-on 0071-add10). */
export type KursiEvidence =
  | { key: string; src: 'hadeethenc'; id: string | null; pending?: string }
  | { key: string; src: 'sunnah'; text: string | null; narrator: string | null; takhrij: string | null; grade: string | null; link: string | null; pending?: string }
  | { key: string; src: 'dorar'; link: string | null; pending?: string }
/** The scholar's words (§2 row د): shown only once Talal has approved them as a named fatwa. */
export type KursiScholar = { text: string; title: string; url: string; approved: boolean } | null
export type KursiData = {
  status: string
  ayah: QuranRange
  parts: AdhkarPart[]
  before: string
  evidence: KursiEvidence[]
  scholar: KursiScholar
}

export const KURSI = data as unknown as KursiData

/** A text is complete when every field its source needs is there, and a Dorar row carries nothing but its link. */
export function evidenceComplete(e: KursiEvidence): boolean {
  if (e.src === 'hadeethenc') return !!e.id && /^\d+$/.test(e.id)
  if (e.src === 'dorar') return !!e.link && /^https:\/\/dorar\.net\//.test(e.link) && Object.keys(e).every((k) => ['key', 'src', 'link', 'pending'].includes(k))
  return !!(e.text && e.narrator && e.takhrij && e.grade && e.link && /^https:\/\/sunnah\.com\//.test(e.link))
}

/** Shown in a list only when reviewed, every row complete, and at least two texts shown with their grades (a disputed
 *  matter shows both sides, rules 10 and 11): a Dorar row is a link only, so it never counts as one of the two (Opus
 *  review, finding 1; its place in the box waits on Talal, CLAUDE.md §2). */
export function kursiShown(d: KursiData = KURSI): boolean {
  return d.status === 'reviewed' && d.evidence.every((e) => !e.pending && evidenceComplete(e)) && d.evidence.filter((e) => e.src !== 'dorar').length >= 2
}

/** The design check only (a build made with VITE_KURSI_PREVIEW=stub): the card with its texts' places, values «—». */
export const KURSI_PREVIEW = import.meta.env.VITE_KURSI_PREVIEW === 'stub'

/** Where the card goes in a list of ids: before `before` (the three Quls), else at the end of the day's adhkar, before
 *  the night's. -1 when the list is not one of its parts. */
export function kursiIndex(ids: string[], part: AdhkarPart | null, isNight: (id: string) => boolean, d: KursiData = KURSI): number {
  if (!part || !d.parts.includes(part)) return -1
  const at = ids.indexOf(d.before)
  if (at >= 0) return at
  const night = ids.findIndex(isNight)
  return night >= 0 ? night : ids.length
}
