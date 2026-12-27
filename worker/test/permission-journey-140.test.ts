// The welcome journey's permissions (Talal 10 Dec 21:22; relay/w1/topics/talal-1210-2122.md §4;
// web/src/native/permission-journey.ts): the steps per phone, one «موافق، ابدأ» walking them one after another (each
// prompt awaited before the next), nothing asked twice, a journey cut short resuming without repeats, the gentle card
// (not on the journey's day, one a day, never after «ليس الآن»), Critical Alerts only with Apple's entitlement (not in
// the app today), and the words in the 32 languages.
import fs from 'node:fs'
import { describe, expect, it } from 'vitest'

const J = await import('../../web/src/native/permission-journey')
const { JOURNEY_TEXT } = await import('../../web/src/native/journey-strings')
const { LANG_REGISTRY } = await import('../../shared/langs')
type Perm = import('../../web/src/native/permission-journey').Perm
type PermState = import('../../web/src/native/permission-journey').PermState
type JourneyLedger = import('../../web/src/native/permission-journey').JourneyLedger

// Apple's Critical Alerts entitlement: read here only (the app's code never names it, add-on 0072-add163 §٣.2)
const CRITICAL_ENTITLEMENT = 'com.apple.developer.usernotifications.critical-alerts'
const criticalAllowed = (entitlements: string) => entitlements.includes(`<key>${CRITICAL_ENTITLEMENT}</key>`)
const ALL_ON = { alerts: true, adhanAlways: true, fajrAlarm: true }
const T0 = new Date('2026-12-11T21:00:00+03:00')
const DAY = 86_400_000

/** A phone: each permission's state, prompts that answer `answers`, and a log of the calls in order. */
function phone(states: Partial<Record<Perm, PermState>>, answers: Partial<Record<Perm, PermState>> = {}) {
  const log: string[] = []
  let open = 0
  let overlapped = false
  let store: string | null = null
  const deps = {
    check: async (p: Perm) => {
      log.push(`check ${p}`)
      return states[p] ?? 'unsupported'
    },
    request: async (p: Perm) => {
      open++
      if (open > 1) overlapped = true
      log.push(`ask ${p}`)
      // the system's prompt stays up a moment; the journey must wait for it
      await new Promise((r) => setTimeout(r, 5))
      open--
      const a = answers[p] ?? 'granted'
      states[p] = a === 'prompt' ? 'prompt' : a
      return a
    },
    after: async (p: Perm, s: PermState) => void log.push(`after ${p} ${s}`),
    load: () => J.readLedger(store),
    save: (l: JourneyLedger) => void (store = JSON.stringify(l)),
    now: () => T0,
  }
  return { deps, log, overlapped: () => overlapped, ledger: () => J.readLedger(store), setStore: (s: string | null) => (store = s) }
}

describe('the steps for each phone', () => {
  it('iOS 26: location, notifications, then AlarmKit (the adhan always heard and the Fajr alarm need it)', () => {
    expect(J.stepsFor({ os: 'ios', iosMajor: 26 }, ALL_ON)).toEqual(['location', 'notifications', 'alarms'])
    // the Fajr alarm alone still needs AlarmKit
    expect(J.stepsFor({ os: 'ios', iosMajor: 26 }, { alerts: true, adhanAlways: false, fajrAlarm: true })).toEqual(['location', 'notifications', 'alarms'])
    expect(J.stepsFor({ os: 'ios', iosMajor: 26 }, { alerts: true, adhanAlways: false, fajrAlarm: false })).toEqual(['location', 'notifications'])
  })
  it('before iOS 26: no AlarmKit step; Android 12+: the exact alarms\' page after notifications; Android 11: no page', () => {
    expect(J.stepsFor({ os: 'ios', iosMajor: 18 }, ALL_ON)).toEqual(['location', 'notifications'])
    expect(J.stepsFor({ os: 'android', androidApi: 34 }, ALL_ON)).toEqual(['location', 'notifications', 'exactAlarm'])
    expect(J.stepsFor({ os: 'android', androidApi: 30 }, ALL_ON)).toEqual(['location', 'notifications'])
  })
  it('nothing on: location alone (the times and the qibla)', () => {
    expect(J.stepsFor({ os: 'ios', iosMajor: 26 }, { alerts: false, adhanAlways: false, fajrAlarm: false })).toEqual(['location'])
  })
  it('Critical Alerts: only with Apple\'s entitlement in the app, which it does not have; never a step today', () => {
    const ent = fs.readFileSync(new URL('../../web/ios/App/App/App.entitlements', import.meta.url), 'utf8')
    expect(criticalAllowed(ent)).toBe(false)
    expect(J.stepsFor({ os: 'ios', iosMajor: 26, appleCriticalEntitlement: criticalAllowed(ent) }, ALL_ON)).not.toContain('critical')
    // the rule itself: with the entitlement it would be the last step
    const withIt = ent.replace('<dict>', `<dict>\n\t<key>${CRITICAL_ENTITLEMENT}</key>\n\t<true/>`)
    expect(J.stepsFor({ os: 'ios', iosMajor: 26, appleCriticalEntitlement: criticalAllowed(withIt) }, ALL_ON)).toEqual(['location', 'notifications', 'alarms', 'critical'])
    // and nothing in the device code asks Apple for it
    const device = fs.readFileSync(new URL('../../web/src/native/permission-journey-device.ts', import.meta.url), 'utf8')
    expect(device).not.toMatch(/criticalAlert|\.critical\(|requestCritical/)
  })
})

describe('«موافق، ابدأ»: one prompt after another', () => {
  it('each step checked, asked when not answered, and the next only after the answer (never two prompts at once)', async () => {
    const p = phone({ location: 'prompt', notifications: 'prompt', alarms: 'prompt' })
    const r = await J.runJourney(['location', 'notifications', 'alarms'], p.deps, 'fresh')
    expect(p.overlapped()).toBe(false)
    expect(p.log).toEqual(['check location', 'ask location', 'after location granted', 'check notifications', 'ask notifications', 'after notifications granted', 'check alarms', 'ask alarms', 'after alarms granted'])
    expect(r.steps.map((s) => [s.perm, s.asked, s.after])).toEqual([['location', true, 'granted'], ['notifications', true, 'granted'], ['alarms', true, 'granted']])
    expect(r.ledger.done).toEqual({ at: T0.toISOString(), how: 'start', kind: 'fresh' })
  })

  it('what the phone already answered is not asked; a refusal is recorded and the journey goes on', async () => {
    const p = phone({ location: 'granted', notifications: 'prompt', alarms: 'denied' }, { notifications: 'denied' })
    const r = await J.runJourney(['location', 'notifications', 'alarms'], p.deps, 'fresh')
    expect(p.log.filter((x) => x.startsWith('ask'))).toEqual(['ask notifications'])
    expect(r.ledger.asked).toEqual({ notifications: { at: T0.toISOString(), state: 'denied' } })
  })

  it('never asked twice: a second walk (or iOS\'s «Allow Once» back to «not determined») asks nothing', async () => {
    const p = phone({ location: 'prompt', notifications: 'prompt' })
    await J.runJourney(['location', 'notifications'], p.deps, 'fresh')
    p.log.length = 0
    const again = phone({ location: 'prompt', notifications: 'prompt' })
    again.setStore(JSON.stringify(p.ledger()))
    await J.runJourney(['location', 'notifications'], again.deps, 'fresh')
    expect(again.log.filter((x) => x.startsWith('ask'))).toEqual([])
  })

  it('a prompt closed with no answer counts as asked (recorded refused), and is not shown again', async () => {
    const p = phone({ notifications: 'prompt' }, { notifications: 'prompt' })
    const r = await J.runJourney(['notifications'], p.deps, 'fresh')
    expect(r.ledger.asked.notifications?.state).toBe('denied')
  })

  it('cut short (the app closed during the second prompt): the first answer is kept, and the next walk asks only what is left', async () => {
    const p = phone({ location: 'prompt', notifications: 'prompt' })
    const killed = { ...p.deps, request: async (x: Perm) => (x === 'notifications' ? new Promise<PermState>(() => undefined) : p.deps.request(x)) }
    void J.runJourney(['location', 'notifications'], killed, 'fresh')
    await new Promise((r) => setTimeout(r, 30))
    expect(p.ledger().asked.location?.state).toBe('granted')
    expect(p.ledger().done).toBeUndefined()
    const next = phone({ location: 'granted', notifications: 'prompt' })
    next.setStore(JSON.stringify(p.ledger()))
    await J.runJourney(['location', 'notifications'], next.deps, 'fresh')
    expect(next.log.filter((x) => x.startsWith('ask'))).toEqual(['ask notifications'])
  })

  it('a failing check or after-step never stops the journey', async () => {
    const p = phone({ notifications: 'prompt' })
    const deps = { ...p.deps, check: async (x: Perm) => (x === 'location' ? Promise.reject(new Error('x')) : p.deps.check(x)), after: async () => Promise.reject(new Error('y')) }
    const r = await J.runJourney(['location', 'notifications'], deps, 'upgrade')
    expect(r.steps.map((s) => s.after)).toEqual(['unsupported', 'granted'])
    expect(r.ledger.done?.kind).toBe('upgrade')
  })

  it('«لاحقًا»: nothing asked, the journey ended for good', () => {
    const l = J.skipJourney(J.EMPTY_LEDGER, 'fresh', T0)
    expect(l.done).toEqual({ at: T0.toISOString(), how: 'later', kind: 'fresh' })
    expect(l.asked).toEqual({})
    expect(J.journeyDue(l, true)).toBe(false)
    expect(J.journeyDue(J.EMPTY_LEDGER, true)).toBe(true)
    expect(J.journeyDue(J.EMPTY_LEDGER, false)).toBe(false)
  })
})

describe('the gentle card «فعّل من الإعدادات»', () => {
  const done: JourneyLedger = { ...J.EMPTY_LEDGER, asked: { notifications: { at: T0.toISOString(), state: 'denied' } }, dismissed: {}, done: { at: T0.toISOString(), how: 'start', kind: 'fresh' } }
  const at = (ms: number) => new Date(T0.getTime() + ms)
  const needed: Perm[] = ['location', 'notifications', 'alarms']

  it('never on the journey\'s day; the next day, the refused permission the adhan needs first', () => {
    const states = { notifications: 'denied', location: 'denied', alarms: 'denied' } as const
    expect(J.nextCard({ ledger: done, states, needed, hasPlace: false, now: at(DAY - 1) })).toBeNull()
    expect(J.nextCard({ ledger: done, states, needed, hasPlace: false, now: at(DAY) })).toBe('notifications')
  })
  it('one card a day: the one shown stays, another waits for the next day', () => {
    const states = { notifications: 'granted', location: 'denied', alarms: 'denied' } as const
    let l = J.cardShown(done, 'location', at(DAY))
    expect(J.nextCard({ ledger: l, states, needed, hasPlace: false, now: at(DAY + 60_000) })).toBe('location')
    l = J.dismissCard(l, 'location', at(DAY + 120_000))
    expect(J.nextCard({ ledger: l, states, needed, hasPlace: false, now: at(DAY + 180_000) })).toBeNull()
    expect(J.nextCard({ ledger: l, states, needed, hasPlace: false, now: at(2 * DAY + 1) })).toBe('alarms')
  })
  it('refused from the card\'s own button: the card is back the next day, for the settings, not in minutes', () => {
    const l = { ...J.cardShown(done, 'location', at(3 * DAY)), asked: { ...done.asked, location: { at: at(3 * DAY + 60_000).toISOString(), state: 'denied' as const } } }
    const states = { notifications: 'granted', location: 'denied', alarms: 'denied' } as const
    expect(J.nextCard({ ledger: l, states, needed, hasPlace: false, now: at(3 * DAY + 180_000) })).toBeNull()
    expect(J.nextCard({ ledger: l, states, needed, hasPlace: false, now: at(4 * DAY + 60_000) })).toBe('location')
  })
  it('a clock that was a month ahead then holds no card back', () => {
    const wrong = at(30 * DAY)
    const l = J.cardShown({ ...done, asked: { notifications: { at: wrong.toISOString(), state: 'denied' } }, done: { ...done.done!, at: wrong.toISOString() } }, 'location', wrong)
    const states = { notifications: 'denied', location: 'denied', alarms: 'denied' } as const
    expect(J.nextCard({ ledger: l, states, needed, hasPlace: false, now: at(2 * DAY) })).toBe('notifications')
  })
  it('«ليس الآن» is for good; a granted permission or a city picked needs no card; a feature off needs none', () => {
    const l = J.dismissCard(done, 'notifications', at(DAY))
    expect(J.nextCard({ ledger: l, states: { notifications: 'denied' }, needed, hasPlace: true, now: at(30 * DAY) })).toBeNull()
    expect(J.nextCard({ ledger: done, states: { notifications: 'granted', location: 'denied' }, needed, hasPlace: true, now: at(2 * DAY) })).toBeNull()
    expect(J.nextCard({ ledger: done, states: { notifications: 'denied' }, needed: ['location'], hasPlace: false, now: at(2 * DAY) })).toBeNull()
    // before the journey ended: no card at all
    expect(J.nextCard({ ledger: J.EMPTY_LEDGER, states: { notifications: 'denied' }, needed, hasPlace: false, now: at(9 * DAY) })).toBeNull()
  })
  it('after «لاحقًا» a permission never asked gets its card too, whose button is the system\'s prompt; asked once, never again as a prompt', () => {
    const later = J.skipJourney(J.EMPTY_LEDGER, 'fresh', new Date('2026-12-11T08:00:00Z'))
    const now = new Date('2026-12-12T09:00:00Z')
    expect(J.nextCard({ ledger: later, states: { notifications: 'prompt' }, needed: ['notifications'], hasPlace: true, now })).toBe('notifications')
    expect(J.cardAction('prompt')).toBe('ask')
    expect(J.cardAction('denied')).toBe('settings')
    // refused: the settings, never the prompt again (what Android says after one refusal: journey-late-probe-140.test.ts)
    expect([J.cardWanted('denied'), J.cardWanted('granted'), J.cardWanted('unsupported'), J.cardWanted(undefined)]).toEqual([true, false, false, false])
  })
  // the review of long-1227, 27 December 2026: the ledger comes to a new phone with the backup, the system's leave does not
  it('answered on the phone before, and this one was never asked: its card asks, until «ليس الآن»', () => {
    const now = new Date('2026-12-14T09:00:00Z')
    const was = (state: 'granted' | 'denied') => ({ ...J.skipJourney(J.EMPTY_LEDGER, 'upgrade', new Date('2026-12-11T08:00:00Z')), asked: { notifications: { at: '2026-12-11T08:00:00Z', state } } })
    const card = (ledger: J.JourneyLedger) => J.nextCard({ ledger, states: { notifications: 'prompt' }, needed: ['notifications'], hasPlace: true, now })
    expect(card(was('granted'))).toBe('notifications')
    // (refused there, then allowed from that phone's settings: the ledger was never told)
    expect(card(was('denied'))).toBe('notifications')
    expect(J.cardAction('prompt')).toBe('ask')
    expect(card(J.dismissCard(was('granted'), 'notifications'))).toBeNull()
  })

  it('the record read safely (anything stored)', () => {
    expect(J.readLedger('garbage')).toEqual({ v: 1, asked: {}, dismissed: {} })
    expect(J.readLedger(JSON.stringify({ asked: { location: { at: 'x', state: 'granted' }, nope: { at: 'x', state: 'granted' } }, dismissed: { dnd: 'y', bad: 1 } }))).toEqual({ v: 1, asked: { location: { at: 'x', state: 'granted' } }, dismissed: { dnd: 'y' } })
  })
})

describe('the journey\'s words in every language', () => {
  const langs = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code)
  const keys = Object.keys(JOURNEY_TEXT.ar) as (keyof (typeof JOURNEY_TEXT)['ar'])[]
  it('the 32 built languages, every key, their own words, the step\'s placeholders, no exclamation', async () => {
    expect(langs.length).toBe(32)
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    for (const l of LANG_REGISTRY.filter((x) => x.strings === 'pack')) registerPack(l.code, JSON.parse(fs.readFileSync(new URL(`../../web/src/i18n/packs/${l.code}.json`, import.meta.url), 'utf8')))
    expect(keys.length).toBe(37)
    for (const l of langs) {
      const t = JOURNEY_TEXT[l]
      expect(t, l).toBeTruthy()
      for (const k of keys) expect(t[k], `${l}.${k}`).toBeTruthy()
      expect(t.step, l).toContain('{n}')
      expect(t.step, l).toContain('{total}')
      for (const k of keys) expect(t[k], `${l}.${k}`).not.toMatch(/[!！]/)
      if (l !== 'en') expect(t.locationWhy, l).not.toBe(JOURNEY_TEXT.en.locationWhy)
    }
  })
  it('Arabic: no Latin letter (CLAUDE.md §8), «موافق، ابدأ» and «منبّه الفجر: مفعّل» as Talal wrote them', () => {
    for (const v of Object.values(JOURNEY_TEXT.ar)) expect(v.replace(/\{[a-z]+\}/g, '')).not.toMatch(/[A-Za-z]/)
    expect(JOURNEY_TEXT.ar.start).toBe('موافق، ابدأ')
    expect(JOURNEY_TEXT.ar.fajrOn).toBe('منبّه الفجر: مفعّل')
    expect(JOURNEY_TEXT.ar.cardOpen).toBe('فعّل من الإعدادات')
  })
})

describe('Android without «Alarms & reminders»: the card says how late the adhan may come (the review of 27 Dec, finding 10)', () => {
  // The system may hold an inexact alarm back «within one hour of the supplied trigger time» (developer.android.com
  // «Schedule alarms»; SuhoorRules.java HELD_MAX_MS): «some minutes» promised less than what may happen.
  const MINUTES: Record<string, RegExp> = {
    ar: /دقائق/, en: /minute/, ur: /منٹ/, id: /menit/, ms: /minit/, tr: /dakika/, fr: /minute/, es: /minuto/, bn: /মিনিট/, hi: /मिनट/,
    am: /ደቂቃ/, az: /dəqiqə/, bs: /minut/, ckb: /خولەک/, de: /Minute/, fa: /دقیقه/, fil: /minuto/, ha: /mintuna/, it: /minut/, ja: /数分/, ml: /മിനിറ്റ്/,
    ps: /دقیقې/, pt: /minuto/, ru: /минут/, so: /daqiiqo/, sw: /dakika/, ta: /நிமிட/, th: /นาที/, uz: /дақиқа/, vi: /phút/, yo: /ìṣẹ́jú/, zh: /分钟/,
  }
  it('up to an hour, in every language of the interface; no language left with «some minutes»', async () => {
    const { JOURNEY_TEXT } = await import('../../web/src/native/journey-strings')
    const { LANG_REGISTRY } = await import('../../shared/langs')
    const built = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code as string)
    expect(built).toHaveLength(32)
    const alias: Record<string, string> = { ku: 'ckb', tl: 'fil' }
    const texts = built.map((l) => JOURNEY_TEXT[l].cardExact)
    expect(new Set(texts).size).toBe(32)
    for (const l of built) {
      const minutes = MINUTES[alias[l] ?? l]
      expect(minutes, l).toBeTruthy()
      expect(JOURNEY_TEXT[l].cardExact, l).not.toMatch(minutes)
    }
    expect(JOURNEY_TEXT.ar.cardExact).toBe('المنبّهات والتذكيرات غير مسموحة، فقد يتأخر الأذان حتى ساعة.')
    expect(JOURNEY_TEXT.en.cardExact).toBe('Alarms & reminders is not allowed, so the adhan may come up to an hour late.')
  })
})
