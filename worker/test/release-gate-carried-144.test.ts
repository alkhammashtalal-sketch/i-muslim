import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { carriedCheck, isAdhanAlert, isSensitive, run } from '../../scripts/release-gate.mjs'

// The release gate's (f) (relay/w1/topics/update-prompt.md §(ب)6, build 44): Talal's phone test of build 43 counts for
// build 44 only if the adhan and alerts paths are byte-identical between the two. On a temporary git repository.
const SCRIPT = path.resolve(import.meta.dirname, '../../scripts/release-gate.mjs')
let dir = ''
// A git variable of the shell's own (GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE) would turn every command here, the gate's
// too, to that repository.
for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
const g = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const commit = (files: Record<string, string | null>, msg: string) => {
  for (const [f, s] of Object.entries(files)) {
    const p = path.join(dir, f)
    if (s === null) g('rm', '-q', f)
    else {
      fs.mkdirSync(path.dirname(p), { recursive: true })
      fs.writeFileSync(p, s)
      g('add', f)
    }
  }
  g('commit', '-q', '-m', msg)
  return g('rev-parse', '--short=9', 'HEAD')
}
const cli = (...a: string[]) => spawnSync('node', [SCRIPT, ...a], { cwd: dir, encoding: 'utf8' })
const noTests = () => ({ ok: true, total: 0, failed: 0, skipped: 0, why: '' })
const h: Record<string, string> = {}

const ADHAN = 'web/ios/App/App/AdhanScheduler.swift'
const ALERTS = 'web/src/native/notify.ts'
const WIDGET = 'web/ios/App/MuslimWidgets/SunPath.swift'
const WIDGET_TS = 'web/src/native/widget-data.ts'

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-gate-carried-'))
  g('init', '-q', '-b', 'main')
  g('config', 'user.email', 'gate@example.invalid')
  g('config', 'user.name', 'gate test')
  g('config', 'commit.gpgsign', 'false')
  h.b43 = commit({ [ADHAN]: 'adhan\n', [ALERTS]: 'export {}\n', [WIDGET]: 'sun\n', [WIDGET_TS]: 'export {}\n', 'a.txt': 'a\n' }, 'build 43')
  g('branch', 'release-134')
  g('checkout', '-q', '-b', 'widget-144')
  h.widgets = commit({ [WIDGET]: 'sun fixed\n', [WIDGET_TS]: 'export const x = 1\n', 'web/src/v2/update/UpdatePrompt.tsx': 'x\n' }, 'widget fixes and the update screen')
  g('checkout', '-q', '-b', 'touched')
  h.touched = commit({ [ALERTS]: 'export {} // one byte more\n' }, 'an alerts change')
  g('checkout', '-q', '-b', 'reverted')
  h.reverted = commit({ [ALERTS]: 'export {}\n' }, 'put back byte for byte')
  g('checkout', '-q', '-b', 'added')
  h.added = commit({ 'web/ios/App/App/AlertPlanExtra.swift': 'new\n' }, 'a new alerts file')
  g('checkout', '-q', 'widget-144')
  g('checkout', '-q', '-b', 'removed')
  h.removed = commit({ [ADHAN]: null }, 'an adhan file removed')
  g('checkout', '-q', 'widget-144')
})
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }))

describe('(f) a tested build carried: the adhan and alerts paths byte-identical', { timeout: 60_000 }, () => {
  it('the widgets’ own files are sensitive but not adhan or alerts; the alerts and adhan files are both', () => {
    for (const f of [WIDGET, WIDGET_TS, 'web/android/app/src/main/java/com/x/widget/SunWidget.java']) {
      expect(isSensitive(f), f).toBe(true)
      expect(isAdhanAlert(f), f).toBe(false)
    }
    for (const f of [ADHAN, ALERTS, 'web/ios/App/Shared/PrayerPlan.swift', 'web/ios/App/MuslimWatch/Face.swift', 'web/android/app/src/main/java/com/x/adhan/AdhanService.java', 'web/android/app/src/main/AndroidManifest.xml'])
      expect(isAdhanAlert(f), f).toBe(true)
    expect(isAdhanAlert('web/src/native/review.ts')).toBe(false)
  })
  it('widget changes alone: identical, the widgets listed apart, no failure', () => {
    const c = carriedCheck(dir, h.b43, g('rev-parse', 'widget-144'))
    expect(c).toMatchObject({ fromSha: h.b43, ancestor: true, identical: true, adhan: [] })
    expect(c.widgets.sort()).toEqual([WIDGET, WIDGET_TS].sort())
    const r = run('widget-144', { cwd: dir, carriedFrom: h.b43, base: 'release-134', runTests: noTests })
    expect(r.failures.filter((f: { kind: string }) => f.kind === 'carried')).toEqual([])
  })
  it('one byte in an alerts file fails, in every mode; put back byte for byte, it passes again', () => {
    const r = run('touched', { cwd: dir, carriedFrom: h.b43, base: 'release-134', runTests: noTests })
    expect(r.carried.identical).toBe(false)
    expect(r.failures).toContainEqual(expect.objectContaining({ kind: 'carried', where: ALERTS }))
    expect(run('reverted', { cwd: dir, carriedFrom: h.b43, base: 'release-134', runTests: noTests }).carried.identical).toBe(true)
  })
  it('an added or a removed adhan or alerts file is a change', () => {
    expect(carriedCheck(dir, h.b43, g('rev-parse', 'added')).adhan).toEqual(['web/ios/App/App/AlertPlanExtra.swift'])
    expect(carriedCheck(dir, h.b43, g('rev-parse', 'removed')).adhan).toEqual([ADHAN])
  })
  it('the CLI: --carried-from prints (f) and exits 1 on a difference; an unknown ref is a usage error', () => {
    const ok = cli('widget-144', '--carried-from', h.b43, '--base', 'release-134', '--topics', path.join(dir, 'none'))
    expect(ok.stdout).toContain(`(f) the phone test of ${h.b43} (${h.b43}) carried: adhan and alerts paths byte-identical`)
    expect(ok.stdout).toContain(`    ${WIDGET}`)
    const bad = cli('touched', '--carried-from', h.b43, '--base', 'release-134', '--topics', path.join(dir, 'none'))
    expect(bad.status).toBe(1)
    expect(bad.stdout).toContain(`DIFFERS ${ALERTS}`)
    expect(cli('widget-144', '--carried-from', 'nope').status).toBe(2)
    expect(cli('widget-144', '--carried-from').status).toBe(2)
  })
})
