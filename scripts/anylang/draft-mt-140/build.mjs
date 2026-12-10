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
  // MERGE, never overwrite: the lines of the earlier pack (base/<code>.json = the pack at 641ba014d) are kept; a line of this draft is
  // added only where the base has none. Keys where both exist are listed in the glossary notes (kept: the base's line).
  const bf = path.join(here, 'base', `${code}.json`)
  const overlap = []
  if (fs.existsSync(bf)) {
    const base = JSON.parse(fs.readFileSync(bf, 'utf8'))
    if (base._meta?.uncertain) pack._meta.baseUncertain = base._meta.uncertain
    pack._meta.baseStatus = base._meta?.status
    for (const [t, rows] of Object.entries(base)) {
      if (t === '_meta') continue
      for (const [k, v] of Object.entries(rows)) {
        if (pack[t]?.[k] !== undefined && pack[t][k] !== v) overlap.push({ key: `${t}#${k}`, kept: v, draft: pack[t][k] })
        ;(pack[t] ??= {})[k] = v
      }
    }
    const gf = path.join(here, 'glossary', `${code}.json`)
    const g = JSON.parse(fs.readFileSync(gf, 'utf8'))
    g.keptOverReplaced = overlap
    g.note2 = 'Merged with the pack at 641ba014d (base/): every old line kept; the new draft only adds lines the old pack lacked. keptOverReplaced lists keys where both existed and differed (old kept).'
    fs.writeFileSync(gf, JSON.stringify(g, null, 1) + '\n')
  }
  fs.writeFileSync(path.join(root, 'scripts/anylang/ui-human-1.3.1', `${code}.json`), JSON.stringify(pack, null, 1) + '\n')
  console.log(code, Object.values(pack).slice(1).reduce((n, r) => n + Object.keys(r).length, 0), 'lines')
}
