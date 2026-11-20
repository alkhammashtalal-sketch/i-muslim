// A world language's static pack (add-on 0072-add210 §1, decision 143 (1)): its interface and its short content in one
// JSON the app downloads once when the reader picks the language, with no model call (web/src/anylang/pack-client.ts).
// The 32 stay inside the app as today; this is for the listed languages beyond them (shared/world-langs.ts
// isPaidWorldLang: not the 16 of add-on 0072-add216 §1, whose interface stays English and who have no pack).
//
// The short content (SHORT_ITEMS): the salaf sayings («من أقوال السلف», data/salaf-daily.json), the names' short meanings
// (the «meaning» tier of config/anylang-rich.json; «easy» and «deep» are the full explanation, on request, §2), the
// lessons' scholars' words and the adhkar's notes. Never al-Muyassar, the creed passages or the full explanation: long
// texts stay on request as built (content.ts, rich.ts). Never an ayah's or a hadith's own text: the pack holds what the
// warm-up translated (warm.ts), each ayah or hadith inside it a {Qn} slot that never reached a model, put back here as the
// routes put it back (content.ts fillSlots for a saying: Arabic between « »; rich.ts quotesOf for the others: the reader's
// human translation of a whole ayah, or the Arabic with the support language's human text beside it). A rich text whose
// quotes cannot all be shown is left out, as the route leaves it out.
//
// Sealed by the warm-up from what is kept in anylang_ui and anylang_text (sealPack), into anylang_pack (migration 0020),
// cut in chunks of anylang.json warm.packChunkChars; served whole by GET /api/anylang/pack?lang=<code>[&have=<version>]
// (handlePack), always 200 for a listed language:
//   the pack itself                {v: 1, lang, version, …} (below, Pack)
//   {status: "same", version}      `have` is the version kept (one row read)
//   {status: "none"}               no pack sealed yet, or migration 0020 not applied: the app asks the parts (ui.ts)
// 400 for a code that is not a listed world language. Every read by the primary key's prefix: one or two rows a download.
import cfg from '../config/anylang.json'
import rich from '../config/anylang-rich.json'
import salaf from '../../../data/salaf-daily.json'
import type { Env } from '../index'
import { isPaidWorldLang, supportOf } from '../../../shared/world-langs'
import { fillRich, fnv, maskRuns, MARK, quotesOf, richSource, type Reader, type RichKind, type RichQuote } from './rich'
import { placeholders } from './text'
import { UI_PARTS, UI_VERSION, type Strings } from './ui'

export const PACK_FORMAT = 1
export type ShortKind = 'salaf' | RichKind
export type ShortItem = { kind: ShortKind; id: string }
/** The app's route names for the rich kinds (web/src/anylang/rich-client.ts RichRoute): the pack's keys. */
export const PACK_ROUTE = { name: 'names', lesson: 'lessons', dhikr: 'adhkar' } as const satisfies Record<RichKind, string>
export type PackRoute = (typeof PACK_ROUTE)[RichKind]
export type RichDone = { tr: string; quotes: RichQuote[]; mark: 'machine'; label: string }
export type PackCounts = { ui: number; salaf: number; names: number; lessons: number; adhkar: number }

export type Pack = {
  v: typeof PACK_FORMAT
  lang: string
  /** FNV-1a of the content (packVersion): the app sends it back as `have`. */
  version: string
  made: string
  mark: 'machine'
  label: string
  /** The support language the rich texts' quotes were put in for (supportOf(lang)); another one asks the route. */
  support: string
  /** The interface as the parts route keeps it (ui.ts): its version, its number of parts, and the parts kept. */
  ui: { version: string; parts: number; have: Record<string, Strings> }
  /** A saying of the salaf by its number, with its quotes put back (content.ts fillSlots). */
  text: { salaf: Record<string, string> }
  rich: Record<PackRoute, Record<string, RichDone>>
  counts: PackCounts
}

type Card = { n: number; text: string }
const CARDS = salaf.cards as Card[]
/** Every short text, in the warm-up's order: the sayings, the names' short meanings, the lessons, the adhkar. */
export const SHORT_ITEMS: readonly ShortItem[] = [
  ...CARDS.map((c): ShortItem => ({ kind: 'salaf', id: String(c.n) })),
  ...Object.keys(rich.name)
    .filter((id) => /^\d{1,2}\.meaning\.\d{1,2}$/.test(id))
    .map((id): ShortItem => ({ kind: 'name', id })),
  ...Object.keys(rich.lesson).map((id): ShortItem => ({ kind: 'lesson', id })),
  ...Object.keys(rich.dhikr).map((id): ShortItem => ({ kind: 'dhikr', id })),
]
export const salafArabic = (id: string): string | null => CARDS.find((c) => String(c.n) === id)?.text ?? null

/** The pending key the routes use for the same text (content.ts, rich.ts), so the routes and the warm-up never pay twice. */
export const shortKey = (it: ShortItem, lang: string) => (it.kind === 'salaf' ? `text:salaf:${it.id}:${lang}` : `rich:${it.kind}:${it.id}:${lang}`)

/** The slotted Arabic a rich text is translated from, and its runs, or null (as rich.ts: not one of ours, too long, a run
 *  not where the file says, or an ayah's brackets left in it). */
export function richMasked(kind: RichKind, id: string): { masked: string; src: NonNullable<ReturnType<typeof richSource>> } | null {
  const src = richSource(kind, id)
  if (!src || src.ar.length > cfg.contentMaxChars) return null
  const masked = maskRuns(src.ar, src.runs)
  if (!masked || /[﴿﴾]/.test(masked)) return null
  return { masked, src }
}

/** A stored rich text with this text's slots (one made before its runs changed is not shown, rich.ts). */
export const sameSlots = (stored: string, masked: string) => placeholders(stored).join('|') === placeholders(masked).join('|')

/** The pack's version: FNV-1a of its content (not of when it was made), so an unchanged pack keeps its version. */
export const packVersion = (p: Pick<Pack, 'lang' | 'support' | 'ui' | 'text' | 'rich'>) => fnv(JSON.stringify([PACK_FORMAT, p.lang, p.support, p.ui, p.text, p.rich]))

const POINT = 'SELECT text FROM anylang_text WHERE kind = ? AND id = ? AND lang = ?'
/** The stored texts of `items` in `lang`, by their keys, in batches (each one row read at most). */
export async function storedTexts(env: Env, items: readonly ShortItem[], lang: string, size = 50): Promise<(string | null)[]> {
  const out: (string | null)[] = []
  for (let i = 0; i < items.length; i += size) {
    const slice = items.slice(i, i + size)
    const rs = await env.DB.batch(slice.map((it) => env.DB.prepare(POINT).bind(it.kind, it.id, lang)))
    for (const r of rs) out.push(((r.results?.[0] as { text?: string } | undefined)?.text ?? null) || null)
  }
  return out
}

/** The pack of `lang` from what is kept (anylang_ui at the current version, anylang_text for the short texts). */
export async function buildPack(env: Env, lang: string, read: Reader, items: readonly ShortItem[] = SHORT_ITEMS): Promise<Pack> {
  const support = supportOf(lang)
  const ui = await env.DB.prepare('SELECT part, strings FROM anylang_ui WHERE lang = ? AND version = ?').bind(lang, UI_VERSION).all<{ part: number; strings: string }>()
  const have: Record<string, Strings> = {}
  let uiCount = 0
  for (const r of ui.results ?? []) {
    const s = JSON.parse(r.strings) as Strings
    have[String(r.part)] = s
    for (const t of Object.values(s)) uiCount += Object.keys(t).length
  }
  const text: Pack['text'] = { salaf: {} }
  const richOut: Pack['rich'] = { names: {}, lessons: {}, adhkar: {} }
  const stored = await storedTexts(env, items, lang)
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    const got = stored[i]
    if (!got) continue
    if (it.kind === 'salaf') {
      text.salaf[it.id] = got
      continue
    }
    const m = richMasked(it.kind, it.id)
    if (!m || !sameSlots(got, m.masked)) continue
    const quotes = await quotesOf(m.src.runs, lang, support, read)
    if (!quotes) continue
    const tr = fillRich(got, quotes)
    // as the app checks it (rich-client.ts showable): every quote in its place, nothing left as a slot
    if (/\{Q\d+\}/.test(tr) || quotes.some((q) => !tr.includes(`«${q.text}»`))) continue
    richOut[PACK_ROUTE[it.kind]][it.id] = { tr, quotes, ...MARK }
  }
  const counts: PackCounts = {
    ui: uiCount,
    salaf: Object.keys(text.salaf).length,
    names: Object.keys(richOut.names).length,
    lessons: Object.keys(richOut.lessons).length,
    adhkar: Object.keys(richOut.adhkar).length,
  }
  const body = { lang, support, ui: { version: UI_VERSION, parts: UI_PARTS, have }, text, rich: richOut }
  return { v: PACK_FORMAT, version: packVersion(body), made: new Date().toISOString(), ...MARK, ...body, counts }
}

/** The JSON cut into pieces of at most `size` characters, never between the two halves of a surrogate pair. */
export function chunksOf(s: string, size: number): string[] {
  const out: string[] = []
  for (let at = 0; at < s.length; ) {
    let end = Math.min(s.length, at + size)
    const c = s.charCodeAt(end - 1)
    if (end < s.length && c >= 0xd800 && c <= 0xdbff) end--
    out.push(s.slice(at, end))
    at = end
  }
  return out.length ? out : ['']
}

/** Builds the pack and keeps it (one batch: its chunks, and any chunk of an older, longer pack removed by its key). */
export async function sealPack(env: Env, lang: string, read: Reader, items?: readonly ShortItem[]): Promise<{ version: string; chunks: number; bytes: number; counts: PackCounts }> {
  const pack = await buildPack(env, lang, read, items)
  const body = JSON.stringify(pack)
  const parts = chunksOf(body, cfg.warm.packChunkChars)
  const bytes = new TextEncoder().encode(body).length
  const counts = JSON.stringify(pack.counts)
  const stmts = parts.map((c, n) =>
    env.DB.prepare('INSERT OR REPLACE INTO anylang_pack (lang, chunk, chunks, version, body, bytes, counts, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(lang, n, parts.length, pack.version, c, bytes, counts, pack.made),
  )
  stmts.push(env.DB.prepare('DELETE FROM anylang_pack WHERE lang = ? AND chunk >= ?').bind(lang, parts.length))
  await env.DB.batch(stmts)
  return { version: pack.version, chunks: parts.length, bytes, counts: pack.counts }
}

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

export async function handlePack(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname !== '/api/anylang/pack' || request.method !== 'GET') return null
  const lang = url.searchParams.get('lang') ?? ''
  if (!isPaidWorldLang(lang)) return json({ error: 'bad_input' }, 400)
  const have = url.searchParams.get('have')
  try {
    if (have) {
      const head = await env.DB.prepare('SELECT version FROM anylang_pack WHERE lang = ? AND chunk = 0').bind(lang).first<{ version: string }>()
      if (head?.version === have) return json({ lang, status: 'same', version: have })
    }
    const rows = (await env.DB.prepare('SELECT chunk, chunks, version, body FROM anylang_pack WHERE lang = ? ORDER BY chunk').bind(lang).all<{ chunk: number; chunks: number; version: string; body: string }>()).results ?? []
    // a pack half rewritten (never, the seal is one batch) or not there: the parts, as before
    const whole = rows.length > 0 && rows.length === rows[0].chunks && rows.every((r, n) => r.chunk === n && r.version === rows[0].version)
    if (!whole) return json({ lang, status: 'none' })
    return new Response(rows.map((r) => r.body).join(''), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
  } catch {
    // migration 0020 not applied yet: the parts, with no error
    return json({ lang, status: 'none' })
  }
}
