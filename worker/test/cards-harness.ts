// The harness of the cards' legibility checks (add-ons 0072-add162 §1, 0072-add163 §٤): a canvas that records what
// draw.ts writes (each line's face, size, colour and place), the sets of every kind in ar, en, ur, bn and ru, the role of
// each string, and the grounds a text may lie on in each design. Used by cards-legible-0072-add162.test.ts and
// cards-legible-sizes-0072-add163.test.ts (one per font size, so the matrix runs in two workers), and, with every face
// measured as Chrome measures it and every shape painted kept (canvasOptions), by cards-legible-0072-add170.test.ts:
// each line on the ground it really lies on, and each name and number in its shape (add-on 0072-add170).
import fs from 'node:fs'
import path from 'node:path'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'
import type { Block, CardOpts, Deck, Page, Section, Shape, Style, Tone } from '../../web/src/v2/cards/model'

// MARK: - A canvas that records

/** What a test asks of the canvas (add-on 0072-add170): `faceMetrics`, each face measured as Chrome measures it
 *  (./cards-face-metrics.json: its ascent, descent, middle baseline and advance), else every face alike as before;
 *  `grounds`, every shape painted kept, so the ground under each line can be found (groundAt). Both off by default:
 *  the checks of add-ons 0072-add162 and 0072-add163 draw as they did. */
export const canvasOptions = { faceMetrics: false, grounds: false }

/** A line written: its face, size, colour and place; with `faceMetrics`, its ink's box on the card (`ink`), its
 *  weight, and a halo drawn under it in the design's colour (`halo`). */
export type Rec = { text: string; font: string; px: number; fill: string; alpha: number; x: number; y: number; align: string; baseline: string; w: number; ink?: Box; bold?: boolean; halo?: string; canvas?: FakeCanvas }
export type Box = { x0: number; x1: number; y0: number; y1: number }
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭ̀-়ͯ-ৗঁ-ঃऀ-ःऺ-ॏ‌‍]/
const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/
function advance(t: string, px: number): number {
  let w = 0
  for (const ch of t) {
    if (MARK.test(ch)) continue
    const c = ch.codePointAt(0)!
    w += px * (ch === ' ' ? 0.25 : c >= 0x3000 ? 1 : c >= 0x0980 && c <= 0x09ff ? 0.6 : c >= 0x0600 && c <= 0x06ff ? 0.42 : c >= 0xfb50 ? 0.42 : 0.5)
  }
  return w
}
const pxOf = (font: string) => parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '10')

type FaceM = { arTall: number; arShort: number; arFall: number; arFlat: number; latTall: number; latShort: number; latFall: number; latFlat: number; numA: number; numD: number; latNumA: number; latNumD: number; mid: number; arW: number; latW: number; lines: Record<string, [number, number, number, number, number]> }
const FACE_M = (JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'cards-face-metrics.json'), 'utf8')) as { faces: Record<string, FaceM> }).faces
/** The classes of a line the metrics are measured by (./cards-face-metrics.json). */
const AR_TALL = /[اأإآٱلكطظ٠-٩۰-۹]/
const AR_FALL = /[رزوىيئنحجخعغمقسشصضلةےۓ](?=[\s«»،.:؛)\]]|$)|[«»]/
const LAT_TALL = /[A-Z0-9bdfhklt'’]/
const LAT_FALL = /[gjpqy,;]/
/** A line of numbers: the card's number «١ من ٤», «1 / 4». */
const NUMBERS = /^[\s\d\u0660-\u0669\u06F0-\u06F9/]*(?:من|of)?[\s\d\u0660-\u0669\u06F0-\u06F9/]*$/
/** A font string's face, as ../../web/src/v2/cards/legible.ts faceKey names it. */
export function faceKeyOf(font: string): string {
  const weight = /^\s*(\d{3})\s/.exec(font)?.[1] ?? '400'
  const fam = font
    .replace(/^.*?\d+(?:\.\d+)?px\s*/, '')
    .split(',')
    .map((x) => x.trim().replace(/^["']|["']$/g, ''))
    .find((x) => x && x !== 'Cards Salawat')
  // Amiri's NR face (web/src/v2/cards/nr.ts, add-on 0072-add198 §2): Amiri's own files, measured as Amiri
  return `${fam === 'Cards Amiri NR' ? 'Amiri Arabic' : (fam ?? '')}|${weight}`
}
/** A line's measures in a face: its advance, its ink over and under its baseline (as `baseline` places it), and, for a
 *  line measured exactly (./cards-face-metrics.json `lines`), how far its ink lies left and right of a centred point. */
export function metricsOf(t: string, font: string, baseline: string): { width: number; a: number; d: number; left?: number; right?: number } {
  const px = pxOf(font)
  const f = canvasOptions.faceMetrics ? FACE_M[faceKeyOf(font)] : undefined
  if (!f) return { width: advance(t, px), a: px * 0.8, d: px * 0.4 }
  const mid = baseline === 'middle' ? f.mid * px : 0
  const exact = f.lines?.[t]
  if (exact) return { width: exact[2] * px, a: exact[0] * px - mid, d: exact[1] * px + mid, left: exact[3] * px, right: exact[4] * px }
  const ar = ARABIC.test(t)
  let width = 0
  for (const ch of t) if (!MARK.test(ch)) width += px * (ch === ' ' ? 0.25 : ar ? f.arW : f.latW)
  const num = NUMBERS.test(t)
  const a = num ? (ar ? f.numA : f.latNumA) * px : (ar ? (AR_TALL.test(t) ? f.arTall : f.arShort) : LAT_TALL.test(t) ? f.latTall : f.latShort) * px
  const d = num ? (ar ? f.numD : f.latNumD) * px : (ar ? (AR_FALL.test(t) ? f.arFall : f.arFlat) : LAT_FALL.test(t) ? f.latFall : f.latFlat) * px
  return { width, a: a - mid, d: d + mid }
}
/** The box of a line's ink at (x, y) as aligned (in the canvas's own units). */
export function inkBoxOf(t: string, font: string, x: number, y: number, align: string, baseline: string): Box {
  const m = metricsOf(t, font, baseline)
  const c = align === 'center' ? x : align === 'right' ? x - m.width / 2 : x + m.width / 2
  const x0 = m.left !== undefined ? c - m.left : c - m.width / 2
  const x1 = m.right !== undefined ? c + m.right : c + m.width / 2
  return { x0, x1, y0: y - m.a, y1: y + m.d }
}

// MARK: - The shapes painted (canvasOptions.grounds)

type M = [number, number, number, number, number, number]
type Pt = [number, number]
type Sub = { pts: Pt[]; closed: boolean }
type Grad = { kind: 'linear' | 'radial'; c: number[]; stops: [number, string][] }
type Paint = string | Grad | { pattern: true }
/** A shape painted: filled (its subpaths by the non-zero rule) or stroked (`lw` wide), in card pixels; inside its clips;
 *  `unknown` a picture or a blend this harness does not paint (its ground is measured on pixels by the e2e). */
type Op = { kind: 'fill' | 'stroke'; evenOdd?: boolean; subs: Sub[]; paint: Paint; inv: M; alpha: number; lw: number; clips: Sub[][]; bb: [number, number, number, number]; unknown?: boolean; clear?: boolean }

const apply = (m: M, x: number, y: number): Pt => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]]
function invert(m: M): M {
  const det = m[0] * m[3] - m[1] * m[2] || 1e-12
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det]
}
const scaleOf = (m: M) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]))

/** A path being built, its points in card pixels through `tf` (the context's transform when each is added, as a canvas
 *  does), or in its own units (a Path2D, placed when it is filled). */
class PathB {
  subs: Sub[] = []
  cur: Sub | null = null
  constructor(public tf: () => M) {}
  private pt(x: number, y: number): Pt {
    return apply(this.tf(), x, y)
  }
  private last(): Pt | null {
    const p = this.cur?.pts
    return p && p.length ? p[p.length - 1] : null
  }
  /** The last point in user units (for a curve's control points). */
  private lastUser(): Pt {
    const l = this.last()
    return l ? apply(invert(this.tf()), l[0], l[1]) : [0, 0]
  }
  beginPath() {
    this.subs = []
    this.cur = null
  }
  moveTo(x: number, y: number) {
    this.cur = { pts: [this.pt(x, y)], closed: false }
    this.subs.push(this.cur)
  }
  lineTo(x: number, y: number) {
    if (!this.cur) return this.moveTo(x, y)
    this.cur.pts.push(this.pt(x, y))
  }
  closePath() {
    if (!this.cur) return
    this.cur.closed = true
    const f = this.cur.pts[0]
    this.cur = { pts: [f], closed: false }
    this.subs.push(this.cur)
  }
  rect(x: number, y: number, w: number, h: number) {
    this.moveTo(x, y)
    this.lineTo(x + w, y)
    this.lineTo(x + w, y + h)
    this.lineTo(x, y + h)
    this.closePath()
  }
  roundRect(x: number, y: number, w: number, h: number) {
    this.rect(x, y, w, h)
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw = false) {
    let sweep = a1 - a0
    if (!ccw && sweep < 0) sweep = sweep <= -2 * Math.PI ? -sweep : sweep + 2 * Math.PI * Math.ceil(-sweep / (2 * Math.PI))
    if (ccw && sweep > 0) sweep = sweep >= 2 * Math.PI ? -sweep : sweep - 2 * Math.PI * Math.ceil(sweep / (2 * Math.PI))
    if (Math.abs(sweep) > 2 * Math.PI) sweep = Math.sign(sweep) * 2 * Math.PI
    const n = Math.min(256, Math.max(8, Math.ceil((Math.abs(sweep) * r * scaleOf(this.tf())) / 6)))
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n
      const x = cx + r * Math.cos(a)
      const y = cy + r * Math.sin(a)
      if (i === 0 && !this.cur) this.moveTo(x, y)
      else this.lineTo(x, y)
    }
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw = false) {
    const n = 64
    let sweep = a1 - a0
    if (!ccw && sweep < 0) sweep += 2 * Math.PI
    if (ccw && sweep > 0) sweep -= 2 * Math.PI
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n
      const ex = rx * Math.cos(a)
      const ey = ry * Math.sin(a)
      const x = cx + ex * Math.cos(rot) - ey * Math.sin(rot)
      const y = cy + ex * Math.sin(rot) + ey * Math.cos(rot)
      if (i === 0 && !this.cur) this.moveTo(x, y)
      else this.lineTo(x, y)
    }
  }
  /** A rounded corner as its corner point (a few pixels larger than drawn: a chip's or a tile's corner holds no text). */
  arcTo(x1: number, y1: number) {
    this.lineTo(x1, y1)
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) {
    const [x0, y0] = this.lastUser()
    for (let i = 1; i <= 16; i++) {
      const t = i / 16
      const u = 1 - t
      this.lineTo(u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x, u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y)
    }
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
    const [x0, y0] = this.lastUser()
    for (let i = 1; i <= 12; i++) {
      const t = i / 12
      const u = 1 - t
      this.lineTo(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y)
    }
  }
  /** The subpaths in card pixels through `m` (a Path2D's own units placed by the context's transform). */
  placed(m: M | null): Sub[] {
    const subs = this.subs.filter((s) => s.pts.length > 1 || s.closed)
    return m ? subs.map((s) => ({ closed: s.closed, pts: s.pts.map(([x, y]) => apply(m, x, y)) })) : subs
  }
}

/** Path2D: its points in its own units (an SVG path of M, L, H, V and Z, as draw.ts's star), placed when drawn. */
class FakePath2D extends PathB {
  constructor(d?: string) {
    super(() => [1, 0, 0, 1, 0, 0])
    if (typeof d !== 'string') return
    const toks = d.match(/[MLHVZmlhvz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? []
    let cmd = 'M'
    let x = 0
    let y = 0
    for (let i = 0; i < toks.length; ) {
      if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++]
      const num = () => parseFloat(toks[i++])
      if (cmd === 'Z' || cmd === 'z') {
        this.closePath()
        continue
      }
      if (cmd === 'H') x = num()
      else if (cmd === 'V') y = num()
      else {
        x = num()
        y = num()
      }
      if (cmd === 'M') {
        this.moveTo(x, y)
        cmd = 'L'
      } else this.lineTo(x, y)
    }
  }
}

function boundsOf(subs: Sub[], pad: number): [number, number, number, number] {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const s of subs)
    for (const [x, y] of s.pts) {
      if (x < x0) x0 = x
      if (y < y0) y0 = y
      if (x > x1) x1 = x
      if (y > y1) y1 = y
    }
  return [x0 - pad, y0 - pad, x1 + pad, y1 + pad]
}
/** Whether a point is inside subpaths (each closed for filling), by the non-zero rule or the even-odd one. */
function wound(subs: Sub[], x: number, y: number, evenOdd = false): boolean {
  let w = 0
  for (const s of subs) {
    const p = s.pts
    const n = p.length
    for (let i = 0; i < n; i++) {
      const [ax, ay] = p[i]
      const [bx, by] = p[(i + 1) % n]
      if (ay <= y) {
        if (by > y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) > 0) w++
      } else if (by <= y && (bx - ax) * (y - ay) - (x - ax) * (by - ay) < 0) w--
    }
  }
  return evenOdd ? w % 2 !== 0 : w !== 0
}
function nearStroke(subs: Sub[], x: number, y: number, half: number): boolean {
  for (const s of subs) {
    const p = s.pts
    const n = s.closed ? p.length : p.length - 1
    for (let i = 0; i < n; i++) {
      const [ax, ay] = p[i]
      const [bx, by] = p[(i + 1) % p.length]
      const dx = bx - ax
      const dy = by - ay
      const l2 = dx * dx + dy * dy
      const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0
      if (Math.hypot(x - ax - t * dx, y - ay - t * dy) <= half) return true
    }
  }
  return false
}
type RGBA = [number, number, number, number]
function rgba(c: string): RGBA | null {
  const s = c.trim().toLowerCase()
  if (s.startsWith('#')) {
    const h = s.length === 4 ? [...s.slice(1)].map((x) => x + x).join('') : s.slice(1)
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a]
  }
  const m = /rgba?\(([^)]+)\)/.exec(s)
  if (m) {
    const v = m[1].split(',').map((x) => parseFloat(x))
    return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]
  }
  if (s === 'transparent') return [0, 0, 0, 0]
  if (s === 'white') return [255, 255, 255, 1]
  if (s === 'black') return [0, 0, 0, 1]
  return null
}
function colourAt(paint: Paint, inv: M, x: number, y: number): RGBA | null {
  if (typeof paint === 'string') return rgba(paint)
  if ('pattern' in paint) return [60, 60, 60, 0.03]
  if (!paint.stops.length) return null
  const [ux, uy] = apply(inv, x, y)
  let t: number
  if (paint.kind === 'linear') {
    const [x0, y0, x1, y1] = paint.c
    const dx = x1 - x0
    const dy = y1 - y0
    const l2 = dx * dx + dy * dy || 1
    t = ((ux - x0) * dx + (uy - y0) * dy) / l2
  } else {
    const [, , r0, x1, y1, r1] = paint.c
    t = (Math.hypot(ux - x1, uy - y1) - r0) / (r1 - r0 || 1)
  }
  t = Math.max(0, Math.min(1, t))
  const stops = [...paint.stops].sort((a, b) => a[0] - b[0])
  let i = 0
  while (i + 1 < stops.length && stops[i + 1][0] < t) i++
  const [ta, ca] = stops[i]
  const [tb, cb] = stops[Math.min(i + 1, stops.length - 1)]
  const A = rgba(ca)
  const B = rgba(cb)
  if (!A || !B) return null
  const k = tb > ta ? Math.max(0, Math.min(1, (t - ta) / (tb - ta))) : 0
  return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k, A[3] + (B[3] - A[3]) * k]
}

let zero = new Uint8ClampedArray(0)
type State = { font: string; fillStyle: unknown; strokeStyle: unknown; globalAlpha: number; textAlign: string; textBaseline: string; direction: string; m: M; lineWidth: number; clips: Sub[][]; gco: string; shadowColor: string; shadowBlur: number }
class FakeCtx {
  canvas: FakeCanvas
  font = '10px sans-serif'
  fillStyle: unknown = '#000000'
  strokeStyle: unknown = '#000000'
  globalAlpha = 1
  textAlign = 'start'
  textBaseline = 'alphabetic'
  direction = 'ltr'
  lineWidth = 1
  lineCap = 'butt'
  lineJoin = 'miter'
  miterLimit = 10
  lineDashOffset = 0
  globalCompositeOperation = 'source-over'
  shadowBlur = 0
  shadowColor = 'rgba(0,0,0,0)'
  shadowOffsetX = 0
  shadowOffsetY = 0
  imageSmoothingEnabled = true
  imageSmoothingQuality = 'low'
  filter = 'none'
  m: M = [1, 0, 0, 1, 0, 0]
  clips: Sub[][] = []
  path = new PathB(() => this.m)
  stack: State[] = []
  constructor(c: FakeCanvas) {
    this.canvas = c
  }
  save() {
    this.stack.push({ font: this.font, fillStyle: this.fillStyle, strokeStyle: this.strokeStyle, globalAlpha: this.globalAlpha, textAlign: this.textAlign, textBaseline: this.textBaseline, direction: this.direction, m: [...this.m] as M, lineWidth: this.lineWidth, clips: [...this.clips], gco: this.globalCompositeOperation, shadowColor: this.shadowColor, shadowBlur: this.shadowBlur })
  }
  restore() {
    const s = this.stack.pop()
    if (!s) return
    const { gco, ...rest } = s
    Object.assign(this, rest)
    this.globalCompositeOperation = gco
  }
  translate(x: number, y: number) {
    this.m[4] += this.m[0] * x + this.m[2] * y
    this.m[5] += this.m[1] * x + this.m[3] * y
  }
  scale(x: number, y: number) {
    this.m[0] *= x
    this.m[1] *= x
    this.m[2] *= y
    this.m[3] *= y
  }
  rotate(a: number) {
    this.m = mul(this.m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0])
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.m = mul(this.m, [a, b, c, d, e, f])
  }
  setTransform(a: number | { a: number; b: number; c: number; d: number; e: number; f: number } = 1, b = 0, c = 0, d = 1, e = 0, f = 0) {
    this.m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]
  }
  resetTransform() {
    this.m = [1, 0, 0, 1, 0, 0]
  }
  getTransform() {
    const [a, b, c, d, e, f] = this.m
    return { a, b, c, d, e, f }
  }
  // the path
  beginPath() {
    if (!canvasOptions.grounds) return
    this.path.beginPath()
  }
  moveTo(x: number, y: number) {
    if (!canvasOptions.grounds) return
    this.path.moveTo(x, y)
  }
  lineTo(x: number, y: number) {
    if (!canvasOptions.grounds) return
    this.path.lineTo(x, y)
  }
  closePath() {
    if (!canvasOptions.grounds) return
    this.path.closePath()
  }
  rect(x: number, y: number, w: number, h: number) {
    if (!canvasOptions.grounds) return
    this.path.rect(x, y, w, h)
  }
  roundRect(x: number, y: number, w: number, h: number) {
    if (!canvasOptions.grounds) return
    this.path.roundRect(x, y, w, h)
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number, ccw?: boolean) {
    if (!canvasOptions.grounds) return
    this.path.arc(cx, cy, r, a0, a1, ccw)
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw?: boolean) {
    if (!canvasOptions.grounds) return
    this.path.ellipse(cx, cy, rx, ry, rot, a0, a1, ccw)
  }
  arcTo(x1: number, y1: number) {
    if (!canvasOptions.grounds) return
    this.path.arcTo(x1, y1)
  }
  bezierCurveTo(a: number, b: number, c: number, d: number, e: number, f: number) {
    if (!canvasOptions.grounds) return
    this.path.bezierCurveTo(a, b, c, d, e, f)
  }
  quadraticCurveTo(a: number, b: number, c: number, d: number) {
    if (!canvasOptions.grounds) return
    this.path.quadraticCurveTo(a, b, c, d)
  }
  private paint(kind: 'fill' | 'stroke', subs: Sub[], evenOdd = false) {
    if (!canvasOptions.grounds || !subs.length) return
    const style = kind === 'fill' ? this.fillStyle : this.strokeStyle
    const paint: Paint = typeof style === 'string' ? style : style && typeof style === 'object' && 'stops' in (style as object) ? (style as Grad) : { pattern: true }
    const lw = kind === 'stroke' ? this.lineWidth * scaleOf(this.m) : 0
    const gco = this.globalCompositeOperation
    this.canvas.ops.push({ kind, evenOdd: evenOdd || undefined, subs, paint, inv: invert(this.m), alpha: this.globalAlpha, lw, clips: this.clips, bb: boundsOf(subs, lw / 2 + 1), unknown: gco !== 'source-over' || undefined })
  }
  fill(p?: unknown, rule?: unknown) {
    if (!canvasOptions.grounds) return
    this.paint('fill', p instanceof FakePath2D ? p.placed(this.m) : this.path.placed(null), p === 'evenodd' || rule === 'evenodd')
  }
  stroke(p?: unknown) {
    if (!canvasOptions.grounds) return
    this.paint('stroke', p instanceof FakePath2D ? p.placed(this.m) : this.path.placed(null))
  }
  clip(p?: unknown) {
    if (!canvasOptions.grounds) return
    this.clips = [...this.clips, p instanceof FakePath2D ? p.placed(this.m) : this.path.placed(null)]
  }
  fillRect(x: number, y: number, w: number, h: number) {
    if (!canvasOptions.grounds) return
    const b = new PathB(() => this.m)
    b.rect(x, y, w, h)
    this.paint('fill', b.placed(null))
  }
  strokeRect(x: number, y: number, w: number, h: number) {
    if (!canvasOptions.grounds) return
    const b = new PathB(() => this.m)
    b.rect(x, y, w, h)
    this.paint('stroke', b.placed(null))
  }
  clearRect(x: number, y: number, w: number, h: number) {
    if (!canvasOptions.grounds) return
    const b = new PathB(() => this.m)
    b.rect(x, y, w, h)
    const subs = b.placed(null)
    this.canvas.ops.push({ kind: 'fill', subs, paint: '#ffffff', inv: invert(this.m), alpha: 1, lw: 0, clips: this.clips, bb: boundsOf(subs, 1), clear: true })
  }
  /** Another canvas copied in (a ground drawn once and kept, draw.ts codeGround): its shapes, placed; a picture is not
   *  drawn by this harness (none loads), and a part of a canvas cut out is a ground it does not know. */
  drawImage(src: unknown, ...a: number[]) {
    if (!canvasOptions.grounds || !(src instanceof FakeCanvas)) return
    if (a.length > 4) {
      const [dx, dy, dw, dh] = a.slice(-4)
      const b = new PathB(() => this.m)
      b.rect(dx, dy, dw, dh)
      const subs = b.placed(null)
      this.canvas.ops.push({ kind: 'fill', subs, paint: '#000000', inv: invert(this.m), alpha: 1, lw: 0, clips: this.clips, bb: boundsOf(subs, 1), unknown: true })
      return
    }
    const [dx, dy, dw, dh] = a
    const sx = dw !== undefined ? dw / src.width : 1
    const sy = dh !== undefined ? dh / src.height : 1
    const place = mul(this.m, [sx, 0, 0, sy, dx, dy])
    const inv0 = invert(place)
    for (const o of src.ops) {
      const subs = o.subs.map((s) => ({ closed: s.closed, pts: s.pts.map(([x, y]) => apply(place, x, y)) }))
      const clips = [...this.clips, ...o.clips.map((c) => c.map((s) => ({ closed: s.closed, pts: s.pts.map(([x, y]) => apply(place, x, y)) })))]
      this.canvas.ops.push({ ...o, subs, clips, inv: mul(o.inv, inv0), lw: o.lw * scaleOf(place), alpha: o.alpha * this.globalAlpha, bb: boundsOf(subs, (o.lw * scaleOf(place)) / 2 + 1) })
    }
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    const g: Grad & { addColorStop: (t: number, c: string) => void } = { kind: 'linear', c: [x0, y0, x1, y1], stops: [], addColorStop: (t, c) => void g.stops.push([t, c]) }
    return g
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    const g: Grad & { addColorStop: (t: number, c: string) => void } = { kind: 'radial', c: [x0, y0, r0, x1, y1, r1], stops: [], addColorStop: (t, c) => void g.stops.push([t, c]) }
    return g
  }
  createPattern() {
    return { pattern: true }
  }
  measureText(t: string) {
    const m = metricsOf(t, this.font, this.textBaseline)
    const width = m.width
    const al = this.textAlign === 'center' ? width / 2 : this.textAlign === 'right' || (this.textAlign === 'start' && this.direction === 'rtl') || (this.textAlign === 'end' && this.direction === 'ltr') ? width : 0
    // a line measured exactly: its ink about its centre, moved to where the alignment puts the point
    if (m.left !== undefined && m.right !== undefined) return { width, actualBoundingBoxAscent: m.a, actualBoundingBoxDescent: m.d, actualBoundingBoxLeft: m.left - (width / 2 - al), actualBoundingBoxRight: m.right + (width / 2 - al) }
    return { width, actualBoundingBoxAscent: m.a, actualBoundingBoxDescent: m.d, actualBoundingBoxLeft: al, actualBoundingBoxRight: width - al }
  }
  private alignOf() {
    return this.textAlign === 'start' ? (this.direction === 'rtl' ? 'right' : 'left') : this.textAlign === 'end' ? (this.direction === 'rtl' ? 'left' : 'right') : this.textAlign
  }
  fillText(t: string, x: number, y: number) {
    // a line web/src/v2/cards/nr.ts draws as runs (Amiri's NR words among others): recorded once, whole, as given
    const line = (this as unknown as { nrLine?: { text: string; x: number; y: number; align: string; font: string; done: boolean } }).nrLine
    if (line) {
      if (line.done) return
      line.done = true
      const [font, align] = [this.font, this.textAlign]
      this.font = line.font
      this.textAlign = line.align as typeof this.textAlign
      try {
        this.fillText0(line.text, line.x, line.y)
      } finally {
        this.font = font
        this.textAlign = align
      }
      return
    }
    this.fillText0(t, x, y)
  }
  fillText0(t: string, x: number, y: number) {
    const s = Math.abs(this.m[3])
    const px = pxOf(this.font) * s
    const [X, Y] = apply(this.m, x, y)
    const align = this.alignOf()
    // a line drawn in Amiri's NR face (web/src/v2/cards/nr.ts, add-on 0072-add198 §2) recorded in the font it was given:
    // the same files, its lam ligatures off, measured as Amiri
    const rec: Rec = { text: t, font: this.font.replace('"Cards Amiri NR", ', ''), px, fill: String(this.fillStyle), alpha: this.globalAlpha, x: X, y: Y, align, baseline: this.textBaseline, w: advance(t, px) }
    if (canvasOptions.faceMetrics || canvasOptions.grounds) {
      const b = inkBoxOf(t, this.font, x, y, align, this.textBaseline)
      const [ax, ay] = apply(this.m, b.x0, b.y0)
      const [bx, by] = apply(this.m, b.x1, b.y1)
      rec.ink = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: Math.min(ay, by), y1: Math.max(ay, by) }
      rec.w = rec.ink.x1 - rec.ink.x0
      rec.bold = /^\s*[6-9]00\s/.test(this.font)
      const halo = this.canvas.halos.get(`${t}|${Math.round(X)}|${Math.round(Y)}`)
      if (halo) rec.halo = halo
      if (this.shadowBlur > 0 && (rgba(this.shadowColor)?.[3] ?? 0) > 0.5) rec.halo = this.shadowColor
      rec.canvas = this.canvas
    }
    this.canvas.recs.push(rec)
  }
  /** A halo: the line's outline in a colour of the design under it (its letters' ground). */
  strokeText(t: string, x: number, y: number) {
    if (!canvasOptions.grounds) return
    const [X, Y] = apply(this.m, x, y)
    const c = typeof this.strokeStyle === 'string' ? this.strokeStyle : ''
    if (c && this.lineWidth * scaleOf(this.m) >= 2) this.canvas.halos.set(`${t}|${Math.round(X)}|${Math.round(Y)}`, c)
  }
  getImageData(_x: number, _y: number, w: number, h: number) {
    const n = Math.max(0, Math.ceil(w) * Math.ceil(h) * 4)
    if (zero.length < n) zero = new Uint8ClampedArray(n)
    return { data: zero, width: w, height: h }
  }
  createImageData(w: number, h: number) {
    return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h }
  }
  getLineDash() {
    return []
  }
  isPointInPath() {
    return false
  }
}
const noop = () => undefined
function ctxOf(c: FakeCanvas): CanvasRenderingContext2D {
  const real = new FakeCtx(c)
  return new Proxy(real, {
    get(t, k) {
      if (k in t) {
        const v = (t as unknown as Record<string | symbol, unknown>)[k]
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v
      }
      return noop
    },
    set(t, k, v) {
      ;(t as unknown as Record<string | symbol, unknown>)[k] = v
      return true
    },
  }) as unknown as CanvasRenderingContext2D
}
export class FakeCanvas {
  width = 300
  height = 150
  dataset: Record<string, string> = {}
  recs: Rec[] = []
  ops: Op[] = []
  halos = new Map<string, string>()
  private grid: Map<number, Op[]> | null = null
  private ctx: CanvasRenderingContext2D | null = null
  getContext() {
    return (this.ctx ??= ctxOf(this))
  }
  toBlob(cb: (b: Blob | null) => void) {
    cb(null)
  }
  toDataURL() {
    return 'data:,'
  }
  /** The colour painted at a point of the card (white under everything; null on a picture or a blend this harness does
   *  not paint). A stroke thinner than `blur` each side is blended by its width (the e2e's smoothing of the ground by 6%
   *  of the line's size, r3's method). */
  groundAt(x: number, y: number, blur = 0): RGBA | null {
    const CELL = 64
    if (!this.grid) {
      this.grid = new Map()
      this.ops.forEach((o) => {
        const [x0, y0, x1, y1] = o.bb
        for (let cx = Math.floor(Math.max(-CELL * 4, x0) / CELL); cx <= Math.floor(Math.min(1080 + CELL * 4, x1) / CELL); cx++)
          for (let cy = Math.floor(Math.max(-CELL * 4, y0) / CELL); cy <= Math.floor(Math.min(1920 + CELL * 4, y1) / CELL); cy++) {
            const k = cx * 10_000 + cy
            let l = this.grid!.get(k)
            if (!l) this.grid!.set(k, (l = []))
            l.push(o)
          }
      })
    }
    let c: RGBA = [255, 255, 255, 1]
    for (const o of this.grid.get(Math.floor(x / CELL) * 10_000 + Math.floor(y / CELL)) ?? []) {
      const [x0, y0, x1, y1] = o.bb
      if (x < x0 || x > x1 || y < y0 || y > y1) continue
      const hit = o.kind === 'fill' ? wound(o.subs, x, y, o.evenOdd) : nearStroke(o.subs, x, y, Math.max(o.lw / 2, 0.5))
      if (!hit || !o.clips.every((cl) => wound(cl, x, y))) continue
      if (o.unknown) return null
      if (o.clear) {
        c = [255, 255, 255, 1]
        continue
      }
      const p = colourAt(o.paint, o.inv, x, y)
      if (!p) return null
      let a = p[3] * o.alpha
      if (o.kind === 'stroke' && blur > 0 && o.lw < 2 * blur) a *= o.lw / (2 * blur)
      c = [p[0] * a + c[0] * (1 - a), p[1] * a + c[1] * (1 - a), p[2] * a + c[2] * (1 - a), 1]
    }
    return c
  }
}
class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  set src(_v: string) {
    queueMicrotask(() => this.onerror?.())
  }
}
const g = globalThis as Record<string, unknown>
g.document = {
  createElement: (tag: string) => (tag === 'canvas' ? new FakeCanvas() : {}),
  fonts: { load: async () => [], check: () => true, add: noop, addEventListener: noop },
  documentElement: { dir: 'rtl' },
}
g.Image = FakeImage
g.Path2D = FakePath2D

// MARK: - The modules, after the canvas

type Draw = typeof import('../../web/src/v2/cards/draw')
type Model = typeof import('../../web/src/v2/cards/model')
type Legible = typeof import('../../web/src/v2/cards/legible')
type Kits = typeof import('../../web/src/v2/cards/styles')
type KitFaces = typeof import('../../web/src/v2/cards/styles/kit')
type Ill = typeof import('../../web/src/v2/cards/illuminated')
type Tpl = typeof import('../../web/src/v2/cards/templates')
export let draw: Draw
export let model: Model
export let L: Legible
export let K: Kits
export let KF: KitFaces
export let I: Ill
export let T: Tpl
let salafDeck: typeof import('../../web/src/v2/cards/decks').salafDeck
let hadithDeck: typeof import('../../web/src/v2/cards/decks').hadithDeck
export async function load() {
  draw = await import('../../web/src/v2/cards/draw')
  model = await import('../../web/src/v2/cards/model')
  L = await import('../../web/src/v2/cards/legible')
  K = await import('../../web/src/v2/cards/styles')
  KF = await import('../../web/src/v2/cards/styles/kit')
  I = await import('../../web/src/v2/cards/illuminated')
  T = await import('../../web/src/v2/cards/templates')
  ;({ salafDeck, hadithDeck } = await import('../../web/src/v2/cards/decks'))
}

// MARK: - The sets

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const LANGS = ['ar', 'en', 'ur', 'bn', 'ru'] as const
export type L5 = (typeof LANGS)[number]
export const DIR: Record<L5, 'rtl' | 'ltr'> = { ar: 'rtl', en: 'ltr', ur: 'rtl', bn: 'ltr', ru: 'ltr' }
/** The interface's short words a set carries, per language (stand-ins of the screens' own: these tests read sizes). */
export const W: Record<L5, { note: string | null; heading: string; source: string; explain: string; title: string; kicker: string }> = {
  ar: { note: null, heading: 'الآية', source: 'المصدر', explain: 'شرح أعدّه التطبيق من النصوص أعلاه، وقد يخطئ.', title: 'ماذا تفعل', kicker: 'آية اليوم' },
  en: { note: 'Text in Arabic', heading: 'The ayah', source: 'Source', explain: 'The app wrote this explanation from the texts above. It may be wrong. Read the source.', title: 'What to do', kicker: 'Ayah of the day' },
  ur: { note: 'عربی متن', heading: 'آیت', source: 'ماخذ', explain: 'یہ وضاحت ایپ نے اوپر کے متون سے لکھی ہے، اس میں غلطی ہو سکتی ہے۔ ماخذ دیکھیں۔', title: 'کیا کریں', kicker: 'آج کی آیت' },
  bn: { note: 'আরবি পাঠ', heading: 'আয়াত', source: 'উৎস', explain: 'এই ব্যাখ্যাটি অ্যাপ উপরের পাঠগুলো থেকে লিখেছে। এতে ভুল থাকতে পারে। উৎস পড়ুন।', title: 'কী করবেন', kicker: 'আজকের আয়াত' },
  ru: { note: 'Текст на арабском', heading: 'Аят', source: 'Источник', explain: 'Это пояснение приложение составило из текстов выше. Оно может ошибаться. Читайте источник.', title: 'Что делать', kicker: 'Аят дня' },
}
// Source (أ)'s text of al-Baqara 255, as D1 has it.
export const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
/** A stand-in for a text of the app's or a source's of a given length, in the language's script (the tests measure
 *  sizes and places, not words): sentences of plain words. */
export const prose = (lang: string, n: number) => {
  const s = lang === 'ar' || lang === 'ur' ? 'هذه جملة من كلمات بسيطة لقياس الحجم، وفيها فاصلة ثم تتم. ' : lang === 'bn' ? 'এটি আকার মাপার জন্য সহজ শব্দের একটি বাক্য, এতে একটি কমা আছে। ' : lang === 'ru' ? 'Это предложение из простых слов для измерения размера, с запятой. ' : 'This is a sentence of plain words to measure the size, with a comma in it. '
  return s.repeat(Math.ceil(n / s.length)).slice(0, n).replace(/\s*\S*$/, '.')
}
const meaningOf = (lang: L5) => ({ text: prose(lang === 'ar' ? 'en' : lang, 420), lang: lang === 'ar' ? 'en' : lang, dir: lang === 'ur' ? ('rtl' as const) : ('ltr' as const), by: 'QuranEnc — Translator, v1.0.0' })
export const deckBase = (lang: L5, title: string, tone: Tone, sections: Section[], extra: Partial<Deck> = {}): Deck => ({ title, lang, dir: DIR[lang], quoteNote: W[lang].note, sections, tone, fileBase: 't', kicker: W[lang].kicker, ...extra })
const ayahBlock = (lang: L5): Block => ({ kind: 'ayah', text: KURSI, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني', meaning: lang === 'ar' ? null : meaningOf(lang) })
export const arQuote = (n: number, by?: string): Block => ({ kind: 'quote', text: prose('ar', n), lang: 'ar', dir: 'rtl', by, source: 'تفسير السعدي ✦ ص ٩٥' })
export const explain = (lang: L5, n: number): Block => ({ kind: 'explain', title: W[lang].title, text: prose(lang, n), lang, dir: DIR[lang], note: W[lang].explain })

function hadithRows(lang: L5) {
  if (!HAS_HADITH) return null
  const rows = hadithLinesOf(['10108']).map((l) => JSON.parse(l) as Record<string, unknown>)
  const as = (r: Record<string, unknown> | undefined) =>
    r && { id: String(r.id), lang: String(r.lang), title: (r.title as string) ?? null, text: String(r.hadeeth), intro: null, attribution: (r.attribution as string) ?? null, grade: (r.grade as string) ?? null, explanation: (r.explanation as string) ?? null, hints: ((r.hints as string[]) ?? []).filter((h) => h.trim()), words: [], reference: null, categories: [], class: null, tier: null, version: (r.version as string) ?? null, mawquf: false, url: '' }
  const ar = as(rows.find((r) => r.lang === 'ar'))
  const tr = as(rows.find((r) => r.lang === lang && lang !== 'ar'))
  return ar ? { ar, ...(tr ? { tr } : {}) } : null
}

export const KINDS = ['ayah', 'hadith', 'name', 'salaf', 'lesson', 'answer'] as const
export type Kind = (typeof KINDS)[number]
export function deckOf(kind: Kind, lang: L5): Deck {
  if (kind === 'ayah') return deckBase(lang, 'سورة البقرة ✦ ٢٥٥', 'ayah', [{ id: 'ayah', label: W[lang].heading, heading: W[lang].heading, blocks: [ayahBlock(lang)], tone: 'ayah' }, { id: 'saadi', label: 'تفسير السعدي', heading: 'تفسير السعدي', blocks: [arQuote(1400)], tone: 'ayah' }])
  if (kind === 'hadith') {
    const pair = hadithRows(lang)
    const d = pair && hadithDeck(pair as never, lang)
    if (d) return d
    return deckBase(lang, 'حديث', 'hadith', [{ id: 'hadith', label: 'الحديث', heading: 'الحديث', blocks: [{ ...arQuote(2400, 'صحيح ✦ رواه البخاري'), big: true }], tone: 'hadith' }])
  }
  if (kind === 'name') return deckBase(lang, 'اسم الله الحفيظ', 'name', [{ id: 'meaning', label: W[lang].title, heading: W[lang].title, blocks: [arQuote(500, 'السعدي')], tone: 'name' }, { id: 'heart', label: W[lang].title, heading: W[lang].title, blocks: [explain(lang, 700)], tone: 'name' }], { shamsaName: 'الحفيظ' })
  if (kind === 'salaf') {
    const cards = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/salaf-daily.json'), 'utf8')) as { cards: { text: string }[] }).cards
    const longest = cards.reduce((a, b) => (b.text.length > a.text.length ? b : a))
    return salafDeck(longest as never, lang, W[lang].kicker)
  }
  if (kind === 'lesson') return deckBase(lang, W[lang].title, 'lesson', [1, 2, 3].map((k) => ({ id: `step${k}`, label: `${W[lang].title} ${k}`, heading: `${W[lang].title} ${k}`, blocks: [explain(lang, 300 * k)], tone: 'lesson' as Tone })))
  return deckBase(lang, W[lang].title, 'answer', [
    { id: 'ayah', label: W[lang].heading, heading: W[lang].heading, blocks: [ayahBlock(lang)], tone: 'answer' },
    { id: 'tafsir', label: 'تفسير الميسر', heading: 'تفسير الميسر', blocks: [arQuote(600)], tone: 'answer' },
    { id: 'explain', label: W[lang].title, heading: W[lang].title, blocks: [explain(lang, 900)], tone: 'answer' },
  ])
}

export const optsOf = (deck: Deck, shape: Shape, style: Style, pages: Page[], opt?: CardOpts) => ({ deck, shape, style, pages, opt, corner: deck.lang === 'ar' ? '{i} من {n}' : '{i} / {n}', appName: deck.lang === 'ar' || deck.lang === 'ur' ? '«مسلم»' : 'Muslim', storeLine: 'مسلم ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6753180196', scanHint: 'Scan the code to get the app', partOf: 'الجزء {i} من {n}' })

// MARK: - The roles of what a card writes

/** Each string of a set by the least size its role allows: the body (the texts), the source lines, the rest (31). */
export function rolesOf(deck: Deck): { body: string[]; source: string[]; chrome: string[] } {
  const body: string[] = []
  const source: string[] = []
  const chrome: string[] = []
  for (const s of deck.sections)
    for (const b of s.blocks) {
      chrome.push(s.heading, b.kind === 'explain' ? b.title : (b.label ?? ''))
      body.push(b.text)
      if (b.kind === 'ayah') source.push(b.ref, b.source, b.meaning?.text ?? '', b.meaning?.by ?? '')
      else if (b.kind === 'quote') source.push(b.by ?? '', b.source)
      else source.push(b.note ?? '')
      if (b.kind === 'quote' && b.context) body.push(b.context)
    }
  if (deck.quoteNote) source.push(deck.quoteNote)
  return { body, source: source.filter(Boolean), chrome: chrome.filter(Boolean) }
}
export const squash = (t: string) => t.replace(/\s+/g, ' ').trim()
/** The role of a written line: the smallest of the roles whose strings hold it (a line that could be a heading's is
 *  held to the chrome's least size). */
export function roleFor(line: string, roles: { body: string[]; source: string[]; chrome: string[] }, page: Page['kind']): 'body' | 'source' | 'chrome' {
  const l = squash(line)
  // the cover and the closing card: the title, the kicker, the name, the number, the store's lines
  if (page !== 'body' || roles.chrome.some((x) => squash(x).includes(l))) return 'chrome'
  const inSource = roles.source.some((x) => squash(x).includes(l))
  const inBody = roles.body.some((x) => squash(x).includes(l))
  if (inBody && !inSource && l.length > 2) return 'body'
  if (inSource) return 'source'
  return 'chrome'
}
/** The least size a written line may have (its role's, ../../web/src/v2/cards/legible.ts). */
export function leastFor(line: string, roles: { body: string[]; source: string[]; chrome: string[] }, page: Page['kind']): number {
  return L.minPx(roleFor(line, roles, page))
}

/** `chrome`: the short lines as a screen gives them (the corner, the app's name, the store's line and the hint in the
 *  set's language), instead of the stand-ins of optsOf. */
export async function drawn(deck: Deck, shape: Shape, style: Style, opt?: CardOpts, chrome?: Partial<ReturnType<typeof optsOf>>) {
  const pages = draw.layoutFor(deck, shape, deck.sections, style, opt)
  const cs = (await draw.drawCards({ ...optsOf(deck, shape, style, pages, opt), ...chrome }, 1)) as unknown as FakeCanvas[]
  return { pages, cards: cs.map((c, i) => ({ page: pages[i], star: c.dataset.star, emblem: c.dataset.emblem, wells: c.dataset.wells, inkLines: c.dataset.inkLines, canvas: c, recs: c.recs.filter((r) => r.text.trim() && (L.parseColor(r.fill)[3] * r.alpha >= 0.3)) })) }
}

/** The grounds a text of the three first designs may lie on (draw.ts: the lapis; the paper and its grain; a tone with
 *  its lattice, the large star, the band, a reference's pill; the sand of the closing card; the gold star). */
export function groundsOf(style: Style, tone: Tone, page: Page['kind'], fill: string): string[] {
  const hex = (c: number[]) => `#${c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
  if (style === 'manuscript') return [draw.LAPIS_SOLID]
  if (style === 'paper') return ['#f3ece0', hex(L.over('rgba(60,60,60,0.03)', '#f3ece0'))]
  if (page === 'closing') return [draw.SAND]
  if (Object.values(draw.TONE_ON_GOLD).includes(fill) && fill !== '#ffffff') return ['#f2c14e']
  const t = draw.TONES[tone]
  const lat = L.over('rgba(255,255,255,0.09)', t)
  const star = L.over(`rgba(255,255,255,${draw.GEO_STAR_ALPHA})`, lat)
  return [hex(lat), hex(star), hex(L.over('rgba(0,0,0,0.18)', lat)), hex(L.over('rgba(0,0,0,0.2)', star))]
}

/** Whether any point of a line's box (its corners, its edges' middles, its centre) lies inside «الهندسة»'s cover star. */
export function onStar(r: Rec, [sx, top, size]: [number, number, number]): boolean {
  const poly = draw.STAR_POINTS.map(([x, y]) => [sx + (x * size) / 100, top + (y * size) / 100])
  const inside = (x: number, y: number) => {
    let c = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i]
      const [xj, yj] = poly[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
    }
    return c
  }
  const x0 = r.align === 'center' ? r.x - r.w / 2 : r.align === 'right' ? r.x - r.w : r.x
  const y0 = r.y - r.px * 0.5
  const y1 = r.y + r.px * 0.5
  return [x0, (x0 + x0 + r.w) / 2, x0 + r.w].some((x) => [y0, (y0 + y1) / 2, y1].some((y) => inside(x, y)))
}

// MARK: - The checks of one set drawn (add-on 0072-add163 §٤)

/** The colours a text may lie on, in a design, on a card of a kind; null where the ground is the art's own picture
 *  (the art designs' covers and closing cards: measured on their pixels by web/e2e/v2-0072-cards-158.spec.ts). */
export function groundsFor(style: Style, page: Page, tone: Tone, r: Rec, deck: Deck, emblem?: string): string[] | null {
  const kit = K.kitOf(style)
  if (kit.look) {
    const g = kit.look.grounds
    if (page.kind === 'cover' && emblem && deck.shamsaName && squash(deck.shamsaName).includes(squash(r.text))) return [emblem.split('|')[1]]
    // a cover with no name: its kicker in the emblem's shape, in the name's ink (add-on 0072-add170, decision 61)
    if (page.kind === 'cover' && emblem && !deck.shamsaName && deck.kicker && r.fill === emblem.split('|')[0] && squash(deck.kicker).includes(squash(r.text))) return [emblem.split('|')[1]]
    // a round's cover: its title in the emblem's shape, in the emblem's ink (add-ons 0072-add192 to 0072-add204)
    if (page.kind === 'cover' && emblem && !deck.shamsaName && kit.look.round && r.fill === emblem.split('|')[0] && squash(deck.title).includes(squash(r.text))) return [emblem.split('|')[1]]
    if (kit.look.chip && r.fill === kit.look.chip.ink) return [kit.look.chip.fill]
    return page.kind === 'body' ? g.body : page.kind === 'cover' ? g.cover : g.closing
  }
  if (style === 'manuscript' || style === 'paper' || style === 'geometry') return groundsOf(style, tone, page.kind, r.fill)
  if (page.kind !== 'body') return null
  // a text card's window: its material's colour (add-on 0072-add171, ../../web/src/v2/cards/templates.ts), the same at
  // every size; «كوفي»'s page is its cover's picture-free ground, measured by the e2e
  const t = T.textShape(style as Parameters<typeof T.textShape>[0], 'post', 1080, 1440)
  return t ? t.grounds : null
}

/** The least line height of a font string's face (./styles/kit.ts FACES), or null (Hafs, the interface's faces). */
export function leastLh(font: string): number | null {
  for (const f of Object.values(KF.FACES)) if (font.endsWith(f.stack) && font.startsWith(`${f.weight} `)) return f.lh
  return null
}

/** Every fault of a set drawn in a design at a size with the options: a text under its least size, under 4.5:1 on a
 *  ground it may lie on, in its app's bands on a story, two lines of one face nearer than its least line height, an
 *  ayah's words in another face than the Complex's Hafs. */
export async function faultsOf(kind: Kind, lang: L5, style: Style, shape: Shape, opt: CardOpts): Promise<{ bad: string[]; lines: number }> {
  const deck = deckOf(kind, lang)
  const roles = rolesOf(deck)
  const bad: string[] = []
  let lines = 0
  const { cards } = await drawn(deck, shape, style, opt)
  const H = model.SIZES[shape].h
  const band = L.SAFE[shape]
  const ayahs = deck.sections.flatMap((s) => s.blocks.filter((b) => b.kind === 'ayah').map((b) => squash(b.text)))
  cards.forEach(({ page, recs, star, emblem, inkLines }, k) => {
    const tone = page.kind === 'body' ? (page.section.tone ?? deck.tone) : deck.tone
    // a large saying's lines (draw.ts heroPlan, the rounds of add-ons 0072-add184 to 0072-add204): set apart by their own
    // ink, LINE_GAP of it at the least, measured on the card (inkSpacing), not by their face's least line height
    const byInk = new Set((JSON.parse(inkLines ?? '[]') as [string, string][]).map(([a, b]) => `${a}\n${b}`))
    recs.forEach((r, j) => {
      lines++
      const at = `${kind} ${lang} ${style} ${shape} ${opt.size}/${opt.urdu} card ${k + 1} (${page.kind}) «${r.text.slice(0, 24)}»`
      const least = leastFor(r.text, roles, page.kind)
      if (r.px < least - 0.01) bad.push(`${at}: ${r.px}px < ${least}`)
      // the shamsa's name on its picture (the medallion's light disc), measured on its pixels apart
      const onPicture = style === 'manuscript' && page.kind === 'cover' && r.fill === '#1e3a6b'
      if (style === 'geometry' && page.kind === 'cover') {
        const on = !!star && onStar(r, star.split(',').map(Number) as [number, number, number])
        if (r.fill === '#ffffff' && on) bad.push(`${at}: white on the gold star`)
      }
      const grounds = onPicture ? [] : groundsFor(style, page, tone, r, deck, emblem)
      for (const gr of grounds ?? []) {
        const c = L.contrast(r.fill, gr, r.alpha)
        if (c < L.MIN_CONTRAST) bad.push(`${at}: ${r.fill}@${r.alpha} on ${gr} ${c.toFixed(2)}:1`)
      }
      if (model.isStory(shape)) {
        const half = r.px * 0.6
        const x0 = r.align === 'center' ? r.x - r.w / 2 : r.align === 'right' ? r.x - r.w : r.x
        const top = r.baseline === 'alphabetic' ? r.y - r.px * 0.8 : r.y - half
        const bottom = r.baseline === 'alphabetic' ? r.y + r.px * 0.3 : r.y + half
        if (top < band.top || bottom > H - band.bottom) bad.push(`${at}: y ${Math.round(top)}–${Math.round(bottom)} in the app's band`)
        if (x0 < band.side - 1 || x0 + r.w > 1080 - band.side + 1) bad.push(`${at}: x ${Math.round(x0)}–${Math.round(x0 + r.w)} in the side band`)
      }
      // two lines of one face, one under the other: never nearer than the face's least line height
      const next = recs[j + 1]
      const lh = leastLh(r.font)
      if (next && lh && !byInk.has(`${r.text}\n${next.text}`) && next.font === r.font && next.align === r.align && Math.abs(next.x - r.x) < 1 && next.y > r.y && next.y - r.y < r.px * 4) {
        if (next.y - r.y < lh * r.px - 0.6) bad.push(`${at}: lines ${(next.y - r.y).toFixed(1)} px apart < ${lh} × ${r.px}`)
      }
      // the Quran in the Complex's Hafs face, in every design
      const t = squash(r.text)
      if (t.length > 6 && ayahs.some((a) => a.includes(t)) && !/Cards Hafs/.test(r.font)) bad.push(`${at}: an ayah's words in ${r.font}`)
    })
  })
  return { bad, lines }
}
