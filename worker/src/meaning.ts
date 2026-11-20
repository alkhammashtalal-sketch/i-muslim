// The meaning of an ayah in the reader's language (command 22; reply 0032 A): human translations in
// ayah_translations (migrations 0005, 0007): 27 languages from QuranEnc (source ط) with version, footnotes and key,
// and QuranEnc's 28 others since add-on 0072-add60 §7 (scripts/index/load-translations.mjs --add60), Russian and Italian
// since add-on 0072-add158 §1.6 (--add158), seven of the 16 with the English interface since add-on 0072-add216 §1
// (--add216), Bengali and Malay
// from the Ayat archive. Read by primary key only: (lang, sura, aya), or the (lang, sura) prefix for
// a whole sura. English stays Sahih International (text_en); Arabic has no row.
// The rows of shared/meaning-exclusions.json (decisions-1.3 #202 (ب): a meaning that belongs to another ayah) are never
// returned: the ayah then shows what a language with no translation shows (Sahih International beside the Arabic).
import type { Meaning } from '../../shared/api'
import { meaningExcluded } from '../../shared/meaning-exclusions'
import type { Env } from './index'

export const MEANING_LANGS = [
  'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ps', 'ug', 'ku', 'zh', 'ta', 'ml', 'ff', 'ja', 'vi', 'th', 'km', 'tl', 'bs', 'sr', 'az', 'uz', 'ky', 'si', 'te', 'as',
  // Add-on 0072-add60 §7: QuranEnc's own ISO codes (three letters for Cebuano, Maguindanao, Mossi and N'Ko).
  'aa', 'ak', 'am', 'ceb', 'de', 'gu', 'ha', 'hr', 'kn', 'ln', 'lt', 'mdh', 'mk', 'mos', 'nl', 'nqo', 'om', 'pa', 'pt', 'rn', 'ro', 'rw', 'so', 'sq', 'sv', 'sw', 'tg', 'yo',
  // Add-on 0072-add158 §1.6: Russian and Italian by the Rowad Translation Center's keys (russian_rwwad, italian_rwwad),
  // served by QuranEnc's API though not on /translations/list (scripts/index/load-translations.mjs --add158).
  'ru', 'it',
  // Add-on 0072-add216 §1: the seven of the 16 with the English interface that had none, by QuranEnc's keys outside the
  // list (KEYS_216; scripts/index/load-translations.mjs --add216).
  'dag', 'ilp', 'kbd', 'ko', 'lg', 'luy', 'yao',
] as const
export const meaningLang = (v: string | null | undefined): string | null => ((MEANING_LANGS as readonly string[]).includes(v ?? '') ? (v as string) : null)
type Row = { text: string; translator: string; version?: string | null; footnotes?: string | null; source_key?: string | null }
// Rows from before migration 0007 have none of these; QuranEnc rows have all three.
const extra = (r: Row) => (r.source_key ? { version: r.version ?? null, footnotes: r.footnotes ?? null, source_key: r.source_key } : {})
const ayahOf = (id: string) => /^quran:(\d{1,3}):(\d{1,3})$/.exec(id)

/** The meanings of some ayat (at most a card's worth) in one language, in one batch of primary-key reads. */
export async function meaningsOf(env: Env, ids: string[], lang: string | null): Promise<Map<string, Meaning>> {
  const out = new Map<string, Meaning>()
  const ml = meaningLang(lang)
  const ayat = ids.map((id) => [id, ayahOf(id)] as const).filter((x): x is [string, RegExpExecArray] => !!x[1])
  if (!ml || !ayat.length) return out
  const res = await env.DB.batch(
    ayat.map(([, m]) => env.DB.prepare('SELECT text, translator, version, footnotes, source_key FROM ayah_translations WHERE lang = ? AND sura = ? AND aya = ?').bind(ml, Number(m[1]), Number(m[2]))),
  )
  ayat.forEach(([id, m], i) => {
    const r = (res[i].results as Row[])[0]
    if (r && !meaningExcluded(ml, Number(m[1]), Number(m[2]), r.source_key)) out.set(id, { lang: ml, text: r.text, translator: r.translator, ...extra(r) })
  })
  return out
}

/** A whole sura's meanings in one language: aya → text, and the translator, version and key. */
export async function suraMeanings(env: Env, sura: number, lang: string | null): Promise<{ translator: string; version: string | null; source_key: string | null; byAya: Map<number, string> } | null> {
  const ml = meaningLang(lang)
  if (!ml) return null
  const { results: all } = await env.DB.prepare('SELECT aya, text, translator, version, source_key FROM ayah_translations WHERE lang = ? AND sura = ? ORDER BY aya')
    .bind(ml, sura)
    .all<{ aya: number; text: string; translator: string; version: string | null; source_key: string | null }>()
  const results = all.filter((r) => !meaningExcluded(ml, sura, r.aya, r.source_key))
  if (!results.length) return null
  return { translator: results[0].translator, version: results[0].version ?? null, source_key: results[0].source_key ?? null, byAya: new Map(results.map((r) => [r.aya, r.text])) }
}

/** A whole sura's meanings in one language as the ayah panel shows them (footnotes, version and key included), for the
 *  app to keep on the device once the reader chooses the language (reply 0033 §ب3: «ترجمة لغة المستخدم تُحمَّل عند
 *  اختيارها، وتبقى على الجهاز»). One read by the (lang, sura) prefix of the primary key. Each entry is exactly what
 *  meaningsOf returns for that ayah. */
export async function suraMeaningEntries(env: Env, sura: number, lang: string | null): Promise<{ lang: string; sura: number; meanings: Record<number, Meaning> } | null> {
  const ml = meaningLang(lang)
  if (!ml || !Number.isInteger(sura) || sura < 1 || sura > 114) return null
  const { results: all } = await env.DB.prepare('SELECT aya, text, translator, version, footnotes, source_key FROM ayah_translations WHERE lang = ? AND sura = ? ORDER BY aya')
    .bind(ml, sura)
    .all<Row & { aya: number }>()
  const results = all.filter((r) => !meaningExcluded(ml, sura, r.aya, r.source_key))
  if (!results.length) return null
  return { lang: ml, sura, meanings: Object.fromEntries(results.map((r) => [r.aya, { lang: ml, text: r.text, translator: r.translator, ...extra(r) }])) }
}
