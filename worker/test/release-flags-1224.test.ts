// The build switches in one file (QUEUE 24 Dec 2026 15:55): web/release-flags.json, read by web/vite.config.ts for every
// build, dev server and gate run, so what is checked is what ships.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import FLAGS from '../../web/release-flags.json'
import { FLAG_TABLES } from '../../web/flag-packs'
import { applyReleaseFlags, TRIAL_META, trialOf } from '../../web/release-flags'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const store = FLAGS.store as Record<string, string>
const premium = FLAGS.premium as Record<string, string>

describe('web/release-flags.json', () => {
  it('names every switch the code reads, each once, and no other', () => {
    const said = execFileSync('git', ['grep', '-hoE', '(import\\.meta\\.env|process\\.env|env)\\.VITE_[A-Z0-9_]+', '--', 'web/src', 'web/vite.config.ts', 'web/native-build.ts', 'shared'], { cwd: ROOT, encoding: 'utf8' })
    const read_ = [...new Set(said.trim().split('\n').map((x) => x.replace(/^.*\.VITE_/, 'VITE_')))].sort()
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
  it('the store’s set when none is named; «off» is not set at all, so such a build is the one without the switch', () => {
    const env: Record<string, string | undefined> = {}
    expect(applyReleaseFlags(env)).toBe('store')
    expect(env).toEqual(Object.fromEntries(Object.entries(store).filter(([, v]) => v !== 'off')))
    expect(trialOf(env)).toBe('')
  })
  it('premium by name; a native build of it is a trial while the store’s differs', () => {
    const env: Record<string, string | undefined> = { RELEASE_FLAGS: 'premium' }
    applyReleaseFlags(env)
    for (const [k, v] of Object.entries(premium)) expect(env[k], k).toBe(v === 'off' ? undefined : v)
    const differs = Object.keys(store).filter((k) => store[k] !== premium[k])
    expect(trialOf(env)).toBe(differs.map((k) => `${k}=${premium[k]}`).join(' '))
  })
  it('a switch set by hand wins and is told; a test hook too; a name not in the file stops the build', () => {
    const env: Record<string, string | undefined> = { RELEASE_FLAGS: 'premium', VITE_POLISH_ASK: 'off' }
    applyReleaseFlags(env)
    expect(env.VITE_POLISH_ASK).toBe('off')
    expect(trialOf({ VITE_SKY_TEST: '1' })).toContain('VITE_SKY_TEST=1')
    expect(trialOf({ VITE_POLISH_ASK: store.VITE_POLISH_ASK === 'on' ? 'off' : 'on' })).toMatch(/^VITE_POLISH_ASK=/)
    expect(() => applyReleaseFlags({ RELEASE_FLAGS: 'stores' })).toThrow(/store or premium/)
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
  it('a trial never ships: both scripts refuse the mark vite writes', () => {
    expect(TRIAL_META).toBe('muslim-flags')
    for (const f of ['web/scripts/ios-build.sh', 'web/scripts/android-build.sh']) expect(read(f), f).toMatch(new RegExp(`if grep -q 'name="${TRIAL_META}"'[\\s\\S]{0,420}exit 1`))
  })
})
