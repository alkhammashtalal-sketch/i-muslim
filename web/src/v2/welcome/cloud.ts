// The gilded cloud of the premium welcome (relay/w1/topics/welcome-premium.md; Talal 11 December 17:01 «ارفع الجودة لدرجة
// البريميوم», 17:49 «جميله موافق»): the shape, its gold and its paper as the coordinator's reference draws them
// (relay/w1/0072-review-queue/welcome-garden/build/ov_P.html, made by premium.py), here as numbers the page draws live.
// The reference is drawn on an iPhone 16 (1179 px wide, the painting at 0.8946): its units ("cloud units") are those
// pixels, and one is CLOUD_UNIT painting pixels (1320 × 2857). The lobes are premium.py's lobes(): their places and radii
// follow the cloud's width and height, each radius by its own factor, read back from the reference's circles (its
// random.seed(3)), so the default cloud is the reference to 0.1 px and a larger one (a larger text size) the same cloud
// grown.
import { RING_AYAH } from './ring-ayah'

/** One cloud unit in painting pixels (862 / 770 across, 293 / 262 down: the spec's size over the reference's). */
export const CLOUD_UNIT = 1.119
/** The cloud's centre in the painting (the spec: (659.6, 745.8) of 1320 × 2857), and its size in cloud units. */
export const CLOUD = { x: 659.6 / 1320, y: 745.8 / 2857, w: 770, h: 262 }
/** The ayah: Amiri 700, 42.6 painting px (14.2 of 440), lines 63.9 apart (21.3 of 440), lapis #1B3563 (the spec). */
export const AYAH_SIZE = 42.6 / 3
export const AYAH_PITCH = 63.9 / 3
/** «سورة الرعد» under the cloud: its centre 26 cloud units under the lobes (890.7 of 2857 at the default size), Amiri
 *  400, 29 painting px. */
export const LABEL_GAP = 26
export const LABEL_SIZE = 29 / 3
/** The least room kept between the text's ink and the cream's edge before the cloud grows (cloud units), and the
 *  widest the cloud grows (its tails then 8 px inside the painting's inner frame, at x 1232). */
export const PAD_MIN = 20
export const GROW_W_MAX = 1.16
/** The cream's room for a line across, at the default size (cloud units): the lobes' 816 less 50 on each side. */
export const ROOM_W = 716
/** The gold rim outside the cream (half the 13-unit stroke). */
export const RIM = 6.5

const TOP_K = [0.9686, 1.0053, 0.9841, 1.0123, 1.015, 0.9478, 0.9417, 1.04, 0.9712, 0.9681, 1.0595, 0.9969]
const BOT_K = [1.0531, 0.9958, 1.0219, 0.9438, 1.0219, 1.0583, 1.0045, 1.0392, 1.0271]

export type Circle = { x: number; y: number; r: number }
export type CloudShape = {
  w: number
  h: number
  rect: { x: number; y: number; w: number; h: number }
  circles: Circle[]
  /** The lobes' box: the cream's extent (the gold rim outside it). */
  top: number
  bottom: number
  left: number
  right: number
}

/** premium.py's lobes(cx=0, cy=0, w, h): twelve over the top, nine under, one at each side, and the rect between. */
export function cloudShape(w: number = CLOUD.w, h: number = CLOUD.h): CloudShape {
  const circles: Circle[] = []
  TOP_K.forEach((k, i) => {
    const t = (i + 0.5) / TOP_K.length
    const a = Math.PI * (1 + t)
    circles.push({ x: (w / 2 - h * 0.18) * Math.cos(a), y: (h / 2 - h * 0.3) * Math.sin(a), r: h * 0.3 * (0.9 + 0.35 * Math.sin(Math.PI * t)) * k })
  })
  BOT_K.forEach((k, i) => {
    const t = (i + 0.5) / BOT_K.length
    const a = Math.PI * t
    circles.push({ x: (w / 2 - h * 0.22) * Math.cos(a), y: (h / 2 - h * 0.33) * Math.sin(a), r: h * 0.22 * k })
  })
  for (const s of [-1, 1]) circles.push({ x: s * (w / 2 - h * 0.25), y: h * 0.02, r: h * 0.26 })
  const rect = { x: -w / 2 + h * 0.25, y: -h * 0.25, w: w - h * 0.5, h: h * 0.5 }
  return {
    w,
    h,
    rect,
    circles,
    top: Math.min(rect.y, ...circles.map((c) => c.y - c.r)),
    bottom: Math.max(rect.y + rect.h, ...circles.map((c) => c.y + c.r)),
    left: Math.min(rect.x, ...circles.map((c) => c.x - c.r)),
    right: Math.max(rect.x + rect.w, ...circles.map((c) => c.x + c.r)),
  }
}

/** The cream's centre (the lobes' box), where the text's ink is centred (Talal's rule: by the ink, measured). */
export const creamCentre = (c: CloudShape) => ({ x: (c.left + c.right) / 2, y: (c.top + c.bottom) / 2 })

/** premium.py's scroll(): a Persian cloud-scroll tail, a spiral that tapers, s = -1 on the left, 1 on the right. */
export function scrollPath(x: number, y: number, s: number): string {
  const f = (n: number) => String(Math.round(n * 100) / 100)
  return (
    `M${f(x)},${f(y)} c${f(s * 22)},4 ${f(s * 44)},-6 ${f(s * 48)},-24 c${f(s * 4)},-18 ${f(-s * 12)},-32 ${f(-s * 30)},-26 ` +
    `c${f(-s * 14)},5 ${f(-s * 14)},22 ${f(-s * 2)},26 c${f(s * 9)},3 ${f(s * 15)},-5 ${f(s * 12)},-11`
  )
}
/** Where the two tails start: 2 units outside the cloud's width, a tenth of its height under its centre. */
export const tailStarts = (c: CloudShape) => [
  { x: -c.w / 2 - 2, y: c.h * 0.1, s: -1 },
  { x: c.w / 2 + 2, y: c.h * 0.1, s: 1 },
]
/** The cloud's whole drawing, tails, rim and shadow, in cloud units round its centre (the SVG's viewBox). */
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

/** The cloud's growth for a text size (the phone's, 1 = the default): across first, up to GROW_W_MAX, as the longest
 *  line asks; then down, as the lines' ink asks, with PAD_MIN kept round it. `inkW` and `inkH` in cloud units, measured
 *  at that size. Returns the cloud's width and height and the room across a line has. */
export function cloudGrowth(inkW: number, inkH: number, base: CloudShape = cloudShape()) {
  const gw = Math.min(GROW_W_MAX, Math.max(1, inkW / ROOM_W))
  const roomH = base.bottom - base.top - 2 * PAD_MIN
  const gh = Math.max(gw, inkH / roomH)
  return { w: CLOUD.w * gw, h: CLOUD.h * gh, roomW: ROOM_W * gw }
}

/** Its parts for the tests: the cloud's shape at the default size, in painting px round the painting's origin. */
export const cloudInPainting = (c: CloudShape = cloudShape()) => ({
  top: CLOUD.y * 2857 + (c.top - RIM) * CLOUD_UNIT,
  bottom: CLOUD.y * 2857 + (c.bottom + RIM) * CLOUD_UNIT,
  left: CLOUD.x * 1320 + (-c.w / 2 - 2 - 50) * CLOUD_UNIT,
  right: CLOUD.x * 1320 + (c.w / 2 + 2 + 50) * CLOUD_UNIT,
  label: CLOUD.y * 2857 + (c.bottom + LABEL_GAP) * CLOUD_UNIT,
})
