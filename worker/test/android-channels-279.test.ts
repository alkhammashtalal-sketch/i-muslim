// Android alert channels after a sound's new edition (fajr-next/android-r2.md, 3 Dec 2026): next served new Fajr clips;
// phones that held the old clip downloaded the new one and removed the old file, but kept every Fajr alert on the old
// channel alert-<key>-<old sha12>, whose sound was the removed file, so Fajr posted with no sound. AlertSoundsPlugin.ready()
// took channel:<key> from whichever channel Android listed last (a package's channels come in the order of their ids'
// hash codes), and nothing deleted a channel. The rules now live in AlertChannels.java (no Android in it), compiled and run
// here on the Mac (skipped where there is no javac), and the plugin is checked to use them.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const JAVA = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
const canJava = has('javac', ['-version'])

// The ids seen on the emulator (android-r2.md): Doha's Fajr clip before (3b6884c69707) and after (210c20d5162d) the
// deploy, with the «دخول وقت الصلاة» channels, Afifi's, and the channels that carry no file.
const OLD = '3b6884c69707'
const NEW = '210c20d5162d'
const IDS = [
  'alert-system',
  'alert-calm',
  'alert-entry-system',
  'alert-entry-calm',
  `alert-adhan-fajr-short-${OLD}`,
  `alert-adhan-fajr-short-${NEW}`,
  `alert-entry-adhan-fajr-short-${OLD}`,
  `alert-entry-adhan-fajr-short-${NEW}`,
  'alert-adhan-short-a5fd7fc62b44',
  'alert-entry-adhan-short-a5fd7fc62b44',
  'alert-p-fajr-short-afifi-bdb28eab2a5c',
  'alert-p-fajr-short-afifi-e89c0d1927e0',
  'alert-p-fajr-short-hakim-8ac3cb83b03a',
  'alert',
]

/** Java's String.hashCode, for the order Android lists a package's channels in (ArrayMap by hash). */
const jhash = (s: string) => [...s].reduce((h, c) => (Math.imul(31, h) + c.charCodeAt(0)) | 0, 0)

describe('android-channels-279: AlertChannels.java, compiled on its own', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'android-channels-279-'))
  const pkg = 'com.alkhammashtalal.imuslim'
  beforeAll(() => {
    if (!canJava) return
    fs.writeFileSync(
      path.join(dir, 'Check.java'),
      `package ${pkg};
import java.util.*;
public class Check {
    public static void main(String[] a) {
        List<String> ids = new ArrayList<>(Arrays.asList(a).subList(2, a.length));
        if (a[0].equals("stale")) { System.out.println(String.join(" ", AlertChannels.stale(a[1], ids))); return; }
        Set<String> kept = new HashSet<>(a[1].isEmpty() ? List.of() : Arrays.asList(a[1].split(",")));
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : AlertChannels.ready(ids, kept).entrySet()) sb.append(e.getKey()).append('=').append(e.getValue()).append('\\n');
        System.out.print(sb);
    }
}
`,
    )
    execFileSync('javac', ['-encoding', 'UTF-8', '-d', dir, path.join(ROOT, JAVA, 'AlertChannels.java'), path.join(dir, 'Check.java')], { stdio: 'pipe' })
  }, 60_000)
  const run = (...a: string[]) => execFileSync('java', ['-cp', dir, `${pkg}.Check`, ...a], { encoding: 'utf8' })
  const ready = (kept: string[], ids: string[]) =>
    Object.fromEntries(
      run('ready', kept.join(','), ...ids)
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((l) => l.split('=') as [string, string]),
    )

  it('the bug it replaces: «last listed wins» took the old Doha and Afifi channels', () => {
    const byHash = [...IDS].sort((x, y) => jhash(x) - jhash(y))
    const lastWins: Record<string, string> = {}
    for (const id of byHash) if (id.startsWith('alert-')) lastWins[`channel:${id.slice(6).replace(/-[0-9a-f]{12}$/, '')}`] = id
    expect(lastWins['channel:entry-adhan-fajr-short']).toBe(`alert-entry-adhan-fajr-short-${OLD}`)
    expect(lastWins['channel:adhan-fajr-short']).toBe(`alert-adhan-fajr-short-${OLD}`)
    expect(lastWins['channel:p-fajr-short-afifi']).toBe('alert-p-fajr-short-afifi-bdb28eab2a5c')
  })

  it.runIf(canJava)('after the new edition: every key names the kept file, in any order the system lists them', () => {
    const kept = [NEW, 'a5fd7fc62b44', 'e89c0d1927e0', '8ac3cb83b03a']
    for (const ids of [IDS, [...IDS].reverse(), [...IDS].sort((x, y) => jhash(x) - jhash(y))]) {
      const r = ready(kept, ids)
      expect(r['channel:adhan-fajr-short']).toBe(`alert-adhan-fajr-short-${NEW}`)
      expect(r['channel:entry-adhan-fajr-short']).toBe(`alert-entry-adhan-fajr-short-${NEW}`)
      expect(r['channel:p-fajr-short-afifi']).toBe('alert-p-fajr-short-afifi-e89c0d1927e0')
      expect(r['channel:p-fajr-short-hakim']).toBe('alert-p-fajr-short-hakim-8ac3cb83b03a')
      expect(r['channel:adhan-short']).toBe('alert-adhan-short-a5fd7fc62b44')
      // The channels with no file are as before.
      expect(r['channel:system']).toBe('alert-system')
      expect(r['channel:calm']).toBe('alert-calm')
      expect(r['channel:entry-system']).toBe('alert-entry-system')
      expect(Object.keys(r)).not.toContain('channel:') // «alert» (the plugin's own channel) is not an alert-* id
    }
  })

  it.runIf(canJava)('after a rollback to the old edition: the old channel again, as its file is the kept one', () => {
    const r = ready([OLD, 'bdb28eab2a5c'], IDS)
    expect(r['channel:adhan-fajr-short']).toBe(`alert-adhan-fajr-short-${OLD}`)
    expect(r['channel:entry-adhan-fajr-short']).toBe(`alert-entry-adhan-fajr-short-${OLD}`)
    expect(r['channel:p-fajr-short-afifi']).toBe('alert-p-fajr-short-afifi-bdb28eab2a5c')
  })

  it.runIf(canJava)('no kept file for a key: no channel for it, so the alert falls back to the phone’s sound', () => {
    const r = ready([], IDS)
    expect(r['channel:adhan-fajr-short']).toBeUndefined()
    expect(r['channel:p-fajr-short-afifi']).toBeUndefined()
    expect(r['channel:system']).toBe('alert-system')
  })

  it.runIf(canJava)('stale: only the other editions of the same key', () => {
    expect(run('stale', `alert-entry-adhan-fajr-short-${NEW}`, ...IDS).trim()).toBe(`alert-entry-adhan-fajr-short-${OLD}`)
    expect(run('stale', `alert-adhan-fajr-short-${NEW}`, ...IDS).trim()).toBe(`alert-adhan-fajr-short-${OLD}`)
    expect(run('stale', 'alert-p-fajr-short-afifi-e89c0d1927e0', ...IDS).trim()).toBe('alert-p-fajr-short-afifi-bdb28eab2a5c')
    // A key that is another's prefix, other muezzins, and the channels with no file are never touched.
    expect(run('stale', 'alert-p-fajr-short-hakim-8ac3cb83b03a', ...IDS).trim()).toBe('')
    expect(run('stale', 'alert-adhan-short-a5fd7fc62b44', ...IDS, 'alert-adhan-short--afifi-9f4bdbe7c5bb').trim()).toBe('')
    expect(run('stale', 'alert-system', ...IDS).trim()).toBe('')
  })
})

describe('android-channels-279: the plugin uses the rules', () => {
  const src = read(`${JAVA}/AlertSoundsPlugin.java`)
  it('ready() maps channel:<key> through AlertChannels.ready with the kept files’ hashes', () => {
    expect(src).toContain('kept.add(m.group(2));')
    expect(src).toContain('AlertChannels.ready(channelIds(nm), kept)')
    // The old rule (last listed wins) is gone.
    expect(src).not.toContain('replaceAll("-[0-9a-f]{12}$", "")')
  })
  it('channels() deletes the other editions when a downloaded sound’s channel is made, whether new or already there', () => {
    const at = src.indexOf('id = id + "-" + m.group(2);')
    const del = src.indexOf('for (String old : AlertChannels.stale(id, channelIds(nm))) nm.deleteNotificationChannel(old);')
    expect(at).toBeGreaterThan(0)
    expect(del).toBeGreaterThan(at)
    // Before the «had» check, so an existing channel (a rollback to an older edition) also clears the newer one.
    expect(del).toBeLessThan(src.indexOf('NotificationChannel had = nm.getNotificationChannel(id);'))
  })
  it('AlertChannels.java has no Android in it (compiled here on its own)', () => {
    expect(read(`${JAVA}/AlertChannels.java`)).not.toMatch(/import android\./)
  })
})
