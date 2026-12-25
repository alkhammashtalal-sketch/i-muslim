import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HOME_LOOKS } from '../src/v2/home/sky/look'
import { SUGGESTIONS } from '../src/config/suggestions'
import { ASK_MORE } from '../src/config/suggestions-more'
import { DECOR, scan, type Finding } from './helpers/rules-scan'
import { namesRoute } from './names-stub'

// Talal's review of 16 December 2026, §7 rule 3 (relay/w1/topics/talal-1216-review.md): «لا تلاصق ولا قص», measured on
// the home in every look, at three sizes, at day and at night. Geometry only, at every scroll position:
//   near   two buttons, or two texts of different blocks, less than 8 px apart (8 pt: CSS px are points on the iPhone).
//          A button is measured by what it paints (its box when it has a background, a border or a shadow, else its
//          text and icon), so a 44 px touch area around an icon is not taken for the icon;
//   clip   a text, a button (and what it paints: a card's fold mark) or a picture cut by an ancestor that clips
//          (overflow hidden or clip, contain paint; a scrolling box and an ellipsis are meant), more than 1 px;
//   ink    the letters of a question box higher than the box: its text, its placeholder and every question it may
//          rotate through (SUGGESTIONS and ASK_MORE), with every mark (hamza above and below, madda, shadda, dagger alif,
//          each haraka and tanwin, «الله»), by the font's own metrics (canvas measureText) in the box's line (§6.3:
//          the hamza of «أ» cut into «آ»);
//   edge   a card (a painted box with a radius, a border or a shadow) touching the screen's side, unless it is named
//          full-bleed (data-full-bleed) or is the page's own ornament (DECOR).
// A finding not in spacing-talal1216-known.json (each with its reason) fails the test; SPACING_OUT writes them all.
//   SPACING_LOOKS=mihrab,sky1 SPACING_SIZES=390 SPACING_TIMES=day BASE_URL=http://localhost:<port> \
//     npx playwright test e2e/spacing-talal1216.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.describe.configure({ mode: 'parallel' })

// The three sizes of §7 (the 16e, the SE's 320 width, the Pro Max) with their measured insets (overlap-0072-add263).
const SIZES = [
  { name: '390', w: 390, h: 844, top: 47, bottom: 34 },
  { name: '320', w: 320, h: 568, top: 20, bottom: 0 },
  { name: '440', w: 440, h: 956, top: 62, bottom: 34 },
]
const TIMES = { day: '2026-11-25T10:00:00+03:00', night: '2026-11-25T22:00:00+03:00' } as const
const CARDS = ['wird', 'shortcuts', 'name', 'qudsi', 'ayah', 'hadith', 'salaf', 'mawaqif', 'nextPrayer', 'prayerLesson', 'wuduLesson', 'fasting', 'qibla', 'weather']

const KNOWN: { kind: string; look?: string; has: string; why: string }[] = (() => {
  const f = path.resolve(import.meta.dirname, 'spacing-talal1216-known.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []
})()

async function home(page: Page, look: string, size: (typeof SIZES)[number], time: keyof typeof TIMES) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: size.top, bottom: size.bottom, left: 0, right: 0 } })
  await page.clock.install({ time: new Date(TIMES[time]) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.fulfill({ status: 503, json: { error: 'offline' } }))
  await namesRoute(page)
  await page.addInitScript(
    ([look, cards]) => {
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true }))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look }))
      localStorage.setItem('muslim.home.cards.v1', JSON.stringify({ cards: (cards as string[]).map((id) => ({ id, on: true, size: 'compact' })), tilesOff: [], v: 3 }))
    },
    [look, CARDS] as const,
  )
  await page.goto('/?lang=ar')
  await page.locator('#root > *').first().waitFor({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)
}

const pick = (all: string[], env?: string) => (env ? all.filter((x) => env.split(',').includes(x)) : all)
const looks = pick([...HOME_LOOKS], process.env.SPACING_LOOKS)
const sizes = SIZES.filter((s) => pick(SIZES.map((x) => x.name), process.env.SPACING_SIZES).includes(s.name))
const times = pick(['day', 'night'], process.env.SPACING_TIMES) as (keyof typeof TIMES)[]
const OUT = process.env.SPACING_OUT
/** Every question an Arabic question box may show (the home is opened in Arabic). */
const ASKS = [...new Set([...SUGGESTIONS.ar, ...ASK_MORE.ar])]

for (const look of looks)
  for (const size of sizes)
    for (const time of times)
      test(`spacing: ${look}, ${size.name}, ${time}`, async ({ browser }) => {
        test.setTimeout(120_000)
        const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', locale: 'ar', reducedMotion: 'reduce' })
        const page = await ctx.newPage()
        const found: Finding[] = []
        try {
          await home(page, look, size, time)
          const scroller = await page.evaluateHandle(() => {
            const all = [...document.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
            all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
            return (all[0] ?? document.scrollingElement) as Element
          })
          const max = await scroller.evaluate((e) => e.scrollHeight - e.clientHeight)
          const step = Math.max(200, Math.floor(size.h / 2))
          const stops = [...new Set([...Array.from({ length: Math.ceil(max / step) + 1 }, (_, k) => Math.min(max, k * step)), max])]
          for (const at of stops) {
            await scroller.evaluate((e, at) => ((e as HTMLElement).scrollTop = at), at)
            await page.waitForTimeout(200)
            found.push(...((await page.evaluate(scan, { at, decor: DECOR, top: size.top, bottom: size.bottom, asks: ASKS })) as Finding[]))
          }
          // every card that opens, opened in turn (§6.1: the fold button of an open card), its head and what follows
          const folded = await page.evaluate(() => [...document.querySelectorAll('button.yd-kc[data-state=folded][data-testid]')].map((e) => e.getAttribute('data-testid')!))
          for (const id of folded) {
            const b = page.locator(`button.yd-kc[data-testid="${id}"]`).first()
            if (!(await b.count()) || (await b.getAttribute('data-state')) !== 'folded') continue
            await b.evaluate((e) => e.scrollIntoView({ block: 'center' }))
            await b.click({ timeout: 5000 }).catch(() => undefined)
            await page.waitForTimeout(300)
            const top = await scroller.evaluate((sc, id) => {
              const e = document.querySelector(`[data-testid="${id}"]`)
              if (!e) return null
              const at = sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top
              return sc.scrollTop + e.getBoundingClientRect().top - at - 80
            }, id)
            if (top === null) continue
            for (const at of [Math.max(0, top), Math.max(0, top) + Math.floor(size.h / 2)]) {
              await scroller.evaluate((e, at) => ((e as HTMLElement).scrollTop = at), at)
              await page.waitForTimeout(200)
              found.push(...((await page.evaluate(scan, { at: -1, decor: DECOR, top: size.top, bottom: size.bottom, asks: ASKS })).map((f) => ({ ...f, detail: `${f.detail} (${id} open)` })) as Finding[]))
            }
          }
        } finally {
          await ctx.close()
        }
        // one line per finding, whatever the scroll position it was seen at
        const uniq = [...new Map(found.map((f) => [`${f.kind} ${f.detail}`, f])).values()]
        if (OUT) {
          fs.mkdirSync(OUT, { recursive: true })
          fs.writeFileSync(path.join(OUT, `${look}-${size.name}-${time}.json`), JSON.stringify(uniq, null, 1))
        }
        const fresh = uniq.filter((f) => !KNOWN.some((k) => k.kind === f.kind && (!k.look || k.look === look) && f.detail.includes(k.has)))
        expect(fresh.map((f) => `${f.kind} (at ${f.at}): ${f.detail}`)).toEqual([])
      })
