// The app's offline copy (reply 0033 §ب3), made at `npm run build:native` into dist/offline/ (never committed:
// CLAUDE.md §7 «لا نصوص المصادر كاملة في المستودع»; web/dist and ios/App/App/public are ignored by git).
//
// Nothing is typed here: a D1-shaped SQLite database is built from the repository's migrations and data/processed
// exactly as the tests build it (worker/test/d1-sqlite.ts, plus data/processed/hadith.sql as scripts/index loads it),
// and the Worker's own functions answer each read: listSuras, getQuarters, getSura, getPassage (al-Saadi left out),
// handleAdhkar, handleToolHadith and getAsbab («سبب النزول», reply 0036 §أ); suraMeaningEntries measures each content
// language's download for the manifest (its size only). web/src/native/offline-data.ts rebuilds the responses from these
// files, and worker/test/native-device.test.ts holds the rebuilt responses equal to the Worker's.
//
//   cd web && node scripts/native-offline.mjs [outDir]      (run by npm run build:native after vite build)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Env } from '../../worker/src/index'
import { ADHKAR_CATEGORIES, ADHKAR_TRANSLATIONS, handleAdhkar, handleToolHadith } from '../../worker/src/adhkar'
import { getAsbab } from '../../worker/src/asbab'
import { getBook, listBooks } from '../../worker/src/library'
import { nameEntry, namesList } from '../../worker/src/names-day'
import { HADITH_LANGS } from '../../worker/src/hadith'
import { ASBAB_ALL_IDS, ASBAB_INDEX } from '../../shared/asbab'
import starterPath from '../src/config/starter-path.json'
import { MEANING_LANGS, suraMeaningEntries } from '../../worker/src/meaning'
import { getPassage } from '../../worker/src/passage'
import { getQuarters } from '../../worker/src/quarters'
import { getSura, listSuras } from '../../worker/src/reader'
import { buildDb } from '../../worker/test/d1-sqlite'
import names from '../../data/names.json'
import namesDaily from '../../data/names-daily.json'
import tasbih from '../../data/tasbih-after-prayer.json'
import { reminderHadithIds } from '../src/native/reminders'
import { occasionHadithIds } from '../src/native/occasions'
import type { BundledAyah, BundledSura, OfflineManifest } from '../src/native/offline-data'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** The adhkar and their hadiths go into the app in Arabic and in every language the Worker translates them into
 * (worker/src/adhkar.ts); the manifest lists them and the app answers from them (web/src/native/offline.ts). */
export const ADHKAR_LANGS: readonly string[] = ['ar', ...ADHKAR_TRANSLATIONS]
const PROCESSED = path.join(ROOT, 'data/processed')

/** The hadiths the names (their Sunnah evidence), the tasbih («بعد الصلاة» and its words), the optional reminders'
 *  page and the calendar's seasons' page read by id. */
export function toolHadithIds(): string[] {
  const ids = new Set<string>()
  for (const n of names.names as { sunnah?: { id: string } }[]) if (n.sunnah) ids.add(n.sunnah.id)
  ids.add(String(tasbih.id))
  for (const w of tasbih.words as { id: string | number }[]) ids.add(String(w.id))
  // The lock screen's other narration of the tasbih (add-on 0072-add19 §3, hadith 6259), read by the tasbih page too.
  if ((tasbih as { alt?: { id: string | number } }).alt) ids.add(String((tasbih as { alt: { id: string | number } }).alt.id))
  // The optional reminders' hadiths (add-on 0072-add30 §5), which their page reads by id.
  for (const id of reminderHadithIds()) ids.add(id)
  // The calendar's seasons' hadiths (add-on 0072-add160 §ب10), which their page reads by id.
  for (const id of occasionHadithIds()) ids.add(id)
  return [...ids].sort((a, b) => Number(a) - Number(b))
}

/** «بلا إنترنت» (B11 of 1.3): the reads the app's own screens make by fixed ids, which the app reads once in the
 *  reader's languages with a connection and keeps (web/src/native/offline.ts ensureKept), `{lang}` for the language:
 *  the hadith pages of «أذكار المواقف» (data/mawaqif.json), the calendar's occasions (data/calendar-events.json), the
 *  lessons (web/src/lessons/*-data.json, their texts cut from these rows) and the reminders' pages, but those of «سبب
 *  النزول» (in the app already); the hadiths of the names' cards (data/names-daily.json) not in the app; and the
 *  stories of the starting path's steps (web/src/config/starter-path.json). */
export function warmPaths(): string[] {
  const ids = new Set<string>()
  const grab = (rel: string, key: string) => {
    for (const m of fs.readFileSync(path.join(ROOT, rel), 'utf8').matchAll(new RegExp(`"${key}"\\s*:\\s*"?(\\d{1,7})"?`, 'g'))) ids.add(m[1])
  }
  grab('data/mawaqif.json', 'hadith')
  grab('data/calendar-events.json', 'hadith_id')
  for (const f of fs.readdirSync(path.join(ROOT, 'web/src/lessons')).filter((f) => /-data\.json$/.test(f))) {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons', f), 'utf8')) as { hadith?: Record<string, unknown> }
    for (const id of Object.keys(d.hadith ?? {})) if (/^\d{1,7}$/.test(id)) ids.add(id)
  }
  for (const id of reminderHadithIds()) ids.add(id)
  for (const id of ASBAB_ALL_IDS) ids.delete(id)
  const steps = (starterPath.steps as { id: string }[]).map((s) => s.id)
  // The names' cards read their evidence and duas from HadeethEnc by id (/api/adhkar/hadith), beside those in the app.
  const tools = new Set(toolHadithIds())
  const nameIds = new Set<string>()
  for (const e of namesDaily.entries as { hadith?: string | null; duas?: { kind: string; id: string }[] }[]) {
    if (e.hadith) nameIds.add(String(e.hadith))
    for (const x of e.duas ?? []) if (x.kind === 'hadith') nameIds.add(String(x.id))
  }
  return [
    ...[...ids].sort((a, b) => Number(a) - Number(b)).map((id) => `/api/hadith/${id}?lang={lang}`),
    ...[...nameIds].filter((id) => !tools.has(id)).sort((a, b) => Number(a) - Number(b)).map((id) => `/api/adhkar/hadith/${id}?lang={lang}`),
    ...steps.map((s) => `/api/starter/${s}/stories?lang={lang}`),
  ]
}

/** The D1-shaped database: passages and suras (buildDb), then HadeethEnc's rows and categories, then the meanings'
 *  translations as D1 is loaded with them (scripts/index/load-translations.mjs), only to measure their downloads. */
export function offlineDb(): Env {
  for (const f of ['quran.jsonl', 'hadith.sql', 'ayah_translations.sql']) {
    if (!fs.existsSync(path.join(PROCESSED, f))) throw new Error(`data/processed/${f} is missing: the app's offline copy is made from it (scripts/ingest, scripts/index)`)
  }
  const d1 = buildDb()
  d1.db.exec(fs.readFileSync(path.join(PROCESSED, 'hadith.sql'), 'utf8'))
  d1.db.exec(fs.readFileSync(path.join(PROCESSED, 'ayah_translations.sql'), 'utf8'))
  // QuranEnc's 28 other languages (add-on 0072-add60 §7), as D1 on next is loaded with them (load-translations --add60):
  // data/served-langs.json offers them, so the app's sizes must have them too.
  const add60 = path.join(PROCESSED, 'ayah_translations-add60.sql')
  if (!fs.existsSync(add60)) throw new Error('data/processed/ayah_translations-add60.sql is missing: node scripts/ingest/quranenc-build.mjs && node scripts/index/load-translations.mjs --add60')
  d1.db.exec(fs.readFileSync(add60, 'utf8'))
  // Russian and Italian (add-on 0072-add158 §1.6), as next is loaded with them (load-translations --add158).
  const add158 = path.join(PROCESSED, 'ayah_translations-add158.sql')
  if (!fs.existsSync(add158)) throw new Error('data/processed/ayah_translations-add158.sql is missing: node scripts/ingest/quranenc-build.mjs && node scripts/index/load-translations.mjs --add158')
  d1.db.exec(fs.readFileSync(add158, 'utf8'))
  return { DB: d1 } as unknown as Env
}

/** Each content language's download in bytes: its 114 GET /api/meanings/:lang/:n answers as the Worker gives them
 *  (suraMeaningEntries, as JSON), which the app keeps as they are (reply 0037 §3.6: the size it shows, and whether it
 *  asks first). Nothing of the translations themselves goes into the app; a language with no rows is left out. */
export async function meaningSizes(env: Env, langs: readonly string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const lang of langs) {
    let bytes = 0
    for (let n = 1; n <= 114; n++) {
      const m = await suraMeaningEntries(env, n, lang)
      if (m) bytes += Buffer.byteLength(JSON.stringify(m))
    }
    if (bytes) out[lang] = bytes
  }
  return out
}

/** One sura as the app carries it, from getSura (with English) and getPassage for each ayah. */
export async function bundledSura(env: Env, n: number, ayatCount: number): Promise<BundledSura> {
  const s = await getSura(env, n, true)
  if (!s) throw new Error(`sura ${n} is missing`)
  const ayat: BundledAyah[] = []
  for (const a of s.ayat) {
    const p = await getPassage(env, a.id)
    if (!p?.ayah) throw new Error(`${a.id} is missing`)
    const muyassar = p.tafsir?.find((t) => t.key === 'muyassar')?.text
    ayat.push({
      aya: a.aya,
      id: a.id,
      text: a.text,
      page: a.page,
      ...(a.text_en != null ? { text_en: a.text_en } : {}),
      ref: p.ref,
      url: p.url,
      ...(p.ayah.urlEn ? { url_en: p.ayah.urlEn } : {}),
      ...(muyassar ? { muyassar } : {}),
    })
  }
  return { n: s.n, name: s.name, ayatCount, basmala: s.basmala, ayat }
}

/** «سبب النزول» (reply 0036 §أ): for every ayah shared/asbab.ts lists and every language the Worker serves hadiths in,
 *  the rows getAsbab returns, one file per row (asbab/<id>.<lang>.json, as /api/hadith/:id returns each), and for the
 *  manifest each id with the languages of its rows, Arabic first. The app rebuilds both routes from them. */
export async function asbabFiles(env: Env): Promise<{ files: Map<string, string>; langs: Record<string, string[]> }> {
  const files = new Map<string, string>()
  const langs = new Map<string, Set<string>>()
  for (const key of Object.keys(ASBAB_INDEX)) {
    const [s, a] = key.split(':').slice(1).map(Number)
    for (const lang of HADITH_LANGS) {
      for (const it of (await getAsbab(env, s, a, lang)).items) {
        const id = it.ar.id
        files.set(`asbab/${id}.ar.json`, JSON.stringify(it.ar))
        if (!langs.has(id)) langs.set(id, new Set(['ar']))
        if (it.tr) {
          files.set(`asbab/${id}.${it.tr.lang}.json`, JSON.stringify(it.tr))
          langs.get(id)!.add(it.tr.lang)
        }
      }
    }
  }
  const ids = [...langs.keys()].sort((x, y) => Number(x) - Number(y))
  return { files, langs: Object.fromEntries(ids.map((id) => [id, ['ar', ...[...langs.get(id)!].filter((l) => l !== 'ar').sort()]])) }
}

const body = async (r: Response | null) => (r && r.status === 200 ? await r.text() : null)

export async function generate(out: string, log: (s: string) => void = console.log): Promise<OfflineManifest> {
  const t0 = Date.now()
  const env = offlineDb()
  log(`offline: database ready in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  fs.rmSync(out, { recursive: true, force: true })
  for (const d of ['sura', 'adhkar', 'hadith', 'asbab', 'book', 'names/entry']) fs.mkdirSync(path.join(out, d), { recursive: true })
  const write = (rel: string, text: string) => fs.writeFileSync(path.join(out, rel), text)

  const suras = await listSuras(env)
  if (suras.length !== 114) throw new Error(`${suras.length} suras, not 114`)
  write('suras.json', JSON.stringify(suras))
  write('quarters.json', JSON.stringify(await getQuarters(env)))
  for (const s of suras) write(`sura/${s.n}.json`, JSON.stringify(await bundledSura(env, s.n, s.ayat)))
  // The aqeedah books (B11 of 1.3): their list and each book's chapters, as /api/books and /api/book/:key return them.
  const books = await listBooks(env)
  write('books.json', JSON.stringify(books))
  for (const b of books) {
    const book = await getBook(env, b.key)
    if (!book) throw new Error(`book ${b.key} is missing`)
    write(`book/${b.key}.json`, JSON.stringify(book))
  }

  const cats: string[] = []
  for (const c of ADHKAR_CATEGORIES) {
    for (const lang of ADHKAR_LANGS) {
      const u = new URL(`https://app.local/api/adhkar/${c.id}?lang=${lang}`)
      const b = await body(await handleAdhkar(new Request(u), env, u))
      if (!b) throw new Error(`adhkar ${c.id} ${lang}: no answer`)
      write(`adhkar/${c.id}.${lang}.json`, b)
    }
    cats.push(c.id)
  }
  const hadiths: string[] = []
  for (const id of toolHadithIds()) {
    let ok = true
    for (const lang of ADHKAR_LANGS) {
      const u = new URL(`https://app.local/api/adhkar/hadith/${id}?lang=${lang}`)
      const b = await body(await handleToolHadith(new Request(u), env, u))
      if (!b) {
        ok = false
        break
      }
      write(`hadith/${id}.${lang}.json`, b)
    }
    if (ok) hadiths.push(id)
    else log(`offline: hadith ${id} is not served (not sahih or hasan, or missing): left out`)
  }
  const asbab = await asbabFiles(env)
  let asbabBytes = 0
  for (const [rel, text] of asbab.files) {
    write(rel, text)
    asbabBytes += Buffer.byteLength(text)
  }
  const meanings = await meaningSizes(env, MEANING_LANGS)
  const manifest: OfflineManifest = { built: new Date().toISOString(), suras: suras.length, adhkar: { categories: cats, langs: [...ADHKAR_LANGS] }, hadiths, langs: [...ADHKAR_LANGS], asbab: asbab.langs, meanings, names: { epoch: namesDaily.epoch, cards: namesDaily.cards }, warm: warmPaths() }
  write('manifest.json', JSON.stringify(manifest))
  const largest = Object.entries(meanings).sort((a, b) => b[1] - a[1])[0]
  // The names' cards and their list (B11), as the Worker returns them with the readings switched off: the readings
  // reach the app from the server alone (web/src/v2/daily/names/name-day-api.ts), and are kept there once read.
  const off = { NAMES_READINGS: 'off', NAMES_ENRICHED: 'off' } as unknown as Env
  write('names/list.json', JSON.stringify(namesList(off)))
  for (let n = 1; n <= namesDaily.cards; n++) {
    const e = nameEntry(off, n)
    if (!e) throw new Error(`name card ${n} is missing`)
    write(`names/entry/${n}.json`, JSON.stringify(e))
  }
  log(`offline: ${books.length} aqeedah books, ${namesDaily.cards} name cards, ${manifest.warm?.length ?? 0} reads kept once online`)
  log(`offline: ${suras.length} suras, ${cats.length} adhkar categories × ${ADHKAR_LANGS.length} languages, ${hadiths.length} hadiths, in ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  log(`offline: «سبب النزول» ${Object.keys(asbab.langs).length} hadiths, ${asbab.files.size} rows, ${(asbabBytes / 1024).toFixed(1)} KB`)
  log(`offline: meanings sizes for ${Object.keys(meanings).length} languages${largest ? `, the largest ${largest[0]} ${(largest[1] / 1e6).toFixed(1)} MB` : ''}`)
  return manifest
}
