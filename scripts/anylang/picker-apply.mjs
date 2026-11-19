// Writes scripts/anylang/picker-tiers.json into the language picker's table (add-on 0072-add181 §2, §6): the type and the
// ten in web/src/v2/lang/strings.ts, the later languages in web/src/i18n/packs/<code>.json. Idempotent.
//   node scripts/anylang/picker-apply.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const T = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/anylang/picker-tiers.json'), 'utf8'))
const ID = 'web/src/v2/lang/strings.ts#LANG_PICKER'
const file = path.join(ROOT, 'web/src/v2/lang/strings.ts')
let src = fs.readFileSync(file, 'utf8')
const q = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
if (!src.includes('  worldLangs: string')) {
  src = src.replace(
    '  untilThen: string\n}',
    `  untilThen: string
  /** The world languages of the any-language layer (add-on 0072-add181 §2, §6), a group under the others, and the tier
   *  each language is shown with, with their legend (scripts/anylang/picker-tiers.json). */
  worldLangs: string
  tierReviewed: string
  tierA: string
  tierB: string
  tierC: string
  legendTiers: string
  legendReviewed: string
  legendA: string
  legendB: string
  legendC: string
}`,
  )
}
for (const lang of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) {
  const vals = T.langs[lang]
  const start = src.indexOf(`const ${lang}: LangStrings = {`)
  const end = src.indexOf('\n}\n', start)
  let block = src.slice(start, end)
  block = block.replace(/\n  (worldLangs|tierReviewed|tierA|tierB|tierC|legendTiers|legendReviewed|legendA|legendB|legendC): .*/g, '')
  block += T.keys.map((k, i) => `\n  ${k}: ${q(vals[i])},`).join('')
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
