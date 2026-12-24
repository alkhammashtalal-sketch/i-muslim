// «حبر»'s first screens on the screen itself (all-pages-1224.md; design-system-ink.md §4), in Chrome on a build with the
// switches on: the times, the month, the adhkar's home on both of its choices, a list, a situation and the reading mode, the
// tasbih, the calendar, and the library on both of its tabs.
//   1 every text and every name for a screen reader that «مزخرف» shows is in «حبر», compared by the machine on the same
//     screen at the same moment (no list of strings here), in Arabic, English, German and Urdu, by day and by night;
//   2 the contrast of every text on what is really painted under it (the page shot without its letters): 4.5 and over;
//   3 at 320 points, at the phone's text size and at half as large again, in the longest languages: nothing wider than the
//     page, nothing cut, no word over another, nothing under the clock;
//   4 a control 44 to the finger; the head's title in the middle of the screen; the last thing to press above the floating
//     bar; the framed words centred by their ink;
//   5 «مزخرف» as it was: with OLD_URL (the same server on the commit before), the same DOM and the same pixels;
//   6 the tasbih's number in the middle of its dial at every length; 7 a press counted once, and where it should be.
// The rest of §8 (a card in a card, 8 points between controls, letter-spacing, Latin) is ink-rules-140.spec.ts's.
// The letters of the reading mode, dhikr by dhikr in every language, are worker/test/ink-screens-1224.test.ts's.
//   cd web && VITE_THEME_INK=on VITE_ADHKAR_FOCUS=1 VITE_POLISH_TIMES=on VITE_POLISH_EMPTY=on … npx vite --port <p>
//   BASE_URL=http://127.0.0.1:<p> [OLD_URL=http://127.0.0.1:<q>] npx playwright test e2e/ink-screens-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import counts from '../../data/adhkar-counts.json' with { type: 'json' }
import highlights from '../../data/adhkar-highlights.json' with { type: 'json' }
import split from '../../data/adhkar-split.json' with { type: 'json' }
import tasbih from '../../data/tasbih-after-prayer.json' with { type: 'json' }
import { inkCentred } from './helpers/ink'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(900_000)

const AT = { day: '2026-12-15T13:05:00+03:00', night: '2026-12-15T21:38:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps', country: 'SA' }
const SCREENS = [
  { key: 'times', route: '/today/times', on: '[data-testid="times-ink"]' },
  { key: 'month', route: '/today/month', on: '[data-testid="month-ink"]' },
  { key: 'adhkar', route: '/today/adhkar?part=mawaqif', on: '.ai .ai-grid' },
  { key: 'duas', route: '/today/adhkar?part=duas', on: '.ai .ik-list' },
  { key: 'list', route: '/today/adhkar?part=morning&view=list', on: '.al .tool-card' },
  { key: 'situation', route: '/mawaqif/travel', on: '.as .mq-box' },
  { key: 'dhikr', route: '/today/adhkar?part=morning', on: '.af .dhikr-box' },
  { key: 'tasbih', route: '/today/tasbih', on: '.sb .sb-ring' },
  { key: 'calendar', route: '/today/calendar', on: '.cl .cl-grid' },
  { key: 'library', route: '/quran', on: '.li .li-suras' },
  { key: 'shelves', route: '/books', on: '.li .lbp-shelf' },
] as const
type Screen = (typeof SCREENS)[number]
/** INK_SCREENS_ONLY=month,adhkar: these alone, while one of them is drawn. */
const ONLY = (process.env.INK_SCREENS_ONLY ?? '').split(',').filter(Boolean)
const shown = SCREENS.filter((x) => !ONLY.length || ONLY.includes(x.key))
type Style = 'ink' | 'ornate'

/** The three lists where the tree has no rows: the repository's own reviewed segments and counts, for the look alone. */
const list = {
  category: '301',
  items: (split as { items: { id: string }[] }).items.map(({ id }) => {
    const segments = (highlights as { highlights: { id: string; segments: string[] }[] }).highlights.find((x) => x.id === id)?.segments ?? []
    const c = (counts as { counts: { id: string; count: number; evidence: string }[] }).counts.find((x) => x.id === id)
    return { id, title: null, text: segments.join(' … '), grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null, highlights: segments, count: c ? { n: c.count, evidence: c.evidence } : null }
  }),
}

/** The tasbih's hadiths likewise: the phrases the screen cuts from each (data/tasbih-after-prayer.json), for the look alone. */
const said: Record<string, string[]> = {}
for (const [id, phrase] of [...tasbih.words.map((w) => [w.id, w.phrase]), ...tasbih.steps.flatMap((x) => ('label' in x && x.label ? [[tasbih.id, x.phrase], [tasbih.id, x.label]] : [[tasbih.id, x.phrase]])), ...tasbih.alt.steps.map((x) => [tasbih.alt.id, x.phrase])]) (said[id] ??= []).push(phrase)
const one = (id: string) => ({ id, title: null, text: (said[id] ?? []).join(' … '), grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null, highlights: [], count: null })

let seeds = 0
async function open(page: Page, x: Screen, o: { style: Style; lang?: string; at?: keyof typeof AT; w?: number; h?: number; safe?: number; bottom?: number; text?: number; base?: string }) {
  const { style, lang = 'ar', at = 'day', w = 390, h = 844, safe = 47, bottom = 34, text = 1, base = '' } = o
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: safe, bottom, left: 0, right: 0 } } as never)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(AT[at]))
  if (!seeds) {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
    await workerRoutes(page, undefined, { samples: true })
    if (!HAVE_ROWS) {
      await page.route(/\/api\/adhkar\/\d{1,4}(\?|$)/, (r) => r.fulfill({ json: list }))
      await page.route(/\/api\/adhkar\/hadith\/\d+(\?|$)/, (r) => r.fulfill({ json: one(new URL(r.request().url()).pathname.split('/').pop()!) }))
    }
  }
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
    'muslim.style.v1': JSON.stringify({ style, appearance: 'auto' }),
  }
  const n = ++seeds
  await page.addInitScript(
    ([s, n, px]) => {
      const root = () => document.documentElement && (document.documentElement.style.fontSize = px === 16 ? '' : `${px}px`)
      if (Number(sessionStorage.getItem('ink-seeded') ?? 0) <= n) {
        if (sessionStorage.getItem('ink-seeded') !== String(n)) {
          sessionStorage.setItem('ink-seeded', String(n))
          localStorage.clear()
          for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
        }
        root()
        document.addEventListener('DOMContentLoaded', root)
      }
    },
    [store, n, 16 * text] as const,
  )
  await page.goto('about:blank')
  await page.goto(base + x.route)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  if (style === 'ink') await page.locator(x.on).first().waitFor()
  await page.waitForTimeout(600)
  expect(await page.evaluate(() => document.documentElement.dataset.style), `${x.key}: the style`).toBe(style)
}
test.beforeEach(() => {
  seeds = 0
})
const toTop = (page: Page) => page.evaluate(() => document.querySelectorAll('.dt-screen').forEach((e) => (e.scrollTop = 0)))

/** What a page says: its runs of text and its names for a screen reader, the shell's bar apart; and all of it joined. */
const words = (page: Page) =>
  page.evaluate(() => {
    const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim()
    const runs: string[] = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let all = ''
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      if (!p || p.closest('script, style, noscript, .v2-nav')) continue
      all += n.textContent
      const s = flat(n.textContent ?? '')
      if (s && !/^[·✦|–—-]$/.test(s)) runs.push(s)
    }
    const names = [...document.body.querySelectorAll('[aria-label]')].filter((e) => !e.closest('.v2-nav')).map((e) => flat(e.getAttribute('aria-label')!)).filter(Boolean)
    return { runs, names, all: `${flat(all)} \u0001 ${names.join(' \u0001 ')}` }
  })

test('1. every text and name of «مزخرف» is in «حبر», on every screen, in four languages, by day and by night', async ({ page }) => {
  const bad: string[] = []
  let said = 0
  for (const lang of ['ar', 'en', 'de', 'ur'])
    for (const at of ['day', 'night'] as const)
      for (const x of shown) {
        await open(page, x, { style: 'ornate', lang, at })
        const was = await words(page)
        await open(page, x, { style: 'ink', lang, at })
        const now = await words(page)
        said += was.runs.length
        for (const r of new Set([...was.runs, ...was.names])) if (!now.all.includes(r)) bad.push(`${x.key} ${lang} ${at}: «${r}»`)
      }
  expect(said, 'the ornate screens speak').toBeGreaterThan(ONLY.length ? 100 : 4000)
  expect(bad).toEqual([])
})

/** Every text's contrast with the ground painted under it: the page shot with its letters clear, and under each word's own
 *  box the middle of that ground's lightness (a hairline or a star crossing it is not the ground). */
async function contrasts(page: Page) {
  const tag = await page.addStyleTag({ content: '* { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
  const ground = (await page.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64')
  await tag.evaluate((e) => e.remove())
  return page.evaluate(async (src) => {
    const im = new Image()
    im.src = `data:image/png;base64,${src}`
    await im.decode()
    const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(im, 0, 0)
    const k = im.width / innerWidth
    const lum = (r: number[]) => {
      const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r[0]) + 0.7152 * f(r[1]) + 0.0722 * f(r[2])
    }
    const head = document.querySelector('.ik-head')?.getBoundingClientRect().bottom ?? 0
    const foot = Math.min(document.querySelector('.ik-foot')?.getBoundingClientRect().top ?? innerHeight, document.querySelector('.v2-nav:not(.is-hidden)')?.getBoundingClientRect().top ?? innerHeight)
    const out: { text: string; ratio: number }[] = []
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      if (!p || !n.textContent?.trim() || p.closest('.v2-nav, .sr-only, [inert]')) continue
      const s = getComputedStyle(p)
      if (s.visibility === 'hidden') continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const r = range.getBoundingClientRect()
      // whole on the screen, and clear of the edges where the words melt
      const held = !!p.closest('.ik-head, .ik-foot')
      if (r.width < 4 || r.left < 0 || r.right > innerWidth || (held ? r.bottom > innerHeight : r.top < head + 24 || r.bottom > foot - 24)) continue
      const [x, y, w, h] = [r.left * k, r.top * k, Math.max(1, r.width * k), Math.max(1, r.height * k)].map(Math.round)
      const d = g.getImageData(x, y, w, h).data
      const px: number[][] = []
      for (let i = 0; i < d.length; i += 4 * 7) px.push([d[i], d[i + 1], d[i + 2]])
      px.sort((a, b) => lum(a) - lum(b))
      const under = px[px.length >> 1]
      let alpha = 1
      for (let e: Element | null = p; e; e = e.parentElement) alpha *= Number(getComputedStyle(e).opacity)
      const m = (s.color.match(/[\d.]+/g) ?? []).map(Number)
      alpha *= m[3] ?? 1
      const ink = [0, 1, 2].map((i) => m[i] * alpha + under[i] * (1 - alpha))
      const [a, b] = [lum(ink), lum(under)].sort((u, v) => v - u)
      out.push({ text: `${p.tagName.toLowerCase()}.${String(p.className).split(' ')[0]} «${n.textContent.trim().slice(0, 24)}»`, ratio: (a + 0.05) / (b + 0.05) })
    }
    return out
  }, ground)
}
test('2. the contrast of every text with what is painted under it, by day and by night: 4.5 and over', async ({ page }) => {
  const bad: string[] = []
  let n = 0
  for (const at of ['day', 'night'] as const)
    for (const lang of ['ar', 'en'])
      for (const x of shown) {
        await open(page, x, { style: 'ink', at, lang })
        await toTop(page)
        for (let k = 0; k < 6; k++) {
          for (const t of await contrasts(page)) {
            n++
            // a control that cannot be pressed now is exempt (WCAG 1.4.3)
            if (t.ratio < 4.5) bad.push(`${x.key} ${lang} ${at}: ${t.text} ${t.ratio.toFixed(2)}`)
          }
          const more = await page.evaluate(() => {
            const e = document.querySelector<HTMLElement>('.ik-scroll')!
            const was = e.scrollTop
            e.scrollTop += e.clientHeight * 0.7
            return e.scrollTop > was + 1
          })
          if (!more) break
          await page.waitForTimeout(120)
        }
      }
  expect(n, 'texts measured').toBeGreaterThan(ONLY.length ? 40 : 1200)
  expect([...new Set(bad)]).toEqual([])
})

/** What is wrong with a narrow page: wider than the screen, a word past its edge outside a row that moves sideways, a word
 *  cut by its box, a word over another, a word under the clock. */
const narrow = (page: Page, safe: number) =>
  page.evaluate((safe) => {
    const out: string[] = []
    if (document.documentElement.scrollWidth > innerWidth) out.push(`the page is ${document.documentElement.scrollWidth} wide`)
    const main = document.querySelector('.ik-page')!
    const boxes: { p: Element; r: DOMRect; s: string }[] = []
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      // (the tasbih's number, in its dial: a font's box is far taller than its digits; their own place is test 6's)
      if (!p || !n.textContent?.trim() || p.closest('.sr-only, dialog, .ik-pinned, .sb-n')) continue
      const cs = getComputedStyle(p)
      if (cs.visibility === 'hidden' || !p.checkVisibility()) continue
      const s = n.textContent.trim().replace(/\s+/g, ' ').slice(0, 28)
      const range = document.createRange()
      range.selectNodeContents(n)
      let side: Element | null = p
      while (side && !/(auto|scroll)/.test(getComputedStyle(side).overflowX)) side = side.parentElement
      const moves = !!side && side.scrollWidth > side.clientWidth + 1
      for (const r of range.getClientRects()) {
        if (r.width < 2) continue
        if (!moves && (r.left < -0.5 || r.right > innerWidth + 0.5)) out.push(`past the edge: «${s}»`)
        if (r.top < safe - 1 && r.bottom > 0 && p.closest('.ik-head')) out.push(`under the clock: «${s}»`)
        boxes.push({ p, r, s })
      }
      // (a weekday's cell holds its short name unseen too, for the calendar's own measure: only the name shown is judged)
      const wide = p.querySelector(':scope > .cp-wd-measure') ? range.getBoundingClientRect().width : p.scrollWidth
      if ((cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && wide > p.clientWidth + 1) out.push(`cut: «${s}»`)
    }
    // a word over another: their boxes share a width, and more than 0.45 of the lower one's height (a font's box is taller
    // than its letters)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]]
        if (b.r.top > a.r.bottom || a.r.top > b.r.bottom) continue
        const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
        const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
        // the head stands over the scroller, whose words are out of sight there
        if (!!a.p.closest('.ik-scroll') !== !!b.p.closest('.ik-scroll')) continue
        // (a spine's title runs down its cloth, its lines side by side: there the lines' width is what the height is here)
        const down = [a, b].every((x) => getComputedStyle(x.p).writingMode.startsWith('vertical'))
        if (down ? h > 2 && w > 0.45 * Math.min(a.r.width, b.r.width) : w > 2 && h > 0.45 * Math.min(a.r.height, b.r.height)) out.push(`one over the other: «${a.s}» «${b.s}»`)
      }
    return [...new Set(out)]
  }, safe)
test('3. at 320 points, at the phone’s text size and at 1.5 of it, in the longest languages: nothing cut, past the edge, or over another', async ({ page }) => {
  const bad: string[] = []
  for (const text of [1, 1.5])
    for (const lang of ['ar', 'de', 'ur', 'bn'])
      for (const x of shown) {
        await open(page, x, { style: 'ink', lang, text, w: 320, h: 568, safe: 20, bottom: 0 })
        for (const b of await narrow(page, 20)) bad.push(`${x.key} ${lang} ×${text}: ${b}`)
      }
  expect(bad).toEqual([])
})

/** A control's place for the finger: its box, and what its ::after adds round it. Links inside a line of text are exempt
 *  (WCAG 2.5.8). */
const small = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = []
    for (const e of document.querySelectorAll<HTMLElement>('.ik-page :is(a[href], button, summary, input, [role="switch"])')) {
      if (!e.checkVisibility() || e.closest('dialog') || (e.matches('a') && getComputedStyle(e).display === 'inline')) continue
      const r = e.getBoundingClientRect()
      if (!r.width) continue
      let [w, h] = [r.width, r.height]
      const a = getComputedStyle(e, '::after')
      if (a.content !== 'none' && a.position === 'absolute' && a.width !== 'auto') {
        w = Math.max(w, parseFloat(a.width))
        h = Math.max(h, parseFloat(a.height))
      }
      if (w < 43.5 || h < 43.5) out.push(`${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 24)} ${w.toFixed(0)}×${h.toFixed(0)}`)
    }
    return [...new Set(out)]
  })
test('4. 44 to the finger; the title in the middle; the end above the bar; the framed words centred by their ink', async ({ page }) => {
  const bad: string[] = []
  for (const lang of ['ar', 'en'])
    for (const x of shown) {
      await open(page, x, { style: 'ink', lang })
      await toTop(page)
      const at = `${x.key} ${lang}`
      for (const s of await small(page)) bad.push(`${at}: ${s}`)
      const t = await page.locator('.ik-title').first().evaluate((e) => {
        const g = document.createRange()
        g.selectNodeContents(e)
        const r = g.getBoundingClientRect()
        return { off: r.left + r.width / 2 - innerWidth / 2, top: r.top }
      })
      if (Math.abs(t.off) > 1) bad.push(`${at}: the title ${t.off.toFixed(1)} from the middle`)
      if (t.top < 47) bad.push(`${at}: the title under the clock, ${t.top.toFixed(1)}`)
      const frames = page.locator('.ik-page').locator('.ik-btn, .ik-chip, .ik-seg button, .ai-time .ik-star, .mq-stage, .mq-nx, .af-count-in, .sb-sc').filter({ visible: true })
      const some = await frames.count()
      for (let i = 0; i < Math.min(some, 14); i++) for (const b of (await inkCentred(page, frames.nth(i), 'both')).bad) bad.push(`${at}: ${b}`)
      const end = await page.evaluate(() => {
        const sc = document.querySelector<HTMLElement>('.ik-scroll')!
        sc.scrollTop = sc.scrollHeight
        const nav = document.querySelector<HTMLElement>('.v2-nav:not(.is-hidden)')
        if (!nav || nav.style.visibility === 'hidden') return ''
        const last = [...document.querySelectorAll('.ik-main :is(a[href], button, summary)')].filter((e) => e.checkVisibility()).at(-1)
        return last && last.getBoundingClientRect().bottom > nav.getBoundingClientRect().top ? `behind the bar: ${last.textContent?.trim().slice(0, 24)}` : ''
      })
      if (end) bad.push(`${at}: ${end}`)
    }
  expect(bad).toEqual([])
})

/** The page's DOM as it was written: what a server or a build names by itself (the modules' addresses, React's own ids,
 *  the shell's build name) aside. */
const dom = (page: Page) => page.evaluate(() => document.body.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '').replace(/https?:\/\/(localhost|127\.0\.0\.1):\d+/g, '').replace(/([«_:]r[\w]*[»_:])/g, '#'))
/** How many pixels of two pictures differ by more than one step of 255: a step is the raster's own rounding of a blend, which
 *  comes and goes between two openings of one page. */
const apart = (page: Page, a: Buffer, b: Buffer) =>
  a.equals(b)
    ? Promise.resolve(0)
    : page.evaluate(
        async (two) => {
          const [x, y] = await Promise.all(
            two.map(async (src) => {
              const im = new Image()
              im.src = `data:image/png;base64,${src}`
              await im.decode()
              const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
              const g = c.getContext('2d', { willReadFrequently: true })!
              g.drawImage(im, 0, 0)
              return g.getImageData(0, 0, c.width, c.height).data
            }),
          )
          if (x.length !== y.length) return Infinity
          let n = 0
          for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 1) n++
          return n
        },
        [a.toString('base64'), b.toString('base64')],
      )
test('5. «مزخرف» as it was: the same DOM and the same pixels as the commit before', async ({ page }) => {
  test.skip(!process.env.OLD_URL, 'OLD_URL: the same server on the commit before')
  const bad: string[] = []
  for (const lang of ['ar', 'en'])
    for (const at of ['day', 'night'] as const)
      for (const x of shown) {
        // the ornate night lays its stars by what is on the page as they are drawn, so two openings of the same commit can
        // differ by a star: what changed is what differs at every one of three openings
        let found: string[] = []
        for (let k = 0; k < 3; k++) {
          found = []
          const shots: Buffer[] = []
          const doms: string[] = []
          for (const base of [process.env.OLD_URL!, '']) {
            await open(page, x, { style: 'ornate', lang, at, base })
            doms.push(await dom(page))
            shots.push(await page.screenshot({ animations: 'disabled', caret: 'hide' }))
          }
          if (doms[0] !== doms[1]) {
            const i = [...doms[0]].findIndex((c, j) => c !== doms[1][j])
            found.push(`${x.key} ${lang} ${at}: the DOM, from «${doms[0].slice(Math.max(0, i - 60), i + 60)}» to «${doms[1].slice(Math.max(0, i - 60), i + 60)}»`)
          }
          const n = await apart(page, shots[0], shots[1])
          if (n) found.push(`${x.key} ${lang} ${at}: ${n} pixels`)
          // INK_SCREENS_OUT=<dir>: the two pictures of what differed
          if (found.length && process.env.INK_SCREENS_OUT) {
            fs.mkdirSync(process.env.INK_SCREENS_OUT, { recursive: true })
            shots.forEach((b, i) => fs.writeFileSync(path.join(process.env.INK_SCREENS_OUT!, `${x.key}-${lang}-${at}-${k + 1}-${i ? 'now' : 'before'}.png`), b))
          }
          if (!found.length) break
          if (process.env.INK_SCREENS_ONLY) console.log(`opening ${k + 1}: ${found.join(' | ').slice(0, 300)}`)
        }
        bad.push(...found)
      }
  expect(bad).toEqual([])
})

/** The tasbih's saved count, set or read (muslim.tasbih.v1), the page told as the widget tells it. */
const count = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('muslim.tasbih.v1') ?? '{}') as { n: number }).n)
const setCount = async (page: Page, n: number, limit: number) => {
  await page.evaluate(
    ([n, limit]) => {
      localStorage.setItem('muslim.tasbih.v1', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), total: n, word: 0, limit, n, custom: '', vibrate: false, after: false, step: 0 }))
      window.dispatchEvent(new Event('muslim:tasbih'))
    },
    [n, limit] as const,
  )
  await page.waitForTimeout(250)
}
const TASBIH = SCREENS.find((x) => x.key === 'tasbih')!
test('6. the tasbih’s number: in the middle of its dial by its letters, inside the inner circle and clear of «من ٣٣», at every length', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('tasbih'), 'not the tasbih')
  const bad: string[] = []
  for (const lang of ['ar', 'en'])
    for (const [w, h, safe] of [[320, 568, 20], [390, 844, 47]] as const) {
      await open(page, TASBIH, { style: 'ink', lang, w, h, safe })
      for (const [n, limit] of [[0, 33], [7, 33], [33, 33], [100, 100], [1234, 0], [12345, 0]] as const) {
        await setCount(page, n, limit)
        // the letters' own box, read off the screen: the dial shot with the number and without it
        const dial = page.locator('.sb-dial')
        const [a, b] = [await dial.screenshot({ animations: 'disabled' }), (await page.addStyleTag({ content: '.sb-n { visibility: hidden }' }), await dial.screenshot({ animations: 'disabled' }))]
        await page.evaluate(() => [...document.head.querySelectorAll('style')].at(-1)!.remove())
        const r = await page.evaluate(
          async (two) => {
            const [x, y] = await Promise.all(
              two.map(async (src) => {
                const im = new Image()
                im.src = `data:image/png;base64,${src}`
                await im.decode()
                const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
                const g = c.getContext('2d', { willReadFrequently: true })!
                g.drawImage(im, 0, 0)
                return g.getImageData(0, 0, c.width, c.height)
              }),
            )
            const k = devicePixelRatio
            const box = { l: 1e9, r: -1, t: 1e9, b: -1 }
            for (let i = 0; i < x.data.length; i += 4)
              if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 200) {
                const [px, py] = [(i / 4) % x.width, Math.floor(i / 4 / x.width)]
                box.l = Math.min(box.l, px)
                box.r = Math.max(box.r, px + 1)
                box.t = Math.min(box.t, py)
                box.b = Math.max(box.b, py + 1)
              }
            const [mx, my] = [x.width / 2, x.height / 2]
            const inner = (document.querySelectorAll('.sb-line')[1].getBoundingClientRect().width / 2) * k
            const of = document.querySelector('.sb-of')
            const d = document.querySelector('.sb-dial')!.getBoundingClientRect()
            const o = of && ((of.getBoundingClientRect().top + 4 - d.top) * k - box.b) / k
            return { x: ((box.l + box.r) / 2 - mx) / k, y: ((box.t + box.b) / 2 - my) / k, far: Math.max(...[box.l, box.r].flatMap((a) => [box.t, box.b].map((b) => Math.hypot(a - mx, b - my)))) / inner, gap: o ?? 99 }
          },
          [a.toString('base64'), b.toString('base64')],
        )
        const at = `${lang} ${w} ${n}`
        if (Math.abs(r.x) > 1.5 || Math.abs(r.y) > 1.5) bad.push(`${at}: ${r.x.toFixed(1)}, ${r.y.toFixed(1)} from the middle`)
        if (r.far > 1) bad.push(`${at}: past the inner circle, ${r.far.toFixed(2)}`)
        if (r.gap < 1) bad.push(`${at}: ${r.gap.toFixed(1)} from the words under it`)
      }
    }
  expect(bad).toEqual([])
})
test('7. a press is counted once and where it should: on the page and the ring, in the focus mode anywhere but its buttons; never on a control, nor in a sheet', async ({ page }) => {
  test.skip(!!ONLY.length && !ONLY.includes('tasbih'), 'not the tasbih')
  await open(page, TASBIH, { style: 'ink' })
  await setCount(page, 5, 100)
  const presses: [string, () => Promise<unknown>, number][] = [
    ['the line under the ring', () => page.locator('.sb-hint').click(), 6],
    ['the ring', () => page.getByTestId('tasbih-ring').click(), 7],
    ['the words', () => page.getByTestId('tasbih-word').click(), 8],
    ['the focus mode opened', () => page.getByTestId('tasbih-focus-open').click(), 8],
    ['anywhere in it', () => page.getByTestId('tasbih-focus').click({ position: { x: 30, y: 200 } }), 9],
    ['its ring', () => page.locator('.sb-focus .sb-dial').click(), 10],
    ['closed', () => page.getByTestId('focus-end').click(), 10],
    ['the hadith’s source', () => page.locator('.sb-hadith .tool-source').click(), 10],
    ['in its sheet', () => page.locator('dialog[open] p').first().click(), 10],
    ['the sheet closed', () => page.keyboard.press('Escape'), 10],
    ['the vibration’s switch', () => page.locator('.sb .switch').click({ force: true }), 10],
  ]
  for (const [what, press, n] of presses) {
    await press()
    await page.waitForTimeout(250)
    expect(await count(page), what).toBe(n)
  }
  await page.getByTestId('tasbih-chip').nth(1).click()
  expect(await count(page), 'another dhikr: from nothing').toBe(0)
})
