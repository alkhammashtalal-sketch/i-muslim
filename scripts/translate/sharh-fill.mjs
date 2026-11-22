// 1.3.1 helper for sharh-m2.mjs `add`: a chunk whose sentences write «@K1@», «@K2@» … where the hadith's own words are kept in
// Arabic (the order `next` lists them) gets the checker's own bytes there, so no Arabic is retyped by hand; and @N1@ …
// the near runs of review 14 (rule 5c) the same way.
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
  // review 14: @N1@ … the near runs of each sentence (numbered per sentence, as `next` lists them), so sentence i
  // writes @N1@ for its first; in "k" (keptMore) and "n" (notOwn) a span "@N1@#i" is that of sentence i (1-based)
  const near = A.map((x) => x.near.map((y) => y.ar))
  const fillS = (s, i) => s.replace(/@K(\d+)@/g, (_, n) => kept[Number(n) - 1] ?? `@K${n}@`).replace(/@N(\d+)@/g, (_, n) => near[i]?.[Number(n) - 1] ?? `@N${n}@`)
  const fillD = (d) => (typeof d?.ar === 'string' ? { ...d, ar: d.ar.replace(/^@N(\d+)@#(\d+)$/, (m, n, i) => near[Number(i) - 1]?.[Number(n) - 1] ?? m) } : d)
  e.s = e.s.map(fillS)
  e.b = (e.b ?? []).map(fillS)
  if (Array.isArray(e.k)) e.k = e.k.map(fillD)
  if (Array.isArray(e.n)) e.n = e.n.map(fillD)
}
console.log(JSON.stringify(chunk, null, 1))
