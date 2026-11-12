// Reading without a connection inside the iOS/Android app (reply 0033 §ب3), the pure part: which /api/* reads the app
// can answer on the device, and how. No Capacitor here (worker/test/native-device.test.ts).
//
// Three sources, all copies of what the Worker serves from D1, never written by us:
//   1. In the app (dist/offline/, made at `npm run build:native` from data/processed by the Worker's own functions,
//      web/scripts/native-offline-gen.ts, and never committed: CLAUDE.md §7): the 114 suras' text with each ayah's
//      reference, links, Sahih International (English) and al-Muyassar; the list of suras and the quarters' opening
//      words; the adhkar of the eight categories and the hadiths the names and the tasbih cite, in Arabic and every
//      language the Worker translates them into (worker/src/adhkar.ts ADHKAR_TRANSLATIONS; the build's manifest.json
//      lists them), as /api/adhkar returns them; and the hadiths of «سبب النزول» (shared/asbab.ts, reply 0036 §أ):
//      each one's rows as /api/hadith/:id returns them, in Arabic and every language HadeethEnc translated it into
//      (manifest.json `asbab`: id → languages), from which the section and the hadith page are answered.
//   2. The reader's content language, downloaded once when it is chosen and kept (GET /api/meanings/:lang/:n): each
//      ayah's meaning exactly as the ayah panel receives it (translator, version, footnotes, key).
//   2b. Since «بلا إنترنت» (B11 of 1.3), in the app too: the aqeedah books' list and their chapters (250 KB), as
//      /api/books and /api/book/:key return them (a segment's own sheet, /api/passage/aqeedah:…, is kept once read);
//      and the names' 99 cards and their list, as /api/names/entry/:n and /api/names/list return them with the
//      readings switched off: the readings reach the app from the server alone, and are kept once read.
//   3. Whatever was read once with a connection, kept like the web's service worker keeps it (cache «reader-api»: the
//      same routes, 800 entries, 60 days), plus the adhkar and their hadiths.
//   4. Two kinds of web/public files the app carries and reads from the server first (reply 0037 §3.4;
//      shared/app-files.ts): the Hijri offset and the reviewed al-Muyassar translations.
// A sura is answered on the device whenever every part it asks for is there (its text always; English always; a
// meaning once downloaded). The other reads try the network first (fresh, with al-Saadi), then what was kept, then
// the copy in the app; only al-Saadi's tafsir is never in the app (6 MB), and an ayah's panel then shows al-Muyassar
// with the line «تفسير السعدي يظهر مع الاتصال» (reply 0037 §3.5; saadiOffline below).
import type { Meaning, PassageContext, PassageResponse, SuraAyah, SuraResponse } from '../../../shared/api'
import { ASBAB_ALL_IDS, asbabIds } from '../../../shared/asbab'
import { appFileOf } from '../../../shared/app-files'

/** One ayah as the app carries it: the fields of /api/sura/:n?en=1 and those of /api/passage/quran:s:a without al-Saadi. */
export type BundledAyah = { aya: number; id: string; text: string; page: number; text_en?: string; ref: string; url: string; url_en?: string; muyassar?: string }
export type BundledSura = { n: number; name: string; ayatCount: number; basmala: string | null; ayat: BundledAyah[] }
/** GET /api/meanings/:lang/:n (worker/src/meaning.ts suraMeaningEntries). */
export type SuraMeanings = { lang: string; sura: number; meanings: Record<string, Meaning> }
/** dist/offline/manifest.json: what the build put in the app. `asbab`: each «سبب النزول» hadith the Worker shows, with
 *  the languages of its rows in the app (asbab/<id>.<lang>.json; Arabic first, always). `meanings`: each content
 *  language's download, in bytes (its 114 /api/meanings answers as the build's Worker functions give them; reply 0037
 *  §3.6), for the size shown. */
export type OfflineManifest = {
  built: string
  suras: number
  adhkar: { categories: string[]; langs: string[] }
  hadiths: string[]
  langs: string[]
  asbab?: Record<string, string[]>
  meanings?: Record<string, number>
  /** The names' rotation (the daily names file's epoch and its number of cards), so the name of a day is known with
   *  no connection (B11 of 1.3). */
  names?: { epoch: string; cards: number }
  /** The reads the app's own screens make by fixed ids (B11 of 1.3): the hadiths of «أذكار المواقف», the calendar's
   *  occasions, the lessons and the reminders' pages, and the starting path's stories, each with `{lang}` for the
   *  language. Read once in the reader's languages with a connection and kept (createOffline's ensureKept). */
  warm?: string[]
}
/** One HadeethEnc row as /api/hadith/:id returns it (worker/src/hadith.ts toHadith); kept opaque here. */
export type HadithRow = { id: string; lang: string } & Record<string, unknown>
export type HadithPairJson = { ar: HadithRow; tr?: HadithRow }

// The Worker's names and link for al-Muyassar (worker/src/passage.ts MUYASSAR_NAME, MUYASSAR_URL; the test holds them equal).
export const MUYASSAR_NAME = 'التفسير الميسر'
export const MUYASSAR_URL = 'https://quran.ksu.edu.sa/ayat/?pg=patches'
export type OfflineRoute =
  | { kind: 'suras' }
  | { kind: 'quarters' }
  | { kind: 'sura'; n: number; en: boolean; ml: string | null }
  | { kind: 'ayah'; sura: number; aya: number; ml: string | null }
  | { kind: 'adhkar'; cat: string; lang: string }
  | { kind: 'hadith'; id: string; lang: string }
  /** «سبب النزول» under an ayah, and the page of one of its hadiths (reply 0036 §أ). */
  | { kind: 'asbab'; sura: number; aya: number; lang: string }
  | { kind: 'asbabHadith'; id: string; lang: string }
  /** Kept when read, like the web's «reader-api» cache: other passages, the books, the mukhtasar; and since «بلا إنترنت»
   *  (B11 of 1.3) the other static reads of the Worker: a hadith's page, its same-topic list and questions, the names'
   *  cards and list, the starting path's stories, the prayer lesson's data, the translator's notes, al-Saʿdi's
   *  translations, and the widgets' days. */
  | { kind: 'kept' }
  /** The day's hadith (B11): the network, else what was kept for this same Riyadh day, else this day's row from the
   *  widgets' days that were kept (GET /api/today/days, sixty days ahead). */
  | { kind: 'today'; lang: string }
  /** The aqeedah books' list and each book's chapters, and the names' cards and list (B11): the network, then what was
   *  kept, then the app's copy (books.json, book/<key>.json, names/list.json, names/entry/<n>.json), as the Worker's
   *  routes return them; the names' readings only from the server (kept once read), never in the app's copy. */
  | { kind: 'bundled'; rel: string }
  /** The name of the day (B11): the network, else what was kept for that day, else that day's card, kept or in the
   *  app's copy (the rotation's rule, the manifest's `names`). */
  | { kind: 'nameDay'; day: string }
  /** A file of web/public that the app carries (`rel`, its path there): the server's first, then kept, then the app's. */
  | { kind: 'file'; rel: string }

/** The route of an /api/* GET, or null for anything the app does not keep (asks, reports, the day's card…). */
export function offlineRoute(url: URL, meaningLangs: readonly string[]): OfflineRoute | null {
  const p = url.pathname
  const q = url.searchParams
  const ml = (() => {
    const v = q.get('ml')
    return v && meaningLangs.includes(v) ? v : null
  })()
  // Paths compared, never requested here (the requests go through api() at their call sites).
  if (/^\/api\/suras$/.test(p)) return { kind: 'suras' }
  if (/^\/api\/quarters$/.test(p)) return { kind: 'quarters' }
  let m = p.match(/^\/api\/sura\/(\d{1,3})$/)
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 114) return { kind: 'sura', n: Number(m[1]), en: q.get('en') === '1', ml }
  m = p.match(/^\/api\/passage\/quran(?::|%3A)(\d{1,3})(?::|%3A)(\d{1,3})$/i)
  if (m) return { kind: 'ayah', sura: Number(m[1]), aya: Number(m[2]), ml }
  m = p.match(/^\/api\/adhkar\/hadith\/(\d{1,7})$/)
  if (m) return { kind: 'hadith', id: m[1], lang: q.get('lang') ?? 'ar' }
  m = p.match(/^\/api\/adhkar\/(\d{1,4})$/)
  if (m) return { kind: 'adhkar', cat: m[1], lang: q.get('lang') ?? 'ar' }
  m = p.match(/^\/api\/asbab\/(\d{1,3})\/(\d{1,3})$/)
  if (m) return { kind: 'asbab', sura: Number(m[1]), aya: Number(m[2]), lang: q.get('lang') ?? 'ar' }
  // The hadith page only for the hadiths of «سبب النزول», whose rows the app carries; any other stays the network's.
  m = p.match(/^\/api\/hadith\/(\d{1,7})$/)
  if (m && ASBAB_ALL_IDS.includes(m[1])) return { kind: 'asbabHadith', id: m[1], lang: q.get('lang') ?? 'ar' }
  // The service worker's own pattern (web/vite.config.ts «reader-api»), and the mukhtasar beside the ayah panel.
  if (/^\/api\/books$/.test(p)) return { kind: 'bundled', rel: 'books.json' }
  m = p.match(/^\/api\/book\/([a-z]{1,20})$/)
  if (m) return { kind: 'bundled', rel: `book/${m[1]}.json` }
  if (/^\/api\/(passage\/[^/]+|mukhtasar\/\d{1,3}\/\d{1,3})$/.test(p)) return { kind: 'kept' }
  // «بلا إنترنت» (B11 of 1.3): the Worker's other static reads, kept when read: the page of any other hadith, its
  // same-topic list and questions; the names; the starting path's stories; the prayer lesson; the translator's notes and
  // al-Saʿdi's translations; the widgets' days. Never Quran Foundation's (/api/qf/*: six days at most, their terms).
  if (/^\/api\/(hadith\/\d{1,7}(\/same-topic|\/quiz)?|starter\/[a-z]{2,20}\/stories|lessons\/prayers|translator-notes\/\d{1,3}\/\d{1,3}|saadi-tr\/\d{1,3}\/\d{1,3}|today\/days)$/.test(p)) return { kind: 'kept' }
  if (/^\/api\/names\/list$/.test(p)) return { kind: 'bundled', rel: 'names/list.json' }
  m = p.match(/^\/api\/names\/entry\/(\d{1,3})$/)
  if (m) return { kind: 'bundled', rel: `names/entry/${Number(m[1])}.json` }
  if (/^\/api\/today$/.test(p)) return { kind: 'today', lang: q.get('lang') ?? 'ar' }
  if (/^\/api\/names\/day$/.test(p)) {
    const day = q.get('day')
    return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? { kind: 'nameDay', day } : { kind: 'kept' }
  }
  const file = appFileOf(p)
  if (file) return { kind: 'file', rel: file }
  return null
}

/** A download's size as the app's quiet line writes it (reply 0037 §3.6): megabytes as the build counts them (10^6
 *  bytes), one decimal, in the interface's digits; the unit spelled out where Latin letters would stand in another
 *  script (Arabic, Urdu, Bengali, Hindi). */
export const sizeLabel = (bytes: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'megabyte',
    unitDisplay: /^(ar|ur|bn|hi)\b/.test(locale) ? 'long' : 'short',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / 1e6)

/** An ayah's panel that came from the app's copy: no al-Saadi entry at all. The Worker always sends one (its text, or
 *  `empty` where the source has none), so this is only ever true without a connection (reply 0037 §3.5). */
export const saadiOffline = (p: Pick<PassageResponse, 'kind' | 'tafsir'> | null | undefined): boolean =>
  !!p && p.kind === 'ayah' && !(p.tafsir ?? []).some((t) => t.key === 'saadi')

/** The language whose copy in the app answers an adhkar read: the reader's when the build made it (`langs`, from the
 * app's manifest.json, are the Worker's own list), else Arabic, as the Worker answers any language it does not translate. */
export const adhkarLang = (lang: string, langs: readonly string[]) => (langs.includes(lang) ? lang : 'ar')

/** /api/sura/:n[?en=1][&ml=xx] from the app's copy (+ the downloaded meanings), as worker/src/reader.ts getSura builds it. */
export function suraFrom(b: BundledSura, en: boolean, m: SuraMeanings | null): SuraResponse {
  const first = m ? (m.meanings['1'] ?? Object.values(m.meanings)[0]) : undefined
  return {
    n: b.n,
    name: b.name,
    basmala: b.basmala,
    ayat: b.ayat.map((a) => {
      const base: SuraAyah = en ? { aya: a.aya, id: a.id, text: a.text, page: a.page, ...(a.text_en != null ? { text_en: a.text_en } : {}) } : { aya: a.aya, id: a.id, text: a.text, page: a.page }
      const meaning = m?.meanings[String(a.aya)]?.text
      return meaning ? { ...base, meaning } : base
    }),
    ...(m && first ? { meaning_translator: first.translator, meaning_lang: m.lang, ...(first.source_key ? { meaning_version: first.version ?? null, meaning_key: first.source_key } : {}) } : {}),
  }
}

const ctx = (a: BundledAyah): PassageContext => ({ id: a.id, text: a.text, ...(a.text_en ? { text_en: a.text_en } : {}), ref: a.ref })

/** /api/passage/quran:s:a[?ml=xx] from the app's copy, as worker/src/passage.ts getPassage builds it, without al-Saadi. */
export function ayahFrom(b: BundledSura, aya: number, m: SuraMeanings | null): PassageResponse | null {
  const i = b.ayat.findIndex((x) => x.aya === aya)
  if (i < 0) return null
  const a = b.ayat[i]
  const meaning = m?.meanings[String(aya)]
  const r: PassageResponse = {
    id: a.id,
    kind: 'ayah',
    text: a.text,
    ...(a.text_en ? { text_en: a.text_en } : {}),
    ref: a.ref,
    url: a.url,
    verified: true,
    before: b.ayat.filter((x) => x.aya >= aya - 2 && x.aya < aya).map(ctx),
    after: b.ayat.filter((x) => x.aya > aya && x.aya <= aya + 2).map(ctx),
    tafsir: a.muyassar
      ? [{ key: 'muyassar', name: MUYASSAR_NAME, text: a.muyassar, paragraphs: [a.muyassar], ref: `${MUYASSAR_NAME} – ${b.name}: ${a.aya}`, url: MUYASSAR_URL }]
      : [],
    ayah: { sura: b.n, aya, page: a.page, suraName: b.name, suraAyat: b.ayatCount, ...(a.url_en ? { urlEn: a.url_en } : {}) },
  }
  return meaning ? { ...r, meaning } : r
}

/** A short, stable file name for a kept URL (FNV-1a, 32 bits; the URL itself is stored in the file and checked). */
export function keptName(pathAndQuery: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < pathAndQuery.length; i++) {
    h ^= pathAndQuery.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** The web's «reader-api» cache limits (web/vite.config.ts). */
export const KEPT_MAX = 800
export const KEPT_MAX_AGE_MS = 60 * 24 * 3600 * 1000

/** Which kept entries to drop: older than the age limit, then the oldest beyond the count limit. */
export function keptToDrop(index: Record<string, number>, now: number, max = KEPT_MAX, maxAge = KEPT_MAX_AGE_MS): string[] {
  const all = Object.entries(index)
  const old = all.filter(([, t]) => now - t > maxAge).map(([k]) => k)
  const fresh = all.filter(([, t]) => now - t <= maxAge).sort((a, b) => b[1] - a[1])
  return [...old, ...fresh.slice(max).map(([k]) => k)]
}

/** GET /api/hadith/:id?lang=xx from the app's rows, as worker/src/hadith.ts getHadith answers it: the Arabic row and,
 *  outside Arabic, the language's row when the build has it (`langs`, from the manifest); null when the app has none. */
export async function asbabPairFrom(id: string, lang: string, langs: readonly string[] | undefined, row: (id: string, lang: string) => Promise<HadithRow | null>): Promise<HadithPairJson | null> {
  if (!langs?.includes('ar')) return null
  const ar = await row(id, 'ar')
  if (!ar) return null
  const tr = lang !== 'ar' && langs.includes(lang) ? await row(id, lang) : null
  return tr ? { ar, tr } : { ar }
}

/** GET /api/asbab/:sura/:aya?lang=xx from the app's rows, as worker/src/asbab.ts getAsbab answers it: the ayah's ids
 *  (shared/asbab.ts, the same in the build and the app) that the build's Worker showed, in their order. */
export async function asbabFrom(sura: number, aya: number, lang: string, manifest: Pick<OfflineManifest, 'asbab'> | null, row: (id: string, lang: string) => Promise<HadithRow | null>): Promise<{ ayah: string; items: HadithPairJson[] } | null> {
  const ids = asbabIds(sura, aya)
  const items: HadithPairJson[] = []
  for (const id of ids) {
    const pair = await asbabPairFrom(id, lang, manifest?.asbab?.[id], row)
    if (pair) items.push(pair)
    else if (manifest?.asbab?.[id]) return null
  }
  return { ayah: `quran:${sura}:${aya}`, items }
}

/** The Riyadh date (UTC+3, no daylight saving) of an instant, as the Worker's riyadhDay. */
export const riyadhDayOf = (at: number) => new Date(at + 3 * 3600_000).toISOString().slice(0, 10)

/** One day of GET /api/today/days (worker/src/hadith.ts): the hadith in brief, HadeethEnc's row in the language beside it. */
export type DayBrief = { day: string; hadith: { id: string; text: string; grade: string | null; attribution: string | null; tr?: { lang: string; text: string } } | null }

/** GET /api/today for `day` from the kept widgets' days (B11): the hadith the Worker gives that day, its Arabic text,
 *  grade and attribution as served, and HadeethEnc's text in the reader's language beside it; null when that day is not
 *  there. */
export function todayFromDays(days: readonly DayBrief[] | undefined, day: string, lang: string): { day: string; hadith: HadithPairJson | null } | null {
  const d = days?.find((x) => x.day === day)
  if (!d) return null
  if (!d.hadith) return { day, hadith: null }
  const h = d.hadith
  const ar: HadithRow = { id: h.id, lang: 'ar', text: h.text, grade: h.grade, attribution: h.attribution }
  return { day, hadith: lang !== 'ar' && h.tr?.text && h.tr.lang === lang ? { ar, tr: { id: h.id, lang, text: h.tr.text } } : { ar } }
}

/** The card (1-based) of a Riyadh date by the names' rotation, as worker/src/names-day.ts nameDayIndex: days from the
 *  epoch, mod the cards, never negative. */
export function nameCardOfDay(day: string, epoch: string, cards: number): number {
  const d = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${epoch}T00:00:00Z`)) / 86_400_000)
  return (((d % cards) + cards) % cards) + 1
}

/** GET /api/names/day?day= from a kept GET /api/names/entry/<n> of that day's card (worker/src/names-day.ts nameOfDay
 *  and nameEntry): the same entry, readings and pair as the server sent with it, without its neighbours. */
export function nameDayFromEntry(day: string, entry: Record<string, unknown>): Record<string, unknown> {
  const { prev: _prev, next: _next, ...rest } = entry
  return { day, ...rest }
}

/** The path of a kept read the app rebuilds an answer from (B11), as the Worker's route writes it. */
export const apiPath = (rest: string) => `${API_PREFIX}${rest}`
const API_PREFIX = '/api'
