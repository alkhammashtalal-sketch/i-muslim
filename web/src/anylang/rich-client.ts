// An explanation with an ayah or a hadith inside, in the reader's world language (decision 143 of 1.3): POST
// /api/anylang/names, /lessons or /adhkar (worker/src/anylang/rich.ts) by its id, never its text. The answer: the
// translation with its quotes put in («…»), and the quotes themselves (a whole ayah in the reader's human translation, or the
// Arabic kept with the support language's human text beside it), always with its mark. Kept on the device for the session
// and in the cache storage by language, support language and id, so a second look asks nothing. Any failure (the route not
// there before the deploy, a cap, no connection, a text that cannot be shown) is «none»: the screen keeps the Arabic and
// what it showed before, never an error. A text in the language's pack (pack-store.ts, add-on 0072-add210 §1) for this
// support language is read from it first, and no route is asked. Pure but for the fetch and the storage, so the unit tests read it.
import { api } from '../api/base'
import { afterMs } from './timeout'
import { cacheStorage } from '../storage/device'
import { packRich } from './pack-store'

export type RichRoute = 'names' | 'lessons' | 'adhkar'
export type RichQuote =
  | { kind: 'human'; text: string; source: string; translator: string; lang: string }
  | { kind: 'arabic'; text: string; source: string; beside: { text: string; source: string; translator: string; lang: string; whole: boolean } }
export type RichDone = { tr: string; quotes: RichQuote[]; mark: 'machine'; label: string }
export type RichResult = { status: 'stored' | 'made' | 'pending' | 'capped' | 'failed' | 'unavailable' | 'none' } & Partial<RichDone>
export type RichPiece = { text: string } | { quote: RichQuote }
type Store = { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void }

const KEY = (route: RichRoute, id: string, lang: string, support: string) => `anylang.rich.${lang}.${support}.${route}.${id}`
const memo = new Map<string, RichDone>()

/** Only what the app may show: the translation, its mark, and every kept Arabic quote with a human text beside it. */
export function showable(j: unknown): RichDone | null {
  const r = j as Partial<RichDone> | null
  if (!r || typeof r.tr !== 'string' || !r.tr.trim() || r.mark !== 'machine' || typeof r.label !== 'string' || !Array.isArray(r.quotes)) return null
  for (const q of r.quotes) {
    if (!q || typeof q.text !== 'string' || !r.tr.includes(`«${q.text}»`)) return null
    if (q.kind === 'arabic' && !(q.beside && q.beside.text && q.beside.lang && q.beside.translator)) return null
    if (q.kind === 'human' && !q.translator) return null
    if (q.kind !== 'arabic' && q.kind !== 'human') return null
  }
  return { tr: r.tr, quotes: r.quotes, mark: 'machine', label: r.label }
}

/** What is kept on the device for this text, or null. */
export function keptRich(route: RichRoute, id: string, lang: string, support: string, s: Store = cacheStorage): RichDone | null {
  const fromPack = packRich(lang, route, id, support, s)
  const okPack = fromPack ? showable(fromPack) : null
  if (okPack) return okPack
  const k = KEY(route, id, lang, support)
  const m = memo.get(k)
  if (m) return m
  try {
    const raw = s.getItem(k)
    return raw ? showable(JSON.parse(raw)) : null
  } catch {
    return null
  }
}

/** Asks the Worker (stored, or made now by method 2). */
export async function askRich(route: RichRoute, id: string, lang: string, support: string, post: typeof fetch = fetch, s: Store = cacheStorage): Promise<RichResult> {
  const kept = keptRich(route, id, lang, support, s)
  if (kept) return { status: 'stored', ...kept }
  try {
    const r = await post(api(`/api/anylang/${route}`), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, lang, support }), signal: afterMs(150_000) })
    if (!r.ok) return { status: 'none' }
    const j = (await r.json()) as RichResult
    const done = j.status === 'stored' || j.status === 'made' ? showable(j) : null
    if (!done) return { status: j.status === 'stored' || j.status === 'made' ? 'unavailable' : (j.status ?? 'none') }
    const k = KEY(route, id, lang, support)
    memo.set(k, done)
    try {
      s.setItem(k, JSON.stringify(done))
    } catch {
      // full: kept for the session
    }
    return { status: j.status, ...done }
  } catch {
    return { status: 'none' }
  }
}

/** The translation cut at its quotes, in their order («…» around each; the words between are ours). */
export function richPieces(d: RichDone): RichPiece[] {
  // Each quote found by «its own text», in order (as fillRich put them in), not cut at the first » after a «: a human
  // translation may hold « » of its own (QuranEnc's French 36:82 «… « Sois ! » …», and the « » of Russian or Kazakh
  // typography), which the old cut missed, showing the quote as our words with no translator (heavy check, 19 November).
  const out: RichPiece[] = []
  let at = 0
  for (const q of d.quotes) {
    const s = `«${q.text}»`
    const i = d.tr.indexOf(s, at)
    if (i < 0) continue
    if (i > at) out.push({ text: d.tr.slice(at, i) })
    out.push({ quote: q })
    at = i + s.length
  }
  if (at < d.tr.length) out.push({ text: d.tr.slice(at) })
  return out
}
