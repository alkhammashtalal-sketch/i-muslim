// The premium pages at the phone's largest text and by night (branch premium-night-1224; CLAUDE.md §8 «لا تلاصق ولا قص» and
// «أعلى الشاشة سماء أو ورق متصل»; the council's point 6), as the simulator's pictures of 24 December showed them wanting,
// in Chrome at the widths of the iPhone 13 mini and of a phone with Display Zoom (Playwright, not the simulator):
//   words  at 200 % (src/text-size.ts --phone-scale) no word is broken inside itself where it would fit on the screen:
//          the painted header's title big and small, the library's tiles, the reciter's name, the cards; the library's
//          search hint whole in its field, and every other field's; nothing cut at the screen's edge or its card's, nor
//          across its height; no word past the edge of its own badge, button or chip; the cartouche's words in its clear
//          window; the header's tag beside the back button; the small title between the bar and the soft foot; a word left
//          to its language's hyphens only where it is at its least size; ar, en, de; every page once whole in the shots
//          (<page>-all);
//   rows   at the usual text a prayer's time stays beside its name, in every language;
//   foot   the fade under the floating bar is the page's own ground, by day and by night, at rest and scrolled;
//   head   «القرّاء» and «التنزيلات»: the painted header alone, to the screen's edges and its top, with its back button;
//   soft   the small header's foot melts into the page: no row jumps from the sky to the paper;
//   star   «اسأل»: no half ornament at the edge of the raised box;
//   bar    the floating bar hides while a premium page is read downwards and comes back, as on the ordinary pages.
//   cd web && VITE_POLISH_G1=on VITE_POLISH_LIBRARY=on VITE_POLISH_RECITERS=on VITE_POLISH_ASK=on npx vite build --outDir <on>
//   npx vite preview --outDir <on> --port 5433; BASE_URL=http://localhost:5433 SHOTS=<dir> npx playwright test e2e/premium-words-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { INTERFACE_LANGS } from '../../shared/langs'
import { workerRoutes } from './helpers/worker-data'
import { pastWelcome } from './past-welcome'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const TIMES = { day: '2026-12-13T12:30:00+03:00', night: '2026-12-13T22:00:00+03:00' } as const
/** Every page that has a premium design of its own (web/release-flags.json premium). */
const PAGES = [
  '/quran', '/books', '/quran/reciters', '/quran/downloads', '/ask',
  '/today/times', '/today/month', '/today/adhkar?part=morning', '/today/tasbih', '/today/qibla', '/today/mosques',
  '/today/goals', '/today/wird', '/today/newmuslim', '/today/selftest', '/today/words', '/today/salaf',
]

async function open(page: Page, url: string, o: { w?: number; h?: number; lang?: string; at?: keyof typeof TIMES; safe?: number; bottom?: number; scale?: number } = {}) {
  const { w = 375, h = 812, lang = 'ar', at = 'day', safe = 50, bottom = 34, scale = 1 } = o
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: safe, bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['sura', 'adhkar', 'starter'], { samples: true })
  await page.addInitScript(
    ([lang, place, scale]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      // the phone's Text Size as the app reads it (src/text-size.ts), at Apple's AX3: Chrome knows no -apple-system-body,
      // so the app writes 1 and this is written after it, whenever it does
      if (scale === 1) return
      const set = () => {
        const r = document.documentElement
        if (r && r.style.getPropertyValue('--phone-scale') !== String(scale)) r.style.setProperty('--phone-scale', String(scale))
      }
      new MutationObserver(set).observe(document, { attributes: true, childList: true, subtree: true, attributeFilter: ['style'] })
      set()
    },
    [lang, PLACE, scale] as const,
  )
  await pastWelcome(page)
  await go(page, url)
}
async function go(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('.pe, .dt-screen, main').first()).toBeVisible({ timeout: 90_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`), animations: 'disabled' })
}

/** The words drawn in two lines though each would fit on one line of this screen (its width less 24 a side), a word taken
 *  with the marks that stand against it. Not where the language's own hyphens break them (hyphens: auto): there only when
 *  they were left so before their least size (whole-words.ts: the text's own at the phone's usual size, 13 at least). In a
 *  script that has no spaces: Chinese and Japanese break between any two letters by right; Thai, Lao, Khmer and Burmese
 *  between two words, so each word of theirs is looked at. */
const broken = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const most = innerWidth - 48
    const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
    const wordsOf = (text: string) =>
      [...text.matchAll(/[(«„“"]*[\p{L}\p{M}\p{N}\u0640'’ʼ]+[),.;:!?،؛؟…»”"]*/gu)].flatMap((m) => {
        if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(m[0])) return []
        if (!/[\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(m[0])) return [{ at: m.index, word: m[0] }]
        return [...new Intl.Segmenter(document.documentElement.lang || undefined, { granularity: 'word' }).segment(m[0])].map((p) => ({ at: m.index + p.index, word: p.segment }))
      })
    const range = document.createRange()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement
      if (!el || !n.nodeValue?.trim() || el.closest('svg, script, style, noscript, select, option, textarea, .sr-only')) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true } as never)) continue
      const st = getComputedStyle(el)
      const size = parseFloat(st.fontSize)
      const left = el.style.hyphens === 'auto'
      if (st.hyphens === 'auto' && !left) continue
      if (left) {
        const by = el.closest<HTMLElement>('[style*="font-size"]')
        const fitted = by?.style.fontSize ?? ''
        by?.style.removeProperty('font-size')
        const own = parseFloat(getComputedStyle(el).fontSize)
        if (by) by.style.fontSize = fitted
        if (size <= Math.min(own, Math.max(13, own / scale)) + 0.3) continue
      }
      for (const { at, word } of wordsOf(n.nodeValue)) {
        range.setStart(n, at)
        range.setEnd(n, at + word.length)
        const rects = [...range.getClientRects()].filter((r) => r.width > 0.5)
        if (rects.length < 2) continue
        const mid = rects.map((r) => r.top + r.height / 2)
        // one line in pieces (a mark in another font) is no break
        if (Math.max(...mid) - Math.min(...mid) < 0.6 * Math.min(...rects.map((r) => r.height))) continue
        const whole = rects.reduce((a, r) => a + r.width, 0)
        if (whole <= most) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${word}» ${Math.round(whole)} px at ${size}${left ? ' (left to hyphens too soon)' : ''}`)
      }
    }
    return [...new Set(out)]
  })

/** The words cut across: past the screen's edge, or past a box that hides what leaves it (overflow), by more than a pixel.
 *  Not in a row that scrolls across, nor where the design ends a line with «…». And a line cut through its letters by the
 *  top or the foot of such a box (a line wholly past it is one the design leaves out: no box round that one cuts it). A
 *  book's title runs down its spine (writing-mode): its letters' heights lie across the screen, its line down it. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const range = document.createRange()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement
      if (!el || !n.nodeValue?.trim() || el.closest('svg, script, style, noscript, select, option, textarea, .sr-only')) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true } as never)) continue
      range.selectNodeContents(n)
      const own = getComputedStyle(el)
      const half = 0.36 * parseFloat(own.fontSize)
      const turned = own.writingMode !== 'horizontal-tb'
      const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5)
      if (!rects.length) continue
      const lines = rects.map((r) => (turned ? { t: r.top, f: r.bottom, gone: false } : { t: r.top + r.height / 2 - half, f: r.top + r.height / 2 + half, gone: false }))
      const l = Math.min(...rects.map((r) => r.left))
      const r = Math.max(...rects.map((r) => r.right))
      let a = 0
      let b = innerWidth
      let free = false
      for (let up: Element | null = el; up && up !== document.body; up = up.parentElement) {
        const st = getComputedStyle(up)
        if (st.textOverflow === 'ellipsis' || (/auto|scroll/.test(st.overflowX) && up.scrollWidth > up.clientWidth + 1 && !up.matches('.dt-screen'))) free = true
        if (/hidden|clip/.test(st.overflowX)) {
          const box = up.getBoundingClientRect()
          a = Math.max(a, box.left)
          b = Math.min(b, box.right)
        }
        if (/hidden|clip/.test(st.overflowY)) {
          const box = up.getBoundingClientRect()
          for (const line of lines) {
            const { t, f } = line
            if (line.gone) continue
            if (f <= box.top + 1 || t >= box.bottom - 1) line.gone = true
            else if (t < box.top - 1 || f > box.bottom + 1)
              out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${n.nodeValue.trim().slice(0, 40)}» ${Math.round(t)}–${Math.round(f)} high in ${Math.round(box.top)}–${Math.round(box.bottom)} of .${String(up.className).split(' ')[0]}`)
          }
        }
      }
      if (!free && (l < a - 1 || r > b + 1)) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${n.nodeValue.trim().slice(0, 40)}» ${Math.round(l)}–${Math.round(r)} in ${Math.round(a)}–${Math.round(b)}`)
    }
    return [...new Set(out)]
  })

/** The words past the edge of their own small ground (a badge, a button, a chip: the nearest box round them with a colour,
 *  a picture or a line of its own, no taller than 160 px), by their letters and by more than a pixel. A ground cut to the
 *  letters (background-clip: text, the gold leaf of a book's title) is their paint and no ground; and down a spine the
 *  letters' heads look to the right. */
const spill = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    const g = document.createElement('canvas').getContext('2d')!
    const range = document.createRange()
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement
      if (!el || !n.nodeValue?.trim() || el.closest('svg, script, style, noscript, select, option, textarea, .sr-only, .pe-cart')) continue
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true } as never)) continue
      let own: Element | null = null
      for (let up: Element | null = el, i = 0; up && i < 4; up = up.parentElement, i++) {
        const st = getComputedStyle(up)
        if (/hidden|clip|auto|scroll/.test(st.overflowX + st.overflowY)) break
        const leaf = /text/.test(st.webkitBackgroundClip || st.backgroundClip)
        if (st.display !== 'inline' && ((!leaf && (st.backgroundImage !== 'none' || !/, 0\)$|transparent/.test(st.backgroundColor))) || st.boxShadow !== 'none' || parseFloat(st.borderTopWidth) > 0)) {
          own = up
          break
        }
      }
      const box = own?.getBoundingClientRect()
      if (!box || box.height > 160) continue
      const st = getComputedStyle(el)
      g.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
      const turned = st.writingMode !== 'horizontal-tb'
      for (const m of n.nodeValue.matchAll(/\S+/g)) {
        range.setStart(n, m.index)
        range.setEnd(n, m.index + m[0].length)
        const t = g.measureText(m[0])
        const over = t.fontBoundingBoxAscent / (t.fontBoundingBoxAscent + t.fontBoundingBoxDescent)
        for (const r of range.getClientRects()) {
          if (r.width <= 0.5) continue
          const base = turned ? r.right - r.width * over : r.top + r.height * over
          const past = turned
            ? Math.max(box.top - r.top, r.bottom - box.bottom, base + t.actualBoundingBoxAscent - box.right, box.left - (base - t.actualBoundingBoxDescent))
            : Math.max(box.left - r.left, r.right - box.right, box.top - (base - t.actualBoundingBoxAscent), base + t.actualBoundingBoxDescent - box.bottom)
          if (past > 1) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${m[0]}» ${Math.round(past * 10) / 10} px past .${String(own!.className).split(' ')[0]}`)
        }
      }
    }
    return [...new Set(out)]
  })

/** A text's ink from its first line's top to its last line's foot, by the font's own measures (px on the screen). */
const frames = (page: Page) =>
  page.evaluate(() => {
    const g = document.createElement('canvas').getContext('2d')!
    const ink = (el: Element) => {
      const range = document.createRange()
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let top = Infinity
      let foot = -Infinity
      const lines = new Set<number>()
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const st = getComputedStyle(n.parentElement!)
        g.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`
        for (const m of (n.nodeValue ?? '').matchAll(/\S+/g)) {
          range.setStart(n, m.index)
          range.setEnd(n, m.index + m[0].length)
          const t = g.measureText(m[0])
          for (const r of range.getClientRects()) {
            const base = r.top + (r.height * t.fontBoundingBoxAscent) / (t.fontBoundingBoxAscent + t.fontBoundingBoxDescent)
            top = Math.min(top, base - t.actualBoundingBoxAscent)
            foot = Math.max(foot, base + t.actualBoundingBoxDescent)
            lines.add(Math.round(r.top))
          }
        }
      }
      return { top, foot, lines: lines.size }
    }
    const seen = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true } as never)
    const carts = [...document.querySelectorAll<HTMLElement>('.pe-cart')].filter(seen).map((el) => {
      const b = el.getBoundingClientRect()
      const i = ink(el)
      // the clear window of the piece as it is drawn: its bands 54 of 202 at the usual height, or 15.6 px when taller
      const band = el.classList.contains('is-tall') ? 15.6 : (b.height * 54) / 202
      return { words: el.innerText.trim(), lines: i.lines, h: Math.round(b.height), above: i.top - b.top - band, under: b.bottom - band - i.foot }
    })
    const head = document.querySelector<HTMLElement>('.ph')
    const title = head?.querySelector('.ph-title')
    const back = head?.querySelector('.ph-back, .ak-pill')?.getBoundingClientRect()
    const tags = [...(head?.querySelectorAll<HTMLElement>('.pe-pill, .pe-tag, .ak-pill') ?? [])].map((el) => el.getBoundingClientRect())
    const h = head?.getBoundingClientRect()
    const t = title ? ink(title) : null
    return {
      carts,
      small: head?.style.getPropertyValue('--ph-k') === '1',
      title: h && t ? { above: t.top - (h.top + parseFloat(getComputedStyle(head!).paddingTop) + 56), under: h.bottom - 14 - t.foot, lines: t.lines, size: getComputedStyle(title!).fontSize } : null,
      tags: tags.map((b) => ({ left: b.left, right: b.right, over: !!back && back.left !== b.left && b.left < back.right && b.right > back.left })),
    }
  })

/** The page whole, as long as it is (6000 px at most), for the eye. */
async function whole(page: Page, name: string, w: number, h: number) {
  if (!SHOTS) return
  const long = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('.pe, .dt-screen, .fx')].map((el) => el.scrollHeight)))
  await page.setViewportSize({ width: w, height: Math.max(h, Math.min(6000, long)) })
  await page.waitForTimeout(400)
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-all-playwright.png`), animations: 'disabled', scale: 'css' })
  await page.setViewportSize({ width: w, height: h })
  await page.waitForTimeout(200)
}

/** The hint of a field as it is drawn, against the room its field has for it. */
const hint = (page: Page, of = '.reader-search input') =>
  page.locator(of).first().evaluate((el) => {
    const f = el as HTMLInputElement
    const ph = getComputedStyle(f, '::placeholder')
    const st = getComputedStyle(f)
    const g = document.createElement('canvas').getContext('2d')!
    g.font = `${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`
    return { size: parseFloat(ph.fontSize), own: parseFloat(st.fontSize), w: g.measureText(f.placeholder).width, room: f.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) }
  })

/** The mean colour of each row of a strip of the screen, as painted now. */
async function rows(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const b = await page.screenshot({ clip, animations: 'disabled' })
  return page.evaluate(async (src) => {
    const im = new Image()
    im.src = src
    await im.decode()
    const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
    const g = c.getContext('2d')!
    g.drawImage(im, 0, 0)
    const d = g.getImageData(0, 0, c.width, c.height).data
    return Array.from({ length: c.height }, (_, y) => {
      const s = [0, 0, 0]
      for (let x = 0; x < c.width; x++) for (let k = 0; k < 3; k++) s[k] += d[(y * c.width + x) * 4 + k]
      return s.map((v) => v / c.width)
    })
  }, `data:image/png;base64,${b.toString('base64')}`)
}
const apart = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])))
const scrollTo = async (page: Page, y: number) => {
  await page.locator('.pe').first().evaluate((el, y) => (el.scrollTop = y), y)
  await page.waitForTimeout(250)
}

for (const lang of ['ar', 'en', 'de'])
  for (const w of [375, 320])
    test(`words: none broken inside itself at 200 %, ${lang}, ${w}`, async ({ page }) => {
      const bad: string[] = []
      const h = w === 320 ? 568 : 812
      // what a page shows wrong as it stands: a word broken or cut, the cartouche's words on its pattern, a tag off the
      // bar, the small title over the bar or the soft foot (2 px: the measure is the font's, not the drawn ink)
      const look = async (at: string) => {
        for (const x of await broken(page)) bad.push(`${at} broken: ${x}`)
        for (const x of await cut(page)) bad.push(`${at} cut: ${x}`)
        for (const x of await spill(page)) bad.push(`${at} past its ground: ${x}`)
        const f = await frames(page)
        for (const c of f.carts) if (c.above < -2 || c.under < -2) bad.push(`${at} cartouche: ${JSON.stringify(c)}`)
        for (const t of f.tags) if (t.left < 0 || t.right > w || t.over) bad.push(`${at} tag: ${JSON.stringify(t)}`)
        if (f.small && f.title && (f.title.above < -2 || f.title.under < -2)) bad.push(`${at} small title: ${JSON.stringify(f.title)}`)
      }
      await open(page, PAGES[0], { w, h, safe: w === 320 ? 20 : 50, bottom: w === 320 ? 0 : 34, lang, scale: 2 })
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize)), 'the text at 200 %').toBe(32)
      for (const [i, url] of PAGES.entries()) {
        if (i) await go(page, url)
        const name = `${url.replace(/^\//, '').replace(/[/?=]/g, '-')}-${lang}-${w}`
        await shot(page, `${name}-top`)
        await look(url)
        if (url === '/quran') {
          const s = await hint(page)
          expect(s.w, `the hint whole: ${JSON.stringify(s)}`).toBeLessThanOrEqual(s.room + 0.5)
          expect(s.size).toBeGreaterThanOrEqual(11)
          expect(s.size).toBeLessThanOrEqual(s.own)
        }
        for (const of of ['.rd-search input[placeholder]', '.ak-composer textarea[placeholder]'])
          if (await page.locator(of).count()) {
            const s = await hint(page, of)
            if (s.w > s.room + 0.5 || s.size < 11) bad.push(`${url} hint: ${JSON.stringify(s)}`)
          }
        // the header small: its title again
        const pe = page.locator('.pe:has(.ph)').first()
        if (await pe.count()) {
          await pe.evaluate((el) => (el.scrollTop = 400))
          await page.waitForTimeout(250)
          await shot(page, `${name}-small`)
          await look(`${url} (scrolled)`)
          await pe.evaluate((el) => (el.scrollTop = 0))
        }
        await whole(page, name, w, h)
      }
      expect([...new Set(bad)]).toEqual([])
    })

test('words: at the usual text the header, the tiles, the name and the hint keep their own sizes', async ({ page }) => {
  for (const lang of ['ar', 'en']) {
    await open(page, '/quran', { w: 390, h: 844, lang })
    const h = await hint(page)
    expect(h.size, lang).toBe(h.own)
    expect(await page.locator('.lbp .rd-shortcuts').evaluate((el) => el.classList.contains('is-two')), lang).toBe(false)
    expect(await page.locator('.ph-title').evaluate((el) => getComputedStyle(el).fontSize), lang).toBe('30px')
    await go(page, '/quran/reciters')
    expect(await page.locator('.rcp-cur-n').evaluate((el) => (el as HTMLElement).style.fontSize), lang).toBe('')
  }
})

test('rows: at the usual text a prayer\'s time and its buttons stay beside its name, in every language', async ({ page }) => {
  const under: string[] = []
  for (const [i, lang] of INTERFACE_LANGS.entries()) {
    if (!i) await open(page, '/today/times', { lang })
    else {
      await page.addInitScript((lang) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false })), lang)
      await go(page, '/today/times')
    }
    await expect(page.locator('.tp-pr')).toHaveCount(6, { timeout: 60_000 })
    for (const x of await page.locator('.tp-pr, .tp-row').evaluateAll((els) =>
      els.flatMap((el) => {
        const a = el.querySelector('.tp-pr-name, .tp-row-text')!.getBoundingClientRect()
        const b = el.querySelector('.tp-pr-end, .tp-row-value')!.getBoundingClientRect()
        return b.top >= a.bottom - 1 ? [(el as HTMLElement).innerText.replace(/\s+/g, ' ').slice(0, 60)] : []
      }),
    ))
      under.push(`${lang}: ${x}`)
    for (const x of [...(await broken(page)), ...(await cut(page))]) under.push(`${lang}: ${x}`)
    if (['ar', 'de', 'ta', 'ml'].includes(lang)) await shot(page, `rows-times-${lang}`)
  }
  expect(under).toEqual([])
})

for (const at of ['day', 'night'] as const)
  test(`foot: under the bar the page's own ground, ${at}`, async ({ page }) => {
    await open(page, '/quran', { at })
    // the ground alone: a star of the page's night is no part of it. It moves with the page and melts under the bar as the
    // page's words do, and where one stands in the margin is the page's length to say (Downloads, one at the bar's foot)
    await page.addStyleTag({ content: '.tl-stars { visibility: hidden !important }' })
    for (const url of ['/quran', '/books', '/quran/reciters', '/quran/downloads', '/ask']) {
      if (url !== '/quran') await go(page, url)
      if (!(await page.locator('.v2-nav').count())) continue
      for (const y of [0, 420]) {
        await scrollTo(page, y)
        await page.locator('.v2-nav').evaluate(async (el) => {
          // the bar shown and the fade with it, as they rest after a scroll
          for (let i = 0; i < 40 && el.classList.contains('is-hidden'); i++) await new Promise((ok) => setTimeout(ok, 100))
          await new Promise((ok) => setTimeout(ok, 300))
        })
        // the page's margin, where no card stands: with the fade, and with the page's ground bare
        const clip = { x: 0, y: 812 - 110, width: 6, height: 108 }
        await shot(page, `foot-${at}-${url.replace(/\//g, '')}-${y}`)
        const on = await rows(page, clip)
        const tag = await page.addStyleTag({ content: '.polish-fade { visibility: hidden !important }' })
        const off = await rows(page, clip)
        await shot(page, `foot-${at}-${url.replace(/\//g, '')}-${y}-bare`)
        await tag.evaluate((x) => (x as Element).remove())
        const far = on.map((r, i) => apart(r, off[i]))
        const most = Math.max(...far)
        const at0 = far.indexOf(most)
        expect.soft(most, `${url} at ${y}: the fade against the page, most at row ${at0} of ${far.length} (${[on[at0], off[at0]].map((r) => r.map((v) => v.toFixed(1)).join(' ')).join(' against ')}); rows over 4: ${far.flatMap((v, i) => (v > 4 ? [i] : [])).join(' ')}`).toBeLessThanOrEqual(6)
      }
    }
  })

test('head: «القرّاء» and «التنزيلات» under the painted header alone, to the edges, with its back button', async ({ page }) => {
  await open(page, '/quran')
  for (const url of ['/quran/reciters', '/quran/downloads']) {
    await go(page, url)
    await expect(page.getByTestId('painted-header')).toHaveCount(1)
    await expect(page.locator('header')).toHaveCount(1)
    expect(await page.getByTestId('painted-header').boundingBox(), url).toMatchObject({ x: 0, y: 0, width: 375 })
    await page.locator('.ph-back').click()
    await expect(page, url).toHaveURL(/\/quran$/)
    await expect(page.getByTestId('library-premium')).toBeVisible()
  }
})

for (const at of ['day', 'night'] as const)
  test(`soft: the small header's foot melts into the page, ${at}`, async ({ page }) => {
    await open(page, '/quran', { at })
    for (const url of ['/quran', '/quran/reciters']) {
      if (url !== '/quran') await go(page, url)
      await scrollTo(page, 420)
      expect(await page.locator('.ph').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--ph-k')), url).toBe('1')
      const head = (await page.getByTestId('painted-header').boundingBox())!
      const r = await rows(page, { x: 2, y: 0, width: 4, height: Math.round(head.height) + 24 })
      await shot(page, `soft-${at}-${url.replace(/\//g, '')}`)
      const step = Math.max(...r.slice(1).map((v, i) => apart(v, r[i])))
      expect(step, `${url}: the largest step between two rows`).toBeLessThanOrEqual(30)
    }
  })

test('star: «اسأل» shows its ornament whole or not at all beside the raised box', async ({ page }) => {
  for (const lang of ['ar', 'en']) {
    await open(page, '/ask', { lang })
    for (const h of [812, 520, 460, 400, 360]) {
      await page.setViewportSize({ width: 375, height: h })
      await page.waitForTimeout(500)
      const s = await page.evaluate(() => {
        const o = document.querySelector('.ak-orn')
        const b = document.querySelector('.ak-composer')
        if (!o || !b) return null
        const a = o.getBoundingClientRect()
        const c = b.getBoundingClientRect()
        return { over: a.bottom > c.top && a.top < c.bottom, seen: Number(getComputedStyle(o).opacity), h: a.height }
      })
      if (!s || !s.h) continue
      expect(s.over ? s.seen : 0, `${lang} at ${h}: ${JSON.stringify(s)}`).toBe(0)
      if (h === 812) expect(s, `${lang}: whole at rest`).toMatchObject({ over: false, seen: 1 })
    }
  }
})

test('bar: hidden while a premium page is read downwards, back on the way up', async ({ page }) => {
  await open(page, '/quran')
  const nav = page.locator('.v2-nav')
  const by = (d: number) =>
    page.locator('.pe').first().evaluate(async (el, d) => {
      for (let i = 0; i < 6; i++) {
        el.scrollTop += d
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      }
    }, d)
  for (const url of ['/quran', '/quran/reciters']) {
    if (url !== '/quran') await go(page, url)
    await expect(nav, url).not.toHaveClass(/is-hidden/)
    await by(40)
    await expect(nav, url).toHaveClass(/is-hidden/, { timeout: 900 })
    await by(-20)
    await expect(nav, url).not.toHaveClass(/is-hidden/, { timeout: 900 })
  }
})
