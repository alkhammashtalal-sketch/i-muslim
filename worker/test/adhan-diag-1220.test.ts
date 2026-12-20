// «الأذان القادم» in «فحص الأذان» (Talal 20 Dec 16:00, relay/w1/talal-1220-adhan.md: one phone's adhan «قبل الاذان
// بشوية», the other's on time): a read-only line with the next prayer the phone itself holds, to the second, the method,
// the place and the prayer's minutes, so two phones compare by two screenshots. The pure part: web/src/native/adhan-next.ts;
// what it reads on the iPhone: AlertSoundsPlugin.diagnose (each pending request's own trigger date, `fire`) and
// AdhanAlarmPlugin.available (the alarms the system holds, `alarms`).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ALL_LANGS } from '../../shared/langs'
import { nextLine, nextScheduled, offsetMinutes, offsetText, secondsTime, signedMinutes } from '../../web/src/native/adhan-next'
import { ADHAN_CHECK_TEXT } from '../../web/src/native/adhan-check-strings'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = 'Asia/Riyadh'
// 21 Dec 2026 in Riyadh: Fajr 05:09:00, Dhuhr 11:51:00 (Umm al-Qura, the city's row; relay/w1/talal-1220-adhan.md §3)
const FAJR = Date.UTC(2026, 11, 21, 2, 9, 0)
const DHUHR = Date.UTC(2026, 11, 21, 8, 51, 0)
const NOW = Date.UTC(2026, 11, 20, 21, 0, 0)
const iso = (ms: number) => new Date(ms).toISOString()

describe('nextScheduled: the soonest prayer the phone holds', () => {
  it('takes the earliest prayer after now, from the alarms and the notifications together', () => {
    const n = nextScheduled([{ kind: 'dhuhr', at: iso(DHUHR), fire: iso(DHUHR) }], [{ at: FAJR, prayer: 'fajr' }], NOW)
    expect(n).toEqual({ prayer: 'fajr', at: FAJR, via: 'alarm' })
  })
  it('reads the system’s own trigger date before the time the app gave', () => {
    const n = nextScheduled([{ kind: 'fajr', at: iso(FAJR), fire: iso(FAJR - 60_000) }], [], NOW)
    expect(n?.at).toBe(FAJR - 60_000)
    expect(nextScheduled([{ kind: 'fajr', at: iso(FAJR), fire: 'unknown' }], [], NOW)?.at).toBe(FAJR)
  })
  it('leaves out what is not one of the five (the alert before, the iqama, sunrise) and what is past', () => {
    const pending = [
      { kind: 'preFajr', at: iso(FAJR - 300_000) },
      { kind: 'iqamaFajr', at: iso(FAJR + 1_200_000) },
      { kind: 'sunrise', at: iso(FAJR + 3_600_000) },
      { kind: 'fajr', at: iso(NOW - 1000) },
      { kind: 'dhuhr', at: iso(DHUHR) },
    ]
    expect(nextScheduled(pending, [{ at: NOW - 5000, prayer: 'isha' }], NOW)).toEqual({ prayer: 'dhuhr', at: DHUHR, via: 'notification' })
  })
  it('at the same second says the alarm, which is what rings', () => {
    expect(nextScheduled([{ kind: 'fajr', fire: iso(FAJR) }], [{ at: FAJR + 200, prayer: 'fajr' }], NOW)?.via).toBe('alarm')
  })
  it('nothing held: null', () => {
    expect(nextScheduled([], [], NOW)).toBeNull()
  })
})

describe('the line, to the second, in the language’s digits', () => {
  const words = (l: string) => ADHAN_CHECK_TEXT[l]
  it('Arabic: «الفجر ٥:٠٩:٠٠ ص · تقويم أم القرى · الرياض», no Latin letter, and the minutes when not zero', () => {
    expect(secondsTime(FAJR, 'ar', RIYADH)).toBe('٥:٠٩:٠٠ ص')
    const base = { lang: 'ar', next: { prayer: 'fajr' as const, at: FAJR, via: 'alarm' as const }, prayerName: () => 'الفجر', method: 'تقويم أم القرى', place: 'الرياض', words: words('ar'), timeZone: RIYADH }
    expect(nextLine({ ...base, adjust: {} })).toBe('الفجر ٥:٠٩:٠٠ ص · تقويم أم القرى · الرياض')
    const adjusted = nextLine({ ...base, adjust: { fajr: -1, dhuhr: 2 } })
    expect(adjusted).toContain(`تعديل الدقائق\u00a0${signedMinutes(-1, 'ar')}`)
    expect(adjusted).toContain('١')
    expect(adjusted).not.toMatch(/[A-Za-z]/)
  })
  it('English: "Fajr 5:09:00 AM · Umm al-Qura · Riyadh · minutes adjusted +2"', () => {
    const line = nextLine({ lang: 'en', next: { prayer: 'fajr', at: FAJR, via: 'notification' }, prayerName: () => 'Fajr', method: 'Umm al-Qura', place: 'Riyadh', adjust: { fajr: 2 }, words: words('en'), timeZone: RIYADH })
    expect(line.replace(/[ \u00a0]/g, ' ')).toBe('Fajr 5:09:00 AM · Umm al-Qura · Riyadh · minutes adjusted +2')
  })
  it('the minutes never wrap alone: a no-break space joins the number to its words, in every language', () => {
    for (const l of ALL_LANGS) {
      const line = nextLine({ lang: l, next: { prayer: 'fajr', at: FAJR, via: 'alarm' }, prayerName: () => 'x', method: 'm', place: 'p', adjust: { fajr: 2 }, words: words(l), timeZone: RIYADH })
      const tail = line.split(' · ').pop()!
      const n = signedMinutes(2, l)
      expect(tail.includes(n), l).toBe(true)
      const at = tail.indexOf(n)
      if (at > 0) expect(tail[at - 1], `${l} before`).not.toBe(' ')
      if (at + n.length < tail.length) expect(tail[at + n.length], `${l} after`).not.toBe(' ')
    }
  })
  it('none held: says so, with the method and the place still', () => {
    const line = nextLine({ lang: 'ar', next: null, prayerName: () => '', method: 'تقويم أم القرى', place: null, adjust: { fajr: -1 }, words: words('ar') })
    expect(line).toBe(`${ADHAN_CHECK_TEXT.ar.nextNone} · تقويم أم القرى`)
  })
  it('the minutes’ sign without a bidi mark in any language (Urdu drew U+200E as a box on the simulator)', () => {
    for (const l of ALL_LANGS) for (const n of [2, -1]) expect(signedMinutes(n, l), l).not.toMatch(/[\u061c\u200e\u200f]/)
    expect(signedMinutes(2, 'ur')).toMatch(/^\+[۰-۹0-9]$/)
    expect(signedMinutes(-1, 'ar')).toBe('-١')
  })
  // The independent review, condition 1: two phones in Riyadh with one on a wrong zone must not look alike.
  const fajrIn = (l: string, phoneZone: string, timeZone = RIYADH) =>
    nextLine({ lang: l, next: { prayer: 'fajr', at: FAJR, via: 'alarm' }, prayerName: () => 'x', method: 'm', place: 'p', adjust: {}, words: words(l), timeZone, phoneZone })
  it('the phone’s zone is always on the line, as its offset in the language’s digits', () => {
    expect(offsetMinutes(FAJR, RIYADH)).toBe(180)
    expect(offsetMinutes(FAJR, 'Asia/Kolkata')).toBe(330)
    expect(offsetMinutes(FAJR, 'America/New_York')).toBe(-300)
    expect(offsetMinutes(FAJR, 'UTC')).toBe(0)
    expect(offsetText(180, 'ar')).toBe('+٣')
    expect(offsetText(330, 'en')).toBe('+5:30')
    expect(offsetText(-300, 'en')).toBe('-5')
    expect(fajrIn('ar', RIYADH)).toBe('x ٥:٠٩:٠٠ ص · m · p · منطقة الجوال\u00a0+٣')
    expect(fajrIn('en', RIYADH).replace(/[ \u00a0]/g, ' ')).toBe('x 5:09:00 AM · m · p · phone zone +3')
  })
  it('the phone’s zone not the place’s: the same moment on the phone’s clock too, labelled', () => {
    const en = fajrIn('en', 'UTC').replace(/[ \u00a0]/g, ' ')
    expect(en).toBe('x 5:09:00 AM · on the phone’s clock 2:09:00 AM · m · p · phone zone +0')
    const ar = fajrIn('ar', 'Africa/Cairo')
    expect(ar).toContain('على ساعة الجوال\u00a0٤:٠٩:٠٠ ص')
    expect(ar).toContain('منطقة الجوال\u00a0+٢')
    expect(ar.replace(/\b[xmp]\b/g, '')).not.toMatch(/[A-Za-z]/)
    // another zone name with the same offset is the same clock: nothing added
    expect(fajrIn('en', 'Asia/Kuwait')).not.toContain('phone’s clock')
    // no place zone known: the phone's clock is the only one, and its zone still shows
    const bare = nextLine({ lang: 'en', next: { prayer: 'fajr', at: FAJR, via: 'alarm' }, prayerName: () => 'x', method: 'm', place: null, adjust: {}, words: words('en'), phoneZone: RIYADH })
    expect(bare.replace(/[ \u00a0]/g, ' ')).toBe('x 5:09:00 AM · m · phone zone +3')
  })
  it('in every language: the phone’s time and zone are there, their values never wrap alone, no Latin in the Arabic scripts', () => {
    for (const l of ALL_LANGS) {
      const line = fajrIn(l, 'Europe/London')
      const parts = line.split(' · ')
      expect(parts.length, l).toBe(5)
      expect(parts[1], l).toContain(secondsTime(FAJR, l, 'Europe/London'))
      expect(parts[4], l).toContain(offsetText(0, l))
      for (const [part, v] of [[parts[1], secondsTime(FAJR, l, 'Europe/London')], [parts[4], offsetText(0, l)]]) {
        const at = part.indexOf(v)
        if (at > 0) expect(part[at - 1], `${l} before`).not.toBe(' ')
        if (at + v.length < part.length) expect(part[at + v.length], `${l} after`).not.toBe(' ')
      }
      if (['ar', 'ur', 'fa', 'ps', 'ku'].includes(l)) expect(line.replace(/\b[xmp]\b/g, ''), l).not.toMatch(/[A-Za-z]/)
    }
  })
  it('the device passes the phone’s own zone', () => {
    expect(read('web/src/native/adhan-check-device.ts')).toContain('phoneZone: Intl.DateTimeFormat().resolvedOptions().timeZone')
  })
  it('every language has its five words, `{n}`, `{t}` and `{z}` kept', () => {
    for (const l of ALL_LANGS) {
      const t = ADHAN_CHECK_TEXT[l]
      expect(t, l).toBeTruthy()
      for (const k of ['nextRow', 'nextNone', 'nextAdjust'] as const) expect(t[k].trim().length, `${l}.${k}`).toBeGreaterThan(0)
      expect(t.nextAdjust, l).toContain('{n}')
      expect(t.nextPhoneTime, l).toContain('{t}')
      expect(t.nextPhoneZone, l).toContain('{z}')
    }
  })
})

describe('the row and what it reads', () => {
  it('one plain row in «فحص الأذان» on the iPhone, its existing classes only (CLAUDE.md §8 rule 1)', () => {
    const check = read('web/src/native/AdhanCheck.tsx')
    expect(check).toContain("{os === 'ios' && next && (")
    // the log row's own box (`.adhan-check > .row`: the card's 14 px inset), not a bare paragraph at the card's edge
    expect(check).toContain('<div className="row" data-testid="adhan-check-next">')
    expect(check).toContain('setNext(await d.readNext(lang).catch(() => null))')
    expect(read('web/src/native/adhan-always.css')).not.toContain('adhan-check-next')
  })
  it('the device reads the system: each request’s trigger date and the alarms held', () => {
    const device = read('web/src/native/adhan-check-device.ts')
    expect(device).toContain('nextScheduled(d?.items ?? [], held?.alarms ?? [], now)')
    expect(read('web/ios/App/App/AlertSoundsPlugin.swift')).toContain('(r.trigger as? UNCalendarNotificationTrigger).flatMap { AlertPlanCore.fireDate($0.dateComponents) }')
    const plugin = read('web/ios/App/App/AdhanAlarmPlugin.swift')
    expect(plugin).toContain('"alarms": auth == .authorized ? Self.held() : []')
    expect(plugin).toContain('PrayerPlan.adhanPrayer(a.id)')
    expect(plugin).toContain('FajrAlarmScheduler.ours()')
  })
})

describe('PrayerPlan.adhanPrayer and AlertPlanCore.fireDate (the app’s own Swift, compiled on the Mac)', () => {
  let swiftc = true
  try {
    execFileSync('xcrun', ['--find', 'swiftc'], { stdio: 'pipe' })
  } catch {
    swiftc = false
  }
  it.skipIf(!swiftc)('the prayer of every adhan id, none for the Fajr alarm’s; a trigger’s components give back its time to the ms', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adhan-diag-1220-'))
    fs.mkdirSync(path.join(dir, 'main'))
    const main = path.join(dir, 'main/main.swift')
    fs.writeFileSync(
      main,
      [
        'import Foundation',
        'var out: [String] = []',
        'for p in PrayerPlan.adhanPrayers { out.append(PrayerPlan.adhanPrayer(PrayerPlan.adhanID(day: "2026-12-21", prayer: p)!) ?? "nil") }',
        'out.append(PrayerPlan.adhanPrayer(PrayerPlan.alarmID(day: "2026-12-21")!) ?? "nil")',
        'let at = 1797818940000.0',
        'var kept = AlertPlanCore.components(at)',
        'out.append(AlertPlanCore.fireDate(kept) == at ? "kept" : "bad")',
        'kept.calendar = nil',
        'out.append(AlertPlanCore.fireDate(kept) == at ? "zoned" : "bad")',
        'kept.timeZone = nil',
        // no zone kept: read in the phone's own zone (the independent review, condition 2), as the system does
        'out.append(AlertPlanCore.fireDate(kept, current: TimeZone(identifier: "Asia/Riyadh")!) == at - 10_800_000 ? "riyadh" : "bad")',
        'out.append(AlertPlanCore.fireDate(kept) == at - Double(TimeZone.current.secondsFromGMT(for: Date(timeIntervalSince1970: at / 1000))) * 1000 ? "current" : "bad")',
        'print(out.joined(separator: ","))',
      ].join('\n'),
    )
    const bin = path.join(dir, 'diag')
    execFileSync('xcrun', ['swiftc', '-o', bin, path.join(ROOT, 'web/ios/App/Shared/PrayerPlan.swift'), path.join(ROOT, 'web/ios/App/App/AlertPlanCore.swift'), main], { stdio: 'pipe' })
    expect(execFileSync(bin, { encoding: 'utf8' }).trim()).toBe('fajr,dhuhr,asr,maghrib,isha,nil,kept,zoned,riyadh,current')
    expect(execFileSync(bin, { encoding: 'utf8', env: { ...process.env, TZ: 'Asia/Kolkata' } }).trim()).toBe('fajr,dhuhr,asr,maghrib,isha,nil,kept,zoned,riyadh,current')
  }, 300_000)
})
