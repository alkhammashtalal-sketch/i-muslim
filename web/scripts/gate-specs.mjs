// The browser specs of one gate run (.github/workflows/gate-web.yml), one path a line:
//   node scripts/gate-specs.mjs <dev|preview> <store|premium>
// dev or preview: by the spec's own header, «vite preview» in it (its first 40 lines) or not, as the gate always did.
// store or premium: a spec whose header gives its build a switch (VITE_POLISH_TIMES=on npx vite build …) runs where
// web/release-flags.json has that switch on. On the store's build it waited a minute for a screen that is not there and
// failed (run 51572378105: 20 of times-premium-140's). Every other spec runs on the store's build, and so does one whose
// switch is on in neither set, so no spec is ever left out of both (worker/test/release-flags-1224.test.ts). When a
// switch goes on for the store, its specs join the store's run by themselves.
import fs from 'node:fs'
import path from 'node:path'

const WEB = path.resolve(import.meta.dirname, '..')
const FLAGS = JSON.parse(fs.readFileSync(path.join(WEB, 'release-flags.json'), 'utf8'))
/** Specs with one half for each build, told by an environment variable the gate gives in the premium run. */
export const BOTH = ['polish-g1.spec.ts']

const header = (file) => fs.readFileSync(path.join(WEB, 'e2e', file), 'utf8').split('\n').slice(0, 40)
export const kindOf = (file) => (header(file).some((l) => l.includes('vite preview')) ? 'preview' : 'dev')

/** The builds a spec's header names: each command's switches, those of release-flags.json only. */
export const buildsOf = (file) =>
  header(file)
    .map((l) => [...l.matchAll(/\b(VITE_[A-Z0-9_]+)=(\w+)/g)].filter((m) => m[1] in FLAGS.store).map((m) => [m[1], m[2]]))
    .filter((b) => b.length > 0)

/** The runs a spec belongs to. */
export function setsOf(file) {
  if (BOTH.includes(file)) return ['store', 'premium']
  const on = (set) => buildsOf(file).some((b) => b.every(([k, v]) => FLAGS[set][k] === v))
  return on('store') || !on('premium') ? ['store'] : ['premium']
}

export const specs = () => fs.readdirSync(path.join(WEB, 'e2e')).filter((f) => f.endsWith('.spec.ts')).sort()

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [kind, set] = process.argv.slice(2)
  if (!['dev', 'preview'].includes(kind) || !['store', 'premium'].includes(set)) {
    console.error('gate-specs.mjs <dev|preview> <store|premium>')
    process.exit(2)
  }
  for (const f of specs()) {
    // the first-screen lock has its own references, taken on the phone's build
    if (kind === 'preview' && f === 'v2-0072-first-screen-lock.spec.ts') continue
    if (kindOf(f) === kind && setsOf(f).includes(set)) console.log(`e2e/${f}`)
  }
}
