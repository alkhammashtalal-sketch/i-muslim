// «السماء» on the home, add-on 0072-add247 §2 (Talal on build 31: «فيه رعشة … الجبل كرتوني مموج … الخط حق الزخرفة
// مقصوص من الجوانب»): the scroll carried by the web view (no script moves the sky), the fades under the header, the real
// skyline from SRTM and its colours by the hour and the weather, the old wave kept, and the ornament band edge to edge.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { capOf, fadeOf } from '../../web/src/v2/home/sky/full/model'
import { HORIZON_BY_DAY, HORIZON_GAIN, drawsHorizon, horizonInk, horizonTop } from '../../web/src/v2/home/sky/engine/horizon'
import { ridge } from '../../web/src/v2/home/sky/engine/full'
import HORIZON from '../../web/src/v2/home/sky/engine/horizon-srtm.json'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const SKY = read('web/src/v2/home/sky/full/SkyFull.tsx')
const CSS = read('web/src/v2/home/sky/full/sky-full.css')

describe('§2.1 the scroll: the web view carries the sky', () => {
  it('the sky is portalled into the scrolling column, behind its content, and nothing writes a transform on scroll', () => {
    expect(SKY).toMatch(/closest\('\.scroll'\)/)
    expect(SKY).not.toMatch(/style\.transform\s*=\s*sc\.scrollTop/)
    expect(SKY).not.toMatch(/translate3d\(0, \$\{-sc\.scrollTop\}px/)
    expect(CSS).toMatch(/\.scroll > \.sf-back \{\n  position: absolute !important;\n  z-index: -1 !important;/)
    expect(CSS).toMatch(/\.scroll\.sf-under \{\n  margin-top: calc\(-1 \* var\(--sf-under, 0px\)\);\n  padding-top: calc\(var\(--sf-pad, 8px\) \+ var\(--sf-under, 0px\)\);/)
  })
  it('the scroll handler is passive, in requestAnimationFrame, and writes opacity alone (no layout read in it)', () => {
    const fx = SKY.slice(SKY.indexOf('const set = (el: HTMLElement'), SKY.indexOf("sc.addEventListener('scroll', on, { passive: true })"))
    expect(fx).toContain('requestAnimationFrame')
    expect(fx).not.toMatch(/getBoundingClientRect|offsetHeight|offsetTop|clientHeight|scrollHeight|getComputedStyle/)
    expect(fx).not.toMatch(/style\.(transform|top|height|width|left)\b/)
    expect(fx).toMatch(/el\.style\.opacity = v/)
  })
  it('a line fades as it slides under the header: whole while below it (at rest too), gone when its middle reaches it', () => {
    expect(fadeOf(0, 40)).toBe(1)
    expect(fadeOf(3, 40)).toBe(1)
    expect(fadeOf(200, 40)).toBe(1)
    expect(fadeOf(-20, 40)).toBe(0)
    expect(fadeOf(-100, 40)).toBe(0)
    expect(fadeOf(-10, 40)).toBeCloseTo(0.5, 5)
    for (let d = -40; d < 40; d++) expect(fadeOf(d + 1, 40)).toBeGreaterThanOrEqual(fadeOf(d, 40))
  })
  it('the cap behind the header comes in over 60 px as the sky’s foot passes it', () => {
    expect(capOf(-50)).toBe(0)
    expect(capOf(-200)).toBe(0)
    expect(capOf(10)).toBe(1)
    expect(capOf(-20)).toBeCloseTo(0.5, 5)
  })
  it('the header’s ink change keeps to 150 ms and none with reduced motion (CLAUDE.md §11)', () => {
    expect(CSS).toMatch(/transition: color 150ms ease, background-color 150ms ease, border-color 150ms ease;/)
    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\n  :root\[data-look-under\] \.topbar\.v2 \.v2-brand,[\s\S]*?transition: none;/)
  })
})

describe('§2.2 the real skyline (SRTM, public domain)', () => {
  it('the profile is the measured one: 481 points over 120°, three depth layers, its source and credit with it', () => {
    expect(HORIZON.far.length).toBe(481)
    expect(HORIZON.mid.length).toBe(481)
    expect(HORIZON.near.length).toBe(481)
    expect(HORIZON.source).toMatch(/SRTM/)
    expect(HORIZON.credit).toBe('SRTM data courtesy of the U.S. Geological Survey')
    // a real skyline is not a sum of three sines: its crest jumps by more than a smooth wave's step somewhere
    const steps = HORIZON.far.slice(1).map((v, i) => Math.abs(v - HORIZON.far[i]))
    expect(Math.max(...steps)).toBeGreaterThan(20)
    const csv = read('docs/COMPONENTS.csv')
    expect(csv).toMatch(/SRTM/)
  })
  it('it stands on the horizon at about the old ridge’s height, and never above 60 px', () => {
    for (const W of [375, 390, 430, 744, 820]) {
      let top = Infinity
      for (let x = 0; x <= W; x += 3) top = Math.min(top, horizonTop(W, 400, x))
      expect(400 - top).toBeGreaterThan(20)
      expect(400 - top).toBeLessThan(60)
    }
    expect(HORIZON_GAIN).toBe(3)
  })
  it('its colours follow the hour and the weather', () => {
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    expect(lum(horizonInk('night', null).near)).toBeLessThan(lum(horizonInk('day', null).near))
    expect(lum(horizonInk('maghrib', null).far)).toBeLessThan(lum(horizonInk('day', null).far))
    // the far range is lighter than the near hills (the air between)
    for (const t of ['night', 'fajr', 'day', 'asr', 'maghrib'] as const) expect(lum(horizonInk(t, null).far)).toBeGreaterThan(lum(horizonInk(t, null).near))
    // fog washes the far range nearly to the fog's own colour; rain darkens the day
    expect(lum(horizonInk('day', 'fog').far)).toBeGreaterThan(lum(horizonInk('day', null).far))
    expect(lum(horizonInk('day', 'rain').near)).toBeLessThan(lum(horizonInk('day', null).near))
    expect(horizonInk('asr', null).near).not.toEqual(horizonInk('day', null).near)
    for (const t of ['night', 'fajr', 'maghrib'] as const) expect(drawsHorizon(t)).toBe(true)
    // by day only with HORIZON_BY_DAY, off for 1.3.1 (coordinator, merge32): the locked 10:00 first screen unchanged
    for (const t of ['day', 'asr'] as const) expect(drawsHorizon(t)).toBe(HORIZON_BY_DAY)
    expect(HORIZON_BY_DAY).toBe(false)
  })
  it('the old wave is not removed (add222): ridge() stays, and the full sky viewer still draws it', () => {
    expect(ridge(400, 'hills').length).toBe(401)
    expect(read('web/src/v2/home/sky/viewer/draw.ts')).toMatch(/drawGround\(g, W, H, hz, 'hills'/)
    expect(SKY).toMatch(/drawHorizon\(g, W, H, hz, time, wx\)/)
  })
})

describe('§2.3 the ornament band edge to edge', () => {
  it('the band goes out past the head by the head’s inset from the column, both sides', () => {
    // add-on 0072-add254 §2: the height (16 px by default) fits whole half tiles to the width, drawn from the left edge,
    // its middle kept at 20 px down (worker/test/bands-0072-add254.test.ts)
    expect(CSS).toMatch(/inset: calc\(20px - var\(--band-h, 16px\) \/ 2\) calc\(-1 \* var\(--sf-bleed, 24px\)\) auto;\n  height: var\(--band-h, 16px\);\n  background: url\('\/art\/band\.webp'\) 0 0 \/ auto 100% repeat-x;/)
  })
})
