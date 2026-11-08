// The hadiths' block (0048-add8): beside the passages, never among them. Retrieval offers the best few hadiths of their
// own lists (retrieve.ts, `hadiths`); a small model call of its own, made beside the answer's call and blind to it,
// keeps 0, 1 or 2 that answer the question directly. The answer's call does not see them and its instructions are
// unchanged. The model writes no text here: it returns ids from those offered, and the card shows their D1 rows.
import type { Lang } from '../../shared/api'
import type { ChatMessage } from './llm'

export const BLOCK_MAX = 2
/** Each candidate's text is cut for the prompt only (the card shows the row whole). */
const PROMPT_CHARS = 700

export type BlockCandidate = { id: string; text: string; textEn?: string | null; grade?: string }

/** Fix «same-matter» (src/fixes.ts; add-on 0072-add157 §4.4): a hadith in which the Prophet ﷺ commands, does or allows
 *  the very act asked about answers a question on its ruling or its manner, even if its words are not the question's. */
export const BLOCK_SAME_MATTER =
  'A hadith answers a question about the ruling or the manner of an act when, in its own words, the Prophet ﷺ commands that very act, forbids it, allows it, does it or describes how it is done ("how does the sick person pray?", "what establishes the start of Ramadan?", "may the traveller shorten the prayer?"): choose it even if it does not repeat the question\'s words. A hadith about another act, or one that only shares a word, still does not answer.'

/** prev: the question before this one, for a follow-up (fix «followup», src/followup.ts). sameMatter: fix «same-matter». */
export function blockMessages(q: string, candidates: BlockCandidate[], prev?: string | null, sameMatter = false): ChatMessage[] {
  const system = [
    'You choose hadiths that answer a question directly. You are given the question and a numbered list of hadiths.',
    `Return JSON only: {"ids": [...]} with at most ${BLOCK_MAX} ids copied exactly from the list, the hadiths whose own words answer the question itself.`,
    'Return {"ids": []} when none answers it directly: a hadith on a nearby topic, or one that only mentions a word of the question, does not.',
    'Questions about the Quran, its stories, or a definition from the creed are answered by the Quran and the creed books; choose a hadith for them only when its words state the answer.',
    ...(sameMatter ? [BLOCK_SAME_MATTER] : []),
    'Write nothing else: no explanation, no text of a hadith.',
  ].join('\n')
  const list = candidates
    .map((c) => {
      const t = c.text.length > PROMPT_CHARS ? `${c.text.slice(0, PROMPT_CHARS)}…` : c.text
      const en = c.textEn ? `\nEnglish: ${c.textEn.length > PROMPT_CHARS ? `${c.textEn.slice(0, PROMPT_CHARS)}…` : c.textEn}` : ''
      return `[${c.id}]${c.grade ? ` (${c.grade})` : ''}\n${t}${en}`
    })
    .join('\n\n')
  return [
    { role: 'system', content: system },
    { role: 'user', content: `${prev ? `Earlier question in the same conversation (context only): ${prev}\nQuestion (it may lean on the earlier one): ` : 'Question: '}${q}\n\nHadiths:\n${list}` },
  ]
}

/** The ids the model kept: only those offered, each once, at most two, in its order. Anything else: none. The model
 *  sometimes writes an offered id without its «hadith:» (measured on v11, add-on 0072-add157 §4.4: {"ids":["65492"]}
 *  for hadith:65492): read as that id when it is one offered, never as any other. */
export function blockIds(raw: unknown, offered: string[]): string[] {
  const ids = (raw as { ids?: unknown } | null)?.ids
  if (!Array.isArray(ids)) return []
  const out: string[] = []
  for (const x of ids) {
    const v = typeof x === 'number' && Number.isInteger(x) ? String(x) : x
    if (typeof v !== 'string') continue
    const id = offered.includes(v) ? v : /^\d{1,7}$/.test(v.trim()) && offered.includes(`hadith:${v.trim()}`) ? `hadith:${v.trim()}` : null
    if (id && !out.includes(id)) out.push(id)
  }
  return out.slice(0, BLOCK_MAX)
}

/** The block's title in the card, our interface words (0048-add8 §4). */
export const FROM_SUNNAH: Record<Lang, string> = {
  ar: 'من السنة',
  en: 'From the Sunnah',
  ur: 'سنت سے',
  id: 'Dari Sunnah',
  ms: 'Daripada Sunnah',
  tr: 'Sünnetten',
  fr: 'De la Sunna',
  es: 'De la Sunna',
  bn: 'সুন্নাহ থেকে',
  hi: 'सुन्नत से',
  // wave 1 (shared/langs.ts): machine translations like the eight, marked as the interface marks them
  fa: 'از سنت',
  ru: 'Из Сунны',
  zh: '来自圣行',
  sw: 'Kutoka kwenye Sunna',
  ha: 'Daga Sunnah',
  de: 'Aus der Sunna',
  ps: 'له سنتو څخه',
  uz: 'Суннатдан',
  bs: 'Iz sunneta',
  so: 'Ka mid ah Sunnada',
  // wave 2 (shared/langs.ts), the same
  am: 'ከሱና',
  yo: 'Lati inu Sunnah',
  tl: 'Mula sa Sunnah',
  ta: 'சுன்னாவிலிருந்து',
  ml: 'സുന്നത്തിൽ നിന്ന്',
  ku: 'لە سوننەتەوە',
  th: 'จากซุนนะฮ์',
  vi: 'Từ Sunnah',
  ja: 'スンナより',
  pt: 'Da Sunnah',
  it: 'Dalla Sunna',
  az: 'Sünnədən',
}
