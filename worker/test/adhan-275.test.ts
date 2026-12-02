// Add-on 0072-add275 (Talal 2 Dec 18:30: «أنا أبغى بس المقطع حق الصلاة خير من النوم، قصها وحطها … ما أبغى الأذان يكون من
// أول الآخرة في الفجر»): the Fajr is «الصلاة خير من النوم», twice, cut from each muezzin's own Fajr adhan, and nothing
// else, by default in the four places it is heard:
//   1. the Fajr notification (and «منبّه الفجر» with «الأذان مرة»);
//   2. the times page's Fajr button;
//   3. «استمع» for Fajr in the adhan settings and under each muezzin, in the chosen voice;
//   4. «جرّب الأذان الآن» when the tested prayer is Fajr.
// «الفجر: الأذان كاملًا» stays a choice of the settings, never the default; a Fajr saved as the whole adhan moves to the
// clip once. Each clip: its SHA-256, its length from the CAF itself, and a stored Whisper transcript of that very file
// that begins with the tathwib and holds nothing else. A notification sound is under 30 s; only Hakim's two tathwibs
// (39.7 s) pass it, carried for playing inside the app, never a notification's.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLED_SOUNDS, MAX_ALERT_SECONDS, parseManifest, slotOf, SOUND_SLOTS, withBundled, withCarried, type Ready } from '../../web/src/native/alert-sounds'
import { entrySound, shortId } from '../../web/src/native/adhan-sound'
import { ADHAN_DEFAULTS, ADHAN_MODES, adhanStored, FAJR_MOVED, MUEZZINS, readAdhanPrefs, type Muezzin } from '../../web/src/native/adhan-prefs'
import { listenPlan } from '../../web/src/native/sound-listen'
import { tryOpening } from '../../web/src/native/adhan-try'
import { alarmSoundFile } from '../../web/src/native/fajr-alarm'
import { settingsOf } from '../../web/src/native/adhan-sheet'
import { tathwibLabel, TATHWIB_AR } from '../../web/src/native/adhan-strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const sha = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex')
const APP = 'web/ios/App/App'
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
const MANIFEST = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const READY: Ready = withBundled({}, IOS)
const M = withCarried(MANIFEST, READY)
const VOICES = MUEZZINS.filter((z) => z !== 'egypt') as Muezzin[]

function cafSeconds(p: string): number {
  const b = fs.readFileSync(path.join(ROOT, p))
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
  return frames >= 0 ? frames / rate : ((data / bpp) * fpp) / rate
}

type Tx = { sha256: string; seconds: number; text: string; halves_text: string; words: { w: string }[]; halves: { w: string }[] }
const tx = (f: string) => JSON.parse(read(`worker/test/fixtures/adhan-transcripts/${f}`)) as Tx
const norm = (s: string) => s.replace(/[ً-ْٰ]/g, '').replace(/[أإآ]/g, 'ا')
/** The tathwib's four words, as Whisper may write them (the article swallowed in the singing: «أصلاة»). */
const TATHWIB_WORD = /^(ال)?ا?صلاة$|^خير$|^من$|^النوم$/
const fixtureOf = (z: Muezzin) => `${z}-fajr-clip-275.json`

describe('add275 the clips: «الصلاة خير من النوم» and nothing else', () => {
  for (const z of VOICES) {
    it(`${z}: his clip is carried, is the manifest’s, under 30 s, and Whisper reads the tathwib first and only`, () => {
      const id = shortId('fajr', z)
      const name = IOS[id]
      expect(name, z).toBeTruthy()
      const e = M.sounds.find((s) => s.id === id)!
      expect(sha(`${APP}/${name}`)).toBe(e.files.ios!.sha256)
      expect(sha(`web/public${e.files.ios!.path}`)).toBe(e.files.ios!.sha256)
      expect(read('web/ios/App/App.xcodeproj/project.pbxproj')).toContain(`/* ${name} in Resources */,`)
      const secs = cafSeconds(`${APP}/${name}`)
      expect(secs).toBeLessThan(MAX_ALERT_SECONDS)
      expect(secs).toBeCloseTo(e.files.ios!.seconds, 1)
      const t = tx(fixtureOf(z))
      expect(t.sha256).toBe(e.files.ios!.sha256)
      // begins with «الصلاة», ends with «النوم», no other word in between or around
      const words = t.halves.map((w) => norm(w.w).replace(/[.,،]/g, ''))
      expect(words[0], z).toMatch(/صلاة$/)
      expect(words.at(-1), z).toBe('النوم')
      // Hakim's notification clip is his first tathwib alone (both take 39.7 s); the others hold both
      if (z !== 'hakim') {
        expect(words.filter((w) => w === 'النوم').length, z).toBe(2)
        for (const w of words) expect(w, `${z}: ${t.halves_text}`).toMatch(TATHWIB_WORD)
      } else expect(norm(t.text)).toBe(norm(TATHWIB_AR))
    })
  }

  it('Hakim’s two tathwibs (39.7 s) are carried for the app alone: an in-app slot, never a notification’s', () => {
    const name = IOS['adhan-fajr-tathwib--hakim']
    expect(SOUND_SLOTS[slotOf('adhan-fajr-tathwib--hakim')!]).toBe('inApp')
    expect(cafSeconds(`${APP}/${name}`)).toBeCloseTo(39.7, 1)
    expect(cafSeconds(`${APP}/${name}`)).toBeGreaterThan(MAX_ALERT_SECONDS)
    const t = tx('hakim-fajr-tathwib-275.json')
    expect(t.sha256).toBe(sha(`${APP}/${name}`))
    const words = t.halves.map((w) => norm(w.w))
    expect(words.filter((w) => w === 'النوم').length).toBe(2)
    for (const w of words) expect(w).toMatch(TATHWIB_WORD)
    // never a notification's sound: no mode of any prayer rings it
    for (const mode of ADHAN_MODES)
      for (const alarm of [false, true]) expect(entrySound({ prayer: 'fajr', mode, muezzin: 'hakim', lang: 'ar', os: 'ios', ready: READY, caps: { alarm: { fajr: alarm } }, own: true }).sound).not.toBe(name)
  })

  it('every carried sound over 30 s is an in-app or alarm file, never an alert slot', () => {
    for (const [id, name] of Object.entries(IOS)) {
      const secs = cafSeconds(`${APP}/${name}`)
      if (secs >= MAX_ALERT_SECONDS) expect(SOUND_SLOTS[slotOf(id)!], id).not.toBe('alert')
      else if (SOUND_SLOTS[slotOf(id)!] === 'alert') expect(secs, id).toBeLessThan(MAX_ALERT_SECONDS)
    }
  })
})

describe('add275 the four places default to the clip', () => {
  const clip = (z: Muezzin) => IOS[shortId('fajr', z)]
  const inApp = (z: Muezzin) => (z === 'hakim' ? IOS['adhan-fajr-tathwib--hakim'] : clip(z))

  it('1. the Fajr notification: «مطلع» and «الأذان كاملًا» (with or without the alarm) ring his clip; «منبّه الفجر» too', () => {
    for (const z of VOICES) {
      for (const mode of ['short', 'full'] as const)
        for (const alarm of [false, true]) expect(entrySound({ prayer: 'fajr', mode, muezzin: z, lang: 'ar', os: 'ios', ready: READY, caps: { alarm: { fajr: alarm } }, own: true }).sound, `${z} ${mode} ${alarm}`).toBe(clip(z))
      expect(alarmSoundFile('adhan', READY, z), z).toBe(clip(z))
    }
    // the old single setting «مطلع الأذان» (1.1–1.2): Doha's clip
    expect(entrySound({ prayer: 'fajr', mode: 'short', muezzin: 'doha', lang: 'ar', os: 'ios', ready: READY, caps: { alarm: {} }, own: false }).sound).toBe(clip('doha'))
  })

  it('2. the times page’s Fajr button: the clip in the chosen voice, never the whole adhan', () => {
    const src = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(src).toContain("sl.listen(n, { kind: n === 'fajr' ? 'short' : 'full', prayer: n, muezzin: z }, prefs.volume)")
    expect(src).toContain("if (n === 'fajr' || z !== 'doha') {")
    expect(src).toContain("const clip = adhans && (fajrClipPath(adhans, z) ?? fajrClipPath(adhans, 'doha'))")
    for (const z of VOICES) expect(listenPlan({ kind: 'short', prayer: 'fajr', muezzin: z }, 'ios', M, READY, 1)!.opts.local, z).toBe(inApp(z))
  })

  it('3. «استمع» for Fajr in the settings and under each muezzin, and «منبّه الفجر»’s: the clip', () => {
    const settings = read('web/src/native/AdhanSettings.tsx')
    expect(settings).toContain("onClick={() => void previewMuezzin('fajr', fm, y)}")
    expect(settings).toContain('const fajrLabel = tathwibLabel(lang)')
    expect(read('web/src/native/FajrAlarmSettings.tsx')).toContain("{ kind: 'short', prayer: 'fajr'")
    // the Fajr row's clip is named by the adhan's own words in every language
    for (const l of ['ar', 'en', 'ur', 'fr', 'tr', 'zh']) expect(tathwibLabel(l), l).toContain(TATHWIB_AR)
  })

  it('4. «جرّب الأذان الآن» with Fajr: his notification clip (under 30 s)', () => {
    for (const z of VOICES) expect(tryOpening(READY, z, 'fajr'), z).toBe(clip(z))
  })
})

describe('add275 «الأذان كاملًا» for Fajr: a choice, not the default', () => {
  it('a Fajr saved as the whole adhan before 1.3.2 (36) moves to the clip, once', () => {
    expect(readAdhanPrefs({ modes: { fajr: 'full', dhuhr: 'full' } }).modes).toEqual({ fajr: 'short', dhuhr: 'full' })
    expect(readAdhanPrefs({ modes: { fajr: 'full' }, [FAJR_MOVED]: true }).modes).toEqual({ fajr: 'full' })
  })
  it('a choice saved since carries the mark, so the person can go back to the whole adhan', () => {
    const chosen = { ...ADHAN_DEFAULTS, modes: { fajr: 'full' as const } }
    const stored = adhanStored(readAdhanPrefs({ ...chosen, [FAJR_MOVED]: true }))!
    expect(stored[FAJR_MOVED]).toBe(true)
    expect(readAdhanPrefs(stored).modes.fajr).toBe('full')
    const src = read('web/src/native/adhan-prefs.ts')
    expect(src).toContain('const s = adhanStored(readAdhanPrefs({ ...p, [FAJR_MOVED]: true }))')
  })
  it('the first sheet’s «الأذان كاملًا» sets the four to it and Fajr to its clip', () => {
    const s = settingsOf('full', ADHAN_DEFAULTS)
    expect(s.prefs.modes).toEqual({ fajr: 'short', dhuhr: 'full', asr: 'full', maghrib: 'full', isha: 'full' })
  })
  it('«الفجر: الأذان كاملًا» is still offered in the settings', () => {
    expect(read('web/src/native/AdhanSettings.tsx')).toContain("data-testid=\"adhan-fajr-full-listen\" onClick={() => void previewMuezzin('fajr', 'full', fajrZ)}")
  })
})
