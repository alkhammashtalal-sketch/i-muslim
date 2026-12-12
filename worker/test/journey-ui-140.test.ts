// The journey's screen and card wired behind DEFAULTS_LIVE (web/src/v2/journey; relay/w1/topics/talal-1210-2122.md §4):
// drawn as the boards (a fresh install's checks, an update's switches, «منبّه الفجر: مفعّل» with its switch in step, one
// line per permission), right to left in Arabic, and reached only after «ابدأ» while the flag is on; the card only in
// the app; the flag off as committed.
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const src = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

const view = { kind: 'fresh' as 'fresh' | 'upgrade', rows: ['adhan', 'adhkar', 'reminders', 'name'] as const, fajr: true }
vi.mock('../../web/src/native/permission-journey-device', async (orig) => ({
  ...(await orig<typeof import('../../web/src/native/permission-journey-device')>()),
  journeyView: () => ({ ...view, rows: [...view.rows] }),
  thisDevice: () => ({ os: 'ios', iosMajor: 26, appleCriticalEntitlement: false }),
  featuresNow: () => ({ alerts: true, adhanAlways: true, fajrAlarm: false }),
}))
const { default: Journey, JourneyPage } = await import('../../web/src/v2/journey/Journey')
const { JOURNEY_TEXT } = await import('../../web/src/native/journey-strings')
const { DEFAULTS_LIVE } = await import('../../web/src/native/first-run-defaults')

const IOS26 = { os: 'ios' as const, iosMajor: 26, appleCriticalEntitlement: false }
const draw = (lang: string) => renderToStaticMarkup(h(JourneyPage, { lang, onDone: () => undefined, device: IOS26 }))

describe('the journey\'s screen (behind DEFAULTS_LIVE)', () => {
  it('the flag is off as committed; the screen waits for the phone (AlarmKit asked natively: iOS 26\'s web view says «OS 18_6»)', () => {
    expect(DEFAULTS_LIVE).toBe(false)
    expect(renderToStaticMarkup(h(Journey, { lang: 'ar', onDone: () => undefined }))).toBe('')
    const d = src('web/src/native/permission-journey-device.ts')
    expect(d).toContain('alarmKit = (await AdhanAlarm.available()).supported === true')
    expect(d).toContain('const major = alarmKit ? 26 : ios ? Math.min(Number(ios[1]), 25) : undefined')
  })

  it('a fresh install, Arabic: right to left, what is on with checks, «منبّه الفجر: مفعّل» with its switch on, one line per permission, the two buttons', () => {
    view.kind = 'fresh'
    const html = draw('ar')
    const t = JOURNEY_TEXT.ar
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('data-kind="fresh"')
    for (const s of [t.title, t.lead, t.onAdhan, t.onAdhkar, t.onReminders, t.onName, t.fajrOn, t.fajrWhy, t.permTitle, t.location, t.locationWhy, t.notifications, t.notificationsWhy, t.alarms, t.alarmsWhy, t.start, t.later, t.changeLater]) expect(html, s).toContain(s)
    expect(html).not.toContain(t.fajrOff)
    // the Fajr switch: the app's own `.switch` (its knob at the inline end when on: the left in Arabic), checked
    expect(html).toMatch(/role="switch" class="switch" aria-checked="true"[^>]*data-testid="journey-fajr-switch"/)
    // no switch on the fresh rows, a check each
    expect(html.match(/class="jr-ok"/g)).toHaveLength(4)
    expect(html).not.toContain('journey-row-')
    // Critical Alerts are never listed
    expect(html).not.toContain('data-perm="critical"')
  })

  it('an update, English: left to right, the never-touched rows each with its switch, the update\'s title', () => {
    view.kind = 'upgrade'
    const html = draw('en')
    const t = JOURNEY_TEXT.en
    expect(html).toContain('dir="ltr"')
    expect(html).toContain(t.upgradeTitle)
    expect(html).toContain(t.upgradeLead)
    for (const r of ['adhan', 'adhkar', 'reminders', 'name']) expect(html).toMatch(new RegExp(`aria-checked="true"[^>]*data-testid="journey-row-${r}"`))
    view.kind = 'fresh'
  })

  it('the switch\'s line follows it: «مفعّل» on, «مطفأ» off (the same state drives both)', () => {
    const code = src('web/src/v2/journey/Journey.tsx')
    expect(code).toContain('{fajr ? t.fajrOn : t.fajrOff}')
    expect(code).toContain('aria-checked={fajr}')
    expect(JOURNEY_TEXT.ar.fajrOff).toBe('منبّه الفجر: مطفأ')
    // the switch's knob and fill: logical sides, so it mirrors in Arabic as the platform's right-to-left switch does
    const css = src('web/src/styles/app.css')
    expect(css).toMatch(/\.switch::after \{[^}]*inset-inline-start: 4px/)
    expect(css).toMatch(/\.switch\[aria-checked='true'\]::after \{[^}]*inset-inline-start: 24px/)
  })
})

describe('the wiring', () => {
  it('the journey only after «ابدأ», in its own lazy screen, and only when journeyWanted (the flag, the app, not ended)', () => {
    const app = src('web/src/App.tsx')
    expect(app).toMatch(/markWelcomeSeen\(\)\s+setWelcome\(null\)\s+goTo\('\/'\)\s+if \(journeyWanted\(\)\) setJourney\(true\)/)
    expect(app).toContain("const JourneyScreen = lazy(() => import('./v2/journey/Journey'))")
    const boot = src('web/src/native/defaults-boot.ts')
    expect(boot).toMatch(/if \(!live \|\| !isNative\(\)\) return false/)
    // the launch notes the install's kind (only with the flag on) when App first reads the module, before it draws;
    // main-native.tsx is as it was
    expect(boot).toContain('\n// at the first evaluation, before App draws (see the head)\nbootDefaults()\n')
    expect(src('web/src/main-native.tsx')).not.toContain('bootDefaults')
  })

  it('the gentle card: on the prayer times page, in the app only, lazy; nothing while the flag is off', () => {
    const p = src('web/src/v2/daily/PrayerTimes.tsx')
    expect(p).toMatch(/\{isNative\(\) && \(\s+<Suspense fallback=\{null\}>\s+<JourneyCard /)
    expect(src('web/src/native/permission-journey-device.ts')).toContain("if (!DEFAULTS_LIVE || platform() === 'web') return null")
  })

  it('«لاحقًا» skips only the prompts: the defaults stay (an update\'s accepted by its notice), the Fajr alarm set only if AlarmKit is already allowed', () => {
    const d = src('web/src/native/permission-journey-device.ts')
    const later = d.slice(d.indexOf('export async function laterJourney'), d.indexOf('/** The permissions what is on needs now'))
    expect(later).toContain('settle(choice)')
    expect(later).toContain("(await checkPerm('alarms').catch(() => 'unsupported')) === 'granted'")
    expect(later).not.toContain('requestPerm')
    const settle = d.slice(d.indexOf('function settle'), d.indexOf('export async function startJourney'))
    expect(settle).toContain("if (kind === 'upgrade') acceptDefaults(deviceStorage)")
    expect(settle).toContain('markSoundSheetAsked()')
  })
})
