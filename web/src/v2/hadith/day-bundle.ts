// «حديث اليوم» from the app's own files (add-on 0072-add236 §2, 1.3.1): /api/today and /api/today/days answered here with
// the Worker's own rule (worker/src/hadith.ts hadithOfDay, daySeq, daySeqIn, dayPos), from hadith-day/ar.json (the day
// hadiths' Arabic rows by seq, with their explanations: in the app) and hadith-day/<lang>.json (that language's seqs and
// HadeethEnc rows: with the language's content-pack download in the native app, from the server's static file on the web;
// scripts/ingest/hadith-day-bundle.mjs). Null means the files are not there (then, and only then, the server routes).
import { riyadhDayOf } from '../../native/offline-data'
import type { DayPos, Hadith, HadithBrief, HadithPair } from './api'

type Slim = Omit<Hadith, 'hints' | 'words' | 'reference' | 'categories'>
type ArFile = { v: 1; n: number; long: number[]; exclude: number[]; items: Record<string, Slim> }
type LangFile = { v: 1; lang: string; seqs: number[]; tr: Record<string, Slim> }
export type BundledToday = { day: string; hadith: HadithPair | null; pos?: DayPos }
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
function dayOf(ar: ArFile, own: LangFile | null, lang: string, now: number): Day {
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

async function load(lang: string): Promise<{ ar: ArFile; own: LangFile | null } | null> {
  const ar = await file<ArFile>('ar')
  if (!ar?.items) return null
  if (lang === 'ar') return { ar, own: null }
  // a language's file is not in the app until its pack is on the device: the server's route answers meanwhile
  const own = await file<LangFile>(lang)
  return own ? { ar, own } : null
}

/** GET /api/today from the files (the Worker's answer), or null. */
export async function bundledToday(lang: string, now = Date.now()): Promise<BundledToday | null> {
  const f = await load(lang)
  if (!f) return null
  const { pair, pos } = dayOf(f.ar, f.own, lang, now)
  return { day: riyadhDayOf(now), hadith: pair, ...(pair && pos ? { pos } : {}) }
}

/** GET /api/today/days from the files (the widgets' days, the Worker's answer): outside Arabic only a day with
 *  HadeethEnc's row in the language carries a hadith. */
export async function bundledDays(n: number, lang: string, now = Date.now()): Promise<BundledDays | null> {
  const f = await load(lang)
  if (!f) return null
  const days = Array.from({ length: Math.min(60, Math.max(1, n)) }, (_, k) => {
    const at = now + k * DAY
    const { pair } = dayOf(f.ar, f.own, lang, at)
    const tr = pair?.tr?.text?.trim() && lang !== 'ar' ? { tr: { lang: pair.tr.lang, text: pair.tr.text } } : {}
    const hadith: HadithBrief | null = pair && (lang === 'ar' || 'tr' in tr) ? { id: pair.ar.id, text: pair.ar.text, grade: pair.ar.grade, attribution: pair.ar.attribution, ...tr } : null
    return { day: riyadhDayOf(at), hadith }
  })
  return { from: riyadhDayOf(now), days }
}
