// al-Saʿdi's tafsir in the reader's language (decision 10, relay/w1/0072-review-queue/decisions-1.3.md; source ط,
// under the same switch as QuranEnc's al-Mukhtasar): QuranEnc's human translations of it in Urdu, Russian, Swahili,
// Turkish, Indonesian and Persian, verbatim, with QuranEnc's version and the translation's page. Rows in
// tafsir_translations (migration 0010) with source 'quranenc-saadi', written by scripts/ingest/quranenc-saadi-build.mjs
// into data/processed/saadi-translations.sql (loaded by the coordinator).
//   GET /api/saadi-tr/:sura/:aya?lang=ru → { text, lang, version, source_key } | { found: false }
// One read by primary key. A language not in web/src/config/saadi-translations.json, or held there, is 404; a missing
// table is no text.
import CONFIG from '../../web/src/config/saadi-translations.json'
import type { Env } from './index'
import { quranEncOn } from './mukhtasar'
import { json, notFound } from './reader'

export const SAADI_SOURCE = 'quranenc-saadi'
type Entry = { key: string; version: string; held?: string }
// a language with `held` (an obvious defect in QuranEnc's text, add-on 0072-add158 §1.6) is not served
export const SAADI_LANGS: Record<string, Entry> = Object.fromEntries(Object.entries(CONFIG.langs as Record<string, Entry>).filter(([, c]) => !c.held))

export async function handleSaadiTranslation(request: Request, env: Env, url: URL): Promise<Response | null> {
  const m = url.pathname.match(/^\/api\/saadi-tr\/(\d{1,3})\/(\d{1,3})$/)
  if (!m || request.method !== 'GET') return null
  const lang = url.searchParams.get('lang') ?? ''
  const c = Object.prototype.hasOwnProperty.call(SAADI_LANGS, lang) ? SAADI_LANGS[lang] : null
  const sura = Number(m[1])
  const aya = Number(m[2])
  if (!quranEncOn(env) || !c || sura < 1 || sura > 114 || aya < 1) return notFound()
  const r = await env.DB.prepare('SELECT text, version, source_key FROM tafsir_translations WHERE source = ? AND lang = ? AND sura = ? AND aya = ?')
    .bind(SAADI_SOURCE, lang, sura, aya)
    .first<{ text: string; version: string | null; source_key: string | null }>()
    .catch(() => null)
  if (!r?.text?.trim() || r.source_key !== c.key) return json({ found: false }, 200, 'no-store')
  return json({ text: r.text, lang, version: r.version, source_key: r.source_key }, 200, 'no-store')
}
