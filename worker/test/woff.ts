// A WOFF 1.0 font read whole (waqf-marks-1225.test.ts, markazi-digits-1225.test.ts): its tables, a letter's glyph, its outline and how wide
// it is. (The app draws with the .woff2 beside each, made from the same font in the same run.)
import fs from 'node:fs'
import zlib from 'node:zlib'

/** The font's tables by name, inflated. */
export function tables(file: string): Record<string, Buffer> {
  const buf = fs.readFileSync(file)
  if (buf.toString('latin1', 0, 4) !== 'wOFF') throw new Error(`not a WOFF: ${file}`)
  const out: Record<string, Buffer> = {}
  for (let i = 0; i < buf.readUInt16BE(12); i++) {
    const at = 44 + i * 20
    const [off, comp, orig] = [4, 8, 12].map((k) => buf.readUInt32BE(at + k))
    const raw = buf.subarray(off, off + comp)
    out[buf.toString('latin1', at, at + 4)] = comp < orig ? zlib.inflateSync(raw) : raw
  }
  return out
}
/** Code point → glyph id (cmap format 4). */
export function glyphOf(cmap: Buffer, c: number): number {
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const at = cmap.readUInt32BE(4 + i * 8 + 4)
    if (cmap.readUInt16BE(at) !== 4) continue
    const n = cmap.readUInt16BE(at + 6)
    for (let s = 0; s < n; s += 2) {
      if (c > cmap.readUInt16BE(at + 14 + s)) continue
      const start = cmap.readUInt16BE(at + 16 + n + s)
      if (c < start) return 0
      const delta = cmap.readInt16BE(at + 16 + 2 * n + s)
      const ro = at + 16 + 3 * n + s
      const r = cmap.readUInt16BE(ro)
      const g = r ? cmap.readUInt16BE(ro + r + (c - start) * 2) : c
      return g ? (g + delta) & 0xffff : 0
    }
  }
  return 0
}
/** Every glyph's outline as the file has it. */
export function outlines(t: Record<string, Buffer>): Buffer[] {
  const long = t.head.readInt16BE(50) === 1
  const n = t.maxp.readUInt16BE(4)
  const at = (i: number) => (long ? t.loca.readUInt32BE(i * 4) : t.loca.readUInt16BE(i * 2) * 2)
  return Array.from({ length: n }, (_, i) => t.glyf.subarray(at(i), at(i + 1)))
}
/** An outline's box: xMin yMin xMax yMax. */
export const box = (g: Buffer) => [2, 4, 6, 8].map((k) => g.readInt16BE(k))
/** Every code point the font draws (cmap format 4). */
export const codes = (cmap: Buffer) => Array.from({ length: 0xffff }, (_, c) => c).filter((c) => glyphOf(cmap, c) > 0)
/** A glyph's advance. */
export const advance = (t: Record<string, Buffer>, g: number) => t.hmtx.readUInt16BE(Math.min(g, t.hhea.readUInt16BE(34) - 1) * 4)
type Point = [contour: number, x: number, y: number, onCurve: boolean]
/** A glyph's points in order. A compound glyph is its parts, each moved where it says; a contour's end that is its start over again is
 *  said once. */
export function points(all: Buffer[], glyph: number): Point[] {
  const g = all[glyph]
  if (!g.length) return []
  const n = g.readInt16BE(0)
  if (n < 0) {
    const out: Point[] = []
    for (let at = 10, more = true; more; ) {
      const flags = g.readUInt16BE(at)
      if (!(flags & 2) || flags & 0xc8) throw new Error('a part placed by a point, or not at its own size')
      const [dx, dy] = flags & 1 ? [g.readInt16BE(at + 4), g.readInt16BE(at + 6)] : [g.readInt8(at + 4), g.readInt8(at + 5)]
      const from = out.length ? out[out.length - 1][0] + 1 : 0
      out.push(...points(all, g.readUInt16BE(at + 2)).map(([k, x, y, on]): Point => [k + from, x + dx, y + dy, on]))
      at += flags & 1 ? 8 : 6
      more = !!(flags & 32)
    }
    return out
  }
  const ends = Array.from({ length: n }, (_, i) => g.readUInt16BE(10 + i * 2))
  const count = ends[n - 1] + 1
  let at = 10 + n * 2 + 2 + g.readUInt16BE(10 + n * 2)
  const flags: number[] = []
  while (flags.length < count) {
    const f = g[at++]
    for (let k = f & 8 ? g[at++] + 1 : 1; k > 0; k--) flags.push(f)
  }
  const line = (short: number, same: number) => {
    let v = 0
    return flags.map((f) => {
      if (f & short) v += f & same ? g[at++] : -g[at++]
      else if (!(f & same)) {
        v += g.readInt16BE(at)
        at += 2
      }
      return v
    })
  }
  const x = line(2, 16)
  const y = line(4, 32)
  const list = flags.map((f, i): Point => [ends.findIndex((e) => i <= e), x[i], y[i], !!(f & 1)])
  return list.filter((p, i) => {
    const first = p[0] ? ends[p[0] - 1] + 1 : 0
    return i === first || i !== ends[p[0]] || !p[3] || !list[first][3] || p[1] !== list[first][1] || p[2] !== list[first][2]
  })
}
