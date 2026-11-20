// Quran reader routes (command 09). Every query reads by key: suras(n), passages(id) or passages(sura, aya).
// No route returns the tafsir of a whole sura: tafsir is only served per ayah, by /api/passage/:id.
//   GET /api/suras          → SuraSummary[] (114)
//   GET /api/quarters       → the 240 quarters' opening words (quarters.ts, reply 0032 C)
//   GET /api/sura/:n[?en=1] → SuraResponse (ayah text; English meaning only with en=1)
//   GET /api/passage/:id    → PassageResponse
//   GET /api/meanings/:lang/:n → a sura's meanings in one language, for the app to keep offline (reply 0033 §ب3)
//   GET|POST /api/explain   → explain.ts («اشرح لي بلغتي», part B)
//   GET /api/mukhtasar/:s/:a → mukhtasar.ts (behind MUKHTASAR_PUBLIC, reply 0031-add9)
//   GET /api/translator-notes/:s/:a → translator-notes.ts (another QuranEnc translation's footnotes, decision 11)
//   GET /api/saadi-tr/:s/:a → saadi-translation.ts (al-Saʿdi's tafsir in the reader's language, decision 10)
import type { SuraAyah, SuraResponse, SuraSummary } from '../../shared/api'
import type { Env } from './index'
import { handleExplain } from './explain'
import { handleMukhtasar } from './mukhtasar'
import { handleTranslatorNotes } from './translator-notes'
import { handleSaadiTranslation } from './saadi-translation'
import { meaningLang, meaningsOf, suraMeaningEntries, suraMeanings } from './meaning'
import { getPassage } from './passage'
import { getQuarters } from './quarters'

// Bump to invalidate edge-cached reader responses after a data fix.
const CACHE_VERSION = 'r8' // r8: the Hausa meanings of 27:48–55 hidden (shared/meaning-exclusions.json, decisions-1.3 #202 (ب)), so no answer cached with them is served; r7: German 1.0.16 and Yoruba 1.0.10, and the Russian and Italian meanings (russian_rwwad, italian_rwwad), reached next's D1 on 8 November (add-on 0072-add158 §1.6), so no answer cached from the old rows, or with no Russian or Italian rows, is served; r6: the Tamil meanings on next corrected to QuranEnc tamil_omar 1.0.4 (8 November, add-on 0072-add158 §1.2), and the edge keeps an answer seven days (s-maxage=604800), so no answer cached from the old rows is served; r5: QuranEnc's 28 other languages (add-on 0072-add60 §7), so no answer cached before their rows reached D1 is served; r2: meanings from QuranEnc with version and key (reply 0032 A); r3: previews kept r2 answers cached before the QuranEnc load (reply 0037 §6); r4: v11 cached an empty sura list before its suras table was filled (reply 0071)
const LONG = 'public, max-age=86400, s-maxage=604800'

export const json = (data: unknown, status = 200, cache = LONG) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': status === 200 ? cache : 'no-store' },
  })
export const notFound = () => json({ ok: false, error: 'not_found' }, 404)

// Basmala shown at the head of every sura except al-Fatiha (where it is ayah 1) and at-Tawba (none).
export const BASMALA_ID = 'quran:1:1'
export const hasBasmala = (n: number) => n !== 1 && n !== 9

export async function listSuras(env: Env): Promise<SuraSummary[]> {
  const { results } = await env.DB.prepare('SELECT n, name, ayat, first_page AS page FROM suras ORDER BY n').all<SuraSummary>()
  return results
}

export async function getSura(env: Env, n: number, withEn: boolean, ml: string | null = null): Promise<SuraResponse | null> {
  if (!Number.isInteger(n) || n < 1 || n > 114) return null
  const cols = withEn ? 'aya, id, text, page, text_en' : 'aya, id, text, page'
  const stmts = [
    env.DB.prepare('SELECT n, name FROM suras WHERE n = ?').bind(n),
    env.DB.prepare(`SELECT ${cols} FROM passages WHERE sura = ? ORDER BY aya`).bind(n),
  ]
  if (hasBasmala(n)) stmts.push(env.DB.prepare('SELECT text FROM passages WHERE id = ?').bind(BASMALA_ID))
  const [meta, ayat, basmala] = await env.DB.batch(stmts)
  const s = (meta.results as { n: number; name: string }[])[0]
  if (!s) return null
  // The meaning in the reader's language (command 22), from the (lang, sura) prefix of ayah_translations' key.
  const m = await suraMeanings(env, n, ml)
  return {
    n: s.n,
    name: s.name,
    basmala: basmala ? ((basmala.results as { text: string }[])[0]?.text ?? null) : null,
    ayat: (ayat.results as SuraAyah[]).map((a) => {
      const base = withEn ? a : { aya: a.aya, id: a.id, text: a.text, page: a.page }
      const meaning = m?.byAya.get(a.aya)
      return meaning ? { ...base, meaning } : base
    }),
    ...(m ? { meaning_translator: m.translator, meaning_lang: ml!, ...(m.source_key ? { meaning_version: m.version, meaning_key: m.source_key } : {}) } : {}),
  }
}

// Key = path + the one parameter that changes the body (en), so ?lang=… does not split the cache.
export async function edgeCached(url: URL, build: () => Promise<Response>): Promise<Response> {
  const cache = typeof caches !== 'undefined' ? (caches as unknown as { default?: Cache }).default : undefined
  if (!cache) return build()
  const en = url.searchParams.get('en') === '1' ? '&en=1' : ''
  // ml (command 22) changes the body too: the meaning in one of seven languages.
  const ml = meaningLang(url.searchParams.get('ml'))
  // with=katheer (reply 0071 §5) adds Ibn Kathir to the passage: a body of its own, so a key of its own. «k=2»: next
  // cached a few passages without it before tafsir_books was loaded there (25 October); a new key leaves them behind.
  const katheer = (url.searchParams.get('with') ?? '').split(',').includes('katheer') ? '&with=katheer&k=2' : ''
  const key = new Request(`${url.origin}${url.pathname}?v=${CACHE_VERSION}${en}${ml ? `&ml=${ml}` : ''}${katheer}`)
  const hit = await cache.match(key)
  if (hit) return hit
  const res = await build()
  if (res.status === 200) await cache.put(key, res.clone())
  return res
}

/** Returns a Response for reader routes, or null when the path is not one of them. */
export async function handleReader(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname === '/api/explain') return handleExplain(request, env, url) // part B; null (→ 404) when switched off
  if (request.method !== 'GET') return null
  const mukhtasar = await handleMukhtasar(request, env, url)
  if (mukhtasar) return mukhtasar
  const notes = await handleTranslatorNotes(request, env, url)
  if (notes) return notes
  const saadiTr = await handleSaadiTranslation(request, env, url)
  if (saadiTr) return saadiTr
  const p = url.pathname

  if (p === '/api/suras') return edgeCached(url, async () => json(await listSuras(env)))
  if (p === '/api/quarters') return edgeCached(url, async () => json(await getQuarters(env)))

  const sura = p.match(/^\/api\/sura\/(\d{1,3})$/)
  if (sura) {
    const withEn = url.searchParams.get('en') === '1'
    const ml = meaningLang(url.searchParams.get('ml'))
    return edgeCached(url, async () => {
      const s = await getSura(env, Number(sura[1]), withEn, ml)
      return s ? json(s) : notFound()
    })
  }

  const meanings = p.match(/^\/api\/meanings\/([a-z]{2,3})\/(\d{1,3})$/)
  if (meanings) {
    return edgeCached(url, async () => {
      const m = await suraMeaningEntries(env, Number(meanings[2]), meanings[1])
      return m ? json(m) : notFound()
    })
  }

  const passage = p.match(/^\/api\/passage\/([^/]+)$/)
  if (passage) {
    return edgeCached(url, async () => {
      let id: string
      try {
        id = decodeURIComponent(passage[1])
      } catch {
        return notFound()
      }
      // ?with=katheer: Ibn Kathir too (reply 0071 §5); edgeCached keys it apart.
      const r = await getPassage(env, id, { katheer: (url.searchParams.get('with') ?? '').split(',').includes('katheer') })
      if (!r) return notFound()
      // The ayah's meaning in the reader's language (command 22): ?ml=ur|id|ms|tr|fr|es|bn, part of the cache key.
      const meaning = r.kind === 'ayah' ? (await meaningsOf(env, [r.id], url.searchParams.get('ml'))).get(r.id) : undefined
      return json(meaning ? { ...r, meaning } : r)
    })
  }
  return null
}
