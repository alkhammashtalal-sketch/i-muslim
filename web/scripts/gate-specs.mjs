// The browser specs of one gate run (.github/workflows/gate-web.yml), one path a line:
//   node scripts/gate-specs.mjs <dev|preview> <store|premium> [<i> <n>]
//   node scripts/gate-specs.mjs <data|data-part> <store|premium>
//   node scripts/gate-specs.mjs shard <store|premium> <i> <n>
//   node scripts/gate-specs.mjs own <store|premium>
// dev or preview: by the spec's own header, «vite preview» in it (its first 40 lines) or not, as the gate always did.
// store or premium: a spec whose header gives its build a switch (VITE_POLISH_TIMES=on npx vite build …) runs where
// web/release-flags.json has that switch on. On the store's build it waited a minute for a screen that is not there and
// failed (run 51572378105: 20 of times-premium-140's). Every other spec runs on the store's build, and so does one whose
// switch is on in neither set, so no spec is ever left out of both (worker/test/release-flags-1224.test.ts). When a
// switch goes on for the store, its specs join the store's run by themselves.
// data: the run's specs that skip themselves whole for want of files outside git (data/processed above all; GitHub never
// has them) or of WebKit, the iPhone's engine (the gate installs Chrome alone): green there says nothing about them, so
// the gate names them and the Mac runs them. data-part: the specs where only some of the tests, or one line of a test,
// are left to the Mac: for want of those files, of WebKit, of the native build (its copy of the texts, its CSP), or of
// the Mac's own font engine (the ink is measured there: Linux draws it 1.5–2 px off).
// shard: Playwright's arguments for job i of n (jobOf); dev or preview with the same i and n: the specs of that job alone.
// own: the switches of the build that a spec of the run has to itself (OWN), as its header gives them; nothing when it has none.
// GATE_ONLY=«e2e/a.spec.ts e2e/b.spec.ts»: the lists hold these alone; a name that is no spec
// here, or one of the other run's, is refused, so a run of named specs is never green for having run nothing.
import fs from 'node:fs'
import path from 'node:path'

const WEB = path.resolve(import.meta.dirname, '..')
const FLAGS = JSON.parse(fs.readFileSync(path.join(WEB, 'release-flags.json'), 'utf8'))
/** Specs with one half for each build, told by an environment variable the gate gives in the premium run, or that measure
 *  every page as each build draws it (clock-1225: the same pages stand on another ground where a switch is on;
 *  occasions-art-1224: the occasions' look over the pages of each; offline-line-1227: «no connection» under each one's heads). */
export const BOTH = ['adhkar-focus-140.spec.ts', 'clock-1225.spec.ts', 'fold-1228.spec.ts', 'occasion-icon-1228.spec.ts', 'occasions-art-1224.spec.ts', 'offline-line-1227.spec.ts', 'rules-screens-1225.spec.ts', 'search-focus-1227.spec.ts']
/** Specs that measure the store's screens though their header's build has a switch of its own: ink-webkit-140 opens the
 *  adhkar list, the times, the goals and the settings as they ship, and the reading mode only where the build has it.
 *  polish-g1: its two halves are the store's build and the store's with VITE_POLISH_G1=on alone, both on the Mac (its rows come
 *  from data/processed). The premium build draws those pages by other switches (the adhkar's reading mode, the goals, the painted
 *  heads), each with its own spec: there all it looked for was never on the page (the Mac's round of 27 December 2026). */
export const STORE = ['ink-webkit-140.spec.ts', 'polish-g1.spec.ts']

/** Specs whose pages the premium run draws by other code: they have a build of their own there, the store's with the switches
 *  of their header alone (OWN_URL). With every premium screen on, the art kit is seen on four of its fifteen pages, and 36
 *  of its 48 tests waited three minutes each, twice, for a page that is not in that build (run 51784193899). */
export const OWN = ['art-kit-1224.spec.ts']

/** The specs whose tests take minutes each, and the jobs each is split over in the store's run (each file runs its tests in
 *  parallel mode, so Playwright's shards divide it by test). Measured in runs 51688866356 and 51711298813: the lessons in 30
 *  languages 218 minutes, the visual audit over 100, the overlap sweeps 115 and 20, and the other 240 files 230 together.
 *  In Playwright's own shards the first three each fell whole into one job, which ran for hours while the rest had ended. */
export const LONG = { 'langs-lessons-0072-add157.spec.ts': 4, 'overlap-0072-add263.spec.ts': 2, 'v2-0072-visual-audit.spec.ts': 3 }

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
  if (STORE.includes(file)) return ['store']
  const on = (set) => buildsOf(file).some((b) => b.every(([k, v]) => FLAGS[set][k] === v))
  return on('store') || !on('premium') ? ['store'] : ['premium']
}

/** True where the whole file is skipped for want of files that are not in git: data/processed, the page fonts and layers
 *  built from data/raw, the native build, or Playwright's WebKit. A test.skip at the top of the file on what it looked
 *  for. */
export const needsData = (file) => /^test\.skip\(\s*(?:!HAVE\w*|!HAS_\w+|!HERE\b|!have|!here|!fontsHere|!fs\.existsSync\()/m.test(fs.readFileSync(path.join(WEB, 'e2e', file), 'utf8'))

/** True where some of a file's tests, not the whole of it, skip themselves for that reason: the skip stands in the test
 *  (`!baseURL ||` is WEBKIT_BASE_URL's, the https server WebKit is shown). And where the skip, or the line, is the ink's,
 *  measured with the Mac's font engine alone (process.platform). */
export const needsDataPart = (file) =>
  !needsData(file) &&
  /^[ \t]+(?:test\.skip\(\s*(?:!HAVE\w*|!HAS_\w+|!HERE\b|!have|!here|!fontsHere|!IP_HERE|!\(await isNativeBuild\(|!\/http-equiv=|!fs\.existsSync\(|!baseURL \|\||process\.platform === 'linux')|if \(process\.platform !== 'linux'\) (?:expect\(|return r\.bad))/m.test(
    fs.readFileSync(path.join(WEB, 'e2e', file), 'utf8'),
  )

export const specs = () => fs.readdirSync(path.join(WEB, 'e2e')).filter((f) => f.endsWith('.spec.ts')).sort()

/** Job i of n: Playwright's arguments and the specs it takes, every test in one job and only one. The premium specs are the
 *  phone's alone. In the store's run each spec of LONG has its own jobs on the phone, an eighth of the jobs take the
 *  desktop's tests (most specs skip there: run 51572378105), those of LONG among them, and the rest the phone's others. */
export function jobOf(set, i, n) {
  if (!(Number.isInteger(i) && Number.isInteger(n) && i >= 1 && i <= n)) throw new Error(`gate-specs.mjs: shard ${i} of ${n}`)
  const all = () => true
  if (set === 'premium') return { args: `--project=mobile --shard=${i}/${n}`, takes: all }
  const desktop = Math.floor(n / 8)
  const long = Object.values(LONG).reduce((a, b) => a + b, 0)
  const phone = n - desktop - long
  if (!desktop || phone < 1) return { args: `--shard=${i}/${n}`, takes: all }
  if (i <= phone) return { args: `--project=mobile --shard=${i}/${phone}`, takes: (f) => !(f in LONG) }
  if (i <= phone + desktop) return { args: `--project=desktop --shard=${i - phone}/${desktop}`, takes: all }
  let k = i - phone - desktop
  for (const [file, jobs] of Object.entries(LONG)) {
    if (k <= jobs) return { args: `--project=mobile --shard=${k}/${jobs}`, takes: (f) => f === file }
    k -= jobs
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [kind, set, i, n] = process.argv.slice(2)
  if (kind === 'shard' && ['store', 'premium'].includes(set)) {
    console.log(jobOf(set, Number(i), Number(n)).args)
    process.exit(0)
  }
  // the whole run's list, or one job's part of it
  const takes = i === undefined ? () => true : jobOf(set, Number(i), Number(n)).takes
  if (!['dev', 'preview', 'data', 'data-part', 'own'].includes(kind) || !['store', 'premium'].includes(set)) {
    console.error('gate-specs.mjs <dev|preview|data|data-part> <store|premium> [<i> <n>] | shard <store|premium> <i> <n> | own <store|premium>')
    process.exit(2)
  }
  const only = (process.env.GATE_ONLY ?? '').split(/\s+/).filter(Boolean).map((f) => f.replace(/^(web\/)?e2e\//, ''))
  // the first-screen lock has its own references, taken on the phone's build
  const LOCK = 'v2-0072-first-screen-lock.spec.ts'
  const unknown = only.filter((f) => !specs().includes(f))
  const other = only.filter((f) => !unknown.includes(f) && (f === LOCK ? kindOf(f) !== 'dev' : !setsOf(f).includes(set)))
  if (unknown.length || other.length || (process.env.GATE_ONLY && !only.length)) {
    console.error(`gate-specs.mjs: ${[unknown.length ? `no such spec: ${unknown.join(' ')}` : '', other.length ? `not in the ${set} run: ${other.join(' ')}` : ''].filter(Boolean).join('; ') || 'GATE_ONLY names no spec'}`)
    process.exit(2)
  }
  if (kind === 'own') {
    const mine = OWN.filter((f) => setsOf(f).includes(set) && (!only.length || only.includes(f)))
    console.log([...new Set(mine.flatMap((f) => buildsOf(f).flat().map(([k, v]) => `${k}=${v}`)))].join(' '))
    process.exit(0)
  }
  for (const f of specs()) {
    if (only.length && !only.includes(f)) continue
    if (kind !== 'dev' && f === LOCK) continue
    if ((kind === 'data' ? needsData(f) : kind === 'data-part' ? needsDataPart(f) : kindOf(f) === kind) && setsOf(f).includes(set) && takes(f)) console.log(`e2e/${f}`)
  }
}
