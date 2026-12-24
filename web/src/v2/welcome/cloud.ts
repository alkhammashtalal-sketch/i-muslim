// The gilded cloud of the premium welcome (relay/w1/topics/welcome-premium.md; Talal 11 December 17:01 «ارفع الجودة لدرجة
// البريميوم», 17:49 «جميله موافق»): the shape, its gold and its paper as the coordinator's reference draws them
// (relay/w1/0072-review-queue/welcome-garden/build/ov_P.html, made by premium.py), here as numbers the page draws live.
// The reference is drawn on an iPhone 16 (1179 px wide, the painting at 0.8946): its units ("cloud units") are those
// pixels, and one is CLOUD_UNIT painting pixels (1320 × 2857). The lobes are premium.py's lobes(): their places and radii
// follow the cloud's width and height, each radius by its own factor, read back from the reference's circles (its
// random.seed(3)), so the default cloud is the reference to 0.1 px and a larger one (a larger text size) the same cloud
// grown.
// B7 (relay/w1/topics/welcome-cloud-fix.md; Talal 13 December 11:32 and 11:43): the scroll tails gone, the top lobes
// under the crescent and the sun smaller, the cloud 12 painting px lower, and its foot one smooth curve in place of the
// nine lower lobes («لازم تكون ناعمة من الأسفل»); the gold, the paper, the shadow, the font and the ayah as they were.
import { RING_AYAH } from './ring-ayah'

/** One cloud unit in painting pixels (862 / 770 across, 293 / 262 down: the spec's size over the reference's). */
export const CLOUD_UNIT = 1.119
/** The cloud's centre in the painting ((659.6, 757.8) of 1320 × 2857: the spec's 745.8 and B7's 12 px lower), and its
 *  size in cloud units. */
export const CLOUD = { x: 659.6 / 1320, y: 757.8 / 2857, w: 770, h: 262 }
/** The ayah: Amiri 700, 42.6 painting px (14.2 of 440), lines 63.9 apart (21.3 of 440), lapis #1B3563 (the spec). */
export const AYAH_SIZE = 42.6 / 3
export const AYAH_PITCH = 63.9 / 3
/** «سورة الرعد» under the cloud: its centre 21 cloud units under the cloud's foot (B7 with
 *  the coordinator's ruling of 13 December 18:15: 26 before), then put by its ink (AyahCloud.tsx labelInkTop). Amiri
 *  400, 27 painting px (9 of 440), awaiting the coordinator's decision: the ruling approved the placement and the two
 *  bounds, not a smaller size, and B7's 29 with the ink placement leaves Chromium at 393 (ar) 1.63 painting px under
 *  the foot's gold, on both welcomes (B8, after the independent review). */
export const LABEL_GAP = 21
export const LABEL_SIZE = 27 / 3
/** The least room kept between the text's ink and the cream's edge (cloud units). The cloud itself never grows: it
 *  already fills the free space between the crescent, the sun and the pill above, the arch on each side, and
 *  «سورة الرعد» and the medallion below (the coordinator's rule, 11 December 2026). */
export const PAD_MIN = 20
/** The cream's room for a line across, at the default size (cloud units): the lobes' 816 less 50 on each side. */
export const ROOM_W = 716
/** The gold rim outside the cream (half the 13-unit stroke). */
export const RIM = 6.5

const TOP_K = [0.9686, 1.0053, 0.9841, 1.0123, 1.015, 0.9478, 0.9417, 1.04, 0.9712, 0.9681, 1.0595, 0.9969]
/** B7 item 2: the top lobes under the crescent and the sun made smaller, each radius times 1 − 0.32·exp(−((x − xc)/110)²)
 *  for xc at the crescent (−239) and the sun (+293), in cloud units. */
export const CARVE = { k: 0.32, at: [-239, 293], width: 110 } as const
/** B7 item 9: the cloud's foot, one smooth curve under it in place of the nine lower lobes (cloud units); its bottom 100,
 *  not the item's 104, so «سورة الرعد» clears its gold (the coordinator's ruling, 13 December 18:15, QUEUE.md). */
export const FOOT = 'M-387.5,5 C-387.5,72 -250,100 0,100 C250,100 387.5,72 387.5,5 Z'
export const FOOT_BOTTOM = 100
const FOOT_X = 387.5

export type Circle = { x: number; y: number; r: number }
export type CloudShape = {
  w: number
  h: number
  rect: { x: number; y: number; w: number; h: number }
  circles: Circle[]
  /** The smooth foot (an SVG path), drawn with the circles and the rect. */
  foot: string
  /** The lobes' box: the cream's extent (the gold rim outside it). */
  top: number
  bottom: number
  left: number
  right: number
}

/** premium.py's lobes(cx=0, cy=0, w, h): twelve over the top (those under the crescent and the sun smaller, B7), one
 *  at each side, the rect between, and the smooth foot under them (B7, in place of premium.py's nine lower lobes). The
 *  cloud never grows, so it is the one size. */
export function cloudShape(): CloudShape {
  const { w, h } = CLOUD
  const circles: Circle[] = []
  TOP_K.forEach((k, i) => {
    const t = (i + 0.5) / TOP_K.length
    const a = Math.PI * (1 + t)
    const x = (w / 2 - h * 0.18) * Math.cos(a)
    let r = h * 0.3 * (0.9 + 0.35 * Math.sin(Math.PI * t)) * k
    for (const xc of CARVE.at) r *= 1 - CARVE.k * Math.exp(-(((x - xc) / CARVE.width) ** 2))
    circles.push({ x, y: (h / 2 - h * 0.3) * Math.sin(a), r })
  })
  for (const s of [-1, 1]) circles.push({ x: s * (w / 2 - h * 0.25), y: h * 0.02, r: h * 0.26 })
  const rect = { x: -w / 2 + h * 0.25, y: -h * 0.25, w: w - h * 0.5, h: h * 0.5 }
  return {
    w,
    h,
    rect,
    circles,
    foot: FOOT,
    top: Math.min(rect.y, ...circles.map((c) => c.y - c.r)),
    bottom: Math.max(rect.y + rect.h, FOOT_BOTTOM, ...circles.map((c) => c.y + c.r)),
    left: Math.min(rect.x, -FOOT_X, ...circles.map((c) => c.x - c.r)),
    right: Math.max(rect.x + rect.w, FOOT_X, ...circles.map((c) => c.x + c.r)),
  }
}

/** The foot's lower edge at x (cloud units; null outside it): its two cubic halves solved for x. For the tests. */
export function footY(x: number): number | null {
  if (Math.abs(x) > FOOT_X) return null
  const s = Math.sign(x) || 1
  // the half from (s·387.5, 5) by (s·387.5, 72) and (s·250, 100) to (0, 100)
  const P = [s * FOOT_X, s * FOOT_X, s * 250, 0]
  const Q = [5, 72, FOOT_BOTTOM, FOOT_BOTTOM]
  // its very end is the path's own point: x hardly moves there (P's first two are one), so the search would turn a last
  // digit into 1.6e-6 of y, as it did on Linux; and products, not «**», whose last digit differs between machines
  if (Math.abs(x) === FOOT_X) return Q[0]
  const at = (v: number[], t: number) => {
    const u = 1 - t
    return u * u * u * v[0] + 3 * u * u * t * v[1] + 3 * u * t * t * v[2] + t * t * t * v[3]
  }
  let lo = 0
  let hi = 1
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2
    if (Math.abs(at(P, m)) > Math.abs(x)) lo = m
    else hi = m
  }
  return at(Q, (lo + hi) / 2)
}
/** The cream's centre (the lobes' box), where the text's ink is centred (Talal's rule: by the ink, measured). */
export const creamCentre = (c: CloudShape) => ({ x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 })

/** The cloud's whole drawing, rim and shadow, in cloud units round its centre (the SVG's viewBox: the box it had with
 *  premium.py's scroll tails, which B7 took away; kept, so the drawing's units and place stay as they were). */
export function cloudBox(c: CloudShape) {
  const left = -c.w / 2 - 2 - 60
  const top = c.top - 30
  return { x: left, y: top, w: -2 * left, h: c.bottom + 50 - top }
}

/** The ayah's three lines, split after its two pause marks (the spec), each mark with the space before it. Joined by a
 *  space they are RING_AYAH.text itself, letter for letter. */
export const PAUSE_MARKS = ['ۖ', 'ۚ'] as const
export function ayahLines(text: string = RING_AYAH.text): string[] {
  const out: string[] = []
  let rest = text
  for (const m of PAUSE_MARKS) {
    const at = rest.indexOf(` ${m} `)
    if (at < 0) throw new Error(`ayahLines: no « ${m} » in the ayah`)
    out.push(rest.slice(0, at + 2))
    rest = rest.slice(at + 3)
  }
  out.push(rest)
  return out
}
/** A line as drawn: its words, and the pause mark at its end (with the space before it, kept as a no-break space). */
export function lineParts(line: string): { words: string; mark: string | null } {
  const m = PAUSE_MARKS.find((p) => line.endsWith(` ${p}`))
  return m ? { words: line.slice(0, -2), mark: m } : { words: line, mark: null }
}
/** The end of the ayah: U+06DD and its number, which Amiri draws as the number in a round frame. */
export const AYAH_END = `۝${String(RING_AYAH.aya).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)))}`

/** The ayah's size for the phone's text size `ts` (1 = the default), as a multiple of AYAH_SIZE: the phone's own as
 *  far as the cloud's cream holds it, PAD_MIN kept round the ink, and never under the design size. `inkW` (the widest
 *  line) and `inkH` (the block's ink) in cloud units, measured at the design size. */
export function ayahScale(ts: number, inkW: number, inkH: number, base: CloudShape = cloudShape()) {
  const roomH = base.bottom - base.top - 2 * PAD_MIN
  return Math.max(1, Math.min(ts, ROOM_W / inkW, roomH / inkH))
}

/** Its parts for the tests: the cloud's shape at the default size, its gold rim included, in painting px round the
 *  painting's origin; `label` the centre of «سورة الرعد». */
export const cloudInPainting = (c: CloudShape = cloudShape()) => ({
  top: CLOUD.y * 2857 + (c.top - RIM) * CLOUD_UNIT,
  bottom: CLOUD.y * 2857 + (c.bottom + RIM) * CLOUD_UNIT,
  left: CLOUD.x * 1320 + (c.left - RIM) * CLOUD_UNIT,
  right: CLOUD.x * 1320 + (c.right + RIM) * CLOUD_UNIT,
  label: CLOUD.y * 2857 + (c.bottom + LABEL_GAP) * CLOUD_UNIT,
})
