// The short content of a world language's pack on the device (add-on 0072-add210 §1; pack-client.ts downloads it): the
// salaf sayings and the rich texts (the names' short meanings, the lessons' scholars' words, the adhkar's notes), read
// by text-client.ts and rich-client.ts before they ask any route. One key a language in the cache storage (never the
// backup or iCloud: the Worker keeps the pack for everyone), held in memory once read. No imports from the clients, so
// each of them can read it.
import { cacheStorage } from '../storage/device'

export type PackStore = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem?(k: string): void }
export type PackRoute = 'names' | 'lessons' | 'adhkar'
export type PackQuote =
  | { kind: 'human'; text: string; source: string; translator: string; lang: string }
  | { kind: 'arabic'; text: string; source: string; beside: { text: string; source: string; translator: string; lang: string; whole: boolean } }
export type PackRich = { tr: string; quotes: PackQuote[]; mark: 'machine'; label: string }
/** What is kept: the pack's version, when it was last checked, the support language its quotes are in, and its texts. */
export type KeptPack = { version: string; checked: number; support: string; salaf: Record<string, string>; rich: Record<PackRoute, Record<string, PackRich>> }

export const PACK_KEY = (code: string) => `anylang.pack.${code}.v1`
const memo = new Map<string, KeptPack | null>()
const def = (): PackStore | null => {
  try {
    return cacheStorage
  } catch {
    return null
  }
}

export function keptPack(code: string, s: PackStore | null = def()): KeptPack | null {
  if (s === def() && memo.has(code)) return memo.get(code)!
  let v: KeptPack | null = null
  try {
    const j = JSON.parse(s?.getItem(PACK_KEY(code)) ?? 'null') as KeptPack | null
    v = j && typeof j.version === 'string' && j.salaf && j.rich ? j : null
  } catch {
    v = null
  }
  if (s === def()) memo.set(code, v)
  return v
}

export function putPack(code: string, v: KeptPack, s: PackStore | null = def()) {
  if (s === def()) memo.set(code, v)
  try {
    s?.setItem(PACK_KEY(code), JSON.stringify(v))
  } catch {
    // the storage is full or closed: the pack lives for this session (memo)
  }
}

export function dropPack(code: string, s: PackStore | null = def()) {
  memo.delete(code)
  s?.removeItem?.(PACK_KEY(code))
}

/** A saying of the salaf from the pack, or null. */
export const packSalaf = (code: string, id: string, s?: PackStore | null): string | null => keptPack(code, s === undefined ? def() : s)?.salaf[id] ?? null

/** A rich text from the pack, or null: only for the support language its quotes were put in for (another asks the route). */
export function packRich(code: string, route: PackRoute, id: string, support: string, s?: PackStore | null): PackRich | null {
  const p = keptPack(code, s === undefined ? def() : s)
  return p && p.support === support ? (p.rich[route]?.[id] ?? null) : null
}
