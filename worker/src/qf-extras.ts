// Quran Foundation (source ك) for the ten reciters that mp3quran's timings dropped and for the QCF V2 Mushaf pages
// (add-on 0072-add71, Talal 1 November 15:23; docs/sources-quran-reader.md, «الملحق 0072-add71»). Everything from QF
// passes through this worker: the app never calls QF, and the keys never leave the server (src/qf.ts).
//
// From their documentation, read 1 November 2026 (quoted in full in docs/sources-quran-reader.md):
//   - Developer Terms §3.1: no caching or storing «QF Content longer than 1 week unless it is obtained and maintained
//     through the Content Sync APIs»; with Content Sync, «a next sync at least every 7 days when connectivity to QF
//     permits»; «The Content Sync storage exception does not itself authorize distributing a prepackaged database or
//     build-time bundle of QF Content», except font files and Mushaf images, which may be bundled with credit.
//   - §2.2: «Serving QF Content from a Developer-controlled backend within the Application's end-user experience is not,
//     by itself, redistribution.»
//   - Chapter reciters: GET /resources/chapter_reciters; a sura's file: GET /chapter_recitations/{id}/{sura}?segments=true
//     (timestamps in ms, segments [word_index, start_ms, end_ms]); Content Sync: GET /resources/snapshots/
//     chapter_recitations/{id} (chapter_audio_file and audio_segment records); a page's words: GET /verses/by_page/{n}
//     with words=true, word_fields=code_v2 and mushaf=1 (QCF V2).
//
// The flag (add71 «التوقيت»): QF_EXTRAS = 'on' shows the reciters and the pages; anything else (the default, unset)
// answers 404 to every route here, so the app is exactly as it was. QF_SYNC = 'on' also opens Content Sync for offline
// listening; off, the app says plainly that these reciters do not download. Both are read per request: set them with
// `scripts/wr.sh secret put … --env next` and they take effect with no deploy and no app update (relay/w1/0072-qf-keys.md).
// QF_PAGES = 'off' (QUEUE F1, Talal 12 Dec 2026) turns the Mushaf pages alone off: /api/qf/extras says `pages: false`,
// and /api/qf/page, /api/qf/mushaf and /api/qf/mushaf-probe answer 404 «off» before the edge cache, so no page cached
// while they were on is served; the reciters and their Content Sync stay as they are. Unset or any other value: the
// pages as before. Read per request too, set the same way.
//
//   GET /api/qf/extras                 → { reciters: true, pages: bool, sync: bool }
//   GET /api/qf/reciters               → { reciters: [{ read, qf, mp3quran, name: { ar, en }, suras }], muallim, candidates,
//                                        muallimCandidate, source } (muallim: «المعلّم»'s reciter once passed, else null)
//                                        (whether they download is /api/qf/extras's `sync`, never cached)
//   GET /api/qf/recitation/:qf/:sura   → { sura, read, qf, audio, bytes, ayat: [[aya, from, to]], words: { aya: [[w, s, e]] } }
//                                        (422 when the sura fails the timing checks; its problems listed)
//   GET /api/qf/sync/:qf?suras=1,2     → { qf, read, resource, sync_sequence, files: [{ sura, id, url, bytes }], timings }
//   GET /api/qf/page/:n[?v=1]          → { page, words: [{ s, a, p, t, c, l, u, q }], font: v2 | v1, source }
//   GET /api/qf/mushaf/:codes?from=&to= → { codes, resource, sync_sequence, fetched, pages: { n: words }, source }
//                                        (Content Sync, add-on 0072 «القارئ ١ الحجم», Talal 5 Nov 2026: the only path for
//                                        the offline copy of a print's page words; behind QF_SYNC like the reciters')
import type { Env } from './index'
import config from './config/qf-extras.json'
import meta from '../../web/src/v2/reading/quran-meta.json'
import { edge, json, QF_CREDIT, qfRequest } from './qf'
import { wbwOn } from './qf-wbw'

type Muallim = { qf: number; style: string; ar: string; en: string }
export type ExtrasConfig = Omit<typeof config, 'pages' | 'muallim'> & { pages: typeof config.pages & { v1Mushaf?: number } } & { passed: number[]; reciters: { mp3quran: number; ar: string; en: string; match: string[]; qf: number | null }[]; muallim?: Muallim | null }
const CONFIG = config as ExtrasConfig
/** A QF reciter's id in the app's list: apart from mp3quran's read ids (all under 1000). */
export const QF_READ_BASE = 100_000
const AYAT = meta.suraAyat as number[]
/** Content Sync's processed snapshot stays at the edge for six hours: «Snapshots are current when fetched». */
const SYNC_CACHE_S = 6 * 3600

export const extrasOn = (env: Env) => env.QF_EXTRAS === 'on' && !!env.QF_CLIENT_ID && !!env.QF_CLIENT_SECRET
export const syncOn = (env: Env) => extrasOn(env) && env.QF_SYNC === 'on'
const pagesOff = (env: Env) => env.QF_PAGES === 'off'

type Ayat = [number, number, number][]
type Words = Record<string, [number, number, number][]>

/** The checks of scripts/ingest/recitation-timing.mjs, the same four, for one sura: as many timed ayat as the sura
 *  has, start < end, starts increasing, no negative gap. Ayah 0 (a basmala) is not counted. */
export function checkSura(ayat: Ayat, count: number): string[] {
  const problems: string[] = []
  if (ayat.length !== count) problems.push(`${ayat.length} timed ayat, D1 has ${count}`)
  ayat.forEach(([a, s, e], i) => {
    if (a !== i + 1) problems.push(`ayah ${a} at position ${i + 1}`)
    if (!(s < e)) problems.push(`ayah ${a}: start ${s} ≥ end ${e}`)
    if (i && s < ayat[i - 1][1]) problems.push(`ayah ${a}: start before the previous ayah's`)
    if (i && s < ayat[i - 1][2]) problems.push(`ayah ${a}: negative gap ${s - ayat[i - 1][2]} ms`)
  })
  return problems
}

type QfReciter = { id: number; name: string; style?: { name?: string | null } | null; qirat?: { name?: string | null } | null }

/** The ten mapped to QF's chapter reciters: by `qf` when set, else by name, only when exactly one Hafs murattal
 *  reciter matches (an ambiguous or missing match leaves him out). */
export function resolveTen(list: QfReciter[], cfg: ExtrasConfig = CONFIG) {
  const hafsMurattal = (r: QfReciter) => (!r.qirat?.name || /hafs/i.test(r.qirat.name)) && (!r.style?.name || /murattal/i.test(r.style.name))
  const out: { mp3quran: number; ar: string; en: string; qf: number; qfName: string }[] = []
  for (const c of cfg.reciters) {
    let hit: QfReciter | undefined
    if (c.qf != null) hit = list.find((r) => r.id === c.qf)
    else {
      const m = list.filter((r) => hafsMurattal(r) && c.match.some((p) => r.name.toLowerCase().replace(/[^a-z]/g, '').includes(p)))
      if (m.length === 1) hit = m[0]
    }
    if (hit) out.push({ mp3quran: c.mp3quran, ar: c.ar, en: c.en, qf: hit.id, qfName: hit.name })
  }
  return out
}

/** Al-Husary's teaching recitation (config `muallim`), when QF's list has that id with that style still: an id that
 *  came to mean another recitation is left out. */
export function resolveMuallim(list: QfReciter[], cfg: ExtrasConfig = CONFIG): { qf: number; ar: string; en: string; qfName: string } | null {
  const m = cfg.muallim
  if (!m) return null
  const hit = list.find((r) => r.id === m.qf)
  if (!hit || (hit.style?.name ?? '').toLowerCase() !== m.style.toLowerCase()) return null
  return { qf: m.qf, ar: m.ar, en: m.en, qfName: hit.name }
}

async function chapterReciters(env: Env, fetcher: typeof fetch): Promise<QfReciter[] | null> {
  const r = await qfRequest(env, '/resources/chapter_reciters', fetcher)
  const list = (r.body as { reciters?: QfReciter[] } | null)?.reciters
  return Array.isArray(list) ? list.filter((x) => Number.isInteger(x?.id) && typeof x?.name === 'string') : null
}

const allowedAudio = (u: unknown, cfg: ExtrasConfig): u is string => {
  if (typeof u !== 'string') return false
  try {
    const x = new URL(u)
    return x.protocol === 'https:' && cfg.audioOrigins.includes(x.origin)
  } catch {
    return false
  }
}

/** QF's verse timings into the app's own timing shape (the same as web/public/recitation/{read}/{sura}.json). */
export function toTiming(sura: number, rows: { verse_key?: string; verse_number?: number; timestamp_from?: number; timestamp_to?: number; segments?: unknown }[]) {
  const ayat: Ayat = []
  const words: Words = {}
  for (const t of rows) {
    const aya = Number(t.verse_number ?? String(t.verse_key ?? '').split(':')[1])
    if (t.verse_key && !String(t.verse_key).startsWith(`${sura}:`)) continue
    if (!Number.isInteger(aya) || aya < 1) continue
    ayat.push([aya, Number(t.timestamp_from), Number(t.timestamp_to)])
    const segs = Array.isArray(t.segments) ? t.segments.filter((s): s is [number, number, number] => Array.isArray(s) && s.length === 3 && s.every((n) => Number.isFinite(n))) : []
    if (segs.length) words[String(aya)] = segs
  }
  ayat.sort((a, b) => a[0] - b[0])
  return { ayat, words }
}

const off = () => json({ ok: false, error: 'off' }, 404, false)

export async function handleQfExtras(request: Request, env: Env, url: URL, fetcher: typeof fetch = fetch, cfg: ExtrasConfig = CONFIG): Promise<Response | null> {
  const p = url.pathname
  if (request.method !== 'GET' || !/^\/api\/qf\/(extras|reciters|recitation|sync|page|mushaf|mushaf-probe)(\/|$)/.test(p)) return null
  // QF_PAGES 'off' (QUEUE F1): the pages' routes are off at once, before the edge cache, whatever was cached.
  if (pagesOff(env) && /^\/api\/qf\/(page|mushaf|mushaf-probe)(\/|$)/.test(p)) return off()
  // The flag first, before the edge cache: off is off at once, whatever was cached while it was on. On but without
  // the keys is a fault, not «off» (503): the app keeps what it has downloaded (the Opus review of add71 #9).
  if (env.QF_EXTRAS === 'on' && !extrasOn(env)) return json({ ok: false, error: 'not_configured' }, 503, false)
  // The word meanings in Persian and Tamil (src/qf-wbw.ts, flag QF_WBW) are said here too, for Quran Foundation's row
  // on «المصادر والشكر»; the key is there only while they are on, so the answer is otherwise exactly as it was.
  const wbw = wbwOn(env) ? { wbw: true } : {}
  if (p === '/api/qf/extras' && !extrasOn(env) && wbwOn(env)) return json({ reciters: false, pages: false, sync: false, ...wbw }, 200, false)
  if (!extrasOn(env)) return off()
  if (p === '/api/qf/extras') return json({ reciters: true, pages: !pagesOff(env), sync: syncOn(env), ...wbw }, 200, false)

  if (p === '/api/qf/reciters')
    // Kept at the edge under the `passed` list too: a reciter or «المعلّم» passing is served at once, not after the
    // six days of an answer cached before (next, 6 Nov 2026: «المعلّم» stayed null after his deploy).
    return edge(new Request(`${url.origin}/api/qf/reciters?passed=${cfg.passed.join('-')}`), async () => {
      const list = await chapterReciters(env, fetcher)
      if (!list) return json({ ok: false, error: 'unavailable' }, 503, false)
      const ten = resolveTen(list, cfg)
      const reciters = ten
        .filter((r) => cfg.passed.includes(r.qf))
        .map((r) => ({ read: QF_READ_BASE + r.qf, qf: r.qf, mp3quran: r.mp3quran, name: { ar: r.ar, en: r.qfName }, suras: Array.from({ length: 114 }, (_, i) => i + 1) }))
      // «المعلّم»'s recitation: only once his 114 suras passed too; else null, and «المعلّم» keeps the ayah repetition.
      const m = resolveMuallim(list, cfg)
      const muallim = m && cfg.passed.includes(m.qf) ? { read: QF_READ_BASE + m.qf, qf: m.qf, name: { ar: m.ar, en: m.en }, suras: Array.from({ length: 114 }, (_, i) => i + 1) } : null
      // `candidates`: the ten as matched in QF's list, ids and names only, for scripts/qf/qf-timing-check.mjs (and
      // `muallimCandidate` for «المعلّم»); the app lists `reciters` alone (those whose 114 suras passed).
      return json({ reciters, muallim, candidates: ten.map((r) => ({ mp3quran: r.mp3quran, qf: r.qf, name: r.qfName })), muallimCandidate: m ? { qf: m.qf, name: m.qfName } : null, source: QF_CREDIT })
    })

  const rec = p.match(/^\/api\/qf\/recitation\/(\d{1,6})\/(\d{1,3})$/)
  if (rec) {
    const qf = Number(rec[1])
    const sura = Number(rec[2])
    if (sura < 1 || sura > 114) return json({ ok: false, error: 'not_found' }, 404, false)
    return edge(request, async () => {
      const list = await chapterReciters(env, fetcher)
      if (!list) return json({ ok: false, error: 'unavailable' }, 503, false)
      if (!resolveTen(list, cfg).some((r) => r.qf === qf) && resolveMuallim(list, cfg)?.qf !== qf) return json({ ok: false, error: 'not_found' }, 404, false)
      const r = await qfRequest(env, `/chapter_recitations/${qf}/${sura}?segments=true`, fetcher)
      const f = (r.body as { audio_file?: { audio_url?: string; file_size?: number; timestamps?: unknown[] } } | null)?.audio_file
      if (!f || !Array.isArray(f.timestamps)) return json({ ok: false, error: 'unavailable' }, 503, false)
      if (!allowedAudio(f.audio_url, cfg)) return json({ ok: false, error: 'audio_origin', origin: String(f.audio_url ?? '').slice(0, 80) }, 422, false)
      const { ayat, words } = toTiming(sura, f.timestamps as never)
      const problems = checkSura(ayat, AYAT[sura])
      if (problems.length) return json({ ok: false, error: 'timing_check', problems: problems.slice(0, 3) }, 422, false)
      return json({ sura, read: QF_READ_BASE + qf, qf, audio: f.audio_url, bytes: Number(f.file_size) || 0, ayat, words, source: QF_CREDIT })
    })
  }

  const sy = p.match(/^\/api\/qf\/sync\/(\d{1,6})$/)
  if (sy) {
    if (!syncOn(env)) return json({ ok: false, error: 'sync_off' }, 404, false)
    const qf = Number(sy[1])
    if (!cfg.passed.includes(qf)) return json({ ok: false, error: 'not_found' }, 404, false)
    const want = new Set((url.searchParams.get('suras') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 114))
    // The resource's whole current copy, processed, kept at the edge under one key for SYNC_CACHE_S, so a whole Mushaf
    // downloaded sura by sura asks QF for one snapshot; each answer takes the suras it was asked for.
    const whole = await edge(new Request(`${url.origin}/api/qf/sync/${qf}/whole`), async () => {
      const r = await qfRequest(env, `/resources/snapshots/chapter_recitations/${qf}`, fetcher)
      // snapshot_not_found: the resource is no longer public; the app removes its copy (their «Unavailable Resources»).
      if (r.status === 404) return json({ ok: false, error: 'gone' }, 404, false)
      const snap = r.body as { sync_sequence?: number; records?: Record<string, unknown>[] } | null
      if (!snap || !Array.isArray(snap.records)) return json({ ok: false, error: 'unavailable' }, 503, false)
      const files: { sura: number; id: number; url: string; bytes: number }[] = []
      const segs = new Map<number, Record<string, unknown>[]>()
      for (const x of snap.records) {
        const sura = Number(x.chapter_id)
        if (!(sura >= 1 && sura <= 114)) continue
        if (x.record_type === 'chapter_audio_file' && allowedAudio(x.audio_url, cfg)) files.push({ sura, id: Number(x.id), url: x.audio_url as string, bytes: Number(x.file_size) || 0 })
        else if (x.record_type === 'audio_segment') segs.set(sura, [...(segs.get(sura) ?? []), x])
      }
      // Only the suras whose timings pass the checks keep a timing; a sura without one does not download.
      const timings: Record<string, { ayat: Ayat; words: Words }> = {}
      for (const [sura, rows] of segs) {
        const t = toTiming(sura, rows as never)
        if (!checkSura(t.ayat, AYAT[sura]).length) timings[String(sura)] = t
      }
      files.sort((a, b) => a.sura - b.sura)
      const res = json({ sync_sequence: snap.sync_sequence ?? null, fetched: new Date().toISOString(), files, timings }, 200, false)
      res.headers.set('cache-control', `public, max-age=${SYNC_CACHE_S}`)
      return res
    })
    if (whole.status !== 200) return whole
    const w = (await whole.json()) as { sync_sequence: number | null; fetched: string; files: unknown[]; timings: Record<string, unknown> }
    const timings = Object.fromEntries([...want].filter((s) => w.timings[String(s)]).map((s) => [String(s), w.timings[String(s)]]))
    return json({ qf, read: QF_READ_BASE + qf, resource: { group: 'chapter_recitations', id: qf }, sync_sequence: w.sync_sequence, fetched: w.fetched, files: w.files, timings, source: QF_CREDIT }, 200, false)
  }

  const ms = p.match(/^\/api\/qf\/mushaf\/(v1|v2)$/)
  if (ms) return mushafSync(env, url, ms[1] as 'v1' | 'v2', fetcher, cfg)
  // Which Content Sync mushaf carries the words' Uthmani text (add-on 0072-add150 §1: the QCF snapshots' word rows hold
  // only the glyph code): names, counts and the kind of each word row's `text` only (letters or glyphs), never the text.
  const mp = p.match(/^\/api\/qf\/mushaf-probe\/(\d{1,2})$/)
  if (mp) {
    if (!syncOn(env)) return json({ ok: false, error: 'sync_off' }, 404, false)
    const r = await qfRequest(env, `/resources/snapshots/mushafs/${mp[1]}`, fetcher)
    const snap = r.body as { records?: Record<string, unknown>[] } | null
    if (!snap || !Array.isArray(snap.records)) return json({ ok: false, status: r.status }, 200, false)
    const m = snap.records.find((x) => x.record_type === 'mushaf') ?? {}
    const words = snap.records.filter((x) => x.record_type === 'mushaf_word')
    const kinds: Record<string, number> = {}
    for (const w of words) {
      const t = typeof w.text === 'string' ? w.text : ''
      const k = !t ? 'empty' : /[\u0621-\u064A]/.test(t) ? 'letters' : 'glyphs'
      kinds[k] = (kinds[k] ?? 0) + 1
    }
    const pages = new Set(words.map((w) => w.page_number)).size
    return json({ id: Number(mp[1]), name: m.name ?? null, pages_count: m.pages_count ?? null, lines_per_page: m.lines_per_page ?? null, font: m.default_font_name ?? null, words: words.length, pages, kinds, wordKeys: words[0] ? Object.keys(words[0]) : [] }, 200, false)
  }

  const pg = p.match(/^\/api\/qf\/page\/(\d{1,3})$/)
  if (pg) {
    const page = Number(pg[1])
    if (page < 1 || page > 604) return json({ ok: false, error: 'not_found' }, 404, false)
    // ?v=1: the 1405 AH print (add-on 0072-add129 §1), QF's code_v1 on their Mushaf 2 (QCF V1), for the reader's
    // «المصاحف». Any other value, or none, is V2 as before (and V4, whose colour fonts take V2's codes).
    const v1 = url.searchParams.get('v') === '1'
    const field = v1 ? 'code_v1' : 'code_v2'
    const mushaf = v1 ? (cfg.pages.v1Mushaf ?? 2) : cfg.pages.mushaf
    // The cache key: the path alone for V2, and the path with «?font=v1» for 1405. Not the request's own URL: before
    // 065aff38 the route ignored ?v=1 and cached V2 answers under it for three days (seen on next, 4 November).
    return edge(new Request(`${url.origin}${p}${v1 ? '?font=v1' : ''}`), async () => {
      type W = { position?: number; char_type_name?: string; code_v1?: string; code_v2?: string; line_number?: number; text_uthmani?: string; text_qpc_hafs?: string; page_number?: number }
      const words: { s: number; a: number; p: number; t: string; c: string; l: number; u: string | null; q: string | null }[] = []
      for (let n = 1; n <= 3; n++) {
        const r = await qfRequest(env, `/verses/by_page/${page}?words=true&word_fields=${field},text_uthmani,text_qpc_hafs,line_number,page_number&mushaf=${mushaf}&per_page=50&page=${n}`, fetcher)
        const b = r.body as { verses?: { verse_key?: string; words?: W[] }[]; pagination?: { next_page?: number | null } } | null
        if (!b || !Array.isArray(b.verses)) return json({ ok: false, error: 'unavailable' }, 503, false)
        for (const v of b.verses) {
          const [s, a] = String(v.verse_key ?? '').split(':').map(Number)
          for (const w of v.words ?? []) {
            const c = w[field]
            if (typeof c !== 'string' || !Number.isInteger(w.line_number) || (w.page_number != null && w.page_number !== page)) continue
            words.push({ s, a, p: Number(w.position), t: String(w.char_type_name ?? 'word'), c, l: w.line_number!, u: w.text_uthmani ?? null, q: w.text_qpc_hafs ?? null })
          }
        }
        if (!b.pagination?.next_page) break
      }
      if (!words.length) return json({ ok: false, error: 'unavailable' }, 503, false)
      return json({ page, words, font: v1 ? 'v1' : cfg.pages.font, source: QF_CREDIT })
    })
  }
  return json({ ok: false, error: 'not_found' }, 404, false)
}

// ---- A print's page words for the offline copy: Content Sync's «mushafs» snapshot ----------------------------------
// Talal's decision (5 Nov 2026, relay/w1/0072-talal-final-1.2.md, «القارئ ١ الحجم»): a downloaded print works with no
// connection, and its page words come through our worker by Content Sync, as the reciters' files do. QF's terms
// (Developer Terms §3.1): «If a content resource is available through Content Sync, Content Sync is the only permitted
// path for obtaining and maintaining an offline copy of that resource; do not build an offline copy from regular API
// responses»; their Content Sync guide: «mushafs | Mushaf metadata, page mappings, and positioned words»; the full copy
// is GET /resources/snapshots/{group}/{id} (their example: …/snapshots/mushafs/1), its rows in `records`, the record
// type «mushaf_word», «Each row carries its Uthmani text in `text`». The Font Rendering guide names the word fields
// (page_number, line_number, position, char_type_name, code_v1, code_v2) and the Mushaf ids (QCF V2: 1, QCF V1: 2).
// The guide gives no example row of «mushaf_word», so the fields are read leniently (below) and, when no row can be
// read, the answer says which field names the rows had (names only, never their content) so the mapping can be fixed
// in one look; nothing is guessed into the app: a page with no words is not delivered, and the app keeps the print
// «online only» for its words.
/** Pages per answer: the app asks the 604 in thirteen steps. */
export const MUSHAF_SYNC_SPAN = 50
/** The version of syncWord's reading of the rows, in the edge key of the processed copy. */
export const SYNC_PARSE = 3
type SyncWord = { s: number; a: number; p: number; t: string; c: string; l: number; u: string | null; q: string | null }

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN)
const str = (v: unknown) => (typeof v === 'string' ? v : null)

/** The ayah of QF's verse id (1–6236, in mushaf order); AYAT is indexed by sura (AYAT[0] is 0). */
export function ayahOfVerseId(id: number): [number, number] | null {
  if (!(Number.isInteger(id) && id >= 1 && id <= 6236)) return null
  let s = 1
  let before = 0
  while (s < 114 && before + AYAT[s] < id) before += AYAT[s++]
  return [s, id - before]
}
/** A print's glyph code: the page font's own characters, never a letter of the Arabic block (U+0600–U+06FF), which
 *  every Uthmani word has. Some words are two glyphs with a space between them («ﱤ ﱥ», as QF's verses API gives
 *  code_v2 too): the space is kept, or those words would be missing from their page (the check of 6 Nov 2026). */
const GLYPHS = /^(?=[^\s])[^\u0600-\u06FF]+$/u

/** One snapshot row as the app's word, or null when it is not a positioned word with this print's glyph code.
 *  QF's «mushaf_word» rows (next, 6 Nov 2026: id, mushaf_id, word_id, verse_id, text, char_type_id, char_type_name,
 *  page_number, line_number, position_in_verse, position_in_line, position_in_page, css_class, css_style) carry the
 *  print's glyph code in `text` (the snapshot is of the print's own mushaf, QCF V2 = 1, V1 = 2); it is taken only when
 *  it is glyphs (GLYPHS), and the route is checked word for word against /api/qf/page before any app uses it. */
export function syncWord(x: Record<string, unknown>, codes: 'v1' | 'v2'): (SyncWord & { page: number }) | null {
  if (x.record_type !== undefined && x.record_type !== 'mushaf_word') return null
  const page = num(x.page_number ?? x.page)
  const l = num(x.line_number ?? x.line)
  const p = num(x.position ?? x.word_position ?? x.position_in_verse)
  const text = str(x.text)
  const fromText = !str(x[`code_${codes}`]) && !str(x.code) && !str(x.glyph_code) && !!text && GLYPHS.test(text)
  const c = str(x[`code_${codes}`]) ?? str(x.code) ?? str(x.glyph_code) ?? (fromText ? text : null)
  let s = num(x.chapter_id ?? x.surah_number)
  let a = num(x.verse_number ?? x.ayah_number)
  const key = str(x.verse_key)
  if (key && /^\d{1,3}:\d{1,3}$/.test(key)) [s, a] = key.split(':').map(Number)
  if (!(s >= 1) && x.verse_id !== undefined) [s, a] = ayahOfVerseId(num(x.verse_id)) ?? [NaN, NaN]
  if (!(page >= 1 && page <= 604) || !(l >= 1 && l <= 16) || !(p >= 1) || !c || !(s >= 1 && s <= 114) || !(a >= 1 && a <= 286)) return null
  const t = str(x.char_type_name) ?? str(x.char_type) ?? 'word'
  return { page, s, a, p, t, c, l, u: str(x.text_uthmani) ?? (fromText ? null : text), q: str(x.text_qpc_hafs) }
}

/** The snapshot's rows grouped by page, each page's words in reading order. */
export function pagesOfSnapshot(records: Record<string, unknown>[], codes: 'v1' | 'v2'): Record<string, SyncWord[]> {
  const pages: Record<string, SyncWord[]> = {}
  for (const x of records) {
    const w = syncWord(x, codes)
    if (!w) continue
    const { page, ...rest } = w
    ;(pages[String(page)] ??= []).push(rest)
  }
  for (const ws of Object.values(pages)) ws.sort((x, y) => x.s - y.s || x.a - y.a || x.p - y.p)
  return pages
}

/** Content Sync's text mushafs (next, 6 Nov 2026, /api/qf/mushaf-probe): 4 «Uthmani Hafs» (the verses API's
 *  text_uthmani, the app's `u`) and 5 «KFGQPC HAFS» (text_qpc_hafs, `q`); 83,665 words each, as the glyph ones. */
export const TEXT_MUSHAFS = [
  { id: 4, name: 'Uthmani Hafs' },
  { id: 5, name: 'KFGQPC HAFS' },
] as const

/** One text mushaf's words as «sura:ayah:position» → text, or null when it is not there under its expected name. */
export async function textOfMushaf(env: Env, t: { id: number; name: string }, fetcher: typeof fetch): Promise<Map<string, string> | null> {
  const r = await qfRequest(env, `/resources/snapshots/mushafs/${t.id}`, fetcher)
  const snap = r.body as { records?: Record<string, unknown>[] } | null
  if (!snap || !Array.isArray(snap.records)) return null
  const m = snap.records.find((x) => x.record_type === 'mushaf')
  if (!m || String(m.name ?? '').trim() !== t.name) return null
  const out = new Map<string, string>()
  for (const x of snap.records) {
    if (x.record_type !== 'mushaf_word' || typeof x.text !== 'string') continue
    const sa = ayahOfVerseId(num(x.verse_id))
    const p = num(x.position_in_verse)
    if (sa && p >= 1) out.set(`${sa[0]}:${sa[1]}:${p}`, x.text)
  }
  return out
}

async function mushafSync(env: Env, url: URL, codes: 'v1' | 'v2', fetcher: typeof fetch, cfg: ExtrasConfig): Promise<Response> {
  if (!syncOn(env)) return json({ ok: false, error: 'sync_off' }, 404, false)
  const from = Number(url.searchParams.get('from'))
  const to = Number(url.searchParams.get('to'))
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 604 || to < from || to - from >= MUSHAF_SYNC_SPAN) return json({ ok: false, error: 'bad_range' }, 400, false)
  const id = codes === 'v1' ? (cfg.pages.v1Mushaf ?? 2) : cfg.pages.mushaf
  // The whole processed copy at the edge under one key for SYNC_CACHE_S (as the reciters' snapshot): a print synced in
  // thirteen answers asks QF for one snapshot.
  // `parse`: the reading of the rows (syncWord); a new reading never serves a copy processed by an older one.
  const whole = await edge(new Request(`${url.origin}/api/qf/mushaf/${codes}/whole?parse=${SYNC_PARSE}`), async () => {
    const r = await qfRequest(env, `/resources/snapshots/mushafs/${id}`, fetcher)
    if (r.status === 404) return json({ ok: false, error: 'gone' }, 404, false)
    const snap = r.body as { sync_sequence?: number; records?: Record<string, unknown>[] } | null
    if (!snap || !Array.isArray(snap.records)) return json({ ok: false, error: 'unavailable' }, 503, false)
    const pages = pagesOfSnapshot(snap.records, codes)
    const count = Object.keys(pages).length
    if (count !== 604) {
      // Which field names and record types the rows had (names only), for the mapping in syncWord.
      const types: Record<string, number> = {}
      for (const x of snap.records.slice(0, 5000)) types[String(x.record_type ?? '')] = (types[String(x.record_type ?? '')] ?? 0) + 1
      const keys = [...new Set(snap.records.slice(0, 50).flatMap((x) => Object.keys(x)))].slice(0, 40)
      // The field names of each record type's first rows (names only): the word rows come after the mushaf's and its
      // pages' rows, so the first 50 rows alone never showed them (next, 6 Nov 2026, add-on 0072-add150 §1).
      const byType: Record<string, string[]> = {}
      for (const x of snap.records) {
        const k = String(x.record_type ?? '')
        if (!byType[k]) byType[k] = Object.keys(x).slice(0, 40)
        if (Object.keys(byType).length >= 6) break
      }
      return json({ ok: false, error: 'shape', pages: count, records: snap.records.length, types, keys, byType }, 503, false)
    }
    // The words' text, which the app matches letter for letter against the Complex's before it draws a page
    // (qcf-match.ts): the glyph snapshots carry only the code, so the text comes from Content Sync's own text mushafs
    // at the same word (ayah and position in it), never from the verses API (Developer Terms §3.1). Each is taken only
    // under its expected name; a word without one keeps null, and the app then shows that page in the Complex's text.
    const texts = await Promise.all(TEXT_MUSHAFS.map((t) => textOfMushaf(env, t, fetcher)))
    for (const ws of Object.values(pages))
      for (const w of ws) {
        const k = `${w.s}:${w.a}:${w.p}`
        w.u = texts[0]?.get(k) ?? w.u
        w.q = texts[1]?.get(k) ?? w.q
      }
    const res = json({ sync_sequence: snap.sync_sequence ?? null, fetched: new Date().toISOString(), pages }, 200, false)
    res.headers.set('cache-control', `public, max-age=${SYNC_CACHE_S}`)
    return res
  })
  if (whole.status !== 200) return whole
  const w = (await whole.json()) as { sync_sequence: number | null; fetched: string; pages: Record<string, SyncWord[]> }
  const pages: Record<string, SyncWord[]> = {}
  for (let n = from; n <= to; n++) pages[String(n)] = w.pages[String(n)] ?? []
  return json({ codes, resource: { group: 'mushafs', id }, sync_sequence: w.sync_sequence, fetched: w.fetched, pages, source: QF_CREDIT }, 200, false)
}
