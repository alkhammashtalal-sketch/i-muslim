// The painting carried further at its own scale with no seam, mirror or repeat that shows (decision 75 §2–§3, the
// independent review of add-on 0072-add171): image quilting (Efros and Freeman, «Image Quilting for Texture Synthesis
// and Transfer», SIGGRAPH 2001). Pieces of the painting itself, at its own pixels, are laid with an overlap, and each is
// cut from what lies under it along the path where the two differ least. Every pixel is the painting's own; nothing is
// enlarged past the cover's scale, redrawn or mirrored.
//   - the lapis field beside a story's taller cartouche (quiltRows): rows let into the painting, built of pieces of its
//     own lapis that best continue the rows above and below them;
//   - the gold leaf in the window (quiltLeaf): pieces of the cartouche's own gold, each as it is or turned half round
//     (the leaf's creases keep their direction; no piece mirrored beside its like), so no speck comes back on a grid.
// Pieces are chosen from a fixed number of candidates by a seeded draw, so a card is the same each time it is drawn.

export type P = [number, number]
/** A picture's pixels (RGBA, row by row). */
export type Px = { w: number; h: number; d: Uint8ClampedArray }

/** A small seeded generator (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const seedOf = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const pictures = new Map<string, Px | null>()
/** The painting's pixels at its own size, read once (null where the canvas cannot be read). */
export function pixelsOf(art: HTMLImageElement): Px | null {
  if (pictures.has(art.src)) return pictures.get(art.src)!
  let px: Px | null = null
  try {
    const c = document.createElement('canvas')
    c.width = art.naturalWidth
    c.height = art.naturalHeight
    const g = c.getContext('2d', { willReadFrequently: true })
    if (g) {
      g.drawImage(art, 0, 0)
      const id = g.getImageData(0, 0, c.width, c.height)
      if (id?.data?.length === c.width * c.height * 4) px = { w: c.width, h: c.height, d: id.data }
    }
  } catch {
    px = null
  }
  pictures.set(art.src, px)
  return px
}

/** What is read off a painting once and kept (its masks and the places its pieces may come from), by picture and use. */
const kept = new Map<string, unknown>()
function once<T>(key: string, make: () => T): T {
  if (!kept.has(key)) kept.set(key, make())
  return kept.get(key) as T
}

/** A mask of the painting's size: inside a shape (`keep`) or outside it, `edge` px off its outline either way. */
function maskOf(w: number, h: number, poly: P[], edge: number, keep: boolean): Uint8Array | null {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  // `keep`: the shape is the mask (its edge `edge` px in); else all but the shape (and `edge` px round it)
  g.fillStyle = keep ? '#000' : '#fff'
  g.fillRect(0, 0, w, h)
  g.beginPath()
  poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fillStyle = keep ? '#fff' : '#000'
  g.fill()
  if (edge > 0) {
    g.lineWidth = 2 * edge
    g.lineJoin = 'round'
    g.strokeStyle = '#000'
    g.stroke()
  }
  const d = g.getImageData(0, 0, w, h).data
  if (d.length !== w * h * 4) return null
  const m = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4] > 127 ? 1 : 0
  return m
}

/** A summed-area table of a mask: the count of ones in any rectangle in four reads. */
function integral(m: Uint8Array | ((i: number) => number), w: number, h: number): (x: number, y: number, bw: number, bh: number) => number {
  const s = new Int32Array((w + 1) * (h + 1))
  const at = typeof m === 'function' ? m : (i: number) => m[i]
  for (let y = 0; y < h; y++) {
    let row = 0
    for (let x = 0; x < w; x++) {
      row += at(y * w + x)
      s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + row
    }
  }
  return (x, y, bw, bh) => s[(y + bh) * (w + 1) + x + bw] - s[y * (w + 1) + x + bw] - s[(y + bh) * (w + 1) + x] + s[y * (w + 1) + x]
}

/** A piece of the painting: its place (x, y), its size, and how it is turned (1 left for right, 2 top for bottom). */
type Piece = { x: number; y: number; w: number; h: number; t: number }
/** The index in the painting of a piece's pixel (i, j). */
const srcAt = (p: Px, b: Piece, i: number, j: number) => ((b.y + (b.t & 2 ? b.h - 1 - j : j)) * p.w + b.x + (b.t & 1 ? b.w - 1 - i : i)) * 4
const sq = (a: Uint8ClampedArray, i: number, b: Uint8ClampedArray, k: number) => {
  const r = a[i] - b[k]
  const g = a[i + 1] - b[k + 1]
  const bl = a[i + 2] - b[k + 2]
  return r * r + g * g + bl * bl
}

/** The cheapest path across a band of rows (from row `y0`, `n` rows, columns x0..x0+w of the canvas `out`) where the
 *  piece placed at (px, py) differs least from what is there: for each column, the first row the piece shows from
 *  (`down`: it shows from there down; else down to there). */
function seamAcross(out: Px, src: Px, b: Piece, px: number, py: number, x0: number, w: number, y0: number, n: number, spare = false): Int16Array {
  const cost = new Float64Array(w * n)
  // `spare`: a seam through the gold of a palmette or a stem costs more than one through the lapis (the second review:
  // a seam sliced a palmette's top flat)
  const gold = (d: Uint8ClampedArray, k: number) => d[k] > 140 && d[k] > d[k + 2] + 50
  for (let j = 0; j < n; j++)
    for (let i = 0; i < w; i++) {
      const X = x0 + i
      const Y = y0 + j
      const o = (Y * out.w + X) * 4
      const k = srcAt(src, b, X - px, Y - py)
      cost[j * w + i] = sq(out.d, o, src.d, k) + (spare && (gold(out.d, o) || gold(src.d, k)) ? 40000 : 0)
    }
  // down the columns: the least sum to each cell from the first column, a step of a row at most
  const acc = new Float64Array(w * n)
  for (let j = 0; j < n; j++) acc[j * w] = cost[j * w]
  for (let i = 1; i < w; i++)
    for (let j = 0; j < n; j++) {
      let m = acc[j * w + i - 1]
      if (j > 0) m = Math.min(m, acc[(j - 1) * w + i - 1])
      if (j < n - 1) m = Math.min(m, acc[(j + 1) * w + i - 1])
      acc[j * w + i] = cost[j * w + i] + m
    }
  const path = new Int16Array(w)
  let best = 0
  for (let j = 1; j < n; j++) if (acc[j * w + w - 1] < acc[best * w + w - 1]) best = j
  path[w - 1] = best
  for (let i = w - 2; i >= 0; i--) {
    const j0 = path[i + 1]
    let jb = j0
    for (const j of [j0 - 1, j0 + 1]) if (j >= 0 && j < n && acc[j * w + i] < acc[jb * w + i]) jb = j
    path[i] = jb
  }
  for (let i = 0; i < w; i++) path[i] += y0
  return path
}

/** The same down a band of columns (from column `x0`, `n` columns, rows y0..y0+h): for each row, the first column the
 *  piece shows from. */
function seamDown(out: Px, src: Px, b: Piece, px: number, py: number, x0: number, n: number, y0: number, h: number): Int16Array {
  const cost = new Float64Array(h * n)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < n; i++) cost[j * n + i] = sq(out.d, ((y0 + j) * out.w + x0 + i) * 4, src.d, srcAt(src, b, x0 + i - px, y0 + j - py))
  const acc = new Float64Array(h * n)
  for (let i = 0; i < n; i++) acc[i] = cost[i]
  for (let j = 1; j < h; j++)
    for (let i = 0; i < n; i++) {
      let m = acc[(j - 1) * n + i]
      if (i > 0) m = Math.min(m, acc[(j - 1) * n + i - 1])
      if (i < n - 1) m = Math.min(m, acc[(j - 1) * n + i + 1])
      acc[j * n + i] = cost[j * n + i] + m
    }
  const path = new Int16Array(h)
  let best = 0
  for (let i = 1; i < n; i++) if (acc[(h - 1) * n + i] < acc[(h - 1) * n + best]) best = i
  path[h - 1] = best
  for (let j = h - 2; j >= 0; j--) {
    const i0 = path[j + 1]
    let ib = i0
    for (const i of [i0 - 1, i0 + 1]) if (i >= 0 && i < n && acc[j * n + i] < acc[j * n + ib]) ib = i
    path[j] = ib
  }
  for (let j = 0; j < h; j++) path[j] += x0
  return path
}

/** The difference of a piece placed at (px, py) from what is in `out` over a rectangle (every second pixel). */
function diff(out: Px, src: Px, b: Piece, px: number, py: number, x0: number, y0: number, w: number, h: number): number {
  let e = 0
  for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) e += sq(out.d, ((y0 + j) * out.w + x0 + i) * 4, src.d, srcAt(src, b, x0 + i - px, y0 + j - py))
  return e
}

/** A piece written into `out` at (px, py), each pixel only where `shows` (its place on `out`) is true. */
function lay(out: Px, src: Px, b: Piece, px: number, py: number, shows: (X: number, Y: number) => boolean) {
  for (let j = 0; j < b.h; j++) {
    const Y = py + j
    if (Y < 0 || Y >= out.h) continue
    for (let i = 0; i < b.w; i++) {
      const X = px + i
      if (X < 0 || X >= out.w || !shows(X, Y)) continue
      const o = (Y * out.w + X) * 4
      const s = srcAt(src, b, i, j)
      out.d[o] = src.d[s]
      out.d[o + 1] = src.d[s + 1]
      out.d[o + 2] = src.d[s + 2]
      out.d[o + 3] = 255
    }
  }
}

/** The pixels as a canvas. */
function canvasOf(out: Px): HTMLCanvasElement | null {
  const c = document.createElement('canvas')
  c.width = out.w
  c.height = out.h
  const g = c.getContext('2d')
  if (!g) return null
  const id = g.createImageData(out.w, out.h)
  id.data.set(out.d)
  g.putImageData(id, 0, 0)
  return c
}

// MARK: - The lapis field let in beside the window's straight runs

/** Rows let into a painting at its own pixels: the painting's rows from `top` (its whole row) to its foot, with `n` new rows before
 *  each row `at` of `inserts`. In each band of `strips` (the columns where the field shows beside the window, at the
 *  card's edges), the new rows are pieces of the field's own lapis (`field`: where a piece may come from, its pixels
 *  inside the polygon, away from `avoid` by 20 px, three in five of them blue) that best continue the rows above and
 *  below, cut from them along the least seam; under the window, the rows before them (unseen). A canvas of the
 *  painting's width, or null where its pixels cannot be read. */
export function quiltRows(art: HTMLImageElement, o: { top: number; inserts: { at: number; n: number }[]; strips: [number, number][]; field: P[]; avoid: P[]; key: string }): HTMLCanvasElement | null {
  const src = pixelsOf(art)
  if (!src) return null
  const W = src.w
  const extra = o.inserts.reduce((a, x) => a + x.n, 0)
  const top = Math.floor(o.top)
  const H = src.h - top + extra
  const out: Px = { w: W, h: H, d: new Uint8ClampedArray(W * H * 4) }
  // the painting's rows in their new places, and under each band the rows before it (where the window lies)
  const row = (from: number, to: number, y: number) => out.d.set(src.d.subarray(from * W * 4, to * W * 4), y * W * 4)
  const at = [...o.inserts].sort((a, b) => a.at - b.at)
  let r = top
  let y = 0
  const bands: { y: number; n: number }[] = []
  for (const x of at) {
    row(r, x.at, y)
    y += x.at - r
    row(x.at - x.n, x.at, y)
    bands.push({ y, n: x.n })
    y += x.n
    r = x.at
  }
  row(r, src.h, y)
  // where a piece of lapis may come from (read once for the painting)
  const where = once(`lapis|${art.src}`, () => {
    const fieldIn = maskOf(src.w, src.h, o.field, 0, true)
    const cart = maskOf(src.w, src.h, o.avoid, 20, false)
    if (!fieldIn || !cart) return null
    const ok = integral((i) => fieldIn[i] & cart[i], src.w, src.h)
    const blue = integral((i) => {
      const k = i * 4
      return src.d[k + 2] > src.d[k] + 25 && src.d[k + 2] > src.d[k + 1] + 10 ? 1 : 0
    }, src.w, src.h)
    return { ok, blue }
  })
  if (!where) return canvasOf(out)
  const { ok, blue } = where
  const ov = 24
  const rand = rng(seedOf(o.key))
  for (const band of bands)
    for (const [x0, x1] of o.strips) {
      const w = x1 - x0
      // as few pieces as the band needs, each at most 150 rows with its overlaps
      const k = Math.ceil((band.n + ov) / (150 - ov))
      const step = Math.ceil(band.n / k)
      // the places a piece of w × h may come from: inside the field, clear of the cartouche, mostly lapis
      for (let p = 0; p < k; p++) {
        const y0 = band.y + p * step - ov
        const last = p === k - 1
        const h = (last ? band.y + band.n - (band.y + p * step) : step) + ov + (last ? ov : 0)
        let share = 0.7
        const fits = (x: number, yy: number) => x >= 0 && yy >= 0 && x + w <= src.w && yy + h <= src.h && ok(x, yy, w, h) === w * h && blue(x, yy, w, h) >= share * w * h
        let best: { b: Piece; e: number } | null = null
        const tryAt = (x: number, yy: number) => {
          if (!fits(x, yy)) return
          const b: Piece = { x, y: yy, w, h, t: 0 }
          // its first rows over what is above it, its last over what is below it (the band's last piece)
          let e = diff(out, src, b, x0, y0, x0, y0, w, ov)
          if (last) e += diff(out, src, b, x0, y0, x0, y0 + h - ov, w, ov)
          if (!best || e < best.e) best = { b, e }
        }
        // a draw over the painting, then the best one's neighbourhood (less of it blue where no piece is so blue)
        for (;;) {
          for (let c = 0; c < 2500; c++) tryAt(Math.floor(rand() * (src.w - w)), Math.floor(rand() * (src.h - h)))
          if (best || share <= 0.35) break
          share -= 0.1
        }
        if (!best) continue
        const found = best as { b: Piece; e: number }
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) tryAt(found.b.x + dx, found.b.y + dy)
        const b = (best as { b: Piece }).b
        const topSeam = seamAcross(out, src, b, x0, y0, x0, w, y0, ov, true)
        const footSeam = last ? seamAcross(out, src, b, x0, y0, x0, w, y0 + h - ov, ov, true) : null
        lay(out, src, b, x0, y0, (X, Y) => Y >= topSeam[X - x0] && (!footSeam || Y < footSeam[X - x0]))
      }
    }
  return canvasOf(out)
}

// MARK: - The gold leaf in the window

/** A leaf of `w` × `h` (the painting's pixels) quilted from pieces of the gold inside `cartouche` (a polygon in the
 *  painting's pixels; a piece at least `margin` px inside its edge), each as it is or turned half round: the best of a draw of candidates against the pieces laid left of and above it. Its colours are the
 *  cartouche's own. Null where the pixels cannot be read. */
export function quiltLeaf(art: HTMLImageElement, cartouche: P[], w: number, h: number, key: string, margin = 14): HTMLCanvasElement | null {
  const src = pixelsOf(art)
  if (!src) return null
  const B = 150
  const ov = 30
  const stepB = B - ov
  const out: Px = { w, h, d: new Uint8ClampedArray(w * h * 4) }
  const filled = new Uint8Array(w * h)
  const rand = rng(seedOf(key))
  // the places a piece may come from (read once for the painting): inside the cartouche, and none of its quarters darker
  // than the leaf is (a smudge of the leaf, as the lower cartouche has, never laid more than once, nor under a line: the
  // ink's contrast)
  const places = once(`leaf|${art.src}|${margin}`, () => {
    const inside = maskOf(src.w, src.h, cartouche, margin, true)
    if (!inside) return [] as P[]
    const ok = integral(inside, src.w, src.h)
    const luma = (i: number) => 0.2126 * src.d[i * 4] + 0.7152 * src.d[i * 4 + 1] + 0.0722 * src.d[i * 4 + 2]
    const dark = integral((i) => (inside[i] && luma(i) < 140 ? 1 : 0), src.w, src.h)
    const all: P[] = []
    for (let y = 0; y + B <= src.h; y += 3) for (let x = 0; x + B <= src.w; x += 3) if (ok(x, y, B, B) === B * B) all.push([x, y])
    // in ninths: a small spot of the leaf too (the second review: a brown spot came back four times in «تذهيب»)
    const q = B / 3
    const darkest = ([x, y]: P) => {
      let most = 0
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) most = Math.max(most, dark(x + i * q, y + j * q, q, q))
      return most / (q * q)
    }
    let out: P[] = []
    for (let cap = 0.04; all.length && !out.length && cap < 0.2; cap += 0.02) out = all.filter((p) => darkest(p) <= cap)
    return out
  })
  if (!places.length) return null
  for (let py = 0; py < h; py += stepB)
    for (let px = 0; px < w; px += stepB) {
      const left = px > 0 ? Math.min(ov, w - px) : 0
      const up = py > 0 ? Math.min(ov, h - py) : 0
      const bw = Math.min(B, w - px)
      const bh = Math.min(B, h - py)
      let best: { b: Piece; e: number } | null = null
      for (let c = 0; c < 40; c++) {
        const [x, y] = places[Math.floor(rand() * places.length)]
        // as it is or turned half round: never a piece mirrored beside its own like (the second review: a «( )» ghost)
        const b: Piece = { x, y, w: B, h: B, t: rand() < 0.5 ? 0 : 3 }
        let e = 0
        if (left) e += diff(out, src, b, px, py, px, py, left, bh)
        if (up) e += diff(out, src, b, px, py, px, py, bw, up)
        // a light draw: among pieces near the best, not always the same
        e *= 1 + 0.08 * rand()
        if (!best || e < best.e) best = { b, e }
      }
      const b = best!.b
      const vs = left ? seamDown(out, src, b, px, py, px, left, py, bh) : null
      const hs = up ? seamAcross(out, src, b, px, py, px, bw, py, up) : null
      lay(out, src, { ...b }, px, py, (X, Y) => {
        if (X >= px + bw || Y >= py + bh) return false
        const i = Y * w + X
        const ok2 = (!vs || X >= vs[Y - py] || !filled[i]) && (!hs || Y >= hs[X - px] || !filled[i])
        if (ok2) filled[i] = 1
        return ok2
      })
    }
  return canvasOf(out)
}
