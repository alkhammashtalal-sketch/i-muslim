// al-Saʿdi's tafsir in the reader's language, in the tafsir's place (decision 10, decisions-1.3; source ط): QuranEnc's
// human translations of it (Urdu, Russian, Swahili, Turkish, Indonesian, Persian), verbatim, from
// /api/saadi-tr/:s/:a?lang= (worker/src/saadi-translation.ts). Asked only in a language
// web/src/config/saadi-translations.json names; the Arabic al-Saʿdi stays where it is, under its own chip.
import { api } from '../api/base'
import CONFIG from '../config/saadi-translations.json'

export type SaadiTranslation = { lang: string; text: string; version: string | null; source_key: string }

// a language with `held` (an obvious defect in QuranEnc's text, add-on 0072-add158 §1.6) is not asked
const LANGS: Record<string, { key: string; version: string }> = Object.fromEntries(
  Object.entries(CONFIG.langs as Record<string, { key: string; version: string; held?: string }>).filter(([, c]) => !c.held),
)
export const hasSaadiTranslation = (lang: string) => Object.prototype.hasOwnProperty.call(LANGS, lang)

const memo = new Map<string, Promise<SaadiTranslation | null>>()

/** al-Saʿdi in the language on one ayah, or null (another language, none on that ayah, switched off, offline). */
export function getSaadiTranslation(id: string, lang: string): Promise<SaadiTranslation | null> {
  const m = /^quran:(\d{1,3}):(\d{1,3})$/.exec(id)
  if (!m || !hasSaadiTranslation(lang)) return Promise.resolve(null)
  const key = `${m[1]}/${m[2]}?lang=${lang}`
  let p = memo.get(key)
  if (!p) {
    p = fetch(api(`/api/saadi-tr/${key}`))
      .then(async (r) => (r.ok ? ((await r.json()) as Partial<SaadiTranslation>) : null))
      .then((r) =>
        r && typeof r.text === 'string' && r.text.trim() && r.source_key === LANGS[lang].key
          ? { lang, text: r.text, version: r.version ?? null, source_key: r.source_key }
          : null,
      )
      .catch(() => {
        memo.delete(key) // offline: asked again next time
        return null
      })
    memo.set(key, p)
  }
  return p
}
