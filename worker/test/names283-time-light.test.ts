// Add-on 0072-add283 (Talal 4 Dec 11:06; CLAUDE.md §8 «ضوء الوقت»): «هو الله» in the app carries the light of its time
// as the iOS widget does. Checked here, without a browser (the page itself: web/e2e/names283-time-light.spec.ts):
// - the state is the widget's: the home's clock (adhan's currentPrayer on the day object, day-clock.ts) and the
//   widget's timeline (widget-data.ts skyOfDay, read as NameNow.sky reads it) agree at each of the six times;
// - the sky's layers are SkyLight's (web/ios/App/MuslimWidgets/NameViews.swift), read from the Swift source: the same
//   colours and strengths, radii, places (the east at the reading's start) and blends, Maghrib's dusk on SkyLight's own
//   line for the box's real size;
// - the paper's are the approved board's (relay/w1/0072-review-queue/watch282/premium.py `plight`), mirrored by the
//   same east rule; the night page is the sky;
// - nothing moves (no transition or animation on any layer), and the layers carry no text of their own.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { dayObject, timesOf, ymdIn } from '../../web/src/daily/prayer'
import { skyStateOf } from '../../web/src/v2/home/sky-state'
import { LIGHTS, lightOf, linearBetween, skyLightLayers, type Light } from '../../web/src/v2/daily/names/time-light'
import { PAGE_BOARD, PAGE_STAR_SEED, paperLightLayers } from '../../web/src/v2/daily/names/paper-light'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())
const { skyOfDay } = await import('../../web/src/native/widget-data')
const { pageLayers, SKY_GROUND } = await import('../../web/src/v2/daily/names/TimeLayers')

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh' }
// The sky shots' times (web/scripts/sky-sim-shots.sh), Riyadh 22 October 2026.
const TIMES: Record<Light, string> = { fajr: '05:05', morning: '08:00', dhuhr: '12:15', asr: '15:45', maghrib: '17:40', night: '21:30' }
const at = (hhmm: string) => new Date(`2026-10-22T${hhmm}:00+03:00`)

/** rgba(r, g, b, a) of a CSS string, the clear stops left out. */
const rgbas = (css: string) =>
  [...css.matchAll(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/g)].map((m) => m.slice(1).map(Number)).filter((c) => c[3] > 0)

/** SkyLight's case `state` (moved unchanged from NameViews.swift to Shared/SkyArt.swift for the watch, add-on 0072-add282): its colours (r, g, b, a) in order, its radii, and its screen layers. */
function swiftCase(state: string) {
  const src = read('web/ios/App/Shared/SkyArt.swift')
  const body = src.slice(src.indexOf('struct SkyLight: View'), src.indexOf('/// The ground of the name'))
  const start = state === 'night' ? body.indexOf('default:') : body.indexOf(`case "${state}":`)
  const rest = body.slice(start + 5)
  const end = rest.search(/case "|default:|\n\s*}\n\s*}/)
  const block = rest.slice(0, end < 0 ? undefined : end)
  const colors: number[][] = []
  for (const m of block.matchAll(/Color\(red: (\d+) \/ 255, green: (\d+) \/ 255, blue: (\d+) \/ 255\)\.opacity\(([\d.]+)\)|(?:Color\(hex: 0x|SkyArt\.hex\(0x)([0-9a-f]{6}), (?:alpha: )?([\d.]+)\)/g)) {
    if (m[1]) colors.push([+m[1], +m[2], +m[3], +m[4]])
    else {
      const h = parseInt(m[5], 16)
      colors.push([h >> 16, (h >> 8) & 255, h & 255, +m[6]])
    }
  }
  const radii = [...block.matchAll(/endRadius: (\d+) \* s/g)].map((m) => +m[1])
  const screens = (block.match(/\.blendMode\(\.screen\)/g) ?? []).length
  return { colors, radii, screens }
}

describe('the state: the widget’s, from the prayer engine (add-on 0072-add283)', () => {
  const day = dayObject(RIYADH, ymdIn(at('12:00'), 'Asia/Riyadh'), { method: 'UmmAlQura' })
  const timeline = skyOfDay(Date.parse('2026-10-22T00:00:00+03:00'), timesOf(day))
  // NameViews.swift NameNow.sky: the last of the day's moments at or before now, the night without one
  const widgetSky = (now: Date) => timeline.filter((x) => x.at <= now.getTime()).at(-1)?.state ?? 'night'
  for (const light of LIGHTS)
    it(`${light} at ${TIMES[light]} in Riyadh: the page's clock and the widget's timeline agree`, () => {
      const now = at(TIMES[light])
      const page = lightOf(skyStateOf(day.pt, now))
      expect(page).toBe(light)
      expect(lightOf(widgetSky(now))).toBe(light)
    })
  it('no state (a polar day, no place): the night, as NameNow.sky', () => {
    expect(lightOf(null)).toBe('night')
    expect(lightOf(undefined)).toBe('night')
  })
})

describe('the sky’s layers are SkyLight’s (NameViews.swift)', () => {
  for (const light of LIGHTS)
    it(`${light}: the same colours, strengths, radii and blends`, () => {
      const want = swiftCase(light)
      for (const rtl of [true, false]) {
        const layers = skyLightLayers(light, 1, rtl, { w: 380, h: 176 })
        expect(layers.flatMap((l) => rgbas(l.background))).toEqual(want.colors)
        expect(layers.flatMap((l) => [...l.background.matchAll(/circle ([\d.]+)px/g)].map((m) => +m[1]))).toEqual(want.radii)
        expect(layers.filter((l) => l.blend === 'screen').length).toBe(want.screens)
        // the board's scale: the radii grow with the box
        expect(skyLightLayers(light, 2, rtl).flatMap((l) => [...l.background.matchAll(/circle ([\d.]+)px/g)].map((m) => +m[1]))).toEqual(want.radii.map((r) => 2 * r))
      }
    })
  it('the places: the east is the reading’s start (right in Arabic, left otherwise), as SkyLight’s `direction`', () => {
    const at = (light: Light, rtl: boolean) => skyLightLayers(light, 1, rtl).flatMap((l) => [...l.background.matchAll(/ at ([\d.]+)% ([\d.]+)%/g)].map((m) => [+m[1], +m[2]]))
    expect(at('morning', true)).toEqual([[90, 30]])
    expect(at('morning', false)).toEqual([[10, 30]])
    expect(at('dhuhr', true)).toEqual([[50, 0]])
    expect(at('asr', true)).toEqual([[7.5, 78]])
    expect(at('asr', false)).toEqual([[92.5, 78]])
    expect(at('maghrib', true)).toEqual([[0, 95]])
    expect(at('maghrib', false)).toEqual([[100, 95]])
    // Fajr's band from the foot (SwiftUI .bottom → .top) and the night's from the zenith
    expect(skyLightLayers('fajr', 1, true)[0].background).toMatch(/^linear-gradient\(0deg, .* 0%, .* 35%, .* 60%\)$/)
    expect(skyLightLayers('night', 1, true)[0].background).toMatch(/^linear-gradient\(180deg, .* 0%, .* 100%\)$/)
  })
  it('Maghrib’s dusk runs on SkyLight’s line, from (east, 0) to (west, 0.6) of the box’s own size', () => {
    // a square: the diagonal from the top right to the bottom left is CSS's 225deg, corner to corner
    expect(linearBetween({ w: 100, h: 100 }, [1, 0], [0, 1], ['a', 'b'])).toBe('linear-gradient(225deg, a 0%, b 100%)')
    expect(linearBetween({ w: 300, h: 100 }, [0.5, 0], [0.5, 1], ['a', 'b'])).toBe('linear-gradient(180deg, a 0%, b 100%)')
    // the header's box: the stops where SwiftUI's two points fall on CSS's gradient line
    const w = 358
    const h = 330
    const css = skyLightLayers('maghrib', w / 380, true, { w, h })[1].background
    const m = css.match(/^linear-gradient\(([\d.]+)deg, rgba\(10, 22, 64, 0\.35\) ([-\d.]+)%, rgba\(10, 22, 64, 0\) ([-\d.]+)%\)$/)!
    expect(m).not.toBeNull()
    const th = (+m[1] * Math.PI) / 180
    const u = [Math.sin(th), -Math.cos(th)]
    const L = Math.abs(w * Math.sin(th)) + Math.abs(h * Math.cos(th))
    const S = [w / 2 - (u[0] * L) / 2, h / 2 - (u[1] * L) / 2]
    const t = (p: number[]) => (((p[0] - S[0]) * u[0] + (p[1] - S[1]) * u[1]) / L) * 100
    expect(t([w, 0])).toBeCloseTo(+m[2], 1)
    expect(t([0, 0.6 * h])).toBeCloseTo(+m[3], 1)
    // and the line points from the east (right) down to the west
    expect(u[0]).toBeLessThan(0)
    expect(u[1]).toBeGreaterThan(0)
  })
})

describe('the paper’s light is the approved board’s (premium.py plight), the night page the sky', () => {
  // premium.py plight, on the board's 328-px page with the east on the left (build2.py): colour, strength, blend,
  // radius and place of each layer.
  const BOARD: Record<Light, { rgba: number[][]; blend: string[]; r: number[]; at: number[][] }> = {
    fajr: { rgba: [[150, 170, 222, 0.36]], blend: ['multiply'], r: [], at: [] },
    morning: { rgba: [[255, 240, 205, 0.8], [196, 176, 140, 0.25]], blend: ['screen', 'multiply'], r: [260, 300], at: [[12, 16], [100, 100]] },
    dhuhr: { rgba: [], blend: [], r: [], at: [] },
    asr: { rgba: [[236, 160, 80, 0.42]], blend: ['multiply'], r: [300], at: [[94, 88]] },
    maghrib: { rgba: [[214, 98, 74, 0.42], [150, 80, 140, 0.18]], blend: ['multiply'], r: [340], at: [[100, 100]] },
    night: { rgba: [], blend: [], r: [], at: [] },
  }
  for (const light of LIGHTS)
    it(`${light}`, () => {
      const b = BOARD[light]
      for (const rtl of [false, true]) {
        const layers = paperLightLayers(light, 1, rtl)
        expect(layers.flatMap((l) => rgbas(l.background))).toEqual(b.rgba)
        expect(layers.map((l) => l.blend)).toEqual(b.blend)
        expect(layers.flatMap((l) => [...l.background.matchAll(/circle ([\d.]+)px/g)].map((m) => +m[1]))).toEqual(b.r)
        // left to right as the board; right to left mirrored (the east at the reading's start)
        expect(layers.flatMap((l) => [...l.background.matchAll(/ at ([\d.]+)% ([\d.]+)%/g)].map((m) => [+m[1], +m[2]]))).toEqual(b.at.map(([x, y]) => [rtl ? Math.round((100 - x) * 100) / 100 : x, y]))
        // a page twice the board's width: twice the radii
        expect(paperLightLayers(light, 2, rtl).flatMap((l) => [...l.background.matchAll(/circle ([\d.]+)px/g)].map((m) => +m[1]))).toEqual(b.r.map((r) => 2 * r))
      }
    })
  it('the board’s page is 328 wide; by night the page is the sky (the lapis, SkyLight’s night)', () => {
    expect(PAGE_BOARD).toBe(328)
    expect(pageLayers('night', 1, true, true)).toEqual([SKY_GROUND, ...skyLightLayers('night', 1, true)])
    expect(pageLayers('night', 1, true, false)).toEqual(skyLightLayers('night', 1, true))
    expect(SKY_GROUND.background).toContain("url('/art/sky-lapis.png') center / cover no-repeat")
    expect(pageLayers('asr', 1.1, true, true)).toEqual(paperLightLayers('asr', 1.1, true))
  })
})

describe('nothing moves, no text is touched, and the first screen does not grow', () => {
  const css = read('web/src/v2/daily/names/time-light.css')
  const rules = (c: string) => c.replace(/\/\*[\s\S]*?\*\//g, '')
  it('no transition or animation on the light’s layers or rules (so none with reduced motion either)', () => {
    expect(css).toContain('.tl-pl.is-sticky')
    expect(css).toContain(".wc-page[data-light='night']")
    expect(rules(css)).not.toMatch(/transition|animation|@keyframes/)
  })
  it('the layers are decoration only: hidden from screen readers, no text of their own', () => {
    const tsx = read('web/src/v2/daily/names/TimeLayers.tsx')
    expect(tsx.match(/aria-hidden="true"/g)?.length).toBeGreaterThanOrEqual(3)
    // no Arabic or other words written into the layers
    expect(tsx.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '').replace(/«[^»]*»/g, '')).not.toMatch(/[؀-ۿ]/)
    // every layer is a CSS gradient, a colour or the sky's picture: nothing else
    for (const light of LIGHTS)
      for (const l of [...skyLightLayers(light, 1, true), ...paperLightLayers(light, 1, true), SKY_GROUND])
        expect(l.background).toMatch(/^(linear-gradient|radial-gradient|rgba\(|#0f1f45 url\('\/art\/sky-lapis\.png'\))/)
    expect(PAGE_STAR_SEED).toBe(6)
  })
  it('read after the first screen: the pages draw the layers through lazy() and the warm-up reads them ahead', () => {
    const lazyFile = read('web/src/v2/daily/names/time-layers-lazy.tsx')
    expect(lazyFile).toContain("lazy(() => import('./TimeLayers'))")
    expect(lazyFile).toMatch(/^import type Layer from '\.\/TimeLayers'$/m)
    for (const f of ['NameCard.tsx', 'NameWCard.tsx']) {
      const src = read(`web/src/v2/daily/names/${f}`)
      expect(src).toContain("from './time-layers-lazy'")
      expect(src).not.toMatch(/from '\.\/TimeLayers'|from '\.\/paper-light'|time-light\.css/)
    }
    expect(read('web/src/lazy-screens.tsx')).toContain("import('./v2/daily/names/TimeLayers')")
  })
})
