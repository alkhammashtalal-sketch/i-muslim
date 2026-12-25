// The city names in the reader's language (decision 13, relay/w1/0072-review-queue/decisions-1.3.md): GeoNames'
// alternate names (alternateNamesV2, CC BY 4.0, the same source as the city list), for the cities of
// web/public/geo/cities.json and the app's languages only.
//   curl -o data/raw/staging-1.3/geonames/alternateNamesV2.zip https://download.geonames.org/export/dump/alternateNamesV2.zip
//   node scripts/daily/city-names.mjs --filter   streams the zip (787 MB unzipped) once and keeps our cities' rows in
//                                                our languages: data/raw/staging-1.3/geonames/ours.tsv (outside git)
//   node scripts/daily/city-names.mjs            writes web/public/geo/names/<lang>.json from ours.tsv
// The rule, per city and language: GeoNames' rows labelled with the language's code (GEO_CODES), never one marked
// historic or colloquial or with an end date («to»), and only in the language's own letters (SCRIPT); its preferred
// name first, then its short name, then the first listed (lowest alternateNameId). Arabic keeps today's name (the first
// Arabic-script name of cities15000, cities.json's second field), so nothing an Arabic reader sees changes; and English
// keeps the list's own name (GeoNames' main name is already its English one, and its «en» rows differ mostly in style).
// A name equal to the list's own (cities.json's first field), or differing only in its apostrophe, is not written. Each file: { of, count, names: { "<row index>": name } },
// `of` the first 12 hex digits of the SHA-256 of cities.json's rows without their Arabic names (listId), so the test knows the
// indexes are its rows, and an Arabic name put right does not write these thirty files again.
// Rows are matched to GeoNames ids by name, country and coordinates in data/raw/geonames/cities15000.txt (the file the
// list was built from).
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const CITIES = path.join(ROOT, 'web/public/geo/cities.json')
const C15 = path.join(ROOT, 'data/raw/geonames/cities15000.txt')
const STAGE = path.join(ROOT, 'data/raw/staging-1.3/geonames')
const ZIP = path.join(STAGE, 'alternateNamesV2.zip')
export const OURS = path.join(STAGE, 'ours.tsv')
export const OUT = path.join(ROOT, 'web/public/geo/names')

/** The app's language → GeoNames' codes for it, in order of preference. */
export const GEO_CODES = {
  ur: ['ur'], id: ['id'], ms: ['ms'], tr: ['tr'], fr: ['fr'], es: ['es'], bn: ['bn'], hi: ['hi'], fa: ['fa'], ru: ['ru'],
  zh: ['zh-Hans', 'zh-CN', 'zh'], sw: ['sw'], ha: ['ha'], de: ['de'], ps: ['ps'], uz: ['uz-Cyrl', 'uz'], bs: ['bs'], so: ['so'], am: ['am'],
  yo: ['yo'], tl: ['tl', 'fil'], ta: ['ta'], ml: ['ml'], ku: ['ckb', 'ku'], th: ['th'], vi: ['vi'], ja: ['ja'], pt: ['pt'], it: ['it'], az: ['az'],
}
/** The letters each language is written in here (Uzbek and Central Kurdish as the app writes them: Cyrillic, Arabic). */
const LATIN = /^\p{Script=Latin}$/u
const ARABIC = /^\p{Script=Arabic}$/u
export const SCRIPT = {
  ur: ARABIC, fa: ARABIC, ps: ARABIC, ku: ARABIC, ru: /^\p{Script=Cyrillic}$/u, uz: /^\p{Script=Cyrillic}$/u, bn: /^\p{Script=Bengali}$/u, hi: /^\p{Script=Devanagari}$/u,
  ta: /^\p{Script=Tamil}$/u, ml: /^\p{Script=Malayalam}$/u, th: /^\p{Script=Thai}$/u, am: /^\p{Script=Ethiopic}$/u, zh: /^\p{Script=Han}$/u,
  ja: /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]$/u,
}
export const scriptOf = (lang) => SCRIPT[lang] ?? LATIN
/** Every letter of the name in the language's script, and at least one letter. */
export function inScript(name, lang) {
  const letters = [...name].filter((ch) => /\p{L}/u.test(ch))
  const re = scriptOf(lang)
  return letters.length > 0 && letters.every((ch) => re.test(ch))
}

const apos = (s) => s.replace(/[’‘ʼ`´]/g, "'")
/** What the row indexes stand on: each row's own name, place and country, in their order. */
export const listId = (rows) => crypto.createHash('sha256').update(JSON.stringify(rows.map((r) => [r[0], r[2], r[3], r[4]]))).digest('hex').slice(0, 12)

/** cities.json's rows with their GeoNames id (by name, country and coordinates at 3 decimals in cities15000.txt). */
export function rowsWithIds() {
  const file = JSON.parse(fs.readFileSync(CITIES, 'utf8'))
  const byKey = new Map()
  for (const l of fs.readFileSync(C15, 'utf8').split('\n')) {
    if (!l) continue
    const f = l.split('\t')
    const k = `${f[1]}|${f[8]}|${Number((+(+f[4]).toFixed(4)).toFixed(3))}|${Number((+(+f[5]).toFixed(4)).toFixed(3))}`
    if (!byKey.has(k)) byKey.set(k, Number(f[0]))
  }
  return file.rows.map((r, i) => ({ i, name: r[0], id: byKey.get(`${r[0]}|${r[4]}|${r[2]}|${r[3]}`) ?? null }))
}

/** Names put right by hand, by the list's row: al-Quds, whose name in these three was another word of the source's (the
 *  coordinator, 25 December 2026, item 22). The Urdu and the Kurdish are to be read by a speaker of each. */
export const BY_HAND = { fa: { 594: 'قدس' }, ur: { 594: 'القدس', 1413: 'مشرقی القدس' }, ku: { 594: 'قودس' } }

/** One pass over the zip: our cities' rows in our languages' codes, as GeoNames gives them (outside git). */
async function filter() {
  const ids = new Set(rowsWithIds().map((r) => r.id).filter(Boolean))
  const codes = new Set(Object.values(GEO_CODES).flat())
  const unzip = spawn('unzip', ['-p', ZIP, 'alternateNamesV2.txt'])
  const out = fs.createWriteStream(OURS)
  let n = 0
  let kept = 0
  for await (const line of readline.createInterface({ input: unzip.stdout, crlfDelay: Infinity })) {
    n++
    const f = line.split('\t')
    if (!codes.has(f[2]) || !ids.has(Number(f[1]))) continue
    out.write(line + '\n')
    kept++
  }
  out.end()
  console.log(`${n} rows read, ${kept} kept → ${path.relative(ROOT, OURS)}`)
}

/** The chosen name of each (GeoNames id, language) from ours.tsv. */
export function chooseNames(tsv) {
  const codeRank = new Map()
  for (const [lang, codes] of Object.entries(GEO_CODES))
    codes.forEach((c, k) => {
      if (!codeRank.has(c)) codeRank.set(c, [])
      codeRank.get(c).push([lang, k])
    })
  const best = new Map() // `${id}|${lang}` → { name, rank }
  for (const line of tsv.split('\n')) {
    if (!line) continue
    // alternateNameId, geonameid, isolanguage, alternate name, isPreferredName, isShortName, isColloquial, isHistoric, from, to
    const [altId, id, code, name, pref, short, colloq, hist, , to] = line.split('\t')
    if (colloq === '1' || hist === '1' || (to ?? '').trim() || !name?.trim()) continue
    for (const [lang, k] of codeRank.get(code) ?? []) {
      if (!inScript(name, lang)) continue
      // the language's own code before a fallback code; preferred, then short, then the first listed
      const rank = [k, pref === '1' ? 0 : short === '1' ? 1 : 2, Number(altId)]
      const key = `${id}|${lang}`
      const b = best.get(key)
      if (!b || rank[0] < b.rank[0] || (rank[0] === b.rank[0] && (rank[1] < b.rank[1] || (rank[1] === b.rank[1] && rank[2] < b.rank[2])))) best.set(key, { name: name.trim(), rank })
    }
  }
  return best
}

export function build() {
  const of = listId(JSON.parse(fs.readFileSync(CITIES, 'utf8')).rows)
  const rows = rowsWithIds()
  const best = chooseNames(fs.readFileSync(OURS, 'utf8'))
  const files = {}
  for (const lang of Object.keys(GEO_CODES)) {
    const names = {}
    for (const r of rows) {
      const b = r.id && best.get(`${r.id}|${lang}`)
      const name = BY_HAND[lang]?.[r.i] ?? (b && b.name)
      if (name && apos(name) !== apos(r.name)) names[r.i] = name
    }
    files[lang] = { _about: `GeoNames alternate names (alternateNamesV2, CC BY 4.0, https://www.geonames.org/), the ${lang} name of the cities of cities.json by row index where GeoNames has one that differs from the list's own; scripts/daily/city-names.mjs (decision 13).`, of, count: rows.length, names }
  }
  return { files, unmatched: rows.filter((r) => !r.id).length }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (process.argv.includes('--filter')) await filter()
  else {
    const { files, unmatched } = build()
    fs.mkdirSync(OUT, { recursive: true })
    for (const [lang, f] of Object.entries(files)) fs.writeFileSync(path.join(OUT, `${lang}.json`), JSON.stringify(f) + '\n')
    console.log(`unmatched rows: ${unmatched}`)
    for (const [lang, f] of Object.entries(files)) console.log(`${lang} ${Object.keys(f.names).length} names, ${(fs.statSync(path.join(OUT, `${lang}.json`)).size / 1024).toFixed(0)} KB`)
  }
}
