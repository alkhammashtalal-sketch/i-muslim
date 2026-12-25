// Every style sheet the app's first code reaches is in the two lists of the first screen (web/src/styles/boot-css-web.ts
// and boot-css-native.ts). One left out makes a second file at start, after the first and out of its place in the
// cascade: budget-0072-add160 sees it, but only in a build of the three, and only once the branches are together
// (page-edges.css, 25 December). Here the imports are read as they are written, in a second.
import fs from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const SRC = path.resolve(import.meta.dirname, '../../web/src')
const bare = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
const IMPORT = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:([\w$*{][^'"`;]*?)\s*from\s*)?['"]([^'"]+)['"]/g
/** A `{ type A, type B }`, which the build drops. */
const onlyTypes = (names: string | undefined) => !!names && /^\{/.test(names.trim()) && names.replace(/[{}]/g, '').split(',').map((x) => x.trim()).filter(Boolean).every((x) => x.startsWith('type '))
/** The file an import names, or a package's style sheet by its own name; null for a package's code. */
function fileOf(from: string, spec: string): string | null {
  if (!spec.startsWith('.')) return spec.endsWith('.css') ? spec : null
  const base = path.resolve(path.dirname(from), spec.replace(/\?.*$/, ''))
  return [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null
}
/** The style sheets a module reaches without a lazy import, each with the module that imports it. */
function sheetsFrom(entry: string): Map<string, string> {
  const by = new Map<string, string>([[path.join(SRC, entry), '']])
  for (const f of by.keys()) {
    if (!/\.tsx?$/.test(f)) continue
    for (const [, type, names, spec] of bare(fs.readFileSync(f, 'utf8')).matchAll(IMPORT)) {
      const to = type || onlyTypes(names) ? null : fileOf(f, spec)
      if (to && !by.has(to)) by.set(to, f)
    }
  }
  return new Map([...by].filter(([f]) => f.endsWith('.css')))
}
const listed = (f: string) =>
  [...fs.readFileSync(path.join(SRC, 'styles', f), 'utf8').matchAll(/^import '([^']+\.css)'$/gm)].map(([, p]) => (p.startsWith('.') ? path.resolve(SRC, 'styles', p) : p))

it('every style sheet main.tsx reaches at start is listed in both, once', () => {
  const reached = sheetsFrom('main.tsx')
  expect(reached.size).toBeGreaterThan(50)
  for (const f of ['boot-css-web.ts', 'boot-css-native.ts']) {
    const list = listed(f)
    expect(new Set(list).size, f).toBe(list.length)
    expect([...reached].filter(([css]) => !list.includes(css)).map(([css, from]) => `${path.relative(SRC, css)}, from ${path.relative(SRC, from)}`), f).toEqual([])
  }
})
