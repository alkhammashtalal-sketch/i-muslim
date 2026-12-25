// «معلّقات» of the occasions (relay islamic-art-1224.md, Talal 24 December 11:45: «يكون واضح ان هذا رمضان، واضح ان هذا
// العيد … في رموز، في مؤثرات»), behind VITE_OCC_LANTERNS: one layer over the app's own design, at fixed places, with
// three sets of artwork (Ramadan, Eid al-Fitr, Eid al-Adha). This file is the pure part: which set the occasion engine's
// keys give, where each ornament hangs, and the rule that nothing hangs nearer than 8 points to a text, the island or the
// phone's clock. No date is computed here: the keys are occasions/occasion-store.ts's (the engine and the server's switch).
// Tested in worker/test/occasions-art-1224.test.ts.
import type { OccasionKey } from '../../occasions/engine'

export type ArtSet = 'ramadan' | 'eidFitr' | 'eidAdha'
export type ArtKey = 'lamp2' | 'lamp3' | 'fitr1' | 'fitr2' | 'adha1' | 'adha2'
export type OccasionArt = { set: ArtSet; lastTen: boolean }

/** The set the occasions shown now give, or null (no occasion with an identity, or «مظهر المناسبات» off). The other
 *  seasons (the ten of Dhul-Hijjah, Arafah, the Tashreeq days, Ashura) have no ornament: content and reminders only.
 *  `lingers`: the thirtieth nobody has called yet (occasion-store.ts ramadanLingers), whose lanterns still hang. */
export function artOf(keys: readonly OccasionKey[], look: boolean, lingers = false): OccasionArt | null {
  if (!look) return null
  if (keys.includes('eidFitr')) return { set: 'eidFitr', lastTen: false }
  if (keys.includes('eidAdha')) return { set: 'eidAdha', lastTen: false }
  if (keys.includes('ramadan') || lingers) return { set: 'ramadan', lastTen: lingers || keys.includes('lastTen') }
  return null
}

/** Each set's two pictures: the inner pair (nearer the middle, higher) and the outer (lower, at the arch's sides). */
export const SETS: Record<ArtSet, { inner: ArtKey; outer: ArtKey }> = {
  ramadan: { inner: 'lamp2', outer: 'lamp3' },
  eidFitr: { inner: 'fitr1', outer: 'fitr2' },
  eidAdha: { inner: 'adha1', outer: 'adha2' },
}

/** Each picture: its file's size, and its outline as boxes (from and to of its height, half its width): the ring, the
 *  chain, the body and the foot, read from the files' own alpha. */
export const ART: Record<ArtKey, { w: number; h: number; outline: readonly (readonly [number, number, number])[] }> = {
  lamp2: { w: 180, h: 662, outline: [[0, 0.09, 0.13], [0.08, 0.37, 0.09], [0.36, 0.42, 0.4], [0.41, 0.95, 0.5], [0.94, 1, 0.14]] },
  lamp3: { w: 180, h: 548, outline: [[0, 0.09, 0.13], [0.08, 0.6, 0.05], [0.58, 1, 0.5]] },
  // the two Eids' stars as the council asked for them (24 December): no flower on the chain and no drop, which made them a
  // tree's baubles; the middle gold, and the Adha's in lapis
  fitr1: { w: 240, h: 481, outline: [[0, 0.08, 0.09], [0.07, 0.53, 0.04], [0.51, 0.57, 0.12], [0.56, 0.97, 0.5], [0.96, 1, 0.12]] },
  fitr2: { w: 180, h: 448, outline: [[0, 0.08, 0.11], [0.07, 0.58, 0.05], [0.56, 0.65, 0.11], [0.63, 0.97, 0.5], [0.96, 1, 0.14]] },
  adha1: { w: 240, h: 477, outline: [[0, 0.08, 0.09], [0.07, 0.53, 0.04], [0.51, 0.61, 0.31], [0.6, 0.93, 0.5], [0.92, 1, 0.31]] },
  adha2: { w: 180, h: 447, outline: [[0, 0.08, 0.11], [0.07, 0.61, 0.05], [0.59, 0.69, 0.31], [0.67, 0.93, 0.5], [0.92, 1, 0.38]] },
}

export type Rect = { x0: number; y0: number; x1: number; y1: number }
/** A pair of ornaments: the picture, its two centres, the edge each hangs from, and the lowest point at full size. */
export type Pair = { art: ArtKey; x: readonly [number, number]; top: readonly [number, number]; bottom: number }
export type Pairs = { inner: Pair | null; outer: Pair | null }
/** One ornament as drawn. */
export type Hang = { art: ArtKey; at: 'inner' | 'outer'; side: 'left' | 'right'; x: number; top: number; w: number; h: number }

/** The least room between an ornament (its sway included) and any text, the island or the clock, in points. */
export const GAP = 8
/** The least size an ornament keeps; smaller, it is not drawn. */
export const MIN_SCALE = 0.6
/** The sway, degrees each way (occ-art.css oa-sway). */
export const SWAY_DEG = 1.7
const SWAY = Math.sin((SWAY_DEG * Math.PI) / 180)

/** The boxes an ornament hung from (x, top) at height h covers through its sway. */
export function hangRects(art: ArtKey, x: number, top: number, h: number): Rect[] {
  const a = ART[art]
  const w = (a.w * h) / a.h
  return a.outline.map(([t0, t1, half]) => {
    const reach = half * w + SWAY * t1 * h
    return { x0: x - reach, y0: top + t0 * h, x1: x + reach, y1: top + t1 * h }
  })
}

/** Whether two boxes are at least `gap` apart, along one axis or the other. */
export const apart = (a: Rect, b: Rect, gap: number) => a.x1 + gap <= b.x0 || b.x1 + gap <= a.x0 || a.y1 + gap <= b.y0 || b.y1 + gap <= a.y0
export const clearOf = (rects: readonly Rect[], keep: readonly Rect[], gap: number) => rects.every((r) => keep.every((k) => apart(r, k, gap)))

/** The largest size (1 to MIN_SCALE) at which both of a pair stay clear of everything kept, or 0 (not drawn). */
export function scaleOf(p: Pair, keep: readonly Rect[], gap: number, most = 1): number {
  for (let k = Math.round(most * 100); k >= MIN_SCALE * 100; k -= 2) {
    const s = k / 100
    if ([0, 1].every((i) => clearOf(hangRects(p.art, p.x[i], p.top[i], (p.bottom - p.top[i]) * s), keep, gap))) return s
  }
  return 0
}

/** The ornaments drawn round the texts as they are (the texts never move). Where room is short the outer pair shrinks,
 *  then goes, then the inner: the outer is never larger than the inner, and never stands without it. Both of a pair keep
 *  one size, so the page stays even. `gap` in the same units as the boxes. */
export function place(pairs: Pairs, keep: readonly Rect[], gap: number): Hang[] {
  const inner = pairs.inner ? scaleOf(pairs.inner, keep, gap) : 1
  const outer = pairs.outer && inner > 0 ? scaleOf(pairs.outer, keep, gap, inner) : 0
  const out: Hang[] = []
  const add = (at: 'inner' | 'outer', p: Pair | null, s: number) => {
    if (!p || !s) return
    for (const i of [0, 1] as const) {
      const h = (p.bottom - p.top[i]) * s
      out.push({ art: p.art, at, side: i ? 'right' : 'left', x: p.x[i], top: p.top[i], w: (ART[p.art].w * h) / ART[p.art].h, h })
    }
  }
  add('inner', pairs.inner, inner)
  add('outer', pairs.outer, outer)
  return out
}

/** The arch's upper edge at x, from its own path (M, L and Q of geo.ts Arch and ArchP): what an ornament hangs from. */
export function edgeAt(d: string): (x: number) => number {
  const pts: [number, number][] = []
  let cur: [number, number] = [0, 0]
  for (const m of d.matchAll(/([MLQ])([^MLQZ]*)/g)) {
    const n = (m[2].match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)
    if (m[1] === 'Q') {
      const [cx, cy, x, y] = n
      for (let i = 1; i <= 8; i++) {
        const t = i / 8
        const u = 1 - t
        pts.push([u * u * cur[0] + 2 * u * t * cx + t * t * x, u * u * cur[1] + 2 * u * t * cy + t * t * y])
      }
      cur = [x, y]
    } else
      for (let i = 0; i + 1 < n.length; i += 2) {
        cur = [n[i], n[i + 1]]
        pts.push(cur)
      }
  }
  return (x) => {
    let y = Infinity
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]]
      if (a[0] === b[0] || (x - a[0]) * (x - b[0]) > 0) continue
      y = Math.min(y, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]))
    }
    return y
  }
}

/** The home's places (boards home-ramadan-*, home-fitr, home-adha), in the hero's own 430 units: the pairs at the arch's
 *  shoulders, each ring on the arch's line. */
export const HOME_AT = { inner: { x: [108, 322], bottom: 312.8 }, outer: { x: [67.2, 362.8], bottom: 354.7 } } as const
export function homePairs(set: ArtSet, edge: (x: number) => number): Pairs {
  const of = (art: ArtKey, at: { readonly x: readonly [number, number]; readonly bottom: number }): Pair => ({ art, x: at.x, top: [edge(at.x[0]) - 1, edge(at.x[1]) - 1], bottom: at.bottom })
  return { inner: of(SETS[set].inner, HOME_AT.inner), outer: of(SETS[set].outer, HOME_AT.outer) }
}

/** The day the moon is drawn for while Ramadan is shown: the day of the month. On its first night the civil day is still Sha'ban's
 *  last (the look comes at the eve's Maghrib): the new moon's first, never the old one's end. On a thirtieth that the calendar
 *  alone counts as Shawwal's first, the thirtieth. */
export const moonDayOf = (h: { day: number; month: number } | null | undefined): number | undefined => (!h ? undefined : h.month < 9 ? 1 : h.month > 9 ? 30 : h.day)

/** The least of the disc drawn lit. By the numbers the crescent of the month's first night is a tenth of a point at its widest and
 *  the second's one point, on a disc of 41: the disc stood dark and empty. With this it is two points, a thin crescent. */
export const LEAST_LIT = 0.05

/** The moon as it is on a Hijri day (the first quarter about the 7th, full about the 15th): its lit part as a path. The
 *  right side is lit while it waxes, the left while it wanes, as it is seen from the north. */
export function moonPath(day: number, cx: number, cy: number, r: number): string {
  const p = (day - 0.5) / 29.53
  const lit = Math.max(LEAST_LIT, moonLit(day))
  const wane = p > 0.5
  const w = (r * Math.abs(1 - 2 * lit)).toFixed(2)
  const f = (n: number) => n.toFixed(2)
  const near = wane ? 0 : 1
  const back = lit < 0.5 ? 1 - near : near
  return `M${f(cx)} ${f(cy - r)} A${r} ${r} 0 0 ${near} ${f(cx)} ${f(cy + r)} A${w} ${r} 0 0 ${back} ${f(cx)} ${f(cy - r)}Z`
}
export const moonLit = (day: number) => (1 - Math.cos((2 * Math.PI * (day - 0.5)) / 29.53)) / 2

/** One spark of the Eid's gold (film.html: 44 of them, five seconds): where it starts, how far it falls, when; `s` its
 *  radius. A round grain of gold, 1 to 2.5 (the council, 24 December: the four-pointed star is the sign of the AI tools now). */
export type Spark = { x: number; y: number; dx: number; dy: number; s: number; delay: number; dur: number }
export const GLITTER_MS = 5000
/** The sparks, the same each time, in the arch's opening: each falls straight down its own column and ends `gap` before
 *  the first text in it (nothing is ever drawn over a text), or at `foot`; one with no room to fall is left out, at most
 *  `n` in all. */
export function sparks(edge: (x: number) => number, keep: readonly Rect[], gap: number, foot: number, n = 36): Spark[] {
  let seed = 11
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const out: Spark[] = []
  for (let i = 0; i < n * 3 && out.length < n; i++) {
    const x = 55 + rnd() * 320
    const y = edge(x) + 9
    const s = 1 + rnd() * 1.5
    const dx = (rnd() - 0.5) * 14
    const fall = (50 + rnd() * 50) * 3
    const delay = rnd() * 1900
    const col = { x0: x - Math.abs(dx) - s, x1: x + Math.abs(dx) + s }
    let end = Math.min(y + fall, foot)
    for (const k of keep) if (k.y1 > y - s - gap && col.x0 < k.x1 + gap && col.x1 > k.x0 - gap) end = Math.min(end, k.y0 - gap - s)
    if (end - y < 36) continue
    out.push({ x, y, dx, dy: end - y, s, delay: Math.round(delay), dur: 3000 })
  }
  return out
}
