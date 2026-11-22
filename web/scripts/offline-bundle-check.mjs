// A native build must carry its offline home content (add-on 0072-add236 §2): the qudsi card's files and «حديث اليوم»'s
// Arabic file. Both are generated from data/processed (scripts/ingest/qudsi-bundle.mjs, hadith-day-bundle.mjs, `--if-data`,
// which skip quietly where the data is absent): a native build without them would put cards that need the server in the
// app, so this FAILS LOUDLY instead of letting the card fall back silently. Run after `vite build --mode native`.
//   node scripts/offline-bundle-check.mjs [dist]
// Needs data/processed (the main checkout's: DATA_DIR=/path/to/i-muslim/data when building from another worktree).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(web, process.argv[2] ?? 'dist')
const bad = []
const json = (rel) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dist, rel), 'utf8'))
  } catch {
    return null
  }
}
const q = json('qudsi/ar.json')
if (!q || q.items?.length !== q.m || !q.m) bad.push('qudsi/ar.json is missing or does not hold all its items')
const h = json('hadith-day/ar.json')
if (!h || !h.n || Object.keys(h.items ?? {}).length < h.n - (h.exclude?.length ?? 0) - 5) bad.push('hadith-day/ar.json is missing or does not hold the day hadiths')
if (h && !Array.isArray(h.langs)) bad.push('hadith-day/ar.json has no `langs` (the languages with a day file): regenerate it with scripts/ingest/hadith-day-bundle.mjs')
const dayDir = path.join(dist, 'hadith-day')
const extra = fs.existsSync(dayDir) ? fs.readdirSync(dayDir).filter((f) => f !== 'ar.json') : []
if (extra.length) bad.push(`hadith-day language files must not ship in the app (they come with the language packs): ${extra.slice(0, 5).join(', ')}`)
// al-Fatiha's recitation in «علّمني الصلاة» (go.md 18:02, add236 §2): mp3quran's file in the app, so it plays offline
const fatiha = path.join(dist, 'lessons/fatiha/abdulrahman-sudais-r1-001.mp3')
if (!fs.existsSync(fatiha) || fs.statSync(fatiha).size < 100_000) bad.push('lessons/fatiha/abdulrahman-sudais-r1-001.mp3 is missing or truncated (web/public/lessons/fatiha)')
if (bad.length) {
  console.error(`offline-bundle-check FAILED in ${dist}:\n - ${bad.join('\n - ')}\nGenerate them: DATA_DIR=<main checkout>/data node ../scripts/ingest/qudsi-bundle.mjs && node ../scripts/ingest/hadith-day-bundle.mjs, then build again.`)
  process.exit(1)
}
console.log(`offline-bundle-check ok: qudsi ${q.m} items, hadith-day ${Object.keys(h.items).length} Arabic rows, no language file in the app, al-Fatiha's audio in the app`)
