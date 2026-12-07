// Add-on 0072-add273 (the adhan crisis of the published 1.3.1, build 34; root cause in
// relay/w1/0072-review-queue/adhan273/root-cause.md). Three guards, so none of it comes back:
//   1. Every sound name a prayer's notification can carry on the iPhone is a file the phone has: carried in the app's
//      bundle (and a resource of the Xcode project), the calm tone or the silent file, or a download of the manifest
//      under 30 s (Apple: «Sound files must be less than 30 seconds in length. If the sound file is longer than 30
//      seconds, the system plays the default sound instead»). And «مطلع الأذان» and «الأذان كاملًا» never leave the
//      notification silent: build 34 gave the full adhan's notification no sound and left it to an AlarmKit alarm.
//   2. The Fajr recordings keep «الصلاة خير من النوم»: each file's SHA-256 and its length (read from the CAF itself), and
//      a stored Whisper transcript of that exact file in which the tathwib is heard twice.
//   3. The muezzin choice stays visible: at the top of the adhan settings, whatever each prayer's sound.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLED_SOUNDS, CALM, localName, MAX_ALERT_SECONDS, parseManifest, slotOf, SOUND_SLOTS, soundFor, usable, withBundled, withCarried, type AlertSoundKind, type Ready, type SoundChoice } from '../../web/src/native/alert-sounds'
import { entrySound, fullId, shortId, SILENCE_IOS } from '../../web/src/native/adhan-sound'
import { ADHAN_DEFAULTS, ADHAN_MODES, MUEZZINS, PRAYERS, type AdhanPrefs, type Prayer } from '../../web/src/native/adhan-prefs'
import { allMuezzins, fajrListenMode, sharedMuezzin, withMuezzinAll } from '../../web/src/native/AdhanSettings'
import { listenPlan } from '../../web/src/native/sound-listen'
import { toNotification } from '../../web/src/native/notify'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const bytes = (p: string) => fs.readFileSync(path.join(ROOT, p))
const sha = (p: string) => crypto.createHash('sha256').update(bytes(p)).digest('hex')
const APP = 'web/ios/App/App'
const PBX = read('web/ios/App/App.xcodeproj/project.pbxproj')
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
const MANIFEST = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const BUNDLED: Ready = withBundled({}, IOS)
const M = withCarried(MANIFEST, BUNDLED)

/** The length of a CAF file in seconds, from its own chunks: `desc` (sample rate, frames per packet, bytes per packet)
 *  and `pakt` (valid frames) or, for a constant packet size, `data`. */
function cafSeconds(p: string): number {
  const b = bytes(p)
  expect(b.subarray(0, 4).toString('latin1')).toBe('caff')
  let i = 8
  let rate = 0
  let fpp = 0
  let bpp = 0
  let frames = -1
  let data = -1
  while (i + 12 <= b.length) {
    const type = b.subarray(i, i + 4).toString('latin1')
    const size = Number(b.readBigInt64BE(i + 4))
    const at = i + 12
    if (type === 'desc') {
      rate = b.readDoubleBE(at)
      bpp = b.readUInt32BE(at + 16)
      fpp = b.readUInt32BE(at + 20)
    }
    if (type === 'pakt') frames = Number(b.readBigInt64BE(at + 8))
    if (type === 'data') data = size === -1 ? b.length - at - 4 : size - 4
    if (size === -1) break
    i = at + size
  }
  if (frames >= 0) return frames / rate
  return ((data / bpp) * fpp) / rate
}

/** Where a name a notification carries can be found by the system (UNNotificationSound: Library/Sounds, then the
 *  bundle): null when nowhere. */
function whereIs(name: string, downloads: Set<string>): 'bundle' | 'download' | 'system' | null {
  if (name === 'default') return 'system'
  if (fs.existsSync(path.join(ROOT, APP, name)) && PBX.includes(`/* ${name} in Resources */,`)) return 'bundle'
  if (downloads.has(name)) return 'download'
  return null
}

describe('add273 §1.1 every notification sound on the iPhone is a file the phone has', () => {
  // Every alert clip of the manifest as a download would be named (alert-sounds.ts localName), under 30 s.
  const alertDownloads = MANIFEST.sounds.filter((e) => SOUND_SLOTS[slotOf(e.id)!] === 'alert' && e.approved && e.files.ios && e.files.ios.seconds < MAX_ALERT_SECONDS)
  const downloaded: Ready = Object.fromEntries(alertDownloads.map((e) => [e.id, localName(e.id, e.files.ios!)]))
  const names = new Set(Object.values(downloaded))
  const readies: [string, Ready][] = [
    ['fresh install (bundle only)', BUNDLED],
    ['after downloads', withBundled(downloaded, IOS)],
  ]

  it('the files the app carries are in the bundle, in the Xcode project, CAF, and the clips under 30 s', () => {
    for (const name of [...Object.values(IOS), CALM.ios, SILENCE_IOS]) {
      expect(fs.existsSync(path.join(ROOT, APP, name)), name).toBe(true)
      expect(PBX, name).toContain(`/* ${name} in Resources */,`)
    }
    for (const id of ['adhan-short', 'adhan-fajr-short']) expect(cafSeconds(`${APP}/${IOS[id]}`)).toBeLessThan(MAX_ALERT_SECONDS)
  })

  it('entrySound: every prayer, every mode, every muezzin, with and without the alarm, rings a file that exists', () => {
    let n = 0
    for (const [label, ready] of readies)
      for (const prayer of PRAYERS)
        for (const mode of ADHAN_MODES)
          for (const muezzin of MUEZZINS)
            for (const alarm of [false, true]) {
              const e = entrySound({ prayer, mode, muezzin, lang: 'ar', os: 'ios', ready, caps: { alarm: { [prayer]: alarm } }, own: true })
              const at = `${label} ${prayer} ${mode} ${muezzin} alarm=${alarm}`
              if (mode === 'silent') {
                expect(e.sound, at).toBeUndefined()
                continue
              }
              // build 34: «الأذان كاملًا» with the alarm allowed had no sound at all.
              expect(e.sound, at).toBeTruthy()
              expect(whereIs(e.sound!, names), `${at}: ${e.sound}`).not.toBeNull()
              // Never an alarm's or a full adhan's file as a notification sound (over 30 s: the system's default instead).
              if (e.sound !== 'default' && e.sound !== CALM.ios && e.sound !== SILENCE_IOS) expect(SOUND_SLOTS[slotOf(e.sound.replace(/^muslim-/, '').replace(/-[0-9a-f]{12}\.\w+$/, ''))!], at).toBe('alert')
              // A recorded adhan stays a recorded adhan: the Doha clips are in the bundle, so never the system's sound.
              if (mode === 'short' || mode === 'full') expect(e.sound, at).not.toBe('default')
              // Fajr is Fajr: never the regular opening (add267 §1).
              if (prayer === 'fajr' && (mode === 'short' || mode === 'full')) expect(e.sound, at).not.toMatch(/^muslim-adhan-short-/)
              n++
            }
    expect(n).toBeGreaterThan(500)
  })

  it('soundFor (the old single setting): every kind and choice rings a file that exists', () => {
    for (const [, ready] of readies)
      for (const kind of ['prayer', 'fajr', 'sunrise', 'ward', 'adhkar'] as AlertSoundKind[])
        for (const choice of ['system', 'calm', 'adhan'] as SoundChoice[]) {
          const s = soundFor(kind, choice, 'ios', ready).sound!
          expect(s).toBeTruthy()
          expect(whereIs(s, names), `${kind} ${choice} ${s}`).not.toBeNull()
        }
  })

  it('the scheduled notification itself carries the sound when the alarm also rings (the plugin gets `sound`)', () => {
    const prefs: AdhanPrefs = { ...ADHAN_DEFAULTS, modes: Object.fromEntries(PRAYERS.map((p) => [p, 'full'])) }
    for (const p of PRAYERS) {
      const a = { id: 1, kind: p, at: '2026-12-03T02:00:00.000Z', title: 't', body: 'b', url: '/today/times' }
      const n = toNotification(a as never, false, 'ios', { choice: 'adhan', ready: BUNDLED, adhan: { prefs, caps: { alarm: { [p]: true } } } }) as { sound?: string }
      expect(n.sound, p).toBe(p === 'fajr' ? IOS['adhan-fajr-short'] : IOS['adhan-short'])
    }
  })

  it('every launch plans the alerts again (so the first open after an update reschedules with the new sound)', () => {
    const src = read('web/src/native/NativeDevice.tsx')
    expect(src).toMatch(/useEffect\(\(\) => \{\s*void rescheduleAlerts\(lang\)\s*\}, \[lang\]\)/)
    // and a reschedule replaces what is pending with the new set (notify.ts): Android cancels then schedules; the iPhone
    // hands the whole set to the native side, which changes what differs (since build 42, adhan-fix-1207.test.ts).
    expect(read('web/src/native/notify.ts')).toMatch(/await cancelAll\(api\)\s*\/\/[^\n]*\n\s*const shown/)
    expect(read('web/src/native/notify.ts')).toContain('await api.apply({ notifications })')
  })
})

type Tx = { name: string; sha256: string; seconds: number; text: string; segments: { start: number; end: number; text: string }[]; halves?: { start: number; end: number; text: string }[] }
const tx = (f: string) => JSON.parse(read(`worker/test/fixtures/adhan-transcripts/${f}`)) as Tx
const norm = (s: string) => s.replace(/[ً-ْٰ]/g, '').replace(/[أإآ]/g, 'ا')
// «خير من النوم» alone: Whisper writes the first word of one recording as «أصلاة» (daghriri, 157.8 s); the three words
// after it are the tathwib's own and come in no other sentence of the adhan.
const TATHWIB = /خير\s*من\s*النوم/g
const count = (s: string) => norm(s).match(TATHWIB)?.length ?? 0
const tathwibAt = (segs: Tx['segments']) => segs.filter((s) => count(s.text) > 0).map((s) => s.start)

describe('add273 §1.2 the Fajr recordings keep «الصلاة خير من النوم»', () => {
  it('the Fajr clip the app carries (add275): same bytes as the repository’s, 22.75 s, the tathwib heard twice', () => {
    const name = IOS['adhan-fajr-short']
    const e = M.sounds.find((s) => s.id === 'adhan-fajr-short')!
    expect(sha(`${APP}/${name}`)).toBe(e.files.ios!.sha256)
    expect(sha(`web/public${e.files.ios!.path}`)).toBe(e.files.ios!.sha256)
    expect(cafSeconds(`${APP}/${name}`)).toBeCloseTo(22.75, 1)
    expect(e.files.ios!.seconds).toBeCloseTo(22.75, 1)
    const t = JSON.parse(read('worker/test/fixtures/adhan-transcripts/doha-fajr-clip-275.json')) as { sha256: string; halves_text: string }
    expect(t.sha256).toBe(e.files.ios!.sha256)
    // Whisper writes the second one only when the clip is read in two halves (its known drop after a long pause).
    expect(count(t.halves_text)).toBe(2)
  })

  it('the full Fajr adhan the app carries (in-app button, AlarmKit): 162 s, the tathwib twice after «حي على الفلاح»', () => {
    const name = IOS['adhan-alarm-fajr']
    expect(cafSeconds(`${APP}/${name}`)).toBeCloseTo(162.05, 1)
    const t = tx('doha-fajr-alarm-273.json')
    expect(t.sha256).toBe(sha(`${APP}/${name}`))
    expect(count(t.text)).toBe(2)
    const at = tathwibAt(t.segments)
    expect(at.length).toBe(2)
    // Where it is: after the second «حي على الفلاح», near two minutes in (why a short listen never reaches it).
    for (const s of at) expect(s).toBeGreaterThan(110)
    // The regular opening never has it.
    expect(count(tx('doha-short-273.json').text)).toBe(0)
  })

  for (const z of MUEZZINS.filter((x) => x !== 'doha' && x !== 'egypt')) {
    it(`${z}: his Fajr adhan (served and in the repository) has the tathwib; his Fajr clip, when he has one, is his own and under 30 s`, () => {
      const full = M.sounds.find((s) => s.id === fullId('fajr', z))!
      const t = tx(`${z}-fajr-full-273.json`)
      expect(sha(`web/public${full.files.ios!.path}`)).toBe(full.files.ios!.sha256)
      expect(t.sha256).toBe(full.files.ios!.sha256)
      expect(t.seconds).toBeCloseTo(full.files.ios!.seconds, 0)
      expect(count(t.text)).toBeGreaterThanOrEqual(2)
      const clip = usable(M, shortId('fajr', z), 'ios')
      if (clip) {
        expect(cafSeconds(`web/public${clip.files.ios!.path}`)).toBeLessThan(MAX_ALERT_SECONDS)
        expect(clip.files.ios!.sha256).not.toBe(usable(M, shortId('dhuhr', z), 'ios')!.files.ios!.sha256)
      }
    })
  }
})

describe('add273 §1.3 the muezzin choice is visible and works', () => {
  const doha5 = ['doha', 'daghriri', 'khoj', 'afifi', 'surayhi']
  it('offered for the five at once whatever the prayers’ sound (the default «صوت النظام» too)', () => {
    // add275: Hakim's first tathwib is his Fajr clip (carried in the iPhone app), so he is offered for every mode.
    for (const legacy of ['system', 'calm', 'adhan'] as SoundChoice[]) expect(allMuezzins(M, ADHAN_DEFAULTS, legacy, 'ios')).toEqual([...doha5, 'hakim'])
    const full: AdhanPrefs = { ...ADHAN_DEFAULTS, modes: Object.fromEntries(PRAYERS.map((p) => [p, 'full'])) }
    expect(allMuezzins(M, full, 'adhan', 'ios')).toEqual([...doha5, 'hakim'])
    // Android (its own files, no alarm files needed): the same men, Hakim once the server lists his clip (as here).
    expect(allMuezzins(M, ADHAN_DEFAULTS, 'adhan', 'android')).toEqual([...doha5, 'hakim'])
  })
  it('a choice applies to the five, and the list marks it', () => {
    expect(sharedMuezzin(ADHAN_DEFAULTS)).toBe('doha')
    const p = { ...ADHAN_DEFAULTS, muezzin: Object.fromEntries(PRAYERS.map((x) => [x, 'khoj'])) } as AdhanPrefs
    expect(sharedMuezzin(p)).toBe('khoj')
    expect(sharedMuezzin({ ...p, muezzin: { ...p.muezzin, isha: 'afifi' } })).toBeNull()
  })
  it('picking a muezzin under «صوت النظام» turns those prayers to his opening clip; other choices stay', () => {
    const p = withMuezzinAll(ADHAN_DEFAULTS, 'system', 'afifi')
    for (const x of PRAYERS) {
      expect(p.muezzin[x]).toBe('afifi')
      expect(p.modes[x]).toBe('short')
    }
    const mixed = withMuezzinAll({ ...ADHAN_DEFAULTS, modes: { fajr: 'full', dhuhr: 'calm', asr: 'silent' } }, 'system', 'khoj')
    expect(mixed.modes).toEqual({ fajr: 'full', dhuhr: 'calm', asr: 'silent', maghrib: 'short', isha: 'short' })
    // under the old «مطلع الأذان» nothing needs switching
    expect(withMuezzinAll(ADHAN_DEFAULTS, 'adhan', 'khoj').modes).toEqual({})
  })
  it('the whole Fajr adhan is one tap away at the top, in the chosen muezzin’s voice', () => {
    const src = read('web/src/native/AdhanSettings.tsx')
    expect(src).toContain('data-testid="adhan-fajr-full-listen" onClick={() => void previewMuezzin(\'fajr\', \'full\', fajrZ)}')
    expect(src.indexOf('data-testid="adhan-fajr-full-row"')).toBeLessThan(src.indexOf('{PRAYERS.map((p) => {\n        const mode = modeFor(prefs, p, legacy)'))
  })
  it('each muezzin’s Fajr «استمع» plays his own Fajr clip, «الصلاة خير من النوم» twice, from the app (add275)', () => {
    for (const z of [...doha5, 'hakim'] as const) {
      expect(fajrListenMode(M, z, 'ios')).toBe('short')
      const plan = listenPlan({ kind: 'short', prayer: 'fajr' as Prayer, muezzin: z }, 'ios', M, BUNDLED, 1)!
      expect(plan.path, z).toBe('')
      expect(plan.opts.local, z).toBe(z === 'hakim' ? IOS['adhan-fajr-tathwib--hakim'] : IOS[shortId('fajr', z)])
      expect(plan.opts.stopAfter, z).toBeUndefined()
    }
  })
  it('the list is drawn at the top of the adhan settings, not inside a closed prayer row or behind a mode', () => {
    const src = read('web/src/native/AdhanSettings.tsx')
    const list = src.indexOf('data-testid="adhan-muezzins"')
    const rows = src.indexOf('{PRAYERS.map((p) => {\n        const mode = modeFor(prefs, p, legacy)')
    expect(list).toBeGreaterThan(0)
    expect(list).toBeLessThan(rows)
    expect(src).toContain('{all.length > 1 && (')
    expect(src).toContain('const all = allMuezzins(m, prefs, legacy, nos)')
  })
  it('the in-app adhan on the times page plays the chosen muezzin on the iPhone', () => {
    const src = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(src).toContain("sl.listen(n, { kind: n === 'fajr' ? 'short' : 'full', prayer: n, muezzin: z }, prefs.volume)")
    expect(src).toContain('onClick={() => playAdhan(n, adhanOf(n)!)}')
  })
})
