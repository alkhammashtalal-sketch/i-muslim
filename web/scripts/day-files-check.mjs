// «حديث اليوم» in each language is a file of its own on the server (hadith-day/<lang>.json, scripts/ingest/hadith-day-bundle.mjs),
// which the apps keep for reading with no connection. It is outside git, so a build made without data/processed has none, and the
// Worker answers the request with the app's page. Said before a deploy (scripts/deploy.sh), never found by the readers:
//   node web/scripts/day-files-check.mjs <the build's folder>
import fs from 'node:fs'
import path from 'node:path'

const dir = path.join(process.argv[2] ?? 'dist', 'hadith-day')
const read = (name) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf8'))
  } catch {
    return null
  }
}
const ar = read('ar')
const langs = Array.isArray(ar?.langs) ? ar.langs : []
const bad = [...(ar?.v === 1 && Object.keys(ar.items ?? {}).length ? [] : ['ar']), ...langs.filter((l) => {
  const f = read(l)
  return !(f?.v === 1 && f.lang === l && f.seqs?.length && Object.keys(f.tr ?? {}).length)
})]
if (bad.length || !langs.length) {
  console.error(`day-files-check FAILED in ${dir}: ${bad.length ? `no whole file for ${bad.join(', ')}` : 'ar.json names no languages'}`)
  process.exit(1)
}
console.log(`day-files-check ok: Arabic and ${langs.length} languages`)
