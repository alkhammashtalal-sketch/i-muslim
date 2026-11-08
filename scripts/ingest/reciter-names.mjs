// The reciters' names in the interface languages as mp3quran.net writes them (add-on 0072-add157 §7.1; source و): its
// /reciters?language=<x> lists, one per language it has, read from data/raw/recitation/reciters-<x>.json (fetched once
// and kept, as scripts/ingest/recitation-timing.mjs keeps Arabic and English), into web/src/config/reciter-names.json by
// each reciter's read id (web/src/config/recitation.json). Never our own spelling: a language mp3quran does not list
// shows the English name, and Pashto and Central Kurdish (Arabic script) the Arabic one (web/src/quran/recitation.ts).
// Add-on 0072-add158 §1.6 (Talal, 8 November): in a language with no mp3quran list, the name in that language's letters
// where QuranEnc or HadeethEnc publishes it, else in Latin letters as mp3quran's English list writes it. For Hindi,
// Uzbek, Amharic, Tamil and Japanese neither publishes any of the 86 reciters (QuranEnc's /translations/list names its
// translators, HadeethEnc its narrators: no reciter's full name in either, checked 8 November 2026), so each takes
// mp3quran's English name (reciters-eng.json), as the app showed it before; written here so the choice is recorded.
//   node scripts/ingest/reciter-names.mjs [--fetch]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const RAW = path.join(ROOT, 'data/raw/recitation')
const API = 'https://www.mp3quran.net/api/v3'
// mp3quran's language codes → the app's
const LANGS = { fr: 'fr', ru: 'ru', de: 'de', es: 'es', tr: 'tr', cn: 'zh', th: 'th', ur: 'ur', bn: 'bn', bs: 'bs', fa: 'fa', ml: 'ml', tl: 'tl', id: 'id', pt: 'pt', ha: 'ha', sw: 'sw' }
const ARABIC_SCRIPT = ['ps', 'ku']
const LATIN_AS_ENGLISH = ['hi', 'uz', 'am', 'ta', 'ja']

if (process.argv.includes('--fetch'))
  for (const l of Object.keys(LANGS)) {
    const r = await fetch(`${API}/reciters?language=${l}`)
    if (!r.ok) throw new Error(`${l}: HTTP ${r.status}`)
    fs.writeFileSync(path.join(RAW, `reciters-${l}.json`), await r.text())
  }
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const ar = read(path.join(RAW, 'reciters-ar.json')).reciters
const reciterOf = new Map(ar.flatMap((x) => x.moshaf.map((m) => [m.id, x.id])))
const rec = read(path.join(ROOT, 'web/src/config/recitation.json')).reciters
const names = {}
for (const [mp, app] of Object.entries(LANGS)) {
  const list = new Map(read(path.join(RAW, `reciters-${mp}.json`)).reciters.map((x) => [x.id, x.name.trim()]))
  for (const r of rec) {
    const n = list.get(reciterOf.get(r.read))
    if (n) (names[app] ??= {})[r.read] = n
  }
}
for (const l of ARABIC_SCRIPT) names[l] = Object.fromEntries(rec.map((r) => [r.read, r.name.ar]))
const eng = new Map(read(path.join(RAW, 'reciters-eng.json')).reciters.map((x) => [x.id, x.name.trim()]))
for (const l of LATIN_AS_ENGLISH) names[l] = Object.fromEntries(rec.map((r) => [r.read, eng.get(reciterOf.get(r.read)) ?? r.name.en]))
fs.writeFileSync(path.join(ROOT, 'web/src/config/reciter-names.json'), JSON.stringify({ _about: 'scripts/ingest/reciter-names.mjs: the reciters’ names as mp3quran.net writes them in each language (/reciters?language=), by read id. Pashto and Central Kurdish: the Arabic name (mp3quran’s own). Hindi, Uzbek, Amharic, Tamil and Japanese: mp3quran’s English name, in Latin letters (add-on 0072-add158 §1.6: no list of theirs, and neither QuranEnc nor HadeethEnc publishes these names).', names }, null, 1) + '\n')
console.log(Object.entries(names).map(([l, v]) => `${l} ${Object.keys(v).length}`).join(', '))
