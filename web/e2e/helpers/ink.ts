// The framed texts centred by their ink (CLAUDE.md §8, Talal 3 Dec 09:43), the measure of
// e2e/names283-time-light.spec.ts, as a helper for the adhkar's new surfaces (add-on 0072-add279).
import type { Locator, Page } from '@playwright/test'

/** The framed texts centred by their ink (CLAUDE.md §8, 3 Dec): each frame shot as it is and with its text and icons
 *  made transparent; the pixels that differ are the ink; the gap above it and the gap under it within 1.5 px, or 4 % of
 *  the frame's height, and (axes 'both') the gap at its start and at its end the same. The shot is on whole CSS pixels
 *  round the frame at the screen's own scale (a fractional clip is rounded by the browser, which moved the measure by up
 *  to half a pixel on one side), and the frame's edges are placed in it from its box. */
export type Ink = { label: string; above: number; under: number; start: number; end: number; h: number; off: boolean }
/** `icons`: an icon drawn in a colour of its own (a stroke attribute, not currentColor) is made transparent too, so it is
 *  measured with the words (the home's settings button). */
export async function inkCentred(page: Page, frames: Locator, axes: 'y' | 'both' = 'y', o: { icons?: boolean } = {}) {
  const bad: string[] = []
  const all: Ink[] = []
  let n = 0
  for (const f of await frames.all()) {
    if (!(await f.isVisible())) continue
    await f.evaluate((x) => x.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(80)
    const bb = await f.boundingBox()
    if (!bb || bb.height < 8) continue
    const clip = { x: Math.floor(bb.x) - 2, y: Math.floor(bb.y) - 2, width: Math.ceil(bb.x + bb.width) - Math.floor(bb.x) + 4, height: Math.ceil(bb.y + bb.height) - Math.floor(bb.y) + 4 }
    const a = await page.screenshot({ clip, animations: 'disabled' })
    await f.evaluate((x) => x.setAttribute('data-ink-off', ''))
    const icons = o.icons ? ' [data-ink-off] svg, [data-ink-off] svg * { stroke: transparent !important; fill: transparent !important }' : ''
    const tag = await page.addStyleTag({ content: `[data-ink-off], [data-ink-off] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important }${icons}` })
    const b = await page.screenshot({ clip, animations: 'disabled' })
    await tag.evaluate((x) => x.remove())
    await f.evaluate((x) => x.removeAttribute('data-ink-off'))
    const r = await page.evaluate(
      async ([a, b]) => {
        const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
        const [ia, ib] = await Promise.all([load(a), load(b)])
        const px = (im: HTMLImageElement) => {
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, c.width, c.height)
        }
        const da = px(ia)
        const db = px(ib)
        // the ink: a pixel that changes by more than a third of the frame's strongest ink (the glyphs' own body, not the
        // faint edge of their smoothing, which is wider for a light ink on a dark ground than for a dark one on paper)
        const diff = new Float32Array(da.width * da.height)
        let max = 0
        for (let k = 0; k < diff.length; k++) {
          const i = k * 4
          diff[k] = Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2])
          max = Math.max(max, diff[k])
        }
        const th = Math.max(60, max / 3)
        let first = -1
        let last = -1
        let left = da.width
        let right = -1
        for (let y = 0; y < da.height; y++)
          for (let x = 0; x < da.width; x++)
            if (diff[y * da.width + x] > th) {
              if (first < 0) first = y
              last = y
              left = Math.min(left, x)
              right = Math.max(right, x)
            }
        return { w: da.width, first, last, left, right }
      },
      [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
    )
    if (r.first < 0) continue
    n++
    const s = r.w / clip.width
    // the ink's edges from the frame's edges, in CSS px (a pixel's ink reaches its far side)
    const above = r.first / s - (bb.y - clip.y)
    const under = bb.y + bb.height - (clip.y + (r.last + 1) / s)
    const start = r.left / s - (bb.x - clip.x)
    const end = bb.x + bb.width - (clip.x + (r.right + 1) / s)
    const tol = Math.max(1.5, 0.04 * bb.height)
    const label = (await f.innerText()).trim().replace(/\s+/g, ' ').slice(0, 24) || ((await f.getAttribute('class')) ?? '')
    if (process.env.DEBUG_INK) console.log(`INK ${label} ${above.toFixed(2)}/${under.toFixed(2)} ${start.toFixed(2)}/${end.toFixed(2)} in ${Math.round(bb.width)}×${Math.round(bb.height)}`)
    const offY = Math.abs(above - under) > tol + 1e-6
    const offX = axes === 'both' && Math.abs(start - end) > tol + 1e-6
    all.push({ label, above, under, start, end, h: Math.round(bb.height), off: offY || offX })
    if (offY) bad.push(`${label}: above/under ${above.toFixed(1)}/${under.toFixed(1)} px in ${Math.round(bb.height)}`)
    if (offX) bad.push(`${label}: start/end ${start.toFixed(1)}/${end.toFixed(1)} px in ${Math.round(bb.width)}`)
  }
  return { n, bad, all }
}

/** Of what fell on GitHub's Linux, what no font of Linux explains: its Plex stands 1.5 to 3.5 px off the phone's (measured 25 and 26
 *  December 2026: the same frames at 17.9/14.6 there and inside 1.5 on the Mac, whose fonts are drawn as the phone's). The Mac judges the
 *  1.5 px; here only a word 4 px or more to one side falls. */
export const farOff = (bad: string[]) =>
  bad.filter((b) => {
    const m = /(-?[\d.]+)\/(-?[\d.]+) px in/.exec(b)
    return !m || Math.abs(Number(m[1]) - Number(m[2])) >= 4
  })
