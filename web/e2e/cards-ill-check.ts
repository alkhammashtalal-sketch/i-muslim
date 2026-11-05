// The measures of the two illuminated designs (add-on 0072-add104 §1), run in the page on the development server
// (page.evaluate(illCheck, …)): self-contained. The set is the one the screen gave the builder (CardsSheet's
// window.__cardsDeck, development only); the cards are drawn by the app's own modules (draw.ts, model.ts) at full size,
// once with their text and once without it (window.__cardsNoText), and every line the designs write is logged
// (window.__cardsLog). For each card:
//   - contrast: the ink against every pixel of the ground in each line's box, after smoothing the ground by a box of
//     radius 6% of the line's size (the width of a stroke), and its 1st percentile with no smoothing (r3's method);
//   - the gap: the least vertical space between the ink of two lines, column by column (each column ±3 px), for every
//     two lines one over the other (r3 measured the consecutive ones);
//   - the ayah: its size against the largest other text on its card;
//   - the place: every line inside the cartouche (the body, the crown for the number, the foot for the app's name).

/** `frameOnly`: the writing-frame check alone (add-on 0072-add108 §3), for the three first designs. */
export type IllArg = { styles: string[]; shapes: string[]; board?: { style: string; shape: string; pages: number[] }[]; frameOnly?: boolean; /** every section, not the builder's first 20 cards */ all?: boolean }
export type IllRole = { role: string; minBlur: number; p1Raw: number; px: number; worstAt: number[] }
export type IllCard = { style: string; shape: string; page: number; kind: string; fits: string; scale: string; roles: IllRole[]; minGap: number; gapAt: string; ayahPx: number; otherPx: number; outside: string[] }
export type IllResult = { deck: string; forms: { style: string; shape: string; pages: number; sections: string[]; cards: IllCard[] }[]; board: { style: string; shape: string; page: number; url: string }[] }

export async function illCheck(arg: IllArg): Promise<IllResult> {
  type Log = { role: string; text: string; font: string; px: number; x: number; y: number; align: CanvasTextAlign; dir: 'rtl' | 'ltr'; baseline: CanvasTextBaseline; color: string }
  const g = globalThis as unknown as { __cardsDeck?: unknown; __cardsLog?: Log[][]; __cardsNoText?: boolean }
  const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
  const draw = await load('/src/v2/cards/draw.ts')
  const model = await load('/src/v2/cards/model.ts')
  const mark = await load('/src/v2/reading/store-mark.ts')
  const strings = await load('/src/v2/cards/strings.ts')
  const deck = g.__cardsDeck as { fileBase: string; lang: string; sections: { id: string }[] } | undefined
  if (!deck) throw new Error('no set')
  await draw.loadFonts(deck)
  const lum = (r: number, gg: number, b: number) => {
    const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b)
  }
  // the ink of each line as the card wrote it (each design its own)
  const lumHex = (h: string) => lum(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16))
  let inkL = lum(10, 12, 34)
  const contrast = (l: number) => (Math.max(inkL, l) + 0.05) / (Math.min(inkL, l) + 0.05)
  const work = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  /** The box of a logged line. */
  const boxOf = (e: Log) => {
    work.font = e.font
    work.textAlign = e.align
    work.direction = e.dir
    work.textBaseline = e.baseline
    const m = work.measureText(e.text)
    return { x0: e.x - m.actualBoundingBoxLeft, x1: e.x + m.actualBoundingBoxRight, y0: e.y - m.actualBoundingBoxAscent, y1: e.y + m.actualBoundingBoxDescent }
  }
  /** A line's ink alone: per column of the card its top and bottom. */
  const inkOf = (e: Log, b: { x0: number; x1: number; y0: number; y1: number }) => {
    const ox = Math.floor(b.x0) - 4
    const oy = Math.floor(b.y0) - 4
    const w = Math.ceil(b.x1 - b.x0) + 8
    const h = Math.ceil(b.y1 - b.y0) + 8
    const c = document.createElement('canvas')
    c.width = Math.max(1, w)
    c.height = Math.max(1, h)
    const x = c.getContext('2d', { willReadFrequently: true })!
    x.font = e.font
    x.textAlign = e.align
    x.direction = e.dir
    x.textBaseline = e.baseline
    x.fillStyle = '#000'
    x.fillText(e.text, e.x - ox, e.y - oy)
    const d = x.getImageData(0, 0, c.width, c.height).data
    const top = new Map<number, number>()
    const bot = new Map<number, number>()
    for (let yy = 0; yy < c.height; yy++)
      for (let xx = 0; xx < c.width; xx++)
        if (d[(yy * c.width + xx) * 4 + 3] > 24) {
          const X = xx + ox
          const Y = yy + oy
          if (!top.has(X) || Y < top.get(X)!) top.set(X, Y)
          if (!bot.has(X) || Y > bot.get(X)!) bot.set(X, Y)
        }
    return { top, bot }
  }
  const forms: IllResult['forms'] = []
  const board: IllResult['board'] = []
  for (const style of arg.styles)
    for (const shape of arg.shapes) {
      const m = draw.measureFor(deck, shape, style)
      const chosen = arg.all ? deck.sections.map((x) => x.id) : model.defaultChoice(deck.sections, m)
      const sections = deck.sections.filter((x) => chosen.includes(x.id))
      const pages = draw.layoutFor(deck, shape, sections, style)
      const s = strings.cardsStrings(deck.lang)
      const opts = { deck, shape, style, pages, corner: s.of, appName: mark.APP_NAME_ON_IMAGE[deck.lang] ?? mark.APP_NAME_ON_IMAGE.ar, storeLine: mark.storeMark(deck.lang).line, storeUrl: mark.storeMark(deck.lang).url, scanHint: s.scanHint }
      g.__cardsLog = []
      const cards: HTMLCanvasElement[] = await draw.drawCards(opts, 1)
      const logs = g.__cardsLog
      g.__cardsLog = undefined
      g.__cardsNoText = true
      const grounds: HTMLCanvasElement[] = await draw.drawCards(opts, 1)
      g.__cardsNoText = false
      const W = cards[0].width
      const H = cards[0].height
      const frame = draw.writingFrame(style, shape).rects as { x0: number; x1: number; top: number; bottom: number }[]
      const shp = arg.frameOnly ? null : draw.illShape(style, shape, W, H)
      const out: IllCard[] = []
      for (let k = 0; k < cards.length; k++) {
        const log: Log[] = logs[k] ?? []
        if (arg.frameOnly) {
          const outside = log
            .map((e) => ({ e, b: boxOf(e) }))
            .filter(({ b }) => !frame.some((r) => b.x0 >= r.x0 - 1 && b.x1 <= r.x1 + 1 && b.y0 >= r.top - 1 && b.y1 <= r.bottom + 1))
            .map(({ e, b }) => `${e.text.slice(0, 24)} [${Math.round(b.x0)},${Math.round(b.x1)}]×[${Math.round(b.y0)},${Math.round(b.y1)}]`)
          out.push({ style, shape, page: k, kind: pages[k].kind === 'body' ? pages[k].section.id : pages[k].kind, fits: cards[k].dataset.fits ?? '', scale: cards[k].dataset.scale ?? '', roles: [], minGap: -1, gapAt: '', ayahPx: 0, otherPx: 0, outside })
          cards[k].width = grounds[k].width = 0
          continue
        }
        const gd = grounds[k].getContext('2d')!.getImageData(0, 0, W, H).data
        const L = new Float64Array(W * H)
        for (let i = 0; i < W * H; i++) L[i] = lum(gd[i * 4], gd[i * 4 + 1], gd[i * 4 + 2])
        const I = new Float64Array((W + 1) * (H + 1))
        for (let y = 0; y < H; y++) {
          let s = 0
          for (let x = 0; x < W; x++) {
            s += L[y * W + x]
            I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s
          }
        }
        const mean = (x: number, y: number, r: number) => {
          const xa = Math.max(0, x - r), xb = Math.min(W - 1, x + r), ya = Math.max(0, y - r), yb = Math.min(H - 1, y + r)
          return (I[(yb + 1) * (W + 1) + xb + 1] - I[ya * (W + 1) + xb + 1] - I[(yb + 1) * (W + 1) + xa] + I[ya * (W + 1) + xa]) / ((xb - xa + 1) * (yb - ya + 1))
        }
        const roles = new Map<string, { blur: number; raw: number[]; px: number; at: number[] }>()
        const lines = log.map((e) => ({ e, b: boxOf(e) }))
        const outside: string[] = []
        const inR = (b: { x0: number; x1: number; y0: number; y1: number }, r: { x0: number; x1: number; top: number; bottom: number }) => b.x0 >= r.x0 - 1 && b.x1 <= r.x1 + 1 && b.y0 >= r.top - 1 && b.y1 <= r.bottom + 1
        for (const { e, b } of lines) {
          const r = Math.max(2, Math.round(e.px * 0.06))
          inkL = lumHex(e.color ?? '#0a0c22')
          const cur = roles.get(e.role) ?? { blur: 1e9, raw: [] as number[], px: e.px, at: [0, 0] }
          for (let y = Math.max(0, Math.floor(b.y0)); y <= Math.min(H - 1, Math.ceil(b.y1)); y++)
            for (let x = Math.max(0, Math.floor(b.x0)); x <= Math.min(W - 1, Math.ceil(b.x1)); x++) {
              cur.raw.push(contrast(L[y * W + x]))
              const cb = contrast(mean(x, y, r))
              if (cb < cur.blur) {
                cur.blur = cb
                cur.at = [x, y]
              }
            }
          cur.px = Math.max(cur.px, e.px)
          roles.set(e.role, cur)
          const slot = e.role === 'corner' ? shp!.crown : e.role === 'app' ? shp!.foot : null
          const rect = slot ? { x0: slot.cx - slot.w / 2, x1: slot.cx + slot.w / 2, top: slot.y0, bottom: slot.y1 } : shp!.body
          if (!inR(b, rect)) outside.push(`${e.role}:${e.text.slice(0, 24)} [${Math.round(b.x0)},${Math.round(b.x1)}]×[${Math.round(b.y0)},${Math.round(b.y1)}]`)
        }
        // The gaps: two lines one over the other (their centres apart by more than a third of the smaller size).
        const inks = lines.map(({ e, b }) => ({ e, b, ink: inkOf(e, b) }))
        let minGap = 1e9
        let gapAt = ''
        for (let i = 0; i < inks.length; i++)
          for (let j = 0; j < inks.length; j++) {
            if (i === j) continue
            const a = inks[i]
            const c = inks[j]
            const ca = (a.b.y0 + a.b.y1) / 2
            const cc = (c.b.y0 + c.b.y1) / 2
            if (!(cc > ca + Math.min(a.e.px, c.e.px) / 3)) continue
            if (c.b.y0 - a.b.y1 > 60) continue
            for (const [x] of a.ink.bot) {
              let ab = -1
              let ct = 1e9
              for (let d = -3; d <= 3; d++) {
                const v = a.ink.bot.get(x + d)
                if (v !== undefined && v > ab) ab = v
                const t = c.ink.top.get(x + d)
                if (t !== undefined && t < ct) ct = t
              }
              if (ab >= 0 && ct < 1e9 && ct - ab < minGap) {
                minGap = ct - ab
                gapAt = `${a.e.role}«${a.e.text.slice(-12)}» over ${c.e.role}«${c.e.text.slice(0, 12)}» at x ${x}`
              }
            }
          }
        const q = (a: number[], p: number) => {
          a.sort((x, y) => x - y)
          return a[Math.min(a.length - 1, Math.floor(a.length * p))]
        }
        const ayah = log.filter((e) => e.role === 'ayah').map((e) => e.px)
        const other = log.filter((e) => e.role !== 'ayah').map((e) => e.px)
        out.push({
          style, shape, page: k, kind: pages[k].kind === 'body' ? pages[k].section.id : pages[k].kind, fits: cards[k].dataset.fits ?? '', scale: cards[k].dataset.scale ?? '',
          roles: [...roles].map(([role, v]) => ({ role, minBlur: +v.blur.toFixed(2), p1Raw: +q(v.raw, 0.01).toFixed(2), px: v.px, worstAt: v.at })),
          minGap: minGap === 1e9 ? -1 : minGap, gapAt, ayahPx: ayah.length ? Math.min(...ayah) : 0, otherPx: other.length ? Math.max(...other) : 0, outside,
        })
        const want = arg.board?.find((x) => x.style === style && x.shape === shape)
        if (want?.pages.includes(k) || want?.pages.includes(k - cards.length)) board.push({ style, shape, page: k, url: cards[k].toDataURL('image/png') })
        // Each card let go once measured (a set at full size, twice, is large).
        cards[k].width = grounds[k].width = 0
      }
      forms.push({ style, shape, pages: pages.length, sections: sections.map((x) => x.id), cards: out })
    }
  return { deck: deck.fileBase, forms, board }
}
