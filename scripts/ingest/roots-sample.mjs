// The check sheet for search by root (add-on 0072-add148 §1): a sample of the word → root → ayah mapping, to be read
// against «المعجم المفهرس لألفاظ القرآن الكريم» (محمد فؤاد عبد الباقي) in the book itself. Stratified across the
// mushaf: the words that have a root, in the mushaf's order, cut into N equal runs, and the middle word of each run
// (the same sample on every run of the script); then every word recorded as disputed: the ayat whose words the source
// splits differently (`gaps`) and the words the two sources root differently (`two`, with the corpus only).
//
//   node scripts/ingest/roots-sample.mjs --out <file.csv> [--n 300] [--roots web/public/roots/roots.json]
//
// The sheet's last two columns are for the reader of the dictionary: the root it gives, and «يوافق» / «يخالف». A word
// it disagrees on goes into scripts/ingest/roots-decisions.json `exclude` (or `decisions`, with the book's page), and
// the next build leaves it out of roots.json (roots-build.mjs).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ayahOfPlace, ayahOrder, decodePlaces, rootLabel, wordOfPlace } from '../../web/src/quran/mushaf/roots.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** The sample, pure: our mushaf, the roots data, N → rows in the mushaf's order, then the disputed words. */
export function sampleRoots(hafs, data, n = 300) {
  const order = ayahOrder(hafs)
  const words = [] // [place, root]
  for (const [root, enc] of Object.entries(data.roots)) for (const p of decodePlaces(enc)) words.push([p, root])
  words.sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1))
  const row = (p, root, kind, stratum) => {
    const [s, a] = order[ayahOfPlace(p)]
    const w = wordOfPlace(p)
    return { kind, stratum, sura: s, title: hafs.suras[s - 1].title ?? '', aya: a, w, word: hafs.suras[s - 1].ayat[a - 1].words[w - 1], root: root ? rootLabel(root) : '' }
  }
  const rows = []
  const size = words.length / n
  for (let k = 0; k < n && words.length; k++) {
    const i = Math.min(words.length - 1, Math.floor(k * size + size / 2))
    rows.push(row(words[i][0], words[i][1], 'stratified', k + 1))
  }
  const placeOfLoc = (s, a, w) => order.findIndex(([x, y]) => x === s && y === a) * 256 + w
  for (const g of data.gaps ?? []) {
    const [s, a, w] = g.split(':').map(Number)
    rows.push(row(placeOfLoc(s, a, w), null, 'gap', ''))
  }
  for (const [loc, [ra, rb]] of Object.entries(data.two ?? {})) {
    const [s, a, w] = loc.split(':').map(Number)
    rows.push({ ...row(placeOfLoc(s, a, w), null, 'two', ''), root: `${ra ?? '—'} / ${rb ?? '—'}` })
  }
  return rows
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))

function main() {
  const args = process.argv.slice(2)
  const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d)
  const out = opt('--out')
  if (!out) throw new Error('--out <file.csv>')
  const n = Number(opt('--n', 300))
  const data = JSON.parse(fs.readFileSync(path.resolve(ROOT, opt('--roots', 'web/public/roots/roots.json')), 'utf8'))
  const hafs = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/uthmani/hafs.json'), 'utf8'))
  const rows = sampleRoots(hafs, data, n)
  const head = ['n', 'kind', 'stratum', 'sura', 'sura_title', 'aya', 'word_no', 'word', 'root_in_data', 'root_in_mujam', 'verdict', 'page_in_mujam']
  const lines = [head.join(','), ...rows.map((r, i) => [i + 1, r.kind, r.stratum, r.sura, r.title, r.aya, r.w, r.word, r.root, '', '', ''].map(csvCell).join(','))]
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
  fs.writeFileSync(out, '﻿' + lines.join('\n') + '\n')
  const suras = new Set(rows.map((r) => r.sura))
  console.log(JSON.stringify({ out, rows: rows.length, stratified: rows.filter((r) => r.kind === 'stratified').length, gap: rows.filter((r) => r.kind === 'gap').length, two: rows.filter((r) => r.kind === 'two').length, suras: suras.size, roots: new Set(rows.map((r) => r.root).filter(Boolean)).size }))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
