// «سماء» options (relay/w1/0072-talal-sky-options.md): the working astrolabe's calibration (its pointers on today's
// stars), the sidereal rotation, the Moon's tap (phase and Hijri night), the time of the sky from the app's own prayer
// times, the star colours, and «مظهر يومك»'s default «الأصلي». The page tests are web/e2e/v2-0072-sky-options.spec.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { almucantar, astrolabeXY, bodies, equatorial, horizontal, lstDeg, nightOf, phaseName, precessor, reqOf, retePlacement, reteStarPixel, skyTimeOf, zenithInverse, zenithXY, D2R, type ReteCal } from '../../web/src/v2/home/sky/engine/astro'
import { blackbodyRgb, starRgb, teffOf } from '../../web/src/v2/home/sky/engine/colors'
import { HOME_LOOKS, HOME_LOOK_DEFAULT, QIBLA_DEFAULT, QIBLA_STYLES, drawsQibla, homeLookOf, qiblaOf } from '../../web/src/v2/home/sky/look'
import { toStored } from '../../web/src/settings'
import { moonFacts } from '../../web/src/v2/home/sky/info'
import { settle, zoomAbout } from '../../web/src/v2/home/sky/gestures'
import { hijriParts } from '../../web/src/daily/hijri'
import { dayObject, ymdIn } from '../../web/src/daily/prayer'
import { skyStateOf } from '../../web/src/v2/home/sky-state'

const WEB = path.resolve(import.meta.dirname, '../../web')
const SKY = path.join(WEB, 'public/sky')
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(SKY, f), 'utf8'))
const CAL = read('rete-calibration.json') as Record<'maghribi' | 'khalil', ReteCal & { rimOuter: number; pointers: { star: string; hip: number; tip: [number, number] }[] }>
const STARS = read('stars.json') as { hip: number[]; ra: number[]; de: number[]; mag: number[] }
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const AT = new Date('2026-11-03T01:00:00Z') // Riyadh, Tuesday 3 November 2026, 04:00, the r3 mockups' moment
const sep = (a1: number, d1: number, a2: number, d2: number) =>
  Math.acos(Math.min(1, Math.sin(d1 * D2R) * Math.sin(d2 * D2R) + Math.cos(d1 * D2R) * Math.cos(d2 * D2R) * Math.cos((a1 - a2) * D2R))) / D2R
const starOf = (hip: number) => {
  const i = STARS.hip.indexOf(hip)
  expect(i, `HIP ${hip} in stars.json`).toBeGreaterThanOrEqual(0)
  return [STARS.ra[i], STARS.de[i]] as [number, number]
}
/** A rete image pixel → the sky's (ra, dec) under the calibration (the inverse of reteStarPixel). */
const pixelSky = (cal: ReteCal, x: number, y: number): [number, number] => {
  const r = Math.hypot(x - cal.cx, y - cal.cy)
  return [(((cal.th - Math.atan2(y - cal.cy, x - cal.cx) / D2R) % 360) + 360) % 360, 90 - (2 * Math.atan(r / reqOf(cal.rcap))) / D2R]
}

describe('the working astrolabe (improvement 1)', () => {
  const cal = CAL.maghribi
  const prec = precessor(AT)
  it('the Moroccan rete is calibrated; the Persian one is decorative and says so', () => {
    expect(cal.working).toBe(true)
    expect(CAL.khalil.working).toBe(false)
    expect(cal.pointers.length).toBeGreaterThanOrEqual(8)
  })
  it('each identified pointer lands within 5° of its star on today’s sky (median under 3.5°)', () => {
    const errs = cal.pointers.map((p) => {
      const [ra, de] = prec(...starOf(p.hip))
      const [pra, pde] = pixelSky(cal, p.tip[0], p.tip[1])
      return sep(ra, de, pra, pde)
    })
    for (const [k, e] of errs.entries()) expect(e, cal.pointers[k].star).toBeLessThan(5)
    const sorted = [...errs].sort((a, b) => a - b)
    expect(sorted[Math.floor(sorted.length / 2)]).toBeLessThan(3.5)
  })
  it('Altair, Vega and Rigel: the pointer tip within 30 px of the star in the 836 px image', () => {
    for (const s of ['Altair', 'Vega', 'Rigel']) {
      const p = cal.pointers.find((q) => q.star === s)!
      const [x, y] = reteStarPixel(cal, ...prec(...starOf(p.hip)))
      expect(Math.hypot(x - p.tip[0], y - p.tip[1]), s).toBeLessThan(30)
    }
  })
  it('the rete placed on the screen puts each pointer where the plate draws its star (rete and stars agree)', () => {
    const rcap = 120 // a plate of any size
    const lst = lstDeg(AT, RIYADH.lng)
    const { scale, rot } = retePlacement(cal, lst, rcap)
    for (const p of cal.pointers) {
      const [ra, de] = prec(...starOf(p.hip))
      const [ix, iy] = reteStarPixel(cal, ra, de)
      const dx = (ix - cal.cx) * scale, dy = (iy - cal.cy) * scale
      const c = Math.cos(rot * D2R), s = Math.sin(rot * D2R)
      const [sx, sy] = [dx * c - dy * s, dx * s + dy * c]
      const [ax, ay] = astrolabeXY(ra, de, lst, reqOf(rcap))
      expect(Math.hypot(sx - ax, sy - ay)).toBeLessThan(1e-6)
    }
  })
})

describe('the sidereal rotation', () => {
  it('the rete turns 15.04° an hour of clock time and comes back after a sidereal day (23 h 56 min 4.1 s)', () => {
    const cal = CAL.maghribi
    const r0 = retePlacement(cal, lstDeg(AT, RIYADH.lng), 100).rot
    const r1 = retePlacement(cal, lstDeg(new Date(AT.getTime() + 3600_000), RIYADH.lng), 100).rot
    expect(((r1 - r0 + 360) % 360) - 15.041).toBeCloseTo(0, 2)
    const rs = retePlacement(cal, lstDeg(new Date(AT.getTime() + 86164_091), RIYADH.lng), 100).rot
    expect(Math.abs(((rs - r0 + 540) % 360) - 180)).toBeLessThan(0.01)
  })
  it('in a minute (the redraw) it turns a quarter of a degree: imperceptible', () => {
    const a = lstDeg(AT, RIYADH.lng), b = lstDeg(new Date(AT.getTime() + 60_000), RIYADH.lng)
    expect(b - a).toBeCloseTo(0.2507, 3)
  })
  it('the plate: north up and east right; the horizon passes through the east and west points on the equator', () => {
    const lst = lstDeg(AT, RIYADH.lng)
    const east = equatorial(0, 90, RIYADH.lat), west = equatorial(0, 270, RIYADH.lat)
    const [ex, ey] = astrolabeXY(lst - east.ha, east.dec, lst, 100)
    const [wx, wy] = astrolabeXY(lst - west.ha, west.dec, lst, 100)
    expect(ex).toBeCloseTo(100, 6); expect(ey).toBeCloseTo(0, 6)
    expect(wx).toBeCloseTo(-100, 6); expect(wy).toBeCloseTo(0, 6)
    const north = equatorial(0, 0, RIYADH.lat)
    const [, ny] = astrolabeXY(lst - north.ha, north.dec, lst, 100)
    expect(ny).toBeLessThan(0) // up
    for (const [x, y] of almucantar(RIYADH.lat, lst, 100, 0, 36)) expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true)
  })
  it('the zenith view inverts itself (option 2 and the whole sky)', () => {
    for (const [alt, az] of [[10, 20], [45, 200], [80, 300]]) {
      const [x, y] = zenithXY(alt, az, 130)
      const r = zenithInverse(x, y, 130)
      expect(r.alt).toBeCloseTo(alt, 6); expect(r.az).toBeCloseTo(az, 6)
    }
    const e = zenithXY(0, 90, 100)
    expect(e[0]).toBeCloseTo(-100, 6) // looking up: east on the left
  })
})

describe('the Moon (improvement 4)', () => {
  it('agrees with astropy for the r3 morning (Riyadh 3 Nov 08:30): altitude, azimuth and lit fraction', () => {
    // astropy 6 (builtin ERFA ephemerides, topocentric, no refraction), the r3 mockups' own numbers:
    // relay/w1/0072-review-queue/sky-0072/directions-night/r3/src/bodies-morning.json (tools/bodies-m.py)
    const ref = { moon: { alt: 65.802, az: 241.379, k: 0.3525 }, sun: { alt: 29.521, az: 126.12 } }
    const b = bodies(new Date('2026-11-03T05:30:00Z'), RIYADH)
    expect(Math.abs(b.moon.alt - ref.moon.alt)).toBeLessThan(0.3)
    expect(Math.abs(b.moon.az - ref.moon.az)).toBeLessThan(0.3)
    expect(Math.abs(b.fraction - ref.moon.k)).toBeLessThan(0.01)
    expect(Math.abs(b.sun.alt - ref.sun.alt)).toBeLessThan(0.3)
  })
  it('the tap at 04:00 says a waning crescent of the night of 23 Jumada al-Ula 1448 (the r3 mockups’ line)', () => {
    const f = moonFacts(AT, RIYADH)
    expect(f.phase).toBe('waningCrescent')
    expect(f.litPercent).toBeGreaterThan(30); expect(f.litPercent).toBeLessThan(42)
    expect(f.evening).toBe(false)
    expect(hijriParts(f.hijriAt, 0, RIYADH.timeZone)).toEqual({ day: 23, month: 5, year: 1448 })
  })
  it('after sunset the night is the next Hijri day: the evening before gives the same night', () => {
    const eve = new Date('2026-11-02T17:00:00Z') // 20:00 in Riyadh, after Maghrib
    const f = moonFacts(eve, RIYADH)
    expect(f.evening).toBe(true)
    expect(hijriParts(f.hijriAt, 0, RIYADH.timeZone)).toEqual({ day: 23, month: 5, year: 1448 })
    expect(nightOf(new Date('2026-11-03T09:00:00Z'), RIYADH).sunUp).toBe(true)
  })
  it('phase names by the elongation', () => {
    expect(phaseName(2)).toBe('new'); expect(phaseName(45)).toBe('waxingCrescent'); expect(phaseName(92)).toBe('firstQuarter')
    expect(phaseName(130)).toBe('waxingGibbous'); expect(phaseName(178)).toBe('full'); expect(phaseName(220)).toBe('waningGibbous')
    expect(phaseName(271)).toBe('lastQuarter'); expect(phaseName(300)).toBe('waningCrescent'); expect(phaseName(358)).toBe('new')
  })
})

describe('the time of the sky (improvement 3): night, Fajr, day, Maghrib by the app’s own prayer times', () => {
  const place = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh' }
  const state = (iso: string) => {
    const now = new Date(iso)
    return skyTimeOf(skyStateOf(dayObject(place, ymdIn(now, place.timeZone)).pt, now), 0)
  }
  it('Riyadh, 3 November 2026', () => {
    expect(state('2026-11-03T04:00:00+03:00')).toBe('night')
    expect(state('2026-11-03T05:10:00+03:00')).toBe('fajr')
    expect(state('2026-11-03T08:30:00+03:00')).toBe('day')
    expect(state('2026-11-03T12:30:00+03:00')).toBe('day')
    expect(state('2026-11-03T15:30:00+03:00')).toBe('day')
    expect(state('2026-11-03T17:35:00+03:00')).toBe('maghrib')
    expect(state('2026-11-03T21:00:00+03:00')).toBe('night')
  })
  it('without a city: by the Sun over the stand-in place', () => {
    expect(skyTimeOf(null, 20)).toBe('day')
    expect(skyTimeOf(null, -10, false)).toBe('fajr')
    expect(skyTimeOf(null, -10, true)).toBe('maghrib')
    expect(skyTimeOf(null, -30)).toBe('night')
  })
})

describe('the stars’ colours (improvement 10)', () => {
  it('B−V → temperature (Ballesteros) → the black body’s colour', () => {
    expect(teffOf(0.65)).toBeGreaterThan(5600); expect(teffOf(0.65)).toBeLessThan(5900) // the Sun
    const blue = starRgb(-0.25), red = starRgb(1.6), sun = blackbodyRgb(5772)
    expect(blue[2]).toBeGreaterThan(blue[0])
    expect(red[0]).toBeGreaterThan(red[2])
    expect(Math.min(...sun)).toBeGreaterThan(200) // nearly white
  })
  it('each star’s horizontal place from the precessed catalogue is finite', () => {
    const prec = precessor(AT), lst = lstDeg(AT, RIYADH.lng)
    for (let i = 0; i < 50; i++) {
      const [ra, de] = prec(STARS.ra[i], STARS.de[i])
      const h = horizontal(lst - ra, de, RIYADH.lat)
      expect(Number.isFinite(h.alt) && Number.isFinite(h.az)).toBe(true)
    }
  })
})

describe('the map’s gestures (improvement 9)', () => {
  it('the point under the fingers stays put; under 1 goes back to the compass; the pan stays within the sky', () => {
    const z = zoomAbout({ k: 1, ox: 0, oy: 0 }, 2, 150, 100, 100, 100)
    expect(z.k * ((150 - 100 - 0) / 1) + 100 + z.ox).toBeCloseTo(150, 6)
    expect(settle({ k: 0.95, ox: 30, oy: 0 }, 130)).toEqual({ k: 1, ox: 0, oy: 0 })
    expect(settle({ k: 2, ox: 900, oy: -900 }, 130)).toEqual({ k: 2, ox: 130, oy: -130 })
  })
})

describe('«مظهر يومك» (improvement 6; since add-on 0072-add220 §4 «السماء» by default, add223 the six looks, add236 the seventh)', () => {
  it('the default and the stored values: a reader on the old default (nothing stored) moves to «السماء», a chosen look stays', () => {
    // since add-on 0072-add255 §2 the default is «السماء في المحراب»
    expect(HOME_LOOK_DEFAULT).toBe('mihrab')
    expect(HOME_LOOKS).toEqual(['mihrab', 'codex1', 'codex2', 'codex3', 'sky1', 'sky2', 'sky3', 'sky', 'original', 'drawn', 'khalil', 'zaman', 'maghribi', 'viewer'])
    expect(homeLookOf(undefined)).toBe('mihrab')
    expect(homeLookOf('')).toBe('mihrab')
    expect(homeLookOf('nope')).toBe('mihrab')
    expect(homeLookOf('original')).toBe('original')
    expect(homeLookOf('zaman')).toBe('zaman')
  })
  it('settings.ts: «السماء» when absent, read through homeLookOf, and not written when it is the default', () => {
    const src = fs.readFileSync(path.join(WEB, 'src/settings.ts'), 'utf8')
    // the defaults' line stays as day-only-0043 holds it; `look` absent is «الأصلي»
    expect(src).toContain("const DEFAULTS: Settings = { lang: 'ar', fontSize: 'md', simple: false, content: 'ar' }")
    expect(src).toMatch(/look\?: HomeLook/)
    expect(src).toMatch(/s\.look = homeLookOf\(stored\.look\)/)
    expect(src).toMatch(/if \(homeLookOf\(look\) !== HOME_LOOK_DEFAULT\) kept\.look = look/)
    expect(src).toMatch(/deviceStorage\.setItem\(KEY, JSON\.stringify\(toStored\(settings\)\)\)/)
  })
  it('App.tsx imports the sky lazily and draws it only for a chosen option', () => {
    const app = fs.readFileSync(path.join(WEB, 'src/App.tsx'), 'utf8')
    expect(app).toMatch(/const SkyTop = lazy\(whenOnline\(\(\) => import\('\.\/v2\/home\/sky\/HomeSky'\)\)\)/)
    expect(app).toMatch(/const look = homeLookOf\(settings\.look\)/)
    // add255 §3: the looks of add255 (built from section skins) never draw the sky's engine
    expect(app).toMatch(/look !== 'original' && !isNewLook\(look\) && \(/)
    expect(app).not.toMatch(/from '\.\/v2\/home\/sky\/(SkyTop|engine)/)
  })
  it('no default-path file imports the engine, the loader or the sky’s CSS', () => {
    for (const f of ['src/settings.ts', 'src/v2/home/sky/look.ts', 'src/v2/home/sky/LookSettings.tsx', 'src/v2/home/sky/strings.ts', 'src/components/Sheets.tsx']) {
      const s = fs.readFileSync(path.join(WEB, f), 'utf8')
      expect(s, f).not.toMatch(/^import (?!type )[^\n]*from '[^']*engine\//m)
      expect(s, f).not.toMatch(/sky-top\.css|SkyTop|astronomy-engine/)
    }
  })
})

describe('the sources (improvement 8)', () => {
  it('every data file names its source and licence', () => {
    expect(read('stars.json').source).toMatch(/HYG database v4\.1.*CC BY-SA 4\.0/)
    expect(read('names.json').source.ar).toMatch(/d3-celestial 0\.7\.35.*BSD-3-Clause/)
    expect(read('constellations.json').source).toMatch(/d3-celestial.*BSD-3-Clause/)
  })
  it('docs/COMPONENTS.csv lists the images, the data and the library', () => {
    const csv = fs.readFileSync(path.resolve(WEB, '../docs/COMPONENTS.csv'), 'utf8')
    for (const s of ['NMAH-77-12008', 'NMAH-78-1427', 'astronomy-engine', 'HYG', 'd3-celestial', 'svs.gsfc.nasa.gov/4851', 'svs.gsfc.nasa.gov/4720', 'polyhaven', '63.166']) expect(csv, s).toContain(s)
  })
})

// ---- add-on 0072-add140 (Talal chose «لازورد») and its fixes
import { weatherOf, weatherUrl, hourOf, due, WEATHER_KEY, HOURLY } from '../../web/src/v2/home/sky/weather'
import { magnitudeText, starCard, SOURCES_AR } from '../../web/src/v2/home/sky/info'
import { catalog } from '../../web/src/v2/home/sky/engine/load'
import { LOOKS, SKY_DIRECTION, weatherTone } from '../../web/src/v2/home/sky/engine/looks'
import { SKY_TEXT } from '../../web/src/v2/home/sky/strings'

describe('the weather (add140 §5)', () => {
  it('four states from cloud cover, precipitation and the weather code', () => {
    expect(weatherOf(5, 0)).toBe('clear')
    expect(weatherOf(40, 0)).toBe('partly')
    expect(weatherOf(90, 0)).toBe('cloudy')
    expect(weatherOf(90, 0.4)).toBe('rain')
    expect(weatherOf(70, 0, 61)).toBe('rain')
    expect(weatherOf(70, 0, 3)).toBe('cloudy')
  })
  it('Open-Meteo with the place rounded to 0.1°, one request for cloud cover, precipitation, weather code and temperature', () => {
    const u = new URL(weatherUrl(24.6877, 46.7219))
    expect(u.origin + u.pathname).toBe('https://api.open-meteo.com/v1/forecast')
    expect(u.searchParams.get('latitude')).toBe('24.7')
    expect(u.searchParams.get('longitude')).toBe('46.7')
    expect(u.searchParams.get('hourly')).toBe('cloud_cover,precipitation,weather_code,temperature_2m')
    expect(HOURLY).toBe('cloud_cover,precipitation,weather_code,temperature_2m')
    expect([...u.searchParams.keys()].sort()).toEqual(['forecast_days', 'hourly', 'latitude', 'longitude', 'past_days', 'timezone'])
    const s = { lat: 24.7, lng: 46.7, fetched: 0, time: ['2026-11-03T00:00', '2026-11-03T01:00'], cloud: [10, 80], precip: [0, 0.6], code: [0, 61], temp: [21, 19.6] }
    expect(hourOf(s, 24.69, 46.72, new Date('2026-11-03T01:10:00Z'))).toMatchObject({ state: 'rain', temp: 19.6 })
    expect(hourOf({ ...s, temp: undefined }, 24.69, 46.72, new Date('2026-11-03T01:10:00Z'))).toMatchObject({ temp: null })
    expect(hourOf(s, 21.4, 39.8, new Date('2026-11-03T01:10:00Z'))).toBeNull() // another city
    expect(hourOf(s, 24.69, 46.72, new Date('2026-11-03T09:00:00Z'))).toBeNull() // too far from the forecast
    expect(WEATHER_KEY).toBe('sky-weather-cache.v1')
  })
  it('at most once an hour per city, the copy used for its whole hour, one try after a 15-minute backoff', () => {
    const t = Date.parse('2026-11-03T05:10:00Z')
    const s = { lat: 24.7, lng: 46.7, fetched: Date.parse('2026-11-03T05:01:00Z'), time: [], cloud: [], precip: [], code: [] }
    expect(due(null, 24.7, 46.7, t, null)).toBe(true) // nothing kept
    expect(due(s, 24.69, 46.72, t, null)).toBe(false) // this hour's copy
    expect(due(s, 24.69, 46.72, Date.parse('2026-11-03T06:00:30Z'), null)).toBe(true) // the next hour
    expect(due(s, 21.42, 39.83, t, null)).toBe(true) // another city
    expect(due(null, 24.7, 46.7, t, t - 5 * 60_000)).toBe(false) // a failure 5 minutes ago
    expect(due(null, 24.7, 46.7, t, t - 16 * 60_000)).toBe(true) // the one next try
  })
  it('for the saved place, a city from the list or the GPS position of the app’s own place sheet; the temperature shown only with an answer', () => {
    const top = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/SkyTop.tsx'), 'utf8')
    expect(top).toMatch(/if \(!place\) return setWx\(null\)/)
    expect(top).toMatch(/\{wx\?\.temp != null && \(/)
    // no new plugin, permission or native file: the place comes from web/src/daily/location.ts as for the prayer times
    expect(top).not.toMatch(/@capacitor\/geolocation|navigator\.geolocation/)
  })
  it('the app may reach Open-Meteo (CSP connect-src), and nothing else new', () => {
    const h = fs.readFileSync(path.join(WEB, 'public/_headers'), 'utf8')
    expect(h).toMatch(/connect-src 'self' https:\/\/cdn\.mp3quran\.net https:\/\/download\.quranicaudio\.com https:\/\/verses\.quran\.foundation https:\/\/api\.open-meteo\.com https:\/\/air-quality-api\.open-meteo\.com;/)
  })
})

describe('the rain’s supplication: HadeethEnc 65527 as our data holds it (add140 §5)', () => {
  const rain = JSON.parse(fs.readFileSync(path.resolve(WEB, '../data/sky-rain.json'), 'utf8'))
  it('its id, grade and takhrij', () => {
    expect(rain.id).toBe('65527')
    expect(rain.grade).toBe('صحيح')
    expect(rain.attribution).toBe('رواه البخاري')
    expect(rain.reference).toContain('(1032)')
    expect(rain.hadeeth.replace(/[\u064B-\u0652]/g, '')).toContain('اللهم صيبا نافعا')
  })
  const src = process.env.HADITH_JSONL ?? path.resolve(WEB, '../data/processed/hadith.jsonl')
  it.runIf(fs.existsSync(src))('copied, not typed: the same text, grade, attribution and reference as data/processed', () => {
    const line = hadithLines('ar').find((l) => /"id":\s*"65527"/.test(l) && /"lang":\s*"ar"/.test(l))!
    const row = JSON.parse(line)
    for (const k of ['hadeeth', 'grade', 'attribution', 'reference', 'version']) expect(rain[k], k).toBe(row[k])
  })
})

describe('the star card in Arabic (add140 E1, E2)', () => {
  const stars = catalog(JSON.parse(fs.readFileSync(path.join(SKY, 'stars.json'), 'utf8')))
  const names = JSON.parse(fs.readFileSync(path.join(SKY, 'names.json'), 'utf8'))
  const cons = JSON.parse(fs.readFileSync(path.join(SKY, 'constellations.json'), 'utf8'))
  const sirius = stars.hip.indexOf(32349)
  it('no Latin letter in the Arabic card (sources in Arabic words, no international name)', () => {
    const c = starCard(stars, sirius, names, cons, { stars: '', names: names.source, cons: '' }, 'ar')
    const all = [c.title, ...c.rows.flatMap((r) => [r.label, r.value, r.source])].join(' ')
    expect(all).not.toMatch(/[A-Za-z]/)
    expect(c.title).toBe('الشعرى اليمانية')
    expect(c.rows.map((r) => r.source)).toContain(SOURCES_AR.stars)
    // in English the IAU name is there
    expect(starCard(stars, sirius, names, cons, { stars: '', names: names.source, cons: '' }, 'en').rows.some((r) => r.value === 'Sirius')).toBe(true)
  })
  it('a negative magnitude: a true minus sign before the digits, in its own left-to-right isolate', () => {
    expect(magnitudeText('ar', -1.44)).toBe('−١٫٤٤')
    expect(magnitudeText('en', -1.44)).toBe('−1.44')
    expect(magnitudeText('ar', 0.03)).toBe('٠٫٠٣')
    const c = starCard(stars, sirius, names, cons, { stars: '', names: names.source, cons: '' }, 'ar')
    const m = c.rows.find((r) => r.value.startsWith('−'))!
    expect(m.ltr).toBe(true)
  })
})

describe('«لازورد» is the look (add140)', () => {
  it('direction 2, with its golden rays, the hours’ photographed skies, the day’s marks, the marks’ bands; no chain anywhere', () => {
    expect(SKY_DIRECTION).toBe(2)
    const L = LOOKS[2]
    for (const t of ['night', 'fajr', 'day', 'maghrib'] as const) {
      expect(L[t].rays, t).toBeTruthy()
      expect(L[t].band, t).toBeTruthy()
      expect(L[t]).not.toHaveProperty('chain')
    }
    expect(L.fajr.photo?.name).toBe('fajr')
    expect(L.day.photo?.name).toBe('day')
    expect(L.maghrib.photo?.name).toBe('maghrib')
    expect(L.day.marks).toBeTruthy()
    for (const f of ['sky-fajr.webp', 'sky-day.webp', 'sky-maghrib.webp', 'sky-cloudy.webp']) expect(fs.existsSync(path.join(SKY, f)), f).toBe(true)
    for (const f of ['engine/looks.ts', 'engine/scene.ts', 'SkyTop.tsx']) expect(fs.readFileSync(path.join(WEB, 'src/v2/home/sky', f), 'utf8'), f).not.toMatch(/chain/i)
  })
  it('the weather’s tone: cloudy lowers the saturation, rain a little darker too; clear and partly cloudy as they are', () => {
    expect(weatherTone('#1d4296', 'partly')).toBe('#1d4296')
    expect(weatherTone('#1d4296', 'clear')).toBe('#1d4296')
    const sat = (h: string) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255]; return Math.max(...c) - Math.min(...c) }
    const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255) }
    expect(sat(weatherTone('#1d4296', 'cloudy'))).toBeLessThan(sat('#1d4296') * 0.65)
    expect(lum(weatherTone('#1d4296', 'rain'))).toBeLessThan(lum('#1d4296'))
  })
})

describe('the direction marks (Talal, 4 November): symbols at their true directions, the qibla distinct, all named', () => {
  it('north a star, the other three one diamond, the qibla a brass mark; each with its accessible name', () => {
    const m = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/Marks.tsx'), 'utf8')
    expect(m).toMatch(/className="sky-mark is-n" role="img" aria-label=\{t\.points\.n\}/)
    expect(m).toMatch(/\(\['e', 's', 'w'\] as const\)\.map/)
    expect(m).toMatch(/className=\{`sky-qibla q-\$\{style\}`\} role="img" aria-label=\{t\.points\.q\}/)
    expect(m).not.toMatch(/sky-q-word/) // no word «القبلة» on the screen, only its accessible name
    // the qibla's name says what it shows: its direction
    expect(SKY_TEXT.ar.points.q).toBe('اتجاه القبلة')
    expect(SKY_TEXT.en.points.q).toBe('Qibla direction')
  })
})

describe('Android 10’s web view (Chrome 74, v9 device check): the sky’s timing never takes the page down', () => {
  it('performance.measure with options is only called inside a try (Chrome 74 throws on that form)', () => {
    const top = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/SkyTop.tsx'), 'utf8')
    expect(top).not.toMatch(/performance\.measure\?\.\(/)
    expect(top.match(/performance\.measure\(/g)).toHaveLength(1)
    expect(top).toMatch(/try \{\n    performance\.measure\(name, \{ start, end: performance\.now\(\) \}\)\n  \} catch/)
    expect(top).toContain("measure('sky-layers', t0)")
    expect(top).toContain("measure('sky-window', t0)")
  })
})

describe('the weather kept across a restart of the app (v9 device check): a cache in the web view, not Preferences', () => {
  it('weather.ts keeps its copy in cacheStorage only', () => {
    const src = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/weather.ts'), 'utf8')
    expect(src).toMatch(/import \{ cacheStorage \} from '\.\.\/\.\.\/\.\.\/storage\/device'/)
    expect(src).not.toMatch(/deviceStorage/)
    expect(src.match(/cacheStorage\.(get|set)Item\(WEATHER_KEY/g)).toHaveLength(2)
  })
  it('cacheStorage reads and writes the web view’s localStorage, and a failing storage is skipped, not thrown', async () => {
    const { cacheStorage } = await import('../../web/src/storage/device')
    const g = globalThis as { localStorage?: unknown }
    const was = g.localStorage
    try {
      const m = new Map<string, string>()
      g.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
      cacheStorage.setItem('sky-weather-cache.v1', '{"a":1}')
      expect(m.get('sky-weather-cache.v1')).toBe('{"a":1}')
      expect(cacheStorage.getItem('sky-weather-cache.v1')).toBe('{"a":1}')
      cacheStorage.removeItem('sky-weather-cache.v1')
      expect(cacheStorage.getItem('sky-weather-cache.v1')).toBeNull()
      g.localStorage = { getItem: () => { throw new Error('x') }, setItem: () => { throw new Error('full') }, removeItem: () => { throw new Error('x') } }
      expect(() => cacheStorage.setItem('k', 'v')).not.toThrow()
      expect(cacheStorage.getItem('k')).toBeNull()
      g.localStorage = undefined
      expect(cacheStorage.getItem('k')).toBeNull()
    } finally {
      g.localStorage = was
    }
  })
})

describe('«رمز القبلة» (Talal’s consolidated decision 1.2): B by default for everyone, A the person’s choice, kept on the device', () => {
  const marks = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/Marks.tsx'), 'utf8')
  const glyphs = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/QiblaGlyph.tsx'), 'utf8')
  const lookSrc = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/LookSettings.tsx'), 'utf8')
  it('the default is B; anything unknown or absent is B; A and B are read as they are', () => {
    expect(QIBLA_DEFAULT).toBe('B')
    expect(QIBLA_STYLES).toEqual(['B', 'A'])
    for (const x of [undefined, null, '', 'a', 'b', 'C', 1, {}]) expect(qiblaOf(x)).toBe('B')
    expect(qiblaOf('A')).toBe('A')
    expect(qiblaOf('B')).toBe('B')
  })
  it('kept with the settings: A is written, B (the default) is not; both directions survive a write and a read', () => {
    const base = { lang: 'ar' as const, fontSize: 'md' as const, simple: false, content: 'ar' }
    // a user who never chose: exactly the settings as before (no `qibla`, no `look`); «الأصلي» chosen is now written
    expect(toStored({ ...base, look: 'mihrab', qibla: 'B' })).toEqual(base)
    expect(toStored({ ...base, look: 'original', qibla: 'B' })).toEqual({ ...base, look: 'original' })
    expect(toStored({ ...base, look: 'maghribi', qibla: 'B' })).toEqual({ ...base, look: 'maghribi' })
    expect(toStored({ ...base, look: 'maghribi', qibla: 'A' })).toEqual({ ...base, look: 'maghribi', qibla: 'A' })
    // B → A → B, through the stored JSON as the app reads it back after a restart
    let stored = JSON.parse(JSON.stringify(toStored({ ...base, look: 'khalil', qibla: 'A' })))
    expect(qiblaOf(stored.qibla)).toBe('A')
    stored = JSON.parse(JSON.stringify(toStored({ ...base, look: 'khalil', qibla: qiblaOf(stored.qibla) === 'A' ? 'B' : 'A' })))
    expect(stored).not.toHaveProperty('qibla')
    expect(qiblaOf(stored.qibla)).toBe('B')
    // the choice survives a change to «السماء» and back
    expect(toStored({ ...base, look: 'sky', qibla: 'A' })).toEqual({ ...base, look: 'sky', qibla: 'A' })
    expect(toStored({ ...base, look: 'mihrab', qibla: 'A' })).toEqual({ ...base, qibla: 'A' })
  })
  it('settings.ts reads it through qiblaOf; App passes it to the sky; the sky draws what is chosen, not a device switch', () => {
    const src = fs.readFileSync(path.join(WEB, 'src/settings.ts'), 'utf8')
    expect(src).toMatch(/s\.qibla = qiblaOf\(stored\.qibla\)/)
    const app = fs.readFileSync(path.join(WEB, 'src/App.tsx'), 'utf8')
    expect(app).toMatch(/<SkyTop instrument=\{look\} qibla=\{qiblaOf\(settings\.qibla\)\} \/>/)
    const top = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/SkyTop.tsx'), 'utf8')
    expect(top).toMatch(/drawFrame\(gr, data, s, \{ qibla: !!place, style: qibla \}\)/)
    expect(top).toMatch(/style=\{qibla\} \/>/)
    for (const f of [marks, top]) expect(f).not.toMatch(/sky-qibla-variant|QIBLA_STYLE\b|qiblaStyle\(/)
    expect(marks).toMatch(/style = QIBLA_DEFAULT/)
  })
  it('the two glyphs are as drawn in f753ada4 (moved, not redrawn), and the settings preview uses the same ones', () => {
    // the drawings' own lines, as v8 approved them
    for (const line of [
      'export const BRASS = { light: \'#f6dc96\', body: \'#c89a45\', shade: \'#7a5520\', edge: \'#2e1c06\' }',
      '<path d="M-6.5-2.5-3-5.5H7V4.5L3.5 7.5H-6.5Z" fill="none" stroke={BRASS.light} strokeWidth="2.6" strokeLinejoin="round" />',
      '<path d="M-6.6-6.6H-2.2L0-10 2.2-6.6H6.6V6.6H-6.6Z" fill="none" stroke={BRASS.light} strokeWidth="2.8" strokeLinejoin="round" />',
      '<rect x="-6.6" y="-6.6" width="13.2" height="13.2" rx="1.2" fill={`url(#${id}-p)`} stroke={BRASS.edge} strokeWidth="1" />',
    ])
      expect(glyphs).toContain(line)
    expect(marks).toMatch(/import \{ BRASS, CubeA, SealB \} from '\.\/QiblaGlyph'/)
    expect(lookSrc).toMatch(/import \{ CubeA, SealB \} from '\.\/QiblaGlyph'/)
    // its own gradient ids, so the sheet over the sky never borrows the sky's
    expect(lookSrc).toContain('<CubeA id="qa-pick" />')
    expect(lookSrc).toContain('<SealB id="qb-pick" angle={0} />')
  })
  it('the picker: only on the looks that draw the qibla, a named radio group with a line on its purpose', () => {
    expect(drawsQibla('khalil')).toBe(true)
    expect(drawsQibla('maghribi')).toBe(true)
    expect(drawsQibla('sky')).toBe(true)
    expect(drawsQibla('zaman')).toBe(false)
    expect(drawsQibla('original')).toBe(false)
    expect(drawsQibla('drawn')).toBe(false)
    expect(lookSrc).toMatch(/onQibla && drawsQibla\(value\) && \(/)
    expect(lookSrc).toMatch(/role="radiogroup" aria-labelledby="set-qibla-mark" aria-describedby="set-qibla-hint"/)
    expect(lookSrc).toMatch(/<input type="radio" name="qibla-mark"/)
  })
  it('its words in the ten languages: short, the Arabic and Urdu with no Latin letter, the mark named for the direction', () => {
    const langs = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
    for (const l of langs) {
      const t = SKY_TEXT[l]
      for (const w of [t.qiblaMark, t.qiblaStyles.A, t.qiblaStyles.B]) expect(w.length, `${l} «${w}»`).toBeLessThanOrEqual(24)
      expect(t.qiblaStyles.A, l).not.toBe(t.qiblaStyles.B)
      expect(t.qiblaHint.length, l).toBeLessThanOrEqual(60)
      expect(t.points.q.length, l).toBeGreaterThan(3)
    }
    for (const l of ['ar', 'ur'] as const) for (const w of [SKY_TEXT[l].qiblaMark, SKY_TEXT[l].qiblaHint, SKY_TEXT[l].qiblaStyles.A, SKY_TEXT[l].qiblaStyles.B, SKY_TEXT[l].points.q]) expect(w).not.toMatch(/[A-Za-z]/)
    expect(SKY_TEXT.ar.qiblaStyles).toEqual({ A: 'المكعّب', B: 'اللوح' })
  })
  it('no default-path file loads the sky for it: the glyphs are plain SVG with no import', () => {
    expect(glyphs).not.toMatch(/^import /m)
  })
})

// add-on 0072-add141 §1: on Android 10 the temperature sat at the screen's edge with no band, because the Android build
// cut a calc() inside an inset shorthand at its spaces: the open bracket took every rule after it away (the temperature's,
// the rain's, the layers' groups). The sky's style sheets as that build writes them: every declaration closes its brackets.
describe('the sky’s style sheets in the Android build (WebView 74): nothing left open', () => {
  it('css74 of sky-top.css and look-settings.css: each declaration has balanced brackets, and the sky’s rules all stay', async () => {
    const { css74 } = await import('../../web/android-css74')
    for (const f of ['src/v2/home/sky/sky-top.css', 'src/v2/home/sky/look-settings.css']) {
      const src = fs.readFileSync(path.join(WEB, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      const out = css74(src)
      for (const decl of out.split(/[;{}]/)) {
        let depth = 0
        for (const c of decl) {
          depth += c === '(' ? 1 : c === ')' ? -1 : 0
          expect(depth, `${f}: «${decl.trim().slice(0, 80)}»`).toBeGreaterThanOrEqual(0)
        }
        expect(depth, `${f}: «${decl.trim().slice(0, 80)}»`).toBe(0)
      }
      // the temperature's rule and the last rule of the file come through
      if (f.endsWith('sky-top.css')) {
        expect(out).toMatch(/\.sky-temp\s*\{[^}]*right:\s*18px/)
        expect(out).toMatch(/\[dir=['"]?ltr['"]?\]\s*\.sky-temp\s*\{[^}]*left:\s*18px/)
        // the card's inset shorthand, with its calc(… env(…)), comes out by its four sides whole (the shared lowering)
        expect(out).toMatch(/\.sky-viewer \.sky-card\s*\{[^}]*top:auto;right:12px;bottom:calc\(12px \+ env\(safe-area-inset-bottom\)\);left:12px;inset:/)
        expect(out).toMatch(/\.sky-viewer-head\s*\{[^}]*top:calc\(10px \+ env\(safe-area-inset-top\)\);right:16px;bottom:auto;left:16px;inset:/)
      }
    }
  })
  it('the temperature is placed by physical sides (Chrome 74 has no inset-inline-start), the window and clouds with no CSS clip or mask at rest', () => {
    const css = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/sky-top.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(css).not.toMatch(/inset-inline|inset-block|margin-inline|padding-inline/)
    expect(css).not.toMatch(/mask-image/)
    const top = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/SkyTop.tsx'), 'utf8')
    expect(top).toMatch(/style=\{zoomed \? \{ clipPath: clip, WebkitClipPath: clip \} : undefined\}/)
    expect(top).toMatch(/keepInside\(g, outline\)/)
    expect(top).toMatch(/fadeEnds\(gf, /)
  })
  it('the rain falls only while it rains (no endless animation of an empty canvas), and stops when still or reduced', () => {
    const css = fs.readFileSync(path.join(WEB, 'src/v2/home/sky/sky-top.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const withAnim = [...css.matchAll(/([^{}]+)\{[^}]*animation:\s*sky-rain\b[^}]*\}/g)].map((m) => m[1].trim())
    expect(withAnim).toEqual(['.sky-top.wx-rain .sky-rain'])
    expect(css).toMatch(/\.sky-top\.is-still \.sky-rain\s*\{\s*animation:\s*none/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.sky-rain\s*\{\s*animation:\s*none !important/)
    // is-still comes after the rain's rule, so it wins at the same specificity
    expect(css.indexOf('.sky-top.is-still .sky-rain')).toBeGreaterThan(css.indexOf('.sky-top.wx-rain .sky-rain'))
  })
})

// ---- the pictures kept decoded (Android 10 memory, v11): only what the look on screen draws
import { SKY_IMAGES, skyImages, skyImagesFor, type SkyBundle } from '../../web/src/v2/home/sky/engine/load'
import { hadithLines } from './hadith-data'

describe('the sky decodes only the pictures its look draws', () => {
  it('the frame or rete, the hour’s clouds, and the hour’s sky or the cloudy one', () => {
    expect(skyImagesFor('khalil', 'night', 'clear', undefined)).toEqual(['rete-khalil', 'cloud-kl-night', 'cloud-rg-night'])
    expect(skyImagesFor('maghribi', 'day', 'partly', 'day')).toEqual(['rete-maghribi', 'cloud-kl-day', 'cloud-rg-day', 'sky-day'])
    expect(skyImagesFor('zaman', 'fajr', undefined, 'fajr')).toEqual(['zaman-ring', 'cloud-kl-day', 'cloud-rg-day', 'sky-fajr'])
    expect(skyImagesFor('khalil', 'maghrib', 'rain', 'maghrib')).toEqual(['rete-khalil', 'cloud-kl-night', 'cloud-rg-night', 'sky-cloudy'])
    expect(skyImagesFor('khalil', 'night', 'cloudy', undefined)).toEqual(['rete-khalil', 'cloud-kl-night', 'cloud-rg-night'])
  })
  it('every look’s photo is one of the files, and at most four of the eleven are decoded', () => {
    for (const time of ['night', 'fajr', 'day', 'maghrib'] as const)
      for (const ins of ['khalil', 'maghribi', 'zaman'] as const)
        for (const w of [undefined, 'clear', 'partly', 'cloudy', 'rain']) {
          const want = skyImagesFor(ins, time, w, LOOKS[SKY_DIRECTION][time].photo?.name)
          expect(want.every((n) => (SKY_IMAGES as readonly string[]).includes(n))).toBe(true)
          expect(want.length).toBeLessThanOrEqual(4)
        }
  })
  it('decodes what is missing and closes the rest, one call after another', async () => {
    const closed: string[] = []
    const g = globalThis as { createImageBitmap?: unknown }
    const had = g.createImageBitmap
    g.createImageBitmap = async (b: Blob) => ({ width: 1, height: 1, name: await b.text(), close() { closed.push(this.name) } })
    try {
      const d = { img: {}, files: Object.fromEntries(SKY_IMAGES.map((n) => [n, new Blob([n])])) } as unknown as SkyBundle
      const a = skyImages(d, ['rete-khalil', 'cloud-kl-night', 'cloud-rg-night'])
      const b = skyImages(d, ['rete-khalil', 'cloud-kl-day', 'cloud-rg-day', 'sky-day'])
      await a
      expect(Object.keys(d.img).sort()).toEqual(['cloud-kl-night', 'cloud-rg-night', 'rete-khalil'])
      const kept = d.img['rete-khalil']
      await b
      expect(Object.keys(d.img).sort()).toEqual(['cloud-kl-day', 'cloud-rg-day', 'rete-khalil', 'sky-day'])
      expect(d.img['rete-khalil']).toBe(kept)
      expect(closed.sort()).toEqual(['cloud-kl-night', 'cloud-rg-night'])
    } finally {
      g.createImageBitmap = had
    }
  })
})
