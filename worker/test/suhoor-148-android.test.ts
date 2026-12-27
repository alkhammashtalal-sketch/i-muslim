// «منبّه السحور» on Android (Ramadan 1.4.0; web/android/…/suhoor/): the rules compiled with javac and run on a fake
// clock (worker/test/java/SuhoorRulesMain.java), and the guards: the alarm stream and setAlarmClock, «غفوة» never past
// Fajr, never rung late, the receiver and the service in the manifest, the plugin registered, never the adhan's sound,
// and the adhan's own service untouched (CLAUDE.md §14: Android's code in web/android alone).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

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
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'suhoor-148-android-'))
const run = (s: string) => JSON.parse(execFileSync('java', ['-cp', dir, 'SuhoorRulesMain', s], { encoding: 'utf8' }))

describe('Android’s suhoor rules on a fake clock', () => {
  beforeAll(() => {
    if (!javac) return
    execFileSync('javac', ['-d', dir, path.join(ROOT, PKG, 'suhoor/SuhoorRules.java'), path.join(import.meta.dirname, 'java/SuhoorRulesMain.java')], { stdio: 'pipe' })
  }, 120_000)
  it.skipIf(!javac)('the days ahead: at most 14, ahead of the lead, in order, one a day; none when off', () => {
    expect(run('wanted')).toEqual({ bad: 0, max: 14, off: 0 })
  })
  it.skipIf(!javac)('the snooze: never within a minute of Fajr from any minute choice; the ringing stops at five minutes or at Fajr', () => {
    expect(run('snooze')).toEqual({ past: 0, rings: [2, 3, 5, 6, 9], refused: true, ringUntil: true, ringFive: true })
  })
  it.skipIf(!javac)('without «Alarms & reminders» (the default of a new install from Android 14 on): set again as it comes near, it rings five minutes late at the most and never after Fajr, with four wakes at the most; set once in the evening it could come an hour late', () => {
    const r = run('held')
    expect(r).toMatchObject({ runs: 2000, past: 0, backwards: 0, onceMin: 60 })
    expect(r.lateSec).toBeLessThanOrEqual(315)
    expect(r.wakes).toBeLessThanOrEqual(4)
  })
  it.skipIf(!javac)('«غفوة» without that grant: pressed at any second, and held back by the system as long as it may, it still rings a minute before Fajr; three minutes the shortest; ten minutes always would have come after Fajr, where nothing rings', () => {
    const r = run('snoozeHeld')
    // the whole ten minutes until 18.5 minutes before Fajr, and none under 6.25
    expect(r).toEqual({ past: 0, silentAtTen: true, shortestSec: 180, fullSec: 18.5 * 60, lastOfferSec: 6.25 * 60 })
  })
  it.skipIf(!javac)('«غفوة» pressed at any second of the ring it was offered on: another ring a minute before Fajr at the latest, or the alarm rings on; with the grant there is always another', () => {
    const r = run('pressed')
    expect(r).toEqual({ past: 0, none: 0, shortestSec: 301, onHeld: true, lostBefore: true })
    const s = code(`${PKG}/suhoor/SuhoorService.java`)
    expect(s).toContain('if (!set && player != null && nm != null) nm.notify(NOTIFICATION, notification(System.currentTimeMillis()));')
    expect(code(`${PKG}/suhoor/SuhoorNote.java`)).toMatch(/else if \(!SuhoorStore\.snooze\([^;]*\) && System\.currentTimeMillis\(\) < fajr\) ring\(ctx, intent\);/)
  })
  it.skipIf(!javac)('request codes: one a day and its snooze, no clash over two years, apart from the adhan’s and the goals’ ids', () => {
    expect(run('codes')).toEqual({ clash: 0, bad: 0, high: true })
  })
  it.skipIf(!javac)('72 hours from the eve of Ramadan: two days rung on time, two snoozes, nothing late, nothing at or past Fajr', () => {
    expect(run('run72')).toEqual({ rings: 4, snoozes: 2, late: 0, pastFajr: 0 })
  })
})

describe('the server’s offset and the alarm stopped (Android)', () => {
  it.skipIf(!javac)('occasions-148 (fake-clock F2): an older read never replaces a newer one; a value with no time never replaces one with a time', () => {
    expect(run('fresher')).toMatchObject({ fresher: [true, true, false, false, true, true] })
  })
  it.skipIf(!javac)('the phone’s clock set a month ahead and back: what was read then is dated after now, and refuses no read made since, nor stands for a word read since the month began (the server’s review of 27 Dec, 5)', () => {
    expect(run('fresher')).toMatchObject({ clock: [true, false, true, true, -1] })
    const st = code(`${PKG}/suhoor/SuhoorStore.java`)
    expect(st.match(/SuhoorRules\.fresher\(/g)).toHaveLength(3)
    expect(st.match(/SuhoorRules\.fresher\(at, sp\.getLong\("(globalAt|ramadanOnAt|eidsAt)", -1\), System\.currentTimeMillis\(\)\)/g)).toHaveLength(3)
    expect(code(`${PKG}/suhoor/FastingMoon.java`)).toContain('long readAt = SuhoorRules.dated(sp.getLong("globalAt", -1), now);')
  })
  it.skipIf(!javac)('occasions-148 review: the server’s «ramadan» off drops the Ramadan days, never the person’s own fast; read strictly', () => {
    expect(run('ramadanOff')).toEqual({ on: 3, off: 'd2', parsed: [0, 1, 1, -1] })
  })
  it.skipIf(!javac)('occasions-148 (fake-clock F3): a goal alarm within two minutes of a suhoor alarm (rung, or due under the offset in force) is near; 120 s is not', () => {
    expect(run('near')).toEqual({ near: [true, true, false, true, false, true, false, true] })
  })
  it('occasions-148 (fake-clock F3): GoalStore.arm and GoalReceiver never ring a goal «منبّه» near the suhoor; the service notes its ring', () => {
    const gs = code(`${PKG}/goals/GoalStore.java`)
    expect(gs).toContain('boolean clock = "alarm".equals(o.optString("style")) && !SuhoorStore.nearSuhoor(ctx, at);')
    expect(gs).toContain('if (can && clock) am.setAlarmClock(')
    const gr = code(`${PKG}/goals/GoalReceiver.java`)
    expect(gr).toContain('boolean alarm = "alarm".equals(in.getStringExtra("style")) && !SuhoorStore.nearSuhoor(ctx, System.currentTimeMillis());')
    expect(code(`${PKG}/suhoor/SuhoorService.java`)).toContain('SuhoorStore.noteRing(this, now);')
  })
  it('the page’s read keeps its time on its way to the phone’s side: a time in ms is read as the Long it is, never by getDouble or getInt, which give null for one (the review of 27 Dec, finding 3)', () => {
    // Capacitor's own rule (PluginCall.java): the kinds of number each takes
    const call = read('web/node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/PluginCall.java')
    const kinds = (m: string) => [...call.slice(call.indexOf(`public ${m}, @Nullable`)).split('\n    }\n')[0].matchAll(/instanceof (\w+)/g)].map((x) => x[1])
    expect(kinds('Double getDouble(String name')).toEqual(['Double', 'Float', 'Integer'])
    expect(kinds('Integer getInt(String name')).toEqual(['Integer'])
    const pl = code(`${PKG}/suhoor/SuhoorAlarmPlugin.java`)
    expect(pl).toContain('long at = call.getData().optLong("globalAt", -1);')
    expect(pl).toContain('if (at >= 0) o.put("globalAt", at);')
    // and no other time of the page's is lost the same way: what the app's own plugins read so are small numbers
    const java = (d: string): string[] => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? java(`${d}/${e.name}`) : [`${d}/${e.name}`]))
    const names = java(PKG).flatMap((f) => [...code(f).matchAll(/call\.get(?:Double|Int|Float)\("(\w+)"/g)].map((x) => x[1]))
    expect(names).toContain('global')
    expect(names.filter((n) => /At$|time|date/i.test(n))).toEqual([])
  })
  it.skipIf(!javac)('the days of the server offset in force; a read six hours before the next candidate day; none when off or past', () => {
    expect(run('globals')).toEqual({ zero: '2027-02-08…2027-03-09', zeroN: 30, one: '2027-02-07…2027-03-08', oneN: 30, none: 31, refresh: true, refreshOff: -1, refreshLate: -1 })
  })
  it.skipIf(!javac)('a word set right late in the evening, or a phone with no network at the first read: read again two hours before the alarm, and 55 minutes before where the alarm is exact; without the grant never so near that the read takes the alarm’s own place (the server’s review of 27 Dec, 4)', () => {
    // held back as long as the system may, the last read still comes six minutes before the alarm
    expect(run('reads')).toEqual({ exact: [360, 120, 55], inexact: [360, 120], leastSec: 375 })
    expect(code(`${PKG}/suhoor/SuhoorStore.java`)).toContain('SuhoorRules.refreshAt(s.optBoolean("on"), slots(s), now, exact(ctx));')
  })
  it.skipIf(!javac)('the days set again in the suhoor’s last minute (a read of the offset that comes late, the app opened): the alarm due then stays as it was set and rings; turned off, its day taken off, no fasting day by the word just read, an Eid announced or «ramadan» off still take it away (the review of 27 Dec)', () => {
    // sixty seconds of the last hundred and twenty were silent
    expect(run('due')).toEqual({ silent: 0, skipped: 60, early: 0, after: 0, off: 0, removed: 0, word: 0, eid: 0, kill: 0 })
    const st = code(`${PKG}/suhoor/SuhoorStore.java`)
    const arm = st.slice(st.indexOf('static synchronized int arm('), st.indexOf('static void rearm('))
    expect(arm).toContain('SuhoorRules.due(s.optBoolean("on"), slots(s), now, global(ctx, s), ramadanOn(ctx, s), eids(ctx))) due.add(SuhoorRules.code(slot.day, false));')
    expect(arm).toMatch(/if \(due\.contains\(code\)\) \{\s*set\.put\(code\);\s*continue;\s*\}\s*PendingIntent p = alarmIntent\(ctx, code, null, false, PendingIntent\.FLAG_NO_CREATE\);\s*if \(p != null\) am\.cancel\(p\);/)
    // by the word just read, not the one before it: what the page brings is kept first
    for (const k of ['keepGlobal(ctx, ', 'keepRamadanOn(ctx, ', 'keepEids(ctx, ']) expect(arm.indexOf(k), k).toBeLessThan(arm.indexOf('SuhoorRules.due('))
    expect(arm.indexOf('SuhoorRules.due(')).toBeLessThan(arm.indexOf('am.cancel(p)'))
    // the snooze has a code of its own, never in that list: off alone cancels it
    expect(st.match(/set\.put\(/g)).toHaveLength(2)
    expect(arm).toContain('if (!s.optBoolean("on")) cancelSnooze(ctx, null);')
  })
  it.skipIf(!javac)('/api/config/hijri read strictly: an integer (1.0 too) within −2…2, clamped; anything else changes nothing', () => {
    expect(run('parse')).toEqual({ values: [1, -1, 0, 2, null, 1, null, null, null, null] })
  })
  it('the read off the main thread before every re-arm (receiver goAsync, service thread), the last value kept; the stop noted; the plugin hands it over', () => {
    const r = code(`${PKG}/suhoor/SuhoorReceiver.java`)
    expect(r).toContain('final PendingResult pending = goAsync();')
    expect(r.indexOf('SuhoorStore.readGlobal(ctx);')).toBeLessThan(r.lastIndexOf('SuhoorStore.rearm(ctx);'))
    const st = code(`${PKG}/suhoor/SuhoorStore.java`)
    expect(st).toContain('c.setConnectTimeout(10_000);')
    // occasions-148 (fake-clock F2): this side's read at its time; the page's with its time; the fresher kept
    expect(st).toContain('keepGlobal(ctx, SuhoorRules.parseGlobal(b.toString()), now);')
    // occasions-148 review: the server's «ramadan» switch from the same answer and from the page, by the same rule
    expect(st).toContain('keepRamadanOn(ctx, SuhoorRules.parseRamadanOn(b.toString()), now);')
    expect(st).toContain('if (!SuhoorRules.fresher(at, sp.getLong("ramadanOnAt", -1), System.currentTimeMillis())) return;')
    expect(st).toContain('keepRamadanOn(ctx, saved.optBoolean("ramadanOn", true) ? 1 : 0, saved.optLong("globalAt", -1));')
    expect(code(`${PKG}/suhoor/SuhoorAlarmPlugin.java`)).toContain('o.put("ramadanOn", ramadanOn.booleanValue());')
    expect(st).toContain('if (g == SuhoorRules.NO_GLOBAL) return;')
    expect(st).toContain('if (!SuhoorRules.fresher(at, sp.getLong("globalAt", -1), System.currentTimeMillis())) return;')
    expect(st).toContain('SuhoorRules.wanted(s.optBoolean("on"), slots(s), now, SuhoorRules.DAYS, global(ctx, s), ramadanOn(ctx, s), eids(ctx))')
    const sv = code(`${PKG}/suhoor/SuhoorService.java`)
    expect(sv).toContain('if (ACTION_STOP.equals(a)) SuhoorStore.noteStop(this);')
    expect(code(`${PKG}/suhoor/SuhoorAlarmPlugin.java`)).toContain('public void lastStop(PluginCall call)')
  })
})

describe('the Android guards', () => {
  it('the alarm stream, setAlarmClock with the grant, the inexact fallback without it', () => {
    const s = code(`${PKG}/suhoor/SuhoorStore.java`)
    expect(s).toContain('AudioAttributes.USAGE_ALARM')
    expect(s).toContain('am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, SuhoorReceiver.openIntent(ctx)), p)')
    expect(s).toContain('am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)')
  })
  it('where no service may start it rings as a notification: the alarm’s own volume, repeated until answered, with «إيقاف» and «غفوة», gone when the service would stop', () => {
    const r = code(`${PKG}/suhoor/SuhoorReceiver.java`)
    // the refused start is never swallowed, and the days after it are set again as after the service's ring
    expect(r).toMatch(/startForegroundService\(ctx, s\);\s+return;\s+\} catch \(RuntimeException e\) \{\s+SuhoorNote\.ring\(ctx, intent\);\s+\}\s+\}\s+final PendingResult pending = goAsync\(\);/)
    const n = code(`${PKG}/suhoor/SuhoorNote.java`)
    expect(n).toContain('RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : gentle, SuhoorStore.alarmAudio());')
    expect(n).toContain('n.flags |= Notification.FLAG_INSISTENT;')
    expect(n).toContain('.setTimeoutAfter(Math.max(1000, SuhoorRules.ringUntil(now, fajr) - now))')
    expect(n).toContain('.setDeleteIntent(stop)')
    expect(n).toContain('if (SuhoorRules.snoozeAt(now, fajr, SuhoorStore.exact(ctx)) >= 0) b.addAction(')
    expect(n).toContain('SuhoorStore.noteRing(ctx, now);')
    expect(n.indexOf('.cancel(SuhoorService.NOTIFICATION);')).toBeLessThan(n.indexOf('SuhoorStore.snooze(ctx, '))
    // both ways of ringing say the same words
    expect(code(`${PKG}/suhoor/SuhoorService.java`)).toContain('SuhoorNote.base(this, SuhoorStore.CHANNEL, sub)')
    // the wakes before an inexact alarm: only without the grant, only where they cannot take its place, never late over it
    const s = code(`${PKG}/suhoor/SuhoorStore.java`)
    expect(s).toContain('long near = first > 0 && !exact(ctx) && mayWake(ctx) ? SuhoorRules.nearAt(now, first) : -1;')
    expect(r).toContain('if (intent.getLongExtra("at", 0) > System.currentTimeMillis() + SuhoorRules.LEAD_MS) SuhoorStore.rearm(ctx);')
  })
  it('its line is whole when the notification is opened, by both ways of ringing: the thirtieth’s says what to do either way, and is not cut at one line', () => {
    const n = code(`${PKG}/suhoor/SuhoorNote.java`)
    const base = n.slice(n.indexOf('static NotificationCompat.Builder base('), n.indexOf('private static String channel('))
    expect(base).toContain('.setContentText(sub)')
    expect(base).toContain('.setStyle(new NotificationCompat.BigTextStyle().bigText(sub))')
    // and nothing puts another style in its place
    expect(n.match(/\.setStyle\(/g)).toHaveLength(1)
    expect(code(`${PKG}/suhoor/SuhoorService.java`)).not.toContain('.setStyle(')
  })
  it('never rung late: an alarm arriving at or after Fajr rings nothing; a restart re-arms without ringing', () => {
    const r = code(`${PKG}/suhoor/SuhoorReceiver.java`)
    expect(r).toContain('if (fajr > 0 && System.currentTimeMillis() >= fajr) return;')
    expect(r).toContain('SuhoorStore.rearm(ctx);')
  })
  it('«غفوة» only while it fits before Fajr; the sound the phone’s alarm or the calm tone, never an adhan', () => {
    const s = code(`${PKG}/suhoor/SuhoorService.java`)
    expect(s).toContain('if (SuhoorRules.snoozeAt(now, fajr, SuhoorStore.exact(this)) >= 0) b.addAction')
    // and the alarm set again is the one offered, by the same rule
    expect(code(`${PKG}/suhoor/SuhoorStore.java`)).toContain('long at = SuhoorRules.pressedAt(System.currentTimeMillis(), fajr, exact(ctx));')
    expect(s).toContain('RingtoneManager.TYPE_ALARM')
    expect(code(`${PKG}/suhoor/SuhoorStore.java`)).toContain('"muslim_calm"')
    for (const f of ['SuhoorService.java', 'SuhoorStore.java', 'SuhoorReceiver.java', 'SuhoorNote.java']) expect(code(`${PKG}/suhoor/${f}`)).not.toMatch(/adhan/i)
  })
  it('the phone’s alarm sound «None», or a file that is gone: the calm tone the app carries, never a silent suhoor, by both ways of ringing (the review of 27 Dec, finding 5)', () => {
    const st = code(`${PKG}/suhoor/SuhoorStore.java`)
    const sound = st.slice(st.indexOf('static Uri sound(Context ctx)'), st.indexOf('static AudioAttributes alarmAudio()'))
    // RingtoneManager.getDefaultUri never answers null for the alarm (it names the setting): what is set there is asked
    expect(sound).toMatch(/Uri phone = RingtoneManager\.getActualDefaultRingtoneUri\(ctx, RingtoneManager\.TYPE_ALARM\);\s*boolean none = phone == null \|\| phone\.toString\(\)\.isEmpty\(\);/)
    expect(sound).toContain('return none || "gentle".equals(saved(ctx).optString("sound")) ? calm(ctx) : null;')
    expect(sound).toContain('getIdentifier("muslim_calm", "raw", ctx.getPackageName())')
    // the notification's channel is made with the same answer, a channel of its own for each of the two sounds
    expect(code(`${PKG}/suhoor/SuhoorNote.java`)).toContain('Uri gentle = SuhoorStore.sound(ctx);')
    const s = code(`${PKG}/suhoor/SuhoorService.java`)
    expect(s).toContain('if (!play(uri == null ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : uri)) play(SuhoorStore.calm(this));')
    expect(s).toMatch(/player\.start\(\);\s*return true;\s*\} catch \(Exception e\) \{\s*release\(\);\s*return false;/)
    expect(fs.existsSync(path.join(ROOT, 'web/android/app/src/main/res/raw/muslim_calm.wav'))).toBe(true)
  })
  it('the notifications refused, so no «إيقاف» anywhere: the volume keys end the ring, there alone; and turned off in the app while it rings, it stops (the review of 27 Dec, finding 8)', () => {
    const s = code(`${PKG}/suhoor/SuhoorService.java`)
    const keys = s.slice(s.indexOf('private void keys()'), s.indexOf('private void release()'))
    // with the notifications allowed the keys stay the phone's own volume, as before
    expect(keys).toContain('if (session != null || shown()) return;')
    // «إيقاف» is hidden as well where the suhoor's own channel alone is turned off
    expect(s).toContain('return NotificationManagerCompat.from(this).areNotificationsEnabled() && (c == null || c.getImportance() != NotificationManager.IMPORTANCE_NONE);')
    expect(s).toContain('nm.getNotificationChannel(SuhoorStore.CHANNEL)')
    // a session with no callback is handed no key (AOSP MediaSession.postToCallbackDelayed): set before it plays and is active,
    // here and in the adhan's service
    for (const x of [keys, code(`${PKG}/adhan/AdhanService.java`)]) {
      expect(x).toMatch(/session\.setCallback\(new MediaSession\.Callback\(\) \{\s*@Override\s*public void onStop\(\) \{[^}]*stopNow\(\);/)
      expect(x.indexOf('session.setCallback(')).toBeLessThan(x.indexOf('session.setActive(true)'))
    }
    expect(keys.indexOf('session.setCallback(')).toBeLessThan(keys.indexOf('session.setPlaybackState('))
    expect(keys).toMatch(/public void onAdjustVolume\(int direction\) \{\s*SuhoorStore\.noteStop\(SuhoorService\.this\);\s*stopNow\(\);/)
    expect(keys).toContain('session.setActive(true);')
    expect(s).toMatch(/play\(\);\s*keys\(\);\s*handler\.postDelayed\(/)
    // and they are given back whenever the ring ends
    for (const m of ['private void stopNow()', 'public void onDestroy()']) expect(s.slice(s.indexOf(m)).split('}')[0], m).toContain('endKeys();')
    const pl = code(`${PKG}/suhoor/SuhoorAlarmPlugin.java`)
    const off = pl.slice(pl.indexOf('public void configure('), pl.indexOf('public void enable('))
    expect(off).toContain('if (!s.optBoolean("on")) getContext().stopService(new Intent(getContext(), SuhoorService.class));')
  })
  it('the manifest and the plugin', () => {
    const m = read('web/android/app/src/main/AndroidManifest.xml')
    expect(m).toContain('android:name=".suhoor.SuhoorService"')
    expect(m).toContain('<receiver android:name=".suhoor.SuhoorReceiver" android:exported="false">')
    expect(code(`${PKG}/MainActivity.java`)).toContain('registerPlugin(com.alkhammashtalal.imuslim.suhoor.SuhoorAlarmPlugin.class);')
    expect(code(`${PKG}/suhoor/SuhoorAlarmPlugin.java`)).toContain('@CapacitorPlugin(name = "SuhoorAlarm")')
  })
  it('the adhan’s service is as it was (b1a9715b4) but for what its notification opens (adhan-tap-1224) and the prayer’s notification where its recording is gone (the review of 27 Dec, finding 6); its receiver and plugin changed only for the guards (fix-f4-kb-1221) and that link', () => {
    const was = execFileSync('git', ['show', `b1a9715b4:${PKG}/adhan/AdhanService.java`], { cwd: ROOT, encoding: 'utf8' })
    // the tap alone: the link with the prayer is made in AdhanAlarmPlugin.openIntent; how it rings and stops is untouched
    const tap: [string, string][] = [
      ['import com.alkhammashtalal.imuslim.MainActivity;\n', ''],
      ['notification(String title, String body, String stop) {\n', 'notification(String title, String body, String stop, String prayer) {\n'],
      ['        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);\n        open.setData(android.net.Uri.parse("imuslim://today/times"));\n', ''],
      ['PendingIntent.getActivity(this, 0, open, ', 'PendingIntent.getActivity(this, 0, AdhanAlarmPlugin.openIntent(this, prayer), '],
      ['getString(R.string.adhan_stop) : stop);\n', 'getString(R.string.adhan_stop) : stop, intent.getStringExtra("prayer"));\n'],
      // the recording gone or not playing: the prayer's own notification, where it stopped with nothing
      [
        '        if (f == null || !AdhanAlarmPlugin.SOUND.matcher(f.getName()).matches() || !f.exists()) {\n            stopNow();\n            return START_NOT_STICKY;\n        }\n        play(f, Math.max(0f, Math.min(1f, volume)));\n',
        '        // The recording gone (a new edition took its place and the app closed before it planned again) or not playing: the\n        // prayer\'s own notification on its channel, never silence.\n        if (f == null || !AdhanAlarmPlugin.SOUND.matcher(f.getName()).matches() || !f.exists() || !play(f, Math.max(0f, Math.min(1f, volume)))) {\n            AdhanAlarmPlugin.notifyPrayer(this, intent);\n            stopNow();\n        }\n',
      ],
      ['    private void play(File f, float volume) {\n', '    private boolean play(File f, float volume) {\n'],
      ['        } catch (Exception e) {\n            stopNow();\n            return;\n        }\n', '        } catch (Exception e) {\n            return false;\n        }\n'],
      ['        session.setActive(true);\n    }\n', '        session.setActive(true);\n        return true;\n    }\n'],
    ]
    for (const [x] of tap) expect(was.split(x), x).toHaveLength(2)
    expect(read(`${PKG}/adhan/AdhanService.java`)).toBe(tap.reduce((t, [x, y]) => t.replace(x, y), was))
    // the suhoor never reaches the adhan's code (adhan-guard-f4.test.ts pins the guards themselves)
    for (const f of ['adhan/AdhanReceiver.java', 'adhan/AdhanAlarmPlugin.java', 'adhan/AdhanGuardRules.java']) expect(code(`${PKG}/${f}`), f).not.toMatch(/[Ss]uhoor/)
  })
})
