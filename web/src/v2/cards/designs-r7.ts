// The five designs of r7 (add-on 0072-add107; relay/w1/0072-review-queue/card-designs-0072/r7/spec.md, and its
// drawing scripts, ported here as they are): «تشجير» (CMA 1924.746.1.a, its shamsa), «النجمة المملوكية» (a Mamluk
// frontispiece drawn in code, the colours of CMA 1927.378), «زليج» (a Marinid stucco arch drawn in code over a dado of
// the Alhambra's plate XLIX), «إزنيق» (an Ottoman tile cartouche drawn in code, the colours of CMA 1915.651) and «كوفي»
// (a Kufic Qur'an page on parchment drawn in code after CMA 1993.39, no piece of the folio). The post card's numbers
// are r7's; the story and the square follow the spec's proposals: the same text room and scale, the art grown or
// shrunk around it, nothing stretched. Each design's text is written inside the frame that carries writing in its art
// (the shamsa, the star, the arch, the cartouche, the page), as a rectangle inside it: the lines from their middle.
// No person and no animal: stars, straps, lattices, flowers, leaves, braids and palmettes only.
import type { Shape } from './model'
import { R7, ILL_SIZES, type IllShape, type IllStyle, type Rect, type Slot } from './illuminated'

/** The short lines' faces (self-hosted, registered by draw.ts loadFonts under these names). */
export const SCHEHERAZADE = '"Cards Scheherazade", "IBM Plex Sans Arabic", serif'
export const REEM_KUFI = '"Cards Reem Kufi", "IBM Plex Sans Arabic", serif'
export const BOUAZZI = '"Cards Bouazzi", "IBM Plex Sans Arabic", serif'

// MARK: - Geometry (r7 engine.js G)

export type P = [number, number]
export const G = {
  rng(seed: number) {
    let s = seed >>> 0
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0
      return s / 4294967296
    }
  },
  poly(ctx: CanvasRenderingContext2D, pts: P[]) {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.closePath()
  },
  /** An n-point star, its tips at radius R, its notches at r, the first tip at angle rot. */
  star(cx: number, cy: number, n: number, R: number, r: number, rot = -Math.PI / 2): P[] {
    const p: P[] = []
    for (let i = 0; i < 2 * n; i++) {
      const a = rot + (i * Math.PI) / n
      const rr = i % 2 ? r : R
      p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)])
    }
    return p
  },
  /** The eight-point star of a square and a diamond (khatam). */
  khatam(cx: number, cy: number, R: number, rot = -Math.PI / 2): P[] {
    return G.star(cx, cy, 8, R, (R * Math.SQRT1_2) / Math.cos(Math.PI / 8), rot)
  },
  pol(cx: number, cy: number, a: number, r: number): P {
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  },
  rgb(h: string) {
    return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  },
  mix(a: string, b: string, t: number) {
    const A = G.rgb(a)
    const B = G.rgb(b)
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
  },
}

/** The sizes of the five (r7 §0.2: the ayah at 1.8; its least size here, grown to fill when alone, up to 160). */
const SIZES = (ayah: number, small = false) => ({
  ayah,
  ayahLh: 1.8,
  ayahMax: 160,
  bigQuote: small ? 40 : 44,
  txt: small ? 36 : 40,
  explain: small ? 34 : 38,
  latin: small ? 30 : 32,
  ref: small ? 30 : 32,
  label: small ? 30 : 32,
  gap: small ? 28 : 32,
  refGap: small ? 14 : 16,
  chrome: 28,
})
ILL_SIZES.tashjir = SIZES(40, true)
ILL_SIZES.mamluk = SIZES(46)
ILL_SIZES.zellige = SIZES(46)
ILL_SIZES.iznik = SIZES(44)
ILL_SIZES.kufic = SIZES(64)

const base = (style: IllStyle, body: Rect, crown: Slot, foot: Slot, x: Partial<IllShape>): IllShape => ({
  style,
  sx: 0,
  sy: 0,
  sw: 0,
  sh: 0,
  body,
  crown,
  foot,
  center: true,
  specks: [],
  ink: '#000000',
  srcInk: '#000000',
  shadow: null,
  deco: SCHEHERAZADE,
  qrInk: '#000000',
  qrTile: '#ffffff',
  ...x,
})

// MARK: - A. «تشجير»

/** CMA 1924.746.1.a, full px (1291, 1550)–(3391, 5300.8) at the cards' one scale 1080/2100, in web/public: the post
 *  shows its rows 360–1800, the square 324–1404, the story 0–1920 (r7: post (1291, 2250)–(3391, 5050); the story's and
 *  the square's tops moved by a few source px so the three fall on whole card pixels). */
export const TASHJIR_TOP: Record<Shape, number> = { post: 360, story: 0, snap: 0, square: 324 }

/** The page and its border as r7 drew them (the crop 1:1 from the shipped file, the rules by code): what the card
 *  shows outside the shamsa, byte for byte (r8 spec §4; e2e/v2-0072-cards-illuminated). */
export function tashjirPage(ctx: CanvasRenderingContext2D, W: number, H: number, art: HTMLImageElement | null, top: number) {
  ctx.fillStyle = '#c9a96a'
  ctx.fillRect(0, 0, W, H)
  if (art) ctx.drawImage(art, 0, top, W, H, 0, 0, W, H)
  // the page's border (add-on 0072-add106 §3): a gold band between black rules, a fine black rule inside
  ctx.save()
  ctx.lineJoin = 'miter'
  ctx.strokeStyle = '#b29757'
  ctx.lineWidth = 13
  ctx.strokeRect(22.5, 22.5, W - 45, H - 45)
  ctx.strokeStyle = '#030302'
  ctx.lineWidth = 2
  ctx.strokeRect(15, 15, W - 30, H - 30)
  ctx.strokeRect(30, 30, W - 60, H - 60)
  ctx.lineWidth = 1.2
  ctx.strokeRect(38, 38, W - 76, H - 76)
  ctx.restore()
}

// r8 spec §3: the shamsa's gold darkened in linear light by a tone curve with a shoulder under C, so white on any of
// its pixels reaches 1.05 / (C + 0.05) = 4.67:1; the chroma about the new luminance ×1.35; the edge feathered by the
// mask's alpha. The text's ink stays white (add-on 0072-add108 §2): only the ground under it changes.
const TC = 0.175
const TK = 0.7 * TC
const TA = 0.3338
const TSAT = 1.35
const LIN = new Float64Array(256).map((_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})
const enc = (v: number) => {
  v = Math.max(0, Math.min(1, v))
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
}
const tone = (Y: number) => {
  const t = TA * Y
  return t <= TK ? t : TC - (TC - TK) * Math.exp(-(t - TK) / (TC - TK))
}

/** The shamsa darkened in place on a card drawn at scale 1: `mask` the shipped 8-bit mask (1080 × 1440, aligned to the
 *  post), drawn `dy` lower on the story and the square. */
export function darkenShamsa(ctx: CanvasRenderingContext2D, H: number, mask: HTMLImageElement, dy: number) {
  // the mask's bounding box on the post: x 221–835, y 50–900 (r8 spec §2)
  const x0 = 216
  const y0 = Math.max(0, 46 + dy)
  const w = 624
  const h = Math.min(H, 906 + dy) - y0
  const mc = document.createElement('canvas')
  mc.width = w
  mc.height = h
  const mx = mc.getContext('2d', { willReadFrequently: true })!
  mx.drawImage(mask, x0, y0 - dy, w, h, 0, 0, w, h)
  const m = mx.getImageData(0, 0, w, h).data
  const im = ctx.getImageData(x0, y0, w, h)
  const d = im.data
  for (let i = 0; i < w * h; i++) {
    const al = m[i * 4] / 255
    if (!al) continue
    const r = LIN[d[i * 4]]
    const g = LIN[d[i * 4 + 1]]
    const b = LIN[d[i * 4 + 2]]
    const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const Yn = tone(Y)
    const f = Y > 0 ? Yn / Y : 1
    let nr = Math.max(0, Yn + TSAT * (r * f - Yn))
    let ng = Math.max(0, Yn + TSAT * (g * f - Yn))
    let nb = Math.max(0, Yn + TSAT * (b * f - Yn))
    const Y2 = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb
    if (Y2 > 0) {
      nr *= Yn / Y2
      ng *= Yn / Y2
      nb *= Yn / Y2
    }
    d[i * 4] = enc(r + al * (nr - r))
    d[i * 4 + 1] = enc(g + al * (ng - g))
    d[i * 4 + 2] = enc(b + al * (nb - b))
  }
  ctx.putImageData(im, x0, y0)
}

/** A canvas of the shamsa's gold darkened whole by the same curve (the text card's window, add-on 0072-add171: its
 *  material the cover's own darkened gold). */
export function darkenCanvas(c: HTMLCanvasElement) {
  const g = c.getContext('2d', { willReadFrequently: true })!
  const im = g.getImageData(0, 0, c.width, c.height)
  const d = im.data
  for (let i = 0; i < c.width * c.height; i++) {
    const r = LIN[d[i * 4]]
    const gg = LIN[d[i * 4 + 1]]
    const b = LIN[d[i * 4 + 2]]
    const Y = 0.2126 * r + 0.7152 * gg + 0.0722 * b
    const Yn = tone(Y)
    const f = Y > 0 ? Yn / Y : 1
    let nr = Math.max(0, Yn + TSAT * (r * f - Yn))
    let ng = Math.max(0, Yn + TSAT * (gg * f - Yn))
    let nb = Math.max(0, Yn + TSAT * (b * f - Yn))
    const Y2 = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb
    if (Y2 > 0) {
      nr *= Yn / Y2
      ng *= Yn / Y2
      nb *= Yn / Y2
    }
    d[i * 4] = enc(nr)
    d[i * 4 + 1] = enc(ng)
    d[i * 4 + 2] = enc(nb)
  }
  g.putImageData(im, 0, 0)
}

/** Each size's page with its shamsa darkened, made once (the same for every card of that size). */
const tashjirGround = new Map<string, HTMLCanvasElement>()

R7.tashjir = (shape, W, H) => {
  const top = TASHJIR_TOP[shape]
  const dy = 360 - top
  // r8 spec §1: the text inside the shamsa mask eroded 14 px (y 79–877 on the post, its axis x 540); here the widest
  // rectangle on that axis at least 440 wide, x 320–760, y 302–651; the card's number in the shamsa above it, the
  // app's name below it, both inside the mask.
  const body: Rect = { x0: 320, x1: 760, top: 302 + dy, bottom: 651 + dy }
  return base('tashjir', body, { cx: 540, y0: 252 + dy, y1: 288 + dy, w: 300 }, { cx: 540, y0: 666 + dy, y1: 702 + dy, w: 300 }, {
    src: '/art/cards/cards-tashjir.webp',
    src2: '/art/cards/cards-tashjir-mask.png',
    sx: 0,
    sy: top,
    sw: W,
    sh: H,
    // r8 (Talal, add-on 0072-add110): every text pure white, no outline, no shadow
    ink: '#ffffff',
    srcInk: '#ffffff',
    deco: SCHEHERAZADE,
    qrInk: '#2a2414',
    qrTile: '#f4ead0',
    draw(ctx, W, H, art, mask) {
      if (!art || !mask) {
        tashjirPage(ctx, W, H, art, top)
        return
      }
      let g = tashjirGround.get(shape)
      if (!g) {
        g = document.createElement('canvas')
        g.width = W
        g.height = H
        const gx = g.getContext('2d', { willReadFrequently: true })!
        tashjirPage(gx, W, H, art, top)
        darkenShamsa(gx, H, mask, dy)
        tashjirGround.set(shape, g)
      }
      ctx.drawImage(g, 0, 0)
    },
  })
}

// MARK: - B. «النجمة المملوكية»

export const MP = { burg: '#5b2926', burgDark: '#451a1c', gold: '#ccb062', goldDark: '#a78040', goldLight: '#f6e497', green: '#607665', slate: '#535a63', slateDark: '#343841', ivory: '#ebdfc7' }

R7.mamluk = (shape, W, H) => {
  const FH = H - 190
  const C: P = [W / 2, FH / 2 - 3]
  const R0 = shape === 'square' ? 0.45 * FH : 486
  const R1 = (R0 * 574) / 486
  const k = R0 / 486
  const ang = (i: number) => -Math.PI / 2 + (i * Math.PI) / 4
  const T = (i: number) => G.pol(C[0], C[1], ang(i), R0)
  const N = (i: number) => G.pol(C[0], C[1], ang(i) + Math.PI / 8, (R0 * Math.SQRT1_2) / Math.cos(Math.PI / 8))
  const O = (i: number) => G.pol(C[0], C[1], ang(i) + Math.PI / 8, R1)
  const far = (a: P, b: P, t = 6): P => [a[0] + (a[0] - b[0]) * t, a[1] + (a[1] - b[1]) * t]
  const inner = (R0 - 30 - 26) * Math.SQRT1_2
  const body: Rect = { x0: C[0] - inner, x1: C[0] + inner, top: C[1] - inner, bottom: C[1] + inner }
  return base('mamluk', body, { cx: 340, y0: FH + 56, y1: H - 62, w: 340 }, { cx: 740, y0: FH + 56, y1: H - 62, w: 340 }, {
    ink: MP.goldLight,
    srcInk: MP.ivory,
    deco: REEM_KUFI,
    qrInk: MP.burgDark,
    qrTile: MP.ivory,
    draw(ctx, W, H) {
      const strap = (draw: () => void, w = 13) => {
        ctx.lineJoin = 'miter'
        ctx.miterLimit = 10
        ctx.lineCap = 'butt'
        ctx.strokeStyle = MP.burgDark
        ctx.lineWidth = w + 5
        draw()
        ctx.stroke()
        ctx.strokeStyle = MP.gold
        ctx.lineWidth = w
        draw()
        ctx.stroke()
        ctx.strokeStyle = MP.goldLight
        ctx.lineWidth = 1.6
        draw()
        ctx.stroke()
      }
      const line = (a: P, b: P) => () => {
        ctx.beginPath()
        ctx.moveTo(...a)
        ctx.lineTo(...b)
      }
      const smallStar = (x: number, y: number, r: number, fill = MP.burg) => {
        const rot = -Math.PI / 2 + Math.PI / 8
        G.poly(ctx, G.khatam(x, y, r, rot))
        ctx.fillStyle = fill
        ctx.fill()
        strap(() => G.poly(ctx, G.khatam(x, y, r, rot)), 7)
        G.poly(ctx, G.khatam(x, y, r * 0.5, rot))
        ctx.fillStyle = MP.ivory
        ctx.fill()
        G.poly(ctx, G.star(x, y, 4, r * 0.22, r * 0.09, rot))
        ctx.fillStyle = MP.goldDark
        ctx.fill()
      }
      ctx.fillStyle = MP.slateDark
      ctx.fillRect(0, 0, W, FH)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, FH)
      ctx.clip()
      for (let i = 0; i < 8; i++) {
        G.poly(ctx, [O(i), far(O(i), T(i)), far(O(i), C, 3), far(O(i), T(i + 1))])
        ctx.fillStyle = MP.burg
        ctx.fill()
      }
      for (let i = 0; i < 8; i++) {
        const j = i - 1 < 0 ? 7 : i - 1
        G.poly(ctx, [T(i), O(i), far(O(i), T(i + 1)), far(T(i), C, 3), far(O(j), T(j)), O(j)])
        ctx.fillStyle = MP.green
        ctx.fill()
      }
      for (let i = 0; i < 8; i++) {
        G.poly(ctx, [N(i), T(i), O(i), T(i + 1)])
        ctx.fillStyle = MP.slate
        ctx.fill()
      }
      // the silk's field of small stars, gold hairlines
      ctx.save()
      ctx.globalAlpha = 0.5
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 1.6
      const p = 92
      for (let j = -1; j <= Math.ceil(FH / p) + 1; j++)
        for (let i = -1; i <= Math.ceil(W / p) + 1; i++) {
          const x = C[0] + (i - Math.round(C[0] / p)) * p
          const y = C[1] + (j - Math.round(C[1] / p)) * p
          G.poly(ctx, G.khatam(x, y, p * 0.5))
          ctx.stroke()
          G.poly(ctx, G.khatam(x, y, p * 0.2))
          ctx.stroke()
        }
      ctx.restore()
      for (let i = 0; i < 8; i++) strap(line(T(i), far(T(i), C, 3)), 9)
      for (let i = 0; i < 8; i++) {
        strap(line(T(i), far(O(i), T(i))))
        strap(line(T(i + 1), far(O(i), T(i + 1))))
      }
      for (let i = 0; i < 8; i++)
        strap(() => {
          ctx.beginPath()
          ctx.moveTo(...T(i))
          ctx.lineTo(...N(i))
          ctx.lineTo(...T(i + 1))
        }, 9)
      for (let i = 0; i < 8; i++) {
        const q = O(i)
        smallStar(q[0], q[1], 46 * k)
      }
      for (const [x, y] of [
        [0, 0],
        [W, 0],
        [0, FH],
        [W, FH],
      ])
        smallStar(x, y, 132 * k)
      ctx.restore()
      // the shamsa
      const star = G.khatam(C[0], C[1], R0)
      G.poly(ctx, star)
      ctx.fillStyle = MP.burg
      ctx.fill()
      strap(() => G.poly(ctx, star), 15)
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 2.5
      G.poly(ctx, G.khatam(C[0], C[1], R0 - 30))
      ctx.stroke()
      // the inscription panel under the field
      ctx.fillStyle = MP.burg
      ctx.fillRect(0, FH, W, H - FH)
      strap(line([0, FH], [W, FH]), 13)
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 2.5
      ctx.strokeRect(36, FH + 30, W - 72, H - FH - 66)
      for (const x of [86, W - 86]) smallStar(x, (FH + H) / 2 - 3, 34, MP.slateDark)
      // the binding (add-on 0072-add106 §3)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, H)
      ctx.rect(22, 22, W - 44, H - 44)
      ctx.fillStyle = MP.burgDark
      ctx.fill('evenodd')
      ctx.restore()
      strap(() => {
        ctx.beginPath()
        ctx.rect(22, 22, W - 44, H - 44)
      }, 7)
      ctx.strokeStyle = MP.goldDark
      ctx.lineWidth = 2
      ctx.strokeRect(8, 8, W - 16, H - 16)
      for (const [x, y] of [
        [22, 22],
        [W - 22, 22],
        [22, H - 22],
        [W - 22, H - 22],
      ])
        smallStar(x, y, 20, MP.slateDark)
    },
  })
}

// MARK: - C. «زليج»

export const Z = { paper: '#e7e0b1', paperLight: '#f2f3cd', field: '#d7d0a7', navy: '#031418', brown: '#523b31', orange: '#d98d12' }
export const BETA = (24 * Math.PI) / 180

R7.zellige = (shape, W, H) => {
  const kk = shape === 'square' ? 0.8 : 1
  const DADO = H - 234
  const BAND: [number, number] = [DADO - 132, DADO - 30]
  const ARCH_BOT = DADO - 160
  const A: P = [W / 2, shape === 'square' ? 430 : shape === 'story' ? 680 : 560]
  const ri = 330 * kk
  const re = 404 * kk
  const lobeDepth = 16 * kk
  const jambX = (r: number) => r * Math.cos(BETA)
  const springY = A[1] + ri * Math.sin(BETA)
  const jh = jambX(ri) - 30
  const r = ri - 30
  const body: Rect = { x0: A[0] - jh, x1: A[0] + jh, top: A[1] - Math.sqrt(r * r - jh * jh), bottom: ARCH_BOT - 30 }
  const slot = (cx: number): Slot => ({ cx, y0: BAND[0] + 16, y1: BAND[1] - 16, w: 320 })
  return base('zellige', body, slot(300), slot(780), {
    src: '/art/cards/cards-zellige-dado.webp',
    ink: '#052d11',
    srcInk: '#052d11',
    deco: BOUAZZI,
    qrInk: '#052d11',
    qrTile: Z.paperLight,
    draw(ctx, W, H, art) {
      const deep = G.mix(Z.paper, Z.brown, 0.55)
      const relief = (path: () => void, w = 2.4) => {
        ctx.save()
        ctx.lineWidth = w
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.translate(1.3, 1.3)
        ctx.strokeStyle = deep
        path()
        ctx.stroke()
        ctx.translate(-2.4, -2.4)
        ctx.strokeStyle = Z.paperLight
        path()
        ctx.stroke()
        ctx.restore()
      }
      const opening = (rr = ri, lobes = true) => {
        const n = 17
        const a0 = Math.PI - BETA
        const span = (BETA + 2 * Math.PI - a0) / n
        ctx.beginPath()
        ctx.moveTo(A[0] - jambX(rr), ARCH_BOT)
        ctx.lineTo(A[0] - jambX(rr), A[1] + rr * Math.sin(BETA))
        for (let i = 0; i < n; i++) {
          const ta = a0 + i * span
          const tb = ta + span
          if (!lobes) {
            ctx.arc(A[0], A[1], rr, ta, tb, false)
            continue
          }
          const pa = G.pol(A[0], A[1], ta, rr)
          const pb = G.pol(A[0], A[1], tb, rr)
          const pm = G.pol(A[0], A[1], (ta + tb) / 2, rr + lobeDepth * 2)
          ctx.lineTo(...pa)
          ctx.quadraticCurveTo(pm[0], pm[1], pb[0], pb[1])
        }
        ctx.lineTo(A[0] + jambX(rr), ARCH_BOT)
        ctx.closePath()
      }
      const sebka = (x0: number, y0: number, x1: number, y1: number, cw: number, ch: number) => {
        for (let j = 0, y = y0; y < y1 + ch; j++, y += ch / 2)
          for (let x = x0 + (j % 2 ? cw / 2 : 0); x < x1 + cw; x += cw) {
            relief(() => {
              ctx.beginPath()
              ctx.moveTo(x - cw / 2, y)
              ctx.quadraticCurveTo(x - cw * 0.18, y - ch * 0.12, x, y - ch / 2)
              ctx.quadraticCurveTo(x + cw * 0.18, y - ch * 0.12, x + cw / 2, y)
              ctx.quadraticCurveTo(x + cw * 0.18, y + ch * 0.12, x, y + ch / 2)
              ctx.quadraticCurveTo(x - cw * 0.18, y + ch * 0.12, x - cw / 2, y)
            }, 2)
            relief(() => {
              ctx.beginPath()
              ctx.arc(x, y, Math.min(cw, ch) * 0.07, 0, 2 * Math.PI)
            }, 1.6)
          }
      }
      ctx.fillStyle = Z.paper
      ctx.fillRect(0, 0, W, DADO)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, BAND[0] - 14)
      ctx.clip()
      sebka(0, 70, W, BAND[0], 64, 92)
      ctx.restore()
      ctx.fillStyle = Z.paper
      ctx.fillRect(0, 0, W, 64)
      for (let x = -20; x < W + 40; x += 60)
        relief(() => {
          ctx.beginPath()
          ctx.moveTo(x, 62)
          ctx.lineTo(x, 34)
          ctx.arc(x + 30, 34, 30, Math.PI, 0)
          ctx.lineTo(x + 60, 62)
        }, 2.2)
      relief(() => {
        ctx.beginPath()
        ctx.moveTo(0, 66)
        ctx.lineTo(W, 66)
      }, 3)
      const ax0 = A[0] - re - 40
      const ax1 = A[0] + re + 40
      const ay0 = A[1] - re - 40
      const ay1 = springY + 30
      ctx.fillStyle = Z.paper
      ctx.fillRect(ax0 - 30, ay0 - 30, ax1 - ax0 + 60, ay1 - ay0 + 30)
      ctx.save()
      ctx.beginPath()
      ctx.rect(ax0, ay0, ax1 - ax0, ay1 - ay0)
      ctx.clip()
      ctx.fillStyle = G.mix(Z.paper, Z.field, 0.5)
      ctx.fillRect(ax0, ay0, ax1 - ax0, ay1 - ay0)
      sebka(ax0, ay0, ax1, ay1, 40, 56)
      ctx.restore()
      for (const d of [0, 22])
        relief(() => {
          ctx.beginPath()
          ctx.rect(ax0 - 30 + d / 2 + 4, ay0 - 30 + d / 2 + 4, ax1 - ax0 + 60 - d - 8, ay1 - ay0 + 30 - d / 2 - 4)
        }, 2.6)
      opening(re, false)
      ctx.fillStyle = Z.paper
      ctx.fill()
      relief(() => opening(re, false), 3)
      const nv = 23
      const a0 = Math.PI - BETA
      const dv = (BETA + 2 * Math.PI - a0) / nv
      for (let i = 0; i < nv; i += 2) {
        const t = a0 + dv * i
        ctx.beginPath()
        ctx.arc(A[0], A[1], re - 4, t, t + dv)
        ctx.arc(A[0], A[1], ri + lobeDepth, t + dv, t, true)
        ctx.closePath()
        ctx.fillStyle = G.mix(Z.paper, Z.field, 0.9)
        ctx.fill()
        const c = G.pol(A[0], A[1], t + dv / 2, (ri + lobeDepth + re) / 2)
        relief(() => G.poly(ctx, G.khatam(c[0], c[1], 13 * kk, t + dv / 2)), 1.8)
      }
      for (let i = 0; i <= nv; i++) {
        const t = a0 + dv * i
        relief(() => {
          ctx.beginPath()
          ctx.moveTo(...G.pol(A[0], A[1], t, ri + lobeDepth))
          ctx.lineTo(...G.pol(A[0], A[1], t, re - 4))
        }, 2.4)
      }
      for (const sx of [-1, 1])
        relief(() => {
          ctx.beginPath()
          ctx.moveTo(A[0] + sx * jambX(re), springY + 30)
          ctx.lineTo(A[0] + sx * jambX(re), ARCH_BOT)
        }, 3)
      opening()
      ctx.fillStyle = G.mix(Z.paper, Z.paperLight, 0.6)
      ctx.fill()
      relief(() => opening(), 3)
      relief(() => {
        ctx.beginPath()
        ctx.moveTo(A[0] - jambX(re) - 10, ARCH_BOT + 3)
        ctx.lineTo(A[0] + jambX(re) + 10, ARCH_BOT + 3)
      }, 3.5)
      // the epigraphic band
      ctx.fillStyle = Z.paper
      ctx.fillRect(0, BAND[0] - 14, W, BAND[1] - BAND[0] + 28)
      ctx.fillStyle = G.mix(Z.paper, Z.paperLight, 0.6)
      ctx.fillRect(70, BAND[0], W - 140, BAND[1] - BAND[0])
      relief(() => {
        ctx.beginPath()
        ctx.rect(70, BAND[0], W - 140, BAND[1] - BAND[0])
      }, 3)
      for (const x of [40, W - 40])
        relief(() => {
          ctx.beginPath()
          G.poly(ctx, G.khatam(x, (BAND[0] + BAND[1]) / 2, 22))
        }, 2)
      ctx.fillStyle = deep
      ctx.fillRect(0, BAND[1] + 14, W, DADO - BAND[1] - 14)
      ctx.fillStyle = Z.navy
      ctx.fillRect(0, DADO - 16, W, 16)
      for (let x = 0; x < W; x += 24) {
        ctx.fillStyle = (x / 24) % 2 ? Z.orange : Z.paperLight
        ctx.fillRect(x + 7, DADO - 11, 10, 6)
      }
      // the dado: plate XLIX as it is, at 1.4
      ctx.fillStyle = Z.navy
      ctx.fillRect(0, DADO, W, H - DADO)
      if (art) ctx.drawImage(art, 0, 0, W / 1.4, (H - DADO) / 1.4, 0, DADO, W, H - DADO)
      // the frame: a narrow zellige band, a plaster moulding inside it
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, H)
      ctx.rect(20, 20, W - 40, H - 40)
      ctx.fillStyle = Z.navy
      ctx.fill('evenodd')
      const chip = (x: number, y: number, n: number) => {
        ctx.fillStyle = n % 2 ? Z.orange : Z.paperLight
        ctx.fillRect(x - 4, y - 4, 8, 8)
      }
      let n = 0
      for (let x = 14; x < W - 10; x += 22) {
        chip(x, 10, n)
        chip(x, H - 10, n + 1)
        n++
      }
      for (let y = 36; y < H - 26; y += 22) {
        chip(10, y, n)
        chip(W - 10, y, n + 1)
        n++
      }
      ctx.restore()
      relief(() => {
        ctx.beginPath()
        ctx.rect(24, 24, W - 48, DADO - 24)
      }, 3)
    },
  })
}

// MARK: - D. «إزنيق»

export const I = { cobalt: '#0b285c', cobaltMid: '#14497d', turq: '#44a0ae', turqLight: '#88c1c1', green: '#5f985e', greenDark: '#29572d', red: '#5e3c48', redLight: '#8c6b76', white: '#dcdfd6', black: '#0e1819' }
/** The tile's border, cobalt with its running scroll. */
const BORDER = 46
export const IZNIK: Record<Shape, { cy: number; eb: number }> = { post: { cy: 712, eb: 500 }, story: { cy: 949, eb: 666 }, snap: { cy: 949, eb: 666 }, square: { cy: 534, eb: 375 } }

R7.iznik = (shape, W) => {
  const C: P = [W / 2, IZNIK[shape].cy]
  const EA = 352
  const EB = IZNIK[shape].eb
  // the cartouche's field (a−26, b−26), eroded 22 (r7); a rectangle in it 0.78 of its width, as tall as that allows
  const ia = EA - 48
  const ib = EB - 48
  const hw = 0.78 * ia
  const hh = ib * Math.sqrt(1 - 0.78 * 0.78)
  const body: Rect = { x0: C[0] - hw, x1: C[0] + hw, top: C[1] - hh, bottom: C[1] + hh }
  // the slot 42 px tall (r7: 34): the number and the app's name at their least size, 31 px (add-on 0072-add162 §1),
  // are 38 px of ink; its width where the field's ellipse is that tall
  const slotAt = (y: number): Slot => {
    const d = Math.abs(y - C[1]) + 21
    return { cx: C[0], y0: y - 21, y1: y + 21, w: Math.min(260, 2 * ia * Math.sqrt(Math.max(0, 1 - (d / ib) ** 2)) - 24) }
  }
  return base('iznik', body, slotAt(C[1] - ib + 40), slotAt(C[1] + ib - 40), {
    ink: '#fdfdfb',
    srcInk: I.turqLight,
    deco: SCHEHERAZADE,
    qrInk: I.cobalt,
    qrTile: '#fdfdfb',
    draw(ctx, W, H) {
      iznikGround(ctx, W, H, shape, C, (ctx, ink, lobed) => {
        lobed(EA + 18, EB + 18, 30, 16)
        ink(I.turq, 3)
        lobed(EA + 2, EB + 2, 30, 12)
        ink(I.redLight, 2.5)
        lobed(EA - 8, EB - 8, 30, 10)
        ctx.fillStyle = I.cobalt
        ctx.fill()
        ctx.beginPath()
        ctx.ellipse(C[0], C[1], EA - 26, EB - 26, 0, 0, 2 * Math.PI)
        ctx.lineWidth = 2.5
        ctx.strokeStyle = I.white
        ctx.stroke()
      })
    },
  })
}

/** The tile of «إزنيق» (the cover's drawing, by code): its ground and grid, its corner sprays of tulips, carnations and
 *  saz leaves, its cintemani and cloud bands, its side sprays, its cartouche (`cartouche`, given the ink and the lobed
 *  ellipse it draws with: the cover's lobed oval, a text card's lobed frame, add-on 0072-add171) and its border.
 *  `band`: a text card's (add-on 0072-add171 §٢: «زهور التوليب والقرنفل تصير حزامًا»): the same tulips, carnations,
 *  saz leaves and rosettes, at their sizes, on a running stem down each side, a rosette in each corner, the cintemani
 *  and the cloud bands at the top's and the foot's middle as on the cover. */
export function iznikGround(ctx: CanvasRenderingContext2D, W: number, H: number, shape: Shape, C: P, cartouche: (ctx: CanvasRenderingContext2D, ink: (fill: string, lw?: number) => void, lobed: (a: number, b: number, n: number, depth: number) => void) => void, band = false) {
  const lobed = (a: number, b: number, n: number, depth: number) => {
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 2 * Math.PI - Math.PI / 2
      const t1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2
      const tm = (t0 + t1) / 2
      const p0: P = [C[0] + a * Math.cos(t0), C[1] + b * Math.sin(t0)]
      const p1: P = [C[0] + a * Math.cos(t1), C[1] + b * Math.sin(t1)]
      const pm: P = [C[0] + (a + depth) * Math.cos(tm), C[1] + (b + depth) * Math.sin(tm)]
      if (i === 0) ctx.moveTo(...p0)
      ctx.quadraticCurveTo(2 * pm[0] - (p0[0] + p1[0]) / 2, 2 * pm[1] - (p0[1] + p1[1]) / 2, ...p1)
    }
    ctx.closePath()
  }
  const ink = (fill: string, lw = 3) => {
    ctx.fillStyle = fill
    ctx.fill()
    ctx.lineWidth = lw
    ctx.strokeStyle = I.black
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
  const at = (x: number, y: number, s: number, rot: number, f: () => void) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.scale(s, s)
    f()
    ctx.restore()
  }
  const stem = (pts: P[], w = 4) => {
    ctx.beginPath()
    ctx.moveTo(...pts[0])
    ctx.bezierCurveTo(...pts[1], ...pts[2], ...pts[3])
    ctx.lineWidth = w + 2.5
    ctx.strokeStyle = I.black
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.lineWidth = w
    ctx.strokeStyle = I.green
    ctx.stroke()
  }
  const tulip = () => {
    ctx.beginPath()
    ctx.moveTo(-0.12, 0)
    ctx.bezierCurveTo(-0.46, -0.18, -0.5, -0.7, -0.33, -1.02)
    ctx.bezierCurveTo(-0.27, -0.74, -0.17, -0.58, -0.06, -0.5)
    ctx.bezierCurveTo(-0.11, -0.76, -0.06, -0.97, 0, -1.14)
    ctx.bezierCurveTo(0.06, -0.97, 0.11, -0.76, 0.06, -0.5)
    ctx.bezierCurveTo(0.17, -0.58, 0.27, -0.74, 0.33, -1.02)
    ctx.bezierCurveTo(0.5, -0.7, 0.46, -0.18, 0.12, 0)
    ctx.closePath()
    ink(I.cobalt, 0.035)
    ctx.beginPath()
    ctx.moveTo(-0.08, -0.12)
    ctx.bezierCurveTo(-0.28, -0.3, -0.3, -0.6, -0.24, -0.78)
    ctx.moveTo(0.08, -0.12)
    ctx.bezierCurveTo(0.28, -0.3, 0.3, -0.6, 0.24, -0.78)
    ctx.moveTo(0, -0.2)
    ctx.lineTo(0, -0.9)
    ctx.lineWidth = 0.05
    ctx.strokeStyle = I.turq
    ctx.stroke()
  }
  const carnation = () => {
    ctx.beginPath()
    ctx.moveTo(-0.1, 0)
    ctx.lineTo(-0.15, -0.34)
    ctx.lineTo(0.15, -0.34)
    ctx.lineTo(0.1, 0)
    ctx.closePath()
    ink(I.green, 0.035)
    ctx.beginPath()
    const n = 11
    ctx.moveTo(-0.16, -0.32)
    for (let i = 0; i <= 2 * n; i++) {
      const a = Math.PI + 0.25 + ((Math.PI - 0.5) * i) / (2 * n)
      const r = i % 2 ? 0.5 : 0.62
      ctx.lineTo(r * Math.cos(a), -0.34 + r * Math.sin(a))
    }
    ctx.lineTo(0.16, -0.32)
    ctx.closePath()
    ink(I.redLight, 0.035)
    ctx.beginPath()
    for (let i = 1; i < 6; i++) {
      const a = Math.PI + 0.25 + ((Math.PI - 0.5) * i) / 6
      ctx.moveTo(0, -0.36)
      ctx.lineTo(0.45 * Math.cos(a), -0.34 + 0.45 * Math.sin(a))
    }
    ctx.lineWidth = 0.035
    ctx.strokeStyle = I.white
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, -0.34, 0.2, Math.PI + 0.1, -0.1)
    ctx.lineWidth = 0.05
    ctx.strokeStyle = I.red
    ctx.stroke()
  }
  const saz = () => {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(0.3, -0.22, 0.7, -0.2, 1, 0.05)
    ctx.bezierCurveTo(0.7, 0.02, 0.35, 0.08, 0, 0)
    ctx.closePath()
    ink(I.green, 0.025)
    ctx.beginPath()
    ctx.moveTo(0.06, -0.01)
    ctx.bezierCurveTo(0.35, -0.08, 0.7, -0.08, 0.95, 0.04)
    ctx.lineWidth = 0.02
    ctx.strokeStyle = I.greenDark
    ctx.stroke()
  }
  const cintemani = () => {
    for (const [x, y] of [
      [-0.2, -0.12],
      [0.2, -0.12],
      [0, 0.2],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, 0.17, 0, 2 * Math.PI)
      ink(I.cobalt, 0.03)
      ctx.beginPath()
      ctx.arc(x - 0.04, y - 0.04, 0.07, 0, 2 * Math.PI)
      ctx.fillStyle = I.turqLight
      ctx.fill()
    }
    for (const dy of [0.5, 0.66]) {
      ctx.beginPath()
      ctx.moveTo(-0.5, dy)
      for (let x = -0.5; x <= 0.5; x += 0.02) ctx.lineTo(x, dy + 0.06 * Math.sin((x + 0.5) * Math.PI * 4))
      ctx.lineWidth = 0.075
      ctx.strokeStyle = I.black
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.lineWidth = 0.045
      ctx.strokeStyle = I.red
      ctx.stroke()
    }
  }
  const cloud = () => {
    const path = () => {
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(0.15, -0.25, 0.35, -0.2, 0.42, -0.02)
      ctx.bezierCurveTo(0.48, 0.14, 0.36, 0.2, 0.3, 0.08)
      ctx.bezierCurveTo(0.24, -0.06, 0.5, -0.12, 0.6, 0.02)
      ctx.bezierCurveTo(0.72, 0.18, 0.88, 0.16, 1, 0)
    }
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    path()
    ctx.lineWidth = 0.1
    ctx.strokeStyle = I.black
    ctx.stroke()
    path()
    ctx.lineWidth = 0.066
    ctx.strokeStyle = I.turq
    ctx.stroke()
    path()
    ctx.lineWidth = 0.012
    ctx.strokeStyle = I.white
    ctx.stroke()
  }
  ctx.fillStyle = I.white
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = G.mix(I.white, I.black, 0.13)
  ctx.lineWidth = 2
  for (let x = 270; x < W; x += 270) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 360; y < H; y += 360) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
  const corner = (cx: number, cy: number, sx: number, sy: number) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(sx, sy)
    stem([
      [18, 18],
      [70, 80],
      [100, 120],
      [122, 176],
    ])
    stem(
      [
        [60, 64],
        [120, 70],
        [190, 60],
        [262, 76],
      ],
      3.5,
    )
    stem(
      [
        [54, 70],
        [50, 140],
        [40, 220],
        [56, 300],
      ],
      3.5,
    )
    at(96, 120, 150, 0.35, saz)
    at(124, 180, 96, Math.PI - 0.62, tulip)
    at(266, 78, 92, Math.PI / 2 + 0.1, carnation)
    at(58, 304, 92, Math.PI + 0.05, carnation)
    at(196, 120, 58, Math.PI - 0.9, tulip)
    ctx.restore()
  }
  if (!band) {
    corner(BORDER, BORDER, 1, 1)
    corner(W - BORDER, BORDER, -1, 1)
    corner(BORDER, H - BORDER, 1, -1)
    corner(W - BORDER, H - BORDER, -1, -1)
    at(C[0], 104, 72, 0, cintemani)
    at(C[0], H - 128, 72, 0, cintemani)
    for (const sx of [-1, 1]) {
      at(C[0] + sx * 66, 96, 190, sx < 0 ? Math.PI : 0, () => {
        ctx.scale(1, sx)
        cloud()
      })
      at(C[0] + sx * 66, H - 96, 190, sx < 0 ? Math.PI : 0, () => {
        ctx.scale(1, -sx)
        cloud()
      })
      if (shape === 'square') continue
      const xs = C[0] + sx * 456
      const cy = C[1]
      stem(
        [
          [xs, cy],
          [xs + sx * 14, cy - 72],
          [xs - sx * 10, cy - 112],
          [xs, cy - 164],
        ],
        3.5,
      )
      stem(
        [
          [xs, cy],
          [xs + sx * 14, cy + 72],
          [xs - sx * 10, cy + 112],
          [xs, cy + 164],
        ],
        3.5,
      )
      at(xs, cy - 22, 128, -Math.PI / 2 - sx * 0.25, () => {
        ctx.scale(1, sx)
        saz()
      })
      at(xs, cy + 22, 128, Math.PI / 2 + sx * 0.25, () => {
        ctx.scale(1, -sx)
        saz()
      })
      at(xs, cy - 160, 80, 0, tulip)
      at(xs, cy + 160, 80, Math.PI, tulip)
      at(xs, cy, 48, 0, () => {
        ctx.beginPath()
        ctx.arc(0, 0, 0.5, 0, 2 * Math.PI)
        ink(I.cobaltMid, 0.06)
        for (let q = 0; q < 6; q++) {
          const a = (q * Math.PI) / 3
          ctx.beginPath()
          ctx.arc(0.3 * Math.cos(a), 0.3 * Math.sin(a), 0.11, 0, 2 * Math.PI)
          ctx.fillStyle = I.white
          ctx.fill()
        }
        ctx.beginPath()
        ctx.arc(0, 0, 0.12, 0, 2 * Math.PI)
        ctx.fillStyle = I.turqLight
        ctx.fill()
      })
    }
  } else {
    // the band: the cintemani and the cloud bands as the cover's
    at(C[0], 104, 72, 0, cintemani)
    at(C[0], H - 128, 72, 0, cintemani)
    for (const sx of [-1, 1]) {
      at(C[0] + sx * 66, 96, 190, sx < 0 ? Math.PI : 0, () => {
        ctx.scale(1, sx)
        cloud()
      })
      at(C[0] + sx * 66, H - 96, 190, sx < 0 ? Math.PI : 0, () => {
        ctx.scale(1, -sx)
        cloud()
      })
    }
    const rosette = (x: number, y: number) =>
      at(x, y, 48, 0, () => {
        ctx.beginPath()
        ctx.arc(0, 0, 0.5, 0, 2 * Math.PI)
        ink(I.cobaltMid, 0.06)
        for (let q = 0; q < 6; q++) {
          const a = (q * Math.PI) / 3
          ctx.beginPath()
          ctx.arc(0.3 * Math.cos(a), 0.3 * Math.sin(a), 0.11, 0, 2 * Math.PI)
          ctx.fillStyle = I.white
          ctx.fill()
        }
        ctx.beginPath()
        ctx.arc(0, 0, 0.12, 0, 2 * Math.PI)
        ctx.fillStyle = I.turqLight
        ctx.fill()
      })
    // each side: a running stem by the window, a flower every 150 px or so, tulip and carnation in turn, its head to the
    // border, a saz leaf along the stem between two
    const x0 = BORDER + 100
    for (const sx of [-1, 1]) {
      const x = sx < 0 ? x0 : W - x0
      const y0 = BORDER + 130
      const y1 = H - BORDER - 130
      const n = Math.max(2, Math.round((y1 - y0) / 150))
      const step = (y1 - y0) / n
      const wave = (y: number) => x - sx * 8 * Math.sin(((y - y0) / step) * Math.PI)
      ctx.beginPath()
      for (let y = y0 - 40; y <= y1 + 40; y += 4) {
        if (y === y0 - 40) ctx.moveTo(wave(y), y)
        else ctx.lineTo(wave(y), y)
      }
      ctx.lineCap = 'round'
      ctx.lineWidth = 6
      ctx.strokeStyle = I.black
      ctx.stroke()
      ctx.lineWidth = 3.5
      ctx.strokeStyle = I.green
      ctx.stroke()
      for (let i = 0; i < n; i++) {
        const y = y0 + (i + 0.5) * step
        at(wave(y), y, i % 2 ? 84 : 80, sx < 0 ? -Math.PI / 2 : Math.PI / 2, i % 2 ? carnation : tulip)
        if (i < n - 1)
          at(wave(y + step / 2), y + step / 2 - 40, 96, Math.PI / 2 + sx * 0.35, () => {
            ctx.scale(1, -sx)
            saz()
          })
      }
    }
    for (const [x, y] of [
      [x0, BORDER + 74],
      [W - x0, BORDER + 74],
      [x0, H - BORDER - 74],
      [W - x0, H - BORDER - 74],
    ])
      rosette(x, y)
  }
  cartouche(ctx, ink, lobed)
  // the border: cobalt, a white running scroll, black and turquoise rules
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, H)
  ctx.rect(BORDER, BORDER, W - 2 * BORDER, H - 2 * BORDER)
  ctx.clip('evenodd')
  ctx.fillStyle = I.cobalt
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = I.white
  ctx.lineWidth = 3
  const wave = (x0: number, y0: number, x1: number, y1: number) => {
    const L = Math.hypot(x1 - x0, y1 - y0)
    const n = Math.round(L / 60)
    const ux = (x1 - x0) / L
    const uy = (y1 - y0) / L
    ctx.beginPath()
    for (let i = 0; i <= L; i += 3) {
      const o = 9 * Math.sin((i / L) * n * 2 * Math.PI)
      const px = x0 + ux * i - uy * o
      const py = y0 + uy * i + ux * o
      if (i) ctx.lineTo(px, py)
      else ctx.moveTo(px, py)
    }
    ctx.stroke()
    for (let q = 0; q < n; q++) {
      const i = ((q + 0.25) / n) * L
      ctx.beginPath()
      ctx.arc(x0 + ux * i - uy * 15, y0 + uy * i + ux * 15, 4, 0, 2 * Math.PI)
      ctx.fillStyle = I.turqLight
      ctx.fill()
    }
  }
  wave(0, BORDER / 2, W, BORDER / 2)
  wave(0, H - BORDER / 2, W, H - BORDER / 2)
  wave(BORDER / 2, 0, BORDER / 2, H)
  wave(W - BORDER / 2, 0, W - BORDER / 2, H)
  ctx.restore()
  ctx.strokeStyle = I.black
  ctx.lineWidth = 3
  ctx.strokeRect(BORDER, BORDER, W - 2 * BORDER, H - 2 * BORDER)
  ctx.strokeStyle = I.turq
  ctx.lineWidth = 4
  ctx.strokeRect(BORDER + 4.5, BORDER + 4.5, W - 2 * BORDER - 9, H - 2 * BORDER - 9)
}

// MARK: - E. «كوفي»

const K = { parch: '#e2d8c7', parchDark: '#c5b5a0', parchLight: '#e9e2d4', gold: '#f8d26b', goldDark: '#d1a64e', ink: '#644426', inkDark: '#462f1c', red: '#a85d3f', green: '#798259', blue: '#455065' }

R7.kufic = (shape, _W, H) => {
  const FX0 = 156
  const FX1 = 1004
  const BW = 24
  const fy0 = shape === 'square' ? 60 : 96
  const fy1 = shape === 'square' ? 1020 : H - 96
  const b = { x0: FX0 + BW + 16, x1: FX1 - BW - 16, y0: fy0 + BW + 16, y1: fy0 + BW + 16 + 104 }
  const cx0 = b.x0 + 120
  const cx1 = b.x1 - 120
  const body: Rect = { x0: FX0 + BW + 40, x1: FX1 - BW - 40, top: b.y1 + 34, bottom: fy1 - BW - 34 }
  const slot = (cx: number): Slot => ({ cx, y0: b.y0 + 22, y1: b.y1 - 22, w: 200 })
  return base('kufic', body, slot(cx0 + 122), slot(cx1 - 122), {
    ink: '#3b2717',
    srcInk: '#3b2717',
    deco: REEM_KUFI,
    qrInk: '#3b2717',
    qrTile: K.parchLight,
    draw(ctx, W, H) {
      const bg = G.mix(K.parch, K.parchDark, 0.85)
      const rnd = G.rng(1993)
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, W, H)
      for (let i = 0; i < 160; i++) {
        const x = rnd() * W
        const y = rnd() * H
        const r = 40 + rnd() * 180
        const c = G.rgb(rnd() < 0.5 ? K.parchDark : K.parchLight)
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r)
        gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.22)`)
        gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`)
        ctx.fillStyle = gr
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
      }
      ctx.strokeStyle = 'rgba(160,140,112,0.10)'
      ctx.lineWidth = 1
      for (let i = 0; i < 260; i++) {
        const x = rnd() * W
        const y = rnd() * H
        const l = 20 + rnd() * 70
        const a = (rnd() - 0.5) * 0.5
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + l / 2, y + (Math.sin(a) * l) / 2 + 3, x + l, y + Math.sin(a) * l)
        ctx.stroke()
      }
      const pd = G.rgb(K.parchDark)
      const vg = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 900)
      vg.addColorStop(0, `rgba(${pd[0]},${pd[1]},${pd[2]},0)`)
      vg.addColorStop(1, `rgba(${pd[0]},${pd[1]},${pd[2]},0.55)`)
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, W, H)
      const knot = (x: number, y: number, s: number) => {
        ctx.fillStyle = K.goldDark
        ctx.fillRect(x - s / 2, y - s / 2, s, s)
        ctx.fillStyle = K.gold
        ctx.fillRect(x - s / 2 + 2, y - s / 2 + 2, s - 4, s - 4)
        ctx.strokeStyle = K.ink
        ctx.lineWidth = 1.6
        ctx.strokeRect(x - s / 2, y - s / 2, s, s)
        ctx.beginPath()
        for (const [dx, dy] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          ctx.moveTo(x + dx * s * 0.18 + s * 0.14, y + dy * s * 0.18)
          ctx.arc(x + dx * s * 0.18, y + dy * s * 0.18, s * 0.14, 0, 2 * Math.PI)
        }
        ctx.moveTo(x - s * 0.36, y)
        ctx.lineTo(x + s * 0.36, y)
        ctx.moveTo(x, y - s * 0.36)
        ctx.lineTo(x, y + s * 0.36)
        ctx.stroke()
      }
      const side = (ax: number, ay: number, bx: number, by: number) => {
        const L = Math.hypot(bx - ax, by - ay)
        const ux = (bx - ax) / L
        const uy = (by - ay) / L
        const nx = -uy
        const ny = ux
        const n = Math.max(2, Math.round(L / 64))
        for (let i = 0; i < n; i++) {
          const t0 = ((i + 0.18) / n) * L
          const t1 = ((i + 0.82) / n) * L
          for (const sg of [1, -1]) {
            ctx.beginPath()
            for (let t = t0; t <= t1; t += 2) {
              const o = sg * Math.sin(((t - t0) / (t1 - t0)) * Math.PI * 2) * BW * 0.28
              const px = ax + ux * t + nx * (BW / 2 + o)
              const py = ay + uy * t + ny * (BW / 2 + o)
              if (t === t0) ctx.moveTo(px, py)
              else ctx.lineTo(px, py)
            }
            ctx.strokeStyle = K.ink
            ctx.lineWidth = 1.3
            ctx.stroke()
          }
          for (const [f, c] of [
            [0.25, K.red],
            [0.75, K.green],
          ] as const) {
            const t = t0 + (t1 - t0) * f
            ctx.beginPath()
            ctx.ellipse(ax + ux * t + (nx * BW) / 2, ay + uy * t + (ny * BW) / 2, 5, 3.4, Math.atan2(uy, ux), 0, 2 * Math.PI)
            ctx.fillStyle = c
            ctx.fill()
          }
          const tg = ((i + 1) / n) * L
          if (i < n - 1) {
            ctx.save()
            ctx.translate(ax + ux * tg + (nx * BW) / 2, ay + uy * tg + (ny * BW) / 2)
            ctx.rotate(Math.atan2(uy, ux))
            ctx.fillStyle = K.gold
            ctx.fillRect(-9, -3, 18, 6)
            ctx.strokeStyle = K.ink
            ctx.lineWidth = 0.9
            ctx.strokeRect(-9, -3, 18, 6)
            ctx.restore()
          }
        }
      }
      const x0 = FX0
      const x1 = FX1
      const y0 = fy0
      const y1 = fy1
      ctx.strokeStyle = K.ink
      ctx.lineWidth = 1.6
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0)
      ctx.strokeRect(x0 + BW, y0 + BW, x1 - x0 - 2 * BW, y1 - y0 - 2 * BW)
      side(x0 + BW, y0, x1 - BW, y0)
      side(x0 + BW, y1 - BW, x1 - BW, y1 - BW)
      side(x0 + BW, y0 + BW, x0 + BW, y1 - BW)
      side(x1, y0 + BW, x1, y1 - BW)
      for (const [x, y] of [
        [x0, y0],
        [x1, y0],
        [x0, y1],
        [x1, y1],
      ])
        knot(x + (x === x0 ? BW / 2 : -BW / 2), y + (y === y0 ? BW / 2 : -BW / 2), BW + 10)
      for (const x of [x0 + BW / 2, x1 - BW / 2]) knot(x, (y0 + y1) / 2, BW + 10)
      knot((x0 + x1) / 2, y0 + BW / 2, BW + 10)
      knot((x0 + x1) / 2, y1 - BW / 2, BW + 10)
      // the sura-heading band
      const leaf = (fill = K.gold) => {
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(0.25, -0.42, 0.75, -0.42, 1, 0)
        ctx.bezierCurveTo(0.7, -0.08, 0.35, 0.06, 0, 0)
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
        ctx.lineWidth = 0.03
        ctx.strokeStyle = K.ink
        ctx.stroke()
      }
      const my = (b.y0 + b.y1) / 2
      ctx.fillStyle = K.goldDark
      ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0)
      ctx.fillStyle = K.gold
      ctx.fillRect(b.x0 + 4, b.y0 + 4, b.x1 - b.x0 - 8, b.y1 - b.y0 - 8)
      ctx.strokeStyle = K.ink
      ctx.lineWidth = 1.6
      ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0)
      for (const [s0, s1] of [
        [b.x0 + 8, cx0 - 4],
        [cx1 + 4, b.x1 - 8],
      ]) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(s0, b.y0 + 4, s1 - s0, b.y1 - b.y0 - 8)
        ctx.clip()
        ctx.fillStyle = G.mix(K.green, K.blue, 0.35)
        ctx.fillRect(s0, b.y0 + 4, s1 - s0, b.y1 - b.y0 - 8)
        ctx.beginPath()
        for (let x = s0; x <= s1; x += 2) {
          const y = my + 18 * Math.sin(((x - s0) / 56) * Math.PI)
          if (x === s0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.strokeStyle = K.gold
        ctx.lineWidth = 4
        ctx.stroke()
        ctx.strokeStyle = K.ink
        ctx.lineWidth = 1
        ctx.stroke()
        for (let q = 0, x = s0 + 28; x < s1; q++, x += 56) {
          ctx.save()
          ctx.translate(x, my + (q % 2 ? 18 : -18))
          ctx.rotate(q % 2 ? 0.5 : -0.5)
          ctx.scale(34, q % 2 ? -34 : 34)
          leaf()
          ctx.restore()
          ctx.beginPath()
          ctx.arc(x + 14, my + (q % 2 ? -14 : 14), 3.4, 0, 2 * Math.PI)
          ctx.fillStyle = K.red
          ctx.fill()
        }
        ctx.restore()
      }
      ctx.fillStyle = bg
      ctx.beginPath()
      ctx.roundRect(cx0, b.y0 + 10, cx1 - cx0, b.y1 - b.y0 - 20, 30)
      ctx.fill()
      ctx.strokeStyle = K.ink
      ctx.lineWidth = 1.6
      ctx.stroke()
      // the palmette tree in the outer margin
      const drop = (x: number, y: number, r: number, rot: number) => {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(rot)
        ctx.beginPath()
        ctx.moveTo(0, -r * 1.7)
        ctx.bezierCurveTo(r * 1.1, -r * 0.6, r, r, 0, r)
        ctx.bezierCurveTo(-r, r, -r * 1.1, -r * 0.6, 0, -r * 1.7)
        ctx.fillStyle = K.gold
        ctx.fill()
        ctx.lineWidth = 1
        ctx.strokeStyle = K.ink
        ctx.stroke()
        ctx.restore()
      }
      const ax = FX0
      const ay = my
      ctx.strokeStyle = K.ink
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(ax - 30, ay)
      ctx.stroke()
      ctx.save()
      ctx.translate(ax - 30, ay)
      ctx.scale(-58, 58)
      leaf()
      ctx.scale(1, -1)
      leaf()
      ctx.restore()
      for (const [dy, len] of [
        [-96, 54],
        [-64, 72],
        [-32, 86],
        [0, 92],
        [32, 86],
        [64, 72],
        [96, 54],
      ]) {
        ctx.beginPath()
        ctx.moveTo(ax - 48, ay + dy * 0.3)
        for (let t = 0; t <= 1.0001; t += 0.05) ctx.lineTo(ax - 48 - t * (len - 30), ay + dy * (0.3 + 0.7 * t) + 3 * Math.sin(t * 14))
        ctx.strokeStyle = K.ink
        ctx.lineWidth = 1.1
        ctx.stroke()
        drop(ax - 20 - len, ay + dy, 9, -Math.PI / 2)
        ctx.beginPath()
        ctx.ellipse(ax - 48 - (len - 30) * 0.55, ay + dy * 0.68 + (dy >= 0 ? 8 : -8), 7, 3.2, 0.4, 0, 2 * Math.PI)
        ctx.fillStyle = (dy / 32) % 2 ? K.green : K.red
        ctx.fill()
      }
      // the binding
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, W, H)
      ctx.rect(26, 26, W - 52, H - 52)
      ctx.fillStyle = K.ink
      ctx.fill('evenodd')
      ctx.strokeStyle = K.goldDark
      ctx.lineWidth = 1.6
      ctx.strokeRect(7, 7, W - 14, H - 14)
      ctx.strokeRect(19, 19, W - 38, H - 38)
      ctx.fillStyle = K.gold
      for (let x = 30; x < W - 20; x += 24)
        for (const y of [13, H - 13]) {
          ctx.beginPath()
          ctx.arc(x, y, 2.2, 0, 2 * Math.PI)
          ctx.fill()
        }
      for (let y = 30; y < H - 20; y += 24)
        for (const x of [13, W - 13]) {
          ctx.beginPath()
          ctx.arc(x, y, 2.2, 0, 2 * Math.PI)
          ctx.fill()
        }
      ctx.strokeStyle = K.inkDark
      ctx.lineWidth = 1.4
      ctx.strokeRect(26, 26, W - 52, H - 52)
      ctx.restore()
    },
  })
}

/** Loaded for its registrations (R7, ILL_SIZES). */
export const R7_STYLES: IllStyle[] = ['tashjir', 'mamluk', 'zellige', 'iznik', 'kufic']
