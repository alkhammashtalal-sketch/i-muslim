// The command line of scripts/i18n/complete.ts (zero missing, add-on 0072-add157 §7.1):
//   cd worker && npx vite-node ../scripts/i18n/complete-cli.ts -- [--json <out.json>] [--gate] [--write-baseline]
// Prints each language's completeness; --gate exits 1 on a gap beyond scripts/i18n/complete-baseline.json or a stale
// entry in it; --write-baseline writes the list of what each built language still lacks.
import fs from 'node:fs'
import path from 'node:path'
import { BASELINE, completeness, gate, pct, ROOT, type LangResult } from './complete'
const args = process.argv.slice(2)
const results = await completeness()
const kinds = (r: LangResult) => Object.entries(r.gaps.reduce<Record<string, number>>((a, g) => ((a[g.kind] = (a[g.kind] ?? 0) + 1), a), {})).map(([k, n]) => `${k} ${n}`).join(', ')
if (!args.includes('--quiet')) for (const r of results) console.log(`${r.lang.padEnd(3)} ${r.status.padEnd(8)} ${String(pct(r)).padStart(5)}%  ${r.total - r.gaps.length}/${r.total}  ${kinds(r)}`)
const j = args.indexOf('--json')
if (j >= 0) fs.writeFileSync(args[j + 1], JSON.stringify(results, null, 1))
if (args.includes('--write-baseline')) {
  const gaps = Object.fromEntries(results.filter((r) => r.status === 'built' && r.gaps.length).map((r) => [r.lang, r.gaps.map((g) => g.id).sort()]))
  fs.writeFileSync(BASELINE, JSON.stringify({ _about: 'scripts/i18n/complete.ts: what each built language still lacks (add-on 0072-add157 §7.1). The gate fails on a gap not listed here and on an entry here that is no longer a gap; a language enters the release only when its list is empty.', gaps }, null, 1) + '\n')
  console.log(`baseline: ${Object.values(gaps).reduce((a, g) => a + g.length, 0)} gaps in ${Object.keys(gaps).length} languages → ${path.relative(ROOT, BASELINE)}`)
}
if (args.includes('--gate')) {
  const { fresh, stale } = gate(results)
  for (const x of fresh.slice(0, 60)) console.error(`NEW GAP  ${x}`)
  for (const x of stale.slice(0, 60)) console.error(`STALE    ${x} (no longer a gap: remove it from scripts/i18n/complete-baseline.json)`)
  if (fresh.length || stale.length) {
    console.error(`i18n gate: ${fresh.length} new gap(s), ${stale.length} stale baseline entr(y/ies)`)
    process.exit(1)
  }
  console.log('i18n gate: no gap beyond the baseline')
}
