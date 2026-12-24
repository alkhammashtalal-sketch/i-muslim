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

// With `full` (add-on 0072-add158 §2.3, e2e/v2-0072-cards-158.spec.ts), for the ten designs alike:
//   - the gap between lines in the three first designs too (their faint large number behind the text, an ornament at
//     18% ink, left out of it), and every line inside the writing frame;
//   - each card's sources: every piece's by-line (the grade and the takhrij, «قال فلان»), its source line, an ayah's
//     place and its meaning's translator, an explanation's note, written on the card (its lines joined);
//   - each card's ayah lines: in «Cards Hafs», no line opening with a waqf mark or the ayah's number, and the lines
//     joined word for word the pieces' text with the number on the last part;
//   - every section of the set laid out: those no card holds (left out, with the builder's «too long» line), and of
//     those laid out, each text's pieces joined its text exactly, a hadith's first card past its isnad.

/** `frameOnly`: the writing-frame check alone (add-on 0072-add108 §3), for the three first designs. */
export type IllArg = { styles: string[]; shapes: string[]; board?: { style: string; shape: string; pages: number[] }[]; frameOnly?: boolean; /** every section, not the builder's first 20 cards */ all?: boolean; /** the checks of add-on 0072-add158 §2.3 (above) */ full?: boolean; /** with `full`: the first card of each section at the post, at a third of its size, for the boards */ firsts?: boolean }
export type IllRole = { role: string; minBlur: number; p1Raw: number; px: number; worstAt: number[] }
export type IllCard = { style: string; shape: string; page: number; kind: string; fits: string; scale: string; roles: IllRole[]; minGap: number; gapAt: string; ayahPx: number; otherPx: number; outside: string[]; /** `full`: a source not on the card, an ayah line amiss */ amiss?: string[]; /** `full`: the card's lines */ lines?: number }
export type IllForm = { style: string; shape: string; pages: number; sections: string[]; cards: IllCard[]; /** `full`: the sections no card holds */ left?: string[]; /** `full`: a text not whole on its cards, a hadith's isnad alone */ whole?: string[] }
export type IllResult = { deck: string; forms: IllForm[]; board: { style: string; shape: string; page: number; url: string }[]; /** `firsts`: each section's first card */ firsts?: { style: string; section: string; url: string }[] }

export async function illCheck(arg: IllArg): Promise<IllResult> {
  type Log = { role: string; text: string; font: string; px: number; x: number; y: number; align: CanvasTextAlign; dir: 'rtl' | 'ltr'; baseline: CanvasTextBaseline; color: string }
  const g = globalThis as unknown as { __cardsDeck?: unknown; __cardsLog?: Log[][]; __cardsNoText?: boolean }
  const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
  const draw = await load('/src/v2/cards/draw.ts')
  const model = await load('/src/v2/cards/model.ts')
  const mark = await load('/src/v2/reading/store-mark.ts')
  const strings = await load('/src/v2/cards/strings.ts')
  const fan = await load('/src/v2/cards/strings-fan.ts')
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
  /** The gaps: two lines one over the other (their centres apart by more than a third of the smaller size), the least
   *  vertical space between their ink, column by column (each column ±3 px). */
  const gapOf = (lines: { e: Log; b: { x0: number; x1: number; y0: number; y1: number } }[]) => {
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
    return { minGap, gapAt }
  }
  /** An ornament's ink, not a line of text: a colour at 25% or less (the large number of «الورق», at 18%). */
  const faint = (c: string) => {
    const a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(c ?? '')
    return !!a && Number(a[1]) <= 0.25
  }
  const flat = (t: string) => t.replace(/\s+/g, ' ').trim()
  // (۞, the hizb's mark, opens its ayah in source (أ))
  const WAQF_HEAD = /^[\u06D6-\u06DD\u06DF-\u06ED\u0660-\u0669]/
  /** `full`: what a card's lines leave out of its pieces' sources, and its ayah lines amiss. */
  const amissOf = (p: { kind: string; pieces?: { block: any; text: string; last: boolean; parts: number }[] }, log: Log[], style: string) => {
    if (p.kind !== 'body' || !p.pieces) return []
    const out: string[] = []
    // a source set on lines of its own, one for each of its parts (add-on 0072-add180, «the by-line and the source on lines
    // of their own»; model.ts Block `lines`, draw.ts heroPlan): the words compared, what parts them being the line's end
    const words = (t: string) => flat(t.replace(/\s*[✦·،]\s*/g, ' '))
    const all = words(log.map((e) => e.text).join(' '))
    const need = (what: string, t: string | undefined) => {
      if (t && t.trim() && !all.includes(words(t))) out.push(`${what} «${flat(t).slice(0, 40)}» not on the card`)
    }
    for (const pc of p.pieces) {
      const b = pc.block
      need('source', b.source)
      if (b.kind === 'ayah') {
        need('place', b.ref)
        if (b.meaning) need('translator', b.meaning.by)
      }
      if (b.kind === 'quote') need('by-line', b.by)
      if (b.kind === 'explain') need('note', b.note)
    }
    // the ayah lines: in «Cards Hafs», none opening with a waqf mark or the number, the words those of the pieces
    const hafs = log.filter((e) => /Cards Hafs/.test(e.font))
    for (const e of hafs) if (WAQF_HEAD.test(e.text.trim())) out.push(`an ayah line opens with «${e.text.trim().slice(0, 2)}»`)
    const ayat = p.pieces.filter((pc) => pc.block.kind === 'ayah')
    const want = flat(ayat.map((pc) => `${pc.text.trim()}${pc.last ? ` ${pc.block.num}` : ''}`).join(' '))
    const got = flat(hafs.map((e) => e.text).join(' '))
    if (want !== got) out.push(`the ayah lines «${got.slice(0, 30)}…» not the ayah «${want.slice(0, 30)}…» (${style})`)
    if (ayat.length && log.some((e) => !/Cards Hafs/.test(e.font) && /Amiri/.test(e.font) && ayat.some((pc) => e.text.length > 12 && flat(pc.text).includes(flat(e.text))))) out.push('an ayah line in Amiri')
    return out
  }
  /** A card at a third of its size, for the boards. */
  const third = (c: HTMLCanvasElement) => {
    const t = document.createElement('canvas')
    t.width = Math.round(c.width / 3)
    t.height = Math.round(c.height / 3)
    const x = t.getContext('2d')!
    x.imageSmoothingQuality = 'high'
    x.drawImage(c, 0, 0, t.width, t.height)
    return t.toDataURL('image/png')
  }
  const firsts: { style: string; section: string; url: string }[] | null = arg.full && arg.firsts ? [] : null
  const forms: IllResult['forms'] = []
  const board: IllResult['board'] = []
  for (const style of arg.styles)
    for (const shape of arg.shapes) {
      const m = draw.measureFor(deck, shape, style)
      const chosen = arg.all ? deck.sections.map((x) => x.id) : model.defaultChoice(deck.sections, m)
      const sections = deck.sections.filter((x) => chosen.includes(x.id))
      const pages = draw.layoutFor(deck, shape, sections, style)
      const s = strings.cardsStrings(deck.lang)
      const opts = { deck, shape, style, pages, corner: s.of, appName: mark.APP_NAME_ON_IMAGE[deck.lang] ?? mark.APP_NAME_ON_IMAGE.ar, storeLine: mark.storeMark(deck.lang).line, storeUrl: mark.storeMark(deck.lang).url, scanHint: fan.fanStrings(deck.lang).scanHint }
      g.__cardsLog = []
      const cards: HTMLCanvasElement[] = await draw.drawCards(opts, 1)
      const logs = g.__cardsLog
      g.__cardsLog = undefined
      // the ground with no text, for the contrast (the designs drawn from the art). With a log open: draw.ts withholds
      // the lines a design writes with ctx.fillText only while it logs them (drawPage's patch), and since the rounds of
      // add-ons 0072-add180 to 0072-add204 the covers and closing cards write theirs so («مسلم», the kicker, the title);
      // without it they stayed on the ground and were measured against themselves (contrast 1). That log is dropped.
      g.__cardsNoText = true
      g.__cardsLog = []
      const grounds: HTMLCanvasElement[] = arg.frameOnly ? cards.map(() => document.createElement('canvas')) : await draw.drawCards(opts, 1)
      g.__cardsLog = undefined
      g.__cardsNoText = false
      // `full`: every section laid out, those left out, each text whole on its cards, a hadith past its isnad
      const left: string[] = []
      const whole: string[] = []
      if (arg.full)
        for (const sec of deck.sections as { id: string; blocks: { kind: string; text: string; big?: boolean }[] }[]) {
          const x = model.layoutSectionX(sec, m)
          if (!x.fits) {
            left.push(sec.id)
            continue
          }
          const pcs = (x.cards as { block: { kind: string; text: string; big?: boolean }; text: string }[][]).flat()
          // an ayah with its meaning too tall for one card is laid out as the ayah, then its meaning as a quote: the
          // pieces of each block, by the block they lie in
          const byBlock = new Map<unknown, string[]>()
          for (const pc of pcs) byBlock.set(pc.block, [...(byBlock.get(pc.block) ?? []), pc.text])
          for (const [b, ts] of byBlock) {
            const bb = b as { kind: string; text: string; big?: boolean }
            if (ts.join('') !== bb.text) whole.push(`${sec.id}: «${bb.text.slice(0, 24)}» not whole on its cards`)
            if (bb.kind === 'quote' && bb.big && model.isnadEnd(bb.text) > 0 && ts[0].length <= model.isnadEnd(bb.text)) whole.push(`${sec.id}: the isnad alone on its first card`)
          }
        }
      const W = cards[0].width
      const H = cards[0].height
      const frame = draw.writingFrame(style, shape).rects as { x0: number; x1: number; top: number; bottom: number }[]
      const shp = arg.frameOnly ? null : draw.illShape(style, shape, W, H)
      const out: IllCard[] = []
      for (let k = 0; k < cards.length; k++) {
        const log: Log[] = logs[k] ?? []
        const amiss = arg.full ? amissOf(pages[k], log, style) : undefined
        if (firsts && shape === 'post' && pages[k].kind === 'body' && pages[k].head && !firsts.some((f) => f.style === style && f.section === pages[k].section.id)) firsts.push({ style, section: pages[k].section.id, url: third(cards[k]) })
        if (arg.frameOnly) {
          const outside = log
            .map((e) => ({ e, b: boxOf(e) }))
            .filter(({ b }) => !frame.some((r) => b.x0 >= r.x0 - 1 && b.x1 <= r.x1 + 1 && b.y0 >= r.top - 1 && b.y1 <= r.bottom + 1))
            .map(({ e, b }) => `${e.text.slice(0, 24)} [${Math.round(b.x0)},${Math.round(b.x1)}]×[${Math.round(b.y0)},${Math.round(b.y1)}]`)
          // `full`: the gaps here too, the faint large number of «الورق» (an ornament at 18% ink behind the text) apart
          const gap = arg.full ? gapOf(log.filter((e) => !faint(e.color)).map((e) => ({ e, b: boxOf(e) }))) : { minGap: 1e9, gapAt: '' }
          out.push({ style, shape, page: k, kind: pages[k].kind === 'body' ? pages[k].section.id : pages[k].kind, fits: cards[k].dataset.fits ?? '', scale: cards[k].dataset.scale ?? '', roles: [], minGap: gap.minGap === 1e9 ? -1 : gap.minGap, gapAt: gap.gapAt, ayahPx: 0, otherPx: 0, outside, ...(amiss ? { amiss, lines: log.length } : {}) })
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
          // a text card in its window (add-on 0072-add171: the cover's shape grown), the cover and the closing card in the art's own
          const own = (pages[k].kind === 'body' && draw.textShape ? draw.textShape(style, shape, W, H) : null) ?? shp!
          const slot = e.role === 'corner' ? own.crown : e.role === 'app' ? own.foot : null
          const rect = slot ? { x0: slot.cx - slot.w / 2, x1: slot.cx + slot.w / 2, top: slot.y0, bottom: slot.y1 } : own.body
          // The rounds' covers (add-ons 0072-add184 §1 to 0072-add204; draw.ts drawCoverIll, COVER_ILL) set their block
          // (the kicker, the title, «مسلم») in a place of their own, and «مسلم» in the middle of the foot's band where a
          // round says so (midFoot, add188 §1): the design's writing frame names these places (draw.ts writingFrame).
          // And since the rounds, «مسلم» on a text card stands under its source inside the frame (add184 §2 to add190:
          // «مسلم» and the number under them), in the reader's script («मुस्लिम» is wider than the foot's slot).
          // A large saying's card (draw.ts drawHero, which marks it with its ink lines) writes the number beside «مسلم»
          // under the source (footPair: add184 §2, add185 §2, add186 §3), not in the crown: held so, inside the frame, as
          // «مسلم» is (decision 382: add259's room let a saying reach it on the story).
          const hero = pages[k].kind === 'body' && cards[k].dataset.inkLines !== undefined
          const coverOk = (pages[k].kind === 'cover' || (pages[k].kind === 'body' && (e.role === 'app' || (hero && e.role === 'corner')))) && frame.some((r) => inR(b, r))
          if (!inR(b, rect) && !coverOk) outside.push(`${e.role}:${e.text.slice(0, 24)} [${Math.round(b.x0)},${Math.round(b.x1)}]×[${Math.round(b.y0)},${Math.round(b.y1)}]`)
        }
        const { minGap, gapAt } = gapOf(lines)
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
          ...(amiss ? { amiss, lines: log.length } : {}),
        })
        const want = arg.board?.find((x) => x.style === style && x.shape === shape)
        if (want?.pages.includes(k) || want?.pages.includes(k - cards.length)) board.push({ style, shape, page: k, url: cards[k].toDataURL('image/png') })
        // Each card let go once measured (a set at full size, twice, is large).
        cards[k].width = grounds[k].width = 0
      }
      forms.push({ style, shape, pages: pages.length, sections: sections.map((x) => x.id), cards: out, ...(arg.full ? { left, whole } : {}) })
    }
  return { deck: deck.fileBase, forms, board, ...(firsts ? { firsts } : {}) }
}
