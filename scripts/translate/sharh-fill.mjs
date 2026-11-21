// 1.3.1 helper for sharh-m2.mjs `add`: a chunk whose sentences write «@K1@», «@K2@» … where the hadith's own words are kept in
// Arabic (the order `next` lists them) gets the checker's own bytes there, so no Arabic is retyped by hand.
//   node scripts/translate/sharh-fill.mjs <chunk.json> > <filled.json>
import fs from 'node:fs'
import { analyse } from './sharh-check.mjs'
import { arabicOf, hadithRows } from './sharh-scope.mjs'

const chunk = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
const { ar } = await hadithRows()
for (const [id, e] of Object.entries(chunk)) {
  if (id.startsWith('_') || !Array.isArray(e?.s)) continue
  const [h, field] = id.split(':')
  const a = ar.get(h)
  const A = await analyse(arabicOf(a, field), h, a.hadeeth)
  const kept = A.flatMap((x) => x.kept)
  e.s = e.s.map((s) => s.replace(/@K(\d+)@/g, (_, n) => kept[Number(n) - 1] ?? `@K${n}@`))
  e.b = (e.b ?? []).map((s) => s.replace(/@K(\d+)@/g, (_, n) => kept[Number(n) - 1] ?? `@K${n}@`))
}
console.log(JSON.stringify(chunk, null, 1))
