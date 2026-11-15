// «تنبيه قبل الصلاة» (add-on 0072-add68 §3, batch 1.2 by add-on 0072-add96 §4): 15 or 30 minutes before each of the
// five prayers, the user's choice, off by default, plain words in the ten languages, in the same 64 as the bells.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dayTimes, ymdIn } from '../../web/src/daily/prayer'
import { digitsLocale, preMessage, PUSH_TEXT } from '../../web/src/daily/notify-text'
import { numberLocale } from '../../web/src/i18n'
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
import { alertId, IOS_PENDING_LIMIT, planAlerts, type PlanInput } from '../../web/src/native/bells'
import { PRE_DEFAULTS, PRE_KINDS, PRE_MINUTES, PRE_PRAYER, preMinutes, readPre } from '../../web/src/native/pre-prayer'
import { reschedule, toNotification, type AlertContext, type NotifyApi } from '../../web/src/native/notify'
import { ALERT_TEXT } from '../../web/src/native/alert-strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const NOW = new Date('2026-11-02T09:00:00Z') // 12:00 in Riyadh: Dhuhr (11:37) has passed, Asr not yet
const plan = (p: Partial<PlanInput> = {}) => planAlerts({ place: RIYADH, bells: [], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now: NOW, ...p })

describe('the choice', () => {
  it('off by default, 5, 10, 15, 20 or 30 minutes (add-on 0072-add163 §٣.7), anything else read as 15', () => {
    expect(PRE_DEFAULTS).toEqual({ on: false, min: 15 })
    expect([...PRE_MINUTES]).toEqual([5, 10, 15, 20, 30])
    expect(readPre(null)).toEqual({ on: false, min: 15 })
    expect(readPre({ on: true, min: 30 })).toEqual({ on: true, min: 30 })
    expect(readPre({ on: 'yes' as unknown as boolean, min: 45 })).toEqual({ on: false, min: 15 })
    expect(preMinutes(5)).toBe(5)
    expect(preMinutes(7)).toBe(15)
  })
})

describe('the plan', () => {
  it('off: nothing; on with every bell off: the five prayers, never sunrise, each its minutes before', () => {
    expect(plan({ pre: { on: false, min: 15 } })).toEqual([])
    for (const min of PRE_MINUTES) {
      const got = plan({ pre: { on: true, min } })
      expect(got.length).toBeGreaterThan(0)
      expect(new Set(got.map((a) => a.kind))).toEqual(new Set(PRE_KINDS))
      const today = ymdIn(NOW, RIYADH.timeZone)
      const t = dayTimes(RIYADH, today, { method: 'UmmAlQura', asr: 'shafi' })
      // Today: Asr, Maghrib and Isha are ahead; Fajr and Dhuhr have passed.
      const first = got.slice(0, 3)
      expect(first.map((a) => a.kind)).toEqual(['preAsr', 'preMaghrib', 'preIsha'])
      for (const a of first) {
        expect(a.at).toBe(t[PRE_PRAYER[a.kind as keyof typeof PRE_PRAYER]].getTime() - min * 60_000)
        expect(a.id).toBe(alertId(today, a.kind))
        expect(a.url).toBe('/today/times')
      }
    }
  })

  it('an alert whose moment has passed is left out, also when its prayer is still ahead', () => {
    const today = ymdIn(NOW, RIYADH.timeZone)
    const asr = dayTimes(RIYADH, today, { method: 'UmmAlQura', asr: 'shafi' }).asr.getTime()
    const now = new Date(asr - 10 * 60_000) // ten minutes before Asr
    const got = plan({ now, pre: { on: true, min: 15 } })
    expect(got[0].kind).toBe('preMaghrib')
  })

  it('with the bells: each prayer its alert before and its entry, in time order, within the 64', () => {
    const got = plan({ bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true, pre: { on: true, min: 30 } })
    expect(got).toHaveLength(IOS_PENDING_LIMIT)
    for (let i = 1; i < got.length; i++) expect(got[i].at).toBeGreaterThanOrEqual(got[i - 1].at)
    const ix = (k: string) => got.findIndex((a) => a.kind === k)
    expect(ix('preAsr')).toBeLessThan(ix('asr'))
    expect(new Set(got.map((a) => a.id)).size).toBe(got.length)
  })

  it('the reschedule hands them to the system with the quiet sound, never the adhan or the time-sensitive level', async () => {
    let scheduled: { notifications: ReturnType<typeof toNotification>[] } | null = null
    const api = {
      checkPermissions: async () => ({ display: 'granted' }),
      requestPermissions: async () => ({ display: 'granted' }),
      getPending: async () => ({ notifications: [] }),
      cancel: async () => undefined,
      schedule: async (o: { notifications: ReturnType<typeof toNotification>[] }) => ((scheduled = o), { notifications: [] }),
      checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
    } as unknown as NotifyApi
    const ctx: AlertContext = { place: { ...RIYADH, name: 'الرياض' } as unknown as AlertContext['place'], method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: 'ios', sound: { choice: 'adhan', ready: { 'adhan-short': 'adhan-short.caf', calm: 'calm.caf' } }, timeSensitive: { on: true, setting: 'enabled' } }
    const n = await reschedule(api, { bells: [], ward: false, pre: { on: true, min: 15 } }, ctx, NOW)
    expect(n).toBeGreaterThan(0)
    for (const x of scheduled!.notifications) {
      expect(x.sound ?? '').not.toMatch(/adhan/)
      expect((x as { interruptionLevel?: string }).interruptionLevel).toBeUndefined()
    }
  })
})

describe('the words', () => {
  it('every language: the prayer and the minutes, in its own digits, nothing else', () => {
    for (const lang of LANGS) {
      const s = PUSH_TEXT[lang]
      expect(s.before, lang).toMatch(/\{p\}/)
      expect(s.before, lang).toMatch(/\{(n|min)\}/)
      expect(digitsLocale(lang)).toBe(numberLocale(lang))
      const m = preMessage(lang, 'asr', 15)
      expect(m.body, lang).toContain(s.prayer.asr)
      expect(m.body, lang).toContain(new Intl.NumberFormat(numberLocale(lang)).format(15))
      expect(m.body, lang).not.toMatch(/[!！]/)
      expect(m.title).toBe(s.title)
      const t = ALERT_TEXT[lang]
      expect(t.pre.length && (t.preWhen.includes('{n}') || t.preWhen.includes('{min}')), lang).toBeTruthy()
    }
    for (const [n, w] of [[1, 'دقيقة'], [2, 'دقيقتين'], [5, '٥ دقائق'], [10, '١٠ دقائق'], [15, '١٥ دقيقة'], [30, '٣٠ دقيقة']] as const) expect(preMessage('ar', 'asr', n).body).toBe(`صلاة العصر بعد ${w}`)
    expect(preMessage('ar', 'asr', 15).body).toBe('صلاة العصر بعد ١٥ دقيقة')
    expect(preMessage('en', 'isha', 30).body).toBe('Isha prayer in 30 minutes')
    // A language outside the registry (shared/langs.ts) falls back to Arabic, as the bells do; German is one of the
    // later languages now (add-on 0072-add130 §2), with its own line.
    expect(preMessage('ko', 'fajr', 15).body).toBe('صلاة الفجر بعد ١٥ دقيقة')
    expect(preMessage('de', 'fajr', 15).body).toBe('Fadschr-Gebet in 15 Minuten')
  })

  it('the settings row: a switch and its minutes, under the time-sensitive switch, before the adhkar reminders', () => {
    const src = read('web/src/native/AlertSettings.tsx')
    expect(src.indexOf('data-testid="alert-pre"')).toBeGreaterThan(src.indexOf('data-testid="alert-ts"'))
    expect(src.indexOf('data-testid="alert-pre"')).toBeLessThan(src.indexOf("{reminder('morning')}"))
    expect(read('web/src/native/alert-prefs.ts')).toContain("'muslim.preAlert.v1'")
  })
})
