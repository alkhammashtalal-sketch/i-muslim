// The texts of a batch's failed items that need redrafting: each with its runs (as the finder gives them now) and, for an ayah
// run, the human text of the ayah in each language, for the redraft with {k|span}.   node scripts/names/sharh-worklist.mjs [lang…]
import { scope, runsFor, humanOf, hadithText, readFile, textId } from './sharh-check.mjs'
const langs = process.argv.slice(2).length ? process.argv.slice(2) : ['en', 'id', 'tr']
const sc = scope()
const need = new Map()
const d = readFile(langs[0])
for (const r of d.rows) for (const it of r.items) {
  if (it.review?.status !== 'fail') continue
  const parts = it.review.reason.split(' | ')
  const itemFail = parts.some((p) => !p.startsWith('basis:'))
  const basisFail = parts.some((p) => p.startsWith('basis:'))
  if (itemFail) need.set(textId(it.ar), it.ar)
  if (basisFail && it.basis) need.set(textId(it.basis.ar), it.basis.ar)
}
const seen = new Set()
for (const c of sc.names) for (const it of c.items) for (const x of [it, it.basis]) {
  if (!x || !need.has(x.tid) || seen.has(x.tid)) continue
  seen.add(x.tid)
  const runs = await runsFor(x.ar)
  let out = x.ar
  for (let k = runs.length - 1; k >= 0; k--) out = out.slice(0, runs[k].s) + `{${k + 1}}` + out.slice(runs[k].e)
  console.log(`\n### ${x.tid} card ${c.n}\n${out}`)
  for (let k = 0; k < runs.length; k++) {
    const r = runs[k]
    console.log(`  {${k + 1}} ${r.kind} ${r.id}${r.whole ? ' WHOLE' : ''}: ${r.text}`)
    for (const l of langs) {
      if (r.kind === 'ayah') console.log(`    ${l}: ${(await humanOf(l, r.id))?.text}`)
      else console.log(`    ${l}: ${(await hadithText(l, r.id))?.slice(0, 600) ?? 'NONE'}`)
    }
  }
}
console.error(`${seen.size} texts`)
