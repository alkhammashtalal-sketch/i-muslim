// The build switches in one file (QUEUE 24 Dec 2026 15:55): web/release-flags.json, read by web/vite.config.ts for every
// build, dev server and gate run, so what is checked is what ships.
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import FLAGS from '../../web/release-flags.json'
import { FLAG_TABLES } from '../../web/flag-packs'
import { applyReleaseFlags, FLAGS_META, flagsMark, SHIPS, trialOf } from '../../web/release-flags'
import { NATIVE_API_DEFAULT } from '../../web/native-build'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const store = FLAGS.store as Record<string, string>
const premium = FLAGS.premium as Record<string, string>
/** What goes out: the build that names no set. */
const ships = FLAGS[FLAGS.ships as 'store' | 'premium'] as Record<string, string>
/** A shell that says no more than this, once the build has read the list: the environment of the build that ships (vite.config.ts applies
 *  the list before it marks a build), whichever switches it has on. */
const shell = (says: Record<string, string> = {}) => {
  const env: Record<string, string | undefined> = { ...says }
  applyReleaseFlags(env)
  return env
}

describe('web/release-flags.json', () => {
  it('names every switch the code reads, each once, and no other', () => {
    const said = execFileSync('git', ['grep', '-hoE', '(import\\.meta\\.env|process\\.env|env)\\.VITE_[A-Z0-9_]+', '--', 'web/src', 'web/vite.config.ts', 'web/native-build.ts', 'shared'], { cwd: ROOT, encoding: 'utf8' })
    const read_ = [...new Set(said.trim().split('\n').map((x) => x.replace(/^.*\.VITE_/, 'VITE_')))].sort()
    expect([FLAGS.ships, SHIPS]).toEqual([expect.stringMatching(/^(store|premium)$/), FLAGS.ships])
    const named = [...Object.keys(store), ...FLAGS.test_only, ...FLAGS.settings]
    expect(new Set(named).size).toBe(named.length)
    expect([...named].sort()).toEqual(read_)
    expect(Object.keys(premium)).toEqual(Object.keys(store))
  })
  it('premium: every premium screen on, by the value its own code asks for; what waits for a word stays off', () => {
    for (const [k, v] of Object.entries(premium)) {
      if (/^VITE_POLISH_/.test(k)) expect(v, k).toBe('on')
      if (v === 'off') continue
      const asked = execFileSync('git', ['grep', '-hF', `import.meta.env.${k} === '${v}'`, '--', 'web/src'], { cwd: ROOT, encoding: 'utf8' })
      expect(asked, k).not.toBe('')
    }
    for (const [env, on] of Object.values(FLAG_TABLES)) expect(premium[env], env).toBe(on)
    for (const k of ['VITE_LESSONS_PAINTED', 'VITE_NEW_MUSLIM_QUESTIONS', 'VITE_FAST_TOMORROW_CARD']) expect([store[k], premium[k]], k).toEqual(['off', 'off'])
  })
})

describe('applyReleaseFlags, trialOf', () => {
  it('the set that ships when none is named; «off» is not set at all, so such a build is the one without the switch', () => {
    const env: Record<string, string | undefined> = {}
    expect(applyReleaseFlags(env)).toBe(FLAGS.ships)
    expect(env).toEqual(Object.fromEntries(Object.entries(ships).filter(([, v]) => v !== 'off')))
    expect(trialOf(env)).toBe('')
  })
  it('either set by name; a native build of the other one is a trial, every switch it differs in told', () => {
    for (const [name, set] of [['store', store], ['premium', premium]] as const) {
      const env: Record<string, string | undefined> = { RELEASE_FLAGS: name }
      expect(applyReleaseFlags(env)).toBe(name)
      for (const [k, v] of Object.entries(set)) expect(env[k], k).toBe(v === 'off' ? undefined : v)
      const differs = Object.keys(ships).filter((k) => ships[k] !== set[k])
      expect(trialOf(env)).toBe(differs.map((k) => `${k}=${set[k]}`).join(' '))
      expect(trialOf(env) === '', name).toBe(name === FLAGS.ships)
    }
  })
  it('a switch set by hand wins and is told; a test hook too; a name not in the file stops the build', () => {
    const env: Record<string, string | undefined> = { RELEASE_FLAGS: 'premium', VITE_POLISH_ASK: 'off' }
    applyReleaseFlags(env)
    expect(env.VITE_POLISH_ASK).toBe('off')
    expect(trialOf({ VITE_SKY_TEST: '1' })).toContain('VITE_SKY_TEST=1')
    expect(trialOf({ VITE_POLISH_ASK: ships.VITE_POLISH_ASK === 'on' ? 'off' : 'on' })).toMatch(/^VITE_POLISH_ASK=/)
    expect(() => applyReleaseFlags({ RELEASE_FLAGS: 'stores' })).toThrow(/store or premium/)
  })
})

describe('the gate’s two runs (web/scripts/gate-specs.mjs)', () => {
  it('every test is in one job and only one: the phone’s and the desktop’s in the store’s run, the phone’s alone in the premium one', () => {
    const shard = (set: string, i: number, n: number) => execFileSync('node', ['scripts/gate-specs.mjs', 'shard', set, String(i), String(n)], { cwd: path.join(ROOT, 'web'), encoding: 'utf8' }).trim()
    const all = (set: string, n: number) => Array.from({ length: n }, (_, k) => shard(set, k + 1, n))
    const parts = (project: string, of: number) => Array.from({ length: of }, (_, k) => `--project=${project} --shard=${k + 1}/${of}`)
    // the long ones apart, each split over its own jobs (LONG): 4 + 2 + 3 of the nineteen
    expect(all('store', 19)).toEqual([...parts('mobile', 8), ...parts('desktop', 2), ...parts('mobile', 4), ...parts('mobile', 2), ...parts('mobile', 3)])
    expect(all('premium', 4)).toEqual(parts('mobile', 4))
    expect(all('store', 4)).toEqual(['--shard=1/4', '--shard=2/4', '--shard=3/4', '--shard=4/4'])
  })
  it('each job’s own list: on the phone a long spec is in its own jobs and in no other, every other spec in all eight of the rest; on the desktop all are', () => {
    const list = (kind: string, i: number, n: number) => execFileSync('node', ['scripts/gate-specs.mjs', kind, 'store', String(i), String(n)], { cwd: path.join(ROOT, 'web'), encoding: 'utf8' }).split('\n').filter(Boolean)
    const long = ['langs-lessons-0072-add157', 'overlap-0072-add263', 'v2-0072-visual-audit'].map((f) => `e2e/${f}.spec.ts`)
    for (const kind of ['dev', 'preview']) {
      const whole = run(kind, 'store').filter(Boolean)
      for (const i of [1, 8]) expect(list(kind, i, 19)).toEqual(whole.filter((f) => !long.includes(f)))
      for (const i of [9, 10]) expect(list(kind, i, 19)).toEqual(whole)
      const own = [11, 12, 13, 14, 15, 16, 17, 18, 19].map((i) => list(kind, i, 19))
      expect(own).toEqual(kind === 'preview' ? own.map(() => []) : [...Array(4).fill([long[0]]), ...Array(2).fill([long[1]]), ...Array(3).fill([long[2]])])
    }
    // Playwright divides a file over its jobs by test only where the file says its tests may run apart
    for (const f of long) expect(read(`web/${f}`), f).toMatch(/^test\.describe\.configure\(\{ mode: 'parallel' \}\)/m)
    // a run of named specs is one job with all it was asked for
    expect(list('dev', 1, 1)).toEqual(run('dev', 'store'))
  })
  const run = (kind: string, set: string) => execFileSync('node', ['scripts/gate-specs.mjs', kind, set], { cwd: path.join(ROOT, 'web'), encoding: 'utf8' }).trim().split('\n')
  const lists = { store: [...run('dev', 'store'), ...run('preview', 'store')], premium: [...run('dev', 'premium'), ...run('preview', 'premium')] }
  const all = fs.readdirSync(path.join(ROOT, 'web/e2e')).filter((f) => f.endsWith('.spec.ts')).map((f) => `e2e/${f}`)

  it('no spec is left out of both, but the first-screen lock, which runs on the phone’s build', () => {
    expect(all.filter((f) => !lists.store.includes(f) && !lists.premium.includes(f))).toEqual(['e2e/v2-0072-first-screen-lock.spec.ts'])
    expect(all.length).toBeGreaterThan(200)
    for (const l of Object.values(lists)) expect(new Set(l).size).toBe(l.length)
  })
  it('what leaves the store’s run is a premium screen’s own spec: its header builds with a switch that is on in premium and off in the store', () => {
    const left = all.filter((f) => lists.premium.includes(f) && !lists.store.includes(f))
    expect(left).toContain('e2e/times-premium-140.spec.ts')
    for (const f of left) {
      const h = read(`web/${f}`).split('\n').slice(0, 40).join('\n')
      const own = [...h.matchAll(/\b(VITE_[A-Z0-9_]+)=(\w+)/g)].filter((m) => m[1] in store)
      expect(own.some((m) => premium[m[1]] === m[2] && store[m[1]] === 'off'), f).toBe(true)
    }
  })
  it('every spec of the premium run names the style its pages are drawn in: «مزخرف» or «حبر», which opens where none was chosen', () => {
    // unnamed, a painted page's spec found «حبر»'s page in its place and waited its whole time for it, twice (run 51711467970: the
    // goals', the mosques', the qibla's and the empty pages' whole files)
    for (const f of lists.premium) expect(read(`web/${f}`), f).toMatch(/^test\.use\(\{\s*storageState: ORNATE\b|muslim\.style\.v1/m)
    expect(read('web/playwright.config.ts')).toContain(`{ name: 'muslim.style.v1', value: '{"style":"ornate","appearance":"auto"}' }`)
  })
  it('a spec that also checks what the store ships stays in the store’s run (review of 24 December)', () => {
    // the default build's half of the adhkar's reading mode, told by ADHKAR_FOCUS; the old screens' ink in WebKit
    expect(lists.store).toContain('e2e/adhkar-focus-140.spec.ts')
    expect(lists.premium).toContain('e2e/adhkar-focus-140.spec.ts')
    expect(lists.store).toContain('e2e/ink-webkit-140.spec.ts')
    expect(lists.premium).not.toContain('e2e/ink-webkit-140.spec.ts')
    // the occasions' look over the pages of each build
    for (const l of [lists.store, lists.premium]) expect(l).toContain('e2e/occasions-art-1224.spec.ts')
    // any other that says «the default build only» in a skip is in both runs
    for (const f of all) if (/test\.skip\([A-Z_0-9]+, '[^']*default build/.test(read(`web/${f}`))) expect(lists.store, f).toContain(f)
  })
  it('the specs GitHub skips for want of files outside git are named, every file whose skip at its top speaks of them', () => {
    const data = { store: run('data', 'store'), premium: run('data', 'premium') }
    expect(data.premium.sort()).toEqual(['adhkar-focus-140', 'adhkar-word-1227', 'lessons-istiraha-140', 'lessons-premium-140', 'tasbih-premium-140'].map((f) => `e2e/${f}.spec.ts`))
    expect(data.store).toContain('e2e/ink-webkit-140.spec.ts')
    for (const f of all) {
      const top = read(`web/${f}`).replace(/^test\.skip\(\n([\s\S]*?)\n\)/gm, (x) => x.replace(/\n/g, ' ')).split('\n').filter((l) => /^test\.skip\(.*(?:data\/|web\/public|the native build|the page fonts|no built data)/.test(l) && !l.includes('review shots only'))
      if (top.length && f !== 'e2e/v2-0072-first-screen-lock.spec.ts') expect([...data.store, ...data.premium], f).toContain(f)
    }
    // a spec with only some of its tests skipped for that reason is named too, apart
    const part = [...run('data-part', 'store'), ...run('data-part', 'premium')]
    expect(part).toEqual(expect.arrayContaining(['e2e/home-top-talal1216.spec.ts', 'e2e/adhkar-merge-1.3.spec.ts', 'e2e/decisions-1.3.spec.ts', 'e2e/v2-0072-nav-prev.spec.ts']))
    // WebKit, the iPhone's engine, is not on the gate's machine: a spec whole in it, one in each run, and two with some tests in it
    expect(data.store).toContain('e2e/voicemode-webkit.spec.ts')
    for (const f of ['update-prompt-ink-144', 'welcome-premium-140']) expect(part, f).toContain(`e2e/${f}.spec.ts`)
    for (const f of all) if (/\bwebkit\.launch\(|^test\.use\(\{ browserName: 'webkit'/m.test(read(`web/${f}`))) expect([...data.store, ...data.premium, ...part], f).toContain(f)
    // the native build's own (its copy of the texts, its CSP), the Complex's words, and the ink (the Mac's font engine):
    // left to the Mac, so named
    for (const f of ['qf-compliance-140', 'v2-0072-reminders', 'v2-0072-welcome-persist', 'welcome-cloud-csp-140', 'a11y-1.3', 'rules8-1224', 'ramadan-screens-1224', 'ask-286', 'qa134-ink']) expect(part, f).toContain(`e2e/${f}.spec.ts`)
    for (const f of all) if (/process\.platform (?:===|!==) 'linux'/.test(read(`web/${f}`))) expect(part, f).toContain(f)
    expect(part.filter((f) => [...data.store, ...data.premium].includes(f))).toEqual([])
  })
  it('the specs asked for by name alone, and a name that is no spec refused, never the whole list in its place', () => {
    const only = (names: string, kind = 'dev') => spawnSync('node', ['scripts/gate-specs.mjs', kind, 'store'], { cwd: path.join(ROOT, 'web'), encoding: 'utf8', env: { ...process.env, GATE_ONLY: names } })
    expect(only('e2e/v2-0072-ramadan.spec.ts e2e/v2-0050-mawaqif.spec.ts').stdout).toBe('e2e/v2-0050-mawaqif.spec.ts\ne2e/v2-0072-ramadan.spec.ts\n')
    expect(only('e2e/v2-0072-ramadan.spec.ts', 'preview').stdout).toBe('')
    expect([only('e2e/no-such.spec.ts').status, only('e2e/no-such.spec.ts').stdout]).toEqual([2, ''])
    // one of the other run's, the lock on the build, or nothing but spaces: refused, never green with nothing run
    for (const names of ['e2e/times-premium-140.spec.ts', 'e2e/v2-0072-ramadan.spec.ts e2e/times-premium-140.spec.ts', '  ']) expect([only(names).status, only(names).stdout], names).toEqual([2, ''])
    expect(only('e2e/times-premium-140.spec.ts').stderr).toContain('not in the store run')
    expect(only('').stdout.split('\n').length).toBeGreaterThan(100)
  })
  it('the workflow takes both lists from it, for the set it was asked for', () => {
    const gate = read('.github/workflows/gate-web.yml')
    // the same job's number to its list and to its part: one without the other would leave tests out, or run them twice
    const job = '$RELEASE_FLAGS ${{ matrix.shard }} ${{ strategy.job-total }}'
    expect(gate).toContain(`node scripts/gate-specs.mjs dev ${job}`)
    expect(gate).toContain(`node scripts/gate-specs.mjs preview ${job}`)
    expect(gate).toContain(`'[${Array.from({ length: 19 }, (_, k) => k + 1).join(', ')}]'`)
    expect(gate).toContain('node scripts/gate-specs.mjs data $RELEASE_FLAGS')
    expect(gate).toContain('node scripts/gate-specs.mjs shard $RELEASE_FLAGS ${{ matrix.shard }} ${{ strategy.job-total }}')
    expect(gate).not.toMatch(/playwright test \$(DEVS|PREV) (?!\$PART)/)
    expect(gate).toMatch(/POLISH_G1=1 ADHKAR_FOCUS=1/)
    // an empty list is never given to Playwright, which would run every file
    expect(gate.match(/if \[ -z "\$(?:DEVS|PREV)" \]; then .*exit 0; fi/g)).toHaveLength(2)
  })
  it('a spec whose pages the premium build draws by other code has a build of its own there: the store’s with its header’s switch alone', () => {
    const own = (set: string, only = '') => spawnSync('node', ['scripts/gate-specs.mjs', 'own', set], { cwd: path.join(ROOT, 'web'), encoding: 'utf8', env: { ...process.env, GATE_ONLY: only } }).stdout.trim()
    expect([own('premium'), own('store')]).toEqual(['VITE_ART_KIT=on', ''])
    expect([own('premium', 'e2e/art-kit-1224.spec.ts'), own('premium', 'e2e/times-premium-140.spec.ts')]).toEqual(['VITE_ART_KIT=on', ''])
    expect(read('.github/workflows/gate-web.yml')).toMatch(/OWN=\$\(node scripts\/gate-specs\.mjs own \$RELEASE_FLAGS\)\n\s+if \[ -n "\$OWN" \]; then\n\s+env RELEASE_FLAGS=store \$OWN npx vite build --outDir dist-own/)
    // and the spec opens it: every page of the kit, and those the premium build still draws by its parts
    const spec = read('web/e2e/art-kit-1224.spec.ts')
    expect(spec).toContain('if (OWN) test.use({ baseURL: OWN, storageState: ')
    expect(spec).toContain('1 clear, with every premium screen on: ')
  })
  it('a run of the units alone says so in the list, never to be read as the whole gate, and every other run keeps its jobs', () => {
    const gate = read('.github/workflows/gate-web.yml')
    expect(gate).toContain("run-name: \"${{ inputs.only == 'units' && 'units only' || inputs.only && format('named specs only, {0}', inputs.only) || '' }}\"")
    const ifOf = (job: string) => gate.match(new RegExp(`\\n  ${job}:\\n    if: \\$\\{\\{ (.*) \\}\\}\\n`))?.[1]
    expect([ifOf('cards'), ifOf('units'), ifOf('playwright')]).toEqual(['!inputs.only', "!inputs.only || inputs.only == 'units'", "inputs.only != 'units'"])
  })
})

describe('every build reads it', () => {
  it('vite.config.ts before anything reads the environment; the gate names its set; no script or workflow sets a switch of its own', () => {
    const v = read('web/vite.config.ts')
    expect(v.indexOf('applyReleaseFlags(process.env)')).toBeGreaterThan(0)
    expect(v.indexOf('applyReleaseFlags(process.env)')).toBeLessThan(v.indexOf("loadEnv(mode, here, 'VITE_')"))
    const gate = read('.github/workflows/gate-web.yml')
    expect(gate).toMatch(/RELEASE_FLAGS: \$\{\{ inputs\.flags \|\| 'store' \}\}/)
    expect(gate).toContain('options: [store, premium]')
    const own = new RegExp(`(${Object.keys(store).join('|')})=`)
    for (const f of ['.github/workflows/gate-web.yml', '.github/workflows/ios-duo.yml', 'web/scripts/ios-build.sh', 'web/scripts/android-build.sh']) expect(read(f), f).not.toMatch(own)
    expect(read('web/package.json')).not.toMatch(own)
  })
  it('test answers, another server, a switch or a hook make a native build a trial; the one that ships is marked «store»', () => {
    expect(trialOf(shell(), NATIVE_API_DEFAULT)).toBe('')
    expect(flagsMark('')).toBe('<meta name="muslim-flags" content="store" />')
    expect(trialOf(shell({ VITE_ASK_MODE: 'mock' }), NATIVE_API_DEFAULT)).toBe('VITE_ASK_MODE=mock')
    expect(trialOf(shell(), 'http://localhost:8787')).toBe('VITE_API_BASE=http://localhost:8787')
    const other = ships.VITE_POLISH_ASK === 'on' ? 'off' : 'on'
    expect(trialOf(shell({ VITE_POLISH_ASK: other, VITE_SKY_TEST: '1' }), 'https://i-muslim-v11.example')).toBe(`VITE_POLISH_ASK=${other} VITE_SKY_TEST=1 VITE_API_BASE=https://i-muslim-v11.example`)
    // whatever a switch holds, the mark stays one attribute and never reads «store»
    expect(flagsMark('VITE_SKY_TEST="store" />')).toBe('<meta name="muslim-flags" content="trial: VITE_SKY_TEST=store /" />')
    expect(read('web/vite.config.ts')).toContain('flagsMark(trialOf({ ...env, ...process.env }, apiBase))')
    expect(read('web/vite.config.ts')).toMatch(/\n\s+native && buildMark,/)
  })

  // The scripts' own check, run on an index.html: the lines are cut from the script, not rewritten here.
  const checkOf = (f: string) => read(f).match(new RegExp(`if ! grep -q 'name="${FLAGS_META}" content="store"' "\\$INDEX"; then[\\s\\S]*?\\n\\s*fi`))![0]
  it.each(['web/scripts/ios-build.sh', 'web/scripts/android-build.sh'])('%s ships the store’s mark alone: a trial and a copy with no mark are refused', (f) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flags-'))
    const index = path.join(dir, 'index.html')
    const run = (head: string) => {
      fs.writeFileSync(index, `<html><head>${head}</head></html>`)
      return spawnSync('bash', ['-euo', 'pipefail', '-c', `INDEX='${index}'\n${checkOf(f)}\necho shipped`], { encoding: 'utf8' })
    }
    expect(run(flagsMark('')).stdout).toBe('shipped\n')
    for (const head of [flagsMark('VITE_POLISH_ASK=on'), flagsMark('VITE_ASK_MODE=mock'), '']) {
      const r = run(head)
      expect([r.status, r.stdout], head).toEqual([1, ''])
      expect(r.stderr).toContain('not the store')
    }
    fs.rmSync(dir, { recursive: true })
  })
  it('an upload checks the archive itself; a deploy refuses a shell with a switch left in it', () => {
    expect(read('web/scripts/ios-build.sh')).toContain('[ "$MODE" != upload ] || INDEX="$ARCHIVE/Products/Applications/App.app/public/index.html"')
    const run = (env: Record<string, string>) => spawnSync('bash', ['scripts/deploy.sh', '--env', 'v11', '--rev', 'no-such-commit'], { cwd: ROOT, encoding: 'utf8', env: { PATH: process.env.PATH!, HOME: process.env.HOME!, ...env } })
    for (const env of [{ VITE_ASK_MODE: 'mock' }, { RELEASE_FLAGS: 'premium' }, { RELEASE_FLAGS: 'store' }, { NODE_ENV: 'development' }]) expect(run(env).stderr).toMatch(/this shell sets/)
    expect(run({ NODE_ENV: 'production' }).stderr).not.toMatch(/this shell sets/)
    expect(trialOf(shell({ NODE_ENV: 'development' }))).toBe('NODE_ENV=development')
    expect(trialOf(shell({ NODE_ENV: 'production' }))).toBe('')
    expect(run({}).stderr).not.toMatch(/this shell sets/) // it goes on, and stops at the commit that is not there
  })
})

describe('the browser specs', () => {
  // On vite dev the app's own modules are files: /src/api/base.ts holds «/api/», so a guard on that word anywhere in the
  // address stopped the module too and the page opened empty (times-wird-1.3, 15 tests, seen on the Mac 24 Dec 18:15).
  // The first-screen lock's file is not touched here: it runs on the built app, where no such file is asked for.
  it('no request guard catches the app’s own src/api, only the server’s /api/ at the root', () => {
    const own = 'http://localhost:5173/src/api/base.ts'
    const server = 'http://localhost:5173/api/hadith/65093?lang=ar'
    const dir = path.join(ROOT, 'web/e2e')
    const files = (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('v2-0072-first-screen-lock.spec.ts'))
    const bad: string[] = []
    let guards = 0
    for (const f of files) {
      const text = fs.readFileSync(path.join(dir, f), 'utf8')
      if (/\.route\(\s*['"`]\*\*\/api\/\*\*['"`]/.test(text)) bad.push(`${f}: '**/api/**'`)
      for (const [, body] of text.matchAll(/\.route\(\s*\/((?:\\.|\[(?:\\.|[^\]])*\]|[^/\n\\[])+)\//g)) {
        const re = new RegExp(body)
        if (re.test(own)) bad.push(`${f}: /${body}/`)
        if (re.test(server)) guards++
      }
    }
    expect(guards).toBeGreaterThan(40)
    expect(bad).toEqual([])
  })
})
