// The facts of «عن الترجمات» for one content language (add-on 0072-add160 §ج5): web/src/i18n/about-tr/<code>.json, built
// from the app's own data by scripts/i18n/about-translations-build.mjs. Each file is a chunk of its own, read when the
// page opens, so the main bundle carries none of them.

/** One group of the language-barrier audit (scripts/audit/lang-barrier.mjs), as the page shows it. */
export type AuditCounts = { human: number; machine: number; englishOnly: number; arabicOnly: number; absent: number }
export type AuditGroup = 'meaning' | 'wbw' | 'tafsir' | 'hadithText' | 'hadithMore' | 'adhkar' | 'names' | 'salaf' | 'lessons' | 'fasting' | 'fatwas' | 'ask' | 'cards' | 'extras'

export type TranslationsSummary = {
  code: string
  /** The meaning of the ayat: the original (Arabic), the Ayat archive's (source أ) or QuranEnc's (source ط). */
  meaning: { source: 'original' } | { source: 'ksu'; translator: string } | { source: 'quranenc'; key: string; version: string; translator: string | null }
  /** What the ayah panel shows in the tafsir's place (web/src/quran/tafsir-place.ts). */
  tafsir:
    | { source: 'original' }
    | { source: 'ibn-kathir-en'; ayat: number }
    | { source: 'mukhtasar'; key: string; ayat: number }
    | { source: 'footnotes'; ayat: number }
    | null
  /** al-Saʿdi's tafsir in the language, QuranEnc's human translation (decision 10), in the same place; null where none. */
  saadi?: { key: string; version: string; ayat: number } | null
  /** HadeethEnc's rows in the language, and its version where data/sources.json names it. */
  hadith: { rows: number; explained: number; version: string | null } | null
  wbw: 'qul' | 'qf' | null
  /** The ayat of the reviewed machine translation of al-Muyassar published in the language (web/public/explain). */
  muyassarMt: number
  /** The audit's counts by group; null where the audit does not measure the language. */
  audit: Partial<Record<AuditGroup, AuditCounts>> | null
}

const FILES = import.meta.glob<TranslationsSummary>('../../i18n/about-tr/*.json', { import: 'default' })

const memo = new Map<string, Promise<TranslationsSummary | null>>()

/** The summary of a content language, or null (no file: a language the app does not serve). */
export function loadSummary(code: string): Promise<TranslationsSummary | null> {
  let p = memo.get(code)
  if (!p) {
    const file = FILES[`../../i18n/about-tr/${code}.json`]
    p = file
      ? file().catch(() => {
          memo.delete(code)
          return null
        })
      : Promise.resolve(null)
    memo.set(code, p)
  }
  return p
}
