// Android: a tap on the adhan's own notification opens its page (relay/w1/QUEUE.md 24 Dec 23:42 item 12). Its link had never
// reached the page: the intent carried no ACTION_VIEW, and Capacitor hands over the link of no other
// (AppPlugin.handleOnNewIntent), so the app opened where it was. Now it does, with the prayer's name: the Maghrib's leads to
// «عند الإفطار» from the first of Ramadan to its twenty-ninth, the others to the prayer times.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const kept = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k), clear: () => kept.clear() })
const { adhanTap } = await import('../../web/src/native/android/adhan-tap')
const { IFTAR_URL } = await import('../../web/src/native/iftar-tap')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const JAVA = 'web/android/app/src/main/java/com/alkhammashtalal/imuslim'
const LINK = '/today/times?tap=maghrib'
const at = (s: string) => new Date(`${s}+03:00`)
afterEach(() => kept.clear())

describe('the page a tapped prayer opens', () => {
  it('the Maghrib of a day of Ramadan: «عند الإفطار»; of any other day, and of the day that may be the Eid: the times', () => {
    kept.set('muslim.place.v1', JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    for (const d of ['2027-02-08T17:45:00', '2027-02-20T17:50:00', '2027-03-08T18:00:00']) expect(adhanTap(LINK, at(d)), d).toBe(IFTAR_URL)
    for (const d of ['2026-12-25T17:15:00', '2027-02-07T17:45:00', '2027-03-09T18:00:00']) expect(adhanTap(LINK, at(d)), d).toBe('/today/times')
  })
  it('by the server’s word and the person’s own date', () => {
    kept.set('muslim.hijri.global.v1', '-1')
    expect(adhanTap(LINK, at('2027-02-08T17:45:00'))).toBe('/today/times')
    expect(adhanTap(LINK, at('2027-03-09T18:00:00'))).toBe(IFTAR_URL)
    kept.set('muslim.hijri.offset.v1', '1')
    expect(adhanTap(LINK, at('2027-02-08T17:45:00'))).toBe(IFTAR_URL)
  })
  it('the other prayers: the times; any other link is left as it is', () => {
    for (const p of ['fajr', 'dhuhr', 'asr', 'isha']) expect(adhanTap(`/today/times?tap=${p}`, at('2027-02-20T17:50:00'))).toBe('/today/times')
    for (const l of ['/today/times', '/today/ramadan', '/today/times?tap=', '/today/times?part=meaning', '/quran/2/255']) expect(adhanTap(l, at('2027-02-20T17:50:00'))).toBeNull()
  })
})

describe('the link reaches the page', () => {
  it('every intent of the app that carries a link is one Capacitor hands over', () => {
    const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.java') ? [path.join(d, e.name)] : []))
    const all = files(path.join(ROOT, JAVA)).map((f) => fs.readFileSync(f, 'utf8'))
    // setData on an intent to the page with no action is what was wrong
    for (const s of all) for (const m of s.matchAll(/new Intent\((?:this|ctx|context|getContext\(\)), MainActivity\.class\)[\s\S]{0,240}/g)) expect(m[0].split(';').slice(0, 3).join(';')).not.toMatch(/setData\(/)
    expect(all.filter((s) => /new Intent\(Intent\.ACTION_VIEW, Uri\.parse\([^;]*MainActivity\.class\)/.test(s)).length).toBeGreaterThanOrEqual(5)
  })
  it('both notifications carry the prayer, from the plan to the tap', () => {
    const plugin = read(`${JAVA}/adhan/AdhanAlarmPlugin.java`)
    const service = read(`${JAVA}/adhan/AdhanService.java`)
    expect(plugin).toContain('extras.putExtra("prayer", o.optString("prayer", ""));')
    expect(plugin).toContain('openIntent(ctx, intent.getStringExtra("prayer"))')
    expect(service).toContain('AdhanAlarmPlugin.openIntent(this, prayer)')
    expect(service).toContain('intent.getStringExtra("prayer"))')
    expect(plugin).toContain('"imuslim://today/times" + tap')
    expect(read('web/src/native/NativeDevice.tsx')).toMatch(/isAndroid\(\) \? adhanTap\(to\) : null/)
  })
  it('over an open page, on both phones: its own query does not follow the tap, and «عن التطبيق» gives way to the page', () => {
    const src = read('web/src/native/NativeDevice.tsx')
    expect(src).toMatch(/onAlertTap\(\(path\) => \{\n(?:[^\n]*\n){2}\s+if \(path\.includes\('\?'\)\) history\.replaceState\(history\.state, '', location\.pathname \+ location\.hash\)\n\s+go\(path\)/)
    // a hash dropped here fires no hashchange, and App.tsx goTo, which closes «عن التطبيق», would find none
    expect(src).not.toMatch(/replaceState\(history\.state, '', location\.pathname\)/)
    expect(read('web/src/App.tsx')).toMatch(/function goTo\(path: string\) \{\n\s+if \(location\.hash\) \{/)
  })
  it('answered once: the app given back after the system ended it, or from the recent apps, does not open the old link again', () => {
    const main = read(`${JAVA}/MainActivity.java`)
    expect(main).toMatch(/if \(savedInstanceState != null \|\| \(getIntent\(\)\.getFlags\(\) & Intent\.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY\) != 0\)\n\s+setIntent\(new Intent\(Intent\.ACTION_MAIN\)\.setClass\(this, MainActivity\.class\)\);\n\s+asLink\(getIntent\(\)\);\n\s+super\.onCreate\(savedInstanceState\);/)
  })
})
