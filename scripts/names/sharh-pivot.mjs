// A new batch's helper: for cards from..to, each text not yet seen with its id, its Arabic with the runs marked {k}, and the
// reviewed English translation of it (batch 1 and 2) as a pivot for the translator.   node scripts/names/sharh-pivot.mjs <from> <to>
import { scope, runsFor, readFile } from './sharh-check.mjs'
const [from, to] = process.argv.slice(2).map(Number)
const sc = scope()
const en = new Map()
for (const r of readFile('en').rows) for (const it of r.items) { en.set(it.tid ?? '', 0); }
const byText = new Map()
for (const r of readFile('en').rows) for (const it of r.items) for (const u of [it, it.basis]) if (u) byText.set(u.ar, u.tr)
const before = new Set()
for (const c of sc.names) if (c.n < from) for (const it of c.items) for (const x of [it, it.basis]) if (x) before.add(x.tid)
const seen = new Set()
for (const c of sc.names) if (c.n >= from && c.n <= to) for (const it of c.items) for (const x of [it, it.basis]) {
  if (!x || before.has(x.tid) || seen.has(x.tid)) continue
  seen.add(x.tid)
  const runs = await runsFor(x.ar)
  let out = x.ar
  for (let k = runs.length - 1; k >= 0; k--) out = out.slice(0, runs[k].s) + `{${k + 1}}` + out.slice(runs[k].e)
  console.log(`${x.tid}\tc${c.n}\t${out}\n\t\t=> ${byText.get(x.ar) ?? ''}`)
}
