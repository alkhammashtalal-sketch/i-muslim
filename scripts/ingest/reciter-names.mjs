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
// Uzbek since decision 14 (decisions-1.3, 12 November): mp3quran's Russian (Cyrillic) name where it has one.
//   node scripts/ingest/reciter-names.mjs [--fetch]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARABIC_LETTERS, cleanName, isCyrillicName, isName, sameArabicName } from './reciter-name-rule.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const RAW = path.join(ROOT, 'data/raw/recitation')
const API = 'https://www.mp3quran.net/api/v3'
// mp3quran's language codes → the app's
const LANGS = { fr: 'fr', ru: 'ru', de: 'de', es: 'es', tr: 'tr', cn: 'zh', th: 'th', ur: 'ur', bn: 'bn', bs: 'bs', fa: 'fa', ml: 'ml', tl: 'tl', id: 'id', pt: 'pt', ha: 'ha', sw: 'sw' }
const ARABIC_SCRIPT = ['ps', 'ku']
const LATIN_AS_ENGLISH = ['hi', 'am', 'ta', 'ja']
// Uzbek (decision 14, relay/w1/0072-review-queue/decisions-1.3.md): the app writes Uzbek in Cyrillic, and mp3quran has
// no Uzbek list, so each reciter takes the name mp3quran's Russian list writes in Cyrillic where it has one: a name in
// Cyrillic letters (one stray Latin letter as mp3quran typed it is kept), not a list of keywords (two of its Russian
// rows are «Коран,Аудио,Библиотека,MP3,…»); else mp3quran's English name, as before.
const CYRILLIC_FROM_RUSSIAN = ['uz']

if (process.argv.includes('--fetch'))
  for (const l of Object.keys(LANGS)) {
    const r = await fetch(`${API}/reciters?language=${l}`)
    if (!r.ok) throw new Error(`${l}: HTTP ${r.status}`)
    fs.writeFileSync(path.join(RAW, `reciters-${l}.json`), await r.text())
  }
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
// The reciters added in 1.3 (web/src/config/recitation-more.json, add-on 0072-add160 §ب3) take their names from the
// lists read with them (data/sources/mp3quran/reciters-1.3/, scripts/ingest/recitation-more-fetch.mjs); those of
// recitation.json keep the lists they were written from, so no name already shown changes.
const SRC = path.join(ROOT, 'data/sources/mp3quran/reciters-1.3')
const cache = new Map()
const lists = (dir, mp) => {
  const k = `${dir}:${mp}`
  if (!cache.has(k)) cache.set(k, new Map(read(path.join(dir, `reciters-${mp}.json`)).reciters.map((x) => [x.id, cleanName(x.name)])))
  return cache.get(k)
}
const reciterOfIn = (dir) => new Map(read(path.join(dir, 'reciters-ar.json')).reciters.flatMap((x) => x.moshaf.map((m) => [m.id, x.id])))
const rec = read(path.join(ROOT, 'web/src/config/recitation.json')).reciters.map((r) => ({ ...r, dir: RAW }))
const moreFile = path.join(ROOT, 'web/src/config/recitation-more.json')
if (fs.existsSync(moreFile)) rec.push(...read(moreFile).reciters.map((r) => ({ ...r, dir: SRC })))
const reciterOf = new Map([RAW, ...(rec.some((r) => r.dir === SRC) ? [SRC] : [])].map((d) => [d, reciterOfIn(d)]))
const nameIn = (r, mp) => lists(r.dir, mp).get(reciterOf.get(r.dir).get(r.read))
const english = (r) => cleanName(nameIn(r, 'eng') ?? r.name.en)
const names = {}
const left = []
for (const [mp, app] of Object.entries(LANGS))
  for (const r of rec) {
    const n = nameIn(r, mp)
    // A row that is not a name (reciter-name-rule.mjs) is left: the Arabic name in Arabic letters, else the English one
    const real = isName(n) && (!ARABIC_LETTERS.includes(app) || sameArabicName(n, r.name.ar))
    if (n) (names[app] ??= {})[r.read] = real ? n : ARABIC_LETTERS.includes(app) ? cleanName(r.name.ar) : english(r)
    if (n && !real) left.push(`${app} ${r.read} «${n}»`)
  }
for (const l of ARABIC_SCRIPT) names[l] = Object.fromEntries(rec.map((r) => [r.read, r.name.ar]))
for (const l of LATIN_AS_ENGLISH) names[l] = Object.fromEntries(rec.map((r) => [r.read, english(r)]))
for (const l of CYRILLIC_FROM_RUSSIAN)
  names[l] = Object.fromEntries(rec.map((r) => [r.read, ((ru) => (isCyrillicName(ru) ? ru : english(r)))(nameIn(r, 'ru'))]))
fs.writeFileSync(path.join(ROOT, 'web/src/config/reciter-names.json'), JSON.stringify({ _about: 'scripts/ingest/reciter-names.mjs: the reciters’ names as mp3quran.net writes them in each language (/reciters?language=), by read id. Pashto and Central Kurdish: the Arabic name (mp3quran’s own). Hindi, Amharic, Tamil and Japanese: mp3quran’s English name, in Latin letters (add-on 0072-add158 §1.6: no list of theirs, and neither QuranEnc nor HadeethEnc publishes these names). Uzbek: mp3quran’s Russian name in Cyrillic where it has one, else its English name (decision 14, decisions-1.3). A row of a list that is not a name (search words, a stray sign, the name’s meaning put into Urdu or Persian) is left for mp3quran’s Arabic name in those two and its English one elsewhere (scripts/ingest/reciter-name-rule.mjs).', names }, null, 1) + '\n')
console.log(Object.entries(names).map(([l, v]) => `${l} ${Object.keys(v).length}`).join(', '))
if (left.length) console.log(`left, not a name: ${left.length}\n${left.join('\n')}`)
