// HadeethEnc's twins (decisions-1.3 #116; review 12 of A2, §5.1): HadeethEnc sometimes holds one hadith twice, under
// two ids whose Arabic is the same byte for byte (an-Nawawi's Forty: 66511 and 4560 …). One twin may have a human
// translation in a language where the other has none. The first rule (CLAUDE.md §1) puts the human translation first,
// so the app finds it through this map: the scope of method 2 (scripts/translate/sharh-scope.mjs), the hadith page
// (web/src/v2/hadith/twins.ts) and the language-barrier audit (scripts/audit/lang-barrier.mjs) read it.
//
// The rule, per field, on the Arabic rows of data/processed/hadith.jsonl and hadith_weak.jsonl, never typed by hand:
//   text      the hadith's text (`hadeeth`) byte for byte;
//   sharh     the explanation (`explanation`) byte for byte;
//   benefits  the benefits (`hints`, the list as stored) byte for byte.
// An empty field twins nothing. Each field has its own groups: two ids may be twins in the benefits and not in the
// sharh (66516 and 4309). Ids only, no source text (CLAUDE.md §7).
//
//   node scripts/ingest/hadith-twins-build.mjs           writes data/hadith-twins.json
//   node scripts/ingest/hadith-twins-build.mjs --check   exits 1 when the file differs from the data
// Checked by worker/test/hadith-twins-1.3.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { pathToFileURL } from 'node:url'

export const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
export const TWINS_FILE = path.join(ROOT, 'data/hadith-twins.json')
export const TWIN_FIELDS = ['text', 'sharh', 'benefits']

const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '' && v !== 'None'
const nonEmptyList = (v) => Array.isArray(v) && v.some((x) => nonEmpty(x))

/** The key a field is compared by (byte for byte), or null when the field is empty. */
export function fieldKey(r, field) {
  if (field === 'text') return nonEmpty(r.hadeeth) ? r.hadeeth : null
  if (field === 'sharh') return nonEmpty(r.explanation) ? r.explanation : null
  if (field === 'benefits') return nonEmptyList(r.hints) ? JSON.stringify(r.hints) : null
  return null
}

const byId = (a, b) => Number(a) - Number(b) || String(a).localeCompare(String(b))

/** The groups of each field from the Arabic rows ({ id, hadeeth, explanation, hints }): ids in numeric order, the
 *  groups in the order of their first id. */
export function buildTwins(arRows) {
  const groups = {}
  for (const field of TWIN_FIELDS) {
    const by = new Map()
    for (const r of arRows) {
      const k = fieldKey(r, field)
      if (k === null) continue
      const id = String(r.id)
      if (!by.has(k)) by.set(k, new Set())
      by.get(k).add(id)
    }
    groups[field] = [...by.values()]
      .filter((s) => s.size > 1)
      .map((s) => [...s].sort(byId))
      .sort((a, b) => byId(a[0], b[0]))
  }
  return groups
}

/** id → field → the other ids of its group, from the file's groups. */
export function twinIndex(groups) {
  const idx = new Map()
  for (const field of TWIN_FIELDS)
    for (const g of groups?.[field] ?? [])
      for (const id of g) {
        if (!idx.has(id)) idx.set(id, {})
        idx.get(id)[field] = g.filter((x) => x !== id)
      }
  return idx
}

/** The twins of one hadith in one field (never itself), in numeric order. */
export const twinsOf = (idx, id, field) => idx.get(String(id))?.[field] ?? []

/** The pairs of ids twinned in at least one field, each once (the «twin groups» counted in the report). */
export function twinPairs(groups) {
  const out = new Map()
  for (const field of TWIN_FIELDS)
    for (const g of groups?.[field] ?? []) {
      const k = g.join(' ')
      if (!out.has(k)) out.set(k, { ids: g, fields: [] })
      out.get(k).fields.push(field)
    }
  return [...out.values()].sort((a, b) => byId(a.ids[0], b.ids[0]))
}

/** The Arabic rows of HadeethEnc's two files. */
export async function readArabicRows(dir = PROCESSED) {
  const rows = []
  for (const f of ['hadith.jsonl', 'hadith_weak.jsonl']) {
    const file = path.join(dir, f)
    if (!fs.existsSync(file)) continue
    const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })
    for await (const l of rl) {
      if (!l.trim()) continue
      const r = JSON.parse(l)
      if (r.lang === 'ar') rows.push({ id: String(r.id), hadeeth: r.hadeeth, explanation: r.explanation, hints: r.hints })
    }
  }
  return rows
}

export const hasData = (dir = PROCESSED) => fs.existsSync(path.join(dir, 'hadith.jsonl'))

/** The file as written. */
export function twinsFile(groups) {
  const pairs = twinPairs(groups)
  return {
    _about:
      'HadeethEnc ids whose Arabic field is the same byte for byte (decisions-1.3 #116): per field (text = hadeeth, sharh = explanation, benefits = hints), the groups of ids. Built by scripts/ingest/hadith-twins-build.mjs from the Arabic rows of data/processed/hadith.jsonl and hadith_weak.jsonl; never typed by hand. A twin\'s human translation of a field is shown for the other id, attributed to the twin\'s own HadeethEnc page.',
    counts: { pairs: pairs.length, text: groups.text.length, sharh: groups.sharh.length, benefits: groups.benefits.length },
    text: groups.text,
    sharh: groups.sharh,
    benefits: groups.benefits,
  }
}

/** The file's JSON text: one group per line, so a change reads in a diff. */
export function serialize(file) {
  const lines = ['{']
  lines.push(`  "_about": ${JSON.stringify(file._about)},`)
  lines.push(`  "counts": ${JSON.stringify(file.counts)},`)
  TWIN_FIELDS.forEach((f, i) => {
    const end = i === TWIN_FIELDS.length - 1 ? '' : ','
    if (!file[f].length) lines.push(`  "${f}": []${end}`)
    else {
      lines.push(`  "${f}": [`)
      file[f].forEach((g, j) => lines.push(`    ${JSON.stringify(g)}${j === file[f].length - 1 ? '' : ','}`))
      lines.push(`  ]${end}`)
    }
  })
  lines.push('}')
  return lines.join('\n') + '\n'
}

/** The committed file, read. */
export const readTwins = (file = TWINS_FILE) => JSON.parse(fs.readFileSync(file, 'utf8'))

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (!hasData()) {
    console.error(`${path.relative(ROOT, PROCESSED)}/hadith.jsonl is absent: nothing to build`)
    process.exit(1)
  }
  const text = serialize(twinsFile(buildTwins(await readArabicRows())))
  if (process.argv.includes('--check')) {
    const now = fs.existsSync(TWINS_FILE) ? fs.readFileSync(TWINS_FILE, 'utf8') : ''
    if (now !== text) {
      console.error('data/hadith-twins.json differs from the data: run node scripts/ingest/hadith-twins-build.mjs')
      process.exit(1)
    }
    console.log('data/hadith-twins.json: as the data')
  } else {
    fs.writeFileSync(TWINS_FILE, text)
    const f = JSON.parse(text)
    console.log(`data/hadith-twins.json: ${f.counts.pairs} pairs of ids; groups: text ${f.counts.text}, sharh ${f.counts.sharh}, benefits ${f.counts.benefits}`)
  }
}
