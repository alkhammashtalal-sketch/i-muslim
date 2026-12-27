// The titles' face (the coordinator, 26 December 2026 22:30, 6): Amiri for Arabic letters, and for a letter it has not the interface's own
// face, where a Russian title and a Turkish «ğ» were drawn in a Times. Arabic and English are to the pixel as they were: each page is
// taken twice as it is, then with the old face put back over it, and the pictures are the same. The letters alone are in them, every one
// in its place: Chrome draws a sky, or a frame's curve, a shade otherwise each time a style changes (run 51997773915: 1 to 30 of 255 in one
// tile of the sky, in no letter). Such a change alone moved one point by 8 of 255 in a line of the interface's own face, on the Ramadan page
// (run 52070302519), which no title's face reaches: so both pictures are of a page with a style put over it, the one with the faces the
// page has, the other with the old ones, and nothing but the face is between them. To the pixel still.
import { expect, test, type Page } from '@playwright/test'
import { workerRoutes } from './helpers/worker-data'

const WAS = `:root { --font-text: 'Amiri Arabic', 'IBM Plex Sans Arabic', serif !important }
.mh-page { --mh-amiri: 'Amiri Arabic', 'Amiri', 'IBM Plex Sans Arabic', serif !important }`
const LETTERS = `*, *::before, *::after { background: none !important; border-color: transparent !important; box-shadow: none !important; text-shadow: none !important; -webkit-text-fill-color: #111 !important }
html { background: #fff !important } img, svg, canvas, video { visibility: hidden !important } svg text { visibility: visible !important; fill: #111 !important; stroke: none !important }`
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }

async function open(page: Page, path: string, lang: string) {
  await page.clock.setFixedTime(new Date('2026-12-26T07:00:00Z'))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, undefined, { samples: true })
  await page.addInitScript((p) => {
    localStorage.setItem('muslim.place.v1', JSON.stringify(p))
    localStorage.setItem('muslim.welcome.v1', '1')
  }, RIYADH)
  await page.goto(`${path}?lang=${lang}`)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)
}

/** Where two pictures of the page part, for the message: the box of it, how far, and what stands there. */
async function apart(page: Page, a: Buffer, b: Buffer): Promise<string> {
  return page.evaluate(
    async ([x, y]) => {
      const read = async (d: string) => {
        const i = new Image()
        i.src = `data:image/png;base64,${d}`
        await i.decode()
        const c = document.createElement('canvas')
        ;[c.width, c.height] = [i.width, i.height]
        const g = c.getContext('2d', { willReadFrequently: true })!
        g.drawImage(i, 0, 0)
        return g.getImageData(0, 0, c.width, c.height)
      }
      const [p, q] = [await read(x), await read(y)]
      let [n, most, l, t, e, f] = [0, 0, 1e9, 1e9, -1, -1]
      for (let k = 0; k < p.data.length; k += 4) {
        const d = Math.max(Math.abs(p.data[k] - q.data[k]), Math.abs(p.data[k + 1] - q.data[k + 1]), Math.abs(p.data[k + 2] - q.data[k + 2]))
        if (!d) continue
        const [px, py] = [(k / 4) % p.width, Math.floor(k / 4 / p.width)]
        ;[n, most, l, t, e, f] = [n + 1, Math.max(most, d), Math.min(l, px), Math.min(t, py), Math.max(e, px), Math.max(f, py)]
      }
      if (!n) return 'the same'
      const s = p.width / innerWidth
      const at = document.elementFromPoint((l + e) / 2 / s, (t + f) / 2 / s)
      return `${n} points, ${most} of 255 at most, x ${l}–${e} y ${t}–${f}, in ${at?.tagName.toLowerCase()}.${at?.getAttribute('class') ?? ''} «${(at?.textContent ?? '').trim().slice(0, 60)}»`
    },
    [a.toString('base64'), b.toString('base64')],
  )
}

const PAGES = ['/ask', '/', '/today/times', '/today/calendar', '/today/names', '/today/adhkar', '/today/goals', '/today/ramadan', '/today/newmuslim', '/quran', '/quran/36', '/quran/ward', '/books', '/hadith/4709', '/sources']

test('the one point of the Ramadan page', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 390, height: 2400 })
  await open(page, '/today/ramadan', 'ar')
  await page.addStyleTag({ content: LETTERS })
  await page.waitForTimeout(400)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  const near = async (how: string) => {
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    await page.evaluate(() => document.querySelectorAll('[data-near]').forEach((e) => e.removeAttribute('data-near')))
    const list = await page.evaluate(() => {
      const out: string[] = []
      for (const e of document.querySelectorAll<HTMLElement>('body *')) {
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue
        const r = e.getBoundingClientRect()
        if (r.top > 760 || r.bottom < 620 || !r.width) continue
        e.dataset.near = String(out.length)
        const cs = getComputedStyle(e)
        out.push(`${e.tagName}.${e.className} ${r.x.toFixed(2)},${r.y.toFixed(2)} ${r.width.toFixed(2)}x${r.height.toFixed(2)} ${cs.fontSize}/${cs.lineHeight} ${cs.fontWeight} [${cs.fontFamily}] «${e.textContent!.slice(0, 80)}» ${[...e.textContent!].filter((c) => !/[\u0600-\u06ff ]/.test(c)).map((c) => c.codePointAt(0)!.toString(16)).join(' ')}`)
      }
      return out
    })
    for (let i = 0; i < list.length; i++) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-near="${i}"]` })
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId })
      console.log('SEEN', how, i, list[i], JSON.stringify(fonts.map((f) => [f.familyName, f.postScriptName, f.glyphCount])))
    }
    return list.length
  }
  const now = await page.screenshot()
  const n = await near('now')
  const tries: Record<string, string> = {
    was: WAS,
    'was, the home alone': WAS.split('\n')[1],
    'was, the text alone': WAS.split('\n')[0],
    'plex then sans': ":root { --font-text: 'Amiri Arabic', 'IBM Plex Sans Arabic', sans-serif !important }",
    'plex alone': ":root { --font-text: 'Amiri Arabic', 'IBM Plex Sans Arabic' !important }",
    'system in place of serif': ":root { --font-text: 'Amiri Arabic', 'IBM Plex Sans Arabic', system-ui !important }",
    'the same again': ":root { --font-text: 'Amiri Arabic', 'IBM Plex Sans Arabic', system-ui, -apple-system, 'Segoe UI', sans-serif !important }",
  }
  for (const [name, css] of Object.entries(tries)) {
    const st = await page.addStyleTag({ content: css })
    await page.waitForTimeout(400)
    console.log('SEEN', name, '->', await apart(page, now, await page.screenshot()))
    if (name === 'was') await near('was')
    await st.evaluate((e) => (e as Element).remove())
    await page.waitForTimeout(300)
  }
  // whose ink is it: each thing near it taken away in turn, under both faces
  for (let i = 0; i < n; i++) {
    const hide = await page.addStyleTag({ content: `[data-near="${i}"] { visibility: hidden !important }` })
    await page.waitForTimeout(200)
    const a = await page.screenshot()
    const st = await page.addStyleTag({ content: WAS })
    await page.waitForTimeout(400)
    console.log('SEEN without', i, '->', await apart(page, a, await page.screenshot()))
    await st.evaluate((e) => (e as Element).remove())
    await hide.evaluate((e) => (e as Element).remove())
    await page.waitForTimeout(200)
  }
})
