// «سماء» (add-on 0072-add140 §5): the rain's supplication, HadeethEnc 65527 («اللهم صَيِّبًا نافعًا», al-Bukhari 1032),
// copied from our HadeethEnc data as it is: its Arabic text, grade and takhrij (attribution), and its reference line.
// Nothing is typed by hand; worker/test/sky-options-0072.test.ts compares the file with data/processed again when
// data/processed is there.
//   node scripts/sky/build-rain-hadith.mjs <data/processed/hadith.jsonl> [data/sky-rain.json]
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const [src, outArg] = process.argv.slice(2)
if (!src) throw new Error('usage: build-rain-hadith.mjs <hadith.jsonl> [out]')
const out = path.resolve(outArg ?? path.join(import.meta.dirname, '../../data/sky-rain.json'))
const ID = '65527'
let row = null
for await (const line of readline.createInterface({ input: fs.createReadStream(src) })) {
  if (!line.includes(`"id": "${ID}"`) && !line.includes(`"id":"${ID}"`)) continue
  const r = JSON.parse(line)
  if (r.id === ID && r.lang === 'ar') row = r
}
if (!row) throw new Error(`HadeethEnc ${ID} (ar) is not in ${src}`)
const keep = {
  _about: 'Add-on 0072-add140 §5: the line under the sky when it rains in the user’s city. HadeethEnc 65527 as our data holds it (data/processed/hadith.jsonl, lang ar): text, grade, attribution and reference copied, not typed (scripts/sky/build-rain-hadith.mjs). The line opens the hadith’s own page (/hadith/65527).',
  id: row.id,
  version: row.version,
  hadeeth: row.hadeeth,
  grade: row.grade,
  attribution: row.attribution,
  reference: row.reference,
  class: row.class,
}
fs.writeFileSync(out, JSON.stringify(keep, null, 1) + '\n')
console.log(`${out}: ${ID} ${row.grade} ${row.attribution}`)
