// «فضل الذهاب إلى المسجد» in a build (B18, web/src/v2/polish/mosques/virtue.ts; the reminders' pattern,
// reminders-dist-check.mjs). Run after `vite build`:
//   node scripts/mosques-virtue-dist-check.mjs <dist> on|off
// 1. data/mosque-virtue.json is the entry as it was cut from HadeethEnc's API (its SHA-256 pinned here, as the unit test
//    worker/test/mosques-premium-140.test.ts pins it): a new or edited text fails until it is looked at again.
// 2. With VITE_POLISH_MOSQUES=on the Arabic quote is in the build's code (MOSQUE_VIRTUE is on); with it off, neither the
//    quote nor the screen's own words are: the switch leaves nothing of B18 in the build.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(web, process.argv[2] ?? 'dist')
const want = process.argv[3] ?? 'on'
const QUOTE_SHA = 'f4e6d4c4ea9167be4ee76bb4d588c086e26d685ae19ff667044410e608b92c56'
const fail = []
const data = JSON.parse(fs.readFileSync(path.join(web, '../data/mosque-virtue.json'), 'utf8'))
const got = crypto.createHash('sha256').update(data.quote.text, 'utf8').digest('hex')
if (got !== QUOTE_SHA || data.quote.sha256 !== QUOTE_SHA) fail.push(`data/mosque-virtue.json: the quote changed (sha256 ${got.slice(0, 12)}…)`)
if (!data.hadeeth.includes(data.quote.text)) fail.push('data/mosque-virtue.json: the quote is not a verbatim part of the hadith')
if (!fs.existsSync(dist)) {
  console.error(`mosques-virtue-dist-check: ${dist} is missing (build first)`)
  process.exit(2)
}
const files = []
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name)
    if (e.isDirectory()) walk(f)
    else if (/\.(js|mjs)$/.test(e.name)) files.push(f)
  }
}
walk(dist)
const code = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n')
// the quote as the bundler writes it: as it is, or with its non-ASCII letters escaped
const esc = (s) => [...s].map((c) => (c.charCodeAt(0) < 128 ? c : `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)).join('')
const has = (s) => code.includes(s) || code.includes(esc(s))
const quote = has(data.quote.text)
const words = has('طريقك إلى الصلاة')
if (want === 'on' && !quote) fail.push('the quote is not in the build (VITE_POLISH_MOSQUES=on)')
if (want === 'on' && !words) fail.push('the screen\'s words are not in the build (VITE_POLISH_MOSQUES=on)')
if (want === 'off' && quote) fail.push('the quote is in a build without VITE_POLISH_MOSQUES')
if (want === 'off' && words) fail.push('the screen\'s words are in a build without VITE_POLISH_MOSQUES')
if (fail.length) {
  for (const f of fail) console.error(`mosques-virtue-dist-check: ${f}`)
  process.exit(1)
}
console.log(`mosques-virtue-dist-check: ok (${want}, ${files.length} files)`)
