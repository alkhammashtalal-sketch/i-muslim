// Add-on 0072-add174 §2 (idea #3 of research-1.3): «كيف تُحسب المواقيت» read from the calculation's own parameters
// (web/src/daily/method-explain.ts, prayer.ts methodParams), and «يبدو أنك في مدينة أخرى، هل نحدّث المواقيت؟» after a
// journey (web/src/daily/location.ts): asked for another city, never applied by itself, never for a move within the
// city. Strings in the 32 languages (strings-times-explain.ts and the packs).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CalculationMethod } from '../../web/node_modules/adhan'
import { methodFacts } from '../../web/src/daily/method-explain'
import { dayObject, METHODS, methodParams } from '../../web/src/daily/prayer'
import {
  acceptPendingPlace,
  CITY_CHANGE_M,
  clearPendingPlace,
  declinePendingPlace,
  GPS_MOVE_M,
  otherCity,
  pendingPlace,
  previousPlace,
  refreshGpsPlace,
  savedPlace,
  type Place,
} from '../../web/src/daily/location'
import { distanceM } from '../../web/src/daily/mosques'
import { LANG_REGISTRY, PACK_LANGS } from '../../shared/langs'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { TIMES_EXPLAIN } from '../../web/src/v2/daily/strings-times-explain'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

const RIYADH: Place = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'gps' }
const JEDDAH: Place = { lat: 21.4858, lng: 39.1925, timeZone: 'Asia/Riyadh', source: 'gps' }
const LONDON = { lat: 51.5072, lng: -0.1276 }
const DAY = { y: 2026, m: 11, d: 15 }
const T0 = Date.UTC(2026, 10, 15, 6, 0)
// 0.05° of latitude is about 5.6 km, 0.2° about 22 km, 0.3° about 33 km
const near = (p: Place, dLat: number, timeZone = p.timeZone): Place => ({ ...p, lat: p.lat + dLat, timeZone, source: 'gps' })

class Mem {
  m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}
const setup = (place: Place, lastAt = T0 - 5 * 3600_000) => {
  const s = new Mem()
  s.setItem('muslim.place.v1', JSON.stringify(place))
  s.setItem('muslim.place.gpsAt.v1', String(lastAt))
  return s
}
const refresh = (storage: Mem, to: Place, at = T0) => refreshGpsPlace({ storage, now: () => at, granted: async () => true, read: async () => to })

describe('1. the explainer reads the method from the calculation, never from memory', () => {
  it('every method: the same angles, Isha minutes, Maghrib and added minutes as adhan’s own parameters', () => {
    for (const m of METHODS) {
      const p = CalculationMethod[m]()
      const f = methodFacts(m, 'shafi')
      expect(f.method).toBe(m)
      expect(f.fajrAngle, m).toBe(p.fajrAngle)
      expect(f.isha, m).toEqual(p.ishaInterval > 0 ? { kind: 'interval', min: p.ishaInterval } : { kind: 'angle', deg: p.ishaAngle })
      expect(f.maghrib, m).toEqual(p.maghribAngle > 0 ? { kind: 'angle', deg: p.maghribAngle } : { kind: 'sunset' })
      const adds = Object.entries(p.methodAdjustments).filter(([, n]) => n)
      expect(Object.fromEntries(f.adds), m).toEqual(Object.fromEntries(adds))
    }
  })

  it('the very parameters the times are computed with (dayObject uses methodParams)', () => {
    for (const m of METHODS)
      for (const asr of ['shafi', 'hanafi'] as const) {
        const used = dayObject(RIYADH, DAY, { method: m, asr, ramadan: false }).pt.calculationParameters
        const f = methodFacts(m, asr, RIYADH)
        expect(f.fajrAngle, m).toBe(used.fajrAngle)
        expect(f.isha.kind === 'angle' ? f.isha.deg : f.isha.min, m).toBe(f.isha.kind === 'angle' ? used.ishaAngle : used.ishaInterval)
        expect(f.asrShadow, `${m} ${asr}`).toBe(used.madhab === 'hanafi' ? 2 : 1)
        expect(methodParams(m, asr, RIYADH).highLatitudeRule).toBe(used.highLatitudeRule)
      }
    expect(read('web/src/daily/prayer.ts')).toContain('const params = methodParams(method, asrSchool, at)')
  })

  it('known values as adhan 4.4.4 defines them', () => {
    const uq = methodFacts('UmmAlQura', 'shafi')
    expect([uq.fajrAngle, uq.isha, uq.ramadanIsha, uq.adds]).toEqual([18.5, { kind: 'interval', min: 90 }, true, []])
    const mwl = methodFacts('MuslimWorldLeague', 'hanafi')
    expect([mwl.fajrAngle, mwl.isha, mwl.asrShadow, mwl.adds, mwl.ramadanIsha]).toEqual([18, { kind: 'angle', deg: 17 }, 2, [['dhuhr', 1]], false])
    expect(methodFacts('Tehran', 'shafi').maghrib).toEqual({ kind: 'angle', deg: 4.5 })
    expect(methodFacts('Dubai', 'shafi').adds).toEqual([['sunrise', -3], ['dhuhr', 3], ['asr', 3], ['maghrib', 3]])
    expect(methodFacts('MoonsightingCommittee', 'shafi').seasonal).toBe(true)
    expect(methodFacts('Egyptian', 'shafi').seasonal).toBe(false)
    // the high-latitude rule only where adhan's recommended one is the seventh of the night (north of 48°)
    expect(methodFacts('MuslimWorldLeague', 'shafi', LONDON).highLatitude).toBe(true)
    expect(methodFacts('MuslimWorldLeague', 'shafi', RIYADH).highLatitude).toBe(false)
    expect(methodFacts('MuslimWorldLeague', 'shafi').highLatitude).toBe(false)
  })

  it('no number in the words: the angles, minutes and the method’s name come from the calculation', () => {
    for (const { code } of LANG_REGISTRY) {
      const t = TIMES_EXPLAIN[code]
      for (const [k, v] of Object.entries(t)) {
        expect(v.replace(/\{\w+\}/g, ''), `${code} ${k}`).not.toMatch(/[0-9٠-٩۰-۹]|°/)
        expect(v, `${code} ${k}`).not.toMatch(/[!！¡]/)
      }
      for (const k of ['fajr', 'ishaAngle', 'maghribAngle'] as const) expect(t[k], `${code} ${k}`).toContain('{a}')
      expect(t.ishaInterval, code).toContain('{n}')
      expect(t.method, code).toContain('{m}')
      expect(t.adds, code).toContain('{list}')
    }
    const ui = read('web/src/v2/daily/TimesExplain.tsx')
    expect(ui).toContain('methodFacts(method, asr')
    expect(ui).toContain('s.methods[method]')
    // the existing line of add-on 0072-add69 §3 and its button to each prayer's minutes
    expect(ui).toContain('{s.adjustHint}')
    expect(ui).toContain('onClick={onAdjust}')
    const page = read('web/src/v2/daily/PrayerTimes.tsx')
    expect(page).toContain('<TimesExplainBody')
    expect(page).toContain('method={method}')
    expect(page).toContain('asr={prefs.asr}')
  })
})

describe('2. another city after a journey: asked, never applied by itself', () => {
  it('the threshold: more than 25 km, or another time zone; nothing under 10 km', () => {
    expect(GPS_MOVE_M).toBe(10_000)
    expect(CITY_CHANGE_M).toBe(25_000)
    expect(distanceM(RIYADH, near(RIYADH, 0.2))).toBeLessThan(CITY_CHANGE_M)
    expect(distanceM(RIYADH, near(RIYADH, 0.3))).toBeGreaterThan(CITY_CHANGE_M)
    expect(otherCity(RIYADH, near(RIYADH, 0.2))).toBe(false)
    expect(otherCity(RIYADH, near(RIYADH, 0.3))).toBe(true)
    expect(otherCity(RIYADH, JEDDAH)).toBe(true)
    // across a border a few km away: another zone is another city
    expect(otherCity(RIYADH, near(RIYADH, 0.05, 'Asia/Qatar'))).toBe(true)
  })

  it('the prompt appears for another city, and the saved place (so the times) stays as it was', async () => {
    const storage = setup(RIYADH)
    const out = await refresh(storage, JEDDAH)
    expect(out).toEqual({ result: 'elsewhere', place: RIYADH, pending: JEDDAH })
    expect(savedPlace(storage)).toEqual(RIYADH)
    expect(pendingPlace(storage)).toEqual(JEDDAH)
    expect(previousPlace(storage)).toBeNull()
    // and the next refresh changes nothing either
    const again = await refresh(storage, JEDDAH, T0 + 4 * 3600_000)
    expect(again.result).toBe('elsewhere')
    expect(savedPlace(storage)).toEqual(RIYADH)
  })

  it('«نعم، حدّثها» saves the waiting place, the previous one kept; nothing waits after it', async () => {
    const storage = setup(RIYADH)
    await refresh(storage, JEDDAH)
    expect(acceptPendingPlace(storage, T0 + 1000)).toEqual(JEDDAH)
    expect(savedPlace(storage)).toEqual(JEDDAH)
    expect(previousPlace(storage)).toEqual(RIYADH)
    expect(pendingPlace(storage)).toBeNull()
    expect(storage.getItem('muslim.place.gpsAt.v1')).toBe(String(T0 + 1000))
    expect(acceptPendingPlace(storage)).toBeNull()
  })

  it('«ليس الآن»: the times stay, and the same city is not asked about again; back home, it may be asked again', async () => {
    const storage = setup(RIYADH)
    await refresh(storage, JEDDAH)
    declinePendingPlace(storage)
    expect(pendingPlace(storage)).toBeNull()
    expect(savedPlace(storage)).toEqual(RIYADH)
    // still in Jeddah, a few km on: not asked again
    const still = await refresh(storage, near(JEDDAH, 0.05), T0 + 4 * 3600_000)
    expect(still).toEqual({ result: 'declined', place: RIYADH })
    expect(pendingPlace(storage)).toBeNull()
    // back in Riyadh: nothing waits, nothing declined
    expect((await refresh(storage, near(RIYADH, 0.01), T0 + 8 * 3600_000)).result).toBe('same')
    // and Jeddah again later is asked about again
    expect((await refresh(storage, JEDDAH, T0 + 12 * 3600_000)).result).toBe('elsewhere')
  })

  it('a small move within the city: no prompt (under 10 km nothing, 10–25 km kept quietly as before)', async () => {
    const a = setup(RIYADH)
    expect(await refresh(a, near(RIYADH, 0.05))).toEqual({ result: 'same', place: RIYADH })
    expect(pendingPlace(a)).toBeNull()
    const b = setup(RIYADH)
    const across = near(RIYADH, 0.2)
    expect(await refresh(b, across)).toEqual({ result: 'moved', place: across })
    expect(pendingPlace(b)).toBeNull()
  })

  it('a place the person chooses clears the question; the waiting zone does not make the reading due sooner', async () => {
    const storage = setup(RIYADH)
    const london: Place = { ...LONDON, timeZone: 'Europe/London', source: 'gps' }
    await refresh(storage, london)
    expect(pendingPlace(storage)).toEqual(london)
    // 20 minutes later in London: the flight is known, so the hours decide (no second reading)
    let reads = 0
    const r = await refreshGpsPlace({ storage, now: () => T0 + 20 * 60_000, granted: async () => true, read: async () => (reads++, london), zone: () => 'Europe/London' })
    expect(r.result).toBe('not-due')
    expect(reads).toBe(0)
    clearPendingPlace(storage)
    expect(pendingPlace(storage)).toBeNull()
    expect(read('web/src/v2/daily/place.tsx')).toMatch(/savePlace\(p\)\s*\/\/[^\n]*\n\s*clearPendingPlace\(\)/)
  })

  it('the page: the question on the times page only, the save only in its «نعم»; the refresh tells the page', () => {
    const ui = read('web/src/v2/daily/TimesExplain.tsx')
    expect(ui.match(/acceptPendingPlace\(/g)).toHaveLength(1)
    expect(ui).toMatch(/const accept = \(\) => \{\s*acceptPendingPlace\(\)/)
    expect(read('web/src/v2/daily/PrayerTimes.tsx')).toContain('<CityPrompt />')
    // the first screen of «يومك» does not change (CLAUDE.md §8)
    for (const f of fs.readdirSync(path.join(ROOT, 'web/src/v2/home'), { recursive: true }) as string[])
      if (/\.tsx?$/.test(f)) expect(read(`web/src/v2/home/${f}`), f).not.toContain('CityPrompt')
    const loc = read('web/src/daily/location.ts')
    expect(loc).toContain("if (result === 'elsewhere') window.dispatchEvent(new Event(PENDING_EVENT))")
    // no new network: the refresh reads the position as before, the name of the new city comes from the list the page
    // already loads for a located place (usePlaceName)
    expect(ui).toContain('usePlaceName(pending)')
    expect(loc).not.toMatch(/fetch\(/)
  })
})

describe('3. the words in the 32 languages', () => {
  it('every key, with its placeholders, in each language; the later languages from their packs', () => {
    for (const code of PACK_LANGS) registerPack(code, JSON.parse(read(`web/src/i18n/packs/${code}.json`)) as Pack)
    const keys = Object.keys(TIMES_EXPLAIN.en).sort()
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    expect(LANG_REGISTRY).toHaveLength(32)
    for (const { code, strings } of LANG_REGISTRY) {
      const t = TIMES_EXPLAIN[code] as unknown as Record<string, string>
      expect(Object.keys(t).sort(), code).toEqual(keys)
      for (const k of keys) {
        expect(t[k].trim() || t[k] === ', ', `${code} ${k}`).toBeTruthy()
        expect(vars(t[k]), `${code} ${k}`).toBe(vars((TIMES_EXPLAIN.en as unknown as Record<string, string>)[k]))
      }
      if (strings === 'pack') {
        const tab = JSON.parse(read(`web/src/i18n/packs/${code}.json`))['web/src/v2/daily/strings-times-explain.ts#TIMES_EXPLAIN']
        expect(Object.keys(tab ?? {}).sort(), code).toEqual(keys)
        expect(t.cityAsk, code).not.toBe(TIMES_EXPLAIN.en.cityAsk)
      }
    }
    expect(TIMES_EXPLAIN.ar.cityAsk).toBe('يبدو أنك في مدينة أخرى، هل نحدّث المواقيت؟')
  })
})
