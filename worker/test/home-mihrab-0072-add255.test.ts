import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import GEO from '../../web/src/v2/home/mihrab/geometry.gen.json'
import { Arch, cartoucheD, crescentD, kaabaPolys, starPts } from '../../web/src/v2/home/mihrab/geo'
import { BOX, KINDS, U_ANCHOR, U_START, alt, labelsOf, nextOf, pathOf, phaseOf, prayerU, skyOf, sunOf, uOf, xy, type Times } from '../../web/src/v2/home/mihrab/sunpath'
import { arrowAngle, kaabaStateOf } from '../../web/src/v2/home/mihrab/kaaba-state'
import { createGem, type GemReading, type GemState } from '../../web/src/v2/home/sky/qibla-gem'
import { fitOf, FIT_MIN, wordFit } from '../../web/src/v2/home/mihrab/fit'
import { mihrabText, MIHRAB_KEYS } from '../../web/src/v2/home/mihrab/strings'
import SO_PACK from '../../web/src/i18n/packs/so.json'
import { registerPack } from '../../web/src/i18n/pack-core'

// add-on 0072-add255 §2 («السماء في المحراب», board HomeFinal2): the board's geometry ported as maths, the sun path in
// order B with its anchors and altitude, the golden Kaaba's three states, the text-in-frame rule.

// Riyadh, 20 November 2026 (the board's day): Fajr 4:51, sunrise 6:11, Dhuhr 11:39, Asr 2:44, Maghrib 5:05, Isha 6:35.
const at = (hm: string) => new Date(`2026-11-20T${hm}:00+03:00`)
const T: Times = { fajr: at('04:51'), sunrise: at('06:11'), dhuhr: at('11:39'), asr: at('14:44'), maghrib: at('17:05'), isha: at('18:35') }

describe('the board geometry, ported (gen3 Arch, star_pts, cartouche_d; gen7; gen8)', () => {
  it('the hero arch equals the board generator output (Arch(215, 316, 176, 134, 600, 6, 10))', () => {
    const A = new Arch(215, 316, 176, 134, 600, 6, 10)
    expect(A.cuspedD()).toBe(GEO.check.heroCusped)
    expect(A.cuspedD(false)).toBe(GEO.check.heroOpen)
    expect(A.offsetD(16)).toBe(GEO.check.heroOffset)
  })
  it('the Name niche equals the board (Arch(195, 178, 166, 46, 378, 6, 9, interior (195, 290)))', () => {
    const N = new Arch(195, 178, 166, 46, 378, 6, 9, [195, 290])
    expect(N.cuspedD()).toBe(GEO.check.nicheCusped)
    expect(N.offsetD(6, true)).toBe(GEO.check.nicheOffset)
  })
  it('the 8-point star, the cartouche and the Kaaba as the board writes them', () => {
    // the board's tile star (74 px) and the section band's cartouche for «الصلاة القادمة»
    expect(starPts(37, 37, 36).startsWith('37.00,1.00 47.54,11.54 62.46,11.54')).toBe(true)
    expect(cartoucheD(99, 7, 232, 36)).toBe('M121.3 7.0 L308.7 7.0 C321.0 7.0 323.2 25.0 331.0 25.0 C323.2 25.0 321.0 43.0 308.7 43.0 L121.3 43.0 C109.0 43.0 106.8 25.0 99.0 25.0 C106.8 25.0 109.0 7.0 121.3 7.0 Z')
    const k = kaabaPolys(38, 40.5, 0.92)
    expect(k.top).toBe('38.00,30.38 48.12,34.98 38.00,39.58 27.88,34.98')
  })
  it('the header crescent as the app icon: gen7.crescent_emblem flip=False, bulge on the left, open to the right (Talal 26 Nov 21:20)', () => {
    // gen7.crescent_emblem(386, 166, 19) and (388, 168, 12.5) with flip=False, as the generator writes them
    expect(crescentD(386, 166, 19, false)).toBe('M400.93 177.75 A19 19 0 1 1 389.33 147.29 A16.34 16.34 0 1 0 400.93 177.75 Z')
    expect(crescentD(388, 168, 12.5, false)).toBe('M397.82 175.73 A12.5 12.5 0 1 1 390.19 155.69 A10.75 10.75 0 1 0 397.82 175.73 Z')
    // both horn tips right of the centre: the opening faces the screen edge, never the page centre
    for (const [cx, cy, R] of [[386, 166, 19], [388, 168, 12.5]] as const) {
      const xs = [...crescentD(cx, cy, R, false).matchAll(/[MA][^MAZ]*?(-?\d+\.\d+) (-?\d+\.\d+)\s*(?=A|Z)/g)].map((m) => +m[1])
      expect(xs.length).toBe(3)
      for (const x of xs) expect(x).toBeGreaterThan(cx)
    }
    // every header in every look draws the crescent with flip=false (fixed side and shape, no flip toward the centre)
    const hero = readFileSync(resolve(import.meta.dirname, '../../web/src/v2/home/mihrab/Hero.tsx'), 'utf8')
    const calls = [...hero.matchAll(/crescentD\(([^)]*)\)/g)].map((m) => m[1])
    expect(calls.length).toBe(2)
    for (const c of calls) expect(c.trim().endsWith('false')).toBe(true)
  })
  it('the seeded parts are the board’s own (three ridges, the stars of three skies, the niche)', () => {
    expect(GEO.ridges).toHaveLength(3)
    expect(GEO.stars.fajr).toHaveLength(90)
    expect(GEO.stars.dusk).toHaveLength(25)
    expect(GEO.stars.night).toHaveLength(140)
    expect(GEO.nicheStars.length).toBeGreaterThan(50)
  })
})

describe('the sun path (§2.5): order B, the anchors, the altitude', () => {
  it('maps the five anchors exactly: Fajr .06, sunrise .14, Dhuhr .5, Maghrib .86, Isha .95', () => {
    expect(uOf(T, T.fajr)).toBeCloseTo(U_ANCHOR.fajr, 10)
    expect(uOf(T, T.sunrise)).toBeCloseTo(0.14, 10)
    expect(uOf(T, T.dhuhr)).toBeCloseTo(0.5, 10)
    expect(uOf(T, T.maghrib)).toBeCloseTo(0.86, 10)
    expect(uOf(T, T.isha)).toBeCloseTo(0.95, 10)
  })
  it('is piecewise-linear between anchors; Asr lands where its time falls', () => {
    const mid = new Date((T.dhuhr.getTime() + T.maghrib.getTime()) / 2)
    expect(uOf(T, mid)).toBeCloseTo(0.68, 10)
    const asr = prayerU(T, 'asr')
    expect(asr).toBeCloseTo(0.5 + (0.36 * (T.asr.getTime() - T.dhuhr.getTime())) / (T.maghrib.getTime() - T.dhuhr.getTime()), 10)
    expect(asr).toBeGreaterThan(0.5)
    expect(asr).toBeLessThan(0.86)
  })
  it('before Fajr runs back to the path start over the hour; after Isha holds at Isha', () => {
    expect(uOf(T, at('02:00'))).toBe(U_START)
    expect(uOf(T, new Date(T.fajr.getTime() - 1_800_000))).toBeCloseTo((U_START + 0.06) / 2, 10)
    expect(uOf(T, at('22:00'))).toBe(0.95)
  })
  it('alt(u) = sin(pi(u - .14)/.72): zero at sunrise and Maghrib, one at Dhuhr, Fajr and Isha below', () => {
    expect(alt(0.14)).toBeCloseTo(0, 10)
    expect(alt(0.86)).toBeCloseTo(0, 10)
    expect(alt(0.5)).toBeCloseTo(1, 10)
    expect(alt(0.06)).toBeLessThan(0)
    expect(alt(0.95)).toBeLessThan(0)
  })
  it('order B in every language: Fajr on the left, Isha the last point on the right (x grows with u)', () => {
    const xs = KINDS.map((k) => xy(prayerU(T, k))[0])
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1])
    expect(xy(0.06)[0]).toBeCloseTo(BOX.x0 + 0.06 * (BOX.x1 - BOX.x0), 10)
    // Fajr and Isha under the horizon line (y below hy)
    expect(xy(0.06)[1]).toBeGreaterThan(BOX.hy)
    expect(xy(0.95)[1]).toBeGreaterThan(BOX.hy)
  })
  it('the path runs Fajr to Isha in 120 steps (gen4 sp_path)', () => {
    const p = pathOf(0.06, 0.95)
    expect(p.d.split(' L')).toHaveLength(121)
    expect(p.d.startsWith(`M${xy(0.06)[0].toFixed(1)} ${xy(0.06)[1].toFixed(1)}`)).toBe(true)
    expect(p.length).toBeGreaterThan(300)
  })
  it('the sun: lit by day, a dim dot below the horizon, none after Isha', () => {
    expect(sunOf(T, at('12:00'))?.kind).toBe('sun')
    expect(sunOf(T, at('05:20'))?.kind).toBe('dim')
    expect(sunOf(T, at('17:40'))?.kind).toBe('dim')
    expect(sunOf(T, at('19:00'))).toBeNull()
  })
  it('labels as sunpath2 places them; the next prayer is marked', () => {
    const L = labelsOf(T, uOf(T, at('16:40')), 'maghrib', false)
    expect(L.map((l) => l.k)).toEqual(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'])
    expect(L.find((l) => l.k === 'fajr')!.anchor).toBe('start')
    expect(L.find((l) => l.k === 'isha')!.anchor).toBe('end')
    expect(L.find((l) => l.k === 'maghrib')!.next).toBe(true)
  })
  it('the next prayer and the five sky states and the day/night phase by the clock', () => {
    expect(nextOf(T, at('16:40'))).toBe('maghrib')
    expect(nextOf(T, at('20:00'))).toBe('fajr')
    expect(skyOf(T, at('02:00'))).toBe('night')
    expect(skyOf(T, at('04:30'))).toBe('fajr')
    expect(skyOf(T, at('13:00'))).toBe('noon')
    expect(skyOf(T, at('16:40'))).toBe('maghrib')
    expect(skyOf(T, at('17:30'))).toBe('dusk')
    expect(skyOf(T, at('19:00'))).toBe('night')
    expect(phaseOf(T, at('12:00'))).toBe('day')
    expect(phaseOf(T, at('17:30'))).toBe('night')
    expect(phaseOf(T, at('05:30'))).toBe('night')
  })
})

const st = (s: Partial<GemState>): GemState => ({ sensor: 'on', heading: 10, turn: 30, aligned: false, note: null, ...s })
describe('the golden Kaaba (§2.6): three states', () => {
  it('active with a heading and good accuracy; facing when aligned; off otherwise', () => {
    expect(kaabaStateOf(st({}), true)).toBe('active')
    expect(kaabaStateOf(st({ turn: 1, aligned: true }), true)).toBe('facing')
    expect(kaabaStateOf(st({}), false)).toBe('off') // no place: no permission
    expect(kaabaStateOf(st({ sensor: 'none', heading: null, turn: null }), true)).toBe('off')
    expect(kaabaStateOf(st({ sensor: 'idle', heading: null, turn: null }), true)).toBe('off')
    expect(kaabaStateOf(st({ sensor: 'off', heading: null, turn: null }), true)).toBe('off')
    expect(kaabaStateOf(st({ note: 'calibrate' }), true)).toBe('off')
    expect(kaabaStateOf(st({ note: 'metal' }), true)).toBe('off')
    expect(kaabaStateOf(st({ note: 'location' }), true)).toBe('off')
    expect(kaabaStateOf(st({ note: 'flat' }), true)).toBe('active')
  })
  it('the arrow: the turn (bearing − heading) when active, on top when facing, none when off', () => {
    expect(arrowAngle('active', st({ turn: -32 }))).toBe(-32)
    expect(arrowAngle('facing', st({ turn: 2 }))).toBe(0)
    expect(arrowAngle('off', st({}))).toBeNull()
  })
  it('runs through the Qibla page’s own compass (createGem): smoothing and the ±3° threshold', async () => {
    let push: ((r: GemReading) => void) | null = null
    const states: GemState[] = []
    const gem = createGem({ bearing: () => 244, source: async (on) => ((push = on), () => undefined), haptic: () => undefined, onState: (s) => states.push(s), setTimer: () => 0, clearTimer: () => undefined })
    gem.setActive(true)
    await Promise.resolve()
    await Promise.resolve()
    push!({ heading: 200 })
    expect(kaabaStateOf(gem.state(), true)).toBe('active')
    for (let i = 0; i < 40; i++) push!({ heading: 244 })
    expect(kaabaStateOf(gem.state(), true)).toBe('facing')
    gem.setActive(false)
    expect(kaabaStateOf(gem.state(), true)).toBe('off')
    expect(gem.running()).toBe(false)
  })
})

describe('the text-in-frame rule (§5)', () => {
  it('fits, shrinks to 85 % at least, then wraps; never under the minimum', () => {
    expect(fitOf(100, 120)).toEqual({ scale: 1, wrap: false })
    expect(fitOf(100, 90)).toEqual({ scale: 0.9, wrap: false })
    const f = fitOf(200, 100)
    expect(f.scale).toBe(FIT_MIN)
    expect(f.wrap).toBe(true)
  })
  it('a wrapped text whose longest word is still wider than its frame is as large as the frame holds it («20 minutes» at 200 % on a phone of 320)', () => {
    // measured: 271 px at 85 % in 240
    expect(wordFit(FIT_MIN, 271, 240)).toBe(0.752)
    expect((271 / FIT_MIN) * wordFit(FIT_MIN, 271, 240)).toBeLessThanOrEqual(240)
    // inside its frame already, or with no room measured yet: as it was
    expect(wordFit(FIT_MIN, 240, 240)).toBe(FIT_MIN)
    expect(wordFit(FIT_MIN, 271, 0)).toBe(FIT_MIN)
  })
})

describe('the new lines: Arabic and English by hand, the eight and the 22 packs translated (so yo ha am ku ps ml by Opus, stage E2)', () => {
  it('has every key in both', () => {
    expect(MIHRAB_KEYS).toEqual(['lookName', 'facing', 'tapToEnable', 'qiblaDeg', 'ariaActive', 'ariaFacing', 'ariaOff'])
    expect(mihrabText('ar').facing).toBe('أنت مستقبل القبلة')
    expect(mihrabText('ar').tapToEnable).toBe('اضغط لترى اتجاه القبلة')
    expect(mihrabText('fr').facing).not.toBe(mihrabText('en').facing)
    // a later language's lines live in its pack (web/src/i18n/packs/so.json), registered as the app does on choosing it
    registerPack('so', SO_PACK as never)
    expect(mihrabText('so').facing).not.toBe(mihrabText('en').facing)
  })
})
