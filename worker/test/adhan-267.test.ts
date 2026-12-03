// Add-on 0072-add267 (build 34). §1: Fajr is Fajr on every path. In build 33 the Fajr clip (adhan-fajr-short) was byte
// for byte the regular opening, the four «الله أكبر» (add21 §4), so the Fajr notification, the full adhan's fallback,
// «استمع» and the lock screen rang an opening no different from any prayer's; and «منبّه الفجر» with «الأذان مرة» looked
// for its file in Library/Sounds alone, so the carried one was never found. Now the Fajr clip is a continuous stretch of
// the Fajr recording with «الصلاة خير من النوم» twice (scripts/adhan/fajr_clip.py, its Whisper transcript in the
// fixtures), the Fajr alarm rings the Fajr adhan whole, and no fallback for Fajr reaches the regular adhan's file.
// §3: «استمع» beside every sound choice of the settings, each playing a file that exists.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLED_SOUNDS, CALM, MAX_ALERT_SECONDS, parseManifest, soundFor, withBundled, withCarried, type Ready } from '../../web/src/native/alert-sounds'
import { alarmId, entrySound, fullId, shortId } from '../../web/src/native/adhan-sound'
import { PRAYERS, type AdhanMode, type Prayer } from '../../web/src/native/adhan-prefs'
import { tryOpening } from '../../web/src/native/adhan-try'
import { alarmPrayers } from '../../web/src/native/adhan-alarm-ios'
import { alarmSoundFile, alarmSounds } from '../../web/src/native/fajr-alarm'
import { offeredModes } from '../../web/src/native/AdhanSettings'
import { listenPlan, type Listen } from '../../web/src/native/sound-listen'
import { nativeSteps } from '../../web/src/v2/daily/adhan-player'
import { ADHAN_DEFAULTS } from '../../web/src/native/adhan-prefs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const sha = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex')
const APP = 'web/ios/App/App'
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>
const MANIFEST = parseManifest(JSON.parse(read('web/public/sounds/manifest.json')))
const READY_IOS: Ready = withBundled({}, IOS)
const M_IOS = withCarried(MANIFEST, READY_IOS)
const entry = (id: string) => MANIFEST.sounds.find((s) => s.id === id)!
/** Every name the regular adhan's files go by: Fajr must never ring one of them. */
const REGULAR = new Set([IOS['adhan-short'], entry('adhan-short').files.ios!.path, entry('adhan-short').files.android!.path])
const tx = (f: string) => JSON.parse(read(`worker/test/fixtures/adhan-transcripts/${f}`)) as { sha256?: string; seconds: number; text: string; segments: { start: number; end: number; text: string }[] }
const TATHWIB = /الصلاة\s*خير\s*من\s*النوم/g
const norm = (s: string) => s.replace(/[ً-ْٰ]/g, '').replace(/[أإآ]/g, 'ا')

describe('§1 the Fajr files themselves', () => {
  it('the Fajr clip is its own file, not the regular opening, under 30 s, carried in the app and served alike', () => {
    const f = entry('adhan-fajr-short')
    const r = entry('adhan-short')
    expect(f.files.ios!.sha256).not.toBe(r.files.ios!.sha256)
    expect(f.files.android!.sha256).not.toBe(r.files.android!.sha256)
    expect(f.files.ios!.seconds).toBeLessThan(MAX_ALERT_SECONDS)
    expect(IOS['adhan-fajr-short']).not.toBe(IOS['adhan-short'])
    // add275 on next (Talal 3 Dec): the server serves the new cut; build 34 (1.3.1) keeps the clip it carries, which
    // answers the slot first (needsDownload is false for a carried slot), so its own file and name stand.
    expect(IOS['adhan-fajr-short']).toBe('muslim-adhan-fajr-short-8c660457408b.caf')
    expect(sha(`${APP}/${IOS['adhan-fajr-short']}`)).toBe('8c660457408b55a77cd9e9e0699759ccac7d025ab1473e6df36dad6a4eeed712')
    expect(f.files.ios!.sha256).toBe('269013e1affcbf82a7ef9a0f2da6be8c0ada57c6eb47c31cf3175ab3e84b008e')
    expect(sha(`web/public${f.files.ios!.path}`)).toBe(f.files.ios!.sha256)
    expect(sha(`web/public${f.files.android!.path}`)).toBe(f.files.android!.sha256)
    const pbx = read('web/ios/App/App.xcodeproj/project.pbxproj')
    expect(pbx).toContain(`/* ${IOS['adhan-fajr-short']} in Resources */,`)
    // The old copy of the regular opening is no longer a resource of the app (it would answer the Fajr slot too).
    expect(pbx).not.toContain('muslim-adhan-fajr-short-6dee51f16e84.caf')
  })

  it('Whisper hears «الصلاة خير من النوم» twice in the Fajr clip that ships, and in the Fajr adhan, and in no other', () => {
    const clip = tx('doha-fajr-clip-275.json') // add275's cut, served by next: «الصلاة خير من النوم» twice and nothing else
    expect(clip.sha256).toBe(entry('adhan-fajr-short').files.ios!.sha256)
    expect(norm((clip as { halves_text: string }).halves_text).match(TATHWIB)?.length).toBe(2)
    expect(tx('doha-fajr-clip-267.json').sha256).toBe(sha(`${APP}/${IOS['adhan-fajr-short']}`)) // the carried one, as before
    const full = tx('doha-fajr-alarm-267.json')
    expect(full.sha256).toBe(sha(`${APP}/${IOS['adhan-alarm-fajr']}`))
    expect(norm(full.text).match(TATHWIB)?.length).toBe(2)
    // The old clip (= the regular opening): the four «الله أكبر» and nothing else.
    const old = tx('doha-short-6dee-267.json')
    expect(old.sha256).toBe(entry('adhan-short').files.ios!.sha256)
    expect(norm(old.text).match(TATHWIB)).toBeNull()
    const dhuhr = tx('doha-dhuhr-alarm-267.json')
    expect(dhuhr.sha256).toBe(sha(`${APP}/${IOS['adhan-alarm-dhuhr']}`))
    expect(norm(dhuhr.text).match(TATHWIB)).toBeNull()
  })

  it('the Fajr adhan is longer than the others by the two phrases of the tathwib', () => {
    const fajr = entry('adhan-full-fajr').files.ios!.seconds
    for (const p of ['dhuhr', 'asr', 'maghrib', 'isha']) {
      const d = fajr - entry(`adhan-full-${p}`).files.ios!.seconds
      expect(d).toBeGreaterThan(20)
      expect(d).toBeLessThan(25)
    }
  })
})

describe('§1 every path rings Fajr with a Fajr file', () => {
  const both: Ready = { ...READY_IOS }
  it('the notification (and the lock screen, which shows it): «مطلع الأذان» and the full adhan’s fallback', () => {
    expect(soundFor('fajr', 'adhan', 'ios', both)).toEqual({ sound: IOS['adhan-fajr-short'] })
    expect(soundFor('prayer', 'adhan', 'ios', both)).toEqual({ sound: IOS['adhan-short'] })
    // No Fajr clip on the phone: the phone's sound, never the regular opening.
    expect(soundFor('fajr', 'adhan', 'ios', { 'adhan-short': IOS['adhan-short'] })).toEqual({ sound: 'default' })
    const base = { prayer: 'fajr' as Prayer, muezzin: 'doha' as const, lang: 'ar', os: 'ios' as const, ready: both, own: true }
    expect(entrySound({ ...base, mode: 'short', caps: { alarm: {} } }).sound).toBe(IOS['adhan-fajr-short'])
    expect(entrySound({ ...base, mode: 'full', caps: { alarm: {} } })).toEqual({ sound: IOS['adhan-fajr-short'], plays: 'short' })
    expect(entrySound({ ...base, mode: 'full', caps: { alarm: { fajr: true } } })).toEqual({ alarm: true, plays: 'full' })
  })
  it('the adhan’s alarm (AlarmKit) and «منبّه الفجر»: the Fajr adhan whole', () => {
    expect(alarmPrayers(ADHAN_DEFAULTS, ['fajr', 'dhuhr'], both)).toEqual([
      { prayer: 'fajr', sound: IOS['adhan-alarm-fajr'] },
      { prayer: 'dhuhr', sound: IOS['adhan-alarm-dhuhr'] },
    ])
    expect(alarmSoundFile('adhan', both)).toBe(IOS['adhan-alarm-fajr'])
    expect(alarmSoundFile('adhan', { 'adhan-fajr-short': IOS['adhan-fajr-short'], 'adhan-short': IOS['adhan-short'] })).toBe(IOS['adhan-fajr-short'])
    expect(alarmSoundFile('adhan', { 'adhan-short': IOS['adhan-short'] })).toBeNull()
    expect(alarmSoundFile('default', both)).toBeNull()
    expect(alarmSounds(M_IOS)).toEqual(['default', 'adhan'])
    // The Fajr alarm finds a carried file (in build 33 it looked in Library/Sounds alone).
    const swift = read(`${APP}/FajrAlarm.swift`)
    const body = swift.slice(swift.indexOf('static func soundPresent('), swift.indexOf('static func sound(_ cfg'))
    expect(body).toContain('AdhanAlarmConfig.present(cfg.sound)')
    expect(read(`${APP}/AdhanAlarm.swift`)).toMatch(/Bundle\.main\.url\(forResource: ns\.deletingPathExtension/)
  })
  it('«جرّب الأذان الآن»: Fajr’s own clip when its row is open, else Dhuhr’s', () => {
    expect(tryOpening(both, 'doha', 'fajr')).toBe(IOS['adhan-fajr-short'])
    expect(tryOpening({}, 'doha', 'fajr')).toBe(IOS['adhan-fajr-short'])
    expect(tryOpening(both, 'doha')).toBe(IOS['adhan-short'])
    expect(tryOpening(both, 'egypt', 'fajr')).toBe(IOS['adhan-fajr-short'])
    expect(read('web/src/native/AdhanSettings.tsx')).toContain("d.testAdhanNow(lang, open ?? 'dhuhr')")
  })
  it('«استمع» and the adhan inside the app: Fajr’s clip and Fajr’s whole adhan, on both systems', () => {
    for (const os of ['ios', 'android'] as const) {
      const m = os === 'ios' ? M_IOS : MANIFEST
      const ready = os === 'ios' ? both : {}
      const s = listenPlan({ kind: 'short', prayer: 'fajr', muezzin: 'doha' }, os, m, ready, 1)!
      const f = listenPlan({ kind: 'full', prayer: 'fajr', muezzin: 'doha' }, os, m, ready, 1)!
      for (const x of [s.path, s.opts.local, s.opts.fallback, f.path, f.opts.local, f.opts.fallback]) if (x) expect(REGULAR.has(x)).toBe(false)
      if (os === 'ios') {
        expect(s.opts.local).toBe(IOS['adhan-fajr-short'])
        expect(f.path).toBe('/sounds/adhan-full-fajr.m4a')
        expect(f.opts.fallback).toBe(IOS['adhan-fajr-short'])
        expect(nativeSteps(f.path, f.opts, both)[0]).toEqual({ name: IOS['adhan-alarm-fajr'] })
      } else {
        // Android streams the clip's own file, never the full adhan cut at the clip's length (the regular opening).
        expect(s.path).toBe(entry('adhan-fajr-short').files.android!.path)
        expect(f.path).toBe('/sounds/adhan-full-fajr.m4a')
      }
    }
  })
})

describe('§3 «استمع» beside every sound of the settings', () => {
  /** The file a plan plays, as a path of the repository, or 'system' for the phone's own sound. */
  const fileOf = (os: 'ios' | 'android', plan: NonNullable<ReturnType<typeof listenPlan>>): string => {
    if (plan.opts.system) return 'system'
    if (plan.opts.calm) return os === 'ios' ? `${APP}/${CALM.ios}` : `web/android/app/src/main/res/raw/${CALM.android}.wav`
    if (plan.opts.local) return `${APP}/${plan.opts.local}`
    return `web/public${plan.path}`
  }
  const LISTENED: AdhanMode[] = ['system', 'full', 'short', 'calm']
  for (const os of ['ios', 'android'] as const) {
    it(`each prayer’s choices that make a sound play a file that exists (${os})`, () => {
      const m = os === 'ios' ? M_IOS : MANIFEST
      const ready = os === 'ios' ? READY_IOS : {}
      for (const p of PRAYERS) {
        const modes = offeredModes(m, p, os)
        expect(modes).toEqual(expect.arrayContaining(['system', 'full', 'short', 'calm', 'spoken']))
        for (const mode of modes.filter((x) => LISTENED.includes(x))) {
          const l = (mode === 'full' || mode === 'short' ? { kind: mode, prayer: p, muezzin: 'doha' } : { kind: mode }) as Listen
          const plan = listenPlan(l, os, m, ready, 1)
          expect(plan, `${p} ${mode}`).not.toBeNull()
          const f = fileOf(os, plan!)
          if (f !== 'system') expect(fs.existsSync(path.join(ROOT, f)), `${p} ${mode}: ${f}`).toBe(true)
        }
        // The spoken reminder plays the file the phone makes for it.
        expect(listenPlan({ kind: 'file', name: `muslim-spoken-${p}-ar-aaaaaaaaaaaa.caf` }, os, m, ready, 1)?.opts.local).toBe(`muslim-spoken-${p}-ar-aaaaaaaaaaaa.caf`)
      }
      expect(listenPlan({ kind: 'file', name: '../x.caf' }, os, m, ready, 1)).toBeNull()
    })
  }
  it('the settings put «استمع» beside each choice: the five prayers, «صوت تنبيه الصلاة», «منبّه الفجر», the first sheet', () => {
    const rows = read('web/src/native/SoundRows.tsx')
    expect(rows).toContain('role="group"')
    expect(rows).toContain('role="radio"')
    expect(rows).toContain('data-testid={`${r.testid}-listen`}')
    expect(rows).toContain('aria-label={`${r.hearing ? stopPreview : preview}: ${r.label}`}')
    const adhan = read('web/src/native/AdhanSettings.tsx')
    expect(adhan).toContain('<SoundRows')
    expect(adhan).toMatch(/if \(mode === 'system' \|\| mode === 'calm'\) return \{ kind: mode \}/)
    expect(adhan).toMatch(/if \(mode === 'full' \|\| mode === 'short'\) return \{ kind: mode, prayer: p, muezzin: z \}/)
    expect(adhan).toContain("return mode === 'spoken' ? 'spoken' : null")
    const alert = read('web/src/native/AlertSettings.tsx')
    expect(alert).toContain('<SoundRows')
    expect(alert).toContain('listen: () => void hear(c) }))}')
    const alarm = read('web/src/native/FajrAlarmSettings.tsx')
    expect(alarm).toContain("{ kind: 'full', prayer: 'fajr'")
    const sheet = read('web/src/native/AdhanSoundSheet.tsx')
    expect(sheet).toContain('data-testid={`adhan-sheet-listen-${c}`}')
    // 44 px to touch, at least.
    const css = read('web/src/native/adhan-settings.css')
    for (const sel of ['.sound-listen {', '.sound-pick {', '.adhan-sheet .adhan-sheet-listen {']) {
      const block = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)))
      expect(block, sel).toMatch(/min-height: 44px/)
    }
  })
  it('one sound at a time, a second tap stops it, through the native player (the silent switch does not mute it)', () => {
    const player = read('web/src/v2/daily/adhan-player.ts')
    expect(player).toContain("if (state?.prayer === prayer && state.status !== 'error') return stopAdhan()")
    expect(player).toContain('if (nativeAdhan() || opts.calm || opts.system || (opts.local && !path)) return playNative(prayer, path, opts)')
    expect(nativeSteps('', { calm: true })).toEqual([{ calm: true }])
    expect(nativeSteps('', { system: true })).toEqual([{ system: true }])
    const swift = read(`${APP}/AlertSoundsPlugin.swift`)
    expect(swift).toContain('} else if call.getBool("system") == true {')
    const java = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/AlertSoundsPlugin.java')
    expect(java).toContain('RingtoneManager.getDefaultUri(android.media.RingtoneManager.TYPE_NOTIFICATION)')
  })
})

describe('the Fajr ids', () => {
  it('Fajr’s slots are Fajr’s own for every muezzin', () => {
    expect(shortId('fajr', 'doha')).toBe('adhan-fajr-short')
    expect(fullId('fajr', 'doha')).toBe('adhan-full-fajr')
    expect(alarmId('fajr', 'doha')).toBe('adhan-alarm-fajr')
    expect(shortId('fajr', 'egypt')).toBe('adhan-fajr-short--egypt')
  })
})

describe('«مطلع أذان الفجر» (Talal 1 Dec 03:03, decision 411 item 1)', () => {
  it('Fajr’s short choice is named for Fajr in every language; every other prayer keeps «مطلع الأذان»', async () => {
    const { modeLabel } = await import('../../web/src/native/AdhanSettings')
    const { ADHAN_TEXT } = await import('../../web/src/native/adhan-strings')
    const { BASE_LANGS, PACK_LANGS, INTERFACE_LANGS } = await import('../../shared/langs')
    expect(ADHAN_TEXT.ar.fajrShort).toBe('مطلع أذان الفجر')
    for (const l of BASE_LANGS) {
      const t = ADHAN_TEXT[l]
      expect(modeLabel(t, 'fajr', 'short'), l).toBe(t.fajrShort)
      expect(t.fajrShort, l).not.toBe(t.modes.short)
      for (const p of PRAYERS.filter((x) => x !== 'fajr')) expect(modeLabel(t, p, 'short'), `${l} ${p}`).toBe(t.modes.short)
      expect(modeLabel(t, 'fajr', 'full'), l).toBe(t.modes.full)
    }
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(read(`web/src/i18n/packs/${l}.json`))['web/src/native/adhan-strings.ts#ADHAN_TEXT'] as Record<string, string>
      expect(pack.fajrShort, l).toBeTruthy()
      expect(pack.fajrShort, l).not.toBe(pack['modes.short'])
    }
    expect(BASE_LANGS.length + PACK_LANGS.length).toBeGreaterThanOrEqual(INTERFACE_LANGS.length)
  })
})
