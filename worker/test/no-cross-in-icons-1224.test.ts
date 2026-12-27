// No icon of the app holds a cross (24 December 2026: the headstone of «زيارة القبور» had one on it, since 14 October).
// Every drawing in web/src and every Android vector is read as strokes: two straight ones that cross near a right angle,
// each going on past the other on both sides, are a cross. Two signs are «+» and nothing else, named here; «×» (both
// strokes slanting) is no cross. And every path kept as a string, in an object, a script or a style sheet's address, wherever it is drawn
// from (27 December 2026: «العشاء» in «حبر» had one beside its crescent, its path a line of an object: prayer-icons.tsx).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
/** «+»: add to the home screen (the browser's own sign), and add an item. */
const PLUS = ['web/src/components/Icons.tsx M12 8v8M8 12h8', 'web/src/v2/daily/icons.tsx M12 6v12 M6 12h12', 'web/src/theme/kit/icons.tsx M12 5.5v13M5.5 12h13']

/** The same sign in the paths kept as strings: the sky's own zoom, a lesson's row that opens, the reader's «more». */
const PLUS_KEPT = ['web/src/theme/kit/icons.tsx M12 5.5v13M5.5 12h13', 'web/src/theme/lessons/lessons-ink.css M5.6 9h6.8M9 5.6v6.8', 'web/src/theme/reader/sheets-ink.css M12 5.5v13M5.5 12h13', 'web/src/components/Icons.tsx M12 8v8M8 12h8', 'web/src/v2/home/sky/viewer/SkyWhole.tsx M12 5v14M5 12h14']

type Stroke = [x0: number, y0: number, x1: number, y1: number]
/** A path's straight strokes, in the drawing's own units (a curve only moves the pen). */
export function strokes(d: string): Stroke[] {
  const t = d.match(/[a-zA-Z]|[-+]?(?:\d+\.\d*|\.\d+|\d+)(?:e-?\d+)?/g) ?? []
  const out: Stroke[] = []
  let [i, x, y, sx, sy, c] = [0, 0, 0, 0, 0, '']
  const n = () => Number(t[i++])
  // an arc's two flags may stand against the number after them («0 01-2»)
  const flag = () => {
    if (/^[01][\d.]/.test(t[i])) t[i] = t[i].slice(1)
    else i++
  }
  const to = (X: number, Y: number) => {
    if (Math.hypot(X - x, Y - y) > 0.05) out.push([x, y, X, Y])
    ;[x, y] = [X, Y]
  }
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) c = t[i++]
    const C = c.toUpperCase()
    const [ox, oy] = c === C ? [0, 0] : [x, y]
    if (C === 'M') {
      ;[x, y] = [ox + n(), oy + n()]
      ;[sx, sy, c] = [x, y, c === C ? 'L' : 'l']
    } else if (C === 'L') to(ox + n(), oy + n())
    else if (C === 'H') to(ox + n(), y)
    else if (C === 'V') to(x, oy + n())
    else if (C === 'Z') to(sx, sy)
    else if ('CSQTA'.includes(C)) {
      if (C === 'A') {
        i += 3
        flag()
        flag()
      } else i += { C: 4, S: 2, Q: 2, T: 0 }[C]!
      ;[x, y] = [ox + n(), oy + n()]
    } else throw new Error(`a path command this test does not read, «${c}»: ${d}`)
  }
  return out
}
const num = (tag: string, a: string) => Number(tag.match(new RegExp(`\\b${a}=["{']*(-?[\\d.]+)`))?.[1] ?? 0)
/** Every straight stroke of one drawing: its paths, lines and polylines, and a thin rectangle as the bar it is. */
function drawn(svg: string): { ds: string[]; all: Stroke[] } {
  const ds = [...svg.matchAll(/(?<![\w-])(?:d|android:pathData)=(?:"([^"]+)"|\{?["'`]([^"'`]+)["'`]\}?)/g)].map((m) => m[1] ?? m[2]).filter((d) => /^\s*[mM]/.test(d) && !d.includes('${'))
  const all = ds.flatMap(strokes)
  for (const [l] of svg.matchAll(/<line\b[^>]*>/g)) all.push([num(l, 'x1'), num(l, 'y1'), num(l, 'x2'), num(l, 'y2')])
  for (const m of svg.matchAll(/<poly(?:line|gon)\b[^>]*\bpoints="([^"]+)"/g)) all.push(...strokes(`M${m[1]}`))
  for (const [r] of svg.matchAll(/<rect\b[^>]*>/g)) {
    const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((a) => num(r, a))
    if (h > 0 && w > 3.5 * h) all.push([x, y + h / 2, x + w, y + h / 2])
    else if (w > 0 && h > 3.5 * w) all.push([x + w / 2, y, x + w / 2, y + h])
  }
  return { ds, all }
}
export function crosses(all: Stroke[]): [Stroke, Stroke][] {
  const found: [Stroke, Stroke][] = []
  const slants = ([a, b, c, d]: Stroke) => Math.abs(Math.abs(Math.atan2(d - b, c - a) % (Math.PI / 2)) - Math.PI / 4) < 0.2
  for (const [i, p] of all.entries())
    for (const q of all.slice(i + 1)) {
      const [ux, uy, vx, vy] = [p[2] - p[0], p[3] - p[1], q[2] - q[0], q[3] - q[1]]
      if (Math.abs(ux * vx + uy * vy) > 0.26 * Math.hypot(ux, uy) * Math.hypot(vx, vy) || (slants(p) && slants(q))) continue
      const k = ux * vy - uy * vx
      const s = ((q[0] - p[0]) * vy - (q[1] - p[1]) * vx) / k
      const r = ((q[0] - p[0]) * uy - (q[1] - p[1]) * ux) / k
      if (Math.min(s, r) > 0.1 && Math.max(s, r) < 0.9) found.push([p, q])
    }
  return found
}
/** The drawings of a file: each <svg>, <Svg>, <vector> or fragment with what it holds; elsewhere (an icon kept as a
 *  string, or a shape alone) the shapes that follow one another. */
const drawings = (s: string) => {
  const block = /<(svg|Svg|vector)\b[\s\S]*?<\/\1>|<>[\s\S]*?<\/>/g
  const run = /(?:<(?:path|line|rect|circle|ellipse|polyline|polygon)\b[^>]*>\s*)+/g
  return [...(s.match(block) ?? []), ...(s.replace(block, '\n;\n').match(run) ?? [])]
}
function* files(dir: string, kind = /\.(tsx?|svg|xml)$/): Generator<string> {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`
    if (e.isDirectory()) yield* files(p, kind)
    else if (kind.test(e.name)) yield p
  }
}
/** Every string of a file that is a path whole, however it is kept: `isha: '…'`, an array's, a `d` in a style sheet's data address. */
export const kept = (s: string): string[] => [
  ...new Set(
    [...s.replace(/%3C/gi, '<').replace(/%3E/gi, '>').replace(/%2C/gi, ',').replace(/%20/g, ' ').matchAll(/(?<=["'`])\s*[Mm]\s*-?[\d.](?:[\d\s.,+-]|[MmLlHhVvCcSsQqTtAaZz])*(?=["'`])/g)].map((m) => m[0].trim()),
  ),
]

describe('no cross in an icon', () => {
  it('the reader of strokes sees one: the headstone as it was, two bars, two lines; and not a «T», a door, or «×»', () => {
    const cross = (s: string) => crosses(drawn(s).all).length > 0
    expect(cross('<path d="M7 20V9a5 5 0 0 1 10 0v11" /><path d="M5 20h14M12 9.5v4M10 11.5h4" />')).toBe(true)
    expect(cross('<rect x="11" y="4" width="2" height="16" /><rect x="6" y="8" width="12" height="2" />')).toBe(true)
    expect(cross('<line x1="12" y1="3" x2="13" y2="21" /><line x1="7" y1="9" x2="17" y2="8.5" />')).toBe(true)
    expect(cross('<path d="M10 4h4M12 4v6" />')).toBe(false)
    expect(cross('<path d="M7 20V9a5 5 0 0 1 10 0v11" /><path d="M5 20h14" />')).toBe(false)
    expect(cross('<path d="M6 6l12 12M18 6 6 18" />')).toBe(false)
    // written as a string, one shape after another
    expect(drawings(`a: '<path d="M12 9.5v4"/><path d="M10 11.5h4"/>',\n  b: '<path d="M4 4h3"/>',`)).toHaveLength(2)
  })
  it('none in web/src nor in an Android drawing, the three «+» that add something aside', () => {
    const found: string[] = []
    let read = 0
    const vectors = [...files('web/android/app/src/main/res')].filter((f) => /\/drawable[^/]*\//.test(f))
    expect(vectors.filter((f) => /\/mq_\w+\.xml$/.test(f)).length).toBeGreaterThan(20)
    for (const f of [...files('web/src'), ...vectors]) {
      for (const s of drawings(fs.readFileSync(path.join(ROOT, f), 'utf8'))) {
        const { ds, all } = drawn(s)
        if (all.length) read++
        if (crosses(all).length) found.push(`${f} ${ds.filter((d) => crosses(drawn(s.replaceAll(d, 'M0 0')).all).length === 0).join(' ')}`)
      }
    }
    expect(read).toBeGreaterThan(200)
    expect(found.sort()).toEqual([...PLUS].sort())
  })
  it('nor in a path kept as a string: an object’s, a script’s, a style sheet’s', () => {
    // «العشاء» as it was, and the same in an address of a style sheet
    const isha = "isha: 'M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8zM18 5v2M17 6h2',"
    expect(kept(isha).map((d) => crosses(strokes(d)).length)).toEqual([1])
    expect(kept(`mask: url("data:image/svg+xml,%3Csvg viewBox='0 0 24 24'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E")`)).toEqual(['M12 5v14M5 12h14'])
    expect(kept("const a = 'Maghrib', b = 'm', c = 'M'").length).toBe(0)
    const found: string[] = []
    let read = 0
    for (const f of files('web/src', /\.(tsx?|jsx?|mjs|css)$/))
      for (const d of kept(fs.readFileSync(path.join(ROOT, f), 'utf8'))) {
        read++
        if (crosses(strokes(d)).length) found.push(`${f} ${d}`)
      }
    expect(read).toBeGreaterThan(500)
    expect(found.sort()).toEqual([...PLUS_KEPT].sort())
  })
})
