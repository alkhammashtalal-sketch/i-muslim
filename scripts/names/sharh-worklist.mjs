// The texts of a batch's failed items that need redrafting: each with its runs (as the finder gives them now) and, for an ayah
// run, the human text of the ayah in each language, for the redraft with {k|span}.   node scripts/names/sharh-worklist.mjs [lang…]
import { scope, runsFor, humanOf, hadithText, readFile, textId } from './sharh-check.mjs'
const argv = process.argv.slice(2)
// --all <from> <to> <lang…>: the texts of cards from..to not yet seen, for a new batch (the ayah's and the hadith's human text of
// each language printed once per call, then «see above»)
const ALL = argv[0] === '--all'
const [from, to] = ALL ? [Number(argv[1]), Number(argv[2])] : [0, 0]
const langs = ALL ? argv.slice(3) : argv.length ? argv : ['en', 'id', 'tr']
const sc = scope()
const need = new Map()
const d = ALL ? { rows: [] } : readFile(langs[0])
for (const r of d.rows) for (const it of r.items) {
  if (it.review?.status !== 'fail') continue
  const parts = it.review.reason.split(' | ')
  const itemFail = parts.some((p) => !p.startsWith('basis:'))
  const basisFail = parts.some((p) => p.startsWith('basis:'))
  if (itemFail) need.set(textId(it.ar), it.ar)
  if (basisFail && it.basis) need.set(textId(it.basis.ar), it.basis.ar)
}
const seen = new Set()
const shown = new Set()
const before = new Set()
if (ALL) for (const c of sc.names) if (c.n < from) for (const it of c.items) for (const x of [it, it.basis]) if (x) before.add(x.tid)
for (const c of sc.names) for (const it of c.items) for (const x of [it, it.basis]) {
  if (ALL ? !x || c.n < from || c.n > to || before.has(x.tid) || seen.has(x.tid) : !x || !need.has(x.tid) || seen.has(x.tid)) continue
  seen.add(x.tid)
  const runs = await runsFor(x.ar)
  let out = x.ar
  for (let k = runs.length - 1; k >= 0; k--) out = out.slice(0, runs[k].s) + `{${k + 1}}` + out.slice(runs[k].e)
  console.log(`\n### ${x.tid} card ${c.n}\n${out}`)
  if (ALL && !runs.length) continue
  for (let k = 0; k < runs.length; k++) {
    const r = runs[k]
    console.log(`  {${k + 1}} ${r.kind} ${r.id}${r.whole ? ' WHOLE' : ''}: ${r.text}`)
    for (const l of langs) {
      const key = `${l}|${r.kind}|${r.id}`
      if (ALL && shown.has(key)) { console.log(`    ${l}: (see above, ${r.id})`); continue }
      shown.add(key)
      if (r.kind === 'ayah') console.log(`    ${l}: ${(await humanOf(l, r.id))?.text}`)
      else {
        // the language's HadeethEnc text of the hadith and of its ALSO hadiths (decision 135 (ب) only after reading them: a
        // transliteration is not a translation), and the English where the language is not English
        for (const id of [r.id, ...(r.also ?? [])]) {
          console.log(`    ${l} HadeethEnc ${id}${id === r.id ? '' : ' (ALSO)'}: ${(await hadithText(l, id)) ?? 'NONE'}`)
          if (l !== 'en') console.log(`    en HadeethEnc ${id}: ${(await hadithText('en', id)) ?? 'NONE'}`)
        }
      }
    }
  }
}
console.error(`${seen.size} texts`)
