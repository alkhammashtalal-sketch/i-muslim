// The hadith of the day outside Arabic (add-on 0072-add177 §2, Talal 15 November 20:44: «لا يرى المستخدم نصًا يتيمًا
// بالعربية في مساره اليومي»): in each language, the day's hadith is chosen only among the day's hadiths (the seqs of
// worker/src/config/hadith-day.json, numbered by scripts/index/load-hadith.mjs) that the reader can understand in that
// language: HadeethEnc's own row in it with the hadith's text (a human translation), or our reviewed «معناه» published
// for it (web/public/sharh/<lang>/<id>.json, method 2, its explanation translated; the hadith's own words are never
// machine translated, CLAUDE.md §1 and §4).
//   node scripts/index/hadith-day-langs.mjs            → worker/src/config/hadith-day-langs.json
//   node scripts/index/hadith-day-langs.mjs --check    → exits 1 when the file is not what the data gives
// Reads data/processed/hadith.jsonl (outside git; PROCESSED_DIR=<dir> for another checkout's) and web/public/sharh, and
// hadith-add216.jsonl where present (HadeethEnc's six of the 16 with the English interface, add-on 0072-add216 §1).
// Each language's seqs are written as a bitset (bit k for seq k, base64url), so the Worker carries a few KB.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const OUT = path.join(ROOT, 'worker/src/config/hadith-day-langs.json')
const SHARH = path.join(ROOT, 'web/public/sharh')
const day = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/hadith-day.json'), 'utf8'))
const CATS = new Set(day.categories.map(String))
// the languages the Worker serves the hadith in (worker/src/hadith.ts HADITH_LANGS), but Arabic
const HADITH_SRC = fs.readFileSync(path.join(ROOT, 'worker/src/hadith.ts'), 'utf8')
const LANGS = [...HADITH_SRC.slice(HADITH_SRC.indexOf('export const HADITH_LANGS'), HADITH_SRC.indexOf('] as const', HADITH_SRC.indexOf('export const HADITH_LANGS'))).matchAll(/'([a-z]{2,3})'/g)]
  .map((m) => m[1])
  .filter((l) => l !== 'ar')

const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? (() => { try { return JSON.parse(v) } catch { return [] } })() : [])
const nonEmpty = (s) => typeof s === 'string' && s.trim().length > 0

const ar = new Map()
const tr = new Map(LANGS.map((l) => [l, new Set()]))
for (const f of ['hadith.jsonl', 'hadith-add216.jsonl', 'hadith-add269.jsonl']) {
  if (f !== 'hadith.jsonl' && !fs.existsSync(path.join(PROCESSED, f))) continue
  const rl = readline.createInterface({ input: fs.createReadStream(path.join(PROCESSED, f)), crlfDelay: Infinity })
  for await (const line of rl) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (r.lang === 'ar') ar.set(r.id, r)
    else if (tr.has(r.lang) && nonEmpty(r.hadeeth)) tr.get(r.lang).add(r.id)
  }
}
// the same day list as the loader: tier 1, «صحيح» as written, not mawquf, a category under root 3 or 5, by numeric id
const seqIds = [...ar.values()]
  .filter((r) => r.tier === '1' && String(r.grade ?? '').trim() === 'صحيح' && !r.mawquf && list(r.categories).some((c) => CATS.has(String(c))))
  .map((r) => r.id)
  .sort((a, b) => Number(a) - Number(b))
if (seqIds.length !== day.tier1_ar) throw new Error(`the day list has ${seqIds.length} hadiths, hadith-day.json says ${day.tier1_ar}`)

/** The reviewed «معناه» published for a hadith in a language, with its explanation (as web/src/v2/hadith/sharh-m2.ts
 *  and scripts/audit/lang-barrier.mjs read it). */
function sharhOf(l) {
  const out = new Set()
  const dir = path.join(SHARH, l)
  if (!fs.existsSync(dir)) return out
  for (const f of fs.readdirSync(dir)) {
    const m = /^(\d{1,7})\.json$/.exec(f)
    if (!m) continue
    try {
      const r = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
      if (r.label === 'ترجمة آلية' && r.mark === 'machine' && r.hadith === m[1] && r.lang === l && (r.rows?.sharh?.sentences ?? []).some(nonEmpty)) out.add(m[1])
    } catch {}
  }
  return out
}

const bits = (seqs) => {
  const b = Buffer.alloc(Math.ceil(seqIds.length / 8))
  for (const s of seqs) b[s >> 3] |= 1 << (s & 7)
  return b.toString('base64url')
}
const langs = {}
const human = {}
const counts = {}
for (const l of LANGS) {
  const sh = sharhOf(l)
  const humanSeqs = []
  const m2 = []
  seqIds.forEach((id, s) => {
    if (tr.get(l).has(id)) humanSeqs.push(s)
    else if (sh.has(id)) m2.push(s)
  })
  langs[l] = bits([...humanSeqs, ...m2])
  human[l] = bits(humanSeqs)
  counts[l] = { human: humanSeqs.length, sharh: m2.length }
}
const file = {
  _about:
    'Add-on 0072-add177 §2: for each language, the seqs of the day hadiths (hadith-day.json) the reader can understand in it (`langs`): HadeethEnc\'s own row with the text (`human`, also apart), or our reviewed «معناه» published in web/public/sharh. worker/src/hadith.ts daySeqIn chooses the day only among them outside Arabic; a day whose hadith is understood by «معناه» alone gives the widgets no hadith. Bit k is seq k, base64url. `n` is the day list it was written for (hadith-day.json tier1_ar). Written by scripts/index/hadith-day-langs.mjs.',
  n: seqIds.length,
  counts,
  langs,
  human,
}
const text = JSON.stringify(file, null, 1) + '\n'
if (process.argv.includes('--check')) {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''
  if (now !== text) {
    console.error('worker/src/config/hadith-day-langs.json is not what the data gives: run node scripts/index/hadith-day-langs.mjs')
    process.exit(1)
  }
  console.log('hadith-day-langs.json matches the data')
} else {
  fs.writeFileSync(OUT, text)
  console.log(`hadith-day-langs.json: ${LANGS.length} languages of ${seqIds.length} day hadiths`)
  for (const [l, c] of Object.entries(counts)) console.log(`  ${l}: ${c.human} human + ${c.sharh} «معناه»`)
}
