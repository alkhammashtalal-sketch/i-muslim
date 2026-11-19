// Writes worker/src/config/anylang-ui-source.json from ui-source-lib.ts (add-on 0072-add179 §1, add-on 0072-add181 §3).
//   cd worker && npx vite-node ../scripts/anylang/ui-source-build.ts
import fs from 'node:fs'
import path from 'node:path'
import { uiSource } from './ui-source-lib'

const ROOT = path.resolve(import.meta.dirname, '../..')
const { version, rows } = await uiSource()
const out = {
  _about: 'scripts/anylang/ui-source-build.ts: the interface strings a world language\'s pack is made of, in order (t: table id, k: dotted key, en: English). Translated by the Worker on a language\'s first choice (worker/src/anylang/ui.ts); never from the app.',
  version,
  rows,
}
fs.writeFileSync(path.join(ROOT, 'worker/src/config/anylang-ui-source.json'), JSON.stringify(out) + '\n')
console.log(`${rows.length} strings, version ${version}, ${rows.reduce((a, r) => a + r.en.length, 0)} English characters`)
