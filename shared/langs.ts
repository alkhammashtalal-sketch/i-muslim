// The one registry of the app's interface languages (add-on 0072-add130 §2, add-on 0072-add152 §3): every language the
// interface can be shown in, with what it needs to be shown right and what its readers get from the fixed sources.
// Adding a language is one entry here and its strings (web/src/i18n/packs/<code>.json, scripts/i18n/pack-check.mjs);
// `Lang` and every list the app and the Worker keep are derived from this table.
//
// Fields:
//   code        the app's code (the `lang` sent to the Worker, the key of the strings).
//   native      the language's name in its own script, as the language picker writes it.
//   english     its English name (the model's prompt, the review pages).
//   dir         the direction of its script.
//   tag         the BCP 47 tag for `lang` attributes and Intl: the script named where the code alone is ambiguous
//               (zh-Hans: the simplified characters of QuranEnc's and HadeethEnc's Chinese; uz-Cyrl: their Uzbek is
//               in Cyrillic, coverage.md, a decision for Talal); CLDR's own language where the sources' code is not
//               it (ku → ckb: their Kurdish is Central Kurdish in Arabic script, CLDR's ku being Kurmanji in Latin;
//               tl → fil, as Intl canonicalizes it).
//   numbering   the digits of the interface (add-on 0072-add152 §1): CLDR's default for the tag, except Urdu (arabext,
//               Talal's decision; CLDR's own default is latn). Checked against Intl in worker/test/langs-registry.test.ts.
//   status      'built': the interface is complete in this language (its pack passes pack-check) and it can be chosen;
//               'waiting': not chosen as an interface yet (its readers get the English interface); `waiting` says why.
//   strings     'inline': the ten whose strings live in each module beside Arabic; 'pack': the later languages, whose
//               strings are one file each, loaded when chosen (web/src/i18n/packs/).
//   reviewed    the interface was reviewed by people (Arabic and English only; CLAUDE.md §4). Every other language is
//               marked «ترجمة آلية».
//   meanings    where the translation of the meanings comes from: 'original' (Arabic), 'ksu' (source أ: Sahih
//               International for English, Basmeih for Malay, Muhiuddin Khan for Bengali), 'quranenc' (source ط, the key
//               in `quranenc`), or null: none that the sources' rules let us show yet (English is shown, labelled).
//   quranenc    the QuranEnc key shown, a key on https://quranenc.com/api/v1/translations/list (CLAUDE.md §2 ط,
//               add-on 0072-add60 §7), or one QuranEnc's API serves outside the list that Talal took (add-on 0072-add158
//               §1.6: russian_rwwad, italian_rwwad); another key outside the list is in `quranencUnlisted`, not shown.
//   mokhtasar   QuranEnc's al-Mukhtasar key in the language, or null.
//   hadeethenc  HadeethEnc's language code (source ب), or null.
//   wbw         a human word-by-word translation the app can show: 'qul' (QUL, add-on 0072-add64), 'qf' (Quran
//               Foundation through our Worker, worker/src/qf-wbw.ts, while QF_WBW is on; decisions 9 and 24 of 1.3), or
//               null: the English words with the ayah's meaning in the language beside them (add-on 0072-add130 §1.3).
//               Never a machine one.
//   store       whether App Store Connect and Google Play have a store page in the language (coverage.md).
export type LangStatus = 'built' | 'waiting'

export type LangEntry = {
  readonly code: string
  readonly native: string
  readonly english: string
  readonly dir: 'rtl' | 'ltr'
  readonly tag: string
  readonly numbering: 'arab' | 'arabext' | 'beng' | 'latn'
  readonly status: LangStatus
  readonly waiting?: string
  readonly strings: 'inline' | 'pack'
  readonly reviewed: boolean
  readonly wave: 0 | 1 | 2
  readonly meanings: 'original' | 'ksu' | 'quranenc' | null
  readonly quranenc: string | null
  readonly quranencUnlisted?: readonly string[]
  readonly mokhtasar: string | null
  readonly hadeethenc: string | null
  readonly wbw: 'qul' | 'qf' | null
  readonly store: { readonly appStore: boolean; readonly googlePlay: boolean }
}

const BOTH = { appStore: true, googlePlay: true } as const
const PLAY = { appStore: false, googlePlay: true } as const
const NONE = { appStore: false, googlePlay: false } as const

export const LANG_REGISTRY = [
  // The ten (CLAUDE.md §4).
  { code: 'ar', native: 'العربية', english: 'Arabic', dir: 'rtl', tag: 'ar', numbering: 'arab', status: 'built', strings: 'inline', reviewed: true, wave: 0, meanings: 'original', quranenc: null, mokhtasar: null, hadeethenc: 'ar', wbw: null, store: BOTH },
  { code: 'en', native: 'English', english: 'English', dir: 'ltr', tag: 'en', numbering: 'latn', status: 'built', strings: 'inline', reviewed: true, wave: 0, meanings: 'ksu', quranenc: null, mokhtasar: null, hadeethenc: 'en', wbw: 'qul', store: BOTH },
  { code: 'ur', native: 'اردو', english: 'Urdu', dir: 'rtl', tag: 'ur', numbering: 'arabext', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'quranenc', quranenc: 'urdu_junagarhi', mokhtasar: null, hadeethenc: 'ur', wbw: 'qul', store: BOTH },
  { code: 'id', native: 'Indonesia', english: 'Indonesian', dir: 'ltr', tag: 'id', numbering: 'latn', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'quranenc', quranenc: 'indonesian_affairs', mokhtasar: 'indonesian_mokhtasar', hadeethenc: 'id', wbw: 'qul', store: BOTH },
  { code: 'ms', native: 'Melayu', english: 'Malay', dir: 'ltr', tag: 'ms', numbering: 'latn', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'ksu', quranenc: null, quranencUnlisted: ['malay_basumayyah'], mokhtasar: null, hadeethenc: 'ms', wbw: null, store: BOTH },
  { code: 'tr', native: 'Türkçe', english: 'Turkish', dir: 'ltr', tag: 'tr', numbering: 'latn', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'quranenc', quranenc: 'turkish_rwwad', mokhtasar: 'turkish_mokhtasar', hadeethenc: 'tr', wbw: 'qul', store: BOTH },
  { code: 'fr', native: 'Français', english: 'French', dir: 'ltr', tag: 'fr', numbering: 'latn', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'quranenc', quranenc: 'french_rashid', mokhtasar: 'french_mokhtasar', hadeethenc: 'fr', wbw: 'qul', store: BOTH },
  { code: 'es', native: 'Español', english: 'Spanish', dir: 'ltr', tag: 'es', numbering: 'latn', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'quranenc', quranenc: 'spanish_garcia', mokhtasar: 'spanish_mokhtasar', hadeethenc: 'es', wbw: null, store: BOTH },
  { code: 'bn', native: 'বাংলা', english: 'Bengali', dir: 'ltr', tag: 'bn', numbering: 'beng', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'ksu', quranenc: null, quranencUnlisted: ['bengali_rwwad', 'bengali_zakaria'], mokhtasar: 'bengali_mokhtasar', hadeethenc: 'bn', wbw: 'qul', store: BOTH },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', dir: 'ltr', tag: 'hi', numbering: 'latn', status: 'built', strings: 'inline', reviewed: false, wave: 0, meanings: 'quranenc', quranenc: 'hindi_omari', mokhtasar: 'hindi_mokhtasar', hadeethenc: 'hi', wbw: 'qul', store: BOTH },
  // Wave 1 (add-on 0072-add130 §2, add-on 0072-add152 §3 ب2), in the order Talal named them.
  { code: 'fa', native: 'فارسی', english: 'Persian', dir: 'rtl', tag: 'fa', numbering: 'arabext', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'persian_ih', mokhtasar: 'persian_mokhtasar', hadeethenc: 'fa', wbw: 'qf', store: PLAY },
  // Russian: QuranEnc's Rowad key (russian_rwwad) is served by its API though not on /translations/list; built by
  // add-on 0072-add158 §1.6 (Talal, 8 November: the trusted sources taken as they are and linked).
  { code: 'ru', native: 'Русский', english: 'Russian', dir: 'ltr', tag: 'ru', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'russian_rwwad', quranencUnlisted: ['russian_aboadel'], mokhtasar: null, hadeethenc: 'ru', wbw: null, store: BOTH },
  { code: 'zh', native: '中文', english: 'Chinese (Simplified)', dir: 'ltr', tag: 'zh-Hans', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'chinese_makin', mokhtasar: 'chinese_mokhtasar', hadeethenc: 'zh', wbw: null, store: BOTH },
  { code: 'sw', native: 'Kiswahili', english: 'Swahili', dir: 'ltr', tag: 'sw', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'swahili_rwwad', mokhtasar: null, hadeethenc: 'sw', wbw: null, store: PLAY },
  { code: 'ha', native: 'Hausa', english: 'Hausa', dir: 'ltr', tag: 'ha', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'hausa_gummi', mokhtasar: null, hadeethenc: 'ha', wbw: null, store: NONE },
  { code: 'de', native: 'Deutsch', english: 'German', dir: 'ltr', tag: 'de', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'german_rwwad', mokhtasar: null, hadeethenc: 'de', wbw: null, store: BOTH },
  { code: 'ps', native: 'پښتو', english: 'Pashto', dir: 'rtl', tag: 'ps', numbering: 'arabext', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'pashto_rwwad', mokhtasar: 'pashto_mokhtasar', hadeethenc: 'ps', wbw: null, store: NONE },
  { code: 'uz', native: 'Ўзбекча', english: 'Uzbek (Cyrillic)', dir: 'ltr', tag: 'uz-Cyrl', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'uzbek_rwwad', mokhtasar: 'uzbek_mokhtasar', hadeethenc: 'uz', wbw: null, store: NONE },
  { code: 'bs', native: 'Bosanski', english: 'Bosnian', dir: 'ltr', tag: 'bs', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'bosnian_rwwad', mokhtasar: 'bosnian_mokhtasar', hadeethenc: 'bs', wbw: null, store: NONE },
  { code: 'so', native: 'Soomaali', english: 'Somali', dir: 'ltr', tag: 'so', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 1, meanings: 'quranenc', quranenc: 'somali_yacob', mokhtasar: null, hadeethenc: 'so', wbw: null, store: NONE },
  // Wave 2 (add-on 0072-add130 §2, add-on 0072-add152 §3 ب3), in the order Talal named them. Kurdish is Central Kurdish
  // (Sorani) in Arabic script, the Kurdish of QuranEnc and HadeethEnc: its code is theirs and the app's content code
  // (ku), its tag CLDR's (ckb). Tagalog's code is theirs too (tl), its tag the one CLDR gives it (fil).
  { code: 'am', native: 'አማርኛ', english: 'Amharic', dir: 'ltr', tag: 'am', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'amharic_sadiq', mokhtasar: null, hadeethenc: 'am', wbw: null, store: PLAY },
  { code: 'yo', native: 'Yorùbá', english: 'Yoruba', dir: 'ltr', tag: 'yo', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'yoruba_mikail', mokhtasar: null, hadeethenc: 'yo', wbw: null, store: NONE },
  { code: 'tl', native: 'Filipino', english: 'Filipino (Tagalog)', dir: 'ltr', tag: 'fil', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'tagalog_rwwad', mokhtasar: 'tagalog_mokhtasar', hadeethenc: 'tl', wbw: null, store: PLAY },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil', dir: 'ltr', tag: 'ta', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'tamil_omar', mokhtasar: 'tamil_mokhtasar', hadeethenc: 'ta', wbw: 'qf', store: BOTH },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam', dir: 'ltr', tag: 'ml', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'malayalam_kunhi', mokhtasar: 'malayalam_mokhtasar', hadeethenc: 'ml', wbw: null, store: BOTH },
  { code: 'ku', native: 'کوردی', english: 'Central Kurdish (Sorani)', dir: 'rtl', tag: 'ckb', numbering: 'arab', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'kurdish_bamoki', mokhtasar: 'kurdish_mokhtasar', hadeethenc: 'ku', wbw: null, store: NONE },
  { code: 'th', native: 'ไทย', english: 'Thai', dir: 'ltr', tag: 'th', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'thai_rwwad', mokhtasar: 'thai_mokhtasar', hadeethenc: 'th', wbw: null, store: BOTH },
  { code: 'vi', native: 'Tiếng Việt', english: 'Vietnamese', dir: 'ltr', tag: 'vi', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'vietnamese_rwwad', mokhtasar: 'vietnamese_mokhtasar', hadeethenc: 'vi', wbw: null, store: BOTH },
  { code: 'ja', native: '日本語', english: 'Japanese', dir: 'ltr', tag: 'ja', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'japanese_saeedsato', mokhtasar: 'japanese_mokhtasar', hadeethenc: 'ja', wbw: null, store: BOTH },
  { code: 'pt', native: 'Português', english: 'Portuguese', dir: 'ltr', tag: 'pt', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'portuguese_nasr', mokhtasar: null, hadeethenc: 'pt', wbw: null, store: BOTH },
  // Italian: QuranEnc's Italian (italian_rwwad) is served by its API though not on /translations/list; built by add-on
  // 0072-add158 §1.6 as Russian is. Its al-Mukhtasar, kept since reply 0031-add14, is shown since add-on 0072-add160 §أ1.
  { code: 'it', native: 'Italiano', english: 'Italian', dir: 'ltr', tag: 'it', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'italian_rwwad', mokhtasar: 'italian_mokhtasar', hadeethenc: 'it', wbw: null, store: BOTH },
  { code: 'az', native: 'Azərbaycanca', english: 'Azerbaijani', dir: 'ltr', tag: 'az', numbering: 'latn', status: 'built', strings: 'pack', reviewed: false, wave: 2, meanings: 'quranenc', quranenc: 'azeri_musayev', mokhtasar: 'azeri_mokhtasar', hadeethenc: 'az', wbw: null, store: PLAY },
] as const satisfies readonly LangEntry[]

/** Every language of the registry, built or waiting. */
export type Lang = (typeof LANG_REGISTRY)[number]['code']
/** The ten whose strings live in each module beside Arabic (CLAUDE.md §4). */
export type BaseLang = Extract<(typeof LANG_REGISTRY)[number], { strings: 'inline' }>['code']
/** The later languages, whose strings are a pack each (web/src/i18n/packs/<code>.json). */
export type PackLang = Exclude<Lang, BaseLang>

const ENTRIES: readonly LangEntry[] = LANG_REGISTRY
const BY_CODE = new Map<string, LangEntry>(ENTRIES.map((l) => [l.code, l]))

export const ALL_LANGS = LANG_REGISTRY.map((l) => l.code) as readonly Lang[]
export const BASE_LANGS = ENTRIES.filter((l) => l.strings === 'inline').map((l) => l.code) as readonly BaseLang[]
export const PACK_LANGS = ENTRIES.filter((l) => l.strings === 'pack').map((l) => l.code) as readonly PackLang[]
/** The languages the interface can be shown in today: the built ones. */
export const INTERFACE_LANGS = ENTRIES.filter((l) => l.status === 'built').map((l) => l.code) as readonly Lang[]

export const langEntry = (code: string): LangEntry | undefined => BY_CODE.get(code)
/** A code of the registry (built or waiting). */
export const isRegistered = (v: unknown): v is Lang => typeof v === 'string' && BY_CODE.has(v)
/** A language the interface can be shown in today. */
export const isInterfaceLang = (v: unknown): v is Lang => typeof v === 'string' && BY_CODE.get(v)?.status === 'built'
export const isPackLang = (v: unknown): v is PackLang => typeof v === 'string' && BY_CODE.get(v)?.strings === 'pack'
/** The BCP 47 tag for `lang` attributes (zh-Hans, uz-Cyrl); the code itself for an unknown one. */
export const langTag = (code: string): string => BY_CODE.get(code)?.tag ?? code
export const langDir = (code: string): 'rtl' | 'ltr' => BY_CODE.get(code)?.dir ?? 'ltr'
/** Whether the language is written in Latin letters (its own name is: «Türkçe», «Filipino»; not «اردو», «বাংলা», «Ўзбекча»).
 *  A Latin name of a source or a work stands in its own line only there (add-on 0072-add160 §أ10). */
export const writtenInLatin = (code: string): boolean => /[A-Za-z]/.test(BY_CODE.get(code)?.native ?? '')

/** Method 2's languages still in draft (decisions 8 and 29 of 1.3): no speaker has reviewed a sample of their machine
 *  translations, so what method 2 makes in them stays out of the app (relay/w1/0072-review-queue/method2-1.3/README.md).
 *  The other 23 (every language but Arabic and these) are reviewed. */
export const METHOD2_DRAFT_LANGS = ['am', 'yo', 'so', 'ta', 'ml', 'ha', 'ps', 'ku'] as const satisfies readonly Lang[]
/** «بسّط لي» / «اشرح لي بلغتي» (CLAUDE.md §3 rule 12): every language of the 32 (add-on 0072-add178 §3.8: «يعملان بلغته»,
 *  which ends decision 29's withholding of the eight drafts), the eight with the independent review of another model on
 *  each explanation before it is shown or kept (worker/src/explain.ts needsReview, as the world languages of
 *  shared/world-langs.ts). The web shows the button for these (web/src/trust/ExplainBox.tsx). */
export const EXPLAIN_LANGS = ALL_LANGS as readonly Lang[]
/** The 23 languages whose method-2 work is reviewed (all but Arabic and the eight drafts): the scope of the stored
 *  method-2 sets (scripts/translate/sharh-scope.mjs), which EXPLAIN_LANGS was until add-on 0072-add178 §3.8. */
export const METHOD2_REVIEWED_LANGS = ALL_LANGS.filter((l) => l !== 'ar' && !(METHOD2_DRAFT_LANGS as readonly string[]).includes(l)) as readonly Lang[]
export const explainOffered = (code: string): boolean => (EXPLAIN_LANGS as readonly string[]).includes(code)
