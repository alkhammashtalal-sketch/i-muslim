// How near the words in the rose headpiece of «حبر» stand to its vines, by the ink (the council of 24 Dec 2026: 8 points and
// more): the art alone, the words alone and neither, shot in the same place; for each row of the words, their outermost ink on
// both sides, and the art nearest to it.
import type { Page } from '@playwright/test'

/** The least distance in points, `Infinity` where no art is within 14; and how much ink the art and the words have, so a
 *  picture that did not come is not taken for a clear one. */
export async function fromVines(page: Page): Promise<{ least: number; art: number; words: number }> {
  const box = (await page.locator('.ik-headpiece').boundingBox())!
  const height = Math.round(0.4775 * Math.min(430, box.width) + 20)
  const clip = { x: box.x, y: box.y, width: box.width, height }
  const shot = async (css: string) => {
    const tag = await page.addStyleTag({ content: `.ink-light, .v2-nav, .polish-fade { display: none !important } .ik-headpiece { min-height: ${height}px } .ik-headpiece ~ * { visibility: hidden !important } ${css}` })
    const b = await page.screenshot({ clip, animations: 'disabled', caret: 'hide' })
    await tag.evaluate((e) => e.remove())
    return b.toString('base64')
  }
  const NO_ART = '.ik-headpiece-art { visibility: hidden !important }'
  const NO_WORDS = '.ik-headpiece-in { visibility: hidden !important }'
  return page.evaluate(
    async (shots) => {
      const [art, words, none] = await Promise.all(
        shots.map(async (src) => {
          const im = new Image()
          im.src = `data:image/png;base64,${src}`
          await im.decode()
          const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
          const g = c.getContext('2d', { willReadFrequently: true })!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, c.width, c.height)
        }),
      )
      const { width: W, height: H } = none
      const k = devicePixelRatio
      const map = (d: ImageData) => {
        const on = new Uint8Array(W * H)
        let n = 0
        for (let i = 0; i < on.length; i++)
          if (Math.abs(d.data[i * 4] - none.data[i * 4]) + Math.abs(d.data[i * 4 + 1] - none.data[i * 4 + 1]) + Math.abs(d.data[i * 4 + 2] - none.data[i * 4 + 2]) > 60) {
            on[i] = 1
            n++
          }
        return { on, n }
      }
      const a = map(art)
      const w = map(words)
      let least = Infinity
      for (let y = 0; y < H; y++) {
        let l = -1
        let r = -1
        for (let x = 0; x < W; x++)
          if (w.on[y * W + x]) {
            if (l < 0) l = x
            r = x
          }
        if (l < 0) continue
        for (let v = Math.max(0, y - 14 * k); v < Math.min(H, y + 14 * k); v++)
          for (let d = 0; d < 14 * k; d++) {
            const met = (l - d >= 0 && a.on[v * W + l - d]) || (r + d < W && a.on[v * W + r + d])
            if (!met) continue
            least = Math.min(least, Math.hypot(d, v - y) / k)
            break
          }
      }
      return { least, art: a.n / k / k, words: w.n / k / k }
    },
    [await shot(NO_WORDS), await shot(NO_ART), await shot(`${NO_WORDS} ${NO_ART}`)],
  )
}
