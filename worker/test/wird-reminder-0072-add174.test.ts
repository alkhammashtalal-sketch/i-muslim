// Add-on 0072-add174 §4 (idea #15 of research-1.3): «تذكير هادئ بورد اليوم», a few minutes after the prayer the person
// picks, off by default, a choice in «التنبيهات», planned with the bells (web/src/native/wird-reminder.ts, bells.ts
// planAlerts, notify.ts reschedule). No count of days, no achievement, no word about a day missed. Strings in 32
// languages (wird-reminder-strings.ts and the packs).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayTimes, ymdIn } from '../../web/src/daily/prayer'
import { addDays, alertId, ALL_KINDS, DAY_SLOTS, planAlerts, type PlanInput } from '../../web/src/native/bells'
import { applyLocal, reschedule, toNotification, type AlertContext, type AlertPrefs, type NotifyApi } from '../../web/src/native/notify'
import { readWird, WIRD_DEFAULTS, WIRD_MINUTES, WIRD_PRAYERS, WIRD_URL, wirdMinutes } from '../../web/src/native/wird-reminder'
import { WIRD_REMINDER_TEXT } from '../../web/src/native/wird-reminder-strings'
import { LANG_REGISTRY, PACK_LANGS } from '../../shared/langs'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const NOW = new Date('2026-11-15T03:00:00Z') // 06:00 in Riyadh: Fajr has passed, Dhuhr not yet
const plan = (p: Partial<PlanInput> = {}) => planAlerts({ place: RIYADH, bells: [], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, ...p })

type Sched = ReturnType<typeof toNotification>
function fakeApi() {
  const st = { pending: [] as Sched[], cancelled: [] as number[], scheduled: 0 }
  const api = {
    checkPermissions: async () => ({ display: 'granted' }),
    requestPermissions: async () => ({ display: 'granted' }),
    getPending: async () => ({ notifications: st.pending.map((n) => ({ id: n.id })) }),
    cancel: async (o: { notifications: { id: number }[] }) => {
      const ids = new Set(o.notifications.map((n) => n.id))
      st.cancelled.push(...ids)
      st.pending = st.pending.filter((n) => !ids.has(n.id))
    },
    schedule: async (o: { notifications: Sched[] }) => {
      st.scheduled++
      st.pending.push(...o.notifications)
      return { notifications: [] }
    },
    checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
  } as unknown as NotifyApi
  return { api, st }
}
const ctx: AlertContext = { place: { ...RIYADH, source: 'gps' }, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: 'ios' }

describe('1. off by default', () => {
  it('the defaults and a stored choice made whole: on only when stored on', () => {
    expect(WIRD_DEFAULTS).toEqual({ on: false, prayer: 'asr', min: 10 })
    expect(readWird(null)).toEqual(WIRD_DEFAULTS)
    expect(readWird({})).toEqual(WIRD_DEFAULTS)
    expect(readWird({ on: 'yes' as unknown as boolean, prayer: 'sunrise' as never, min: 7 })).toEqual(WIRD_DEFAULTS)
    expect(readWird({ on: true, prayer: 'maghrib', min: 30 })).toEqual({ on: true, prayer: 'maghrib', min: 30 })
    expect([...WIRD_PRAYERS]).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
    expect([...WIRD_MINUTES]).toEqual([5, 10, 15, 20, 30])
    expect(wirdMinutes(12)).toBe(10)
  })
  it('nothing planned without it, or with it off; its own key on the device; a switch in «التنبيهات»', () => {
    expect(plan()).toEqual([])
    expect(plan({ wird: { ...WIRD_DEFAULTS } })).toEqual([])
    expect(plan({ bells: ['asr'] }).some((a) => a.kind === 'wird')).toBe(false)
    expect(read('web/src/native/alert-prefs.ts')).toContain("const WIRD_KEY = 'muslim.wirdReminder.v1'")
    const ui = read('web/src/native/AlertSettings.tsx')
    expect(ui).toContain('useState<WirdReminder>(loadWirdReminder)')
    expect(ui).toContain('data-testid="alert-wird"')
    // the choices show only once it is on
    expect(ui).toMatch(/\{wird\.on && \(\s*<>/)
  })
})

describe('2. relative to the chosen prayer and minutes, through the bells’ plan', () => {
  it('each prayer and each minutes: at the prayer’s time plus the minutes, once a day, opening «وِردي»', () => {
    const today = ymdIn(NOW, RIYADH.timeZone)
    for (const prayer of WIRD_PRAYERS)
      for (const min of WIRD_MINUTES) {
        const got = plan({ wird: { on: true, prayer, min } })
        expect(got.length, `${prayer} ${min}`).toBeGreaterThan(20)
        expect(new Set(got.map((a) => a.kind))).toEqual(new Set(['wird']))
        for (const a of got.slice(0, 3)) {
          const day = ymdIn(new Date(a.at), RIYADH.timeZone)
          expect(a.at).toBe(dayTimes(RIYADH, day, { method: 'UmmAlQura', asr: 'shafi' })[prayer].getTime() + min * 60_000)
          expect(a.id).toBe(alertId(day, 'wird'))
          expect(a.url).toBe(WIRD_URL)
        }
        // one a day: as many alerts as distinct days
        expect(new Set(got.map((a) => JSON.stringify(ymdIn(new Date(a.at), RIYADH.timeZone)))).size).toBe(got.length)
        expect(got[0].at).toBeGreaterThan(NOW.getTime())
        // today's, when its moment is still ahead (06:00 in Riyadh: every prayer but Fajr)
        expect(JSON.stringify(ymdIn(new Date(got[0].at), RIYADH.timeZone)), `${prayer} ${min}`).toBe(JSON.stringify(prayer === 'fajr' ? addDays(today, 1) : today))
      }
    expect(WIRD_URL).toBe('/today/wird')
  })
  it('the method, the Asr and the place’s minutes are the times page’s own', () => {
    const asr = plan({ wird: { on: true, prayer: 'asr', min: 10 }, asr: 'hanafi', adjust: { asr: 4 } })[0]
    const day = ymdIn(new Date(asr.at), RIYADH.timeZone)
    expect(asr.at).toBe(dayTimes(RIYADH, day, { method: 'UmmAlQura', asr: 'hanafi', adjust: { asr: 4 } }).asr.getTime() + 10 * 60_000)
  })
  it('its own slot, last, within the day’s ids; with every other alert on it stays within the 64', () => {
    // after it only «قصة وفائدة» (add-on 0072-add246 §4), added last in its turn
    expect(ALL_KINDS.slice(ALL_KINDS.indexOf('wird') + 1)).toEqual(['story', 'suhoor', 'fastSeason']) // the suhoor appended after (Ramadan 1.4.0), then the seasons' fasting reminder (B16): earlier ids unchanged
    expect(ALL_KINDS.length).toBeLessThanOrEqual(DAY_SLOTS)
    const all = plan({ bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true, pre: { on: true, min: 15 }, wird: { on: true, prayer: 'asr', min: 10 } })
    expect(all.length).toBeLessThanOrEqual(64)
    expect(all.some((a) => a.kind === 'wird')).toBe(true)
    expect(new Set(all.map((a) => a.id)).size).toBe(all.length)
  })
  it('the quiet sound of the reminders, never the adhan nor the time-sensitive level; the same path as the bells', async () => {
    const { api, st } = fakeApi()
    const n = await reschedule(api, { bells: [], ward: false, wird: { on: true, prayer: 'asr', min: 10 } }, { ...ctx, sound: { choice: 'adhan', ready: { 'adhan-short': 'adhan-short.caf' } }, timeSensitive: { on: true, setting: 'enabled' } }, NOW)
    expect(n).toBeGreaterThan(0)
    for (const x of st.pending) {
      expect((x.extra as { kind: string }).kind).toBe('wird')
      expect(x.sound ?? '').not.toMatch(/adhan/)
      expect((x as { interruptionLevel?: string }).interruptionLevel).toBeUndefined()
    }
    expect(read('web/src/native/device.ts')).toMatch(/occasions,\s*wird,\s*(stories,\s*)?\}\)/)
  })
})

describe('3. cancelled when turned off', () => {
  it('alone: turned off, every pending reminder is cancelled and nothing is scheduled', async () => {
    const { api, st } = fakeApi()
    const on: AlertPrefs = { bells: [], ward: false, wird: { on: true, prayer: 'isha', min: 15 } }
    await reschedule(api, on, ctx, NOW)
    const ids = st.pending.map((x) => x.id)
    expect(ids.length).toBeGreaterThan(0)
    const saved: AlertPrefs[] = []
    const r = await applyLocal(api, { ...on, wird: { ...on.wird!, on: false } }, ctx, (p) => saved.push(p))
    expect(r).toBe('ok')
    expect(saved[0].wird?.on).toBe(false)
    expect(st.pending).toEqual([])
    expect(new Set(st.cancelled)).toEqual(new Set(ids))
    expect(st.scheduled).toBe(1)
  })
  it('beside a bell: turned off, the bell stays and no wird reminder is left', async () => {
    const { api, st } = fakeApi()
    await reschedule(api, { bells: ['asr'], ward: false, wird: { on: true, prayer: 'asr', min: 10 } }, ctx, NOW)
    expect(st.pending.some((x) => (x.extra as { kind: string }).kind === 'wird')).toBe(true)
    await reschedule(api, { bells: ['asr'], ward: false, wird: { on: false, prayer: 'asr', min: 10 } }, ctx, NOW)
    expect(st.pending.length).toBeGreaterThan(0)
    expect(st.pending.some((x) => (x.extra as { kind: string }).kind === 'wird')).toBe(false)
  })
})

describe('4. the words: no count, no streak, no blame, in the 32 languages', () => {
  // words of counting days, streaks, achievements or a day missed, in the languages read here
  const COUNTING = /streak|in a row|achiev|badge|missed|\brecords?\b|\bdays\b|سلسل|متتالي|إنجاز|فات|أيام|يومًا|ایام|دن مسلسل|racha|série|\bseri\b|berturut|beruntun|logro|réussite|başarı|কৃতিত্ব|লাগাতার|लगातार|उपलब्धि/i
  it('the same body every day, no digits or numbers but the minutes the person chose', () => {
    const got = plan({ wird: { on: true, prayer: 'asr', min: 10 }, lang: 'en' })
    expect(new Set(got.map((a) => a.body)).size).toBe(1)
    expect(new Set(got.map((a) => a.title)).size).toBe(1)
    expect(got[0].body).toBe(WIRD_REMINDER_TEXT.en.body)
  })
  it('every language: all its strings, the placeholders English has, no exclamation, no counting word', () => {
    for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)) as Pack)
    const keys = Object.keys(WIRD_REMINDER_TEXT.en).sort()
    const vars = (s: string) => (s.replace('{min}', '{n}').match(/\{\w+\}/g) ?? []).sort().join()
    expect(LANG_REGISTRY).toHaveLength(32)
    for (const { code, strings } of LANG_REGISTRY) {
      const t = WIRD_REMINDER_TEXT[code] as unknown as Record<string, string>
      expect(Object.keys(t).sort(), code).toEqual(keys)
      for (const k of keys) {
        expect(t[k].trim(), `${code} ${k}`).toBeTruthy()
        expect(vars(t[k]), `${code} ${k}`).toBe(vars((WIRD_REMINDER_TEXT.en as unknown as Record<string, string>)[k]))
        expect(t[k], `${code} ${k}`).not.toMatch(/[!！¡]/)
        expect(t[k].replace(/\{\w+\}/g, ''), `${code} ${k}`).not.toMatch(/[0-9٠-٩۰-۹]/)
        expect(t[k], `${code} ${k}`).not.toMatch(COUNTING)
      }
      expect(t.when, code).toContain('{p}')
      expect(t.when.replace('{min}', '{n}'), code).toContain('{n}')
      if (strings === 'pack') {
        const tab = JSON.parse(read(`web/src/i18n/packs/${code}.json`))['web/src/native/wird-reminder-strings.ts#WIRD_REMINDER_TEXT']
        expect(Object.keys(tab ?? {}).sort(), code).toEqual(keys)
        expect(t.body, code).not.toBe(WIRD_REMINDER_TEXT.en.body)
      }
    }
  })
  it('the module: no count of days kept anywhere in it', () => {
    for (const f of ['web/src/native/wird-reminder.ts', 'web/src/native/wird-reminder-strings.ts'])
      expect(read(f).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*\*[\s\S]*?\*\//g, ''), f).not.toMatch(/streak|count|doneDays|missed/i)
  })
})
