// «سماء» after the rain (the Sharia review, add-on 0072-add155 §2.3; Talal's decision in 0072-add156 §1.4): the words
// «مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ» from HadeethEnc 65010 (Zaid ibn Khalid al-Juhani, agreed upon: al-Bukhari 846,
// Muslim 71), cut from our HadeethEnc data as it is: the words exactly as the text writes them (found with the marks
// set aside, then copied with the source's own marks), its grade, takhrij and reference line. Nothing is typed by hand;
// worker/test/sky-after-rain-0072-add155.test.ts compares the file with data/processed again when it is there.
//   node scripts/sky/build-after-rain.mjs <data/processed/hadith.jsonl> [data/sky-after-rain.json]
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const [src, outArg] = process.argv.slice(2)
if (!src) throw new Error('usage: build-after-rain.mjs <hadith.jsonl> [out]')
const out = path.resolve(outArg ?? path.join(import.meta.dirname, '../../data/sky-after-rain.json'))
const ID = '65010'
const WORDS = 'مطرنا بفضل الله ورحمته'
const MARKS = /[ً-ْٰ]/
let row = null
for await (const line of readline.createInterface({ input: fs.createReadStream(src) })) {
  if (!line.includes(`"id": "${ID}"`) && !line.includes(`"id":"${ID}"`)) continue
  const r = JSON.parse(line)
  if (r.id === ID && r.lang === 'ar') row = r
}
if (!row) throw new Error(`HadeethEnc ${ID} (ar) is not in ${src}`)
/** The source's own substring whose letters, marks set aside, are `words`. */
function cut(text, words) {
  const kept = []
  for (let i = 0; i < text.length; i++) if (!MARKS.test(text[i])) kept.push(i)
  const bare = kept.map((i) => text[i]).join('')
  const at = bare.indexOf(words)
  if (at < 0 || bare.indexOf(words, at + 1) >= 0) throw new Error(`«${words}» is not once in ${ID}`)
  let end = kept[at + words.length - 1] + 1
  while (end < text.length && MARKS.test(text[end])) end++
  return text.slice(kept[at], end)
}
const keep = {
  _about: 'The Sharia review (add-on 0072-add155 §2.3; Talal, 0072-add156 §1.4): the line under the sky in the hours after rain in the user’s city, «مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ», the believer’s words in HadeethEnc 65010 as our data holds it (data/processed/hadith.jsonl, lang ar): the words cut from its text with their own marks, and its grade, attribution and reference copied, not typed (scripts/sky/build-after-rain.mjs). The line opens the whole hadith (/hadith/65010).',
  id: row.id,
  version: row.version,
  words: cut(row.hadeeth, WORDS),
  grade: row.grade,
  attribution: row.attribution,
  reference: row.reference,
  class: row.class,
}
fs.writeFileSync(out, JSON.stringify(keep, null, 1) + '\n')
console.log(`${out}: ${ID} «${keep.words}» ${row.grade} ${row.attribution}`)
