// Writes the bundled definitions of «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6), from its template
// (web/src/lessons/prayer/template-2.js) over its texts (web/src/lessons/prayer/prayers-2-texts.json), in the shape our
// server sends a set: web/src/lessons/prayer/prayers-batch-2.json. It must hold together merged with batch 1
// (prayers.js validate), or nothing is written. worker/test/prayers-2-0072.test.ts holds the file to the template.
//
//   node scripts/lessons/prayer-texts-2.mjs   → web/src/lessons/prayer/prayers-2-texts.json
//   node scripts/lessons/prayers-2.mjs        → web/src/lessons/prayer/prayers-batch-2.json
import fs from 'node:fs'
import path from 'node:path'
import { definitions2 } from '../../web/src/lessons/prayer/template-2.js'
import { buildSteps, mergeSets, validate } from '../../web/src/lessons/prayer/prayers.js'
import { sequenceErrors } from '../../web/src/lessons/prayer/sequence.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f) => {
  const { _generated: _g, ...j } = JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'))
  return j
}
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/prayer-data.json'), 'utf8'))
const batch1 = read('web/src/lessons/prayer/prayers-batch-1.json')
const texts = read('web/src/lessons/prayer/prayers-2-texts.json')
const set = definitions2(texts)
const merged = { v: 1, batch: 2, words: { ...set.words, ...batch1.words }, steps: [...batch1.steps, ...set.steps], hadith: { ...set.hadith }, prayers: [...batch1.prayers, ...set.prayers] }
const errs = [...validate(merged, data), ...sequenceErrors(merged, data)]
if (errs.length) {
  console.error(errs.join('\n'))
  process.exit(1)
}
if (mergeSets(batch1, set, data) === batch1) {
  console.error('batch 2 does not merge with batch 1')
  process.exit(1)
}
const out = { _generated: { by: 'scripts/lessons/prayers-2.mjs', from: 'web/src/lessons/prayer/template-2.js', addon: '0072-add160 §ب6' }, ...set }
fs.writeFileSync(path.join(ROOT, 'web/src/lessons/prayer/prayers-batch-2.json'), JSON.stringify(out, null, 1) + '\n')
const all = [...data.steps, ...merged.steps]
for (const p of set.prayers) {
  const st = buildSteps(p, merged, all)
  console.log(`${p.id}: ${p.rakat} rakahs, ${st.length} steps (${st.map((s) => s.key).join(' ')})`)
}
