import { type Page } from '@playwright/test'

// The ink of every framed text, letter and icon on the site, shared by site277.spec.ts (Chrome) and site281.spec.ts
// (WebKit at an iPhone's width; add-on 0072-add281 §1). CLAUDE.md §8, Talal 3 Dec 09:43.
/** `empty`: a frame with no ink at all (an icon circle with nothing drawn in it, add-on 0072-add281 §2) */
export type InkRow = { what: string; w: number; h: number; top: number; bottom: number; left: number; right: number; empty?: boolean }
/** Every framed text, letter and icon's ink inside its frame: the element as drawn, and again with its ink made
 *  transparent (text, currentColor icons, the medallion's letter), the difference is the ink. */
export const INK_SEL = [
    '.lbtn', '.store', '.tourbtn i', '.ctrl .nx', '.ctrl .pv', '.ctrl .pl', '.chaps button', '.wa', '.entry .ic', '.clip', '.clip i',
    '.hint:not(.off)', '.ainote:not([hidden])', '.playrow', '.playrow .tag', '.mark', 'nav.top a', '.foot a', '.ledger a', '.way .qr', '#langBtn',
]
/** Every framed text, letter and icon's ink inside its frame (see above); `extra`: more frames to measure, and
 *  every control whose only content is an icon (add-on 0072-add281 §1: the icons in every button, not the text alone). */
export async function inkOf(page: Page, extra: string[] = []): Promise<InkRow[]> {
  const SEL = [...INK_SEL, ...extra]
  await page.evaluate(() => document.fonts.ready)
  // no hover: the pointer stays where it is while the page scrolls under it
  await page.evaluate(() => document.body.style.setProperty('pointer-events', 'none'))
  const rows = await page.evaluate((sel) => {
    const out: { i: number; what: string; x: number; y: number; w: number; h: number }[] = []
    let i = 0
    for (const s of sel)
      for (const e of document.querySelectorAll<HTMLElement>(s)) {
        if (e.closest('.screen, dialog:not([open])') || e.dataset.ink) continue
        const r = e.getBoundingClientRect()
        const cs = getComputedStyle(e)
        if (r.width < 10 || r.height < 10 || cs.visibility === 'hidden' || cs.display === 'none') continue
        e.dataset.ink = String(i)
        out.push({ i: i++, what: `${s} «${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 22)}»`, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height })
      }
    // every control whose only content is an icon (the tour's «السابق» and ▶, the card viewer's arrows and ✕…)
    for (const e of document.querySelectorAll<HTMLElement>('button, a[href], [role=button]')) {
      if (e.closest('.screen, dialog:not([open])') || e.dataset.ink || e.innerText.trim() || !e.querySelector('svg')) continue
      const r = e.getBoundingClientRect()
      const cs = getComputedStyle(e)
      if (r.width < 10 || r.height < 10 || cs.visibility === 'hidden' || cs.display === 'none') continue
      e.dataset.ink = String(i)
      out.push({ i: i++, what: `icon-only ${e.id ? '#' + e.id : e.className} «${(e.getAttribute('aria-label') || '').slice(0, 22)}»`, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height })
    }
    return out
  }, SEL)
  const shots: { a: string; b: string; ox: number; oy: number; w: number; h: number }[] = []
  const grab = async () => {
    // each pass from the top, so a fixed bar (the header, solid once the page scrolls) is the same in both
    await page.evaluate(async () => {
      scrollTo(0, 0)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    const res: { png: string; ox: number; oy: number; w: number; h: number }[] = []
    // each in the middle of the screen, then its box: a full-page picture would resize the window, and the hero's
    // height follows the window's (min(900px, 100vh − 20px)), so nothing would be where it was measured
    for (const r of rows) {
      const c = await page.evaluate(async (i) => {
        const e = document.querySelector(`[data-ink="${i}"]`)!
        e.scrollIntoView({ block: 'center', inline: 'nearest' })
        // the page's own answer to the scroll (the header's solid background) drawn before the picture
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const q = e.getBoundingClientRect()
        // a picture on whole pixels around the frame, and the frame's exact place in it (add-on 0072-add281: a clip
        // on fractions is rounded by the engine, which moved the measure by up to half a pixel on a 3× screen)
        const x = Math.max(0, Math.floor(q.left) - 2), y = Math.max(0, Math.floor(q.top) - 2)
        const X = Math.min(innerWidth, Math.ceil(q.right) + 2), Y = Math.min(innerHeight, Math.ceil(q.bottom) + 2)
        return { clip: { x, y, width: X - x, height: Y - y }, ox: q.left - x, oy: q.top - y, w: q.width, h: q.height }
      }, r.i)
      if (c.clip.width < 4 || c.clip.height < 4) { res.push({ png: '', ox: 0, oy: 0, w: c.w, h: c.h }); continue }
      const png = (await page.screenshot({ clip: c.clip, animations: 'disabled', caret: 'hide' })).toString('base64')
      res.push({ png, ox: c.ox, oy: c.oy, w: c.w, h: c.h })
    }
    return res
  }
  const a = await grab()
  // CSSOM, which the page's CSP allows (a <style> it would refuse): the ink goes, the frame stays
  await page.evaluate(() => {
    for (const e of document.querySelectorAll<HTMLElement>('[data-ink], [data-ink] *')) {
      e.style.setProperty('color', 'transparent', 'important')
      e.style.setProperty('-webkit-text-fill-color', 'transparent', 'important')
      e.style.setProperty('text-shadow', 'none', 'important')
    }
  })
  const b = await grab()
  const dpr = await page.evaluate(() => devicePixelRatio)
  for (let k = 0; k < rows.length; k++) shots.push({ a: a[k].png, b: b[k].png, ox: a[k].ox * dpr, oy: a[k].oy * dpr, w: a[k].w * dpr, h: a[k].h * dpr })
  const blank = await page.context().newPage()
  try {
    const bounds: (number[] | null)[] = await blank.evaluate(async (shots) => {
      const load = async (b64: string) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
        const c = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true })!
        c.drawImage(bmp, 0, 0)
        return { w: bmp.width, h: bmp.height, d: c.getImageData(0, 0, bmp.width, bmp.height).data }
      }
      const out: (number[] | null)[] = []
      for (const s of shots) {
        if (!s.a || !s.b) { out.push(null); continue }
        const A = await load(s.a)
        const B = await load(s.b)
        let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1
        // the ink inside the frame only (the picture has a margin of whole pixels round it)
        const X0 = Math.max(0, Math.floor(s.ox)), Y0 = Math.max(0, Math.floor(s.oy))
        const X1 = Math.min(A.w, Math.ceil(s.ox + s.w)), Y1 = Math.min(A.h, Math.ceil(s.oy + s.h))
        for (let y = Y0; y < Y1; y++)
          for (let x = X0; x < X1; x++) {
            const p = (y * A.w + x) * 4
            if (Math.abs(A.d[p] - B.d[p]) + Math.abs(A.d[p + 1] - B.d[p + 1]) + Math.abs(A.d[p + 2] - B.d[p + 2]) > 90) {
              if (x < x0) x0 = x
              if (x > x1) x1 = x
              if (y < y0) y0 = y
              if (y > y1) y1 = y
            }
          }
        // the ink's edges from the frame's own edges, in device pixels
        out.push(x1 < 0 ? null : [x0 - s.ox, y0 - s.oy, s.ox + s.w - (x1 + 1), s.oy + s.h - (y1 + 1), s.w, s.h])
      }
      return out
    }, shots)
    const res: InkRow[] = []
    rows.forEach((r, k) => {
      const b = bounds[k]
      if (!b) return void res.push({ what: r.what, w: r.w, h: r.h, top: 0, bottom: 0, left: 0, right: 0, empty: true })
      const [left, top, right, bottom, W, H] = b.map((v) => v / dpr)
      res.push({ what: r.what, w: W, h: H, top, bottom, left, right })
    })
    // the medallions: the letter's ink read from its own canvas
    const meds = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLCanvasElement>('.med canvas')].map((c) => {
        const x = c.getContext('2d')!
        const d = x.getImageData(0, 0, c.width, c.height).data
        let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1
        for (let y = 0; y < c.height; y++)
          for (let xx = 0; xx < c.width; xx++)
            if (d[(y * c.width + xx) * 4 + 3] > 60) {
              if (xx < x0) x0 = xx
              if (xx > x1) x1 = xx
              if (y < y0) y0 = y
              if (y > y1) y1 = y
            }
        const k = c.width / c.getBoundingClientRect().width
        return { what: `.med «${c.dataset.l}»`, w: c.width / k, h: c.height / k, top: y0 / k, bottom: (c.height - y1 - 1) / k, left: x0 / k, right: (c.width - x1 - 1) / k }
      }),
    )
    return [...res, ...meds]
  } finally {
    await blank.close()
  }
}

