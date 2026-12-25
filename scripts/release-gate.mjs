#!/usr/bin/env node
// The merge check before every build (add-on 0072-add287 §3, Talal 5 Dec 2026 09:51–09:53): build 40 left out
// approved work that sat on rel-1.3.2 and r132-* because 1.3.2 was cut from another branch. This gate fails the build
// when approved work is not in the release branch:
//   (a) every local branch with commits `git cherry` marks «+» (in the release in no form, not even as another patch) is
//       listed with its count and subjects;
//   (b) every table row in relay/w1/topics/*.md whose status is «تم» has each commit hash of its evidence column as an
//       ancestor of the release branch (a missing or unknown commit fails);
//   (c) a branch with unique commits must be listed in relay/w1/topics/branches.md with a state that lets it wait:
//       «قيد العمل» or «مؤجل بقرار» (Talal's two), «ليس التطبيق» (the site, the docs line, store or server work that
//       never enters the app's build), or «حل محله <hash>» where <hash> is an ancestor of the release (the work went in
//       by other commits; the gate checks that hash). Any other state, or none, fails.
// Usage: node scripts/release-gate.mjs <release-branch> [--topics <dir>] [--json]
//   --topics: default relay/w1/topics of the main checkout (relay/ lives outside git, in the main folder only, so a
//   worktree finds it through git's common directory).
// Exit 0 when nothing fails, 1 when something does, 2 on a usage error. Unit test: worker/test/release-gate-287.test.ts.
//
// Release safety (Talal 7 Dec 11:29: «تاكد هذا الإخفاق وغيره لن يتكرر»; relay/w1/topics/release-safety.md (ج),
// CLAUDE.md §15, docs/incidents/2026-12-07-adhan-late.md). Build 41 reached review with the Fajr adhan an hour late and
// twice, accepted on the simulator alone. So:
//   (d) the safeguards, in every mode: the four invariants and the 72-hour fake-clock run (worker/test/adhan-fix-1207.test.ts
//       and its Swift harness), the source guard against interval triggers and nextTriggerDate(), «فحص الأذان»'s late
//       warning, the incident report and CLAUDE.md's section, read from the release commit itself; any one missing fails.
//   (e) the sensitive areas (SENSITIVE: the adhan, the alerts, the alarms, the scheduled goals, the widgets, the watch,
//       on iOS, Android and the shared page code; texts-only `*-strings*.ts` files aside). The base is the release's
//       merge-base with the previous release branch: the highest local `release-NNN` (1.3.3 = release-133) or
//       `rel-X.Y.Z` below the release's own version; `--base <ref>` takes that ref's merge-base instead (when the
//       previous version was never released, name the last one that was). Changed files there since the base:
//         - the normal mode (internal archive, TestFlight internal) passes and prints the warning;
//         - `--submit` (before anything goes to Apple's review or Google's production) fails unless
//           (1) the safety tests pass now, from a clean checkout of the release, with nothing failed or skipped;
//           (2) relay/w1/0072-review-queue/device-logs/<release>.md holds the log «انسخ السجل» copied from a real phone
//               (`commit: <hash>` of the tested build: an ancestor of the release with no sensitive change after it),
//               spanning ≥ 48 h of delivered alerts, no notification delivered > 2 min after its time, and no prayer
//               with two sounds (a sounding notification and an alarm, or two of either);
//           (3) a line «مراجعة المنسّق: مقبول …» and a line «كلمة طلال: …» in that file.
//       With no base found, `--submit` fails (nothing proves the areas untouched); the normal mode warns.
//   (f) a tested build carried (relay/w1/topics/update-prompt.md §(ب)6, build 44, Talal 10 Dec): `--carried-from <ref>`
//       names the build a real phone was tested on (build 43 = b1a9715b4). Its test counts for this release only if the
//       adhan and alerts paths (SENSITIVE without the widgets' own files, isAdhanAlert) are byte-identical between the two:
//       git compares each file's blob, its content hash, and an added or removed file counts as a change. Any such file
//       fails, in every mode. The widgets' files that changed are listed apart, for the coordinator: the existing
//       device-log rule in (e) is unchanged and still counts them as sensitive.
// Usage: node scripts/release-gate.mjs <release-branch> [--submit] [--base <ref>] [--carried-from <ref>] [--topics <dir>] [--device-logs <dir>] [--json]
import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd()
const gitOk = (cwd, ...args) => {
  try {
    execFileSync('git', args, { cwd, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

/** Markdown cell text without emphasis, code marks and links' targets. */
const plain = (s) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]/g, '')
    .trim()

/** The cells of a table row («| a | b |»), or null for a line that is not one. Escaped bars stay in their cell. */
export function cells(line) {
  const t = line.trim()
  if (!t.startsWith('|')) return null
  const body = t.replace(/^\|/, '').replace(/\|$/, '')
  return body.split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim())
}
const isRule = (cs) => cs.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s/g, '')))

/** Every table in a Markdown text: its header cells and its rows (with their line numbers). */
export function tables(text) {
  const out = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const head = cells(lines[i])
    const rule = i + 1 < lines.length ? cells(lines[i + 1]) : null
    if (!head || !rule || !isRule(rule)) continue
    const rows = []
    let j = i + 2
    for (; j < lines.length; j++) {
      const cs = cells(lines[j])
      if (!cs) break
      rows.push({ line: j + 1, cells: cs })
    }
    out.push({ head: head.map(plain), rows })
    i = j - 1
  }
  return out
}

/** «تم» as a status: the word alone, or followed by a note («تم (…)», «تم، …»); never «تمت مراجعته جزئيًا» etc. */
export const isDone = (status) => /^تم(?=$|[\s،,.:;(\-–—])/.test(plain(status))

/** Commit-like hashes in a cell: 7–40 hex digits in code marks; as a bare word only with both a digit and a letter
 *  (so «decision 443» or a word like «defaced» is never taken for one). */
export function hashesIn(cell) {
  const found = new Set()
  for (const m of cell.matchAll(/`([0-9a-f]{7,40})`/g)) found.add(m[1])
  for (const m of cell.matchAll(/(?<![0-9A-Za-z_/.-])([0-9a-f]{7,40})(?![0-9A-Za-z_/-])/g)) if (/[a-f]/.test(m[1]) && /\d/.test(m[1])) found.add(m[1])
  return [...found]
}

const STATUS_HEAD = /^(الحالة|status|state)$/i
const EVIDENCE_HEAD = /^(الدليل|evidence)/i
const BRANCH_HEAD = /^(الفرع|branch)$/i

/** The states that let a branch with unique commits wait (see the header). */
export function branchStateOk(state) {
  const s = plain(state)
  if (/قيد العمل|مؤجل بقرار|ليس التطبيق/.test(s)) return { ok: true }
  const m = s.match(/حل محله\s*:?\s*([0-9a-f]{7,40})/)
  if (m) return { ok: true, needs: m[1] }
  return { ok: false }
}

// ---- release safety (d) and (e) ----

/** The sensitive areas: a change here waits for the 72 hours, a real phone's 48 hours, the coordinator and Talal. */
export const SENSITIVE = [
  /^web\/ios\/App\/App\/(Adhan|Fajr|Suhoor|AlertPlan|AlertSounds|Goal|PrayerActions|MuslimBackground)[^/]*\.swift$/,
  /^web\/ios\/App\/Shared\/PrayerPlan\.swift$/,
  /^web\/ios\/App\/MuslimWidgets\//,
  /^web\/ios\/App\/MuslimWatch[^/]*\//,
  /^web\/src\/native\/(notify|bells|device|alert-plan-ios|alert-prefs|alert-sounds|alert-sounds-device|fajr-alarm|suhoor[^/]*|calendar-plan|fasting-moon|goal-device|goal-budget|pre-prayer|reminders|wird-reminder|prayer-actions|sleep-plan|adhan-[^/]*|widget-[^/]*)\.tsx?$/,
  /^web\/src\/native\/(AdhanCheck|AdhanSettings|AlertSettings|FajrAlarmSettings|SuhoorSettings)\.tsx$/,
  // the suhoor alarm and the calls to a fast ring by the one rule on the Eids (review of the moon, 25 Dec 2026, finding 10)
  /^web\/src\/occasions\/eid-(rule|store)\.ts$/,
  // «كل شيء يعمل من أول فتح» (1.4.0): what is on by default, the permission journey and the khatma reminder's default
  // decide what rings (review of defaults-140, C4)
  /^web\/src\/native\/(first-run-defaults|defaults-boot|permission-journey[^/]*|ward-default)\.ts$/,
  /^web\/src\/native\/android\/(adhan-alarm|alert-channels|journey-android)\.ts$/,
  /^web\/src\/v2\/daily\/push\.ts$/,
  /^web\/src\/daily\/goal-reminders\.ts$/,
  /^web\/android\/app\/src\/main\/java\/.*\/(adhan|goals|suhoor|widget)\/[^/]+$/,
  /^web\/android\/app\/src\/main\/java\/.*\/(AlertChannels|AlertSoundsPlugin)\.java$/,
  /^web\/android\/app\/src\/main\/AndroidManifest\.xml$/,
  // Android's way to the system for every local notification (C1 of the review of defaults-140, 13 Dec).
  /^web\/src\/native\/android\/notify-android\.ts$/,
]
/** Words only (the translations of the screens): never the times, the sounds or the scheduling. */
const TEXT_ONLY = /-strings(-[\w]+)?\.ts$/
export const isSensitive = (f) => !TEXT_ONLY.test(f) && SENSITIVE.some((r) => r.test(f))

/** The widgets' own files (they draw the day and its times; they schedule no alert and play no sound). */
export const WIDGET_ONLY = [/^web\/ios\/App\/MuslimWidgets\//, /^web\/src\/native\/widget-[^/]*\.tsx?$/, /^web\/android\/app\/src\/main\/java\/.*\/widget\/[^/]+$/]
/** The adhan and the alerts: the sensitive areas without the widgets' own files. */
export const isAdhanAlert = (f) => isSensitive(f) && !WIDGET_ONLY.some((r) => r.test(f))

/** (f) the files of the sensitive areas that differ between a tested build and the release, byte for byte (blob ids). */
export function carriedCheck(top, from, releaseSha) {
  if (!gitOk(top, 'rev-parse', '--verify', '--quiet', `${from}^{commit}`)) throw new Error(`no such commit for --carried-from: ${from}`)
  const fromSha = git(top, 'rev-parse', `${from}^{commit}`)
  const changed = git(top, 'diff', '--no-renames', '--no-ext-diff', '--name-only', fromSha, releaseSha).split('\n').filter(Boolean).filter(isSensitive)
  const adhan = changed.filter(isAdhanAlert)
  return {
    from,
    fromSha: fromSha.slice(0, 9),
    ancestor: gitOk(top, 'merge-base', '--is-ancestor', fromSha, releaseSha),
    identical: adhan.length === 0,
    adhan,
    widgets: changed.filter((f) => !isAdhanAlert(f)),
  }
}

const SAFETY_TEST = 'worker/test/adhan-fix-1207.test.ts'
/** The invariants kept forever (release-safety.md (ج)2): their titles in the safety test. */
export const INVARIANTS = [
  'invariant: no alert delivered more than 2 minutes after its time',
  'invariant: one sound per prayer',
  'invariant: no alert for a past time',
  'invariant: re-open or sync 10 times leaves the pending set unchanged',
]
/** What must be in the release commit, in every mode. */
export const SAFEGUARDS = [
  { what: '(ج)2 the four invariants', file: SAFETY_TEST, needs: INVARIANTS },
  { what: '(ج)1 the 72-hour fake-clock run', file: SAFETY_TEST, needs: ["run('sim', v)"] },
  { what: '(ج)1 the fake-clock harness', file: 'worker/test/swift/adhan-fix-1207-main.swift', needs: ['case "sim":', 'case "reopen10":'] },
  {
    what: '(ج)3 the source guard',
    file: SAFETY_TEST,
    needs: ['source guard: no UNTimeIntervalNotificationTrigger and no nextTriggerDate()', "not.toContain('nextTriggerDate')", "not.toContain('UNTimeIntervalNotificationTrigger')", "'GoalReminders.swift'", "'AlertPlan.swift'"],
  },
  { what: '(ج)4 «فحص الأذان» warns of a late alert', file: 'web/src/native/AdhanCheck.tsx', needs: ['data-testid="adhan-check-late"'] },
  { what: '(ج)4 the late rule in the log', file: 'web/ios/App/App/AlertPlanCore.swift', needs: ['static let lateMs: Double = 120_000'] },
  { what: '(ج)6 the incident report', file: 'docs/incidents/2026-12-07-adhan-late.md', needs: [] },
  { what: 'CLAUDE.md «سلامة الإصدارات»', file: 'CLAUDE.md', needs: ['سلامة الإصدارات'] },
]

/** A version from a release branch's name: release-134 → [1,3,4]; rel-1.3.2 → [1,3,2]. */
export function versionOf(name) {
  let m = name.match(/^release-(\d)(\d)(\d+)$/)
  if (m) return m.slice(1).map(Number)
  m = name.match(/^rel-(\d+)\.(\d+)\.(\d+)$/)
  return m ? m.slice(1).map(Number) : null
}
const cmpVersion = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]

export const LATE_MS = 120_000
export const SPAN_MS = 48 * 3_600_000
const FIVE = new Set(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
const ISO = '(\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?(?:Z|[+-]\\d{2}:\\d{2}))'

/** The alert lines of the copied log (AlertPlanCore.text): kind | day | type | time | scheduled | id | delivered | sound. */
export function parseDeviceLog(text) {
  const rows = []
  const iso = new RegExp(`^${ISO}`)
  for (const line of text.split('\n')) {
    const c = line.split(' | ').map((x) => x.trim())
    if (c.length !== 8 || !/^id /.test(c[5])) continue
    const at = Date.parse(c[3])
    if (!Number.isFinite(at)) continue
    const type = c[2] === 'alarm' ? 'alarm' : /^notification with sound/.test(c[2]) ? 'sound' : /^notification/.test(c[2]) ? 'silent' : null
    if (!type) continue
    let delivered = null
    let rang = false
    const d = c[6].match(iso)
    if (d && type !== 'alarm') delivered = Date.parse(d[1])
    if (type === 'alarm' && (/^gone from AlarmKit by /.test(c[6]) || iso.test(c[7]))) rang = true
    rows.push({ kind: c[0], day: c[1], type, at, id: c[5].slice(3), delivered, rang })
  }
  return rows
}

/** (e)(2): the copied log's verdict. */
export function checkDeviceLog(text) {
  const rows = parseDeviceLog(text)
  const why = []
  const got = rows.filter((r) => r.delivered != null || r.rang)
  const span = got.length ? Math.max(...got.map((r) => r.at)) - Math.min(...got.map((r) => r.at)) : 0
  if (span < SPAN_MS) why.push(`the log covers ${(span / 3_600_000).toFixed(1)} h of delivered alerts (48 h at least)`)
  let maxLateMs = 0
  for (const r of rows) {
    if (r.delivered == null) continue
    const late = r.delivered - r.at
    maxLateMs = Math.max(maxLateMs, late)
    if (late > LATE_MS) why.push(`${r.kind} ${r.day} id ${r.id}: delivered ${Math.round(late / 1000)} s after its time (2 min at most)`)
  }
  const sounds = new Map()
  for (const r of rows) {
    if (!FIVE.has(r.kind)) continue
    const heard = (r.type === 'sound' && r.delivered != null) || (r.type === 'alarm' && r.rang)
    if (!heard) continue
    const k = `${r.kind} ${r.day !== '-' ? r.day : new Date(r.at).toISOString().slice(0, 10)}`
    sounds.set(k, (sounds.get(k) ?? 0) + 1)
  }
  for (const [k, n] of sounds) if (n > 1) why.push(`${k}: ${n} sounds for one prayer`)
  return { rows: rows.length, delivered: got.length, spanH: Math.round(span / 36_000) / 100, maxLateS: Math.round(maxLateMs / 1000), why }
}

/** (e)(1): the safety tests, run now from a clean checkout of the release; nothing failed, nothing skipped. */
export function runSafetyTests({ top, releaseSha }) {
  const head = git(top, 'rev-parse', 'HEAD')
  if (head !== releaseSha) return { ok: false, why: `run --submit from a checkout of the release (HEAD is ${head.slice(0, 9)})` }
  const dirty = git(top, 'status', '--porcelain', '--', 'worker', 'web/src', 'web/ios', 'web/android')
  if (dirty) return { ok: false, why: 'uncommitted changes in the checkout: the tests would not be the release’s' }
  const out = path.join(os.tmpdir(), `release-gate-${process.pid}-${Date.now()}.json`)
  const r = spawnSync('npx', ['vitest', 'run', path.relative('worker', SAFETY_TEST), '--reporter=json', `--outputFile=${out}`], {
    cwd: path.join(top, 'worker'),
    encoding: 'utf8',
    timeout: 900_000,
  })
  let j = null
  try {
    j = JSON.parse(fs.readFileSync(out, 'utf8'))
  } catch {
    return { ok: false, why: `the safety tests did not report (exit ${r.status})` }
  } finally {
    fs.rmSync(out, { force: true })
  }
  return testVerdict(j)
}
/** A vitest JSON report: passed only with tests run, none failed, none skipped or todo. */
export function testVerdict(j) {
  const n = { total: j.numTotalTests ?? 0, failed: j.numFailedTests ?? 0, skipped: (j.numPendingTests ?? 0) + (j.numTodoTests ?? 0), suitesFailed: j.numFailedTestSuites ?? 0 }
  const ok = n.total > 0 && n.failed === 0 && n.skipped === 0 && n.suitesFailed === 0 && j.success !== false
  return { ok, ...n, why: ok ? '' : `safety tests: ${n.total} run, ${n.failed} failed, ${n.skipped} skipped, ${n.suitesFailed} files failed` }
}

function safety({ top, release, releaseSha, topicsDir, submit, base, deviceLogs, runTests, failures }) {
  const show = (f) => {
    try {
      return execFileSync('git', ['show', `${releaseSha}:${f}`], { cwd: top, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
    } catch {
      return null
    }
  }
  // (d) the safeguards, in the release commit
  const safeguards = SAFEGUARDS.map((g) => {
    const text = show(g.file)
    const missing = text == null ? ['the file'] : g.needs.filter((n) => !text.includes(n))
    if (missing.length) failures.push({ kind: 'safeguard', where: g.file, why: `${g.what}: missing ${missing.map((m) => `«${m}»`).join(', ')}` })
    return { what: g.what, file: g.file, ok: !missing.length }
  })

  // (e) the sensitive areas since the base
  let baseRef = base ?? null
  let baseFrom = base ? '--base' : null
  if (!baseRef) {
    const own = versionOf(release)
    if (own) {
      const prev = git(top, 'for-each-ref', 'refs/heads', '--format=%(refname:short)')
        .split('\n')
        .map((b) => ({ b, v: versionOf(b) }))
        .filter((x) => x.v && cmpVersion(x.v, own) < 0)
        .sort((a, b) => cmpVersion(b.v, a.v))[0]
      if (prev) (baseRef = prev.b), (baseFrom = `previous release branch ${prev.b}`)
    }
  }
  const sens = { base: null, baseFrom, changed: [], submit: !!submit, checks: [] }
  if (baseRef) {
    if (!gitOk(top, 'rev-parse', '--verify', '--quiet', `${baseRef}^{commit}`)) throw new Error(`no such base: ${baseRef}`)
    sens.base = git(top, 'merge-base', baseRef, releaseSha).slice(0, 9)
    sens.changed = git(top, 'diff', '--name-only', sens.base, releaseSha).split('\n').filter(Boolean).filter(isSensitive)
  }
  if (!submit) return { safeguards, sensitive: sens }
  const fail = (why) => failures.push({ kind: 'submit', where: 'submit', why })
  if (!sens.base) {
    fail('no previous release branch to compare with: give --base <the last released version>')
    return { safeguards, sensitive: sens }
  }
  if (!sens.changed.length) return { safeguards, sensitive: sens }
  // (1) the tests
  const t = runTests({ top, releaseSha })
  sens.checks.push({ check: 'safety tests (72-hour fake clock, invariants, guard)', ok: t.ok, note: t.why || `${t.total} passed` })
  if (!t.ok) fail(t.why)
  // (2) the real phone's log
  const dir = deviceLogs ?? path.join(topicsDir, '..', '0072-review-queue', 'device-logs')
  const file = path.join(dir, `${release}.md`)
  if (!fs.existsSync(file)) {
    sens.checks.push({ check: 'device log', ok: false, note: `${file} absent` })
    fail(`no device log: ${file} (the log «انسخ السجل» from a real phone, 48 h at least, with «commit: <hash>»)`)
  } else {
    const text = fs.readFileSync(file, 'utf8')
    const v = checkDeviceLog(text)
    const commit = text.match(/^\s*[-*]?\s*\**commit\**\s*:\s*`?([0-9a-f]{7,40})`?/im)?.[1]
    if (!commit) v.why.push('no «commit: <hash>» of the build the phone ran')
    else if (!gitOk(top, 'rev-parse', '--verify', '--quiet', `${commit}^{commit}`) || !gitOk(top, 'merge-base', '--is-ancestor', commit, releaseSha))
      v.why.push(`the tested commit ${commit} is not in ${release}`)
    else {
      const after = git(top, 'diff', '--name-only', commit, releaseSha).split('\n').filter(Boolean).filter(isSensitive)
      if (after.length) v.why.push(`sensitive changes after the tested commit ${commit}: ${after.join(', ')}`)
    }
    sens.checks.push({ check: 'device log', ok: !v.why.length, note: `${v.rows} alerts, ${v.delivered} delivered over ${v.spanH} h, worst +${v.maxLateS} s` })
    for (const w of v.why) fail(`device log: ${w}`)
    // (3) the coordinator's review and Talal's word
    const review = text.match(/^.*مراجعة المنسّق\**\s*:(.*)$/m)
    const reviewOk = !!review && /مقبول/.test(review[1]) && !/مرفوض|غير مقبول/.test(review[1])
    sens.checks.push({ check: 'coordinator review', ok: reviewOk, note: review ? review[1].trim().slice(0, 80) : 'absent' })
    if (!reviewOk) fail('no line «مراجعة المنسّق: مقبول …» in the device log')
    const word = text.match(/^.*كلمة طلال\**\s*:(.*)$/m)
    const wordOk = !!word && word[1].trim().length > 0
    sens.checks.push({ check: 'Talal’s word', ok: wordOk, note: word ? word[1].trim().slice(0, 80) : 'absent' })
    if (!wordOk) fail('no line «كلمة طلال: …» in the device log')
  }
  return { safeguards, sensitive: sens }
}

export function run(release, { cwd = process.cwd(), topics, submit = false, base, carriedFrom, deviceLogs, runTests = runSafetyTests } = {}) {
  const top = git(cwd, 'rev-parse', '--show-toplevel')
  if (!gitOk(top, 'rev-parse', '--verify', '--quiet', `${release}^{commit}`)) throw new Error(`no such branch or commit: ${release}`)
  const common = path.resolve(top, git(top, 'rev-parse', '--git-common-dir'))
  const topicsDir = topics ? path.resolve(cwd, topics) : path.join(path.dirname(common), 'relay', 'w1', 'topics')
  const isAncestor = (h) => gitOk(top, 'merge-base', '--is-ancestor', h, release)
  const isCommit = (h) => gitOk(top, 'rev-parse', '--verify', '--quiet', `${h}^{commit}`)
  const releaseSha = git(top, 'rev-parse', `${release}^{commit}`)

  // (a) branches with commits the release has in no form
  const subjectsInRelease = new Map()
  for (const l of git(top, 'log', '--format=%h %s', release).split('\n')) {
    const k = l.indexOf(' ')
    if (k > 0 && !subjectsInRelease.has(l.slice(k + 1))) subjectsInRelease.set(l.slice(k + 1), l.slice(0, k))
  }
  const branches = []
  for (const b of git(top, 'for-each-ref', 'refs/heads', '--format=%(refname:short)').split('\n').filter(Boolean)) {
    const sha = git(top, 'rev-parse', b)
    if (sha === releaseSha || isAncestor(sha)) continue
    const unique = git(top, 'cherry', '-v', release, b)
      .split('\n')
      .filter((l) => l.startsWith('+ '))
      .map((l) => {
        const [, h, ...s] = l.split(' ')
        const subject = s.join(' ')
        return { hash: h.slice(0, 9), subject, sameSubjectIn: subjectsInRelease.get(subject) ?? null }
      })
    if (unique.length) branches.push({ branch: b, count: unique.length, last: git(top, 'log', '-1', '--format=%cs', b), commits: unique })
  }

  // the branch list
  const listFile = path.join(topicsDir, 'branches.md')
  const listed = new Map()
  if (fs.existsSync(listFile)) {
    for (const t of tables(fs.readFileSync(listFile, 'utf8'))) {
      const bi = t.head.findIndex((h) => BRANCH_HEAD.test(h))
      const si = t.head.findIndex((h) => STATUS_HEAD.test(h))
      if (bi < 0 || si < 0) continue
      for (const r of t.rows) {
        const name = plain(r.cells[bi] ?? '')
        if (name) listed.set(name, { state: plain(r.cells[si] ?? ''), note: plain(r.cells.slice(si + 1).join(' ')) })
      }
    }
  }
  const failures = []
  for (const b of branches) {
    const l = listed.get(b.branch)
    b.state = l?.state ?? null
    if (!l) {
      failures.push({ kind: 'branch', branch: b.branch, why: 'unique commits, not in branches.md' })
      continue
    }
    const st = branchStateOk(l.state)
    if (!st.ok) failures.push({ kind: 'branch', branch: b.branch, why: `state «${l.state}» does not let it wait` })
    else if (st.needs && !(isCommit(st.needs) && isAncestor(st.needs)))
      failures.push({ kind: 'branch', branch: b.branch, why: `«حل محله ${st.needs}»: that commit is not in ${release}` })
  }

  // (b) «تم» rows of the topic files
  const done = []
  const topicFiles = fs.existsSync(topicsDir)
    ? fs
        .readdirSync(topicsDir)
        .filter((f) => f.endsWith('.md') && f !== 'branches.md')
        .sort()
    : []
  for (const f of topicFiles) {
    const text = fs.readFileSync(path.join(topicsDir, f), 'utf8')
    for (const t of tables(text)) {
      const si = t.head.findIndex((h) => STATUS_HEAD.test(h))
      const ei = t.head.findIndex((h) => EVIDENCE_HEAD.test(h))
      if (si < 0) continue
      for (const r of t.rows) {
        if (!isDone(r.cells[si] ?? '')) continue
        const ev = ei >= 0 ? (r.cells[ei] ?? '') : r.cells.join(' ')
        const hashes = hashesIn(ev)
        const where = `${f}:${r.line}`
        if (!hashes.length) {
          failures.push({ kind: 'done', where, why: '«تم» with no commit in its evidence' })
          done.push({ where, hashes, ok: false })
          continue
        }
        let ok = true
        for (const h of hashes) {
          if (!isCommit(h)) (ok = false), failures.push({ kind: 'done', where, hash: h, why: 'no such commit' })
          else if (!isAncestor(h)) (ok = false), failures.push({ kind: 'done', where, hash: h, why: `not in ${release}` })
        }
        done.push({ where, hashes, ok })
      }
    }
  }
  const safe = safety({ top, release, releaseSha, topicsDir, submit, base, deviceLogs, runTests, failures })
  // (f) the tested build carried
  const carried = carriedFrom ? carriedCheck(top, carriedFrom, releaseSha) : null
  for (const f of carried?.adhan ?? [])
    failures.push({ kind: 'carried', where: f, why: `not byte-identical to ${carried.from} (${carried.fromSha}): its phone test does not count for ${release}` })
  return { release, releaseSha: releaseSha.slice(0, 9), topicsDir, topicsFound: fs.existsSync(topicsDir), listFound: fs.existsSync(listFile), branches, done, ...safe, carried, failures }
}

export function report(r) {
  const out = []
  out.push(`release-gate: ${r.release} (${r.releaseSha})`)
  out.push(`topics: ${r.topicsFound ? r.topicsDir : `${r.topicsDir} (absent: no «تم» rows to check)`}`)
  out.push('')
  out.push(`(a) branches with commits not in ${r.release} in any form: ${r.branches.length}`)
  for (const b of r.branches) {
    out.push(`  ${b.branch}  +${b.count}  last ${b.last}  state: ${b.state ?? '— (not listed)'}`)
    for (const c of b.commits) out.push(`      ${c.hash} ${c.subject.slice(0, 150)}${c.sameSubjectIn ? `  [same subject in release: ${c.sameSubjectIn}]` : ''}`)
  }
  out.push('')
  out.push(`(b) «تم» rows checked: ${r.done.length}, failing: ${r.done.filter((d) => !d.ok).length}`)
  out.push('')
  out.push(`(d) release-safety safeguards in ${r.release}: ${r.safeguards.length - r.safeguards.filter((g) => !g.ok).length}/${r.safeguards.length}`)
  for (const g of r.safeguards.filter((x) => !x.ok)) out.push(`  missing: ${g.what} (${g.file})`)
  out.push('')
  const s = r.sensitive
  out.push(`(e) sensitive areas (adhan, alerts, alarms, goals, widgets, watch) since ${s.base ? `${s.base} (merge-base with ${s.baseFrom})` : 'an unknown base'}: ${s.changed.length} files`)
  for (const f of s.changed.slice(0, 40)) out.push(`  ${f}`)
  if (s.changed.length > 40) out.push(`  … and ${s.changed.length - 40} more (--json lists them all)`)
  if (!s.base) out.push('  WARNING: no previous release branch found; give --base <the last released version>.')
  if (s.changed.length && !s.submit)
    out.push(
      '  WARNING: an internal build may go on; submission to Apple or Google waits for the 72-hour fake-clock run, a real phone\'s 48-hour log, the coordinator\'s review and Talal\'s word (--submit; CLAUDE.md §15).',
    )
  for (const c of s.checks) out.push(`  ${c.ok ? 'ok ' : 'NO '} ${c.check}: ${c.note}`)
  if (r.carried) {
    const c = r.carried
    out.push('')
    out.push(`(f) the phone test of ${c.from} (${c.fromSha}${c.ancestor ? '' : ', not an ancestor'}) carried: adhan and alerts paths ${c.identical ? 'byte-identical' : `differ in ${c.adhan.length} files`}`)
    for (const f of c.adhan) out.push(`  DIFFERS ${f}`)
    out.push(`  widgets' own files changed (listed for the coordinator; (e) still counts them): ${c.widgets.length}`)
    for (const f of c.widgets) out.push(`    ${f}`)
  }
  out.push('')
  out.push(`(c) failures: ${r.failures.length}`)
  for (const f of r.failures) out.push(`  ${f.kind === 'branch' ? f.branch : f.where}${f.hash ? ` ${f.hash}` : ''}: ${f.why}`)
  out.push('')
  out.push(r.failures.length ? 'FAIL: the build waits until each line above is merged, marked or met.' : s.changed.length && !s.submit ? 'PASS (internal only: see the warning in (e))' : 'PASS')
  return out.join('\n')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)
if (isMain) {
  const args = process.argv.slice(2)
  const valued = ['--topics', '--base', '--carried-from', '--device-logs']
  const opt = (k) => {
    const i = args.indexOf(k)
    return i >= 0 ? args[i + 1] : undefined
  }
  const taken = new Set(valued.map((k) => args.indexOf(k)).filter((i) => i >= 0).map((i) => i + 1))
  const json = args.includes('--json')
  const submit = args.includes('--submit')
  const release = args.filter((a, i) => !a.startsWith('--') && !taken.has(i))[0]
  if (!release || valued.some((k) => args.includes(k) && !opt(k))) {
    console.error('usage: node scripts/release-gate.mjs <release-branch> [--submit] [--base <ref>] [--carried-from <ref>] [--topics <dir>] [--device-logs <dir>] [--json]')
    process.exit(2)
  }
  let r
  try {
    r = run(release, { topics: opt('--topics'), submit, base: opt('--base'), carriedFrom: opt('--carried-from'), deviceLogs: opt('--device-logs') })
  } catch (e) {
    console.error(`release-gate: ${e.message}`)
    process.exit(2)
  }
  console.log(json ? JSON.stringify(r, null, 1) : report(r))
  process.exit(r.failures.length ? 1 : 0)
}
