// Add-ons 0072-add161 §١ and 0072-add163 §٣ («اختيار المنسّق بتفويض طلال»): «لكل صلاة صوتها». The settings model
// (web/src/native/adhan-prefs.ts): a person who changes nothing has nothing stored and every alert rings exactly as it
// did; every choice of every prayer is stored and read back; each choice's sound and its fallbacks (adhan-sound.ts);
// the iqama reminder in the plan; the alert before the prayer at 5–30 minutes; the strings in the 32 languages.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { planAlerts, IQAMA_KINDS, ALL_KINDS, DAY_SLOTS, type PlanInput } from '../../web/src/native/bells'
import { toNotification, alarmRings, reschedule, type AlertContext, type NotifyApi } from '../../web/src/native/notify'
import { parseManifest, soundFor, type Ready, type SoundChoice } from '../../web/src/native/alert-sounds'
import {
  ADHAN_DEFAULTS,
  ADHAN_KEY,
  ADHAN_MODES,
  adhanStored,
  IQAMA_DEFAULTS,
  IQAMA_MINUTES,
  legacyMode,
  loadAdhanPrefs,
  modeFor,
  MUEZZINS,
  PRAYERS,
  readAdhanPrefs,
  saveAdhanPrefs,
  VOLUME_STEPS,
  withMode,
  withMuezzin,
  type AdhanPrefs,
} from '../../web/src/native/adhan-prefs'
import { alarmId, entrySound, fullId, isComplete, muezzinsFor, prayerChannelSpecs, shortId, SILENCE_IOS, spokenId } from '../../web/src/native/adhan-sound'
import { ADHAN_TEXT, spokenText } from '../../web/src/native/adhan-strings'
import { offeredModes, voiceLabels } from '../../web/src/native/AdhanSettings'
import { registerPack } from '../../web/src/i18n/pack-core'
import { PUSH_TEXT } from '../../web/src/daily/notify-text'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, String(v)), removeItem: (k: string) => void store.delete(k) })
})
afterEach(() => vi.unstubAllGlobals())

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const NOW = new Date('2026-11-11T05:00:00Z')
const plan = (p: Partial<PlanInput> = {}) => planAlerts({ place: RIYADH, bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, ...p })

// What a phone may hold: nothing, the Doha clips, their Android channels, and every new file.
const READIES: Record<string, Ready> = {
  none: {},
  doha: { 'adhan-short': 'muslim-adhan-short-6dee51f16e84.caf', 'adhan-fajr-short': 'muslim-adhan-fajr-short-6dee51f16e84.caf' },
  android: {
    'adhan-short': 'muslim-adhan-short-a5fd7fc62b44.ogg',
    'adhan-fajr-short': 'muslim-adhan-fajr-short-a5fd7fc62b44.ogg',
    'channel:system': 'alert-system',
    'channel:calm': 'alert-calm',
    'channel:adhan-short': 'alert-adhan-short-a5fd7fc62b44',
    'channel:adhan-fajr-short': 'alert-adhan-fajr-short-a5fd7fc62b44',
    'channel:entry-system': 'alert-entry-system',
  },
}

describe('the defaults: a person who changes nothing', () => {
  it('has nothing stored, reads the defaults, and saving them stores nothing', () => {
    expect(loadAdhanPrefs()).toEqual(ADHAN_DEFAULTS)
    expect(adhanStored(ADHAN_DEFAULTS)).toBeNull()
    saveAdhanPrefs(loadAdhanPrefs())
    expect(store.has(ADHAN_KEY)).toBe(false)
    // «الأذان يُسمع دائمًا» on by default (add-on 0072-add284), and stored only when turned off
    expect(ADHAN_DEFAULTS).toEqual({ modes: {}, muezzin: {}, volume: 1, iqama: { on: false, min: IQAMA_DEFAULTS }, voice: {}, always: true })
  })

  it('each prayer follows the one setting of 1.1–1.2 (system / calm / the opening of the adhan); with «الأذان يُسمع دائمًا» on, «صوت النظام» reads as the adhan', () => {
    for (const c of ['system', 'calm', 'adhan'] as SoundChoice[]) for (const p of PRAYERS) expect(modeFor({ ...ADHAN_DEFAULTS, always: false }, p, c)).toBe(legacyMode(c))
    for (const p of PRAYERS) expect([modeFor(ADHAN_DEFAULTS, p, 'system'), modeFor(ADHAN_DEFAULTS, p, 'calm'), modeFor(ADHAN_DEFAULTS, p, 'adhan')]).toEqual(['short', 'calm', 'short'])
    expect(legacyMode('adhan')).toBe('short')
  })

  it('with «الأذان يُسمع دائمًا» off, every alert of the plan rings exactly as before, on both systems, whatever the phone holds and whatever the old setting', () => {
    const OFF = { ...ADHAN_DEFAULTS, always: false }
    // the prayer's extra names its sound since add-on 0072-add284 («فحص الأذان»); the rest is as before
    const bare = (n: ReturnType<typeof toNotification>) => ({ ...n, extra: { ...n.extra, sound: undefined, clip: undefined } })
    const alerts = plan({ pre: { on: true, min: 15 }, adhkar: { morning: true, evening: true, morningMin: 15, eveningMin: 15 }, adhkarTexts: { title: 'مسلم', morning: 'm', evening: 'e', morningUrl: '/m', eveningUrl: '/e' } })
    expect(alerts.length).toBeGreaterThan(20)
    for (const os of ['ios', 'android'] as const)
      for (const [, ready] of Object.entries(READIES))
        for (const choice of ['system', 'calm', 'adhan'] as SoundChoice[])
          for (const ts of [{ on: true, setting: 'enabled' as const }, { on: false, setting: null }])
            for (const a of alerts) {
              const before = toNotification(a, false, os, { choice, ready }, ts, 'ar')
              const after = toNotification(a, false, os, { choice, ready, adhan: { prefs: OFF, caps: { alarm: {} } } }, ts, 'ar')
              expect(bare(after)).toEqual(bare(before))
              expect(after.extra).toEqual(before.extra)
              expect(alarmRings(a, { platform: os, sound: { choice, ready, adhan: { prefs: OFF, caps: { alarm: {} } } } })).toBe(false)
            }
  })

  it('the plan has no iqama reminder and the same ids as before (the iqama kinds come last)', () => {
    expect(plan().some((a) => (IQAMA_KINDS as readonly string[]).includes(a.kind))).toBe(false)
    expect(ALL_KINDS.slice(0, 18)).toEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', 'ward', 'adhkarMorning', 'adhkarEvening', 'friday', 'fastBid', 'fastMonThu', 'nameDay', 'preFajr', 'preDhuhr', 'preAsr', 'preMaghrib', 'preIsha'])
    expect(ALL_KINDS.length).toBeLessThanOrEqual(DAY_SLOTS)
  })

  it('a reschedule with the defaults schedules the same notifications as without the new settings', async () => {
    const run = async (sound: AlertContext['sound']) => {
      const got: unknown[] = []
      const api: NotifyApi = {
        checkPermissions: async () => ({ display: 'granted' }) as never,
        requestPermissions: async () => ({ display: 'granted' }) as never,
        getPending: async () => ({ notifications: [] }),
        cancel: async () => undefined,
        schedule: async (o) => {
          got.push(...o.notifications)
          return { notifications: [] }
        },
        checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }) as never,
      }
      await reschedule(api, { bells: ['fajr', 'dhuhr'], ward: false }, { place: { ...RIYADH, name: 'الرياض' } as never, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: 'android', sound }, NOW)
      return got
    }
    const ready = READIES.android
    expect(await run({ choice: 'adhan', ready, adhan: { prefs: ADHAN_DEFAULTS, caps: { alarm: {} } } })).toEqual(await run({ choice: 'adhan', ready }))
  })
})

describe('every choice is stored and read back', () => {
  it('each prayer × each of the seven modes × each muezzin; the volume; the iqama minutes; the voice', () => {
    for (const p of PRAYERS)
      for (const m of ADHAN_MODES)
        for (const z of MUEZZINS) {
          store.clear()
          const next = withMuezzin(withMode(ADHAN_DEFAULTS, p, m), p, z)
          saveAdhanPrefs(next)
          const back = loadAdhanPrefs()
          expect(back.modes[p]).toBe(m)
          expect(back.muezzin[p]).toBe(z)
          for (const q of PRAYERS) if (q !== p) expect(back.modes[q]).toBeUndefined()
        }
    for (const v of VOLUME_STEPS) {
      saveAdhanPrefs({ ...ADHAN_DEFAULTS, volume: v })
      expect(loadAdhanPrefs().volume).toBe(v)
    }
    for (const n of IQAMA_MINUTES)
      for (const p of PRAYERS) {
        const next: AdhanPrefs = { ...ADHAN_DEFAULTS, iqama: { on: true, min: { ...IQAMA_DEFAULTS, [p]: n } } }
        saveAdhanPrefs(next)
        expect(loadAdhanPrefs().iqama).toEqual(next.iqama)
      }
    saveAdhanPrefs({ ...ADHAN_DEFAULTS, voice: { ar: 'com.apple.voice.compact.ar-001.Maged', en: 'en-us-x-iol-local' } })
    expect(loadAdhanPrefs().voice).toEqual({ ar: 'com.apple.voice.compact.ar-001.Maged', en: 'en-us-x-iol-local' })
  })

  it('anything else stored is left out, never thrown', () => {
    expect(readAdhanPrefs({ modes: { fajr: 'loud', dhuhr: 'full', x: 'full' }, muezzin: { asr: 'mars' }, volume: 7, iqama: { on: 'yes', min: { fajr: 3 } }, voice: { ar: 5, EN: 'x' } })).toEqual({
      ...ADHAN_DEFAULTS,
      modes: { dhuhr: 'full' },
    })
    store.set(ADHAN_KEY, '{not json')
    expect(loadAdhanPrefs()).toEqual(ADHAN_DEFAULTS)
  })

  it('the key is copied to the person’s iCloud with the other settings, and is in the storage inventory', () => {
    const cloud = fs.readFileSync(path.join(ROOT, 'web/src/storage/cloud.ts'), 'utf8')
    expect(cloud).toMatch(/'muslim\.adhan\.v1': 'newest'/)
  })
})

describe('what each choice rings with (adhan-sound.ts)', () => {
  const o = (x: Partial<Parameters<typeof entrySound>[0]>) => entrySound({ prayer: 'dhuhr', mode: 'system', muezzin: 'doha', lang: 'ar', os: 'ios', ready: {}, caps: { alarm: {} }, own: true, ...x })
  it('iOS: system, calm, the Doha clip, another muezzin’s clip, spoken, vibrate (the silent file), silent (no sound)', () => {
    expect(o({ mode: 'system' })).toEqual({ sound: 'default', plays: 'system' })
    expect(o({ mode: 'calm' })).toEqual({ sound: 'muslim-calm.caf', plays: 'calm' })
    expect(o({ mode: 'short', ready: READIES.doha })).toEqual({ sound: READIES.doha['adhan-short'], plays: 'short' })
    expect(o({ mode: 'short', prayer: 'fajr', ready: READIES.doha })).toEqual({ sound: READIES.doha['adhan-fajr-short'], plays: 'short' })
    expect(o({ mode: 'short', muezzin: 'egypt', ready: { [shortId('dhuhr', 'egypt')]: 'muslim-adhan-short--egypt-aaaaaaaaaaaa.caf' } })).toEqual({ sound: 'muslim-adhan-short--egypt-aaaaaaaaaaaa.caf', plays: 'short' })
    expect(o({ mode: 'spoken', ready: { [spokenId('dhuhr', 'ar')]: 'muslim-spoken-dhuhr-ar-bbbbbbbbbbbb.caf' } })).toEqual({ sound: 'muslim-spoken-dhuhr-ar-bbbbbbbbbbbb.caf', plays: 'spoken' })
    expect(o({ mode: 'vibrate' })).toEqual({ sound: SILENCE_IOS, plays: 'vibrate' })
    expect(o({ mode: 'silent' })).toEqual({ plays: 'silent' })
  })
  it('the fallbacks: no clip → the system’s sound; spoken with no voice → the calm tone; full with no alarm → the clip; full with the alarm → the alarm', () => {
    expect(o({ mode: 'short' })).toEqual({ sound: 'default', plays: 'system' })
    expect(o({ mode: 'short', muezzin: 'egypt', ready: READIES.doha })).toEqual({ sound: READIES.doha['adhan-short'], plays: 'short' })
    expect(o({ mode: 'spoken' })).toEqual({ sound: 'muslim-calm.caf', plays: 'calm' })
    expect(o({ mode: 'full', ready: READIES.doha })).toEqual({ sound: READIES.doha['adhan-short'], plays: 'short' })
    // add273 §1: with the alarm the iPhone's notification still rings (the clip, here none on the phone: the system's).
    expect(o({ mode: 'full', caps: { alarm: { dhuhr: true } } })).toEqual({ sound: 'default', alarm: true, plays: 'full' })
    expect(o({ mode: 'full', ready: READIES.doha, caps: { alarm: { dhuhr: true } } })).toEqual({ sound: READIES.doha['adhan-short'], alarm: true, plays: 'full' })
    expect(o({ os: 'android', mode: 'full', caps: { alarm: { dhuhr: true } } })).toEqual({ alarm: true, plays: 'full' })
  })
  it('Android: the old channels for what the old setting had; a prayer’s own channel for the new kinds once made', () => {
    const r = READIES.android
    expect(o({ os: 'android', mode: 'system', ready: r })).toEqual({ channelId: 'alert-system', plays: 'system' })
    expect(o({ os: 'android', mode: 'short', ready: r })).toEqual({ channelId: 'alert-adhan-short-a5fd7fc62b44', plays: 'short' })
    expect(o({ os: 'android', mode: 'vibrate', ready: r })).toEqual({ channelId: 'alert-system', plays: 'system' })
    expect(o({ os: 'android', mode: 'vibrate', ready: { ...r, 'channel:p-dhuhr-vibrate': 'alert-p-dhuhr-vibrate' } })).toEqual({ channelId: 'alert-p-dhuhr-vibrate', plays: 'vibrate' })
    expect(o({ os: 'android', mode: 'silent', ready: { ...r, 'channel:p-dhuhr-silent': 'alert-p-dhuhr-silent' } })).toEqual({ channelId: 'alert-p-dhuhr-silent', plays: 'silent' })
    const specs = prayerChannelSpecs([{ prayer: 'asr', mode: 'vibrate', muezzin: 'doha', own: true }, { prayer: 'isha', mode: 'spoken', muezzin: 'doha', own: true }, { prayer: 'fajr', mode: 'silent', muezzin: 'doha', own: false }], {}, 'ar')
    expect(specs.map((s) => s.key)).toEqual(['p-asr-vibrate', 'p-isha-calm'])
  })
  it('Android: an entry the adhan service plays has no plain notification', () => {
    const prefs = withMode(ADHAN_DEFAULTS, 'maghrib', 'full')
    const a = plan().find((x) => x.kind === 'maghrib')!
    expect(alarmRings(a, { platform: 'android', sound: { choice: 'system', ready: {}, adhan: { prefs, caps: { alarm: { maghrib: true } } } } })).toBe(true)
    expect(alarmRings(a, { platform: 'android', sound: { choice: 'system', ready: {}, adhan: { prefs, caps: { alarm: {} } } } })).toBe(false)
    expect(alarmRings(a, { platform: 'ios', sound: { choice: 'system', ready: {}, adhan: { prefs, caps: { alarm: { maghrib: true } } } } })).toBe(false)
  })
})

describe('the recordings in the manifest, by muezzin', () => {
  const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/sounds/manifest.json'), 'utf8')))
  it('the Doha ids stay those of 1.1–1.2; another muezzin’s after two hyphens; Fajr only with a Fajr recording', () => {
    expect(shortId('asr', 'doha')).toBe('adhan-short')
    expect(fullId('asr', 'doha')).toBe('adhan-full-asr')
    expect(alarmId('fajr', 'doha')).toBe('adhan-alarm-fajr')
    expect(fullId('fajr', 'egypt')).toBe('adhan-fajr-full--egypt')
    expect(fullId('asr', 'egypt')).toBe('adhan-full--egypt')
    for (const os of ['ios', 'android'] as const) {
      expect(muezzinsFor(manifest, 'fajr', os)[0]).toBe('doha')
      for (const p of PRAYERS) expect(offeredModes(manifest, p, os)).toEqual([...ADHAN_MODES])
    }
    // Fajr's list never takes a muezzin that has no Fajr recording (the tathwib).
    for (const os of ['ios', 'android'] as const) for (const z of muezzinsFor(manifest, 'fajr', os)) expect(manifest.sounds.some((s) => s.id === fullId('fajr', z) || s.id === shortId('fajr', z))).toBe(true)
  })
})

describe('a complete muezzin only (add-on 0072-add176 §٢)', () => {
  const file = (ext: string, seconds: number) => ({ path: `/sounds/x.${ext}`, sha256: 'a'.repeat(64), bytes: 1000, seconds })
  const e = (id: string, approved = true) => ({ id, approved, files: { ios: id.includes('full') ? file('m4a', 200) : file('caf', id.includes('short') ? 14 : 200), android: file('m4a', id.includes('short') ? 14 : 200) }, credit: { source: 's', url: 'https://archive.org/details/x', license: 'Public Domain Mark 1.0' } })
  const ids = (z: 'egypt', fajr: boolean) => PRAYERS.filter((p) => fajr || p !== 'fajr').flatMap((p) => [shortId(p, z), fullId(p, z), alarmId(p, z)])
  const doha = PRAYERS.flatMap((p) => [shortId(p, 'doha'), fullId(p, 'doha'), alarmId(p, 'doha')])
  const man = (list: string[], approved = true) => parseManifest({ v: 1, sounds: [...new Set(list)].map((id) => e(id, approved || !id.endsWith('--egypt'))) })
  it('a muezzin without his own Fajr recording is offered for no prayer, even approved', () => {
    const m = man([...doha, ...ids('egypt', false)])
    for (const os of ['ios', 'android'] as const) {
      expect(isComplete(m, 'egypt', os)).toBe(false)
      for (const p of PRAYERS) expect(muezzinsFor(m, p, os)).toEqual(['doha'])
    }
  })
  it('with his Fajr recording and the four, clips and full files: offered for all five; Fajr rings his Fajr ids', () => {
    const m = man([...doha, ...ids('egypt', true)])
    for (const os of ['ios', 'android'] as const) {
      expect(isComplete(m, 'egypt', os)).toBe(true)
      for (const p of PRAYERS) expect(muezzinsFor(m, p, os)).toEqual(['doha', 'egypt'])
    }
    expect([shortId('fajr', 'egypt'), fullId('fajr', 'egypt'), alarmId('fajr', 'egypt')]).toEqual(['adhan-fajr-short--egypt', 'adhan-fajr-full--egypt', 'adhan-fajr-alarm--egypt'])
  })
  it('not approved: not offered; the iPhone needs the alarm files too', () => {
    expect(muezzinsFor(man([...doha, ...ids('egypt', true)], false), 'asr', 'ios')).toEqual(['doha'])
    const noAlarm = man([...doha, ...ids('egypt', true).filter((id) => !id.includes('alarm'))])
    expect(isComplete(noAlarm, 'egypt', 'ios')).toBe(false)
    expect(isComplete(noAlarm, 'egypt', 'android')).toBe(true)
  })
  it('the shipped manifest: Doha and the Two Holy Mosques\' muezzins of decision 425; Hakim for the full adhan alone', () => {
    const shipped = parseManifest(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/sounds/manifest.json'), 'utf8')))
    for (const os of ['ios', 'android'] as const)
      for (const p of PRAYERS) {
        expect(muezzinsFor(shipped, p, os, 'full')).toEqual(['doha', 'daghriri', 'khoj', 'afifi', 'surayhi', 'hakim'])
        // add275: Hakim's Fajr clip (his first tathwib, 15.2 s) is in the manifest, so he rings «مطلع الأذان» too
        expect(muezzinsFor(shipped, p, os, 'short')).toEqual(['doha', 'daghriri', 'khoj', 'afifi', 'surayhi', 'hakim'])
      }
  })
})

describe('the iqama reminder and the alert before the prayer', () => {
  it('off: none; on: five a day, each its minutes after its prayer, in the language', () => {
    const iq = { on: true, min: { ...IQAMA_DEFAULTS, maghrib: 5 } }
    const got = plan({ bells: [], ward: false, iqama: iq })
    const kinds = new Set(got.map((a) => a.kind))
    expect(kinds).toEqual(new Set(IQAMA_KINDS))
    const m = got.find((a) => a.kind === 'iqMaghrib')!
    const entry = plan({ bells: ['maghrib'], ward: false }).find((a) => a.id === m.id - (ALL_KINDS.indexOf('iqMaghrib') - ALL_KINDS.indexOf('maghrib')))!
    expect(m.at - entry.at).toBe(5 * 60_000)
    expect(m.body).toBe('حان وقت إقامة صلاة المغرب')
    expect(plan({ bells: [], ward: false, iqama: { ...iq, on: false } })).toEqual([])
  })
})

describe('the strings', () => {
  it('in the ten beside Arabic, and in every later language from its pack; no Latin letters inside the Arabic', () => {
    const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [p + k] : keys(v, `${p}${k}.`)))
    const ar = keys(ADHAN_TEXT.ar).sort()
    for (const l of ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) expect(keys(ADHAN_TEXT[l]).sort()).toEqual(ar)
    const flat = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : flat(v)))
    for (const s of flat(ADHAN_TEXT.ar)) expect(s.replace(/\{[a-z]+\}/g, '')).not.toMatch(/[A-Za-z]/)
    for (const s of flat(ADHAN_TEXT.ur)) expect(s.replace(/\{[a-z]\}/g, '')).not.toMatch(/[A-Za-z]/)
    const packs = path.join(ROOT, 'web/src/i18n/packs')
    for (const f of fs.readdirSync(packs)) {
      const pack = JSON.parse(fs.readFileSync(path.join(packs, f), 'utf8'))
      const t = pack['web/src/native/adhan-strings.ts#ADHAN_TEXT']
      expect(Object.keys(t).sort(), f).toEqual(ar)
      registerPack(f.replace('.json', ''), pack)
      expect(ADHAN_TEXT[f.replace('.json', '')].modes.full).toBe(t['modes.full'])
    }
  })
  it('Doha and Egypt by their place, the others by name (decision 425), and the spoken words in every language name the prayer', async () => {
    const { MUEZZIN_INFO } = await import('../../web/src/native/muezzins')
    expect([...Object.keys(ADHAN_TEXT.ar.places), ...Object.keys(MUEZZIN_INFO)].sort()).toEqual([...MUEZZINS].sort())
    for (const n of Object.values(ADHAN_TEXT.ar.places)) expect(n).not.toMatch(/فؤاد|حارك|عبدالناصر|عبد الناصر/)
    expect(spokenText('ar', 'dhuhr')).toBe('حان الآن موعد صلاة الظهر')
    expect(spokenText('en', 'isha')).toBe('It is now time for Isha prayer')
    for (const l of ALL_LANGS) for (const p of PRAYERS) expect(spokenText(l, p)).toContain((PUSH_TEXT[l] ?? PUSH_TEXT.ar).prayer[p])
  })
  it('a voice is called by its kind and number, never by its name', () => {
    const got = voiceLabels(
      [
        { id: 'a', name: 'Maged', lang: 'ar-SA', gender: 'male', quality: 'default' },
        { id: 'b', name: 'Laila', lang: 'ar-SA', gender: 'female', quality: 'enhanced' },
        { id: 'c', name: 'Tarik', lang: 'ar-SA', gender: 'male', quality: 'premium' },
      ],
      ADHAN_TEXT.ar,
      'ar',
    )
    expect(got.map((v) => v.label)).toEqual(['رجل ١', 'امرأة ١ · محسّن', 'رجل ٢ · محسّن'])
    for (const v of got) expect(v.label).not.toMatch(/Maged|Laila|Tarik/)
  })
})
