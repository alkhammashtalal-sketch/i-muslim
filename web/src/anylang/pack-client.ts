// A world language's pack (add-on 0072-add210 §1, decision 143 (1)): when the reader picks a listed language beyond the
// 32, the app downloads its static pack once (GET /api/anylang/pack, worker/src/anylang/pack.ts): the interface and the
// short content (the salaf sayings, the names' short meanings, the lessons' scholars' words, the adhkar's notes), made
// before release by the warm-up. No model is called for it. It comes before any on-demand route: App asks the pack
// first, then only the interface parts it lacks (ui-pack.ts fetchParts); text-client.ts and rich-client.ts read the pack
// (pack-store.ts) before they ask. Every text in it is a machine translation and shows with its «ترجمة آلية» mark.
//
// Checked again at most once a week (with the version kept, one row on the Worker: «same» when unchanged). Before the
// Worker's deploy (a 404), before the pack is sealed («none»), offline, or a pack that is not this shape: nothing is
// kept and nothing throws; the parts and the routes work as before.
import { api } from '../api/base'
import { afterMs } from './timeout'
import { keptPack, putPack, type KeptPack, type PackQuote, type PackRich, type PackRoute, type PackStore } from './pack-store'
import { fetchParts, storeParts } from './ui-pack'
import { cacheStorage } from '../storage/device'

export const PACK_FORMAT = 1
export const RECHECK_MS = 7 * 86_400_000
const ROUTES: readonly PackRoute[] = ['names', 'lessons', 'adhkar']

type Strings = Record<string, Record<string, string>>
export type LangPack = {
  v: 1
  lang: string
  version: string
  mark: 'machine'
  label: string
  support: string
  ui: { version: string; parts: number; have: Record<string, Strings> }
  text: { salaf: Record<string, string> }
  rich: Record<PackRoute, Record<string, PackRich>>
}

const isStr = (x: unknown): x is string => typeof x === 'string'
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const strMap = (x: unknown): x is Record<string, string> => isObj(x) && Object.values(x).every(isStr)

/** A quote the app may show (rich-client.ts showable): a kept Arabic run never without its human text beside it. */
function quoteOk(q: unknown, tr: string): q is PackQuote {
  if (!isObj(q) || !isStr(q.text) || !tr.includes(`«${q.text}»`)) return false
  if (q.kind === 'human') return isStr(q.translator) && !!q.translator && isStr(q.lang)
  if (q.kind === 'arabic') {
    const b = q.beside as Record<string, unknown> | undefined
    return isObj(b) && isStr(b.text) && !!b.text && isStr(b.lang) && !!b.lang && isStr(b.translator) && !!b.translator
  }
  return false
}
function richOk(r: unknown): r is PackRich {
  if (!isObj(r) || !isStr(r.tr) || !r.tr.trim() || r.mark !== 'machine' || !isStr(r.label) || !Array.isArray(r.quotes)) return false
  const tr = r.tr
  return !/\{Q\d+\}/.test(tr) && r.quotes.every((q) => quoteOk(q, tr))
}

/** The pack as the Worker seals it, for `code`, or null. A rich text that is not showable is dropped, the rest kept. */
export function parsePack(j: unknown, code: string): LangPack | null {
  if (!isObj(j) || j.v !== PACK_FORMAT || j.lang !== code || !isStr(j.version) || j.mark !== 'machine' || !isStr(j.label) || !j.label || !isStr(j.support)) return null
  const ui = j.ui as Record<string, unknown> | undefined
  if (!isObj(ui) || !isStr(ui.version) || !Number.isInteger(ui.parts) || (ui.parts as number) < 1 || !isObj(ui.have)) return null
  for (const [k, part] of Object.entries(ui.have)) {
    if (!/^\d+$/.test(k) || Number(k) >= (ui.parts as number) || !isObj(part)) return null
    for (const t of Object.values(part)) if (!strMap(t)) return null
  }
  const text = j.text as Record<string, unknown> | undefined
  if (!isObj(text) || !strMap(text.salaf)) return null
  const rich = j.rich as Record<string, unknown> | undefined
  if (!isObj(rich)) return null
  const out = { names: {}, lessons: {}, adhkar: {} } as Record<PackRoute, Record<string, PackRich>>
  for (const r of ROUTES) {
    const m = rich[r]
    if (m !== undefined && !isObj(m)) return null
    for (const [id, d] of Object.entries(m ?? {})) if (richOk(d)) out[r][id] = d
  }
  return {
    v: PACK_FORMAT,
    lang: code,
    version: j.version,
    mark: 'machine',
    label: j.label,
    support: j.support,
    ui: { version: ui.version, parts: ui.parts as number, have: ui.have as Record<string, Strings> },
    text: { salaf: text.salaf },
    rich: out,
  }
}

/** Keeps a pack: its interface parts with the parts (ui-pack.ts, registered at once), its short content apart. */
export function applyPack(p: LangPack, s: PackStore | null, now: number) {
  storeParts(p.lang, p.ui.version, p.ui.parts, p.ui.have, s)
  const kept: KeptPack = { version: p.version, checked: now, support: p.support, salaf: p.text.salaf, rich: p.rich }
  putPack(p.lang, kept, s)
}

export type PackResult = 'applied' | 'same' | 'kept' | 'none'
/** Downloads the language's pack when none is kept (or the one kept is a week old: «same» or the new one). Never throws. */
export async function fetchPack(
  code: string,
  { get = fetch, s = cacheStorage, now = Date.now() }: { get?: typeof fetch; s?: PackStore | null; now?: number } = {},
): Promise<PackResult> {
  const kept = keptPack(code, s)
  if (kept && now - kept.checked < RECHECK_MS) return 'kept'
  try {
    const q = `lang=${encodeURIComponent(code)}${kept ? `&have=${encodeURIComponent(kept.version)}` : ''}`
    const res = await get(api(`/api/anylang/pack?${q}`), { signal: afterMs(60_000) })
    if (!res.ok) return 'none'
    const j = (await res.json()) as Record<string, unknown>
    if (kept && j?.status === 'same' && j.version === kept.version) {
      putPack(code, { ...kept, checked: now }, s)
      return 'same'
    }
    const p = parsePack(j, code)
    if (!p) return 'none'
    applyPack(p, s, now)
    return 'applied'
  } catch {
    return 'none'
  }
}

/** A world language's interface and short content, as App asks them: the pack first, then only the interface parts it
 *  lacks (ui-pack.ts fetchParts), each drawn as it comes (`onDraw`). `stop()` true ends it (another language chosen). */
export async function fetchWorld(
  code: string,
  stop: () => boolean,
  { onDraw, get = fetch, s = cacheStorage, now = Date.now() }: { onDraw?: () => void; get?: typeof fetch; s?: PackStore | null; now?: number } = {},
): Promise<void> {
  if ((await fetchPack(code, { get, s, now })) === 'applied' && !stop()) onDraw?.()
  if (!stop()) await fetchParts(code, stop, { onPart: onDraw, get, s })
}
