// Under each Arabic dhikr, outside Arabic: how to say it, in the reader's script, and what it means, in the reader's
// language (add-on 0072-add264, Talal's vote 30 Nov: «لازم في أي لغة ثانية غير العربية ينكتب تحته طريقة نطق هذه
// الكلمة أو هذه الجملة معايا بالإضافة معناها»). The Arabic above stays as it is. The same two lines on the iPhone widget
// «أذكار» (web/src/native/widget-adhkar.ts) and on the mawaqif pages (Mawaqif.tsx, the adhkar page's sections).
//
// The order (CLAUDE.md §1; .claude/skills/sources-terms, IslamHouse):
//   say      1. the reading Hisn al-Muslim prints in the reader's own edition (data/hisn-pron/<lang>.json, IslamHouse,
//               verbatim: en es id tl sw pt it az);
//            2. a Latin-script reader with none: the English edition's reading (Latin letters, the same publisher);
//            3. by rule from the vowelled Arabic (data/mawaqif-say-auto.json, scripts/mawaqif/say-auto.mjs), only when
//               AUTO_SAY is on (OFF: Talal decides), marked as such; never for a dhikr with an ayah's words in it;
//            Arabic-script readers (ur fa ps ku) read the Arabic letters themselves: no line.
//   meaning  1. Hisn al-Muslim in the reader's language (data/hisn-meanings/<lang>.json, decision 15 of 1.3);
//            2. else the English edition's (CLAUDE.md §4: a language with no translation shows the English);
//            the hadith's whole translation (HadeethEnc) stays in the app's fold, as before. Never machine translated.
// Pure: the files are read by say-load.ts; the tests pass them in.
import type { HisnFile } from '../adhkar/hisn-model'

/** The rule-based reading (scripts/mawaqif/say-auto.mjs): OFF until Talal says (add-on 0072-add264). */
export const AUTO_SAY = false

/** data/hisn-pron/<lang>.json: the same shape as the meanings' file. */
export type PronFile = HisnFile
/** data/mawaqif-say-auto.json: per dhikr its phonemic form and its spelling per script, or why none. */
export type AutoFile = { scheme: string; rows: Record<string, { ph?: string[]; none?: string; [script: string]: unknown }> }

/** Each language's script (the Names' table, scripts/names/pron.mjs SCRIPT_OF, add-on 0072-add177 §3د), by script
 *  (codes, not words: kept out of the interface strings' inventory). */
const BY_SCRIPT: [string, string[]][] = [
  ['Latn', ['en', 'id', 'ms', 'tr', 'fr', 'es', 'sw', 'ha', 'de', 'bs', 'so', 'yo', 'tl', 'vi', 'pt', 'it', 'az']],
  ['Cyrl', ['ru']],
  ['CyrlUz', ['uz']],
  ['Deva', ['hi']],
  ['Beng', ['bn']],
  ['Arab', ['ur', 'fa', 'ps', 'ku']],
  ['Hani', ['zh']],
  ['Kana', ['ja']],
  ['Thai', ['th']],
  ['Taml', ['ta']],
  ['Mlym', ['ml']],
  ['Ethi', ['am']],
]
export const SCRIPT_OF: Record<string, string> = Object.fromEntries(BY_SCRIPT.flatMap(([sc, ls]) => ls.map((l) => [l, sc])))

export type SayFiles = { lang: string; hisn: HisnFile | null; hisnEn: HisnFile | null; pron: PronFile | null; pronEn: PronFile | null; auto: AutoFile | null }

/** Why a line is not there: the reader reads Arabic letters; no approved source has it (and the rule is off, or cannot
 *  read the stored Arabic: not fully vowelled, or an ayah's words, which never go through it). */
export type SayWhy = 'arabic-script' | 'no-source' | 'not-vowelled' | 'quran'
/** `edition`: the language of the edition the line is from (its credit names the book in that language). */
export type GlossLine = { text: string; lang: string; dir: 'ltr' | 'rtl'; from: 'book' | 'auto'; source: HisnFile['source'] | null; edition: string | null }
export type DhikrGloss = { say: GlossLine | null; sayWhy: SayWhy | null; meaning: GlossLine | null; meaningWhy: 'no-source' | null }

const RTL = new Set(['ur', 'fa', 'ps', 'ku'])
const dirOf = (lang: string) => (RTL.has(lang) ? 'rtl' : 'ltr')

/** The two lines under a dhikr («mq:<situation>-<index>»), or null in Arabic. `auto`: the rule's reading allowed
 *  (AUTO_SAY; the samples for Talal pass true). */
export function dhikrGloss(key: string, f: SayFiles, auto = AUTO_SAY): DhikrGloss | null {
  if (f.lang === 'ar') return null
  const script = SCRIPT_OF[f.lang] ?? 'Latn'
  let say: GlossLine | null = null
  let sayWhy: SayWhy | null = null
  if (script === 'Arab') sayWhy = 'arabic-script'
  else {
    const own = f.pron?.rows[key]
    const en = script === 'Latn' && f.lang !== 'en' ? f.pronEn?.rows[key] : undefined
    const rule = f.auto?.rows[key]
    if (own) say = { text: own.text, lang: f.lang, dir: dirOf(f.lang), from: 'book', source: f.pron!.source, edition: f.lang }
    else if (en) say = { text: en.text, lang: f.lang, dir: 'ltr', from: 'book', source: f.pronEn!.source, edition: 'en' }
    else if (auto && rule && typeof rule[script] === 'string') say = { text: rule[script] as string, lang: f.lang, dir: dirOf(f.lang), from: 'auto', source: null, edition: null }
    else sayWhy = !auto ? 'no-source' : rule?.none === 'quran' ? 'quran' : rule?.none ? 'not-vowelled' : 'no-source'
  }
  const own = f.hisn?.rows[key]
  const en = f.lang !== 'en' ? f.hisnEn?.rows[key] : undefined
  const meaning: GlossLine | null = own
    ? { text: own.text, lang: f.hisn!.lang, dir: dirOf(f.hisn!.lang), from: 'book', source: f.hisn!.source, edition: f.hisn!.lang }
    : en
      ? { text: en.text, lang: 'en', dir: 'ltr', from: 'book', source: f.hisnEn!.source, edition: 'en' }
      : null
  return { say, sayWhy, meaning, meaningWhy: meaning ? null : 'no-source' }
}

/** The sources to credit under the lines (IslamHouse's condition 2): each edition once, the meaning's first, with the
 *  language of the edition (its book's name in that language). */
export function glossSources(g: DhikrGloss | null): { source: HisnFile['source']; edition: string }[] {
  const out: { source: HisnFile['source']; edition: string }[] = []
  for (const l of [g?.meaning, g?.say]) if (l?.source && l.edition && !out.some((x) => x.source.url === l.source!.url)) out.push({ source: l.source, edition: l.edition })
  return out
}
