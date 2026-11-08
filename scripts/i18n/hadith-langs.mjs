// The languages HadeethEnc has each quoted hadith in (add-on 0072-add157 §7.2): the hadiths whose words the app quotes
// beside its own lines (the fasting calendar's reasons, the reminders, the sunnah prayers' titles and the Friday line),
// read from the HadeethEnc files in data/raw/hadeethenc/<lang>/<id>.json (outside git) into
// scripts/i18n/hadith-langs.json, so the gate (scripts/i18n/complete.ts) knows without the raw data where a quote must
// be in the reader's language (HadeethEnc has it) and where its English is shown by the sources' rule (CLAUDE.md §4:
// a hadith in the reader's language from HadeethEnc only).
//   node scripts/i18n/hadith-langs.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const RAW = path.join(ROOT, 'data/raw/hadeethenc')
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'))

/** Each quote's inventory id with its HadeethEnc id. */
export function quoteIds() {
  const out = {}
  for (const [k, v] of Object.entries(read('data/fasting-days.json').reasons)) if (v?.id && v.quote) out[`data/fasting-days.json#reasons.${k}.quote/`] = v.id
  for (const [k, v] of Object.entries(read('data/reminders.json').hadiths)) out[`data/reminders.json#hadiths.${k}.quote/`] = v.id
  read('web/src/v2/daily/sunan-friday.json').forEach((v, i) => (out[`web/src/v2/daily/sunan-friday.json#${i}.text/`] = v.id))
  const src = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/sunan.ts'), 'utf8')
  // up to the fatwa that follows the list (a title may hold a bracket: Persian's «[نماز فرض]»)
  const block = src.slice(src.indexOf('hadiths: ['), src.indexOf('fatwa: {', src.indexOf('hadiths: [')))
  ;[...block.matchAll(/\{ id: '(\d+)', attribution/g)].forEach((m, i) => (out[`web/src/v2/daily/sunan.ts#SUNAN_SOURCES.hadiths.${i}.title/`] = m[1]))
  return out
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const q = quoteIds()
  const langs = fs.readdirSync(RAW).filter((d) => /^[a-z]{2}$/.test(d) && fs.statSync(path.join(RAW, d)).isDirectory()).sort()
  const ids = [...new Set(Object.values(q))].sort()
  const has = Object.fromEntries(ids.map((id) => [id, langs.filter((l) => fs.existsSync(path.join(RAW, l, `${id}.json`)))]))
  fs.writeFileSync(path.join(ROOT, 'scripts/i18n/hadith-langs.json'), JSON.stringify({ _about: 'scripts/i18n/hadith-langs.mjs: the languages HadeethEnc has each quoted hadith in (data/raw/hadeethenc)', quotes: q, langs: has }, null, 1) + '\n')
  console.log(`${Object.keys(q).length} quotes of ${ids.length} hadiths → scripts/i18n/hadith-langs.json`)
}
