// The prayers' order, with every web build (relay/w1/topics/lessons-premium.md, add-on 07:05 «فحص تسلسل الصلوات (اختبار
// دائم)», and add-on 16:55 «جلسة الاستراحة»): every prayer of the bundled sets, alone or as imam and behind an imam, rakah by
// rakah (web/src/lessons/prayer/sequence.js, the port of the review's prayer-sequence-check.py, with the resting sit's
// rule). Batch 1 on its own, batch 2 merged with it as the app merges them (prayers.js mergeSets), each over the approved
// lesson's data (prayer-data.json); and the app's merge must take batch 2, or the other prayers would be dropped in
// silence. Any problem fails the build (exit 1). The same check runs in the app on our server's set before it is taken.
//   node scripts/lessons/prayer-sequence-check.mjs [--report] [<batch-1.json> <batch-2.json> <prayer-data.json>]
import fs from 'node:fs'
import path from 'node:path'
import { checkSequences } from '../../web/src/lessons/prayer/sequence.js'
import { mergeSets } from '../../web/src/lessons/prayer/prayers.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const args = process.argv.slice(2)
const report = args.includes('--report')
const files = args.filter((a) => a !== '--report')
const [f1, f2, fd] = files.length === 3 ? files : ['web/src/lessons/prayer/prayers-batch-1.json', 'web/src/lessons/prayer/prayers-batch-2.json', 'web/src/lessons/prayer-data.json']
const read = (f) => {
  const { _generated: _g, ...j } = JSON.parse(fs.readFileSync(path.resolve(ROOT, f), 'utf8'))
  return j
}
const batch1 = read(f1)
const batch2 = read(f2)
const data = read(fd)
const merged = { v: 1, batch: 2, words: { ...batch2.words, ...batch1.words }, steps: [...(batch1.steps ?? []), ...(batch2.steps ?? [])], hadith: { ...(batch2.hadith ?? {}) }, prayers: [...batch1.prayers, ...batch2.prayers] }

const one = checkSequences(batch1, data)
const two = checkSequences({ ...merged, prayers: batch2.prayers }, data)
const problems = [...one.problems, ...two.problems]
if (mergeSets(batch1, batch2, data) === batch1) problems.push('batch 2 is not taken by the app’s merge (prayers.js mergeSets): validate or the order refuses it')
if (report) console.log([...one.report, ...two.report].join('\n'))
const n = batch1.prayers.length + batch2.prayers.length
if (problems.length) {
  console.error(`prayer-sequence-check: ${problems.length} problem(s) in the prayers' order (add-ons 07:05, 16:55):\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(`prayer-sequence-check: ${n} prayers, ${one.report.length + two.report.length} sequences (alone/imam and follower), 0 problems`)
