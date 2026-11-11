// «المسلم الجديد»'s texts (add-on 0072-add160 §ج2; web/src/starter/new-muslim/path.json): every ayah and hadith a step
// names by id, copied from data/processed as it is, letter for letter (CLAUDE.md §3 rule 4), into
//   web/src/starter/new-muslim/texts/base.json   the ayat (quran.jsonl: text, its reference and link, al-Muyassar and
//                                                 Sahih International) and the hadiths' Arabic rows (hadith.jsonl: text,
//                                                 grade, attribution, version, link)
//   web/src/starter/new-muslim/texts/<code>.json  for every built language but Arabic: each ayah's meaning in the
//                                                 language as the Mushaf reader shows it (scripts/lessons/langs.mjs's
//                                                 rule: QuranEnc's key of shared/langs.ts, or the Ayat archive for
//                                                 Bengali and Malay), none where the language has none (the page shows
//                                                 Sahih International); each hadith's HadeethEnc row in the language,
//                                                 else its English row (lang 'en'), whole.
// Nothing is written by hand: worker/test/new-muslim-1.3.test.ts checks every text against the rows byte for byte,
// and that every hadith is sahih or hasan in its Arabic row.
//
//   node scripts/new-muslim/build-texts.mjs
import fs from 'node:fs'
import path from 'node:path'
import { hadithRows, meaningRows, registry } from '../lessons/langs.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DIR = path.join(ROOT, 'web/src/starter/new-muslim')
const OUT = path.join(DIR, 'texts')
const PATH = JSON.parse(fs.readFileSync(path.join(DIR, 'path.json'), 'utf8'))

export const hadithUrl = (id, lang) => `https://hadeethenc.com/${lang}/browse/hadith/${id}`

/** The ids the steps name, in their order: ayat ('quran:S:A') and hadiths (HadeethEnc ids). */
export function ids(path = PATH) {
  const ayat = [], hadith = []
  for (const s of path.steps)
    for (const t of s.texts) {
      if (t.startsWith('quran:')) ayat.includes(t) || ayat.push(t)
      else if (t.startsWith('hadith:')) hadith.includes(t.slice(7)) || hadith.push(t.slice(7))
      else throw new Error(`unknown text id ${t}`)
    }
  return { ayat, hadith }
}

function quranRows(want) {
  const rows = new Map()
  for (const line of fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!line) continue
    const r = JSON.parse(line)
    if (want.includes(r.id)) rows.set(r.id, r)
  }
  return rows
}

const hadithOf = (r) => ({ lang: r.lang, text: r.hadeeth, grade: r.grade, attribution: r.attribution, version: r.version, url: hadithUrl(r.id, r.lang) })

async function main() {
  const { ayat, hadith } = ids()
  const q = quranRows(ayat)
  const h = await hadithRows(hadith)
  const m = meaningRows(ayat)
  const base = {
    _generated: { by: 'scripts/new-muslim/build-texts.mjs', from: 'data/processed/quran.jsonl, hadith.jsonl', addon: '0072-add160 §ج2' },
    ayat: {},
    hadith: {},
  }
  for (const id of ayat) {
    const r = q.get(id)
    if (!r) throw new Error(`no row for ${id}`)
    base.ayat[id] = { sura: r.sura, aya: r.aya, sura_name: r.sura_name, ref: r.ref, url: r.url, text: r.text, text_en: r.text_en, muyassar: r.muyassar }
  }
  for (const id of hadith) {
    const r = h.get(`ar|${id}`)
    if (!r) throw new Error(`no Arabic row for hadith ${id}`)
    base.hadith[id] = { id, ...hadithOf(r) }
  }
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, 'base.json'), JSON.stringify(base, null, 1) + '\n')
  for (const L of registry().filter((x) => x.status === 'built' && x.code !== 'ar')) {
    const file = { lang: L.code, ayat: {}, hadith: {} }
    let human = 0
    for (const id of ayat) {
      const r = L.code === 'en' ? null : m.get(`${L.code}|${id}`)
      const ok = r && typeof r.text === 'string' && r.text.trim() && (L.meanings === 'ksu' ? !r.source_key : L.meanings === 'quranenc' && r.source_key === L.quranenc)
      if (!ok) continue
      file.ayat[id] = { lang: L.code, text: r.text, translator: r.translator, ...(r.source_key ? { source_key: r.source_key, version: r.version } : {}), ...(r.footnotes ? { footnotes: r.footnotes } : {}) }
      human++
    }
    let own = 0
    for (const id of hadith) {
      const r = h.get(`${L.code}|${id}`) ?? h.get(`en|${id}`)
      if (!r) continue
      if (r.lang === L.code) own++
      file.hadith[id] = hadithOf(r)
    }
    fs.writeFileSync(path.join(OUT, `${L.code}.json`), JSON.stringify(file, null, 1) + '\n')
    console.log(`${L.code}: ayat in the language ${human}/${ayat.length}, hadiths in the language ${own}/${hadith.length}`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
