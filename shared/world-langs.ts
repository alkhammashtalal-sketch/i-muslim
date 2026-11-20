// The any-language layer's list (add-on 0072-add179 §1, add-on 0072-add181 §2 and §6): every language a reader may
// choose, beyond and beside the 32 of shared/langs.ts, with its tier and what it needs to be shown right. Written by
// scripts/anylang/world-langs-build.mjs into world-langs.json; read by the app (the language picker, the interface of a
// world language), the Worker (the any-language routes) and the site's languages page.
//
// Tiers, shown to the reader as they are (add-on 0072-add181 §2):
//   reviewed  «مراجَعة»: the 32 (shared/langs.ts), our interface and content in them, reviewed.
//   A         «كاملة»: in QuranEnc and HadeethEnc both (the meanings and the hadiths in human translation).
//   B         «القرآن والأساسيات»: QuranEnc's human translation of the meanings alone.
//   C         «أي لغة»: neither; the interface and the explanations by the any-language layer, marked «ترجمة آلية».
// In every tier the ayah's and the hadith's own text are never machine translated (CLAUDE.md §1, §4): they show in
// Arabic, beside the nearest human translation in the reader's support language («لغة مساندة», `support`).
// The app's slim file (the languages a reader can choose, what the first screen needs); their English and Arabic names in
// world-names.json (worldNames below: the Worker imports it, the app loads it with the picker); the full list with the
// candidates, the sources' keys and the model quality test's numbers is world-langs.json (the site, the tests, reports).
import data from './world-langs-app.json'

export type WorldTier = 'reviewed' | 'A' | 'B' | 'C'
export type WorldLang = {
  readonly code: string
  /** Its own name, in its script. */
  readonly native: string
  readonly tier: WorldTier
  /** ISO 15924. */
  readonly script: string
  readonly dir: 'rtl' | 'ltr'
  /** BCP 47 tag for `lang` attributes. */
  readonly tag: string
  /** The digits: CLDR's default numbering system for the language (latn where CLDR does not know it). */
  readonly numbering: string
  /** IslamHouse has materials in the language (its API, 19 November 2026). */
  readonly islamhouse: boolean
  /** The default support language: the language itself when the app serves its meanings, else the nearest that does. */
  readonly support: string
  /** Add-on 0072-add216 §1 (decision 230 (أ) of 1.3): one of the 16 whose machine interface failed the quality test,
   *  listed with the English interface and its human content alone: no pack, no warm-up, no on-demand route, no model
   *  call of the layer (isPaidWorldLang). */
  readonly englishUi: boolean
}
/** A row of the full list (shared/world-langs.json): the candidates too, with their names, the sources and the test. */
export type WorldLangFull = Omit<WorldLang, 'islamhouse'> & {
  readonly english: string
  readonly ar: string
  readonly islamhouse: number | null
  readonly listed: boolean
  readonly sourceTier: 'A' | 'B' | 'C' | 'original'
  readonly quranenc: readonly string[] | null
  readonly meanings: boolean
  readonly hadeethenc: boolean
  readonly origin: 'app' | 'sources' | 'extra'
  readonly quality: { pass: boolean; score: number | null; why: string | null; model: string | null; reviewer: string | null } | null
}
/** A language's English and Arabic names (world-names.json). */
export type WorldNames = Record<string, readonly [english: string, ar: string]>

type Slim = { code: string; native: string; tier: WorldTier; script: string; support: string; tag?: string; numbering?: string; dir?: 'rtl' | 'ltr'; ih?: number; eui?: number }
const fill = (l: Slim): WorldLang => ({ code: l.code, native: l.native, tier: l.tier, script: l.script, support: l.support, tag: l.tag ?? l.code, numbering: l.numbering ?? 'latn', dir: l.dir ?? 'ltr', islamhouse: !!l.ih, englishUi: !!l.eui })

/** The languages a reader can choose: the 32, then the listed ones (only those are in the app's file). */
export const WORLD_LANGS: readonly WorldLang[] = (data.langs as Slim[]).map(fill)
const BY_CODE = new Map(WORLD_LANGS.map((l) => [l.code, l]))

export const worldLang = (code: string): WorldLang | undefined => BY_CODE.get(code)
/** A language of the any-language layer the reader may choose: listed, and not one of the 32. */
export const isWorldLang = (code: unknown): code is string => {
  const l = typeof code === 'string' ? BY_CODE.get(code) : undefined
  return !!l && l.tier !== 'reviewed'
}
/** Every listed language beyond the 32, in the list's order (sources first, then the others). */
export const LISTED_WORLD = WORLD_LANGS.filter((l) => l.tier !== 'reviewed')
/** One of the 16 of add-on 0072-add216 §1: listed, the English interface, no paid call of the layer. */
export const isEnglishUi = (code: unknown): boolean => typeof code === 'string' && !!BY_CODE.get(code)?.englishUi
/** A world language the layer's paid work is for (its machine interface, the warm-up, the on-demand routes, «اشرح لي
 *  بلغتي» in it): listed, not of the 32, and not English-interface (add-on 0072-add216 §1: those never reach a model of
 *  the layer, and are no part of the $35). */
export const isPaidWorldLang = (code: unknown): code is string => isWorldLang(code) && !isEnglishUi(code)
/** The listed languages beyond the 32 the layer's paid work is for (the warm-up's and the $35's languages). */
export const PAID_WORLD = LISTED_WORLD.filter((l) => !l.englishUi)
/** The tier a reader is shown for any code: the 32 are «مراجَعة», an unknown code «أي لغة». */
export const tierOf = (code: string): WorldTier => BY_CODE.get(code)?.tier ?? 'C'
/** The support language («لغة مساندة») a reader of `code` starts with. */
export const supportOf = (code: string): string => BY_CODE.get(code)?.support ?? 'en'

/** The letters the language's text must be written in, as a Unicode property test (the any-language checks). */
const SCRIPT_RE: Record<string, RegExp> = {
  Latn: /\p{Script=Latin}/gu,
  Arab: /\p{Script=Arabic}/gu,
  Cyrl: /\p{Script=Cyrillic}/gu,
  Grek: /\p{Script=Greek}/gu,
  Armn: /\p{Script=Armenian}/gu,
  Geor: /\p{Script=Georgian}/gu,
  Hebr: /\p{Script=Hebrew}/gu,
  Thaa: /\p{Script=Thaana}/gu,
  Nkoo: /\p{Script=Nko}/gu,
  Ethi: /\p{Script=Ethiopic}/gu,
  Deva: /\p{Script=Devanagari}/gu,
  Beng: /\p{Script=Bengali}/gu,
  Guru: /\p{Script=Gurmukhi}/gu,
  Gujr: /\p{Script=Gujarati}/gu,
  Orya: /\p{Script=Oriya}/gu,
  Taml: /\p{Script=Tamil}/gu,
  Telu: /\p{Script=Telugu}/gu,
  Knda: /\p{Script=Kannada}/gu,
  Mlym: /\p{Script=Malayalam}/gu,
  Sinh: /\p{Script=Sinhala}/gu,
  Thai: /\p{Script=Thai}/gu,
  Laoo: /\p{Script=Lao}/gu,
  Khmr: /\p{Script=Khmer}/gu,
  Mymr: /\p{Script=Myanmar}/gu,
  Tibt: /\p{Script=Tibetan}/gu,
  Olck: /\p{Script=Ol_Chiki}/gu,
  Hang: /[\p{Script=Hangul}\p{Script=Han}]/gu,
  Jpan: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu,
  Hans: /\p{Script=Han}/gu,
  Hant: /\p{Script=Han}/gu,
  Tfng: /\p{Script=Tifinagh}/gu,
  Rohg: /\p{Script=Hanifi_Rohingya}/gu,
}
export const scriptPattern = (script: string): RegExp | null => SCRIPT_RE[script] ?? null

/** The share of a text's letters written in the script (1 when it has no letters). */
export function scriptShare(text: string, script: string): number {
  const re = SCRIPT_RE[script]
  const letters = (text.match(/\p{L}/gu) ?? []).length
  if (!re || !letters) return 1
  return (text.match(re) ?? []).length / letters
}
