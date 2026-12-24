// No mark in the app is a cross, or read as one (the council's art critic, 24 December 2026: «زيارة القبور» was drawn as a
// tombstone with one on it, in the app since 14 October). The icons are read as they are written, every stroke of every path,
// here and in Android's drawables made from them; the drawn shapes (the sky's stars, the small star of the headings and the
// widgets, the widgets' frame round the shamsa, the card's field of stars) by the numbers that part them from one.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { starPath } from '../../web/src/v2/daily/names/sky-stars'

const ROOT = path.resolve(__dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const walk = (dir: string, take: (f: string) => boolean): string[] =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`, take) : take(e.name) ? [`${dir}/${e.name}`] : []))

type P = [number, number]
type Seg = [P, P]
/** The straight strokes of a path (M L H V Z, absolute and relative); a curve only moves the point. */
function strokes(d: string): Seg[] {
  const out: Seg[] = []
  let at: P = [0, 0]
  let from: P = [0, 0]
  const SIZE: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }
  for (const m of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const k = m[1].toLowerCase()
    const rel = m[1] === k
    // an arc's two flags may stand against the number after them («0 0 1 10 0», «0 01.5»)
    const n = k === 'a'
      ? [...m[2].matchAll(/\s*,?\s*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)[\s,]*([01])[\s,]*([01])[\s,]*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)/g)].flatMap((x) => x.slice(1, 8).map(Number))
      : (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
    if (k === 'z') {
      out.push([at, from])
      at = from
      continue
    }
    const w = SIZE[k]
    for (let i = 0; i + w <= n.length; i += w) {
      const v = n.slice(i, i + w)
      const to: P = k === 'h' ? [rel ? at[0] + v[0] : v[0], at[1]] : k === 'v' ? [at[0], rel ? at[1] + v[0] : v[0]] : [rel ? at[0] + v[w - 2] : v[w - 2], rel ? at[1] + v[w - 1] : v[w - 1]]
      if (k === 'm' && i === 0) from = to
      else if (k === 'l' || k === 'h' || k === 'v' || k === 'm') out.push([at, to])
      at = to
    }
  }
  return out
}
/** Two strokes, one upright and one level, that cross inside both: a cross or a plus. */
function crosses(all: Seg[]): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.01
  const up = all.filter(([a, b]) => near(a[0], b[0]) && !near(a[1], b[1]))
  const level = all.filter(([a, b]) => near(a[1], b[1]) && !near(a[0], b[0]))
  return up.some(([a, b]) => level.some(([c, d]) => a[0] > Math.min(c[0], d[0]) + 0.2 && a[0] < Math.max(c[0], d[0]) - 0.2 && c[1] > Math.min(a[1], b[1]) + 0.2 && c[1] < Math.max(a[1], b[1]) - 0.2))
}

describe('no mark of the app is a cross', () => {
  it('the reader of strokes sees one where there is one, and only there', () => {
    expect(crosses(strokes('M5 20h14M12 9.5v4M10 11.5h4'))).toBe(true)
    expect(crosses(strokes('M12 5v14M5 12h14'))).toBe(true)
    expect(crosses([...strokes('M7 20V9a5 5 0 0 1 10 0v11'), ...strokes('M5 20h14')])).toBe(false)
    expect(crosses(strokes('M4 6h16M4 12h16M4 18h16'))).toBe(false)
  })
  it('the situations\u2019 icons, «زيارة القبور» among them: no upright and level strokes that cross', () => {
    const src = read('web/src/v2/daily/mawaqif/icons.tsx')
    const icons = [...src.matchAll(/^ {2}(\w+): (\(\n[\s\S]*?\n {2}\)|<[^\n]*\/>),$/gm)]
    expect(icons.length).toBeGreaterThan(20)
    for (const [, name, body] of icons) {
      const all = [...body.matchAll(/ d="([^"]+)"/g)].flatMap((m) => strokes(m[1]))
      expect(crosses(all), name).toBe(false)
    }
    expect(icons.map((m) => m[1])).toContain('stone')
  })
  it('Android\u2019s copies of them the same', () => {
    const files = walk('web/android/app/src/main/res/drawable', (f) => /^mq_.*\.xml$/.test(f))
    expect(files.length).toBeGreaterThan(5)
    for (const f of files) expect(crosses([...read(f).matchAll(/android:pathData="([^"]+)"/g)].flatMap((m) => strokes(m[1]))), f).toBe(false)
  })
  it('a star of the sky is eight rays to the eye: the four between at least seven tenths of the four on the axes', () => {
    const p = [...starPath({ x: 0, y: 0, r: 1 }).matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Math.hypot(Number(m[1]), Number(m[2])))
    expect(p).toHaveLength(16)
    expect(Math.min(p[2], p[6], p[10], p[14]) / Math.max(p[0], p[4], p[8], p[12])).toBeGreaterThan(0.69)
  })
  it('the small star of the headings, of the manuscript widget, of the sun\u2019s path and of Android\u2019s is the eight-pointed one', () => {
    const at = (p: string, from: string, len = 900) => {
      const s = read(p)
      const i = s.indexOf(from)
      expect(i, from).toBeGreaterThan(0)
      return s.slice(i, i + len)
    }
    const nc = at('web/src/v2/daily/names/NameCard.tsx', 'const Star = () => (').match(/ d="([^"]+)"/)![1]
    const r = [...nc.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Math.hypot(Number(m[1]), Number(m[2])))
    expect(r).toHaveLength(16)
    r.forEach((x, i) => expect(x).toBeCloseTo(i % 2 ? 3.83 : 5, 1))
    expect(at('web/ios/App/MuslimWidgets/ManuscriptSun.swift', 'static func spark(')).toMatch(/i % 2 == 0 \? r : r \* 0\.7654/)
    expect(at('web/ios/App/MuslimWidgets/SunPathViews.swift', 'static func sparkle(')).toMatch(/i % 2 == 0 \? r : r \* 0\.7654/)
    expect(at('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/WidgetPainter.java', 'private void star(')).toMatch(/i % 2 == 0 \? rr : rr \* 0\.7654f/)
  })
  it('the small date and name widgets: the frame\u2019s line is open where the shamsa\u2019s finials stand on it', () => {
    const java = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/WidgetPainter.java')
    expect(java.match(/insetFrame\(FRAME_ON_SKY, W \/ 2, /g)).toHaveLength(3)
    expect(java.match(/c\.clipOutRect\(/g)).toHaveLength(3)
    const swift = read('web/ios/App/MuslimWidgets/Views.swift') + read('web/ios/App/MuslimWidgets/NameViews.swift')
    expect(swift.match(/shamsa: /g)).toHaveLength(3)
    expect(read('web/ios/App/MuslimWidgets/Theme.swift')).toMatch(/OpenAtFinials\(shamsa: c, inset: inset \* s, half: 9 \* s\)\.fill\(style: FillStyle\(eoFill: true\)\)/)
  })
  it('the field of stars on the «Mamluk star» card: apart from each other, so no cross closes between four of them', () => {
    for (const f of ['web/src/v2/cards/templates.ts', 'web/src/v2/cards/designs-r7.ts']) {
      const k = Number(read(f).match(/G\.poly\(ctx, G\.khatam\(x, y, p \* (0\.\d+)\)\)\n\s+ctx\.stroke\(\)\n\s+G\.poly\(ctx, G\.khatam\(x, y, p \* 0\.2\)\)/)![1])
      expect(k, f).toBeLessThanOrEqual(0.42)
    }
  })
})
