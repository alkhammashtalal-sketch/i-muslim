// The adhan made sure on the iPhone (add-on 0072-add248 §3.1): the opening carried in the app is there under the name
// the notification asks for, a CAF iOS plays for an alert and under 30 seconds; «استمع» goes to the native player
// (.playback, so the silent switch does not mute it) with the file first; «جرّب الأذان الآن» sends a real alert in 10
// seconds with that sound; a tap on a full-adhan alert plays it in the app; the new words in every served language.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLED_SOUNDS } from '../../web/src/native/alert-sounds'
import { soundFor } from '../../web/src/native/alert-sounds'
import { anyPrayerBell, playsAfterTap, previewOpts, TEST_SECONDS, tryOpening } from '../../web/src/native/adhan-try'
import { ADHAN_TRY_TABLE_ID, ADHAN_TRY_TEXT } from '../../web/src/native/adhan-try-strings'
import { nativeSeconds, nativeSteps } from '../../web/src/v2/daily/adhan-player'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const APP = 'web/ios/App/App'
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>

/** A CAF file's format and length from its own chunks (Apple, «Core Audio Format Specification»). */
function caf(buf: Buffer) {
  expect(buf.subarray(0, 4).toString('latin1')).toBe('caff')
  let off = 8
  let rate = 0
  let fmt = ''
  let bytesPerPacket = 0
  let framesPerPacket = 0
  let data = 0
  while (off + 12 <= buf.length) {
    const type = buf.subarray(off, off + 4).toString('latin1')
    const size = Number(buf.readBigInt64BE(off + 4))
    const body = off + 12
    if (type === 'desc') {
      rate = buf.readDoubleBE(body)
      fmt = buf.subarray(body + 8, body + 12).toString('latin1')
      bytesPerPacket = buf.readUInt32BE(body + 16)
      framesPerPacket = buf.readUInt32BE(body + 20)
    }
    if (type === 'data') data = (size === -1 ? buf.length - body : size) - 4
    if (size < 0) break
    off = body + size
  }
  return { fmt, rate, seconds: (data / bytesPerPacket) * framesPerPacket / rate }
}

describe('the opening carried in the app (§1.2, §2.2)', () => {
  const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
  // The openings (the full adhan's alarm files, carried since add-on 0072-add251: fulladhan-251.test.ts).
  for (const [id, name] of Object.entries(IOS).filter(([k]) => k.endsWith('-short')))
    it(`${id}: ${name} in the bundle, CAF IMA4, under 30 seconds, the notification's name`, () => {
      const file = path.join(ROOT, APP, name)
      expect(fs.existsSync(file)).toBe(true)
      // Copy Bundle Resources of the App target, by this exact name (case-sensitive).
      expect(pbx).toContain(`/* ${name} in Resources */ = {isa = PBXBuildFile;`)
      expect(pbx).toMatch(new RegExp(`\\t\\t\\t\\t[0-9A-F]{24} /\\* ${name.replace(/\./g, '\\.')} in Resources \\*/,`))
      const buf = fs.readFileSync(file)
      const c = caf(buf)
      expect(['ima4', 'lpcm', 'ulaw', 'alaw']).toContain(c.fmt)
      expect(c.fmt).toBe('ima4')
      expect(c.seconds).toBeGreaterThan(15)
      expect(c.seconds).toBeLessThan(30)
      // The name carries the bytes' own hash, as a download would (localName).
      expect(crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12)).toBe(/-([0-9a-f]{12})\.caf$/.exec(name)![1])
      // What the prayer's notification asks UNNotificationSound(named:) for, with the bundle answering the slot.
      const kind = id === 'adhan-fajr-short' ? 'fajr' : 'prayer'
      expect(soundFor(kind, 'adhan', 'ios', { ...IOS })).toEqual({ sound: name })
    })
})

describe('«استمع» goes native on the iPhone (§1.1, §2.1)', () => {
  it('the file first, no connection needed; the stream with the opening behind it', () => {
    const doha = IOS['adhan-short']
    expect(nativeSteps('/sounds/adhan-full-dhuhr.m4a', { local: doha, fallback: doha })).toEqual([{ name: doha }])
    const full = nativeSteps('/sounds/adhan-full-dhuhr.m4a', { fallback: doha })
    expect(full).toHaveLength(2)
    expect((full[0] as { url: string }).url).toMatch(/\/sounds\/adhan-full-dhuhr\.m4a$/)
    expect(full[1]).toEqual({ name: doha })
    expect(nativeSeconds(20, 19.85)).toBe(19.85)
    expect(nativeSeconds(undefined, 139.7)).toBe(139.7)
    expect(nativeSeconds(undefined, 0)).toBeNull()
  })
  it('the settings give the opening its file and the full adhan its fallback', () => {
    const ready = { ...IOS }
    expect(previewOpts('short', 'dhuhr', 'doha', ready, 19.85, 1)).toEqual({ volume: 1, stopAfter: 19.85, local: IOS['adhan-short'] })
    expect(previewOpts('short', 'fajr', 'doha', ready, 19.85, 0.5)).toEqual({ volume: 0.5, stopAfter: 19.85, local: IOS['adhan-fajr-short'] })
    expect(previewOpts('full', 'asr', 'doha', ready, undefined, 1)).toEqual({ volume: 1, fallback: IOS['adhan-short'] })
    // Another muezzin whose opening is not on the phone streams its own voice, never Doha's in its place.
    expect(previewOpts('short', 'dhuhr', 'egypt', ready, 19, 1)).toEqual({ volume: 1, stopAfter: 19 })
  })
  it('the player and the settings take the native path on iOS; Swift plays under .playback and logs the route', () => {
    const player = read('web/src/v2/daily/adhan-player.ts')
    // add267 §3: the calm tone, the phone's sound and a kept file go native on Android too.
    expect(player).toMatch(/if \(nativeAdhan\(\) \|\| opts\.calm \|\| opts\.system \|\| \(opts\.local && !path\)\) return playNative\(prayer, path, opts\)/)
    expect(player).toMatch(/nativeAdhan = \(\) => platform\(\) === 'ios'/)
    const settings = read('web/src/native/AdhanSettings.tsx')
    // add267 §3: every «استمع» of the settings goes through sound-listen.ts, which plays through this same player.
    expect(settings).toMatch(/sl\.listen\(key, what, prefs\.volume\)/)
    expect(read('web/src/native/sound-listen.ts')).toContain('toggleAdhan(key, plan.path, plan.opts)')
    const swift = read(`${APP}/AlertSoundsPlugin.swift`)
    expect(swift).toContain('setCategory(.playback')
    expect(swift).toMatch(/Self\.fetch\(stream\)/)
    expect(swift).toMatch(/NSLog\("\[adhan\] preview file=.*route=/)
    // Both the file and the stream start the .playback session before they play.
    const body = swift.slice(swift.indexOf('@objc func preview('), swift.indexOf('@objc func stopPreview('))
    expect(body.indexOf('Self.startSession()')).toBeLessThan(body.indexOf('p.play()'))
    expect(body.lastIndexOf('Self.startSession()')).toBeLessThan(body.lastIndexOf('p.play()'))
  })
})

describe('«جرّب الأذان الآن» (§2.4)', () => {
  it('a real local notification in 10 seconds with the opening the prayers ring', () => {
    expect(TEST_SECONDS).toBe(10)
    expect(tryOpening({ ...IOS }, 'doha')).toBe(IOS['adhan-short'])
    expect(tryOpening({}, 'doha')).toBe(IOS['adhan-short'])
    expect(tryOpening({ 'adhan-short--egypt': 'muslim-adhan-short--egypt-0123456789ab.caf' }, 'egypt')).toBe('muslim-adhan-short--egypt-0123456789ab.caf')
    const dev = read('web/src/native/adhan-try-device.ts')
    expect(dev).toMatch(/AlertSounds\.testAlert\(\{ seconds: TEST_SECONDS, sound,/)
    const swift = read(`${APP}/AlertSoundsPlugin.swift`)
    // since build 42 at its absolute date, now + seconds (Talal 7 Dec, adhan.md (د); adhan-fix-1207.test.ts)
    expect(swift).toContain('let at = (Date().timeIntervalSince1970 + seconds) * 1000')
    expect(swift).toContain('trigger: UNCalendarNotificationTrigger(dateMatching: AlertPlanCore.components(at), repeats: false)')
    expect(swift).toMatch(/UNNotificationSound\(named: UNNotificationSoundName\(name\)\)/)
    expect(swift).toContain('CAPPluginMethod(name: "testAlert"')
    // Its identifier is not a number, so the alerts' reschedule (cancel by numeric id) never removes it.
    expect(swift).toContain('static let testID = "muslim-adhan-test"')
    expect(read('web/src/native/AdhanSettings.tsx')).toContain('data-testid="adhan-try"')
  })
})

describe('a tap on a full-adhan alert plays it in the app (§2.2)', () => {
  const now = Date.parse('2026-11-24T09:00:00Z')
  it('only for a prayer whose choice is the full adhan, no alarm, within 20 minutes', () => {
    expect(playsAfterTap({ kind: 'dhuhr', mode: 'full', alarm: false, at: '2026-11-24T08:50:00.000Z', now })).toBe(true)
    expect(playsAfterTap({ kind: 'dhuhr', mode: 'full', alarm: true, at: '2026-11-24T08:50:00.000Z', now })).toBe(false)
    expect(playsAfterTap({ kind: 'dhuhr', mode: 'short', alarm: false, at: '2026-11-24T08:50:00.000Z', now })).toBe(false)
    expect(playsAfterTap({ kind: 'dhuhr', mode: 'full', alarm: false, at: '2026-11-24T07:00:00.000Z', now })).toBe(false)
    expect(playsAfterTap({ kind: 'test', mode: 'full', alarm: false, at: '2026-11-24T08:59:00.000Z', now })).toBe(false)
    expect(playsAfterTap({ kind: 'dhuhr', mode: 'full', alarm: false, at: undefined, now })).toBe(false)
    expect(anyPrayerBell([])).toBe(false)
    expect(anyPrayerBell(['sunrise'])).toBe(false)
    expect(anyPrayerBell(['sunrise', 'asr'])).toBe(true)
  })
})

describe('the add248 words in every served language (§2.3)', () => {
  const flat = (o: object) => o as Record<string, string>
  const EIGHT = ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
  const files = [
    ...fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json')).map((f) => `web/src/i18n/packs/${f}`),
    'web/src/anylang/ready-ui/ko.json',
    ...['ak', 'ff', 'lg', 'ln', 'om', 'rn'].map((c) => `scripts/anylang/ui-human-1.3.1/${c}.json`),
  ]
  it('the same seven keys and {n} everywhere, calm, no exclamation', () => {
    const en = flat(ADHAN_TRY_TEXT.en)
    expect(Object.keys(en)).toHaveLength(7)
    const rows: [string, Record<string, string>][] = [['ar', flat(ADHAN_TRY_TEXT.ar)], ...EIGHT.map((l) => [l, flat(ADHAN_TRY_TEXT[l])] as [string, Record<string, string>])]
    for (const f of files) rows.push([f, (JSON.parse(read(f)) as Record<string, Record<string, string>>)[ADHAN_TRY_TABLE_ID]])
    expect(rows).toHaveLength(1 + 8 + 29)
    for (const [f, t] of rows) {
      expect(t, f).toBeDefined()
      expect(Object.keys(t).sort(), f).toEqual(Object.keys(en).sort())
      for (const k of Object.keys(en)) {
        expect(t[k], `${f} ${k}`).not.toMatch(/[!！]/)
        expect(t[k].trim().length, `${f} ${k}`).toBeGreaterThan(0)
        expect((t[k].match(/\{n\}/g) ?? []).length, `${f} ${k}`).toBe(k === 'testSoon' ? 1 : 0)
      }
    }
    expect(ADHAN_TRY_TEXT.ar.test).toBe('جرّب الأذان الآن')
  })
})
