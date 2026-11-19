// The Beautiful Names outside Arabic (add-on 0072-add177 §3د, Talal): the name stays in Arabic as it is, and under it
// its pronunciation in the reader's script and its meaning in the reader's language, from data/names-i18n/<lang>.json
// (scripts/names/i18n-build.mjs): a script's pronunciations once its column was reviewed, and the meanings that are
// human (an IslamHouse book, with its source) or method 2 rows an independent review passed; a language with nothing
// reviewed has no file and keeps the Arabic name alone. Each language is its own chunk of the build, read when it is
// the reader's, as method 2's files are (web/src/v2/method2/m2-cache.ts); Arabic reads nothing. The model is pure, so
// the unit tests read what the screens show (worker/test/names-i18n-0072-add177.test.ts).
import index from '../../../../../data/names-i18n/index.json'

export type NameEvidence = { text: string; source: string }
export type NameMeaning = { text: string; human?: { book: string; translator: string | null; url: string }; evidence?: NameEvidence[] }
export type NamesI18nFile = {
  lang: string
  /** The BCP 47 tag for the lang attribute (shared/langs.ts). */
  tag: string
  /** The script the pronunciation is spelt in (ISO 15924); «Arab»: the name with its vowel marks. */
  script: string
  pron: Record<string, string> | null
  meaning: Record<string, NameMeaning>
  /** Each name as the data writes it (a book spelling, a pair's half) → its card. */
  cardOf: Record<string, number>
}

/** What stands under the Arabic name: its pronunciation (null when its script is not reviewed), its meaning (null when
 *  none may be shown), `machine` when the meaning is ours (method 2), so the screen marks it «ترجمة آلية». */
export type NameGlossData = { tag: string; arabicScript: boolean; pron: string | null; meaning: string | null; machine: boolean; human: NameMeaning['human'] | null; refs?: EvidenceRef[] }

/** The HadeethEnc hadith an evidence quote of the meaning stands on: its number and its page in the reader's language. */
export type EvidenceRef = { id: string; url: string }
export const evidenceUrl = (lang: string, id: string) => `https://hadeethenc.com/${lang}/browse/hadith/${id}`
/** The references of a meaning's evidence quotes («… HadeethEnc hadith 6335 (Muslim 2713)»), once each, in order. An
 *  evidence whose source names no HadeethEnc number gives none: nothing is mended. */
export function evidenceRefs(lang: string, evidence: NameEvidence[] | undefined): EvidenceRef[] {
  const seen = new Set<string>()
  const out: EvidenceRef[] = []
  for (const e of evidence ?? []) {
    const id = /HadeethEnc hadith (\d{1,7})\b/.exec(typeof e.source === 'string' ? e.source : '')?.[1]
    if (id && !seen.has(id)) (seen.add(id), out.push({ id, url: evidenceUrl(lang, id) }))
  }
  return out
}

const RTL = new Set(['ur', 'fa', 'ps', 'ku'])
export const glossDir = (lang: string) => (RTL.has(lang) ? 'rtl' : 'ltr')

/** The gloss of a name in the language's file, or null (Arabic, nothing reviewed, or nothing for this name). `n`: the
 *  card when the caller knows it, else found from the name. */
export function glossOf(file: NamesI18nFile | null | undefined, lang: string, name: string, n?: number): NameGlossData | null {
  if (lang === 'ar' || !file || file.lang !== lang) return null
  const pron = file.pron?.[name] ?? null
  const card = n ?? file.cardOf[name]
  const m = card != null ? file.meaning[String(card)] : undefined
  const meaning = m && typeof m.text === 'string' && m.text.trim() ? m : null
  if (!pron && !meaning) return null
  const refs = evidenceRefs(lang, meaning?.evidence)
  return { tag: file.tag, arabicScript: file.script === 'Arab', pron, meaning: meaning?.text ?? null, machine: !!meaning && !meaning.human, human: meaning?.human ?? null, ...(refs.length ? { refs } : {}) }
}

const FILES = import.meta.glob<NamesI18nFile>('../../../../../data/names-i18n/[a-z][a-z].json', { import: 'default' })
const fileOf = (lang: string) => FILES[`../../../../../data/names-i18n/${lang}.json`]

/** The languages with anything to show (a few bytes, read at once). */
export const NAMES_I18N_LANGS: ReadonlySet<string> = new Set([...index.pron, ...index.meaning])

const LOADED = new Map<string, NamesI18nFile | null>()
const PENDING = new Map<string, Promise<NamesI18nFile | null>>()

/** The language's file once (null: Arabic, or nothing reviewed in it yet). */
export function loadNamesI18n(lang: string): Promise<NamesI18nFile | null> {
  if (LOADED.has(lang)) return Promise.resolve(LOADED.get(lang)!)
  const f = lang === 'ar' || !NAMES_I18N_LANGS.has(lang) ? undefined : fileOf(lang)
  if (!f) {
    LOADED.set(lang, null)
    return Promise.resolve(null)
  }
  let p = PENDING.get(lang)
  if (!p) {
    p = f().then(
      (v) => (LOADED.set(lang, v), PENDING.delete(lang), v),
      // the chunk could not be read: the Arabic name alone this time, and the next opening tries again
      () => (PENDING.delete(lang), null),
    )
    PENDING.set(lang, p)
  }
  return p
}
export const peekNamesI18n = (lang: string): NamesI18nFile | null => LOADED.get(lang) ?? null
