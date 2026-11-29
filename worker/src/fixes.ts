// Reply 0071 §2: the fixes to «اسأل», each behind its own name so each is measured on its own (eval/run-basic.mjs) on
// env v11 before any reaches next. env.ASK_FIXES lists the ones on, comma-separated; the evaluation runner may name
// others for its own requests only (admin routes open, with the token), as with `hadith`. Off, nothing differs.
//   level:      the gate's "general" rules skipped, and D the personal case alone (0069-add6 §1, 0071 §2.4)
//   phrase:     the question's words searched as a phrase too, for a partial or approximate quote (0071 §2.2)
//   understand: the model gives the search words and the text meant, and writes nothing shown (0071 §2.3)
//   grade-tr:   «هل حديث كذا صحيح؟» in the reader's language, against HadeethEnc's own translation (0071 §2.5)
//   grade-near: no wording matches: the hadith nearest by meaning, above a score and a margin set by measurement (§2.5)
//   evidence:   a personal case stays referred, with the text the general ruling rests on (0071 §4.4, 0069-add6 §2 أ)
//   hadith-answer: the hadiths the block kept answer alone when the ayat and creed passages do not (0071 §2.1, measured)
//   fatwa-ref:  a personal case stays referred, with one published fatwa on a general question of the same matter,
//               chosen by the model among those found and shown verbatim (reply 0072 item 13, 0069-add6 §2 ب; src/fatwa.ts)
//   same-matter: the model keeps a passage only when its own text is about the very act or matter asked (the Sharia
//               review, add-on 0072-add155 §6: «كيف يصلي المريض؟» was answered with al-Baqarah 184, the sick person's
//               fast; eval/sharia-155.v1.jsonl s155-02); and a report of one place's or one person's practice is not the
//               answer for everyone on its own (s155-05). In the prompt only (src/prompt.ts); off until measured on v11.
//   all-evidence: add-on 0072-add157 §4.1 «الجواب بكل الأدلة المعتبرة في المسألة بمراجعها، والخلاف صريحًا إن وُجد»: a
//               disputed topic (config/disputed-topics.json, src/topics.ts) shows its fatwas verbatim with their scholars,
//               numbers and pages, and its ayat and hadiths; a question the model finds disputed shows the passages it
//               chose and the hadiths the block kept, not the passages sent alone. To an app that knows it (`v` 2) both
//               come as an answer card that says «هذه المسألة فيها أكثر من قول عند أهل العلم», with nothing generated;
//               to the apps before it, as the disputed referral they show. Never cached (rule 8). Add-on 0072-add158 §1.3
//               (Talal 16 October, «حتى الأشياء اللي محتاجة فتوى … تدوّر له فتوى … وتعطيها»): a level C is not an empty
//               referral when we hold a text or a published fatwa on it: the gate's C shows its topic, or the texts it
//               rests on and (with «fatwa-ref») the fatwas of our index on that very matter; the model's C its texts and
//               those fatwas (src/ask.ts gateCReply, withFatwasC). The model only chooses; with nothing found, as before.
//   hadith-lex: add-on 0072-add157 §4.4: the lexicon's phrases alone as a list of their own in the hadiths' keyword
//               table (src/retrieve.ts), so «كيف يصلي المريض؟» offers «صل قائما، فإن لم تستطع فقاعدا…» (eval s155-02).
//   followup:   add-on 0072-add157 §4.3: a question asked in the same conversation, with the question before it and the
//               ids its card showed (`prev`), read in its light (src/followup.ts). Without `prev`, nothing differs.
//   clarify:    add-on 0072-add262 §1: an abstain stays as it is, and may carry stored questions and near texts the model
//               chose by label (src/clarify.ts); with «followup», a choice tapped on them (its `prev` marked clarify) is
//               searched with the question before it. Never cached; not part of the key.
import type { Env } from './index'

export const FIXES = ['level', 'phrase', 'understand', 'grade-tr', 'grade-near', 'evidence', 'hadith-answer', 'fatwa-ref', 'same-matter', 'all-evidence', 'followup', 'hadith-lex', 'clarify'] as const
export type Fix = (typeof FIXES)[number]
export type Fixes = ReadonlySet<Fix>

const parse = (xs: unknown[]): Set<Fix> => new Set(xs.map((x) => String(x).trim()).filter((x): x is Fix => (FIXES as readonly string[]).includes(x)))

/** The fixes on for a request: the evaluation runner's list when it gives one, else env.ASK_FIXES. */
export function fixesOf(env: Env, override?: unknown): Fixes {
  if (Array.isArray(override)) return parse(override)
  return parse((env.ASK_FIXES ?? '').split(','))
}

/** The fixes that change only what is never cached (a referral, a disputed matter: rule 8), or nothing without a key of
 *  their own (followup: the earlier question is part of the key itself, src/ask.ts): not part of the key, so turning one
 *  on does not set every cached answer aside (add-on 0072-add69 §2: fatwa-ref on next without emptying «اسأل»'s cache). */
const REFERRAL_ONLY: readonly Fix[] = ['fatwa-ref', 'all-evidence', 'followup', 'clarify']
/** Part of the answers' cache key, so an answer made with a fix is never served without it, nor the other way round. */
export const fixesKey = (f: Fixes) => [...f].filter((x) => !REFERRAL_ONLY.includes(x)).sort().join(',')
