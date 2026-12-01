// The interface languages: one registry, shared/langs.ts (the ten, and the later languages with their packs).
import type { Lang } from './langs'
export type { Lang }
/** `ml`: the content language of the ayat's meanings when it differs from the interface language (reply 0033 §أ1). */
/** canWait: the client understands «in review» (PendingResponse) and asks by the id. Without it (the apps released before
 *  the queue: iOS 1.0.0) the answer comes in the reply as before, never «pending» (worker/src/queue.ts). */
/** prev: the question before this one in the same conversation and the ids of the texts its card showed (add-on
 *  0072-add157 §4.3, worker/src/followup.ts). v: the ask protocol the app knows (2: a disputed matter as an answer card
 *  with its fatwas, add-on 0072-add157 §4.1). */
export type AskRequest = { q: string; lang: Lang; simple?: boolean; ml?: string; canWait?: boolean; prev?: { q: string; ids: Cite[]; clarify?: true }; v?: number }
export type Cite = string // passage id, e.g. "quran:2:255"
export type Sentence = { text: string; cites: Cite[] }
export type Quote = {
  id: Cite
  kind: 'ayah' | 'hadith' | 'aqeedah' | 'fatwa'
  text: string
  text_en?: string
  ref: string
  url: string
  verified: boolean
  grade?: string
  tafsirExcerpt?: string // al-Muyassar for this ayah, verbatim from D1 (rule 12: text and its tafsir first)
  meaning?: Meaning // the ayah's meaning in the reader's language, a human translation from the Ayat archive (command 22)
  hadith?: QuoteHadith // a HadeethEnc hadith (reply 0048): its own fields as stored, for its box in the card
  riyad?: QuoteRiyad // a hadith of Riyad al-Salihin (decision 420; worker/src/hadith-index.ts handleRiyadIndex): its place in the book
  block?: boolean // in the hadiths' block (0048-add8): after the ayat, under «من السنة»
}
/** A hadith in an answer (reply 0048): HadeethEnc's id, class and tier (for the badge and the order), its takhrij
 *  and title as stored. Its translation and explanation are read from GET /api/hadith/:id in the reader's language. */
export type QuoteHadith = { id: string; class: string; tier: string; attribution: string | null; title: string | null }
/** A Riyad al-Salihin passage (riyad:<n>): its number and chapter in IslamHouse's Arabic edition, and the editor's takhrij as printed. */
export type QuoteRiyad = { n: number; bab: number; attribution: string | null }
/** The meaning of an ayah in the reader's language, with its translator: from QuranEnc (source ط, reply 0032 A) with
 *  its version, footnotes and translation key, or from the Ayat archive (Bengali, Malay) without them. English is
 *  Sahih International (text_en); Arabic has none. */
export type Meaning = { lang: string; text: string; translator: string; version?: string | null; footnotes?: string | null; source_key?: string | null }
export type AnswerResponse = {
  type: 'answer'
  /** C only with `disputed` (add-on 0072-add157 §4.1): a disputed matter's texts, nothing generated. */
  level: 'A' | 'B' | 'C'
  /** Rule 11 (add-on 0072-add157 §4.1, fix «all-evidence», to an app that sends `v` 2): more than one scholarly view;
   *  `message` is the fixed sentence, `quotes` every text of the matter, `fatwas` the scholars' own words; nothing generated. */
  disputed?: boolean
  message?: string
  fatwas?: FatwaQuote[]
  /** The disputed topic's id (worker/src/config/disputed-topics.json). */
  topic?: string
  direct?: Sentence // absent in on_demand mode (rule 12): no generated text is shown by default
  quotes: Quote[]
  explanation: Sentence[]
  tafsir?: { name: string; ref: string; url: string }[]
  machineTranslated: boolean
  reviewed?: { at: string } // approved by the Sharia reviewer on this date; no names in the app (rule 14)
  fromCache: boolean
  considered?: Cite[] // the passages retrieval sent to the model (command 10)
  answer_lang?: string // BCP-47 code of the explanation's language (command 08); machineTranslated = not ar/en
  explain_mode?: ExplainMode // on_demand: texts only, with an «explain» button per passage (rule 12)
}
export type ExplainMode = 'on_demand' | 'generated' | 'tafsir_only'
export type ReferralResponse = {
  type: 'referral'
  level: 'C' | 'D'
  message: string
  link: string
  disputed?: boolean // rule 11: more than one scholarly view; the texts are shown with references, nothing generated
  quotes?: Quote[]
  /** A personal case (level D), still referred, with the text its general ruling rests on (reply 0071 §4.4, fix «evidence»). */
  evidence?: Quote[]
  /** A personal case (level D), still referred, with one published fatwa on a general question of the same matter,
   *  verbatim from D1 (reply 0072 item 13, add-on 0069-add6 §2 ب; fix «fatwa-ref», worker/src/fatwa.ts). */
  fatwa?: FatwaQuote
  /** A disputed topic's published fatwas, each verbatim with its scholar (fix «all-evidence», add-on 0072-add157 §4.1). */
  fatwas?: FatwaQuote[]
  topic?: string
}
/** A published fatwa as its site gives it: the question and the answer verbatim (paragraphs joined by a line break),
 *  the scholar (the explainer's name, CLAUDE.md §3 rule 14), the site's own number where it shows one, its page. */
export type FatwaQuote = {
  id: string
  site: string // binbaz.org.sa | binothaimeen.net
  scholar: string // «ابن باز» | «ابن عثيمين»
  number?: string
  title: string
  question: string
  answer: string
  url: string
  series?: string // where it was given («نور على الدرب», «لقاء الباب المفتوح [104]»)
}
/** clarify (add-on 0072-add262 §1, fix «clarify», off by default): the abstain as it is, with what may bring the reader
 *  closer, all stored text: `choices` questions and titles read from D1 or the app's fixed suggestions letter for letter
 *  (the model only chose their ids), `near` the nearest ayat and hadiths verbatim from D1 with `verified`, and `prev`
 *  the AskRequest.prev to send with a choice (the fix «followup»'s own, no ids, marked clarify). Apps that
 *  do not know the field ignore it. */
export type AbstainResponse = { type: 'abstain'; message: string; link: string; clarify?: Clarify }
/** src: where the text is stored. fatwa: a general fatwa's own title (fatwas.title); hadith: HadeethEnc's own title of
 *  the hadith in the reader's language (hadiths.title); suggestion: the app's suggested questions. */
export type ClarifyChoice = { id: string; text: string; src: 'fatwa' | 'hadith' | 'suggestion'; lang: string }
/** An aspect of the matter for «يسأل ليفهم ثم يجيب» (add-on 0072-add265): a chosen general fatwa's own subtopic as its site
 *  files it (fatwas.category), letter for letter; `id` is the fatwa's id and the subtopic's place («fatwa:binbaz:1#0»). */
export type ClarifyAspect = { id: string; text: string; src: 'fatwa-category'; lang: 'ar' }
export type Clarify = { choices: ClarifyChoice[]; aspects?: ClarifyAspect[]; near?: Quote[]; prev: { q: string; ids: Cite[]; clarify: true } }
/** «هل حديث كذا صحيح؟» (reply 0048, Talal 14 October 09:25): the hadith the question quotes, found in HadeethEnc,
 *  with its grade as written there, its takhrij and its link; no judgement of ours and no model. `message` is the
 *  fixed line «درجته في موسوعة الأحاديث النبوية: …» in the interface language. A quote not found → a referral. */
export type GradeResponse = {
  type: 'grade'
  message: string
  hadith: { id: string; text: string; title: string | null; grade: string; class: string; attribution: string | null; url: string }
  /** The grade in the reader's language as HadeethEnc translates it, when that row exists. */
  grade_tr?: { lang: string; grade: string }
}
export type ErrorResponse = {
  type: 'error'
  // rate_limited: the day's 300 requests; answers_limited: the day's 60 new answers; burst: 6 new answers in a minute;
  // monthly_cap: the month's model budget (reply 0037 §5). At the last three, cached answers and the FAQ still answer.
  code: 'rate_limited' | 'answers_limited' | 'burst' | 'monthly_cap' | 'bad_input' | 'server'
  message: string
}
export type AskResponse = AnswerResponse | ReferralResponse | AbstainResponse | GradeResponse | ErrorResponse
/** The question waits for the model's turn in the queue (add-ons 0071-add3 §1 and 0071-add4; worker/src/queue.ts): its
 *  search has run, and its texts are in review. The client asks GET /api/ask/job/:id until the answer comes; never shown
 *  as waiting (no place in line, no time), only as the work under way. */
export type PendingResponse = { type: 'pending'; id: string; stage: 'review' }

// Not in the original contract: needed by the "full text" sheet. Served later by GET /api/passage/:id.
export type PassageContext = { id: Cite; text: string; text_en?: string; ref: string }
export type TafsirText = {
  name: string
  text: string // paragraphs joined by a blank line, verbatim from D1 (HTML tags removed)
  ref: string
  url: string
  key?: 'muyassar' | 'saadi' | 'katheer'
  paragraphs?: string[]
  empty?: boolean // al-Saadi has no entry for this ayah in the source (50 ayat)
}
export type PassageResponse = Quote & {
  before?: PassageContext[]
  after?: PassageContext[]
  tafsir?: TafsirText[]
  // Ayah position, for the Quran reader (command 09).
  ayah?: { sura: number; aya: number; page: number; suraName: string; suraAyat: number; urlEn?: string }
  // Aqeedah segment position and the editor's footnotes, verbatim (command 10).
  segment?: { book: string; bookKey: string; chapter: string; page: number; pageEnd: number; footnotes?: string }
}

// Quran reader (command 09).
export type SuraSummary = { n: number; name: string; ayat: number; page: number }
export type SuraAyah = { aya: number; id: Cite; text: string; page: number; text_en?: string; meaning?: string }
export type SuraResponse = { n: number; name: string; basmala: string | null; ayat: SuraAyah[]; meaning_translator?: string; meaning_lang?: string; meaning_version?: string | null; meaning_key?: string | null }

export type ReportReason = 'text_mismatch' | 'wrong_ref' | 'bad_translation' | 'other'
export type ReportRequest = { passageId: Cite; reason: ReportReason }

// «أبلغ عن خطأ» and support messages (reply 0033 §أ3, part ج): the same POST /api/report, told apart by `kind`.
export type SourceReportKind = 'text' | 'translation' | 'explanation' | 'other' | 'support'
/** Where the error is: an ayah «2:255», a HadeethEnc number, or a passage id; the reader's language; the registry id
 *  of the source (data/sources.json) and its version when it has one. */
export type ReportPlace = { type: 'ayah' | 'hadith' | 'passage'; id: string; lang: string; source: string; version?: string }
export type SourceReportRequest = { kind: SourceReportKind; loc?: ReportPlace; note?: string }

/** GET /api/sources/status?lang=xx: the last monthly check, the updates waiting, and the reader's language versions. */
export type SourceCheck = { source: string; key: string; lang: string | null; ours: string | null; theirs: string | null }
export type SourcesStatus = {
  checked_at: string | null
  pending: SourceCheck[]
  meaning: { key: string; version: string | null; translator: string } | null
  mukhtasar: { key: string; version: string | null } | null
}

// Aqeedah library (command 10).
export type BookSummary = { key: string; name: string; segments: number; chapters: number }
export type BookSegment = { id: Cite; chapter: string; page: number; pageEnd: number; text: string }
export type BookResponse = { key: string; name: string; chapters: { title: string; segments: BookSegment[] }[] }
