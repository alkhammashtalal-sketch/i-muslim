import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script
import { checkDeviceLog, INVARIANTS, isSensitive, parseDeviceLog, run, SAFEGUARDS, testVerdict } from '../../scripts/release-gate.mjs'

// Release safety (Talal 7 Dec 11:29: «تاكد هذا الإخفاق وغيره لن يتكرر»; relay/w1/topics/release-safety.md (ج)1–4,
// CLAUDE.md §15): the gate's safeguards (d) and its sensitive-area check (e), on a temporary git repository.
const SCRIPT = path.resolve(import.meta.dirname, '../../scripts/release-gate.mjs')
let dir = ''
// A git variable of the shell's own (GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE) would turn every command here, the gate's
// too, to that repository.
for (const k of Object.keys(process.env)) if (k.startsWith('GIT_')) delete process.env[k]
const g = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const write = (f: string, s: string) => {
  fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true })
  fs.writeFileSync(path.join(dir, f), s)
}
const commit = (files: Record<string, string>, msg: string) => {
  for (const [f, s] of Object.entries(files)) {
    write(f, s)
    g('add', f)
  }
  g('commit', '-q', '-m', msg)
  return g('rev-parse', '--short=9', 'HEAD')
}
const topics = () => path.join(dir, 'relay/w1/topics')
const logs = () => path.join(dir, 'relay/w1/0072-review-queue/device-logs')
const cli = (...a: string[]) => spawnSync('node', [SCRIPT, ...a], { cwd: dir, encoding: 'utf8' })
type Fail = { kind: string; why: string; where?: string }
const whys = (r: { failures: Fail[] }) => r.failures.map((f) => f.why)

let calls = 0
const passing = () => {
  calls++
  return { ok: true, total: 36, failed: 0, skipped: 0, why: '' }
}

// ---- the copied log, as AlertPlanCore.text writes it ----
const T0 = Date.parse('2026-12-08T05:22:00+03:00')
const H = 3_600_000
const iso = (ms: number) => new Date(ms + 3 * H).toISOString().replace(/\.\d{3}Z$/, '+03:00')
type Opt = { days?: number; lateS?: number; double?: boolean }
function logText({ days = 3, lateS = 0, double = false }: Opt = {}) {
  const lines = [`muslim alert log v2 — generated ${iso(T0 + days * 24 * H)} — on this device only`, '# alerts: kind | day | type | time | scheduled | sound | delivered | sound start']
  const offs: [string, number][] = [
    ['fajr', 0],
    ['dhuhr', 6.5 * H],
    ['asr', 9.5 * H],
    ['maghrib', 11.8 * H],
    ['isha', 13.3 * H],
  ]
  let id = 1
  for (let d = 0; d < days; d++) {
    const day = new Date(T0 + d * 24 * H + 3 * H).toISOString().slice(0, 10)
    for (const [k, off] of offs) {
      const at = T0 + d * 24 * H + off
      const late = d === 1 && k === 'asr' ? lateS * 1000 : 0
      if (k === 'fajr' || (double && d === 2 && k === 'dhuhr')) {
        lines.push(`${k} | ${day} | alarm | ${iso(at)} | ${iso(T0 - 14 * H)} | id UUID-${id} | gone from AlarmKit by ${iso(at + 30_000)}; ring time غير قابل للتحقق | ${iso(at + 2000)} (alarmkit-alerting)`)
        const kind = double ? 'notification with sound' : 'notification silent (beside alarm)'
        lines.push(`${k} | ${day} | ${k === 'fajr' ? 'notification silent (beside alarm)' : kind} | ${iso(at)} | ${iso(T0 - 14 * H)} | id ${id++} | ${iso(at)} (willPresent, +0s) | غير قابل للتحقق`)
      } else {
        lines.push(`${k} | ${day} | notification with sound | ${iso(at)} | ${iso(T0 - 14 * H)} | id ${id++} | ${iso(at + late)} (delivered-list, +${late / 1000}s) | غير قابل للتحقق`)
      }
    }
  }
  lines.push('# events', `${iso(T0 - 14 * H)} apply wanted=64`)
  return lines.join('\n')
}
const deviceLog = (commitHash: string, o: Opt = {}, review = 'مراجعة المنسّق: مقبول، 10 ديس', word = 'كلمة طلال: أرسل') =>
  ['# سجل جوال الاختبار: release-134', '', `- commit: \`${commitHash}\``, '', '```', logText(o), '```', '', review, word, ''].join('\n')

const h: Record<string, string> = {}
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-gate-safety-'))
  g('init', '-q', '-b', 'main')
  g('config', 'user.email', 'gate@example.invalid')
  g('config', 'user.name', 'gate test')
  g('config', 'commit.gpgsign', 'false')
  const files: Record<string, string> = { 'a.txt': 'a\n', 'web/src/native/notify.ts': 'export {}\n' }
  for (const s of SAFEGUARDS as { file: string; needs: string[] }[]) files[s.file] = `${files[s.file] ?? ''}${s.needs.join('\n')}\n`
  h.base = commit(files, 'base')
  g('branch', 'release-133')
  g('branch', 'rel-1.3.2')
  g('switch', '-q', '-c', 'release-134')
  h.sensitive = commit({ 'web/src/native/notify.ts': 'export const at = 1\n' }, 'the alerts change')
  h.words = commit({ 'README.md': 'r\n', 'web/src/native/adhan-check-strings.ts': 'export {}\n' }, 'words only')
  // a later version that lost an invariant
  g('switch', '-q', '-c', 'release-135')
  const t = fs.readFileSync(path.join(dir, 'worker/test/adhan-fix-1207.test.ts'), 'utf8')
  commit({ 'worker/test/adhan-fix-1207.test.ts': t.replace(INVARIANTS[3], 'gone') }, 'an invariant dropped')
  // a branch with no version in its name
  g('switch', '-q', '-c', 'hotfix', 'release-134')
  g('switch', '-q', 'main')
  fs.mkdirSync(topics(), { recursive: true })
  fs.mkdirSync(logs(), { recursive: true })
  write('relay/w1/topics/branches.md', ['| الفرع | الحالة |', '|---|---|', '| release-135 | قيد العمل |', '| hotfix | قيد العمل |', ''].join('\n'))
}, 120_000)
afterAll(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true })
})

describe('the sensitive areas', () => {
  it('the adhan, alerts, alarms, goals, widgets and watch on iOS, Android and the page; texts-only files and the rest are not', () => {
    for (const f of [
      'web/ios/App/App/AdhanAlarm.swift',
      'web/ios/App/App/FajrAlarm.swift',
      'web/ios/App/App/AlertPlan.swift',
      'web/ios/App/App/AlertPlanCore.swift',
      'web/ios/App/App/GoalReminders.swift',
      'web/ios/App/App/GoalActionsCore.swift',
      'web/ios/App/App/PrayerActions.swift',
      'web/ios/App/App/MuslimBackground.swift',
      'web/ios/App/App/AlertSoundsPlugin.swift',
      'web/ios/App/Shared/PrayerPlan.swift',
      'web/ios/App/MuslimWidgets/WidgetData.swift',
      'web/ios/App/MuslimWatch/HomeScreen.swift',
      'web/ios/App/MuslimWatchWidgets/Complications.swift',
      'web/src/native/notify.ts',
      'web/src/native/bells.ts',
      'web/src/native/device.ts',
      'web/src/native/alert-plan-ios.ts',
      'web/src/native/adhan-prefs.ts',
      'web/src/native/AdhanCheck.tsx',
      'web/src/native/widget-data.ts',
      'web/src/native/android/adhan-alarm.ts',
      'web/src/daily/goal-reminders.ts',
      // «كل شيء يعمل من أول فتح» (1.4.0; review of defaults-140, C4)
      'web/src/native/first-run-defaults.ts',
      'web/src/native/defaults-boot.ts',
      'web/src/native/permission-journey.ts',
      'web/src/native/permission-journey-device.ts',
      'web/src/native/ward-default.ts',
      'web/src/native/android/journey-android.ts',
      'web/src/v2/daily/push.ts',
      'web/android/app/src/main/java/com/x/imuslim/adhan/AdhanService.java',
      'web/android/app/src/main/java/com/x/imuslim/goals/GoalReceiver.java',
      'web/android/app/src/main/java/com/x/imuslim/AlertChannels.java',
      'web/android/app/src/main/AndroidManifest.xml',
    ])
      expect(isSensitive(f), f).toBe(true)
    for (const f of ['web/src/native/adhan-check-strings.ts', 'web/src/native/widget-strings-131.ts', 'web/src/native/journey-strings.ts', 'web/ios/App/App/AppDelegate.swift', 'web/src/v2/Home.tsx', 'web/android/app/src/main/java/com/x/imuslim/MainActivity.java', 'worker/src/ask.ts', 'CLAUDE.md'])
      expect(isSensitive(f), f).toBe(false)
  })

  it('the suhoor alarm, the calls to a fast and the one rule on the Eids they ring by are in it, by their real paths (review of the moon, 25 December, finding 10)', () => {
    const repo = path.resolve(import.meta.dirname, '../..')
    const under = (dir: string, want: RegExp) => fs.readdirSync(path.join(repo, dir)).filter((f) => want.test(f)).map((f) => `${dir}/${f}`)
    const files = [
      ...under('web/src/native', /^(suhoor.*\.ts|SuhoorSettings\.tsx|calendar-plan\.ts|fasting-moon\.ts)$/).filter((f) => !f.endsWith('-strings.ts')),
      ...under('web/src/occasions', /^eid-/),
      ...under('web/ios/App/App', /^Suhoor/),
      ...under('web/android/app/src/main/java/com/alkhammashtalal/imuslim/suhoor', /\.java$/),
    ]
    expect(files.length).toBeGreaterThanOrEqual(16)
    for (const f of files) expect(isSensitive(f), f).toBe(true)
    expect(isSensitive('web/src/native/suhoor-strings.ts')).toBe(false)
  })

  it('the first-run defaults, the permission journey and the khatma reminder\'s default are in it, by their real paths (review of defaults-140, C4)', () => {
    const repo = path.resolve(import.meta.dirname, '../..')
    const files = ['first-run-defaults.ts', 'defaults-boot.ts', 'ward-default.ts', ...fs.readdirSync(path.join(repo, 'web/src/native')).filter((f) => /^permission-journey.*\.ts$/.test(f))]
      .map((f) => `web/src/native/${f}`)
      .concat(['web/src/native/android/journey-android.ts', 'web/src/v2/daily/push.ts'])
    expect(files.filter((f) => f.includes('permission-journey')).length).toBeGreaterThanOrEqual(2)
    for (const f of files) {
      expect(fs.existsSync(path.join(repo, f)), f).toBe(true)
      expect(isSensitive(f), f).toBe(true)
    }
  })
})

describe('the copied log', () => {
  it('reads the lines AlertPlanCore.text writes (the same lines as adhan-fix-1207.test.ts)', () => {
    const rows = parseDeviceLog(
      [
        'fajr | 2026-12-08 | notification silent (beside alarm) | 2026-12-07T16:00:00+03:00 | 2026-12-07T15:00:00+03:00 | id 11 | 2026-12-07T16:00:00+03:00 (willPresent, +0s) | غير قابل للتحقق',
        'fajr | 2026-12-08 | alarm | 2026-12-07T16:00:00+03:00 | 2026-12-07T15:00:00+03:00 | id UUID-1 | gone from AlarmKit by 2026-12-07T16:00:30+03:00; ring time غير قابل للتحقق | 2026-12-07T16:00:02+03:00 (alarmkit-alerting)',
        'dhuhr | 2026-12-08 | notification with sound | 2026-12-07T17:00:00+03:00 | 2026-12-07T15:00:00+03:00 | id 12 | غير قابل للتحقق | غير قابل للتحقق',
        'asr | 2026-12-08 | notification with sound | 2026-12-07T20:00:00+03:00 | 2026-12-07T15:00:00+03:00 | id 13 | pending | -',
        '2026-12-07T15:00:00+03:00 apply wanted=3',
      ].join('\n'),
    )
    expect(rows.map((r: { id: string; type: string; delivered: number | null; rang: boolean }) => [r.id, r.type, r.delivered != null, r.rang])).toEqual([
      ['11', 'silent', true, false],
      ['UUID-1', 'alarm', false, true],
      ['12', 'sound', false, false],
      ['13', 'sound', false, false],
    ])
  })
  it('72 hours on time, one sound per prayer: no objection', () => {
    expect(checkDeviceLog(logText())).toMatchObject({ rows: 18, delivered: 18, maxLateS: 0, why: [] })
  })
  it('two minutes exactly is on time; one second more is late', () => {
    expect(checkDeviceLog(logText({ lateS: 120 })).why).toEqual([])
    expect(checkDeviceLog(logText({ lateS: 121 })).why).toEqual(['asr 2026-12-09 id 8: delivered 121 s after its time (2 min at most)'])
    // build 41's Fajr: 67 minutes
    expect(checkDeviceLog(logText({ lateS: 67 * 60 })).maxLateS).toBe(4020)
  })
  it('a prayer with two sounds (its alarm and a sounding notification) fails', () => {
    expect(checkDeviceLog(logText({ double: true })).why).toEqual(['dhuhr 2026-12-10: 2 sounds for one prayer'])
  })
  it('less than 48 hours fails', () => {
    expect(checkDeviceLog(logText({ days: 2 })).why[0]).toMatch(/^the log covers 37\.3 h of delivered alerts \(48 h at least\)$/)
    expect(checkDeviceLog('').why).toHaveLength(1)
  })
  it('a vitest report passes only with tests run, none failed and none skipped', () => {
    expect(testVerdict({ numTotalTests: 36, numFailedTests: 0, numPendingTests: 0, numTodoTests: 0, numFailedTestSuites: 0, success: true }).ok).toBe(true)
    expect(testVerdict({ numTotalTests: 36, numFailedTests: 0, numPendingTests: 9, numTodoTests: 0, numFailedTestSuites: 0, success: true }).ok).toBe(false) // no swiftc: the 72 hours skipped
    expect(testVerdict({ numTotalTests: 36, numFailedTests: 1, numPendingTests: 0, numTodoTests: 0, numFailedTestSuites: 1, success: false }).ok).toBe(false)
    expect(testVerdict({ numTotalTests: 0, numFailedTests: 0, numPendingTests: 0, numTodoTests: 0, numFailedTestSuites: 0, success: true }).ok).toBe(false)
  })
})

describe('the gate on a repository', { timeout: 60_000 }, () => {
  it('normal mode: the base is the merge-base with the highest lower release branch; a sensitive change passes with the warning', () => {
    const r = run('release-134', { cwd: dir, topics: topics(), runTests: passing })
    expect(r.failures).toEqual([])
    expect(r.safeguards.every((s: { ok: boolean }) => s.ok)).toBe(true)
    expect(r.sensitive).toMatchObject({ base: h.base, baseFrom: 'previous release branch release-133', changed: ['web/src/native/notify.ts'], submit: false, checks: [] })
    const c = cli('release-134', '--topics', topics())
    expect(c.status).toBe(0)
    expect(c.stdout).toContain('WARNING: an internal build may go on; submission to Apple or Google waits for')
    expect(c.stdout).toMatch(/PASS \(internal only/)
  })

  it('--submit without the phone’s log fails; the tests are run', () => {
    calls = 0
    const r = run('release-134', { cwd: dir, topics: topics(), submit: true, runTests: passing })
    expect(calls).toBe(1)
    expect(whys(r)).toEqual([expect.stringMatching(/^no device log: .*release-134\.md/)])
    // the CLI: exit 1 (here its own runner refuses too: HEAD is not the release)
    const c = cli('release-134', '--topics', topics(), '--submit')
    expect(c.status).toBe(1)
    expect(c.stdout).toContain('run --submit from a checkout of the release')
  })

  it('--submit passes with the 72 hours, a real phone’s 48 hours of the tested commit, the review and Talal’s word', () => {
    write('relay/w1/0072-review-queue/device-logs/release-134.md', deviceLog(h.sensitive))
    const r = run('release-134', { cwd: dir, topics: topics(), submit: true, runTests: passing })
    expect(r.failures).toEqual([])
    expect(r.sensitive.checks.map((c: { ok: boolean }) => c.ok)).toEqual([true, true, true, true])
    // a later commit with no sensitive change is fine; the log's own directory can be given
    expect(run('release-134', { cwd: dir, topics: topics(), submit: true, deviceLogs: logs(), runTests: passing }).failures).toEqual([])
  })

  it('--submit fails on each missing or bad piece', () => {
    const f = (text: string, runTests = passing) => {
      write('relay/w1/0072-review-queue/device-logs/release-134.md', text)
      return whys(run('release-134', { cwd: dir, topics: topics(), submit: true, runTests }))
    }
    expect(f(deviceLog(h.sensitive, { lateS: 180 }))).toEqual(['device log: asr 2026-12-09 id 8: delivered 180 s after its time (2 min at most)'])
    expect(f(deviceLog(h.sensitive, { double: true }))).toEqual(['device log: dhuhr 2026-12-10: 2 sounds for one prayer'])
    expect(f(deviceLog(h.sensitive, { days: 1 }))[0]).toMatch(/^device log: the log covers 13\.3 h/)
    // the phone ran a build without the last sensitive change
    expect(f(deviceLog(h.base))).toEqual(['device log: sensitive changes after the tested commit ' + h.base + ': web/src/native/notify.ts'])
    expect(f(deviceLog('deadbee'))).toEqual(['device log: the tested commit deadbee is not in release-134'])
    expect(f(deviceLog(h.sensitive).replace(/- commit: .*\n/, ''))).toEqual(['device log: no «commit: <hash>» of the build the phone ran'])
    expect(f(deviceLog(h.sensitive, {}, 'مراجعة المنسّق: مرفوض'))).toEqual(['no line «مراجعة المنسّق: مقبول …» in the device log'])
    expect(f(deviceLog(h.sensitive, {}, ''))).toEqual(['no line «مراجعة المنسّق: مقبول …» in the device log'])
    expect(f(deviceLog(h.sensitive, {}, undefined, 'كلمة طلال:'))).toEqual(['no line «كلمة طلال: …» in the device log'])
    expect(f(deviceLog(h.sensitive), () => ({ ok: false, total: 36, failed: 0, skipped: 9, why: 'safety tests: 36 run, 0 failed, 9 skipped, 0 files failed' }))).toEqual([
      'safety tests: 36 run, 0 failed, 9 skipped, 0 files failed',
    ])
    write('relay/w1/0072-review-queue/device-logs/release-134.md', deviceLog(h.sensitive))
  })

  it('no sensitive change since the base: --submit asks nothing more', () => {
    calls = 0
    const r = run('release-134', { cwd: dir, topics: topics(), submit: true, base: h.sensitive, runTests: passing })
    expect(r.sensitive.changed).toEqual([]) // README and a texts-only file
    expect(r.failures).toEqual([])
    expect(calls).toBe(0)
  })

  it('a release that lost a safeguard fails in every mode; its base is the highest lower release (release-134)', () => {
    const r = run('release-135', { cwd: dir, topics: topics(), runTests: passing })
    expect(r.sensitive.baseFrom).toBe('previous release branch release-134')
    expect(r.failures).toEqual([{ kind: 'safeguard', where: 'worker/test/adhan-fix-1207.test.ts', why: `(ج)2 the four invariants: missing «${INVARIANTS[3]}»` }])
    expect(cli('release-135', '--topics', topics()).status).toBe(1)
  })

  it('no base: the normal mode warns, --submit fails; --base names one', () => {
    const r = run('hotfix', { cwd: dir, topics: topics(), runTests: passing })
    expect(r.failures).toEqual([])
    expect(r.sensitive.base).toBe(null)
    expect(cli('hotfix', '--topics', topics()).stdout).toContain('WARNING: no previous release branch found')
    expect(whys(run('hotfix', { cwd: dir, topics: topics(), submit: true, runTests: passing }))).toEqual(['no previous release branch to compare with: give --base <the last released version>'])
    const b = run('hotfix', { cwd: dir, topics: topics(), base: 'release-133', runTests: passing })
    expect(b.sensitive).toMatchObject({ base: h.base, baseFrom: '--base', changed: ['web/src/native/notify.ts'] })
    expect(cli('hotfix', '--topics', topics(), '--base').status).toBe(2)
    expect(cli('hotfix', '--topics', topics(), '--base', 'no-such-ref').status).toBe(2)
  })
})
