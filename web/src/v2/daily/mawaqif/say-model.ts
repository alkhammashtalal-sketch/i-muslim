// Under each Arabic dhikr, outside Arabic: how to say it, in the reader's script, and what it means, in the reader's
// language (add-on 0072-add264, Talal's vote 30 Nov: «لازم في أي لغة ثانية غير العربية ينكتب تحته طريقة نطق هذه
// الكلمة أو هذه الجملة معايا بالإضافة معناها»; add-on 0072-add266: every language, every place, by every approved tool).
// The Arabic above stays as it is. The same two lines on the iPhone widget «أذكار» (web/src/native/widget-adhkar.ts),
// the mawaqif pages, the adhkar lists (morning and evening, the other categories), the tasbih and the ayat of QuranBox.
//
// The order (CLAUDE.md §1; .claude/skills/sources-terms, IslamHouse and HadeethEnc):
//   say      1. the reading Hisn al-Muslim prints in the reader's own edition (data/hisn-pron/<lang>.json, IslamHouse,
//               verbatim: en es id tl sw pt it az);
//            2. the reading HadeethEnc's own title of the dhikr's hadith writes in the reader's language
//               (data/hadeethenc-dhikr/<lang>.json `say`, verbatim);
//            3. a Latin-script reader with neither: the English edition's printed reading (1, then 2, in English);
//            4. by rule from the vowelled Arabic (data/dhikr-say-auto/<Script>.json, scripts/mawaqif/say-auto.mjs) in
//               the reader's script, shown without a mark (add266 §2: «ويُعرض الآلي بلا وسم إن اجتاز الفحص»), the data
//               saying `from: 'auto'`;
//            Arabic-script readers (ur fa ps ku, and ug since add269) read the Arabic letters themselves, with their marks, as they read the
//            Quran: no line (add266 §2ج; relay/w1/0072-review-queue/widget-say/places.md says why).
//   meaning  1. Hisn al-Muslim in the reader's language (data/hisn-meanings/<lang>.json, decision 15 of 1.3), then
//               another edition of it in the same language for the adhkar the first lacks (data/hisn-meanings-2,
//               add-on 0072-add269: «كل طبعة», each with its own item and credit), then the edition of the author's own
//               site, binwahaf.com, for the adhkar neither gives (data/hisn-meanings-bw, Talal 1 Dec 2026 10:33);
//            2. HadeethEnc's own title of the dhikr's hadith in the reader's language (data/hadeethenc-dhikr, `meaning`);
//            2b. another IslamHouse book of adhkar in the reader's language that prints the dhikr (data/dhikr-books,
//               add-on 0072-add269), for a dhikr neither Hisn al-Muslim nor HadeethEnc has there, credited by its title;
//            3. none in the reader's language: the line «لا ترجمة معتمدة لهذا الذكر بلغتك بعد» (TOOLS.noApprovedTr), and
//               under it the English edition's (1, then 2) where there is one (CLAUDE.md §4: a language with no
//               translation shows the English). Never machine translated.
// Pure: the files are read by say-load.ts; the tests pass them in.
import type { HisnFile } from '../adhkar/hisn-model'

/** The rule-based reading (scripts/mawaqif/say-auto.mjs): on for every language (Talal, 30 Nov 22:10, add-on 0072-add266). */
export const AUTO_SAY = true

/** data/hisn-pron/<lang>.json: the same shape as the meanings' file. */
export type PronFile = HisnFile & { from?: 'printed' }
/** data/hadeethenc-dhikr/<lang>.json: HadeethEnc's own title of each dhikr's hadith in a language. */
export type HdeFile = { lang: string; source: { name: string; url: string }; rows: Record<string, { hadith: string; version: string | null; say?: string; meaning?: string }> }
/** data/dhikr-books/<lang>.json (add-on 0072-add269): other IslamHouse books of adhkar in a language, each row the book's
 *  meaning of one dhikr, verbatim, and the book (`item`, a key of `sources`) it is from. */
export type BooksFile = {
  lang: string
  sources: Record<string, { item: number; url: string; title: string; by: string | null; version: string }>
  rows: Record<string, { text: string; item: number }>
}
/** data/dhikr-say-auto/<Script>.json: per dhikr its reading by rule in that script. */
export type AutoFile = { script: string; from: 'auto'; rows: Record<string, string> }

/** Each language's script (the Names' table, scripts/names/pron.mjs SCRIPT_OF, add-on 0072-add177 §3د), by script
 *  (codes, not words: kept out of the interface strings' inventory). */
const BY_SCRIPT: [string, string[]][] = [
  ['Latn', ['en', 'id', 'ms', 'tr', 'fr', 'es', 'sw', 'ha', 'de', 'bs', 'so', 'yo', 'tl', 'vi', 'pt', 'it', 'az']],
  ['Cyrl', ['ru']],
  ['CyrlUz', ['uz']],
  ['Deva', ['hi']],
  ['Beng', ['bn']],
  ['Arab', ['ur', 'fa', 'ps', 'ku', 'ug']],
  ['Hani', ['zh']],
  ['Kana', ['ja']],
  ['Thai', ['th']],
  ['Taml', ['ta']],
  ['Mlym', ['ml']],
  ['Ethi', ['am']],
]
export const SCRIPT_OF: Record<string, string> = Object.fromEntries(BY_SCRIPT.flatMap(([sc, ls]) => ls.map((l) => [l, sc])))

export type SayFiles = {
  lang: string
  hisn: HisnFile | null
  /** add-on 0072-add269: a second edition in the reader's language (data/hisn-meanings-2/<lang>.json) */
  hisn2?: HisnFile | null
  /** Talal, 1 Dec 2026 10:33: binwahaf.com's edition in the reader's language (data/hisn-meanings-bw/<lang>.json) */
  hisnBw?: HisnFile | null
  hisnEn: HisnFile | null
  pron: PronFile | null
  pronEn: PronFile | null
  hde?: HdeFile | null
  hdeEn?: HdeFile | null
  /** add-on 0072-add269: other IslamHouse books of adhkar in the reader's language */
  books?: BooksFile | null
  auto: AutoFile | null
}

/** Why a line is not there: the reader reads Arabic letters; no approved source has it and the rule cannot read the
 *  stored Arabic (a word no approved vowelled copy marks). */
export type SayWhy = 'arabic-script' | 'no-source' | 'not-vowelled'
/** Where a line is from: a book's print (Hisn al-Muslim, IslamHouse), HadeethEnc's title, or the rule. */
export type GlossSource =
  | { kind: 'hisn'; url: string; by: string | null; site?: string }
  | { kind: 'hadeethenc'; url: string; version: string | null }
  | { kind: 'book'; url: string; title: string; by: string | null }
/** `edition`: the language of the edition the line is from (its credit names the book in that language). */
export type GlossLine = { text: string; lang: string; dir: 'ltr' | 'rtl'; from: 'book' | 'hadeethenc' | 'auto'; source: GlossSource | null; edition: string | null }
/** `meaningNone`: the reader's language has no approved translation of this dhikr (the line says so); `meaning` is
 *  then the English edition's, where there is one. */
export type DhikrGloss = { say: GlossLine | null; sayWhy: SayWhy | null; meaning: GlossLine | null; meaningNone: boolean; meaningWhy: 'no-source' | null }

// the right-to-left content languages (web/src/v2/lang/served.ts RTL): Uyghur and N'Ko too (add-on 0072-add269)
const RTL = new Set(['ur', 'fa', 'ps', 'ku', 'ug', 'nqo'])
const dirOf = (lang: string) => (RTL.has(lang) ? 'rtl' : 'ltr')
const hisnSrc = (f: HisnFile): GlossSource => ({ kind: 'hisn', url: f.source.url, by: f.source.by, ...(f.source.site ? { site: f.source.site } : {}) })
const hdeSrc = (f: HdeFile, k: string): GlossSource => ({ kind: 'hadeethenc', url: `https://hadeethenc.com/${f.lang}/browse/hadith/${f.rows[k].hadith}`, version: f.rows[k].version })

/** The reading in the reader's script for `key` («part:id», «id», «mq:<situation>-<index>», «tasbih:w<i>», «q:<s>:<a>»):
 *  the printed ones, then the rule's. */
export function sayLine(key: string, f: SayFiles, auto = AUTO_SAY): { say: GlossLine | null; why: SayWhy | null } {
  const script = SCRIPT_OF[f.lang] ?? 'Latn'
  if (f.lang === 'ar') return { say: null, why: null }
  if (script === 'Arab') return { say: null, why: 'arabic-script' }
  const latin = script === 'Latn'
  const own = f.pron?.rows[key]
  if (own) return { say: { text: own.text, lang: f.lang, dir: dirOf(f.lang), from: 'book', source: hisnSrc(f.pron!), edition: f.lang }, why: null }
  const hde = f.hde?.rows[key]?.say
  if (hde) return { say: { text: hde, lang: f.lang, dir: 'ltr', from: 'hadeethenc', source: hdeSrc(f.hde!, key), edition: f.lang }, why: null }
  if (latin && f.lang !== 'en') {
    const en = f.pronEn?.rows[key]
    if (en) return { say: { text: en.text, lang: f.lang, dir: 'ltr', from: 'book', source: hisnSrc(f.pronEn!), edition: 'en' }, why: null }
    const hen = f.hdeEn?.rows[key]?.say
    if (hen) return { say: { text: hen, lang: f.lang, dir: 'ltr', from: 'hadeethenc', source: hdeSrc(f.hdeEn!, key), edition: 'en' }, why: null }
  }
  const rule = auto ? f.auto?.rows[key] : undefined
  if (rule) return { say: { text: rule, lang: f.lang, dir: 'ltr', from: 'auto', source: null, edition: null }, why: null }
  return { say: null, why: auto && f.auto ? 'not-vowelled' : 'no-source' }
}

/** The meaning in the reader's language, or the English edition's with `none` (the reader's has none). */
export function meaningLine(key: string, f: SayFiles): { meaning: GlossLine | null; none: boolean } {
  if (f.lang === 'ar') return { meaning: null, none: false }
  const own = f.hisn?.rows[key]
  if (own) return { meaning: { text: own.text, lang: f.hisn!.lang, dir: dirOf(f.hisn!.lang), from: 'book', source: hisnSrc(f.hisn!), edition: f.hisn!.lang }, none: false }
  const two = f.hisn2?.rows[key]
  if (two) return { meaning: { text: two.text, lang: f.hisn2!.lang, dir: dirOf(f.hisn2!.lang), from: 'book', source: hisnSrc(f.hisn2!), edition: f.hisn2!.lang }, none: false }
  const bw = f.hisnBw?.rows[key]
  if (bw) return { meaning: { text: bw.text, lang: f.hisnBw!.lang, dir: dirOf(f.hisnBw!.lang), from: 'book', source: hisnSrc(f.hisnBw!), edition: f.hisnBw!.lang }, none: false }
  const hde = f.hde?.rows[key]?.meaning
  if (hde) return { meaning: { text: hde, lang: f.lang, dir: dirOf(f.lang), from: 'hadeethenc', source: hdeSrc(f.hde!, key), edition: f.lang }, none: false }
  const bk = f.books?.rows[key]
  const bs = bk ? f.books!.sources[String(bk.item)] : undefined
  if (bk && bs)
    return { meaning: { text: bk.text, lang: f.books!.lang, dir: dirOf(f.books!.lang), from: 'book', source: { kind: 'book', url: bs.url, title: bs.title, by: bs.by }, edition: f.books!.lang }, none: false }
  if (f.lang === 'en') return { meaning: null, none: true }
  const en = f.hisnEn?.rows[key]
  if (en) return { meaning: { text: en.text, lang: 'en', dir: 'ltr', from: 'book', source: hisnSrc(f.hisnEn!), edition: 'en' }, none: true }
  const hen = f.hdeEn?.rows[key]?.meaning
  if (hen) return { meaning: { text: hen, lang: 'en', dir: 'ltr', from: 'hadeethenc', source: hdeSrc(f.hdeEn!, key), edition: 'en' }, none: true }
  return { meaning: null, none: true }
}

/** The two lines under a dhikr, or null in Arabic. `auto`: the rule's reading allowed (AUTO_SAY). */
export function dhikrGloss(key: string, f: SayFiles, auto = AUTO_SAY): DhikrGloss | null {
  if (f.lang === 'ar') return null
  const s = sayLine(key, f, auto)
  const m = meaningLine(key, f)
  return { say: s.say, sayWhy: s.why, meaning: m.meaning, meaningNone: m.none, meaningWhy: m.meaning ? null : 'no-source' }
}

/** The sources to credit under the lines (IslamHouse's condition 2, HadeethEnc's): each once, the meaning's first,
 *  with the language of the edition (its book's name in that language). */
export function glossSources(g: DhikrGloss | null): { source: GlossSource; edition: string }[] {
  const out: { source: GlossSource; edition: string }[] = []
  for (const l of [g?.meaning, g?.say]) if (l?.source && l.edition && !out.some((x) => x.source.url === l.source!.url)) out.push({ source: l.source, edition: l.edition })
  return out
}
