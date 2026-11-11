// Another QuranEnc translation's footnotes in the tafsir's place (decision 11, decisions-1.3): for Swahili, Ali Mohsin
// Al-Barwani's human footnotes (swahili_barawani), verbatim, from /api/translator-notes/:s/:a?lang= (worker/src/
// translator-notes.ts). Asked only in a language web/src/config/translator-notes.json names; the meaning shown stays
// the language's own.
import { api } from '../api/base'
import CONFIG from '../config/translator-notes.json'
import type { Footnotes } from './tafsir-place'

const LANGS = CONFIG.langs as Record<string, { key: string; translator: string; version: string }>
export const hasTranslatorNotes = (lang: string) => Object.prototype.hasOwnProperty.call(LANGS, lang)

const memo = new Map<string, Promise<Footnotes | null>>()

/** The other translation's footnotes on one ayah, or null (another language, no footnote there, switched off, offline). */
export function getTranslatorNotes(id: string, lang: string): Promise<Footnotes | null> {
  const m = /^quran:(\d{1,3}):(\d{1,3})$/.exec(id)
  if (!m || !hasTranslatorNotes(lang)) return Promise.resolve(null)
  const key = `${m[1]}/${m[2]}?lang=${lang}`
  let p = memo.get(key)
  if (!p) {
    p = fetch(api(`/api/translator-notes/${key}`))
      .then(async (r) => (r.ok ? ((await r.json()) as Partial<Footnotes>) : null))
      .then((r) =>
        r && typeof r.text === 'string' && r.text.trim() && r.source_key === LANGS[lang].key
          ? { lang, text: r.text, translator: LANGS[lang].translator, version: r.version ?? null, source_key: r.source_key }
          : null,
      )
      .catch(() => null)
    memo.set(key, p)
  }
  return p
}
