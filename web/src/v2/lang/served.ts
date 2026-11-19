// The languages the app serves content in (reply 0033 §أ1): data/served-langs.json, computed from the data by
// scripts/daily/served-langs-build.mjs, with each one's badges and the direction of its script. The interface is in the
// built languages of shared/langs.ts (the ten of CLAUDE.md §4 and the later ones with their packs, add-on 0072-add130
// §2); the content language may be any of these.
import type { Lang } from '../../../../shared/api'
import data from '../../../../data/served-langs.json'
import { isLang } from '../../i18n'
import { BASE_LANGS } from '../../../../shared/langs'
import { isWorldLang, LISTED_WORLD, tierOf, type WorldNames, type WorldTier } from '../../../../shared/world-langs'

/** The badges, in the order they are shown (reply 0033-add2 §2; scripts/daily/served-langs-rule.mjs): they say what
 *  is missing, and «كامل» when nothing is. */
export const BADGES = ['full', 'no-tafsir', 'some-hadith-ar', 'hadith-ar'] as const
export type Badge = (typeof BADGES)[number]
export type ServedLang = { code: string; dir: 'rtl' | 'ltr'; badges: Badge[]; namesAs?: string }

const isBadge = (b: unknown): b is Badge => (BADGES as readonly unknown[]).includes(b)
export const SERVED: ServedLang[] = (data.langs as { code: string; dir: string; badges: string[]; names_as?: string }[]).map((l) => ({
  code: l.code,
  dir: l.dir === 'rtl' ? 'rtl' : 'ltr',
  badges: BADGES.filter((b) => l.badges.filter(isBadge).includes(b)),
  ...(l.names_as ? { namesAs: l.names_as } : {}),
}))
const BY_CODE = new Map(SERVED.map((l) => [l.code, l]))

/** QuranEnc's 28 other languages (add-on 0072-add60 §7): the translation of the meanings alone. The language picker
 *  lists them in a group of their own under the 31 (the welcome page's lock, CLAUDE.md §8); a phone in one of them opens
 *  on its meanings at the first run (Talal, add-on 0072-add62 §2). The same codes as KEYS_ADD60 in
 *  scripts/ingest/quranenc-fetch.mjs (checked in worker/test/quran-reader-add60.test.ts). */
export const MEANINGS_ONLY: ReadonlySet<string> = new Set([
  'aa', 'ak', 'am', 'ceb', 'de', 'gu', 'ha', 'hr', 'kn', 'ln', 'lt', 'mdh', 'mk', 'mos', 'nl', 'nqo', 'om', 'pa', 'pt', 'rn', 'ro', 'rw', 'so', 'sq', 'sv', 'sw', 'tg', 'yo',
])

export const isServed = (code: unknown): code is string => typeof code === 'string' && BY_CODE.has(code)

// Arabic-script languages among the translations (the fallback when neither the data nor Intl says).
const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ug', 'ku', 'ckb', 'nqo'])

/** The direction of a content language: from the data (read from the translation's own letters: QuranEnc's Kurdish is
 *  Central Kurdish in Arabic script), else Intl.Locale's text info when the browser has it, else the list above. */
export function contentDir(code: string): 'rtl' | 'ltr' {
  const known = BY_CODE.get(code)?.dir
  if (known) return known
  try {
    const loc = new Intl.Locale(code) as Intl.Locale & { textInfo?: { direction?: string }; getTextInfo?: () => { direction?: string } }
    const d = (loc.getTextInfo?.() ?? loc.textInfo)?.direction
    if (d === 'rtl' || d === 'ltr') return d
  } catch {
    // an unknown tag: the list decides
  }
  return RTL.has(code) ? 'rtl' : 'ltr'
}

/** The interface language that goes with a content language: itself when it is an interface language (the ten and
 *  the built later languages, shared/langs.ts), else English (the orchestrator's decision 2 for reply 0033). */
export const uiLangFor = (content: string): Lang => (isLang(content) ? content : 'en')

/** The content language kept with the settings: a served language that agrees with the interface language (one of the
 *  ten is both; any other goes with English), else the interface language itself. */
export function contentFor(stored: unknown, lang: Lang): string {
  // an interface language with no content of its own yet (a later language waiting for its meanings) reads English's
  const own = isServed(lang) ? lang : 'en'
  if (!isServed(stored)) return own
  // the English interface goes with any served language, as it did before the later languages had their own (a
  // reader who chose Persian then keeps it with English until choosing again, when the interface follows it)
  return uiLangFor(stored) === lang || (lang === 'en' && !(BASE_LANGS as readonly string[]).includes(stored)) ? stored : own
}

// ---------- Names ----------
// From Intl.DisplayNames (CLDR) at build time, in data/served-langs.json: a browser with trimmed locale data answers
// in its own default language instead (in Chrome, Assamese, Uyghur and Pashto came back with their Arabic names as
// their own), so the names are not asked of the browser.

type Names = Record<string, string> & { self: string }
const NAMES = new Map((data.langs as { code: string; names: Names }[]).map((l) => [l.code, l.names]))
const nameIn = (locale: string, code: string): string | undefined => NAMES.get(code)?.[locale === 'self' ? 'self' : locale]

/** A name's first letter in capitals, in scripts that have them («español» → «Español», as on the board). */
const capital = (s: string, locale: string) => (s ? s.charAt(0).toLocaleUpperCase(locale) + s.slice(1) : s)

// The two corrections to CLDR's Arabic names (reply 0033 §أ1).
const AR_FIX: Record<string, string> = { ur: 'الأردية', ms: 'الملايوية' }

/** The language's name in the interface language (its Arabic name in Arabic, with the two corrections). */
export function uiName(code: string, uiLang: Lang): string {
  if (uiLang === 'ar' && AR_FIX[code]) return AR_FIX[code]
  return capital(nameIn(uiLang, code) ?? nameIn('en', code) ?? code, uiLang)
}
/** The language's name in itself (QuranEnc's Kurdish is named as Central Kurdish, the script of its text). */
export function nativeName(code: string): string {
  const as = BY_CODE.get(code)?.namesAs ?? code
  return capital(nameIn('self', code) ?? nameIn('en', code) ?? code, as)
}
export const englishName = (code: string) => capital(nameIn('en', code) ?? code, 'en')
/** The header's language button (reply 0045 ب): the language by its own name, short where the name is long, never cut
 *  with an ellipsis. «Indonesia» and «Melayu» are already the names' short forms; Central Kurdish is «کوردی» there. */
const SHORT_NATIVE: Record<string, string> = { ku: 'کوردی' }
export const shortNativeName = (code: string) => SHORT_NATIVE[code] ?? nativeName(code)

/** `tier`: a language of the any-language layer (shared/world-langs.ts) shows its tier (add-on 0072-add181 §2, §6). */
export type LangRow = { code: string; native: string; ui: string; en: string; badges: Badge[]; dir: 'rtl' | 'ltr'; namesAs?: string; tier?: WorldTier }

/** Every served language with its names, ordered by its name in the interface language (Intl.Collator). */
export function servedRows(uiLang: Lang): LangRow[] {
  const coll = new Intl.Collator(uiLang)
  return SERVED.map((l) => ({ code: l.code, native: nativeName(l.code), ui: uiName(l.code, uiLang), en: englishName(l.code), badges: l.badges, dir: l.dir, namesAs: l.namesAs })).sort(
    (a, b) => coll.compare(a.ui, b.ui) || a.code.localeCompare(b.code),
  )
}

// The world languages' English and Arabic names (shared/world-names.json), loaded with the picker, not with the first
// screen (worker/test/budget-0072-add160.test.ts): until they arrive a row shows its own name alone.
let WORLD_NAMES: WorldNames | null = null
let namesGen = 0
/** The names, once (the picker and its search ask for them when opened). */
export async function loadWorldNames(): Promise<WorldNames | null> {
  if (WORLD_NAMES) return WORLD_NAMES
  try {
    WORLD_NAMES = ((await import('../../../../shared/world-names.json')).default as unknown as { names: WorldNames }).names
    namesGen++
  } catch {
    // not reachable now (the chunk): the rows keep their own names
  }
  return WORLD_NAMES
}
/** Changes when the names arrive (the search's index is built again). */
export const worldNamesGen = () => namesGen

/** The listed world languages the app serves no content in (add-on 0072-add179 §1): their own names (the sources' and
 *  ours), their tier, in the list's order. */
export function worldRows(uiLang: Lang): LangRow[] {
  return LISTED_WORLD.filter((w) => !BY_CODE.has(w.code)).map((w) => {
    const [english, ar] = WORLD_NAMES?.[w.code] ?? [w.native, w.native]
    return { code: w.code, native: w.native, ui: uiLang === 'ar' ? ar : english, en: english, badges: [], dir: w.dir, tier: w.tier }
  })
}
/** The tier a served language beyond the 32 shows, when the any-language layer lists it. */
export const servedTier = (code: string): WorldTier | undefined => (isWorldLang(code) ? tierOf(code) : undefined)

/** The badges that some row of the list carries, in their order: one line under the list for each (reply 0033-add2 §2). */
export const shownBadges = (rows: readonly { badges: readonly Badge[] }[]): Badge[] => BADGES.filter((b) => rows.some((r) => r.badges.includes(b)))

/** «لغة جهازك»: the first of the device's languages that is served (zh-Hans-CN → zh, fil → tl, ckb → ku). */
const DEVICE_ALIAS: Record<string, string> = { fil: 'tl', ckb: 'ku', kmr: 'ku', pes: 'fa', prs: 'fa', zsm: 'ms', ful: 'ff', ind: 'id', in: 'id' }
export function deviceLang(langs: readonly string[] = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])): string | null {
  for (const tag of langs) {
    const base = String(tag ?? '').toLowerCase().split(/[-_]/)[0]
    const code = DEVICE_ALIAS[base] ?? base
    if (BY_CODE.has(code)) return code
  }
  return null
}

/** What «عن التطبيق» counts (reply 0043-add3), from data/served-langs.json at build time, so the numbers follow the
 *  data: the languages besides Arabic with the meanings of the Quran, with al-Mukhtasar as served (not the stored
 *  Arabic and Italian, not «the original» of Arabic), and with HadeethEnc's hadiths and their explanation. */
type DataLang = { code: string; meanings?: { rows?: number } | null; mukhtasar?: unknown; hadith?: { explained?: number } | null }
const LANGS_DATA = (data.langs as DataLang[]).filter((l) => l.code !== 'ar')
export const CONTENT_COUNTS = {
  meanings: LANGS_DATA.filter((l) => (l.meanings?.rows ?? 0) > 0).length,
  mukhtasar: LANGS_DATA.filter((l) => !!l.mukhtasar).length,
  hadith: LANGS_DATA.filter((l) => (l.hadith?.explained ?? 0) > 0).length,
}
/** The content languages with al-Mukhtasar as served (reply 0072 §10: «عن التطبيق» says so where it is absent, as in
 *  English, Urdu and Malay). */
export const hasMukhtasar = (code: string) => LANGS_DATA.some((l) => l.code === code && !!l.mukhtasar)
