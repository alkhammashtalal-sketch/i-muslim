// The disputed matters of rule 11 (CLAUDE.md §3), filled by add-on 0072-add157 §4.1: config/disputed-topics.json. A topic
// names the published fatwas of our index (D1 `fatwas`) that state the matter and the scholars' difference in their own
// words, and the ayat and HadeethEnc hadiths of D1 `passages` it rests on. Matching needs no model: whole-word phrases on
// the normalized question, every group of a topic by one of its phrases. A follow-up question (src/followup.ts) is
// matched with the question before it, and only a topic the earlier question did not name already counts (so «وماذا
// عن الجنب؟» after «هل تقرأ الحائض القرآن؟» names the junub's reading, and «وهل تقضي الصلاة؟» names nothing new).
import topicsConfig from './config/disputed-topics.json'
import { stripPrefixes, tokenize } from './lib/normalize.ts'

export type Topic = { id: string; match: string[][]; fatwas: string[]; evidence: string[] }
/** A legacy entry is a plain phrase (the reviewer's first form): a topic of one group of one phrase, no texts named. */
type Entry = string | Topic

const asTopic = (e: Entry, i: number): Topic => (typeof e === 'string' ? { id: `phrase-${i}`, match: [[e]], fatwas: [], evidence: [] } : e)
export const TOPICS: Topic[] = (topicsConfig.topics as Entry[]).map(asTopic)

const norm = (s: string) => tokenize(s).join(' ')

/** The question's words and their forms without prefixes, and its normalized text for phrases. */
function bagOf(q: string): { words: Set<string>; text: string } {
  const words = new Set<string>()
  const toks = tokenize(q)
  for (const w of toks) {
    words.add(w)
    const st = stripPrefixes(w)
    if (st.length >= 2) words.add(st)
  }
  return { words, text: ` ${toks.join(' ')} ` }
}

function phraseHits(p: string, bag: { words: Set<string>; text: string }): boolean {
  const n = norm(p)
  if (!n) return false
  if (n.includes(' ')) return bag.text.includes(` ${n} `)
  if (bag.words.has(n)) return true
  const st = stripPrefixes(n)
  return st.length >= 2 && bag.words.has(st)
}

/** Every topic the text names, in the file's order. */
export function topicsOf(q: string, topics: Topic[] = TOPICS): Topic[] {
  const bag = bagOf(q)
  return topics.filter((t) => t.match.length > 0 && t.match.every((g) => g.some((p) => phraseHits(p, bag))))
}

/** The topic of a question: its own first; for a follow-up (`prev` given), else the first topic the two together name
 *  that the earlier question alone did not. */
export function topicOf(q: string, prev?: string | null, topics: Topic[] = TOPICS): Topic | null {
  const own = topicsOf(q, topics)
  if (own.length) return own[0]
  if (!prev) return null
  const before = new Set(topicsOf(prev, topics).map((t) => t.id))
  return topicsOf(`${prev} ${q}`, topics).find((t) => !before.has(t.id)) ?? null
}
