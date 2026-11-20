// The reviewer's own English of a text's slotted Arabic (method 2's reference: the back-translation of every language must
// agree with it), made once for every language and kept (anylang_ref, migration 0020, by its key, with the FNV-1a of the
// Arabic it was made from so a changed text is made again). The warm-up keeps it in its batches (warm.ts contentUnit);
// the on-demand routes (content.ts, rich.ts) read it here first and keep what they make, so a text asked in a second
// language, or one the warm-up already took, does not pay for its reference again (add-on 0072-add212 §1: nothing
// translated is paid for twice).
import cfg from '../config/anylang.json'
import type { Env } from '../index'
import { itemsOf, translateContentMessages } from './prompts'
import { paidCall } from './spend'
import { fnv, placeholders } from './text'

const EN = { code: 'en', english: 'English', script: 'Latn' }

/** The kept reference of (kind, id) when it was made from this very Arabic, or null (none, another text, or migration
 *  0020 not applied). One row read by its key. */
export async function storedRef(env: Env, kind: string, id: string, masked: string): Promise<string | null> {
  try {
    const r = await env.DB.prepare('SELECT hash, en FROM anylang_ref WHERE kind = ? AND id = ?').bind(kind, id).first<{ hash: string; en: string }>()
    return r && r.hash === fnv(masked) ? r.en : null
  } catch {
    return null
  }
}

/** The reference: the kept one, else made now by the reviewer (one paid call, spend.ts paidCall) and kept when its slots
 *  are the text's. Null: the reviewer gave nothing usable. */
export async function refEnglish(env: Env, kind: string, id: string, masked: string): Promise<string | null> {
  const kept = await storedRef(env, kind, id, masked)
  if (kept) return kept
  const r = await paidCall(env, cfg.reviewModel, translateContentMessages(EN, [masked]))
  const en = r.ok ? (itemsOf(r.raw, 1)?.[0] ?? null) : null
  if (en && placeholders(en).join('|') === placeholders(masked).join('|'))
    await env.DB.prepare('INSERT OR REPLACE INTO anylang_ref (kind, id, hash, en, created) VALUES (?, ?, ?, ?, ?)')
      .bind(kind, id, fnv(masked), en, new Date().toISOString())
      .run()
      .catch(() => undefined)
  return en
}
