// The later languages' packs against every table (scripts/i18n/pack-lib.ts): what each lacks and what is wrong.
//   cd worker && npx vite-node ../scripts/i18n/pack-check.ts [<code> …] [--all-problems]
// Exits 1 when a built language (shared/langs.ts) has a problem; a waiting one is reported only.
import { langEntry, PACK_LANGS } from '../../shared/langs'
import { checkPack, loadTables, readPack } from './pack-lib'

const args = process.argv.slice(2)
const codes = args.filter((a) => !a.startsWith('--'))
const tables = [...(await loadTables()).values()]
let bad = false
for (const code of codes.length ? codes : PACK_LANGS) {
  const pack = readPack(code)
  const { problems, needed, done } = checkPack(code, pack ?? {}, tables)
  const kinds: Record<string, number> = {}
  for (const p of problems) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1
  const status = langEntry(code)?.status
  console.log(`${code} (${status}): ${done}/${needed} strings${pack ? '' : ' (no pack)'}; ${problems.length ? Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ') : 'no problem'}`)
  const show = problems.filter((p) => p.kind !== 'missing' || args.includes('--all-problems'))
  for (const p of show.slice(0, args.includes('--all-problems') ? 1e6 : 40)) console.log(`  ${p.kind}\t${p.table}\t${p.key}${p.detail ? `\t${p.detail}` : ''}`)
  if (status === 'built' && problems.length) bad = true
}
process.exit(bad ? 1 : 0)
