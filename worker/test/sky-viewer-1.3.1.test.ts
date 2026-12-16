// The full sky viewer (release 1.3.1, add-on 0072-add236 §4): the engine's pure part, the look, its strings.
import { Body, Equator, Observer } from '../../web/node_modules/astronomy-engine'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'
import { SKY_TEXT } from '../../web/src/v2/home/sky/strings'
import { PLANETS, bodies, horizontal, lstDeg, precessor, planets } from '../../web/src/v2/home/sky/engine/astro'
import { joinComma, planetCard } from '../../web/src/v2/home/sky/info'
import { COMPASS8, FOV_MAX, FOV_MIN, compass8, dayness, dragBy, offsetClamp, pickLabels, projectViewer, trackFrac, trackOffset, viewClamp, viewOpening, viewerSky, viewerTime, viewerXY, zoomBy, type ViewState } from '../../web/src/v2/home/sky/engine/viewer'

const MAKKAH = { lat: 21.4225, lng: 39.8262 }
const AT = new Date('2026-11-21T20:30:00Z')

describe('planets (astronomy-engine)', () => {
  it('the five, in order, at the engine’s own place', () => {
    const p = planets(AT, MAKKAH)
    expect(p.map((x) => x.id)).toEqual([...PLANETS])
    const obs = new Observer(MAKKAH.lat, MAKKAH.lng, 0)
    const j = Equator(Body.Jupiter, AT, obs, true, true)
    const pj = p.find((x) => x.id === 'jupiter')!
    expect(pj.ra).toBeCloseTo(j.ra * 15, 6)
    expect(pj.dec).toBeCloseTo(j.dec, 6)
    const h = horizontal(lstDeg(AT, MAKKAH.lng) - pj.ra, pj.dec, MAKKAH.lat)
    expect(pj.alt).toBeCloseTo(h.alt, 6)
    expect(pj.az).toBeCloseTo(h.az, 6)
  })
  it('visual magnitudes are sane (Venus the brightest, Saturn faint)', () => {
    const p = Object.fromEntries(planets(AT, MAKKAH).map((x) => [x.id, x.mag]))
    expect(p.venus).toBeLessThan(-3)
    for (const m of Object.values(p)) expect(m).toBeLessThan(3)
    expect(p.venus).toBeLessThan(p.saturn)
  })
})

describe('the view state and its projection', () => {
  const W = 390, H = 700
  const s: ViewState = { az: 200, alt: 30, fov: 80 }
  const v = projectViewer(s, W, H, 1, lstDeg(AT, MAKKAH.lng), MAKKAH.lat, precessor(AT))
  it('the middle of the screen is the view’s centre', () => {
    const [x, y] = viewerXY(v, 30, 200)
    expect(x).toBeCloseTo(W / 2, 6)
    expect(y).toBeCloseTo(H / 2, 6)
  })
  it('the field of view spans the screen’s width along the horizon', () => {
    const [x0] = viewerXY(v, 30, 200 - 40), [x1] = viewerXY(v, 30, 200 + 40)
    expect(Math.abs(x1 - x0)).toBeCloseTo(W, 5)
  })
  it('round trip: screen → sky → screen, in both reading directions', () => {
    for (const east of [1, -1] as const) {
      const vv = projectViewer(s, W, H, east, 10, MAKKAH.lat, precessor(AT))
      for (const [x, y] of [[40, 90], [200, 350], [350, 600], [10, 690]]) {
        const { alt, az } = viewerSky(vv, x, y)
        const [x2, y2] = viewerXY(vv, alt, az)
        expect(x2).toBeCloseTo(x, 6)
        expect(y2).toBeCloseTo(y, 6)
      }
    }
  })
  it('a drag keeps the sky under the finger (azimuth and height)', () => {
    for (const east of [1, -1] as const) {
      const a = projectViewer(s, W, H, east, 10, MAKKAH.lat, precessor(AT))
      const p = viewerSky(a, 150, 300)
      const s2 = dragBy(s, 60, -45, W, east)
      const b = projectViewer(s2, W, H, east, 10, MAKKAH.lat, precessor(AT))
      const [x, y] = viewerXY(b, p.alt, p.az)
      expect(x).toBeCloseTo(210, 4)
      expect(y).toBeCloseTo(255, 4)
    }
  })
  it('bounds: zoom 12–100°, height −12° to the zenith, azimuth wraps', () => {
    expect(zoomBy({ az: 0, alt: 0, fov: 100 }, 0.1).fov).toBe(FOV_MAX)
    expect(zoomBy({ az: 0, alt: 0, fov: 20 }, 10).fov).toBe(FOV_MIN)
    expect(viewClamp({ az: -10, alt: 200, fov: 50 })).toEqual({ az: 350, alt: 90, fov: 50 })
    expect(viewClamp({ az: 370, alt: -50, fov: 50 }).alt).toBe(-12)
    expect(viewOpening(21).az).toBe(180)
    expect(viewOpening(-30).az).toBe(0)
  })
  it('the heading chip’s eight directions', () => {
    expect(compass8(0)).toBe('n'); expect(compass8(359)).toBe('n'); expect(compass8(180)).toBe('s'); expect(compass8(259)).toBe('w'); expect(COMPASS8).toHaveLength(8)
  })
})

describe('the viewer’s clock', () => {
  it('now plus minutes; the track covers 24 h around the centre; a round trip', () => {
    expect(viewerTime(AT.getTime(), 90).getTime() - AT.getTime()).toBe(90 * 60_000)
    expect(trackFrac(0, 0)).toBe(0.5)
    expect(trackFrac(-720, 0)).toBe(0)
    expect(trackFrac(5000, 0)).toBe(1)
    for (const m of [-700, -60, 0, 240, 719]) expect(trackOffset(trackFrac(m, 0), 0)).toBeCloseTo(m, -1)
    expect(offsetClamp(1e9)).toBe(400 * 1440)
  })
  it('the day state follows the Sun: night under −12°, day from 0°', () => {
    expect(dayness(-30)).toBe(0); expect(dayness(0)).toBe(1); expect(dayness(30)).toBe(1); expect(dayness(-6)).toBeCloseTo(0.5, 6)
    const noon = bodies(new Date('2026-11-21T09:00:00Z'), MAKKAH).sun.alt, mid = bodies(new Date('2026-11-21T20:30:00Z'), MAKKAH).sun.alt
    expect(dayness(noon)).toBe(1); expect(dayness(mid)).toBe(0)
  })
})

describe('the label picker', () => {
  const box = { x: 0, y: 0, w: 390, h: 700 }
  it('planets first, no overlap, none on an avoid zone or outside the box', () => {
    const c = [
      { id: 'star-a', x: 100, y: 100, w: 60, h: 18, rank: 5 },
      { id: 'planet', x: 110, y: 104, w: 60, h: 18, rank: 0 },
      { id: 'near-edge', x: 370, y: 300, w: 60, h: 18, rank: 1 },
      { id: 'on-chip', x: 20, y: 20, w: 60, h: 18, rank: 2 },
      { id: 'free', x: 200, y: 400, w: 60, h: 18, rank: 3 },
    ]
    const got = pickLabels(c, box, [{ x: 0, y: 0, w: 120, h: 60 }]).map((x) => x.id)
    expect(got).toEqual(['planet', 'free'])
  })
})

describe('the viewer’s strings in the 32 languages (the existing strings.ts + packs pattern)', () => {
  const ROOT = path.resolve(import.meta.dirname, '../..')
  const KEYS = ['facing', 'hint', 'zoomIn', 'zoomOut', 'planet', 'direction', 'aboveHorizon', 'sun', 'now', 'prevDay', 'nextDay', 'hourStep', 'tz', 'timeLabel']
  const TABLE = 'web/src/v2/home/sky/strings.ts#SKY_TEXT'
  it('the ten base languages carry names.viewer and every key of v', () => {
    for (const code of BASE_LANGS) {
      const t = SKY_TEXT[code]
      expect(t.names.viewer, code).toBeTruthy()
      for (const k of KEYS) expect((t.v as Record<string, string>)[k], `${code}.${k}`).toBeTruthy()
      for (const ph of ['{dir}', '{deg}']) expect(t.v.facing, code).toContain(ph)
      expect(t.v.aboveHorizon, code).toContain('{n}')
      expect(t.v.hourStep, code).toContain('{n}')
      expect(t.v.tz, code).toContain('{place}')
    }
  })
  it('the 22 packs carry the same, with the same placeholders, and names.viewer its own name «النجوم» (Talal 16 December)', () => {
    for (const code of PACK_LANGS) {
      const t = JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`), 'utf8'))[TABLE] as Record<string, string>
      // talal-1216-review.md §3: the look is «النجوم» now; the button that opens it keeps «السماء كلها»
      expect(t['names.viewer'], code).toBeTruthy()
      expect(t['names.viewer'], code).not.toBe(t.wholeSky)
      for (const k of KEYS) expect(t['v.' + k], `${code}.${k}`).toBeTruthy()
      for (const ph of ['{dir}', '{deg}']) expect(t['v.facing'], code).toContain(ph)
      expect(t['v.aboveHorizon'], code).toContain('{n}')
      expect(t['v.hourStep'], code).toContain('{n}')
      expect(t['v.tz'], code).toContain('{place}')
    }
  })
})

describe('planetCard joins direction and altitude with the language’s own comma (decision 276)', () => {
  const p = { id: 'jupiter' as const, ra: 0, dec: 0, alt: 30, az: 225, mag: -2 }
  const value = (lang: string) => planetCard(p, lang as never).rows[1].value
  it('«، » in the Arabic-script languages, «, » elsewhere, never the other', () => {
    for (const l of ['ar', 'ur', 'fa', 'ps', 'ku']) expect(joinComma(l), l).toBe('، ')
    for (const l of ['en', 'fr', 'tr', 'id', 'hi', 'bn', 'zh', 'ha', 'am']) expect(joinComma(l), l).toBe(', ')
    for (const l of ['ar', 'ur']) expect(value(l), l).toContain('، ')
    for (const l of ['en', 'fr', 'tr', 'id', 'ms', 'es', 'hi', 'bn']) {
      expect(value(l), l).not.toContain('،')
      expect(value(l), l).toContain(', ')
    }
  })
  it('below the horizon, the direction alone', () => {
    expect(planetCard({ ...p, alt: -5 }, 'en').rows[1].value).not.toMatch(/[،,]/)
  })
})
