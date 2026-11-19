// Writes scripts/anylang/newmuslim-ih.json into «المسلم الجديد»'s table (add-on 0072-add181 §4): the type and the ten in
// web/src/starter/new-muslim/strings.ts, the later languages in web/src/i18n/packs/<code>.json. Idempotent.
//   node scripts/anylang/newmuslim-apply.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/anylang/newmuslim-ih.json'), 'utf8'))
const ID = 'web/src/starter/new-muslim/strings.ts#NM'
const file = path.join(ROOT, 'web/src/starter/new-muslim/strings.ts')
let src = fs.readFileSync(file, 'utf8')
const q = (s) => JSON.stringify(s)
if (!src.includes('  ihHead: string')) {
  src = src.replace(
    '  current: string\n}',
    `  current: string
  /** IslamHouse's own pages for the new Muslim in the reader's language (add-on 0072-add181 §4; ./islamhouse.ts). */
  ihHead: string
  ihMatters: string
  ihEmbrace: string
  ihNote: string
}`,
  )
}
for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) {
  const vals = T.langs[lang]
  const start = src.indexOf(`\n  ${lang}: {\n`)
  const end = src.indexOf('\n  },', start)
  let block = src.slice(start, end)
  block = block.replace(/\n    (ihHead|ihMatters|ihEmbrace|ihNote): .*/g, '')
  block += T.keys.map((k, i) => `\n    ${k}: ${q(vals[i])},`).join('')
  src = src.slice(0, start) + block + src.slice(end)
}
fs.writeFileSync(file, src)
for (const [lang, vals] of Object.entries(T.langs)) {
  const p = path.join(ROOT, 'web/src/i18n/packs', `${lang}.json`)
  if (!fs.existsSync(p)) continue
  const pack = JSON.parse(fs.readFileSync(p, 'utf8'))
  pack[ID] ??= {}
  T.keys.forEach((k, i) => (pack[ID][k] = vals[i]))
  fs.writeFileSync(p, JSON.stringify(pack, null, 1) + '\n')
}
console.log('applied')
