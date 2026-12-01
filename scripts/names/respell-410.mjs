// Decision 410 question 3: the Names are spelt by the fixed rule set (shared/pron-schemes.ts), and the app's own
// translations of the names' meanings and explanations write each name as the names screens pronounce it (scripts/names/
// i18n-check.mjs rule 2, sharh-check.mjs): so where a name's spelling changed, the same change is made in those
// translations, the name's old spelling replaced by its new one, nothing else. Only our machine rows (`mark: "machine"`),
// never a human (book) row, and never inside a quote (a human or evidence quote is kept letter for letter).
//
//   node scripts/names/respell-410.mjs [<rev>]     rev: the commit whose data/names-pron.json is the old spelling
//                                                  (default 6777aea28, the branch decision 410 started from)
// Writes data/method2/names/<lang>.json and data/method2/names-sharh/<lang>.json, and prints what it replaced; run
// scripts/names/i18n-build.mjs and sharh-build.mjs after it. Running it again changes nothing (an old spelling followed by
// the mark the new one adds is not matched).
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { SCRIPT_OF } from './pron.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const rev = process.argv[2] ?? '6777aea28'
const before = JSON.parse(execFileSync('git', ['show', `${rev}:data/names-pron.json`], { cwd: ROOT, maxBuffer: 1 << 26 }).toString()).names
const after = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-pron.json'), 'utf8')).names
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Per script: old spelling → new, longest first. */
function changes(script) {
  const m = new Map()
  for (const [ar, e] of Object.entries(after)) {
    const o = before[ar]?.[script]
    if (o && e[script] && o !== e[script]) m.set(o, e[script])
  }
  return [...m].sort((a, b) => b[0].length - a[0].length)
}

/** The pairs whose old spelling may carry a case suffix of the language («আল-ওয়াসির», «அல்-முதீயும்», «അൽ-അലാക്ക്»):
 *  those whose new spelling does not start with the old one then a letter (so a second run cannot match the new one). */
const suffixed = (pairs) => pairs.filter(([o, n]) => !n.startsWith(o) || !/^\p{L}/u.test(n.slice(o.length)))

/** The text with each old spelling replaced, outside the quotes; a spelling with a letter, a mark or an apostrophe
 *  against it is another word (or already the new one). */
function respell(text, pairs, quotes, count, unspaced) {
  if (!pairs.length || typeof text !== 'string') return text
  // a spaced script: a whole word (no letter, mark or apostrophe around it); Thai writes no spaces: no mark after it
  const re = unspaced
    ? new RegExp(`(${pairs.map(([o]) => esc(o)).join('|')})(?![\\p{M}])`, 'gu')
    : new RegExp(
        `(?<![\\p{L}\\p{M}’‘ʼ'])(?:(${suffixed(pairs).map(([o]) => esc(o)).join('|') || '(?!)'})(?![\\p{M}’‘ʼ'])|(${pairs.map(([o]) => esc(o)).join('|')})(?![\\p{L}\\p{M}’‘ʼ']))`,
        'gu',
      )
  const to = new Map(pairs)
  const keep = quotes.filter((q) => q && text.includes(q))
  // split at the quotes, replace in what is between
  const parts = keep.length ? text.split(new RegExp(`(${keep.map(esc).join('|')})`, 'g')) : [text]
  return parts
    .map((p) =>
      keep.includes(p)
        ? p
        : p.replace(re, (o) => {
            count[o] = (count[o] ?? 0) + 1
            return to.get(o)
          }),
    )
    .join('')
}

const report = {}
for (const [lang, script] of Object.entries(SCRIPT_OF)) {
  if (script === 'Arab') continue
  const pairs = changes(script)
  if (!pairs.length) continue
  for (const dir of ['data/method2/names', 'data/method2/names-sharh']) {
    const f = path.join(ROOT, dir, `${lang}.json`)
    if (!fs.existsSync(f)) continue
    const raw = fs.readFileSync(f, 'utf8')
    const j = JSON.parse(raw)
    const count = {}
    const fix = (row) => {
      if (!row || row.mark === 'human') return
      row.tr = respell(row.tr, pairs, (row.quotes ?? []).map((q) => q.text), count, script === 'Thai')
    }
    for (const r of j.rows ?? []) {
      fix(r)
      for (const it of r.items ?? []) {
        fix(it)
        // a simple sentence's basis: our translation of the scholar's words it simplifies (sharh-check.mjs)
        if (it.basis && it.mark !== 'human') it.basis.tr = respell(it.basis.tr, pairs, (it.basis.quotes ?? []).map((q) => q.text), count, script === 'Thai')
      }
    }
    const n = Object.values(count).reduce((a, b) => a + b, 0)
    if (!n) continue
    // the file's own layout (one space of indent, as the writers of these files use)
    const indent = raw.match(/^\{\n( +)"/)?.[1] ?? ' '
    fs.writeFileSync(f, JSON.stringify(j, null, indent) + '\n')
    report[`${dir}/${lang}.json`] = { replaced: n, spellings: count }
  }
}
for (const [f, r] of Object.entries(report)) console.log(`${f}: ${r.replaced} (${Object.entries(r.spellings).map(([o, k]) => `${o}×${k}`).join(', ')})`)
if (!Object.keys(report).length) console.log('respell-410: nothing to replace')
