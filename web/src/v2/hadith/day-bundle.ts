// «حديث اليوم» from the app's own files (add-on 0072-add236 §2, 1.3.1): /api/today and /api/today/days answered here with
// the Worker's own rule (worker/src/hadith.ts hadithOfDay, daySeq, daySeqIn, dayPos), from hadith-day/ar.json (the day
// hadiths' Arabic rows by seq, with their explanations: in the app) and hadith-day/<lang>.json (that language's seqs and
// HadeethEnc rows: with the language's content-pack download in the native app, from the server's static file on the web;
// scripts/ingest/hadith-day-bundle.mjs). Null means the files are not there: the server routes. `pending`: the app has the
// Arabic file and not the language's own yet, so the server's route is asked first (./api.ts getToday) and this is the answer
// without a connection.
import { riyadhDayOf } from '../../native/offline-data'
import { isNative } from '../../native/platform'
import type { DayPos, Hadith, HadithBrief, HadithPair } from './api'

type Slim = Omit<Hadith, 'hints' | 'words' | 'reference' | 'categories'>
type ArFile = { v: 1; n: number; long: number[]; exclude: number[]; items: Record<string, Slim>; langs?: string[] }
type LangFile = { v: 1; lang: string; seqs: number[]; tr: Record<string, Slim> }
export type BundledToday = { day: string; hadith: HadithPair | null; pos?: DayPos; pending?: true }
export type BundledDays = { from: string; days: { day: string; hadith: HadithBrief | null }[] }

const DAY = 86_400_000
const full = (r: Slim): Hadith => ({ ...r, hints: [], words: [], reference: null, categories: [] })
/** The Worker's dayIndex: days since 1970-01-01 by the Riyadh date. */
const dayIndex = (now: number) => Math.floor(Date.parse(`${riyadhDayOf(now)}T00:00:00Z`) / DAY)

const files = new Map<string, Promise<unknown>>()
/** One file, or null where the app has none; a miss is not remembered (the pack may be downloaded later). */
function file<T>(name: string): Promise<T | null> {
  let p = files.get(name)
  if (!p) {
    p = fetch(`/hadith-day/${name}.json`)
      .then(async (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? ((await r.json()) as T) : null))
      .catch(() => null)
    p.then((v) => v === null && files.delete(name))
    files.set(name, p)
  }
  return p as Promise<T | null>
}

/** The Arabic day list's seq for a day (hadith.ts daySeq): the index modulo n; a long or excluded one gives its day to
 *  another, half the cycle on (the next that fits). */
export function arabicSeq(now: number, n: number, skip: ReadonlySet<number>): number {
  let seq = dayIndex(now) % n
  if (!skip.has(seq)) return seq
  seq = (seq + Math.floor(n / 2)) % n
  for (let k = 0; k < n && skip.has(seq); k++) seq = (seq + 1) % n
  return seq
}

type Day = { pair: HadithPair | null; pos: DayPos | null }
function dayOf(ar: ArFile, own: LangFile | null, lang: string, now: number, pending = false): Day {
  // the language's file is not on the device yet (a fresh install with no connection): the Arabic day's hadith, Arabic alone,
  // never a request. The card keeps its rule outside Arabic: it shows the hadith only with our reviewed «معناه» under it, else nothing.
  if (pending) {
    const skip = new Set([...ar.long, ...ar.exclude])
    const list = Array.from({ length: ar.n }, (_, s) => s).filter((s) => !skip.has(s))
    const seq = arabicSeq(now, ar.n, skip)
    const at = list.indexOf(seq)
    return ar.items[seq] ? { pair: { ar: full(ar.items[seq]) }, pos: at >= 0 ? { n: at + 1, m: list.length } : null } : { pair: null, pos: null }
  }
  const skip = new Set([...ar.long, ...ar.exclude])
  const seqs = own?.seqs ?? []
  const picked = lang === 'ar' || !seqs.length ? null : seqs[dayIndex(now) % seqs.length]
  const seq = picked ?? arabicSeq(now, ar.n, skip)
  const row = ar.items[seq]
  // the position «N من M2» (hadith.ts dayPos): in its own list outside Arabic, else among the Arabic seqs that can take a day
  let pos: DayPos | null = null
  if (picked !== null) pos = { n: (dayIndex(now) % seqs.length) + 1, m: seqs.length }
  else {
    const list = Array.from({ length: ar.n }, (_, s) => s).filter((s) => !skip.has(s))
    const at = list.indexOf(arabicSeq(now, ar.n, skip))
    pos = at >= 0 ? { n: at + 1, m: list.length } : null
  }
  if (!row) return { pair: null, pos: null }
  const tr = lang !== 'ar' ? own?.tr[seq] : undefined
  const pair: HadithPair = { ar: full(row), ...(tr ? { tr: full(tr) } : {}) }
  if (lang === 'ar' || tr?.text?.trim()) return { pair, pos }
  // a day understood by the reviewed «معناه» alone (no HadeethEnc row in the language): the Arabic row, the card reads the file
  return picked !== null ? { pair, pos } : { pair: null, pos: null }
}

async function load(lang: string): Promise<{ ar: ArFile; own: LangFile | null; pending: boolean } | null> {
  const ar = await file<ArFile>('ar')
  if (!ar?.items) return null
  if (lang === 'ar') return { ar, own: null, pending: false }
  // a language with no day list (not in ar.json's `langs`: the Worker gives it no hadith either): answered here, no file to wait for
  if (ar.langs && !ar.langs.includes(lang)) return { ar, own: null, pending: false }
  const own = await file<LangFile>(lang)
  if (own) return { ar, own, pending: false }
  // a language's file is on the device once its pack was downloaded (ensureDayFile). Until then the app, which has the Arabic
  // file, answers from it where the server does not (`pending`); the web build asks the server's route as before.
  return isNative() ? { ar, own: null, pending: true } : null
}

/** GET /api/today from the files (the Worker's answer), or null. */
export async function bundledToday(lang: string, now = Date.now()): Promise<BundledToday | null> {
  const f = await load(lang)
  if (!f) return null
  const { pair, pos } = dayOf(f.ar, f.own, lang, now, f.pending)
  return { day: riyadhDayOf(now), hadith: pair, ...(pair && pos ? { pos } : {}), ...(f.pending ? { pending: true as const } : {}) }
}

/** GET /api/today/days from the files (the widgets' days, the Worker's answer): outside Arabic only a day with
 *  HadeethEnc's row in the language carries a hadith. */
export async function bundledDays(n: number, lang: string, now = Date.now()): Promise<BundledDays | null> {
  const f = await load(lang)
  // the widgets' days: a language whose file is pending keeps the days it had (the server route, then the kept file), as before
  if (!f || f.pending) return null
  const days = Array.from({ length: Math.min(60, Math.max(1, n)) }, (_, k) => {
    const at = now + k * DAY
    const { pair } = dayOf(f.ar, f.own, lang, at)
    const tr = pair?.tr?.text?.trim() && lang !== 'ar' ? { tr: { lang: pair.tr.lang, text: pair.tr.text } } : {}
    const hadith: HadithBrief | null = pair && (lang === 'ar' || 'tr' in tr) ? { id: pair.ar.id, text: pair.ar.text, grade: pair.ar.grade, attribution: pair.ar.attribution, ...tr } : null
    return { day: riyadhDayOf(at), hadith }
  })
  return { from: riyadhDayOf(now), days }
}
