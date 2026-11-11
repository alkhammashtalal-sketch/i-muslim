// The lessons' ayat and hadiths in the reader's language (add-on 0072-add160 §أ6; CLAUDE.md §1, the first rule: a ready
// human translation first). For each built language, web/src/lessons/langs/<code>.json says, for every ayah and every
// hadith the two lessons show (web/src/lessons/<id>-data.json), which meaning the page shows in that language:
//   ayat[id]   { shown: <code>, src: 'quranenc', key, version, translator, sha: { text, footnotes? } }
//              the meaning the Mushaf reader shows in the language (source ط, the key of shared/langs.ts; or source أ,
//              the Ayat archive, for Bengali and Malay: src 'ksu', no key or version), its row in data/processed
//              (meanings.jsonl, meanings-add60.jsonl, meanings-add158.jsonl), as GET /api/passage/:id?ml= sends it;
//              or { shown: 'en' } where the language has none: Sahih International, as today (a language barrier).
//   hadith[id] { shown: <code>, src: 'hadeethenc', version, sha: { text } }: HadeethEnc's translation of the hadith in
//              the language, whole (its row in data/processed/hadith.jsonl, as GET /api/hadith/:id?lang= sends it);
//              or { shown: 'en' }: no translation in the language, HadeethEnc's English as today (a barrier);
//              or { shown: 'ar' }: none in English either, the Arabic alone as today (a barrier).
//   parts      the excerpts of a hadith's explanation, benefits or word meanings: their meaning stays the reviewed
//              English cut (en) or none (ar) in every language, since cutting a translation is manual (final-1.2
//              decision 13). Barriers too.
//   count      the totals of the above, for the language-barrier audit (scripts/audit/lang-barrier): `human` is shown
//              in the reader's language, every other number is a barrier.
// No text is kept here (CLAUDE.md §7, §3 rule 4): the page asks our server for each text by its id and shows it only
// when it hashes to `sha` (web/src/lessons/reader-lang.js); otherwise the English (or Arabic) of today.
// English (en.json) is written for the audit only: Sahih International and HadeethEnc's English are the lesson's own.
// Held by worker/test/lessons-langs-0072-add160.test.ts.
//
//   node scripts/lessons/langs.mjs        writes web/src/lessons/langs/<code>.json (every built language but Arabic)
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = path.join(ROOT, 'data/processed')
const OUT = path.join(ROOT, 'web/src/lessons/langs')
// «الحج والعمرة خطوة خطوة» (add-on 0072-add160 §ب5): web/src/lessons/hajj-data.json, its hadiths and ayat by the same file
export const LESSON_IDS = ['wudu', 'prayer', 'hajj']
// «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6): the other prayers' own steps and HadeethEnc rows, bundled with the
// prayer lesson; their hadiths are shown in the reader's language by the same file
export const BATCH2 = 'web/src/lessons/prayer/prayers-batch-2.json'
/** The lessons' data and batch 2's set, each { id, d } with d.hadith, d.steps (and d.quran, d.feet where they have them). */
export function lessonSources() {
  const out = LESSON_IDS.map((id) => ({ id, d: JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/lessons/${id}-data.json`), 'utf8')) }))
  const b2 = path.join(ROOT, BATCH2)
  if (fs.existsSync(b2)) out.push({ id: 'prayer-batch-2', d: JSON.parse(fs.readFileSync(b2, 'utf8')) })
  return out
}

const sha16 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16)

/** The built languages of shared/langs.ts with their meanings' kind and QuranEnc key. */
export function registry() {
  const src = fs.readFileSync(path.join(ROOT, 'shared/langs.ts'), 'utf8')
  const out = []
  for (const m of src.matchAll(/\{ code: '([a-z]{2})'[^\n]*?status: '(\w+)'[^\n]*?meanings: (null|'\w+'), quranenc: (null|'\w+')/g))
    out.push({ code: m[1], status: m[2], meanings: m[3] === 'null' ? null : m[3].slice(1, -1), quranenc: m[4] === 'null' ? null : m[4].slice(1, -1) })
  return out
}

/** Every ayah and hadith id the lessons show, every non-hadeeth excerpt (a part), by lesson. */
export function lessonItems() {
  const ayat = new Set(), hadith = new Set(), parts = []
  for (const { id, d } of lessonSources()) {
    for (const q of Object.keys(d.quran ?? {})) ayat.add(q)
    for (const h of Object.keys(d.hadith)) hadith.add(h)
    const walk = (o, where) => {
      if (Array.isArray(o)) return o.forEach((x, i) => walk(x, `${where}[${i}]`))
      if (!o || typeof o !== 'object') return
      const isEx = typeof o.id === 'string' && o.id in d.hadith && ((o.ar && typeof o.ar.sha === 'string') || (o.en && typeof o.en.sha === 'string'))
      if (isEx && (o.field || 'hadeeth') !== 'hadeeth') parts.push({ lesson: id, where, id: o.id, field: o.field, en: !!o.en })
      for (const [k, v] of Object.entries(o)) if (!(isEx && (k === 'ar' || k === 'en'))) walk(v, `${where}.${k}`)
    }
    walk(d.steps, 'steps')
    walk(d.feet ?? {}, 'feet')
  }
  const sortQ = (a, b) => a.localeCompare(b, 'en', { numeric: true })
  return { ayat: [...ayat].sort(sortQ), hadith: [...hadith].sort(sortQ), parts }
}

/** The meanings rows of these ayat, by language (the files load-translations.mjs makes ayah_translations from). */
export function meaningRows(ayat) {
  const want = new Set(ayat)
  const rows = new Map() // `${lang}|quran:S:A` → row
  for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl'])
    for (const line of fs.readFileSync(path.join(PROCESSED, f), 'utf8').split('\n')) {
      if (!line) continue
      const m = line.match(/"sura": ?(\d+), ?"aya": ?(\d+)/)
      if (!m || !want.has(`quran:${m[1]}:${m[2]}`)) continue
      const r = JSON.parse(line)
      rows.set(`${r.lang}|quran:${r.sura}:${r.aya}`, r)
    }
  return rows
}

/** The HadeethEnc rows of these ids, by language (data/processed/hadith.jsonl, read line by line). */
export async function hadithRows(ids) {
  const want = new Set(ids)
  const rows = new Map() // `${lang}|${id}` → row
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(PROCESSED, 'hadith.jsonl'), 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) {
    const m = line.slice(0, 200).match(/"id": ?"(\d+)"/)
    if (!m || !want.has(m[1])) continue
    const r = JSON.parse(line)
    rows.set(`${r.lang}|${r.id}`, r)
  }
  return rows
}

/** One language's file. */
export function langFile(L, items, mrows, hrows, english) {
  const ayat = {}, hadith = {}
  const count = { ayat: { human: 0, en: 0 }, hadith: { human: 0, en: 0, ar: 0 }, parts: { en: 0, ar: 0 } }
  for (const q of items.ayat) {
    const r = L.code === 'en' ? null : mrows.get(`${L.code}|${q}`)
    const ok = r && typeof r.text === 'string' && r.text.trim() && (L.meanings === 'ksu' ? !r.source_key : L.meanings === 'quranenc' && r.source_key === L.quranenc)
    if (L.code === 'en') {
      ayat[q] = { shown: 'en', src: 'ksu' } // Sahih International, the lesson's own (text_en)
      count.ayat.human++
    } else if (ok) {
      ayat[q] = { shown: L.code, src: r.source_key ? 'quranenc' : 'ksu', ...(r.source_key ? { key: r.source_key, version: r.version } : {}), translator: r.translator, sha: { text: sha16(r.text), ...(r.footnotes ? { footnotes: sha16(r.footnotes) } : {}) } }
      count.ayat.human++
    } else {
      ayat[q] = { shown: 'en' }
      count.ayat.en++
    }
  }
  for (const id of items.hadith) {
    const r = hrows.get(`${L.code}|${id}`)
    if (r && typeof r.hadeeth === 'string' && r.hadeeth.trim()) {
      hadith[id] = { shown: L.code, src: 'hadeethenc', version: r.version, sha: { text: sha16(r.hadeeth) } }
      count.hadith.human++
    } else if (english.has(id)) {
      hadith[id] = { shown: 'en' }
      count.hadith.en++
    } else {
      hadith[id] = { shown: 'ar' }
      count.hadith.ar++
    }
  }
  for (const p of items.parts) count.parts[p.en ? 'en' : 'ar']++
  return {
    _generated: { by: 'scripts/lessons/langs.mjs', from: 'data/processed (meanings*.jsonl, hadith.jsonl); web/src/lessons/{wudu,prayer,hajj}-data.json, web/src/lessons/prayer/prayers-batch-2.json', addon: '0072-add160 §أ6' },
    lang: L.code,
    ayat,
    hadith,
    count,
  }
}

async function main() {
  const items = lessonItems()
  const english = new Set()
  for (const { d } of lessonSources()) for (const [h, H] of Object.entries(d.hadith)) if (H.en) english.add(h)
  const mrows = meaningRows(items.ayat)
  const hrows = await hadithRows(items.hadith)
  fs.mkdirSync(OUT, { recursive: true })
  for (const L of registry().filter((x) => x.status === 'built' && x.code !== 'ar')) {
    const f = langFile(L, items, mrows, hrows, english)
    fs.writeFileSync(path.join(OUT, `${L.code}.json`), JSON.stringify(f, null, 1) + '\n')
    console.log(`${L.code}: ayat ${f.count.ayat.human}/${items.ayat.length} (English ${f.count.ayat.en}), hadith ${f.count.hadith.human}/${items.hadith.length} (English ${f.count.hadith.en}, Arabic only ${f.count.hadith.ar}), parts English ${f.count.parts.en}, Arabic only ${f.count.parts.ar}`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
