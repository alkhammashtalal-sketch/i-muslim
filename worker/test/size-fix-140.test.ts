// The Android app folder's limit (budget-0072-add160, FOLDER_LIMIT 143,000,000, Talal 1 Dec 21:01) with the premium
// switches off (the coordinator's size review of 15 Dec): each premium screen's strings ride in the 22 packs, and only
// that screen's code, behind its switch, reads them. web/flag-packs.ts drops those tables from the packs' chunks in a
// build with the switch off and keeps the pack byte for byte with it on. These tests hold the list to what the code
// does: every table there exists, is read only inside its screen's folder, and that folder is reached from outside only
// by a lazy import under its own switch.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dropFlagTables, FLAG_TABLES } from '../../web/flag-packs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PACKS = path.join(ROOT, 'web/src/i18n/packs')
const SRC = path.join(ROOT, 'web/src')
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(d, e.name)] : []))
const FILES = walk(SRC)
const rel = (f: string) => path.relative(ROOT, f).split(path.sep).join('/')
/** Every import of a file that loads code (static `import … from '…'`, `export … from '…'`, a bare `import '…'`, dynamic
 *  `import('…')`; never `import type`, which the build erases), in any quotes, resolved to the module it loads (its
 *  extension dropped, a folder to its index), with the line it is on. */
/** A quoted relative path; `n` is the quote's group number in the whole pattern (its closing quote must match). */
const Q = (n: number) => `(['"\`])(\\.[^'"\`]+)\\${n}`
function resolveTo(from: string, spec: string): string {
  const abs = path.resolve(path.dirname(from), spec)
  const bare = abs.replace(/\.(tsx?|jsx?)$/, '')
  for (const c of [bare, path.join(abs, 'index')]) if (['.ts', '.tsx'].some((x) => fs.existsSync(c + x))) return rel(c)
  return rel(bare)
}
function importsOf(file: string): { to: string; dynamic: boolean; line: number }[] {
  const src = fs.readFileSync(file, 'utf8')
  const out: { to: string; dynamic: boolean; line: number }[] = []
  const at = (i: number) => src.slice(0, i).split('\n').length
  for (const m of src.matchAll(new RegExp(`(?:^|\\n)[ \\t]*(?:import|export)(\\s+type\\b)?[^'"\`;]*?\\bfrom\\s+${Q(2)}`, 'g')))
    if (!m[1]) out.push({ to: resolveTo(file, m[3]), dynamic: false, line: at(m.index + m[0].length) })
  for (const m of src.matchAll(new RegExp(`(?:^|\\n)[ \\t]*import\\s+${Q(1)}`, 'g'))) out.push({ to: resolveTo(file, m[2]), dynamic: false, line: at(m.index + m[0].length) })
  for (const m of src.matchAll(new RegExp(`import\\s*\\(\\s*${Q(1)}`, 'g'))) out.push({ to: resolveTo(file, m[2]), dynamic: true, line: at(m.index) })
  return out
}

describe('the premium strings out of a build with their switch off (web/flag-packs.ts)', () => {
  const ids = Object.keys(FLAG_TABLES)
  it('every table listed is in each of the 22 packs; off, only those tables leave and every other string stays; on, the pack as it is', () => {
    const packs = fs.readdirSync(PACKS).filter((f) => f.endsWith('.json'))
    expect(packs).toHaveLength(22)
    const allOn = Object.fromEntries(Object.values(FLAG_TABLES).map(([k, v]) => [k, v]))
    for (const f of packs) {
      const src = fs.readFileSync(path.join(PACKS, f), 'utf8')
      const pack = JSON.parse(src)
      for (const id of ids) expect(Object.keys(pack[id] ?? {}).length, `${f} ${id}`).toBeGreaterThan(0)
      expect(dropFlagTables(src, allOn), f).toBeNull()
      const off = JSON.parse(dropFlagTables(src, {})!)
      const keep = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => !(k in FLAG_TABLES)))
      expect(keep(off), f).toEqual(keep(pack))
      for (const id of ids) expect(off[id], `${f} ${id}`).toBeUndefined()
      // one switch on: its tables alone come back
      for (const [env, v] of new Set(Object.values(FLAG_TABLES).map((x) => x.join('=')))
        .values()
        .map((x) => x.split('=') as [string, string])) {
        const one = JSON.parse(dropFlagTables(src, { [env]: v })!)
        for (const id of ids) expect(id in one, `${f} ${id} with ${env}`).toBe(FLAG_TABLES[id][0] === env)
      }
    }
  })
  it('each table is read only by code that is reached from the rest of the app by a lazy import under its own switch', () => {
    const noExt = (f: string) => f.replace(/\.tsx?$/, '')
    const graph = new Map(FILES.map((f) => [noExt(rel(f)), { file: f, imports: importsOf(f) }]))
    for (const id of ids) {
      const [env, v] = FLAG_TABLES[id]
      const strings = noExt(id.split('#')[0])
      // the readers: every module whose static imports reach the strings' module
      const readers = new Set([strings])
      for (let grew = true; grew; ) {
        grew = false
        for (const [m, { imports }] of graph) if (!readers.has(m) && imports.some((i) => !i.dynamic && readers.has(i.to))) readers.add(m), (grew = true)
      }
      // every way in from the rest: a dynamic import with the switch on its line or the three before
      const gate = `import.meta.env.${env} === '${v}'`
      let ways = 0
      for (const [m, { file, imports }] of graph) {
        if (readers.has(m)) continue
        const lines = fs.readFileSync(file, 'utf8').split('\n')
        for (const imp of imports)
          if (readers.has(imp.to)) {
            ways++
            expect(imp.dynamic, `${m}:${imp.line} imports ${imp.to} statically`).toBe(true)
            expect(lines.slice(Math.max(0, imp.line - 4), imp.line).join('\n'), `${m}:${imp.line} → ${imp.to}`).toContain(gate)
            // the switch alone decides it: no `||` that could open the way with the switch off
            expect(lines.slice(Math.max(0, imp.line - 4), imp.line).join('\n').split(gate)[1] ?? '', `${m}:${imp.line} → ${imp.to}`).not.toMatch(/^\s*\|\|/)
          }
      }
      expect(ways, id).toBeGreaterThan(0)
      for (const entry of ['web/src/main', 'web/src/main-native']) expect(readers.has(entry), `${id} reaches ${entry} statically`).toBe(false)
    }
  })
  it('the plugin runs in every build, with the build\'s own variables', () => {
    const vite = fs.readFileSync(path.join(ROOT, 'web/vite.config.ts'), 'utf8')
    expect(vite).toMatch(/import \{ flagPacks \} from '\.\/flag-packs\.ts'/)
    expect(vite).toMatch(/plugins: \[\n\s+outDirOf,\n[^\n]*\n\s+flagPacks\(\{ \.\.\.process\.env, \.\.\.env \}\),/)
  })
})
