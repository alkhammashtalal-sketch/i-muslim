// The few interface lines the Worker sends in a later language (the errors, the referral and the apology:
// worker/src/ask.ts UI_KEYS), copied from each pack (web/src/i18n/packs/<code>.json, table 'web/src/i18n#STRINGS')
// into worker/src/config/ui-later.json, since the Worker loads no pack. worker/test/langs-packs.test.ts keeps the two
// equal.
//   node scripts/i18n/worker-ui.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const KEYS = ['errRateLimited', 'errAnswersLimited', 'errBurst', 'errMonthlyCap', 'errBadInput', 'errServer', 'referralTitle', 'abstainBody']
const DIR = path.join(ROOT, 'web/src/i18n/packs')
const out = {}
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const pack = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
  const t = pack['web/src/i18n#STRINGS'] ?? {}
  const own = Object.fromEntries(KEYS.filter((k) => typeof t[k] === 'string').map((k) => [k, t[k]]))
  if (Object.keys(own).length) out[f.replace(/\.json$/, '')] = own
}
fs.writeFileSync(path.join(ROOT, 'worker/src/config/ui-later.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`worker/src/config/ui-later.json: ${Object.keys(out).join(', ') || 'none'}`)
