// Fake-clock run 1, F4 (relay/w1/0072-review-queue/r140/fake-clock-run-1.md): with «Alarms & reminders» withdrawn while
// the app is closed, Android cancels the app's exact alarms and sends nothing, and the prayers in the gap were missed
// (Dhuhr and Asr of 7 Feb in scenario 14). «الأذان يُسمع دائمًا» (relay/w1/topics/adhan.md): every prayer now has an
// inexact guard (web/android/…/adhan/AdhanGuardRules.java), which rings it, inexactly, when its exact alarm is gone; the
// grant given back sets everything exact again. The rules compiled with javac and run on a fake clock
// (worker/test/java/AdhanGuardMain.java), the native code's shape, and the page's items. Android only (CLAUDE.md §14).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { withGuards, type AdhanItem } from '../../web/src/native/android/adhan-alarm'
import type { PlannedAlert } from '../../web/src/native/bells'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PKG = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const code = (f: string) =>
  read(f)
    .split('\n')
    .filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l))
    .join('\n')

let javac = true
try {
  execFileSync('javac', ['-version'], { stdio: 'ignore' })
} catch {
  javac = false
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adhan-guard-f4-'))
const run = (s: string) => JSON.parse(execFileSync('java', ['-cp', dir, 'AdhanGuardMain', s], { encoding: 'utf8' }))

describe('Android’s adhan guards on a fake clock (F4)', () => {
  beforeAll(() => {
    if (!javac) return
    execFileSync('javac', ['-d', dir, path.join(ROOT, PKG, 'adhan/AdhanGuardRules.java'), path.join(import.meta.dirname, 'java/AdhanGuardMain.java')], { stdio: 'pipe' })
  }, 120_000)
  it.skipIf(!javac)('the guard’s choice: nothing once rung, a second look while the exact one may still come, a ring once it is gone, never past 30 minutes', () => {
    expect(run('decide')).toEqual({
      rang: 'NONE',
      adhanExact: 'RECHECK',
      adhanExactPastGrace: 'RING',
      noteExact: 'NONE',
      adhanWithdrawn: 'RING',
      noteWithdrawn: 'RING',
      noteWithdrawnShown: 'NONE',
      tooLate: 'NONE',
      early: 'RECHECK',
      recheckAt: 120_000,
      // the hops: a day ahead, set half way; at two minutes, the prayer's time; ten minutes early, five more
      hopDay: 43_200_000,
      hopShort: 0,
      recheckEarly: 300_000,
      hopBefore: true,
      lastLateS: 90,
      noteKeptWithout: false,
      adhanKeptWithout: true,
      pastKept: false,
    })
  })
  it.skipIf(!javac)('the plugin’s alarms lost (review أ and ب): the notes kept without the grant and exact with it, until a new plan or a restart', () => {
    // was false: with the grant, without; was true: with, without
    expect(run('lost')).toEqual({
      PLAN: 'false false false false',
      BOOT: 'false false false false',
      GRANT: 'true true true true',
      OTHER: 'false true true true',
      noteKeptLost: true,
      noteExact: false,
      noteExactLost: true,
      noteNoGrant: false,
      adhanExact: true,
      guard: 'RECHECK',
      guardPastGrace: 'RING',
    })
  })
  it.skipIf(!javac)('one sound per prayer (review ج): an exact alarm that comes after its guard rang is refused; the clock set back may ring it again', () => {
    expect(run('claim')).toEqual({ first: true, late: false, otherDay: true, otherId: true, again: true, kept: 16, lastKept: true })
  })
  it.skipIf(!javac)('request codes: no clash over two years, apart from the adhan’s and the suhoor’s', () => {
    expect(run('codes')).toEqual({ clash: 0 })
  })
  it.skipIf(!javac)('an idle phone: Fajr rings at its second on every Android; on 10 and 11 the guards, which share the exact alarm’s one in nine minutes there, are not set (the review of 27 Dec, finding 1)', () => {
    expect(run('idle')).toEqual({ sdk29: 0, sdk30: 0, sdk31: 0, sdk34: 0, sdk36: 0, were: true })
    // every guard goes through this one way, the first and each hop
    const p = code(`${PKG}/adhan/AdhanAlarmPlugin.java`)
    expect(p.match(/setAndAllowWhileIdle\(/g)).toHaveLength(1)
    expect(p).toMatch(/static void setGuard\([^)]*\) \{\s*if \(!AdhanGuardRules\.guards\(Build\.VERSION\.SDK_INT\)\) return;/)
  })
  it.skipIf(!javac)('the clock set ahead delivers at once every alarm it passed: none past half an hour rings, as the guards’ own rule (the review of 27 Dec, finding 7); an alarm of 1.3.4’s, with no time of its own, as before', () => {
    expect(run('tooLate')).toEqual({ onTime: false, late: false, clockAhead: true, noTime: false })
    const r = code(`${PKG}/adhan/AdhanReceiver.java`)
    const gate = r.indexOf('if ((ACTION_ALARM.equals(a) || ACTION_NOTE.equals(a)) && AdhanGuardRules.tooLate(at, System.currentTimeMillis())) {')
    expect(gate).toBeGreaterThan(0)
    expect(gate).toBeLessThan(r.indexOf('AdhanAlarmPlugin.claim('))
  })
  it.skipIf(!javac)('72 hours with the grant: every prayer once, exact, the guards silent', () => {
    expect(run('never')).toMatchObject({ missed: 0, twice: 0, late: 0, inexact: 0, tooLate: 0 })
    expect(run('guardFirst')).toMatchObject({ missed: 0, twice: 0, late: 0, inexact: 0, tooLate: 0 })
  })
  it.skipIf(!javac)('withdrawn at hour 15 with the app closed: every prayer after it still rings once, by its guard', () => {
    expect(run('withdrawn')).toMatchObject({ missed: 0, twice: 0, late: 0, inexact: 11, tooLate: 0, maxLateS: 0 })
    // an idle phone delays the guards 9 minutes: late, but once each, and the notification already shown is not rung again
    expect(run('withdrawnDoze')).toMatchObject({ missed: 0, twice: 0, inexact: 11, tooLate: 0 })
    expect(run('withdrawnDoze').maxLateS).toBeLessThanOrEqual(9 * 60)
  })
  it.skipIf(!javac)('the system’s window (an inexact alarm up to three quarters of its lead late, measured on Android 14): every prayer still rings once, within 90 s, by the hops', () => {
    // each guard as late as the system allows: the hops keep every prayer, never more than the last hop's window late
    const w = run('withdrawnWindow')
    expect(w).toMatchObject({ missed: 0, twice: 0, late: 0, inexact: 11, tooLate: 0 })
    expect(w.maxLateS).toBeLessThanOrEqual(90)
    // about ten hops a prayer, never hundreds (the receiver only, no screen, no sound)
    expect(w.hops).toBeLessThan(15 * 12)
    expect(run('backWindow')).toMatchObject({ missed: 0, twice: 0, inexact: 1, tooLate: 0 })
    // the guard at the prayer's own time, as first written: the window let it come past 30 minutes and ring nothing
    expect(run('atOnlyWindow').missed).toBeGreaterThan(0)
  })
  it.skipIf(!javac)('given back at hour 21 with the app closed: the prayer in the gap by its guard, then exact again', () => {
    expect(run('back')).toMatchObject({ missed: 0, twice: 0, late: 0, inexact: 1, tooLate: 0 })
  })
})

describe('the native side (F4)', () => {
  const plugin = code(`${PKG}/adhan/AdhanAlarmPlugin.java`)
  const receiver = code(`${PKG}/adhan/AdhanReceiver.java`)
  it('each kept prayer gets an inexact guard allowed while idle; the adhan kept without the grant too', () => {
    expect(plugin).toContain('am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, pending(ctx, AdhanReceiver.ACTION_GUARD, AdhanGuardRules.guardCode(id), extras, PendingIntent.FLAG_UPDATE_CURRENT));')
    expect(plugin).toContain('if (at <= now + 1000 || !AdhanGuardRules.guarded(note, can, lost, at, now)) continue;')
    // at half its lead (the hops), never at the prayer's own time hours ahead
    expect(plugin).toContain('setGuard(ctx, am, extras, AdhanGuardRules.guardAt(at, now));')
    expect(plugin).not.toContain('setGuard(ctx, am, extras, at);')
    // the old `if (items != null && can)` dropped every kept adhan when re-armed without the grant (a restart in the gap)
    expect(plugin).not.toContain('if (items != null && can)')
  })
  it('the receiver takes the guard and the re-granted notes; the grant given back re-arms as a re-grant', () => {
    expect(receiver).toContain('AdhanAlarmPlugin.guard(ctx, intent);')
    expect(receiver).toMatch(/ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED\.equals\(a\) \? AdhanGuardRules\.Cause\.GRANT\s*: Intent\.ACTION_BOOT_COMPLETED\.equals\(a\) \? AdhanGuardRules\.Cause\.BOOT\s*: AdhanGuardRules\.Cause\.OTHER/)
    // an exact alarm whose service may not start rings the prayer's notification, never silence
    expect(receiver).toContain('AdhanAlarmPlugin.notifyPrayer(ctx, intent);')
  })
  it('a ring from the guard: the service if the system lets it start, else the prayer’s notification on its own channel; rung once', () => {
    expect(plugin).toContain('ContextCompat.startForegroundService(ctx, s);')
    expect(plugin).toMatch(/if \(chan == null \|\| chan\.isEmpty\(\) \|\| nm\.getNotificationChannel\(chan\) == null\) chan = "default";/)
    expect(plugin).toContain('if (am != null) cancelAll(ctx, am, id);')
    // no words in the code (they come from the page): CLAUDE.md §4, native-langs-0072-add160
    expect(plugin).not.toMatch(/"(Dhuhr|Asr|Prayer|الظهر|العصر)"/)
  })
  it('a recording that is gone from the phone (a new edition took its place, the app closed before it planned again): the prayer comes as its notification, and a restart does not drop it (the review of 27 Dec, finding 6)', () => {
    const service = code(`${PKG}/adhan/AdhanService.java`)
    expect(service).toMatch(/!f\.exists\(\) \|\| !play\(f, [^{]*\{\s*AdhanAlarmPlugin\.notifyPrayer\(this, intent\);\s*stopNow\(\);/)
    expect(service).toMatch(/catch \(Exception e\) \{\s*return false;/)
    expect(plugin).toContain('if (!note && !SOUND.matcher(file).matches()) continue;')
    expect(plugin).not.toContain('.exists()')
  })
  it('one sound per prayer: a ring by any of the three alarms takes the prayer first; once rung, all three are cancelled', () => {
    expect(receiver.match(/if \(!AdhanAlarmPlugin\.claim\(ctx, id, at\)\) return;/g)).toHaveLength(2)
    expect(plugin).toContain('if (act == AdhanGuardRules.Act.RING && claim(ctx, id, at)) ring(ctx, intent, note);')
    for (const a of ['ALARM', 'NOTE', 'GUARD']) expect(plugin.split('private static void cancelAll')[1].split('}')[0]).toContain(`AdhanReceiver.ACTION_${a}`)
  })
  it('the plugin’s alarms lost: kept with the plan; a grant that goes while arming leaves the later notes their guards', () => {
    expect(plugin).toContain('keep.put("lost", lost);')
    expect(plugin).toMatch(/catch \(SecurityException e\) \{\s*can = false;\s*lost = true;\s*\}/)
    // a new plan carries no flag of the old one
    expect(plugin).toContain('arm(ctx, saved, AdhanGuardRules.Cause.PLAN)')
  })
  it('the manifest’s receiver is unchanged: explicit actions need no filter', () => {
    const m = read('web/android/app/src/main/AndroidManifest.xml')
    expect(m).not.toContain('adhan.GUARD')
    expect(m).toContain('<receiver android:name=".adhan.AdhanReceiver" android:exported="false">')
  })
})

describe('the page’s items for the guards (F4)', () => {
  const plan = (kind: string, id: number, at: number): PlannedAlert => ({ id, at, kind: kind as PlannedAlert['kind'], title: `t-${kind}`, body: `b-${kind}`, url: '' })
  it('every prayer of the plan, the service’s with their file and the others as notes, each with its channel and title', () => {
    const p = [plan('fajr', 1, 10), plan('sunrise', 2, 20), plan('dhuhr', 3, 30), plan('adhkarMorning', 4, 40)]
    const adhan: AdhanItem[] = [{ id: 1, at: 10, prayer: 'fajr', file: 'muslim-adhan-fajr-short-3b6884c69707.m4a', title: 'playing', body: 'b-fajr' }]
    const out = withGuards(p, adhan, (a) => (a.kind === 'dhuhr' ? 'alert-calm' : 'alert-adhan-short-3b6884c69707'))
    expect(out).toEqual([
      { ...adhan[0], chan: 'alert-adhan-short-3b6884c69707', ntitle: 't-fajr' },
      { id: 3, at: 30, prayer: 'dhuhr', file: '', title: 't-dhuhr', body: 'b-dhuhr', chan: 'alert-calm', ntitle: 't-dhuhr', note: true },
    ])
  })
  it('no channel: none sent (the native side falls back to the plugin’s default channel)', () => {
    const out = withGuards([plan('asr', 5, 50)], [], () => undefined)
    expect(out).toEqual([{ id: 5, at: 50, prayer: 'asr', file: '', title: 't-asr', body: 'b-asr', ntitle: 't-asr', note: true }])
  })
})
