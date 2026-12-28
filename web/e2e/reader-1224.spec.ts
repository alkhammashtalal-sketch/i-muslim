import fs from 'node:fs'
import path from 'node:path'
import { expect, test, webkit, type CDPSession, type Page } from '@playwright/test'
import { fakeRecitation } from './helpers/fake-recitation'
import { inkCentred } from './helpers/ink'
import { fontsHere, installPrints, routeCdn, routeSync } from './helpers/packages'
import { chooseMode, closeSheet, openOptions, openRow } from './helpers/reader-options'
import { HAVE_ROWS, suraOut, workerRoutes } from './helpers/worker-data'
import WORDS from '../src/i18n/ar'
import { RECITATION } from '../src/quran/recitation-strings'

// The Quran reading screen (approved by Talal 24 December 2026, final-review-1224/reader-ink; the table of the old
// controls and their places: relay reader-1224-table.md), touch by touch, in the present look:
//   top bar     back, the name, «الجزء س • صفحة ص» of the ayah at the top as it scrolls, search, «…»; no app header, no
//               floating bar, in reading alone;
//   first ayah  whole on the screen with no scroll, on the SE, the 13 mini, the 17 Pro Max and 320, in ar, en, ur, fr,
//               each in its own shape: under its clock, and clear of its home indicator;
//   player      from the ayah at the top; pause, resume, stop; the bookmark; the font; offline;
//   options     one row to an option with its value; each opens what it always opened, and nothing is lost;
//   bars        away on reading down; back on scrolling up, a tap on the paper, the keyboard; an ayah's tap is its panel;
//               there while the recitation moves the page, however late its recording comes;
//   last place  as it was left, by scrolling too; a link's ayah wins; «من أول السورة»; one read to its end begins again;
//   look        the text's source on the page, no sideways scroll, 8 pt between controls, centred by the ink, a still
//               ground at the screen's top, day and night;
//   WebKit      the iPhone's engine: the first ayah, the still ground, the ink, the player and the bars once more in it.
//   cd web && npx vite --port 5501 & BASE_URL=http://localhost:5501 [SHOTS=<dir>] npx playwright test e2e/reader-1224.spec.ts --project=mobile --workers=1
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.skip(!HAVE_ROWS, 'needs data/processed (the ayat, outside git)')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })

type Lang = 'ar' | 'en' | 'ur' | 'fr'
const LANGS: Lang[] = ['ar', 'en', 'ur', 'fr']
const SIZES = { se: [375, 667], mini: [375, 812], max: [440, 956], narrow: [320, 568] } as const
/** Each phone's status area and home indicator, px (measured in the simulator, relay overlap263/insets.md; the 13 mini's 50
 *  is its kind's): the page's own env(safe-area-inset-*) are these, by Chrome's own command, as in home-top-talal1216. */
const SAFE: Record<string, readonly [top: number, bottom: number]> = { '375×667': [20, 0], '375×812': [50, 34], '440×956': [62, 34], '320×568': [20, 0], '390×844': [47, 34], '360×640': [24, 0], '844×390': [0, 21] }
const inChrome = (page: Page) => page.context().browser()?.browserType().name() === 'chromium'
/** (WebKit has no such command: there the page begins at the screen's edge) */
const safeOf = (page: Page) => (inChrome(page) ? SAFE[`${page.viewportSize()!.width}×${page.viewportSize()!.height}`] : ([0, 0] as const))
const cdps = new WeakMap<Page, CDPSession>()
async function phoneShape(page: Page) {
  if (!inChrome(page)) return
  if (!cdps.has(page)) cdps.set(page, await page.context().newCDPSession(page))
  const [top, bottom] = safeOf(page)
  await cdps.get(page)!.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, bottom, left: 0, right: 0 } } as never)
}
const SHOTS = process.env.SHOTS ?? ''
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const NOON = '12:30'
const NIGHT = '22:00'
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled' })
}
const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])

// the meanings of the rows beside the ayat, for Urdu and French (data/processed; the reader draws whatever comes)
const MEANINGS = path.resolve(import.meta.dirname, '../../data/processed/ayah_translations.jsonl')
let meanings: Map<string, { text: string; translator: string }> | null = null
function meaning(lang: string, s: number, a: number) {
  if (!meanings) {
    meanings = new Map()
    if (fs.existsSync(MEANINGS))
      for (const l of fs.readFileSync(MEANINGS, 'utf8').split('\n')) {
        if (!/^\{"lang":"(ur|fr)","sura":(1|2|112),/.test(l)) continue
        const r = JSON.parse(l)
        meanings.set(`${r.lang}|${r.sura}|${r.aya}`, r)
      }
  }
  return meanings.get(`${lang}|${s}|${a}`)
}

// The recitation: four seconds of silence to an ayah, as long as the reading needs (the shared fake gives every ayah the
// same half second of an eight-second file, so the ayah begun from could not be told from the first, and the sura ended
// at once). Eighty ayat so, the rest a hundredth of a second each; 8-bit silence at 8 kHz, written here.
const AYAH_MS = 4000
const startOf = (i: number) => Math.min(i, 80) * AYAH_MS + Math.max(0, i - 80) * 10
const TIMING = Array.from({ length: 300 }, (_, i): [number, number, number] => [i + 1, startOf(i), startOf(i + 1)])
const RECORDING = (() => {
  const n = 8 * (startOf(300) + 1000)
  const b = Buffer.alloc(44 + n, 128)
  b.write('RIFF', 0, 'latin1')
  b.writeUInt32LE(36 + n, 4)
  b.write('WAVEfmt ', 8, 'latin1')
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20) // PCM
  b.writeUInt16LE(1, 22) // one channel
  b.writeUInt32LE(8000, 24)
  b.writeUInt32LE(8000, 28)
  b.writeUInt16LE(1, 32)
  b.writeUInt16LE(8, 34)
  b.write('data', 36, 'latin1')
  b.writeUInt32LE(n, 40)
  return { body: b, type: 'audio/wav' }
})()

/** The phone's connection is the test's own, there until `connect(page, false)`: the Mac's went for two minutes in a run
 *  (24 December, 19:29 to 19:31), and every page of them said «أنت غير متصل بالإنترنت». */
function ownConnection() {
  const w = window as unknown as { __connect?: (on: boolean) => void }
  if (w.__connect) return
  let on = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => on })
  for (const k of ['online', 'offline']) window.addEventListener(k, (e) => e.isTrusted && e.stopImmediatePropagation(), true)
  w.__connect = (v) => {
    on = v
    window.dispatchEvent(new Event(v ? 'online' : 'offline'))
  }
}
const connect = async (page: Page, on: boolean) => {
  await page.evaluate((v) => (window as unknown as { __connect: (on: boolean) => void }).__connect(v), on)
  await page.waitForTimeout(300)
}

async function open(page: Page, url: string, o: { lang?: Lang; at?: string; store?: Record<string, unknown>; size?: readonly [number, number] } = {}) {
  const lang = o.lang ?? 'ar'
  if (o.size) await page.setViewportSize({ width: o.size[0], height: o.size[1] })
  await phoneShape(page)
  await page.clock.setFixedTime(new Date(`2026-12-24T${o.at ?? NOON}:00+03:00`))
  await page.addInitScript(ownConnection)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  await workerRoutes(page, ['sura', 'passage'])
  await page.route(/\/api\/sura\/\d{1,3}(\?|$)/, (r) => {
    const u = new URL(r.request().url())
    const n = Number(u.pathname.split('/').pop())
    const out = suraOut(n, u.searchParams.get('en') === '1')
    const ml = u.searchParams.get('ml') ?? ''
    const first = meaning(ml, n, 1)
    if (!out || !first) return r.fulfill({ json: out })
    return r.fulfill({ json: { ...out, meaning_lang: ml, meaning_translator: first.translator, meaning_version: '1.0', meaning_key: null, ayat: out.ayat.map((a) => ({ ...a, meaning: meaning(ml, n, a.aya)?.text })) } })
  })
  await fakeRecitation(page, { timing: () => TIMING, recording: RECORDING })
  // a fresh phone with these choices, the text view's edition named as helpers/text-view.ts does
  await page.goto('/robots.txt')
  await page.evaluate(
    ([place, store]) => {
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'text' }))
      for (const [k, v] of Object.entries(store as Record<string, unknown>)) localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), ...(v as object) }))
    },
    [RIYADH, o.store ?? {}] as const,
  )
  await go(page, `${url}?lang=${lang}`)
}
async function go(page: Page, url: string) {
  await page.goto(url)
  await expect(page.locator('#a-1')).toBeAttached()
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.waitForTimeout(500) // the restored place, and what is not the reader's own scroll
}
/** Reads on by the finger's own way (a wheel over the text), a step at a time. */
async function readOn(page: Page, px: number) {
  const v = page.viewportSize()!
  await page.mouse.move(v.width / 2, v.height / 2)
  for (let left = Math.abs(px); left > 0; left -= 120) {
    await page.mouse.wheel(0, Math.sign(px) * Math.min(120, left))
    await page.waitForTimeout(30)
  }
  await page.waitForTimeout(250)
}
const top = (page: Page) => page.getByTestId('reading-top')
const at = (page: Page) => page.getByTestId('reading-at')
const player = (page: Page) => page.getByTestId('reading-player')
const line = (page: Page) => page.locator('#reading-line')
const scrollTop = (page: Page) => page.locator('#main').evaluate((el) => Math.round(el.scrollTop))
const stored = (page: Page, k: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), k)
const hidden = (page: Page) => page.locator('#main').getAttribute('data-bars').then((v) => v === 'off')
/** The first ayah that begins under the top bar (or at the screen's top with the bars away), as the eye finds it. */
const firstUnder = (page: Page) =>
  page.evaluate(() => {
    const main = document.getElementById('main')!
    const bar = main.dataset.bars === 'on' ? document.querySelector('.rdr-top')!.getBoundingClientRect().bottom : main.getBoundingClientRect().top
    for (const el of document.querySelectorAll<HTMLElement>('[id^="a-"]')) {
      const r = el.getClientRects()[0]
      if (r.top + r.height * 0.4 >= bar + 18) return { aya: Number(el.id.slice(2)), top: r.top - bar, line: r.height }
    }
    return null
  })
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => [document.documentElement, document.getElementById('main')!].map((e) => e.scrollWidth - e.clientWidth))).toEqual([0, 0])
/** The words drawn on more than one line (a name broken in its middle), of the elements `sel` names. */
const broken = (page: Page, sel: string) =>
  page.locator(sel).evaluateAll((els) =>
    els.flatMap((el) => {
      const out: string[] = []
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode())
        for (const m of (n.textContent ?? '').matchAll(/\S+/g)) {
          const r = document.createRange()
          r.setStart(n, m.index)
          r.setEnd(n, m.index + m[0].length)
          const tops = [...r.getClientRects()].filter((x) => x.width > 0).map((x) => x.top)
          if (Math.max(...tops) - Math.min(...tops) > 8) out.push(m[0])
        }
      return out
    }),
  )
/** CLAUDE.md §8: at least 8 pt between two things that are pressed, side by side or one over the other. */
const tight = (page: Page, root: string) =>
  page.locator(root).evaluateAll((els) => {
    const box = els.flatMap((el) => [...el.querySelectorAll<HTMLElement>('button, a[href]')]).map((b) => ({ n: b.getAttribute('aria-label') ?? b.textContent, r: b.getBoundingClientRect() })).filter((x) => x.r.width > 0)
    const bad: string[] = []
    for (let i = 0; i < box.length; i++)
      for (let j = i + 1; j < box.length; j++) {
        const [a, b] = [box[i].r, box[j].r]
        const gap = Math.max(Math.max(a.left, b.left) - Math.min(a.right, b.right), Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom))
        if (gap < 7.5) bad.push(`${gap.toFixed(1)} «${box[i].n}» «${box[j].n}»`)
      }
    return bad
  })

/** The first ayah whole on the screen as the sura opens, between the bar and the player; the bar under the phone's clock,
 *  the player clear of its home indicator (its line is 13 px from the edge at most). */
async function firstAyahWhole(page: Page) {
  const m = await page.evaluate(() => {
    const r = [...document.getElementById('a-1')!.getClientRects()]
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
    return { top: r[0].top, bottom: Math.max(...r.map((x) => x.bottom)), column: box('#main').top, bar: box('.rdr-top').bottom, barTop: box('.rdr-top').top, pill: box('.rdr-pill').top, room: innerHeight - box('.rdr-pill').bottom }
  })
  expect(m.top).toBeGreaterThan(m.bar)
  expect(m.bottom).toBeLessThanOrEqual(m.pill - 8)
  const [top, bottom] = safeOf(page)
  expect(m.column, 'the phone’s status area reached the page').toBe(top)
  expect(m.barTop).toBeGreaterThanOrEqual(top)
  expect(m.room).toBeGreaterThanOrEqual(bottom ? 21 : 8)
}
/** The screen behind the phone's clock and the first 3 px under it, where nothing of the text may come. */
const strip = async (page: Page) => (await page.screenshot({ clip: { x: 0, y: 0, width: page.viewportSize()!.width, height: safeOf(page)[0] + 3 }, animations: 'disabled' })).toString('base64')
/** The most any pixel of one shot differs from the same pixel of the other, in one of its colours. */
const apart = (page: Page, a: string, b: string) =>
  page.evaluate(
    async (shots) => {
      const [p, q] = await Promise.all(
        shots.map(async (x) => {
          const im = new Image()
          im.src = `data:image/png;base64,${x}`
          await im.decode()
          const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return g.getImageData(0, 0, im.width, im.height).data
        }),
      )
      return p.reduce((most, v, i) => Math.max(most, Math.abs(v - q[i])), p.length === q.length ? 0 : 255)
    },
    [a, b],
  )
/** The night's sky is painted, its lapis and its stars, which come after the ayat (until then the ground is one colour):
 *  the colours in the margin beside the text, where nothing is written. */
async function skyPainted(page: Page) {
  await expect(page.locator('.rdr-stars svg circle').first()).toBeAttached()
  await expect
    .poll(async () => {
      const b = (await page.screenshot({ clip: { x: 0, y: 200, width: 6, height: 240 }, animations: 'disabled' })).toString('base64')
      return page.evaluate(async (x) => {
        const im = new Image()
        im.src = `data:image/png;base64,${x}`
        await im.decode()
        const g = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }).getContext('2d')!
        g.drawImage(im, 0, 0)
        return new Set(new Uint32Array(g.getImageData(0, 0, im.width, im.height).data.buffer)).size
      }, b)
    })
    .toBeGreaterThan(60)
}
/** How far inside the margin each line of a page of the sura (its first, unless it is said) begins, by its ink, of those on
 *  the screen clear of the player: a line that is justified begins at the margin itself (up to 2 px of that is the letter's
 *  own shape). */
async function lineStarts(page: Page, p = page.locator('.mushaf-text').first()) {
  const { x, y, width, height: whole } = (await p.boundingBox())!
  const line = await p.evaluate((el) => parseFloat(getComputedStyle(el).lineHeight))
  const height = line * Math.min(Math.round(whole / line), Math.floor((page.viewportSize()!.height - 110 - y) / line))
  const b = (await page.screenshot({ clip: { x: 0, y, width: page.viewportSize()!.width, height }, animations: 'disabled' })).toString('base64')
  return page.evaluate(
    async ([b, margin, height, line]) => {
      const im = new Image()
      im.src = `data:image/png;base64,${b}`
      await im.decode()
      const g = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }).getContext('2d')!
      g.drawImage(im, 0, 0)
      const k = im.height / height
      const out: number[] = []
      for (let top = 0; top + line <= height + 1; top += line) {
        const h = Math.round((line - 12) * k)
        const d = g.getImageData(0, Math.round((top + 6) * k), im.width, h).data
        let right = 0
        for (let i = 0; i < d.length; i += 4) if (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 110) right = Math.max(right, (i / 4) % im.width)
        out.push(+(margin - (right + 1) / k).toFixed(1))
      }
      return out
    },
    [b, x + width, height, line] as const,
  )
}
/** Every line on the first screen begins at the margin, the printed mushaf's and then another riwaya's, at three widths. */
async function linesAtTheMargin(page: Page) {
  for (const size of [SIZES.mini, [390, 844], SIZES.max] as const) {
    await open(page, '/quran/2', { size })
    const starts = await lineStarts(page)
    expect(starts.length, `${size[0]}`).toBeGreaterThanOrEqual(5)
    expect(Math.max(...starts), `${size[0]}: ${starts.join(' ')}`).toBeLessThanOrEqual(2.5)
    await openRow(page, 'qiraat')
    await page.getByTestId('qiraa-warsh').click()
    await expect(page.locator('.mushaf[data-mushaf=warsh]')).toBeVisible()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const other = await lineStarts(page)
    expect(other.length, `${size[0]}, Warsh`).toBeGreaterThanOrEqual(5)
    expect(Math.max(...other), `${size[0]}, Warsh: ${other.join(' ')}`).toBeLessThanOrEqual(2.5)
  }
}
/** Read down 300 and then 800 px, the ground behind the clock is as it was at rest. */
async function stillTop(page: Page, what: string) {
  const rest = await strip(page)
  for (const px of [300, 500]) {
    await readOn(page, px)
    expect(await apart(page, rest, await strip(page)), `${what} +${px}`).toBeLessThanOrEqual(14)
  }
}
/** The bar's two lines centred by their ink, once ink-nudge.ts is read. */
const titleCentred = (page: Page, what: string) =>
  expect
    .poll(
      async () => {
        const { bad, n } = await inkCentred(page, page.locator('.rdr-title'), 'both')
        return n ? bad : ['no title']
      },
      { message: `${what} .rdr-title` },
    )
    .toEqual([])
/** The bar and the player centred by their ink (CLAUDE.md §8). */
async function barsCentred(page: Page, what: string) {
  await titleCentred(page, what)
  for (const [frames, axes] of [['.rdr-top .rdr-btn', 'both'], ['.rdr-foot .rdr-btn', 'both'], ['.rdr-pill .rdr-who', 'y']] as const) {
    const { bad, n } = await inkCentred(page, page.locator(frames), axes)
    expect(bad, `${what} ${frames}`).toEqual([])
    expect(n).toBeGreaterThan(0)
  }
}
/** And the rows of the sheet that is up, measured once it is there (ink-nudge.ts, read lazily). */
async function rowsCentred(page: Page, what: string) {
  await page.waitForTimeout(400)
  const { bad, n } = await inkCentred(page, page.locator('.rdr-rows .rdr-row'), 'y')
  expect(bad, what).toEqual([])
  expect(n).toBeGreaterThan(0)
}
/** The recitation has moved the page to its ayah, from where it stood (`from`), and it has come to rest; the bars are
 *  where they were. They went with it, from under the finger that had pressed «استمع», where the recording came late or
 *  the phone was slow. (Its having moved is asked first: at rest too it stands still.) */
async function followed(page: Page, what: string, from = 0) {
  await expect(page.locator('.ayah.is-reciting'), what).toHaveCount(1)
  await expect.poll(() => scrollTop(page), { message: `${what}: the page moved` }).toBeGreaterThan(from + 12)
  await expect
    .poll(async () => {
      const y = await scrollTop(page)
      await page.waitForTimeout(400)
      return (await scrollTop(page)) - y
    })
    .toBe(0)
  expect(await hidden(page), `${what}: the bars`).toBe(false)
}
/** The bars' words whole: none cut, none broken over two lines, no control on another. */
async function barsWhole(page: Page, what: string) {
  expect(await tight(page, '.rdr-top, .rdr-foot'), what).toEqual([])
  const cut = await page.locator('.rdr-title h1, .rdr-title p, .rdr-who b, .rdr-who span').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
  expect(cut, what).toEqual([])
  expect(await broken(page, '.rdr-title, .rdr-who'), what).toEqual([])
}
const twice = (page: Page) => page.evaluate(() => void (document.documentElement.style.fontSize = '200%')).then(() => page.waitForTimeout(400))
/** Another page as the recitation's end, a widget or an alert opens it: the address changes, the page is not loaded again. */
const fromOutside = (page: Page, url: string) =>
  page.evaluate((u) => {
    history.pushState(null, '', u)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, url)
/** The ayah's panel opened from its marker with the keyboard and closed by its «×», then by Escape: the marker has the focus again;
 *  and no ring is drawn on it for a finger. */
async function focusComesBack(page: Page) {
  await open(page, '/quran/2')
  const marker = page.locator('#a-3 .ayah-num')
  for (const by of ['×', 'Escape'] as const) {
    await marker.focus()
    await page.keyboard.press('Enter')
    const sheet = page.locator('dialog.sheet[open]')
    await expect(sheet).toBeVisible()
    if (by === '×') await sheet.locator('.sheet-head .icon-btn').click()
    else await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(marker, by).toBeFocused()
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await marker.click()
  await page.locator('dialog.sheet[open] .sheet-head .icon-btn').click()
  await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  expect(await marker.evaluate((e) => getComputedStyle(e).outlineStyle), 'no ring after a press').toBe('none')
}

test.describe('the top bar', () => {
  test('the sura, and the juz and page of the ayah at the top, following the scroll; the app’s own header and bar are not here', async ({ page }) => {
    await open(page, '/quran/2')
    await expect(top(page).locator('h1')).toHaveText('البقرة')
    await expect(at(page)).toHaveText('الجزء ١، صفحة ٢') // (a dot beside a number reads as a zero in these numerals)
    await expect(page.locator('.topbar')).toHaveCount(0)
    await expect(page.locator('.v2-nav')).toHaveCount(0)
    const juzOf = (a: number) => (a < 142 ? 1 : a < 253 ? 2 : 3)
    for (const px of [900, 2600, 9000, 9000]) {
      await readOn(page, px)
      await readOn(page, -60) // the bars are back
      const seen = await firstUnder(page)
      const pageNo = await page.locator(`#a-${seen!.aya}`).evaluate((el) => el.closest('section')!.getAttribute('aria-label')!)
      // the ayah that begins at the top, or the one going on over it (its page then the same or the one before)
      const said = (await at(page).innerText()).replace(/\s+/g, ' ')
      const prev = await page.locator(`#a-${seen!.aya - 1}`).evaluate((el) => el.closest('section')!.getAttribute('aria-label')!)
      const n = (s: string) => /[٠-٩]+$/.exec(s.trim())![0]
      expect([n(pageNo), n(prev)], `ayah ${seen!.aya}`).toContain(n(said))
      expect(said).toContain(`الجزء ${ar(juzOf(seen!.aya - 1))}`)
    }
  })
  test('back to the Quran’s index, search to its search; both have the app’s header and its bar', async ({ page }) => {
    await open(page, '/quran/2')
    await top(page).getByTestId('reading-search').click()
    await expect(page).toHaveURL(/\/quran\/search/)
    await expect(page.locator('.topbar')).toBeVisible()
    await page.goBack()
    await top(page).getByTestId('reading-back').click()
    await expect(page).toHaveURL(/\/quran(\?|$)/)
    await expect(page.locator('.v2-nav')).toBeVisible()
  })
  test('a sura that did not come: it says so under the bar, with «أعد المحاولة» and the way back', async ({ page }) => {
    await open(page, '/quran/2')
    await page.route(/\/api\/sura\/\d{1,3}(\?|$)/, (r) => r.abort())
    await page.goto('/quran/36?lang=ar')
    const said = page.locator('.reader-state [role=alert]')
    await expect(said).toBeVisible()
    await expect(page.locator('.reader-state .btn')).toBeVisible()
    await expect(top(page).locator('h1')).toHaveText('سورة ٣٦') // its name came with the sura
    await expect(page.getByTestId('reading-options')).toBeDisabled()
    const gap = await said.evaluate((e) => e.getBoundingClientRect().top - document.querySelector('.rdr-top')!.getBoundingClientRect().bottom)
    expect(gap).toBeGreaterThanOrEqual(0)
    await shot(page, 'failed-ar')
    await top(page).getByTestId('reading-back').click()
    await expect(page).toHaveURL(/\/quran(\?|$)/)
  })
  test('each control has its name, in English too', async ({ page }) => {
    await open(page, '/quran/2', { lang: 'en' })
    await expect(at(page)).toHaveText('Juz 1page 2') // the app's own words («page {n}»), with a dot drawn between them
    for (const id of ['reading-back', 'reading-search', 'reading-options']) expect((await page.getByTestId(id).getAttribute('aria-label'))?.trim(), id).toBeTruthy()
    for (const b of await player(page).getByRole('button').all()) expect((await b.getAttribute('aria-label'))?.trim()).toBeTruthy()
  })
})

test.describe('the first ayah shows without scrolling', () => {
  for (const [name, size] of Object.entries(SIZES))
    for (const lang of LANGS)
      test(`${name} ${size.join('×')} ${lang}`, async ({ page }) => {
        await open(page, '/quran/2', { lang, size })
        await expect(page.locator('.sura-head-art')).toBeVisible() // the ornamented head stays
        await firstAyahWhole(page)
        await noSideScroll(page)
        expect(await tight(page, '.rdr-top, .rdr-foot')).toEqual([])
        await shot(page, `open-${name}-${lang}-day`)
        await page.clock.setFixedTime(new Date(`2026-12-24T${NIGHT}:00+03:00`))
        await go(page, `/quran/2?lang=${lang}`)
        await expect(page.locator('.sura')).toHaveAttribute('data-light', 'night')
        await skyPainted(page)
        await shot(page, `open-${name}-${lang}-night`)
      })
})

test.describe('the player', () => {
  test('from the ayah at the top of the screen; pause, resume, stop; the ayah lit', async ({ page }) => {
    await open(page, '/quran/2')
    await expect(line(page)).toHaveText('من الآية ١')
    await readOn(page, 700)
    await readOn(page, -60)
    const from = /[٠-٩]+/.exec(await line(page).innerText())![0]
    expect(from).not.toBe('١')
    const main = player(page).locator('.listen-main')
    const { listen, pause, resume } = RECITATION.ar // the button's own words, as the app has them
    await expect(main).toHaveAccessibleName(listen)
    await expect(main).toHaveAccessibleDescription(`من الآية ${from}`)
    // every ayah lit from the press on: the one it names is the first, never the one before it for a frame
    await page.evaluate(() => {
      const seen: string[] = ((window as unknown as { __lit: string[] }).__lit = [])
      new MutationObserver((ms) => {
        for (const m of ms) {
          const el = m.target as HTMLElement
          if (el.classList.contains('is-reciting') && seen.at(-1) !== el.dataset.aya) seen.push(el.dataset.aya ?? '')
        }
      }).observe(document.querySelector('.sura')!, { subtree: true, attributes: true, attributeFilter: ['class'] })
    })
    await main.click()
    await expect(main).toHaveAccessibleName(pause)
    const lit = page.locator('.ayah.is-reciting')
    await expect(lit).toHaveCount(1)
    expect(ar(Number(await lit.getAttribute('data-aya')))).toBe(from)
    await page.waitForTimeout(600)
    expect((await page.evaluate(() => (window as unknown as { __lit: string[] }).__lit)).map((n) => ar(Number(n)))).toEqual([from])
    await expect(line(page)).toHaveText(`الآية ${from} من ٢٨٦`)
    await shot(page, 'player-on-ar')
    expect(await tight(page, '.rdr-top, .rdr-foot')).toEqual([])
    await main.click()
    await expect(main).toHaveAccessibleName(resume)
    await player(page).locator('.listen-stop').click()
    await expect(page.locator('.ayah.is-reciting')).toHaveCount(0)
    await expect(main).toHaveAccessibleName(listen)
  })
  test('the bookmark marks the ayah at the top, and is taken off; «محفوظاتي» has it', async ({ page }) => {
    await open(page, '/quran/2')
    const mark = page.getByTestId('reading-bookmark')
    await expect(mark).toHaveAttribute('aria-pressed', 'false')
    await mark.click()
    await expect(mark).toHaveAttribute('aria-pressed', 'true')
    await go(page, '/quran/2?lang=ar')
    await expect(mark).toHaveAttribute('aria-pressed', 'true')
    await mark.click()
    await expect(mark).toHaveAttribute('aria-pressed', 'false')
  })
  test('the font from the player, as from «…»', async ({ page }) => {
    await open(page, '/quran/2')
    await page.getByTestId('reading-font').click()
    await expect(page.getByTestId('reader-display')).toBeVisible()
  })
  test('offline: it says why and is not pressed; the text stays; the app’s line under the bar, never at the clock', async ({ page }) => {
    for (const [at, name] of [[NOON, 'day'], [NIGHT, 'night']] as const) {
      await open(page, '/quran/112', { at })
      const main = player(page).locator('.listen-main')
      await expect(main).toBeEnabled()
      await expect(page.locator('.banner')).toHaveCount(0)
      await connect(page, false)
      await expect(main).toBeDisabled()
      await expect(line(page)).toHaveText('التلاوة تحتاج اتصالًا')
      await expect(page.locator('.banner')).toHaveCount(1)
      await expect(top(page).locator('.banner')).toHaveText('أنت غير متصل بالإنترنت')
      const y = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        return { title: box('.rdr-title').bottom, line: box('.rdr-top .banner').top, under: box('.rdr-top .banner').bottom, head: box('.sura-head-art').top }
      })
      expect(y.line).toBeGreaterThanOrEqual(y.title)
      expect(y.head).toBeGreaterThanOrEqual(y.under)
      await expect.poll(async () => (await inkCentred(page, top(page).locator('.banner'), 'y')).bad).toEqual([]) // once ink-nudge.ts is read
      await shot(page, `offline-${name}`)
      await connect(page, true)
      await expect(main).toBeEnabled()
      await expect(page.locator('.banner')).toHaveCount(0)
    }
  })
  test('the connection goes and comes while the page is read: the text stays where it is, the bars as they were', async ({ page }) => {
    await open(page, '/quran/2')
    const where = () => page.locator('#a-14').evaluate((e) => Math.round(e.getClientRects()[0].top))
    for (const bars of ['off', 'on'] as const) {
      await readOn(page, bars === 'off' ? 700 : -60)
      await expect(page.locator('#main')).toHaveAttribute('data-bars', bars)
      const before = await where()
      await connect(page, false)
      expect(Math.abs((await where()) - before), `${bars}, gone`).toBeLessThanOrEqual(1)
      await connect(page, true)
      expect(Math.abs((await where()) - before), `${bars}, back`).toBeLessThanOrEqual(1)
      await expect(page.locator('#main')).toHaveAttribute('data-bars', bars)
    }
  })
  test('on the narrowest phone while it plays: every word whole, nothing on nothing', async ({ page }) => {
    for (const lang of LANGS) {
      await open(page, '/quran/2', { lang, size: SIZES.narrow })
      await player(page).locator('.listen-main').click()
      await expect(player(page).locator('.listen-stop')).toBeVisible()
      await followed(page, lang)
      await barsWhole(page, lang)
      await shot(page, `player-on-narrow-${lang}`)
      await player(page).locator('.listen-stop').click()
    }
  })
})

test.describe('«…»', () => {
  test('one row to an option with its present value; each opens what it always opened', async ({ page }) => {
    await open(page, '/quran/2')
    let sheet = await openOptions(page)
    const rows = await sheet.locator('.rdr-row').evaluateAll((els) => els.map((e) => [e.querySelector('.rdr-row-label')!.textContent, e.querySelector('.rdr-row-value')?.textContent ?? '']))
    expect(rows.map((r) => r[0])).toEqual(['القارئ', 'طريقة القراءة', 'المصاحف', 'القراءات', 'الخط والحجم', 'تكرار الآيات', 'السورة على جهازك', 'من أول السورة', 'عن هذه الطبعة والتلاوة'])
    const value = Object.fromEntries(rows)
    expect(value['القارئ']).toBeTruthy()
    expect(value['طريقة القراءة']).toBe('صفحة')
    expect(value['المصاحف']).toBeTruthy()
    expect(value['القراءات']).toContain('حفص')
    expect(value['الخط والحجم']).toMatch(/١٠٠/)
    expect(value['تكرار الآيات']).toBeTruthy()
    // the download with its size, in the row itself
    await expect(sheet.getByTestId('sura-download')).toContainText(/[٠-٩]/)
    await shot(page, 'options-ar-day')
    await closeSheet(page)

    // the reciter: another chosen is the row's value and the player's name
    await openRow(page, 'reciter')
    const other = page.locator('dialog[open] [aria-pressed="false"], dialog[open] [role=radio][aria-checked="false"]').first()
    await other.click()
    await page.keyboard.press('Escape')
    sheet = await openOptions(page)
    const now = await sheet.getByTestId('open-reciter').locator('.rdr-row-value').innerText()
    expect(now).not.toBe(value['القارئ'])
    await closeSheet(page)
    await expect(player(page).locator('b')).toHaveText(now)

    // the mushafs and the readings, both a row
    await openRow(page, 'masahif')
    await expect(page.getByTestId('text-mode')).toBeVisible()
    await closeSheet(page)
    await openRow(page, 'qiraat')
    await expect(page.getByTestId('qiraat-sheet')).toBeVisible()
    await closeSheet(page)
    // the font and size: the size chosen is the row's value
    await openRow(page, 'display')
    await page.getByTestId('reader-display').locator('.rdd-step').nth(1).click()
    await closeSheet(page)
    sheet = await openOptions(page)
    await expect(sheet.getByTestId('open-display').locator('.rdr-row-value')).not.toHaveText(value['الخط والحجم'])
    await closeSheet(page)
    // the repeat and the rest of «خيارات التلاوة»
    await openRow(page, 'repeat')
    await expect(page.getByTestId('now-playing')).toBeVisible()
    await closeSheet(page)
  })
  test('the way of reading: the page and the ayat, at the same ayah; the transliteration a switch in «آيات» alone', async ({ page }) => {
    await page.route('**/api/qf/translit/2', (r) => r.fulfill({ json: { sura: 2, ayat: { 1: 'Alif-lam-meem', 2: 'Thalika' } } }))
    await open(page, '/quran/2')
    await readOn(page, 1500)
    await readOn(page, -60)
    const from = await line(page).innerText()
    await chooseMode(page, 'ayah')
    await expect(page.locator('.ayah-list')).toBeVisible()
    await expect(line(page)).toHaveText(from)
    const sheet = await openOptions(page)
    await expect(sheet.getByTestId('open-mode').locator('.rdr-row-value')).toHaveText(WORDS.modeAyah) // as the app has it: «آية آية» since the names were made one
    const sw = sheet.getByTestId('translit-toggle')
    await expect(sw).not.toBeChecked()
    await sw.check()
    await expect(sw).toBeChecked()
    await shot(page, 'options-ayat-ar')
    await closeSheet(page)
    expect((await stored(page, 'imuslim.reader.v1')).translit).toBe(true)
    await chooseMode(page, 'mushaf')
    await expect(page.locator('.mushaf')).toBeVisible()
    await expect(line(page)).toHaveText(from)
  })
  test('another riwaya: its own name in the bar, no recitation of Hafs’s over it, every other row', async ({ page }) => {
    await open(page, '/quran/2')
    await openRow(page, 'qiraat')
    await page.getByTestId('qiraa-warsh').click()
    await expect(page.locator('.mushaf[data-mushaf=warsh]')).toBeVisible()
    await expect(at(page)).toContainText('ورش')
    await expect(player(page)).toHaveCount(0)
    await expect(page.getByTestId('mushaf-source')).toContainText('رواية ورش عن نافع المدني')
    await shot(page, 'warsh-ar')
    const sheet = await openOptions(page)
    await expect(sheet.locator('.rdr-row-label')).toHaveText(['طريقة القراءة', 'المصاحف', 'القراءات', 'الخط والحجم', 'من أول السورة', 'عن هذه الطبعة والتلاوة'])
  })
  test('in the four languages, day and night', async ({ page }) => {
    for (const lang of LANGS) {
      await open(page, '/quran/2', { lang, at: lang === 'en' || lang === 'fr' ? NIGHT : NOON })
      const sheet = await openOptions(page)
      for (const l of await sheet.locator('.rdr-row-label').allInnerTexts()) expect(l.trim(), lang).not.toBe('')
      await shot(page, `options-${lang}`)
      await sheet.getByTestId('open-about').click()
      await expect(page.getByTestId('about-reading')).toBeVisible()
      await shot(page, `about-${lang}`)
      await closeSheet(page)
    }
  })
})

test.describe('the sources', () => {
  test('about this edition and recitation: the text’s line and the recitation’s, linked', async ({ page }) => {
    await open(page, '/quran/2')
    await openRow(page, 'about')
    const about = page.getByTestId('about-reading')
    await expect(about).toContainText('رواية حفص عن عاصم الكوفي')
    await expect(about).toContainText('مجمع الملك فهد لطباعة المصحف الشريف')
    await expect(about.locator('.listen-credit a')).toHaveAttribute('href', 'https://www.mp3quran.net')
  })
  test('the text’s source stays on the page, small, after the ayat; nothing between the head and the first ayah', async ({ page }) => {
    await open(page, '/quran/112')
    const src = page.getByTestId('mushaf-source')
    await expect(src).toHaveText('رواية حفص عن عاصم الكوفي، الخط الحاسوبي للمجمع، الإصدار ٣٫٠، مجمع الملك فهد لطباعة المصحف الشريف')
    const order = await page.evaluate(() => {
      const y = (s: string) => document.querySelector(s)!.getBoundingClientRect().top
      return y('.sura-head') < y('.sura-meta') && y('.sura-meta') < y('.basmala') && y('.basmala') < y('#a-1') && y('#a-4') < y('[data-testid=mushaf-source]')
    })
    expect(order).toBe(true)
    expect(await page.locator('.sura :is(button, a):not(.ayah-num)').count()).toBe(0)
  })
  test('the meaning’s translator stays above the ayat in «آيات»', async ({ page }) => {
    await open(page, '/quran/112', { lang: 'en' })
    await expect(page.locator('.ayah-list-label')).toContainText('Sahih International')
  })
})

test.describe('the bars', () => {
  test('away on reading down; back on scrolling up, and on a tap on the paper; a tap on an ayah is its panel', async ({ page }) => {
    await open(page, '/quran/2')
    expect(await hidden(page)).toBe(false)
    await readOn(page, 500)
    expect(await hidden(page)).toBe(true)
    await expect(top(page)).toHaveClass(/is-hidden/)
    await expect(player(page)).toHaveClass(/is-hidden/)
    await page.waitForTimeout(1300)
    expect(await hidden(page), 'reading is pauses: they stay away').toBe(true)
    await shot(page, 'bars-away-ar')
    await readOn(page, -80)
    expect(await hidden(page)).toBe(false)
    await readOn(page, 300)
    expect(await hidden(page)).toBe(true)
    // the paper: beside the ayat, at the column's edge
    await page.touchscreen.tap(6, 400)
    expect(await hidden(page)).toBe(false)
    await page.touchscreen.tap(6, 400)
    expect(await hidden(page)).toBe(true)
    // an ayah: its panel, and the bars as they were
    const aya = await firstUnder(page)
    await page.locator(`#a-${aya!.aya} .ayah-num`).tap()
    await expect(page.locator('dialog.sheet[open] .rd-ayah-box')).toBeVisible()
    expect(await hidden(page)).toBe(true)
  })
  test('never out of the keyboard’s reach, nor a screen reader’s', async ({ page }) => {
    await open(page, '/quran/2')
    await readOn(page, 500)
    expect(await hidden(page)).toBe(true)
    // still in the accessibility tree while away
    await expect(page.getByRole('button', { name: RECITATION.ar.listen, exact: true })).toHaveCount(1)
    await page.getByTestId('reading-options').focus()
    expect(await hidden(page)).toBe(false)
    await readOn(page, 300)
    await player(page).locator('.listen-main').focus()
    expect(await hidden(page)).toBe(false)
  })
  test('«reduce motion»: gone and back with nothing moving', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, '/quran/2')
    await readOn(page, 500)
    expect(await hidden(page)).toBe(true)
    expect(await top(page).evaluate((e) => [getComputedStyle(e).transitionDuration, getComputedStyle(e).transform, getComputedStyle(e).opacity])).toEqual(['0s', 'none', '0'])
  })
  test('nothing else hides or comes: the recitation’s own following keeps them', async ({ page }) => {
    await open(page, '/quran/2/60')
    await closeSheet(page)
    await player(page).locator('.listen-main').click()
    await page.waitForTimeout(1500)
    expect(await hidden(page)).toBe(false)
  })
  test('nor when its recording is long in coming: the player stays under the finger that pressed it; the reader’s own scroll is still the reader’s', async ({ page }) => {
    await open(page, '/quran/2', { size: SIZES.narrow })
    await page.route(/cdn\.mp3quran\.net/, async (r) => {
      await new Promise((ok) => setTimeout(ok, 2500)) // a slow connection
      await r.fallback().catch(() => undefined) // (the page may be gone by then)
    })
    const main = player(page).locator('.listen-main')
    expect(await scrollTop(page)).toBe(0)
    await main.click()
    await expect(main).toHaveAttribute('aria-busy', 'true')
    await expect(page.locator('.ayah.is-reciting')).toHaveCount(0)
    await expect(page.locator('.ayah.is-reciting')).toHaveCount(1, { timeout: 15_000 })
    await followed(page, 'the first ayah')
    const at = await scrollTop(page)
    await expect(page.locator('#a-3.is-reciting')).toHaveCount(1, { timeout: 15_000 })
    await followed(page, 'a later one', at)
    await shot(page, 'player-on-late')
    await readOn(page, 300)
    expect(await hidden(page)).toBe(true)
  })
})

test.describe('the last place', () => {
  test('a sura left by scrolling opens there again; another sura at its own; from another page and after a reload', async ({ page }) => {
    await open(page, '/quran/2')
    await readOn(page, 3000)
    await page.waitForTimeout(1500) // at rest
    const aya = (await stored(page, 'imuslim.reader.v1')).last.aya as number
    expect(aya).toBeGreaterThan(5)
    await go(page, '/quran/18?lang=ar')
    expect(await scrollTop(page)).toBe(0)
    await go(page, '/quran/2?lang=ar')
    await expect(line(page)).toHaveText(`من الآية ${ar(aya)}`)
    const seen = await firstUnder(page)
    expect(seen!.aya).toBe(aya)
    expect(seen!.top, 'at the top, under the bar').toBeLessThan(60)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await shot(page, 'last-place-ar')
    // from the index, «تابع من حيث وقفت» opens the same with no panel over it
    await top(page).getByTestId('reading-back').click()
    await page.locator('.continue-card, [data-testid="lbi-last"] a').click()
    await expect(line(page)).toHaveText(`من الآية ${ar(aya)}`)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  })
  test('written sparingly: nothing while it scrolls, once at rest, and on leaving at once', async ({ page }) => {
    await open(page, '/quran/2')
    await page.evaluate(() => {
      const w = window as unknown as { writes: number }
      w.writes = 0
      const set = Storage.prototype.setItem
      Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
        if (k === 'muslim.reader.places.v1') w.writes++
        return set.call(this, k, v)
      }
    })
    const writes = () => page.evaluate(() => (window as unknown as { writes: number }).writes)
    await readOn(page, 2400)
    expect(await writes()).toBe(0)
    await page.waitForTimeout(1500)
    expect(await writes()).toBe(1)
    await readOn(page, 1200)
    await top(page).getByTestId('reading-back').click({ force: true }).catch(() => undefined)
    if (!/\/quran(\?|$)/.test(page.url())) {
      await readOn(page, -60)
      await top(page).getByTestId('reading-back').click()
    }
    expect(await writes()).toBe(2)
  })
  test('a link with an ayah wins, in the middle of the screen with its panel; then it is the place', async ({ page }) => {
    await open(page, '/quran/2', { store: { 'imuslim.reader.v1': { last: { sura: 2, aya: 30 } } } })
    await expect(line(page)).toHaveText('من الآية ٣٠')
    await go(page, '/quran/2/255?lang=ar')
    await expect(page.locator('dialog.sheet[open] .rd-ayah-box')).toBeVisible()
    await closeSheet(page)
    const mid = await page.locator('#a-255').evaluate((e) => {
      const r = e.getBoundingClientRect()
      return Math.abs((r.top + r.bottom) / 2 - innerHeight / 2)
    })
    expect(mid).toBeLessThan(120)
    await go(page, '/quran/2?lang=ar')
    await expect(line(page)).toHaveText('من الآية ٢٥٥')
  })
  test('«من أول السورة» is in «…»; a sura read to its end begins again', async ({ page }) => {
    await open(page, '/quran/2', { store: { 'imuslim.reader.v1': { last: { sura: 2, aya: 100 } } } })
    expect(await scrollTop(page)).toBeGreaterThan(1000)
    await openRow(page, 'start')
    await expect.poll(() => scrollTop(page)).toBe(0)
    await expect(line(page)).toHaveText('من الآية ١')
    await go(page, '/quran/2?lang=ar')
    expect(await scrollTop(page)).toBe(0)
    await go(page, '/quran/36?lang=ar')
    await page.locator('#main').evaluate((e) => (e.scrollTop = e.scrollHeight))
    await page.waitForTimeout(1600)
    await go(page, '/quran/36?lang=ar')
    expect(await scrollTop(page)).toBe(0)
  })
})

test.describe('the look', () => {
  test('every line of the page begins at its margin, those with an ayah’s end in them too', async ({ page }) => linesAtTheMargin(page))
  test('centred by the ink: the bar, the player, the options’ rows (ar, en, ur, fr)', async ({ page }) => {
    test.setTimeout(240_000)
    for (const lang of LANGS) {
      await open(page, '/quran/2', { lang })
      await barsCentred(page, lang)
      await openOptions(page)
      await rowsCentred(page, `${lang} rows`)
      await closeSheet(page)
      await openRow(page, 'mode')
      await rowsCentred(page, `${lang} the way of reading`)
      await shot(page, `mode-${lang}`)
      await closeSheet(page)
    }
  })
  test('the bar’s two lines, whatever hangs under the lower one: a riwaya’s name, a sura that did not come', async ({ page }) => {
    test.setTimeout(150_000) // the ink is read from two shots a time, as in the test above
    for (const lang of ['ar', 'en'] as const) {
      await open(page, '/quran/2', { lang, store: { 'imuslim.reader.v1': { mode: 'mushaf' } } })
      await openRow(page, 'qiraat')
      await page.getByTestId('qiraa-warsh').click()
      await expect(page.locator('.rdr-title bdi')).toBeVisible()
      await titleCentred(page, `${lang}, Warsh`)
      await shot(page, `title-warsh-${lang}`)
      await open(page, '/quran/2', { lang })
      await page.route(/\/api\/sura\/\d{1,3}(\?|$)/, (r) => r.abort())
      await page.goto(`/quran/36?lang=${lang}`)
      await expect(page.locator('.rdr-title h1.is-num')).toBeVisible()
      await titleCentred(page, `${lang}, not come`)
      await shot(page, `title-failed-${lang}`)
    }
  })
  test('the ground behind the clock never changes: at rest, after 300 and after 800 px, day and night', async ({ page }) => {
    for (const at of [NOON, '17:20', NIGHT]) {
      await open(page, '/quran/2', { at })
      if (at === NIGHT) await skyPainted(page)
      await stillTop(page, at)
      await shot(page, `scrolled-${at.replace(':', '')}`)
      await readOn(page, -60)
      await shot(page, `scrolled-${at.replace(':', '')}-bars`)
    }
  })
  test('«آيات» by day and by night, and at a larger text; the tajweed’s colours keep their paper', async ({ page }) => {
    for (const lang of ['ar', 'en', 'ur', 'fr'] as const) {
      await open(page, '/quran/2', { lang, at: lang === 'ur' || lang === 'ar' ? NIGHT : NOON, store: { 'imuslim.reader.v1': { mode: 'ayah' } } })
      await noSideScroll(page)
      await shot(page, `ayat-${lang}`)
    }
    await open(page, '/quran/2', { at: NIGHT, store: { 'imuslim.reader.v1': { mode: 'mushaf', tajweed: true } } })
    await expect(page.locator('.sura')).toHaveAttribute('data-light', 'dhuhr')
    await shot(page, 'tajweed-night')
    for (const lang of ['ar', 'fr'] as const) {
      await open(page, '/quran/2', { lang, size: SIZES.se })
      await twice(page)
      await noSideScroll(page)
      await barsWhole(page, lang)
      await shot(page, `large-text-${lang}`)
    }
  })
})

// The iPhone draws with WebKit: its masks, its container rules, its measure of the letters. The same checks once more in
// it, whatever project runs the file (as update-prompt-ink-144.spec.ts does).
/** A slow phone's opening, as the iPhone's simulator had it on 28 December (run 52338277153): the scroll that brings the last place is told 0.6 to
 *  3.3 s late, and the text over the ayah grows shorter by 211 px as its font comes in, most often before the telling. Here the telling waits for
 *  0.7 s, and the sura's head gives up that much just before the reader hears it, or 0.6 s after (sooner than the place at rest is written).
 *  `anchored`: the browser moves the column with the text by itself, as Android's does; the iPhone's web view does not. */
const slowOpening = (page: Page, font: 'first' | 'after', anchored = false) =>
  page.addInitScript(
    ([font, anchored]) => {
      const css = new CSSStyleSheet()
      const base = anchored ? '#main { }' : '#main { overflow-anchor: none !important }'
      css.replaceSync(`${base} .sura-head { margin-bottom: 211px !important }`)
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, css]
      const into = Element.prototype.scrollIntoView
      let once = false
      Element.prototype.scrollIntoView = function (this: Element, a?: boolean | ScrollIntoViewOptions) {
        into.call(this, a)
        if (once) return
        once = true
        ;(window as unknown as { __put: number }).__put = document.getElementById('main')!.scrollTop
        const t = performance.now()
        while (performance.now() - t < 700);
        // (on the document, on its way down: before the reader's own listener)
        if (font === 'first') document.addEventListener('scroll', () => css.replaceSync(base), { capture: true, once: true })
        else setTimeout(() => css.replaceSync(base), 600)
      }
    },
    [font, anchored] as const,
  )
test.describe('the last place on a slow phone (28 December)', () => {
  const cases = [
    [18, 22, 'first', false], [18, 22, 'after', false], [18, 60, 'first', false], [2, 142, 'first', false], [2, 142, 'after', false],
    // near the sura's end, and on its last screen: the column is taken back to its new end (the review of 28 December: the place was written as
    // the sura's start)
    [18, 108, 'first', false], [18, 108, 'after', false], [2, 285, 'first', false],
    [18, 60, 'first', true], [18, 60, 'after', true], [2, 142, 'first', true],
  ] as const
  for (const [sura, aya, font, anchored] of cases)
    test(`${sura}:${aya}, its font ${font === 'first' ? 'before' : 'after'} the scroll is told${anchored ? ', the browser keeping the text in place (Android)' : ''}: opened at its ayah and still there; the same at each opening with nothing read`, async ({ page }) => {
      await slowOpening(page, font, anchored)
      await open(page, `/quran/${sura}`, { store: { 'imuslim.reader.v1': { last: { sura, aya } } } })
      for (const n of [1, 2]) {
        await page.waitForTimeout(3200) // the head's change, and the place written at rest if it is written
        const seen = await page.evaluate((a) => {
          const main = document.getElementById('main')!
          // where the page brings an ayah to: the column's own padding, which is not the same in the two looks
          const at = main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).scrollPaddingTop)
          return {
            off: document.getElementById(`a-${a}`)!.getClientRects()[0].top - at,
            left: main.scrollHeight - main.clientHeight - main.scrollTop,
            back: (window as unknown as { __put: number }).__put - (main.scrollHeight - main.clientHeight),
            moved: !document.adoptedStyleSheets.some((s) => [...s.cssRules].some((r) => r.cssText.includes('211px'))),
          }
        }, aya)
        expect(seen.moved, 'the head gave up its room').toBe(true)
        // the case is what it says: the column stood past its new end, and was taken back to it
        if (sura === 18 && aya === 108) expect(seen.back, `opening ${n}: taken back from past the end`).toBeGreaterThan(0)
        // (or as near the top as the sura's end lets it: the end at the screen's foot, the ayah on the screen)
        const last = seen.left < 3 && seen.off > 3
        if (!last) {
          expect(Math.abs(seen.off), `opening ${n}: its first line at the top of the text`).toBeLessThan(3)
          await expect(line(page)).toHaveText(`من الآية ${ar(aya)}`)
        }
        expect((await stored(page, 'imuslim.reader.v1')).last, `opening ${n}: the place kept`).toMatchObject({ sura, aya })
        // (the sura's own place too, which a last screen may write as its start)
        const own = (await stored(page, 'muslim.reader.places.v1'))?.[sura]?.[0]
        expect(own === undefined || own === aya, `opening ${n}: the sura's own place, ${JSON.stringify(own)}`).toBe(true)
        if (n === 1) await go(page, `/quran/${sura}?lang=ar`)
      }
      // and the reader's own scroll is the reader's still: on, or back where the sura ends here
      const back = aya >= (sura === 2 ? 280 : 100)
      await readOn(page, back ? -1500 : 900)
      await page.waitForTimeout(1500)
      const now = (await stored(page, 'imuslim.reader.v1')).last.aya as number
      expect(back ? aya - now : now - aya, `read ${back ? 'back' : 'on'} from ${aya}, to ${now}`).toBeGreaterThan(0)
    })
})

test.describe('from one sura to another, and away (the independent review of 25 December)', () => {
  test('a sura opened straight from another: at its own place, never at the other’s ayah', async ({ page }) => {
    await open(page, '/quran/2/142')
    await closeSheet(page)
    await fromOutside(page, '/quran/3?lang=ar')
    await expect(top(page).locator('h1')).toHaveText('آل عمران')
    await page.waitForTimeout(500)
    expect(await scrollTop(page)).toBe(0)
    await expect(line(page)).toHaveText('من الآية ١')
  })
  test('the page changed from outside while the sura is read, on a slow phone: its place is kept', async ({ page }) => {
    await open(page, '/quran/2')
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
    await readOn(page, 6000)
    await page.waitForTimeout(1800)
    const kept = (await stored(page, 'imuslim.reader.v1')).last.aya as number
    expect(kept).toBeGreaterThan(10)
    await fromOutside(page, '/today/times?lang=ar')
    await page.waitForTimeout(1500)
    expect((await stored(page, 'imuslim.reader.v1')).last).toEqual({ sura: 2, aya: kept })
  })
  test('the recitation goes on to the next sura: a page where another is read stays, its own follows', async ({ page }) => {
    await open(page, '/quran/18')
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('recitation-next-sura', { detail: { sura: 2 } })))
    await page.waitForTimeout(300)
    expect(new URL(page.url()).pathname).toBe('/quran/18')
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('recitation-next-sura', { detail: { sura: 19 } })))
    await expect(top(page).locator('h1')).toHaveText('مريم')
  })
  test('a page of the mushaf where no print is on the phone: its first ayah at the top of the text, and no panel over it', async ({ page }) => {
    await open(page, '/quran/2')
    await fromOutside(page, '/quran/page/78?lang=ar')
    await expect(top(page).locator('h1')).toHaveText('النساء')
    await page.waitForTimeout(600)
    expect((await firstUnder(page))!.aya).toBe(7)
    await expect(line(page)).toHaveText('من الآية ٧')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await shot(page, 'page-as-text-ar')
  })
  test('a word found by the search opens at its own ayah there, not at the first of its page', async ({ page }) => {
    test.skip(!fs.existsSync(path.resolve(import.meta.dirname, '../public/uthmani/hafs.json')), 'needs the Complex’s words (npm run build makes them)')
    await open(page, '/quran/2')
    await fromOutside(page, '/quran/search?lang=ar')
    await page.getByTestId('quran-search').fill('المقتسمين')
    await page.locator('.ms-result').first().click()
    await expect(page.locator('dialog[open]')).toContainText('الحجر')
    expect(new URL(page.url()).pathname).toBe('/quran/15/90')
  })
  // what WebView 74 and iOS 15.0–15.3 do not read is taken away: the container's rules and `anywhere`
  test('a long name beside the buttons at the largest text: broken inside, never under them', async ({ page }) => {
    await open(page, '/quran/2', { lang: 'en', size: [360, 640] })
    await twice(page)
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('.rdr-foot{container:none!important}.rdr-who{overflow-wrap:normal!important}')
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
    })
    const out = await page.locator('.rdr-who').evaluate((el) => {
      const box = el.getBoundingClientRect()
      const r = document.createRange()
      r.selectNodeContents(el)
      return [...r.getClientRects()].filter((x) => x.width > 0 && (x.left < box.left - 1 || x.right > box.right + 1)).length
    })
    expect(out).toBe(0)
  })
  test('the focus after the ayah’s panel is closed: on the ayah it was opened from', async ({ page }) => focusComesBack(page))
  test('the phone turned while a sura is read: the same ayah at the top (Android; the iPhone does not turn)', async ({ page }) => {
    await open(page, '/quran/2', { size: [390, 844] })
    await readOn(page, 6000)
    const was = (await firstUnder(page))!.aya
    await page.setViewportSize({ width: 844, height: 390 })
    await page.waitForTimeout(800)
    expect(Math.abs((await firstUnder(page))!.aya - was)).toBeLessThanOrEqual(1)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(800)
    expect(Math.abs((await firstUnder(page))!.aya - was)).toBeLessThanOrEqual(1)
  })
  // past the middle the wider text ends before the place the page stood at, and the browser takes the page back to its new end
  test('the phone turned late in a long sura: the same ayah there too, and it is the place kept', async ({ page }) => {
    await open(page, '/quran/2', { size: [390, 844] })
    await readOn(page, await page.locator('#main').evaluate((el) => (el.scrollHeight - el.clientHeight) * 0.86))
    const was = (await firstUnder(page))!.aya
    expect(was, 'late in the sura').toBeGreaterThan(200)
    for (const size of [{ width: 844, height: 390 }, { width: 390, height: 844 }]) {
      await page.setViewportSize(size)
      await page.waitForTimeout(800)
      expect(Math.abs((await firstUnder(page))!.aya - was), `${size.width} wide`).toBeLessThanOrEqual(1)
    }
    await page.waitForTimeout(1500)
    await go(page, '/quran/2?lang=ar')
    expect(Math.abs((await firstUnder(page))!.aya - was), 'opened again').toBeLessThanOrEqual(1)
  })
})

test.describe('in WebKit, the iPhone’s engine', () => {
  test.skip(!fs.existsSync(webkit.executablePath()), 'Playwright’s WebKit is not installed here (npx playwright install webkit)')
  test.setTimeout(240_000)
  /** WebKit reads a recording past page.route: here none is asked for, and «playing» is the app's own word for it, a second
   *  and a half after the press, as a recording comes. */
  const noMedia = () => {
    const P = HTMLMediaElement.prototype
    const src = new WeakMap<HTMLMediaElement, string>()
    Object.defineProperty(P, 'src', { configurable: true, get(this: HTMLMediaElement) { return src.get(this) ?? '' }, set(this: HTMLMediaElement, v: string) { src.set(this, String(v)) } })
    P.load = () => undefined
    P.pause = () => undefined
    P.play = () => new Promise((ok) => setTimeout(ok, 1500))
  }
  const inWebKit = (name: string, run: (page: Page) => Promise<void>) =>
    test(name, async ({ baseURL }) => {
      const browser = await webkit.launch({ channel: undefined }) // not the config's Chrome
      try {
        // (`isMobile` is the project's own unless it is said: there the reader's scroll cannot be made, a wheel being refused)
        const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: false, hasTouch: true, bypassCSP: true, serviceWorkers: 'block', locale: 'ar', timezoneId: 'Asia/Riyadh' })
        await ctx.addInitScript(noMedia)
        await run(await ctx.newPage())
      } finally {
        await browser.close()
      }
    })

  inWebKit('the first ayah whole with no scroll, by day and by night, on the three phones', async (page) => {
    for (const [name, size] of Object.entries(SIZES))
      for (const lang of ['ar', 'en'] as const) {
        if (name === 'narrow') continue
        await open(page, '/quran/2', { lang, size, at: lang === 'en' ? NIGHT : NOON })
        await firstAyahWhole(page)
        await noSideScroll(page)
        if (lang === 'en') await skyPainted(page)
        await shot(page, `wk-open-${name}-${lang}-${lang === 'en' ? 'night' : 'day'}`)
      }
  })
  inWebKit('every line of the page begins at its margin, those with an ayah’s end in them too; so does each of another riwaya', linesAtTheMargin)
  inWebKit('the focus after the ayah’s panel is closed: on the ayah it was opened from', focusComesBack)
  // (the number in the sura's text is a button, which a press does not focus here; an ayah's end in a print's page is a span)
  inWebKit('an ayah’s end pressed in a mushaf’s page: no ring round it once its panel is closed; opened by a key, its ring is back', async (page) => {
    test.skip(!fontsHere, 'needs the page fonts and the Complex’s words, outside git')
    await open(page, '/quran/2')
    await routeCdn(page)
    await routeSync(page, 'off')
    expect((await installPrints(page, ['v4'])).map((v) => v.status)).toEqual(['ready'])
    await page.evaluate(() => localStorage.setItem('imuslim.reader.v1', JSON.stringify({ edition: 'v4', mode: 'mushaf' })))
    await page.goto('/quran/page/50?lang=ar')
    const end = page.locator('section.mp[data-page="50"] .mw-end').first()
    const sheet = page.locator('dialog.sheet[open]')
    const ring = () => end.evaluate((e) => getComputedStyle(e).outlineStyle)
    for (const by of ['×', 'Escape'] as const) {
      await end.click({ timeout: 30_000 })
      await expect(sheet).toBeVisible()
      if (by === '×') await sheet.locator('.sheet-head .icon-btn').click()
      else await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(end).toBeFocused()
      expect(await ring(), by).toBe('none')
    }
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await page.keyboard.press('Tab')
    await end.focus()
    await page.keyboard.press('Enter')
    await expect(sheet).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    expect(await ring(), 'a key’s').toBe('solid')
  })
  inWebKit('a line that opens with «۞» begins at its margin too, on the page coloured by the tajweed', async (page) => {
    // the colours' file is made outside git: one letter of each ayah coloured here, and never the first of its line
    const a = Object.fromEntries(Array.from({ length: 286 }, (_, i) => [i + 1, [[1, 1, 2, 0]]]))
    await page.route(/\/qul\/tajweed\/2\.json/, (r) => r.fulfill({ json: { s: 2, a } }))
    for (const size of [SIZES.mini, [390, 844], SIZES.max] as const) {
      await open(page, '/quran/2', { size, store: { 'imuslim.reader.v1': { mode: 'mushaf', tajweed: true } } })
      await expect(page.locator('#a-142 [aria-hidden]').first()).toHaveText('۞') // word by word, the mark the first of its page
      const p = page.locator('.mushaf-text', { has: page.locator('#a-142') })
      await p.evaluate((el) => {
        ;(el as HTMLElement).style.scrollMarginTop = '150px' // clear of the bar
        el.scrollIntoView({ block: 'start' })
      })
      await page.waitForTimeout(400)
      const starts = await lineStarts(page, p)
      expect(starts.length, `${size[0]}`).toBeGreaterThanOrEqual(5)
      expect(Math.max(...starts), `${size[0]}: ${starts.join(' ')}`).toBeLessThanOrEqual(2.5)
      await shot(page, `wk-hizb-tajweed-${size[0]}`)
    }
  })
  inWebKit('the ground behind the clock never changes, day and night; the bars away and back', async (page) => {
    for (const at of [NOON, NIGHT]) {
      await open(page, '/quran/2', { at })
      if (at === NIGHT) await skyPainted(page)
      await stillTop(page, at)
      expect(await hidden(page)).toBe(true)
      await shot(page, `wk-away-${at === NOON ? 'day' : 'night'}`)
      await readOn(page, -60)
      expect(await hidden(page)).toBe(false)
      await shot(page, `wk-back-${at === NOON ? 'day' : 'night'}`)
    }
  })
  // (a test to a language: WebKit takes a minute and a half to measure one, and the four together ran out of a test's time)
  for (const lang of LANGS)
    inWebKit(`centred by the ink: the bar, the player, the options’ rows, the line of «no connection» (${lang})`, async (page) => {
      await open(page, '/quran/2', { lang })
      await barsCentred(page, lang)
      await openOptions(page)
      await rowsCentred(page, `${lang} rows`)
      await shot(page, `wk-options-${lang}`)
      await closeSheet(page)
      await connect(page, false)
      await expect.poll(async () => (await inkCentred(page, top(page).locator('.banner'), 'y')).bad, { message: lang }).toEqual([])
      await shot(page, `wk-offline-${lang}`)
    })
  inWebKit('the player while it plays, on the narrowest phone, and at twice the text: every word whole, nothing on nothing', async (page) => {
    for (const [name, size] of [['narrow', SIZES.narrow], ['se', SIZES.se]] as const)
      for (const lang of LANGS) {
        await open(page, '/quran/2', { lang, size })
        if (name === 'se') await twice(page)
        await player(page).locator('.listen-main').click()
        await expect(player(page).locator('.listen-stop')).toBeVisible()
        await followed(page, `${name} ${lang}`)
        await barsWhole(page, `${name} ${lang}`)
        await shot(page, `wk-player-${name === 'se' ? 'large-text' : name}-${lang}`)
      }
  })
})
