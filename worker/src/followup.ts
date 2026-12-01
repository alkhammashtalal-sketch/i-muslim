// Fix «followup» (add-on 0072-add157 §4.3: «أسئلة المتابعة في المحادثة نفسها تعمل وتبني على ما قبلها»): the app sends,
// with a question asked in the same conversation, the question before it and the ids of the texts its card showed
// (`prev`). Within the one call of rule 5 (CLAUDE.md §3): nothing is generated from it. The earlier question is context
// for the model's choice and for the search words of «understand»; the earlier texts are read again from D1 by their ids
// and offered among the passages, so «وما الدليل؟» can be answered by the very texts shown before. The disputed topics
// (src/topics.ts) are matched with it, and the answers' cache key holds it, so a follow-up's answer is never served for
// the question asked alone, nor the other way round. Neither question is stored or logged.
import { isStopword, tokenize } from './lib/normalize.ts'

/** clarify: the question is a choice tapped on an abstain's suggestions (fix «clarify», add-on 0072-add262 §1), sent back
 *  with the abstain's own `prev`; the apps before it never send it. */
export type Prev = { q: string; ids: string[]; clarify?: true }

/** The ids a card may name: an ayah, a HadeethEnc hadith, a creed passage. */
const ID = /^(quran:\d{1,3}:\d{1,3}|hadith:\d{1,7}|aqeedah:[a-z0-9_:-]{1,40})$/
export const PREV_MAX_IDS = 6
const MAX_CHARS = 500

/** The request's `prev`, checked: a question of at most 500 characters and at most six known ids; anything else, none. */
export function prevOf(x: unknown): Prev | null {
  if (!x || typeof x !== 'object') return null
  const o = x as { q?: unknown; ids?: unknown; clarify?: unknown }
  const q = typeof o.q === 'string' ? o.q.trim() : ''
  if (!q || q.length > MAX_CHARS) return null
  const ids = (Array.isArray(o.ids) ? o.ids : []).filter((i): i is string => typeof i === 'string' && ID.test(i))
  return { q, ids: [...new Set(ids)].slice(0, PREV_MAX_IDS), ...(o.clarify === true ? { clarify: true as const } : {}) }
}

/** Words a follow-up opens with, normalized (Arabic and English; the other languages are read by the model). */
const OPENERS = new Set(['وماذا', 'فماذا', 'ماذا عن', 'وما', 'وهل', 'فهل', 'وكيف', 'فكيف', 'ومتي', 'واذا', 'فاذا', 'وان', 'طيب', 'ولو', 'وايضا', 'what about', 'how about', 'and', 'also', 'so', 'then'])
/** Asking for the earlier answer's evidence or detail: answered from its texts. */
const ASKS_MORE = /(^|\s)(الدليل|دليل|دليله|دليلها|المصدر|تفصيل|بالتفصيل|وضح|اشرح|evidence|proof|source|explain)(\s|$)/

/** A question that leans on the one before it: one word of its own, or an opener such as «وماذا عن…», «وهل…», or a
 *  request for the evidence. A new question in the same conversation is read on its own. */
export function isFollowUp(q: string): boolean {
  const words = tokenize(q)
  if (!words.length) return false
  const head = words.slice(0, 2).join(' ')
  if (OPENERS.has(words[0]) || OPENERS.has(head)) return true
  if (ASKS_MORE.test(` ${words.join(' ')} `)) return true
  // One word of its own («والنفساء؟», «لماذا؟»): it cannot stand alone.
  return words.filter((w) => !isStopword(w)).length <= 1
}

/** What the search reads for a follow-up: the earlier question, then this one. */
export const searchTextOf = (q: string, prev: Prev | null, follow: boolean) => (prev && follow ? `${prev.q}\n${q}` : q)
