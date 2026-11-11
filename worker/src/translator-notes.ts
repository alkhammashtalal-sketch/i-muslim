// Another QuranEnc translation's footnotes in the tafsir's place (decision 11, relay/w1/0072-review-queue/
// decisions-1.3.md; source ط, under the same switch as QuranEnc's al-Mukhtasar): for Swahili, Ali Mohsin Al-Barwani's
// human footnotes (swahili_barawani), verbatim, credited to him with QuranEnc's version and the translation's link;
// the meaning shown stays Rowad's. Rows in tafsir_translations (migration 0010) with source 'quranenc-notes', written
// by scripts/ingest/translator-notes.mjs into data/processed/translator-notes.sql (loaded by the coordinator).
//   GET /api/translator-notes/:sura/:aya?lang=sw → { text, lang, translator, version, source_key } | { found: false }
// One read by primary key. A language not in web/src/config/translator-notes.json is 404; a missing table is no text.
import CONFIG from '../../web/src/config/translator-notes.json'
import type { Env } from './index'
import { quranEncOn } from './mukhtasar'
import { json, notFound } from './reader'

export const NOTES_SOURCE = 'quranenc-notes'
type Entry = { key: string; translator: string; version: string }
export const NOTES_LANGS = CONFIG.langs as Record<string, Entry>

export async function handleTranslatorNotes(request: Request, env: Env, url: URL): Promise<Response | null> {
  const m = url.pathname.match(/^\/api\/translator-notes\/(\d{1,3})\/(\d{1,3})$/)
  if (!m || request.method !== 'GET') return null
  const lang = url.searchParams.get('lang') ?? ''
  const c = Object.prototype.hasOwnProperty.call(NOTES_LANGS, lang) ? NOTES_LANGS[lang] : null
  const sura = Number(m[1])
  const aya = Number(m[2])
  if (!quranEncOn(env) || !c || sura < 1 || sura > 114 || aya < 1) return notFound()
  const r = await env.DB.prepare('SELECT text, version, source_key FROM tafsir_translations WHERE source = ? AND lang = ? AND sura = ? AND aya = ?')
    .bind(NOTES_SOURCE, lang, sura, aya)
    .first<{ text: string; version: string | null; source_key: string | null }>()
    .catch(() => null)
  if (!r?.text?.trim() || r.source_key !== c.key) return json({ found: false }, 200, 'no-store')
  return json({ text: r.text, lang, translator: c.translator, version: r.version, source_key: r.source_key }, 200, 'no-store')
}
