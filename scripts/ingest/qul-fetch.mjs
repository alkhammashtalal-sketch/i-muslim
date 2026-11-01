// QUL's tajweed text, word split and word-by-word meanings (add-ons 0072-add64 §2, 0072-add65 §4, 0072-add66), fetched
// once into data/sources/qul/ (outside git, CLAUDE.md §7). QUL's «Download json» asks for an account; its own open API (the
// routes in https://github.com/TarteelAI/quranic-universal-library/blob/main/config/routes.rb) answers without one, so
// this reads that, as add64 §2(3) says («وإن وُجد تحميل لا يحتاج حسابًا … فاستعمله»).
//
//   node scripts/ingest/qul-fetch.mjs            # all 114 suras, the languages below; skips files already here
//
// Per sura: data/sources/qul/verses/<sura>.json (text_qpc_hafs_tajweed, text_uthmani_tajweed, each word's text_qpc_hafs and
// its English meaning) and data/sources/qul/wbw/<lang>/<sura>.json (each word's meaning in that language). At most two
// requests a second; it stops at the first error. Nothing is changed: the answers are kept as they came.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** data/sources/qul of the main checkout (a git worktree shares it), else of this one. */
function rawDir() {
  try {
    const common = execFileSync('git', ['-C', ROOT, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    return path.join(path.dirname(common), 'data/sources/qul')
  } catch {
    return path.join(ROOT, 'data/sources/qul')
  }
}
const RAW = rawDir()
const API = 'https://qul.tarteel.ai/api/v1'
/** The interface languages with a QUL word-by-word meaning (none for ar, ms, es; read 1 November). */
export const WBW_LANGS = ['en', 'ur', 'bn', 'fr', 'id', 'tr', 'hi']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// curl, as the plain HTTP clients of node and python are refused (403) by the site's firewall.
const get = (url) => JSON.parse(execFileSync('curl', ['-sSf', '-m', '120', '-A', 'i-muslim-ingest/1.0', url], { encoding: 'utf8', maxBuffer: 64 << 20 }))

async function fetchSura(sura, file, url) {
  if (fs.existsSync(file)) return false
  const all = []
  for (let page = 1; ; page++) {
    const d = get(`${url}&page=${page}`)
    all.push(...d.verses)
    await sleep(500)
    if (!d.pagination?.next_page) break
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify({ sura, fetched: new Date().toISOString(), url, verses: all }))
  return true
}

async function main() {
  let n = 0
  for (let s = 1; s <= 114; s++) {
    const base = `${API}/chapters/${s}/verses?per_page=286&words=true`
    if (await fetchSura(s, path.join(RAW, 'verses', `${s}.json`), `${base}&fields=text_qpc_hafs_tajweed,text_uthmani_tajweed,text_qpc_hafs&word_fields=text_qpc_hafs,location&word_translation_language=en`)) n++
    for (const lang of WBW_LANGS.filter((l) => l !== 'en'))
      if (await fetchSura(s, path.join(RAW, 'wbw', lang, `${s}.json`), `${base}&word_fields=location&word_translation_language=${lang}`)) n++
    process.stdout.write(`\r${s}/114 (${n} fetched)`)
  }
  process.stdout.write('\n')
  writeManifest()
}

/** manifest.json: each file's SHA-256, the URL it came from and when (add-on 0072-add70 §1). */
export function writeManifest() {
  const files = []
  const walk = (d) => {
    for (const f of fs.readdirSync(d).sort()) {
      const p = path.join(d, f)
      if (fs.statSync(p).isDirectory()) walk(p)
      else if (f.endsWith('.json') && f !== 'manifest.json') {
        const buf = fs.readFileSync(p)
        const j = JSON.parse(buf.toString('utf8'))
        files.push({ file: path.relative(RAW, p), sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length, url: j.url, fetched: j.fetched })
      }
    }
  }
  walk(RAW)
  fs.writeFileSync(
    path.join(RAW, 'manifest.json'),
    JSON.stringify({ about: 'QUL data fetched by scripts/ingest/qul-fetch.mjs from QUL\'s open API (no account), each answer kept as it came. Outside git (CLAUDE.md §7). Licence: QUL FAQ, accepted by Talal (add-on 0072-add64 §2).', files }, null, 1) + '\n',
  )
  console.log(`manifest: ${files.length} files`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--manifest')) writeManifest()
  else await main()
}
