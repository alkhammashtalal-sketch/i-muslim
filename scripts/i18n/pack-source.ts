// The sheet a later language's translator works from (add-on 0072-add152 §3 أ3): every string a pack must hold
// (scripts/i18n/pack-lib.ts), with its English and its Arabic, table by table.
//   cd worker && npx vite-node ../scripts/i18n/pack-source.ts <out.json> [<code>]
// With a code, only what that language's pack still lacks (by the check).
import fs from 'node:fs'
import { checkPack, loadTables, needsOf, readPack } from './pack-lib'

const [out, code] = process.argv.slice(2)
if (!out) throw new Error('usage: pack-source.ts <out.json> [<code>]')
const tables = [...(await loadTables()).values()]
const lacking = code ? new Set(checkPack(code, readPack(code) ?? {}, tables).problems.filter((p) => p.kind === 'missing').map((p) => `${p.table}\u0000${p.key}`)) : null
const rows = tables.flatMap((t) =>
  needsOf(t)
    .needs.filter((n) => !lacking || lacking.has(`${t.id}\u0000${n.key}`))
    .map((n) => ({ table: t.id, key: n.key, en: n.en, ar: n.ar, ...(n.plural ? { plural: n.plural } : {}) })),
)
fs.writeFileSync(out, JSON.stringify(rows, null, 1))
const chars = rows.reduce((a, r) => a + r.en.length, 0)
console.log(`${rows.length} strings in ${new Set(rows.map((r) => r.table)).size} tables, ${chars} English characters → ${out}`)
