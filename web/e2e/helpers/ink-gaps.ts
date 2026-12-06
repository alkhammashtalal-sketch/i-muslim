import type { Locator, Page } from '@playwright/test'

// «لا يتلاصق سطران أبدًا» (CLAUDE.md §8: the tails of the letters and the marks never touch the next line), measured by the
// ink itself and not by the line boxes (item shahid140, Talal 6 Dec 13:37: «الشاهد» on «العظيم»'s first page rode on the
// waqf mark of Ayat al-Kursi's first line, a mark that rose above its line box).
// Every text block of a box (the nearest block or inline-block holding a text node: a title, a verse, a reference, a
// meaning, a pill) gets its ink read from a screenshot: the box on white with every other paint taken away (grounds,
// borders, pictures, the time layers), each block's text in one of three pure colours, so that no two blocks whose
// windows (the block's text rects grown by its font size) meet share a colour in the same picture; more pictures when
// three colours are not enough. A pixel belongs to a colour when that channel stands above the darkest one (the
// anti-aliased edge of red on white is still red; where two colours mix, the pixel counts for both). Then for each pair
// of blocks one above the other whose ink overlaps across, the gap between the upper one's lowest ink and the lower
// one's highest ink. Read only: the page is put back as it was.

export type InkBlock = { text: string; cls: string; box: { l: number; t: number; r: number; b: number }; ink: { l: number; t: number; r: number; b: number } | null }
export type InkGap = { upper: string; lower: string; gap: number }

const COLORS = ['#ff0000', '#00ff00', '#0000ff'] as const

/** The ink of every text block in `root`, and the vertical gaps between the blocks one above the other. */
export async function inkGaps(page: Page, root: Locator): Promise<{ blocks: InkBlock[]; gaps: InkGap[] }> {
  const size = page.viewportSize()!
  // the whole box in sight at once: the viewport as tall as the box (the screen's own scroller does not grow a page
  // screenshot), the width unchanged so no line breaks anew
  const h = await root.evaluate((x) => Math.ceil(x.getBoundingClientRect().height))
  if (h + 200 > size.height) await page.setViewportSize({ width: size.width, height: Math.min(h + 200, 8000) })
  try {
    await root.evaluate((x) => x.scrollIntoView({ block: 'start' }))
    await page.waitForTimeout(50)
    const plan = await root.evaluate((rootEl, colors) => {
      const ATTR = 'data-ink140'
      document.querySelectorAll(`[${ATTR}]`).forEach((e) => e.removeAttribute(ATTR))
      rootEl.setAttribute('data-ink140-root', '')
      const style = document.createElement('style')
      style.id = 'ink140-style'
      const R = '[data-ink140-root]'
      style.textContent = [
        `${R} { background: #fff !important; }`,
        `${R}, ${R} *, ${R} *::before, ${R} *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; background: transparent !important; border-color: transparent !important; box-shadow: none !important; outline-color: transparent !important; text-decoration-color: transparent !important; filter: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important; mask: none !important; -webkit-mask: none !important; transition: none !important; animation: none !important; }`,
        `${R} { background: #fff !important; }`,
        `${R} svg, ${R} img, ${R} canvas, ${R} video, ${R} picture { visibility: hidden !important; }`,
        `[data-ink140-hide] { visibility: hidden !important; }`,
        ...colors.map((c, i) => `${R} [${ATTR}="${i}"], ${R}[${ATTR}="${i}"] { color: ${c} !important; -webkit-text-fill-color: ${c} !important; opacity: 1 !important; }`),
      ].join('\n')
      document.head.appendChild(style)
      // what floats over the box from outside it (the bottom bar, a sticky header) is taken away
      for (const e of document.body.querySelectorAll<HTMLElement>('*')) {
        if (rootEl.contains(e) || e.contains(rootEl)) continue
        const p = getComputedStyle(e).position
        if (p === 'fixed' || p === 'sticky') e.setAttribute('data-ink140-hide', '')
      }
      // the text blocks
      const blockOf = (el: Element): Element => {
        for (let x: Element | null = el; x && x !== rootEl; x = x.parentElement) {
          const d = getComputedStyle(x).display
          if (d !== 'inline' && d !== 'contents') return x
        }
        return rootEl
      }
      type B = { el: Element; holders: Set<Element>; rects: DOMRect[]; fs: number; text: string }
      const blocks = new Map<Element, B>()
      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.textContent ?? ''
        if (!t.trim()) continue
        const holder = n.parentElement!
        if (holder.closest('.sr-only, [aria-hidden="true"] svg, svg, [hidden]')) continue
        const cs = getComputedStyle(holder)
        if (cs.visibility === 'hidden' || cs.display === 'none') continue
        const range = document.createRange()
        range.selectNodeContents(n)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
        if (!rects.length) continue
        const el = blockOf(holder)
        const b = blocks.get(el) ?? { el, holders: new Set(), rects: [], fs: parseFloat(getComputedStyle(el).fontSize) || 16, text: '' }
        b.holders.add(holder)
        b.rects.push(...rects)
        b.text += t
        blocks.set(el, b)
      }
      const list = [...blocks.values()].map((b) => {
        const box = { l: Math.min(...b.rects.map((r) => r.left)), t: Math.min(...b.rects.map((r) => r.top)), r: Math.max(...b.rects.map((r) => r.right)), b: Math.max(...b.rects.map((r) => r.bottom)) }
        const m = Math.max(b.fs, 12)
        return { ...b, box, win: { l: box.l - m / 2, t: box.t - m, r: box.r + m / 2, b: box.b + m } }
      })
      list.sort((a, b) => a.box.t - b.box.t || a.box.l - b.box.l)
      // three colours, rounds of pictures: a block takes the first colour none of the blocks its window meets has
      type W = { l: number; t: number; r: number; b: number }
      const meet = (a: W, b: W) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b
      const slot: { round: number; color: number }[] = []
      list.forEach((b, i) => {
        for (let round = 0; ; round++) {
          const used = new Set(list.slice(0, i).flatMap((o, j) => (slot[j].round === round && meet(o.win, b.win) ? [slot[j].color] : [])))
          const color = [0, 1, 2].find((c) => !used.has(c))
          if (color != null) {
            slot.push({ round, color })
            break
          }
        }
      })
      ;(window as unknown as { __ink140: unknown }).__ink140 = list.map((b, i) => ({ holders: [...b.holders], ...slot[i] }))
      const r0 = rootEl.getBoundingClientRect()
      return {
        clip: { x: Math.max(0, r0.left), y: Math.max(0, r0.top), width: Math.min(r0.width, innerWidth - Math.max(0, r0.left)), height: Math.min(r0.height, innerHeight - Math.max(0, r0.top)) },
        rounds: Math.max(0, ...slot.map((s) => s.round)) + 1,
        blocks: list.map((b, i) => ({ text: b.text.replace(/\s+/g, ' ').trim().slice(0, 40), cls: (b.el as HTMLElement).className?.toString?.() ?? b.el.tagName, box: b.box, win: b.win, ...slot[i] })),
      }
    }, COLORS)
    const inks: (InkBlock['ink'] | null)[] = plan.blocks.map(() => null)
    for (let round = 0; round < plan.rounds; round++) {
      await root.evaluate((_, round) => {
        const all = (window as unknown as { __ink140: { holders: Element[]; round: number; color: number }[] }).__ink140
        for (const b of all) for (const h of b.holders) {
          if (b.round === round) h.setAttribute('data-ink140', String(b.color))
          else h.removeAttribute('data-ink140')
        }
      }, round)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const pic = await page.screenshot({ clip: plan.clip, animations: 'disabled', scale: 'device' })
      const found = await page.evaluate(
        async ([src, clip, blocks, round]) => {
          const im = await new Promise<HTMLImageElement>((ok) => {
            const x = new Image()
            x.onload = () => ok(x)
            x.src = src
          })
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d', { willReadFrequently: true })!
          g.drawImage(im, 0, 0)
          const k = im.naturalWidth / clip.width
          const px = g.getImageData(0, 0, c.width, c.height).data
          return blocks.map((b) => {
            if (b.round !== round) return null
            const x0 = Math.max(0, Math.floor((b.win.l - clip.x) * k))
            const x1 = Math.min(c.width, Math.ceil((b.win.r - clip.x) * k))
            const y0 = Math.max(0, Math.floor((b.win.t - clip.y) * k))
            const y1 = Math.min(c.height, Math.ceil((b.win.b - clip.y) * k))
            let l = Infinity, t = Infinity, r = -Infinity, bt = -Infinity
            for (let y = y0; y < y1; y++)
              for (let x = x0; x < x1; x++) {
                const o = (y * c.width + x) * 4
                const v = [px[o], px[o + 1], px[o + 2]]
                const lo = Math.min(v[0], v[1], v[2])
                const hi = Math.max(v[0], v[1], v[2])
                const ch = v[b.color]
                if (ch - lo > 40 && ch >= hi - 40) {
                  if (x < l) l = x
                  if (x > r) r = x
                  if (y < t) t = y
                  if (y > bt) bt = y
                }
              }
            return r < 0 ? null : { l: clip.x + l / k, t: clip.y + t / k, r: clip.x + (r + 1) / k, b: clip.y + (bt + 1) / k }
          })
        },
        [`data:image/png;base64,${pic.toString('base64')}`, plan.clip, plan.blocks, round] as const,
      )
      found.forEach((f, i) => f && (inks[i] = f))
    }
    const blocks: InkBlock[] = plan.blocks.map((b, i) => ({ text: b.text, cls: b.cls, box: b.box, ink: inks[i] }))
    const gaps: InkGap[] = []
    for (const a of blocks)
      for (const b of blocks) {
        if (a === b || !a.ink || !b.ink) continue
        // b under a: its text starts lower, and the two are not on one row (side by side, as two pills)
        const over = Math.min(a.box.b, b.box.b) - Math.max(a.box.t, b.box.t)
        if (b.box.t <= a.box.t || over > 0.5 * Math.min(a.box.b - a.box.t, b.box.b - b.box.t)) continue
        // their ink overlaps across: they could touch
        if (!(a.ink.l < b.ink.r && b.ink.l < a.ink.r)) continue
        gaps.push({ upper: `${a.cls}: ${a.text}`, lower: `${b.cls}: ${b.text}`, gap: Math.round((b.ink.t - a.ink.b) * 10) / 10 })
      }
    return { blocks, gaps }
  } finally {
    await root.evaluate(() => {
      document.getElementById('ink140-style')?.remove()
      document.querySelectorAll('[data-ink140], [data-ink140-root], [data-ink140-hide]').forEach((e) => {
        e.removeAttribute('data-ink140')
        e.removeAttribute('data-ink140-root')
        e.removeAttribute('data-ink140-hide')
      })
      delete (window as unknown as { __ink140?: unknown }).__ink140
    })
    if (page.viewportSize()!.height !== size.height) await page.setViewportSize(size)
  }
}
