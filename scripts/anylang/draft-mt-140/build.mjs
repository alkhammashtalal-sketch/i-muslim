// Draft machine translation of the interface for nine languages (Talal, 10 Dec 2026, §3 of relay/w1/topics/talal-1210-2122.md,
// option (b)): lines/<code>.txt are «index|text» (index into keys.json, the table id and key of
// worker/src/config/anylang-ui-source.json); this writes scripts/anylang/ui-human-1.3.1/<code>.json, a partial pack (the keys it
// lacks fall back to English: pack-core). Interface strings only: never an ayah, a hadith, a dhikr, a tafsir or a sharh.
//   node scripts/anylang/draft-mt-140/build.mjs
import fs from 'node:fs'
import path from 'node:path'
const here = import.meta.dirname
const root = path.resolve(here, '../../..')
const keys = JSON.parse(fs.readFileSync(path.join(here, 'keys.json'), 'utf8'))
const NAMES = { aa: 'Afar', dag: 'Dagbani', kbd: 'Kabardian', yao: 'Yao', mos: 'Mooré', luy: 'Luluhia', ilp: 'Iranun', mdh: 'Maguindanaon' }
for (const [code, name] of Object.entries(NAMES)) {
  const pack = { _meta: { lang: code, name, batch: 'draft-mt-140', source: 'AI draft translation (Claude Opus 5.5), 10 Dec 2026, interface strings only, never reviewed by a speaker', status: 'draft-mt', mark: 'machine', glossary: `scripts/anylang/draft-mt-140/glossary/${code}.json`, note: 'Partial pack: a missing key shows English. Shown with the label «ترجمة آلية — تحتاج مراجعة» (shared/static-ui.ts DRAFT_MT).' } }
  for (const line of fs.readFileSync(path.join(here, 'lines', `${code}.txt`), 'utf8').split('\n').filter(Boolean)) {
    const i = line.indexOf('|')
    const [t, k] = keys[Number(line.slice(0, i))]
    ;(pack[t] ??= {})[k] = line.slice(i + 1)
  }
  fs.writeFileSync(path.join(root, 'scripts/anylang/ui-human-1.3.1', `${code}.json`), JSON.stringify(pack, null, 1) + '\n')
  console.log(code, Object.values(pack).slice(1).reduce((n, r) => n + Object.keys(r).length, 0), 'lines')
}
