// The meaning word by word in Persian and Tamil from Quran Foundation (source ك; decisions 9 and 24 of
// relay/w1/0072-review-queue/decisions-1.3.md, item A7 of release 1.3). QUL's own Persian (91) and Tamil (98) word
// resources are the same words; the window chose QF for these two, through this Worker only, with QF's terms.
//
// QF's Content API (api-docs.quran.foundation): GET /verses/by_chapter/{sura}?words=true&language={code} gives each
// verse's words, each word with `translation: { text, language_name }` in that language where QF has one, and in
// English where it has none. So a word is taken only when its `language_name` is the language asked for: an English
// word never stands as Persian or Tamil, and nothing is ever machine-translated. The text is kept as it comes.
//
// The flag: QF_WBW = 'on' serves the route; anything else (the default, unset) answers 404 before the edge cache, and
// the app shows the English word with the ayah's human meaning beside it, as for every language without a source. Read
// per request (`scripts/wr.sh secret put QF_WBW --env next`): no deploy and no app update to turn it on or off.
//
// Cache: QF's Developer Terms §3.1, no QF Content kept over a week outside Content Sync. The answer sits at the edge for
// CACHE_S (three days) and in the browser as long again (src/qf.ts `json`), six days together; nothing in D1, KV or
// the app's storage. The secret stays in src/qf.ts; the answer names «Quran Foundation» (Developer Terms §2.2).
//
//   GET /api/qf/wbw/:lang/:sura   → { s, lang, a: { "<aya>": ["meaning" | null, …] }, source }  (lang: fa | ta)
//     404 off / not_found; 503 not_configured (on without the keys) or unavailable (QF did not answer).
import type { Env } from './index'
import { edge, json, QF_CREDIT, qfRequest } from './qf'

/** The languages QF serves word by word here, with the `language_name` QF writes on each word in them. */
export const QF_WBW_LANGS = { fa: 'persian', ta: 'tamil' } as const
export type QfWbwLang = keyof typeof QF_WBW_LANGS
/** QF's largest page of verses. */
const PER_PAGE = 50
/** Al-Baqara has 286 ayat: six pages; a seventh is never asked. */
const MAX_PAGES = 7

export const wbwOn = (env: Env) => env.QF_WBW === 'on' && !!env.QF_CLIENT_ID && !!env.QF_CLIENT_SECRET

type QfWord = { position?: number; char_type_name?: string; translation?: { text?: string | null; language_name?: string | null } | null }
type QfVerse = { verse_key?: string; verse_number?: number; words?: QfWord[] }

/** One verse's words in order, each its meaning in `lang` or null (an English fallback, an empty text). The ayah's end
 *  marker (char_type_name «end») is not a word. */
export function wordsOf(v: QfVerse, lang: QfWbwLang): (string | null)[] {
  const want = QF_WBW_LANGS[lang]
  return (v.words ?? [])
    .filter((w) => (w.char_type_name ?? 'word') === 'word')
    .sort((x, y) => Number(x.position) - Number(y.position))
    .map((w) => {
      const t = w.translation
      if (!t || typeof t.text !== 'string' || !t.text.trim()) return null
      return String(t.language_name ?? '').toLowerCase() === want ? t.text : null
    })
}

export async function handleQfWbw(request: Request, env: Env, url: URL, fetcher: typeof fetch = fetch): Promise<Response | null> {
  const m = url.pathname.match(/^\/api\/qf\/wbw\/([a-z]{2})\/(\d{1,3})$/)
  if (request.method !== 'GET' || !url.pathname.startsWith('/api/qf/wbw/')) return null
  // The flag first, before the edge cache: off is off at once, whatever was cached while it was on.
  if (env.QF_WBW !== 'on') return json({ ok: false, error: 'off' }, 404, false)
  if (!wbwOn(env)) return json({ ok: false, error: 'not_configured' }, 503, false)
  const lang = m?.[1] as QfWbwLang | undefined
  const sura = Number(m?.[2])
  if (!m || !lang || !(lang in QF_WBW_LANGS) || !(sura >= 1 && sura <= 114)) return json({ ok: false, error: 'not_found' }, 404, false)
  // Kept at the edge by the path alone (no query string can make another copy).
  return edge(new Request(`${url.origin}/api/qf/wbw/${lang}/${sura}`), async () => {
    const a: Record<string, (string | null)[]> = {}
    let any = false
    for (let page = 1; page <= MAX_PAGES; page++) {
      const r = await qfRequest(env, `/verses/by_chapter/${sura}?words=true&language=${lang}&word_fields=position&fields=verse_key&per_page=${PER_PAGE}&page=${page}`, fetcher)
      const b = r.body as { verses?: QfVerse[]; pagination?: { next_page?: number | null } } | null
      if (!b || !Array.isArray(b.verses)) return json({ ok: false, error: 'unavailable' }, 503, false)
      for (const v of b.verses) {
        const [s, aya] = String(v.verse_key ?? '').split(':').map(Number)
        if (s !== sura || !(aya >= 1)) continue
        const words = wordsOf(v, lang)
        if (words.some((w) => w !== null)) any = true
        a[String(aya)] = words
      }
      if (!b.pagination?.next_page) break
    }
    // Not one word in the language: QF answered in English alone, so nothing is served as Persian or Tamil.
    if (!any) return json({ ok: false, error: 'unavailable' }, 503, false)
    return json({ s: sura, lang, a, source: QF_CREDIT })
  })
}
