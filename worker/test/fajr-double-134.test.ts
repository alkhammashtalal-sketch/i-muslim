// No second alarm at Fajr (QA gate before 1.3.4 (40), relay/w1/0072-review-queue/r134/qa.md §3). Since add-on
// 0072-add284 «الأذان يُسمع دائمًا» every prayer that rings the adhan, Fajr too (its «الصلاة خير من النوم» clip, add275),
// is an AlarmKit alarm. «منبّه الفجر» (FajrAlarm.swift) is a second AlarmKit alarm at the same minute. The native renewal
// keeps Fajr out of the adhan's alarms while the Fajr alarm is on (AdhanAlarm.swift renewNow), but turning the Fajr alarm
// on renewed the Fajr alarm alone (FajrAlarmPlugin.swift enable), so the adhan's Fajr alarms already set (six days) rang
// beside it until the next renewal. Guards:
//   - the web hands AlarmKit the four without Fajr while «منبّه الفجر» is on, the five otherwise;
//   - turning «منبّه الفجر» on or off plans the alerts again at once (the adhan's alarms renewed with it);
//   - the native rule this rests on is still there.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BUNDLED_SOUNDS } from '../../web/src/native/alert-sounds'
import { ADHAN_DEFAULTS, PRAYERS } from '../../web/src/native/adhan-prefs'
import { alwaysAlarmItems } from '../../web/src/native/adhan-always'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const BELLS = new Set<string>(PRAYERS)
const IOS = BUNDLED_SOUNDS.ios as Record<string, string>

describe('no second alarm at Fajr (add284 with «منبّه الفجر»)', () => {
  it('the «always» alarm rings the five, Fajr its tathwib clip, while «منبّه الفجر» is off', () => {
    const items = alwaysAlarmItems(ADHAN_DEFAULTS, 'system', BELLS)
    expect(items.map((i) => i.prayer)).toEqual([...PRAYERS])
    for (const i of items) expect(i.sound, i.prayer).toBe(i.prayer === 'fajr' ? IOS['adhan-fajr-short'] : IOS['adhan-short'])
    expect(alwaysAlarmItems(ADHAN_DEFAULTS, 'system', BELLS, false)).toEqual(items)
  })

  it('with «منبّه الفجر» on, the four and never Fajr; the switch off still nothing', () => {
    const items = alwaysAlarmItems(ADHAN_DEFAULTS, 'system', BELLS, true)
    expect(items.map((i) => i.prayer)).toEqual(PRAYERS.filter((p) => p !== 'fajr'))
    expect(alwaysAlarmItems({ ...ADHAN_DEFAULTS, always: false }, 'system', BELLS, true)).toEqual([])
  })

  it('the scheduler reads the Fajr alarm’s switch at every planning and passes it on', () => {
    const device = read('web/src/native/device.ts')
    const after = device.slice(device.indexOf('const alarmsAfter'), device.indexOf('// Taps and reschedules'))
    expect(after).toContain("const fajrAlarm = (await import('./fajr-alarm')).loadAlarmPrefs().on")
    expect(after).toContain('alwaysAlarmItems(a.prefs, ctx.sound.choice, bells, fajrAlarm)')
  })

  it('turning «منبّه الفجر» on or off plans again at once, after its own renewal', () => {
    const set = read('web/src/native/FajrAlarmSettings.tsx')
    expect(set).toContain("const replan = () => void import('./device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)")
    const toggle = set.slice(set.indexOf('const toggle = async'), set.indexOf('const pick = async'))
    const off = toggle.slice(toggle.indexOf('FajrAlarm.disable()'), toggle.indexOf('const file = await fileFor'))
    expect(off).toMatch(/saveAlarmPrefs\(next\)\n\s+replan\(\)/)
    const on = toggle.slice(toggle.indexOf('FajrAlarm.enable('))
    expect(on.indexOf('replan()')).toBeGreaterThan(on.indexOf("if (res === 'ok')"))
    expect(on.indexOf('replan()')).toBeLessThan(on.indexOf('} else'))
  })

  it('the native renewal keeps Fajr with the Fajr alarm (read only: web/ios is not changed here)', () => {
    const swift = read('web/ios/App/App/AdhanAlarm.swift')
    expect(swift).toContain('let fajrAlarm = FajrAlarmConfig.load().on')
    expect(swift).toContain('!($0 == "fajr" && fajrAlarm)')
  })
})
