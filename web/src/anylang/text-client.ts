// An explanation in the reader's world language (add-on 0072-add179 §1 «المحتوى»): POST /api/anylang/text
// (worker/src/anylang/content.ts) by its kind and id, never its text; what came back kept on the device for the session
// and in the cache storage, so a second look asks nothing. A saying of the salaf in the language's pack (pack-store.ts,
// add-on 0072-add210 §1) is read from it first, and no route is asked. Any failure (the route not there before the deploy, a cap,
// no connection) is «none»: the screen keeps the Arabic and what it showed before, never an error.
import { api } from '../api/base'
import { afterMs } from './timeout'
import { cacheStorage } from '../storage/device'
import { packSalaf } from './pack-store'

export type AnyKind = 'muyassar' | 'passage' | 'salaf'
export type AnyResult = { status: 'stored' | 'made' | 'pending' | 'capped' | 'failed' | 'unavailable' | 'none'; text?: string }

const KEY = (kind: AnyKind, id: string, lang: string) => `anylang.text.${lang}.${kind}.${id}`
const memo = new Map<string, AnyResult>()

/** What is kept on the device for this text, or null. */
export function keptText(kind: AnyKind, id: string, lang: string): string | null {
  if (kind === 'salaf') {
    const p = packSalaf(lang, id)
    if (p) return p
  }
  const k = KEY(kind, id, lang)
  const m = memo.get(k)
  if (m?.text) return m.text
  try {
    return cacheStorage.getItem(k)
  } catch {
    return null
  }
}

/** Asks the Worker (stored, or made now by method 2). */
export async function askText(kind: AnyKind, id: string, lang: string, post: typeof fetch = fetch): Promise<AnyResult> {
  const k = KEY(kind, id, lang)
  const kept = keptText(kind, id, lang)
  if (kept) return { status: 'stored', text: kept }
  try {
    const r = await post(api('/api/anylang/text'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, id, lang }), signal: afterMs(150_000) })
    if (!r.ok) return { status: 'none' }
    const j = (await r.json()) as AnyResult
    if (j.text && (j.status === 'stored' || j.status === 'made')) {
      memo.set(k, j)
      try {
        cacheStorage.setItem(k, j.text)
      } catch {
        // full: kept for the session
      }
    }
    return j
  } catch {
    return { status: 'none' }
  }
}
