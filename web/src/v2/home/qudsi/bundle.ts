// «الحديث القدسي لليوم» inside the app (add-on 0072-add236 §2): the day's hadith is read from files in the app's own copy
// of public/ (qudsi/ar.json: the 164 items and HadeethEnc's Arabic rows; qudsi/<lang>.json: that language's numbers and
// its HadeethEnc translation rows), written by scripts/ingest/qudsi-bundle.mjs with the Worker's own rules. The day is
// the Worker's day (worker/src/qudsi.ts qudsiNumber: the Riyadh day since the epoch, in turn over the 164 in Arabic, over
// the language's own numbers in another), so the card is the same with the server or without it. Nothing here fetches
// the server; a language with no translation of the day's number gives no card (the card's rule, as the Worker gives).
import { riyadhDayOf } from '../../../native/offline-data'
import type { Hadith } from '../../hadith/api'
import type { QudsiDay, QudsiItem } from './api'

type ArFile = { v: 1; m: number; epoch: string; source: { name: string; url: string; note: string }; items: QudsiItem[]; he: Record<string, Hadith> }
type LangFile = { v: 1; lang: string; numbers: number[]; tr: Record<string, Hadith> }

const mod = (a: number, n: number) => ((a % n) + n) % n
const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000)

/** The book's number for the day (worker/src/qudsi.ts qudsiNumber): Arabic takes every number in turn, another language
 *  the next of its own numbers; null where it has none. Pure. */
export function bundleNumber(lang: string, day: string, m: number, epoch: string, own: readonly number[]): number | null {
  if (m <= 0) return null
  const d = dayNumber(day) - dayNumber(epoch)
  if (lang === 'ar') return mod(d, m) + 1
  return own.length ? own[mod(d, own.length)] : null
}

const files = new Map<string, Promise<unknown>>()
/** One bundled file, or null when the app has none (a build without them: the caller's fallback). Not remembered when it fails. */
function file<T>(name: string): Promise<T | null> {
  let p = files.get(name)
  if (!p) {
    p = fetch(`/qudsi/${name}.json`)
      .then(async (r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? ((await r.json()) as T) : null))
      .catch(() => null)
    p.then((v) => v === null && files.delete(name))
    files.set(name, p)
  }
  return p as Promise<T | null>
}

/** The day's hadith from the app's own files, or null when they are not there (then, and only then, the server route). */
export async function bundledQudsi(lang: string, now = Date.now()): Promise<QudsiDay | null> {
  const ar = await file<ArFile>('ar')
  if (!ar?.items?.length) return null
  const day = riyadhDayOf(now)
  const none: QudsiDay = { day, m: ar.m, n: null, item: null, he: null }
  const own = lang === 'ar' ? null : await file<LangFile>(lang)
  // a language with no file has no translation of any: no card, never the Arabic alone, never a request
  const n = bundleNumber(lang, day, ar.m, ar.epoch, own?.numbers ?? [])
  if (n === null) return none
  const item = ar.items.find((x) => x.n === n)
  const hAr = ar.he[n]
  if (!item) return none
  if (lang === 'ar') return { day, m: ar.m, n, item, he: hAr ? { ar: hAr } : null }
  const tr = own?.tr[n]
  if (!hAr || !tr?.text?.trim()) return none
  return { day, m: ar.m, n, item, he: { ar: hAr, tr } }
}

/** The app's two files for a language (the Arabic, and the language's own outside Arabic), or null when the build has
 *  none: «قصة وفائدة» plans from them with no connection (add-on 0072-add246 §4, ../../../native/story-content.ts). */
export async function qudsiFiles(lang: string): Promise<{ ar: ArFile; own: LangFile | null } | null> {
  const ar = await file<ArFile>('ar')
  if (!ar?.items?.length) return null
  return { ar, own: lang === 'ar' ? null : await file<LangFile>(lang) }
}

/** The book's hadith number `n` as the day's card shows it (a notification's tap, /today/qudsi/<n>, add-on 0072-add246
 *  §4.3), by the card's rule: outside Arabic only with HadeethEnc's translation of it. Null without the files or the
 *  number; `item` null where the language cannot show it. */
export async function bundledQudsiNumber(lang: string, n: number, now = Date.now()): Promise<QudsiDay | null> {
  const f = await qudsiFiles(lang)
  if (!f) return null
  const day = riyadhDayOf(now)
  const none: QudsiDay = { day, m: f.ar.m, n: null, item: null, he: null }
  const item = f.ar.items.find((x) => x.n === n)
  if (!item) return none
  const hAr = f.ar.he[n]
  if (lang === 'ar') return { day, m: f.ar.m, n, item, he: hAr ? { ar: hAr } : null }
  const tr = f.own?.tr[n]
  if (!hAr || !tr?.text?.trim()) return none
  return { day, m: f.ar.m, n, item, he: { ar: hAr, tr } }
}
