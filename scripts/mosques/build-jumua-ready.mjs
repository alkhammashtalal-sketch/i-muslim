// «جامع الجمعة» on the mosques screen (relay/w1/topics/mosques-premium.md, addendum 18:40 item 5): under it the app's own
// words and no new text, the prayer lesson's step b2_jm_ready of web/src/lessons/prayer/prayers-batch-2.json («قبل الجمعة:
// تغتسل، وتتسوّك، وتتطيّب، وتبكّر إلى المسجد.»), in every language as the lesson itself shows it: Arabic and English from the
// step, the other languages from the lesson's translation files (web/src/lessons/tr/<code>.json, by the keys of
// tr/source.json; a line a file lacks stays English, as lessons/tr.ts does). Copied here, not typed, so the screen's chunk
// does not carry the whole lesson; worker/test/mosques-premium-140.test.ts compares the copy byte for byte with both every
// run. `step` is the step's place in the Jumu'a lesson (the lesson's ?prayer=jumua&step=<n>, counted from 1).
//   node scripts/mosques/build-jumua-ready.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const L = path.join(ROOT, 'web/src/lessons')
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const KEY = 'b2_jm_ready'
const batch = read(path.join(L, 'prayer/prayers-batch-2.json'))
const step = batch.steps.find((s) => s.key === KEY)
if (!step) throw new Error(`${KEY} is not in prayers-batch-2.json`)
const source = read(path.join(L, 'tr/source.json')).rows
const keyOf = (en) => source.find((r) => r.en === en)?.k
const kTitle = keyOf(step.title.en)
const kDo = keyOf(step.do.en)
if (!kTitle || !kDo) throw new Error(`${KEY}: its lines are not in tr/source.json`)
const jumua = batch.prayers.find((p) => p.id === 'jumua')
if (!jumua) throw new Error('no jumua prayer in prayers-batch-2.json')
const texts = { ar: { title: step.title.ar, do: step.do.ar }, en: { title: step.title.en, do: step.do.en } }
for (const f of fs.readdirSync(path.join(L, 'tr')).filter((x) => /^[a-z]{2}\.json$/.test(x)).sort()) {
  const t = read(path.join(L, 'tr', f))
  const pick = (k, en) => (typeof t[k] === 'string' && t[k].trim() ? t[k] : en)
  texts[f.slice(0, 2)] = { title: pick(kTitle, step.title.en), do: pick(kDo, step.do.en) }
}
const out = {
  _about: 'web/src/lessons/prayer/prayers-batch-2.json step b2_jm_ready (title and do) as the prayer lesson shows it in each language (ar and en from the step, the rest from web/src/lessons/tr/<code>.json); copied by scripts/mosques/build-jumua-ready.mjs, checked byte for byte by worker/test/mosques-premium-140.test.ts.',
  key: KEY,
  keys: { title: kTitle, do: kDo },
  texts,
}
fs.writeFileSync(path.join(ROOT, 'web/src/v2/polish/mosques/jumua-ready.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`${KEY}: ${Object.keys(texts).length} languages`)
