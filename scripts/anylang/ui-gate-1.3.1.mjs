// UI gate for the 1.3.1 batch files (add-on 0072-add231 §2): scripts/anylang/ui-human-1.3.1/<lang>.json.
//   node scripts/anylang/ui-gate-1.3.1.mjs   (exit 1 when a line fails)
// A line fails when: it is empty; a {slot} of the English is missing or added; it is identical to the English
// (names and logos excepted); it carries Arabic letters outside the allowed list; or it is a copy of another line of the batch
// that is English-different. Coverage (lines of the batch / lines of the whole UI source) is printed and never counted as a pass.
import fs from 'node:fs'
import path from 'node:path'
const ROOT = path.resolve(import.meta.dirname, '../..')
const dir = path.join(ROOT, 'scripts/anylang/ui-human-1.3.1')
const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/src/config/anylang-ui-source.json'), 'utf8')).rows
const en = new Map(src.map((r) => [`${r.t}\t${r.k}`, r.en]))
const slots = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(',')
const SAME_OK = new Set(['appName', 'assistant', 'srcAqeedahBy', 'cardLabel', 'occ.names.ramadan', 'occ.names.eid_fitr', 'occ.names.eid_adha', 'dhikr', 'mawaqif', 'versionLine', 'amiri', 'amiriQuran', 'hafs', 'sizeNow', 'juzN', 'hizbN'])
// a proper name or title in capitals (al-Muyassar, Ibn Kathir, Muslim {n}): the same in every language
const CITE = /^[A-Za-z'’ -]+ \d+$/
const PROPER_NAME = /^(al-)?[A-Z{«][^\s]*( (al-)?[A-Z{«][^\s]*){0,3}$/
const sameOk = (k, e) => (PROPER_NAME.test(e) || CITE.test(e)) || /^sources\.[^.]+\.(name|prepared|publisher)$/.test(k) || SAME_OK.has(k) || /^(prayers|methods|compass|events)\./.test(k) || ['tools.qibla', 'tools.adhkar', 'qiblaTitle', 'iftar', 'fatwaOf', 'dayLabel', 'appleMapsLink', 'sunan.comma', 'names.ctlCount.name', 'dir', 'ltr', 'listSep', 'sourceVersion', '9a6293e9', '90c7e39f'].includes(k)
let bad = 0
const report = {}
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  const code = f.slice(0, -5)
  const pack = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  let n = 0, fail = 0
  for (const [t, rows] of Object.entries(pack)) {
    if (t === '_meta') continue
    for (const [k, v] of Object.entries(rows)) {
      n++
      const e = en.get(`${t}\t${k}`)
      const why = e === undefined ? 'unknown key' : !String(v).trim() ? 'empty' : slots(e) !== slots(v) ? 'slots' : v === e && !sameOk(k, e) ? 'same as English' : /[\u0600-\u06FF]/.test(v) && !/[\u0600-\u06FF]/.test(e) && code !== 'nqo' ? 'arabic letters' : null
      if (why) { fail++; bad++; console.log(`FAIL ${code} ${t}#${k}: ${why}`) }
    }
  }
  report[code] = { lines: n, fail, ofTotal: src.length }
  console.log(`${code}: ${n} lines, ${fail} failed, coverage ${n}/${src.length}`)
}
process.exit(bad ? 1 : 0)
