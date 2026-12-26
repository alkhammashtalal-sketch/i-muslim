// A page of «حبر» in the shell's own scroller (theme/kit/shell.ts: the library's, a hadith's) gives its whole room and its foot itself.
// The current look's rules for that scroller (v2-shell.css, page-edges.css, and the premium's polish-g1.css) must not reach it: the
// page's own foot goes 34 points down to the glass (kit.css .ik-page), and theirs on top of it took it 34 more, off the phone.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, it } from 'vitest'

const read = (p: string) => readFileSync(path.resolve(__dirname, '../../web/src', p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rules = (css: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, s, b]) => s.split(/,(?![^(]*\))/).map((x) => [x.trim(), b] as const))
/** Classes, attributes and pseudo-classes, then elements: what these sheets' selectors are made of. */
const weight = (s: string) => {
  const flat = s.replace(/:not\(([^)]*)\)/g, ' $1 ')
  return (flat.match(/\.[\w-]+|\[[^\]]+\]|:[a-z-]+/g) ?? []).length * 100 + (flat.replace(/\[[^\]]+\]|[.:][\w-]+/g, ' ').match(/[a-z]+/g) ?? []).length
}

it('stands over every rule of the current look on the shell’s scroller', () => {
  const host = rules(read('theme/kit/kit.css')).filter(([s]) => s.includes('.ik-host'))
  expect(host).toHaveLength(1)
  expect(host[0][1]).toMatch(/margin-bottom: 0;\s*padding: 0;/)
  const others = ['styles/v2-shell.css', 'styles/app.css', 'v2/daily/page-edges.css', 'v2/daily/tools.css', 'v2/polish/polish-g1.css']
    .flatMap((f) => rules(read(f)))
    .filter(([s, b]) => /(?:\.scroll|\.dt-page|\.reader)(?![\w-])[^\s>]*$/.test(s) && /(?:^|[\s;])(?:margin|padding)(?:-bottom)?:/.test(b))
  expect(others.length).toBeGreaterThan(3)
  for (const [s] of others) expect(weight(host[0][0]), s).toBeGreaterThan(weight(s))
})
