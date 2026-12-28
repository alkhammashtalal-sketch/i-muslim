import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { SCREENS, setup, type Screen } from './helpers/audit-screens'
import { frames } from './helpers/frames'
import { inkCentred } from './helpers/ink'
import { openOptions } from './helpers/reader-options'
import { letsOff, type Known } from './helpers/rules-known'
import { DECOR, measure, scan, type Finding } from './helpers/rules-scan'

// CLAUDE.md §8 «حتى لا يتكرر» on every screen of the app (the rows 9.4 and 2.23 of the delivery's table; Talal 16 December), in Arabic
// and English, by day and by night, in the two styles, at the three sizes of the review with their insets:
//   card     no card in a card: a painted box with a radius inside another (helpers/rules-scan.ts measure);
//   near     two buttons, or two texts of different blocks, no less than 8 points apart; no control glued to another;
//   clip     nothing cut by the box it stands in; the letters of a question's box inside it;
//   edge     no card on the side of the screen, unless it is named full-bleed;
//   spacing  no letter-spacing on Arabic; no Latin inside an Arabic line;
//   centre   the framed controls' words centred by their ink (on the Mac alone, with the phone's fonts).
// What it does not see: of a page longer than its first eight half screens (2,500 points at 320, 3,800 at 390), what stands between
// them and its end; and one control drawn over another.
// The home has its own, in every look (spacing-talal1216.spec.ts, home-top-talal1216.spec.ts), and the top of a page that moves its own
// (daily-top-1225.spec.ts). A finding known and answered stands in rules-screens-1225-known.json with its reason; what is not there falls.
//   cd web && npx vite --port <p> & BASE_URL=http://localhost:<p> [RULES_ONLY=times,books] [RULES_OUT=<dir>] npx playwright test e2e/rules-screens-1225.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.describe.configure({ mode: 'parallel' })

const OUT = process.env.RULES_OUT ?? ''
const SIZES = [
  { w: 390, h: 844, top: 47, bottom: 34 },
  { w: 320, h: 568, top: 20, bottom: 0 },
  { w: 440, h: 956, top: 62, bottom: 34 },
] as const
type At = 'day' | 'night'
const ORDINARY = { day: '2027-01-20T10:00:00+03:00', night: '2027-01-20T21:30:00+03:00' }
const RAMADAN = { day: '2027-02-20T16:30:00+03:00', night: '2027-02-20T20:30:00+03:00' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
/** The audit's screens (their texts of the server the dev server stands before), and those that came after its list. */
const PAGES: (Screen & { at?: Record<At, string> })[] = [
  ...SCREENS.filter((s) => !['home', 'look'].includes(s.name)),
  { name: 'reading-options', url: '/quran/2', open: openOptions },
  { name: 'ramadan', url: '/today/ramadan', at: RAMADAN },
  { name: 'ramadan-before', url: '/today/ramadan' },
  { name: 'eid-fitr', url: '/today/reminder/eidFitr', at: { day: '2027-03-09T10:00:00+03:00', night: '2027-03-09T21:00:00+03:00' } },
  { name: 'eid-adha', url: '/today/reminder/eidAdha', at: { day: '2027-05-16T10:00:00+03:00', night: '2027-05-16T21:00:00+03:00' } },
  { name: 'arafah', url: '/today/reminder/arafah' },
  { name: 'ashura', url: '/today/reminder/ashura' },
  { name: 'friday', url: '/today/reminder/friday' },
  { name: 'month', url: '/today/month' },
  { name: 'words', url: '/today/words' },
  { name: 'name', url: '/today/name/5' },
  { name: 'salaf', url: '/today/salaf/1' },
  { name: 'qudsi', url: '/today/qudsi/1' },
  { name: 'wird', url: '/today/wird' },
  { name: 'wird-five', url: '/today/wirdfive' },
  { name: 'translations', url: '/today/translations' },
  { name: 'situation', url: '/mawaqif/graves' },
  { name: 'new-muslim', url: '/today/newmuslim' },
  { name: 'shahada', url: '/today/newmuslim/shahada' },
  { name: 'riyad', url: '/today/riyad' },
  { name: 'book', url: '/book/usul' },
  { name: 'times-explained', url: '/today/times', open: (p) => p.getByTestId('times-explain-open').click() },
]
const pick = (all: string[], env?: string) => (env ? all.filter((x) => env.split(',').includes(x)) : all)
const ONLY = pick(PAGES.map((p) => p.name), process.env.RULES_ONLY)

const KNOWN: Known[] = (() => {
  const f = path.resolve(import.meta.dirname, 'rules-screens-1225-known.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : []
})()

/** The framed controls of the screen as it stands, each word centred by its ink. */
async function centre(page: Page) {
  // each frame is followed by a mark of its own, not by its place in the list: on «المصاحف» the server's word on the prints' pages took two
  // buttons away between the list and the measure, and two others, with no frame, were measured for them (run 52261786735). A frame gone
  // meanwhile: the screen is listed and measured anew
  for (let turn = 0; turn < 4; turn++) {
    const out = await centreOnce(page, turn)
    if (out) return out
    await page.waitForTimeout(1500)
  }
  throw new Error('the screen’s buttons came and went at each of four turns: nothing was measured')
}
async function centreOnce(page: Page, turn: number): Promise<string[] | null> {
  const all = page.locator('dialog[open], body').last().locator('button, a[href], [role="button"], [role="switch"], [role="radio"], [role="tab"], .dt-chip, [class*="badge"]')
  const keep = await all.evaluateAll(
    (es, turn) => es.map((e, i) => {
      const s = getComputedStyle(e)
      const r = e.getBoundingClientRect()
      const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
      const framed = !clear(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || (s.boxShadow !== 'none' && !/^rgba\([^)]*,\s*0\)/.test(s.boxShadow))
      // (a word of an ayah is the line's own text, pressed for its meaning: the ground under the pointer is no frame, and nothing moves it)
      return framed && !e.matches('.ayw') && !e.closest('.v2-nav') && r.height >= 20 && r.height <= 72 && r.top >= 0 && r.bottom <= innerHeight && !!e.textContent?.trim() ? (e.setAttribute('data-centre', `${turn}-${i}`), i) : -1
    }),
    turn,
  )
  const out: string[] = []
  for (const i of keep.filter((i) => i >= 0).slice(0, 24)) {
    const one = page.locator(`[data-centre="${turn}-${i}"]`)
    if (!(await one.count())) return null
    // what stands off to a side is brought into view with its row, or left where nothing brings it (a sheet that waits beside the screen)
    await one.evaluate((e) => e.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
    if (!(await one.evaluate((e) => ((r) => r.right > 1 && r.left < innerWidth - 1 && r.bottom > 1 && r.top < innerHeight - 1)(e.getBoundingClientRect())))) continue
    // (a card whose picture came after it was listed is no label of one line: the settings' two styles, 265 px high with theirs)
    const { bad, all: seen } = await inkCentred(page, one)
    if (seen.some((x) => x.h > 72)) continue
    if (!bad.length) continue
    const name = await one.evaluate((e) => [e.localName, ...e.classList].join('.'))
    out.push(...bad.map((b) => `centre: ${name} «${b}`))
  }
  return out
}

/** The screen `p` as the reader has it at that hour, in that style, on the first of the phones; false in a build without the style. */
async function open(page: Page, p: (typeof PAGES)[number], lang: string, at: At, style: 'ornate' | 'ink') {
  await page.emulateMedia({ colorScheme: at === 'night' ? 'dark' : 'light', reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date((p.at ?? ORDINARY)[at]))
  await setup(page, lang, 'md', [])
  for (const u of ['**/config/hijri.json', '**/api/config/hijri']) await page.route(u, (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
  await page.addInitScript((style) => localStorage.setItem('muslim.style.v1', JSON.stringify({ style, appearance: 'auto' })), style)
  const cdp = await page.context().newCDPSession(page)
  const phone = async (s: (typeof SIZES)[number]) => {
    await page.setViewportSize({ width: s.w, height: s.h })
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: s.top, bottom: s.bottom, left: 0, right: 0 } } as never)
    await page.waitForTimeout(250)
    await frames(page)
  }
  await phone(SIZES[0])
  await page.goto(p.url.includes('#') ? p.url.replace('#', `?lang=${lang}#`) : `${p.url}${p.url.includes('?') ? '&' : '?'}lang=${lang}`)
  await page.locator('#root > *').first().waitFor({ timeout: 30_000 })
  if (style === 'ink' && (await page.evaluate(() => document.documentElement.dataset.style !== 'ink'))) return null
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  if (p.open) (await p.open(page), await page.waitForTimeout(700))
  return phone
}
/** What is not in the known list, one line each. */
const fresh = (p: string, style: string, all: { size: string; f: string }[]) =>
  all.filter(({ f }) => !KNOWN.some((k) => letsOff(k, p, style, f))).map((x) => `${x.size} ${x.f}`)
const keep = (name: string, all: unknown[]) => {
  if (!OUT) return
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(all, null, 1))
}

for (const style of ['ornate', 'ink'] as const)
  for (const lang of (process.env.RULES_LANGS ?? 'ar,en').split(','))
    for (const p of PAGES.filter((p) => ONLY.includes(p.name))) {
      for (const at of ['day', 'night'] as const)
        test(`${p.name}, ${lang}, ${at}, ${style}: no card in a card, nothing glued, cut or on the screen’s side`, async ({ page }) => {
          test.setTimeout(240_000)
          test.skip(style === 'ink' && process.env.RELEASE_FLAGS === 'store', 'a build without «حبر»')
          const phone = await open(page, p, lang, at, style)
          test.skip(!phone, 'a build without «حبر»')
          const found = new Map<string, string>()
          const add = (size: string, f: string) => void (found.has(f) || found.set(f, size))
          for (const s of SIZES) {
            await phone!(s)
            const size = `${s.w}×${s.h}`
            for (const f of await measure(page, lang)) add(size, f)
            const scroller = await page.evaluateHandle(() => {
              const sheet = document.querySelector('dialog[open]')
              const all = [...(sheet ?? document).querySelectorAll('*'), ...(sheet ? [sheet] : [])].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 4)
              all.sort((a, b) => b.clientHeight * b.clientWidth - a.clientHeight * a.clientWidth)
              return (all[0] ?? document.scrollingElement) as Element
            })
            const max = await scroller.evaluate((e) => e.scrollHeight - e.clientHeight)
            const step = Math.max(200, Math.floor(s.h / 2))
            for (let y = 0, n = 0; n < 9; y = n === 7 ? max : Math.min(max, y + step), n++) {
              await scroller.evaluate((e, y) => ((e as HTMLElement).scrollTop = y), y)
              await frames(page)
              const within = (await page.locator('dialog[open]').count()) ? 'dialog[open]' : undefined
              for (const x of (await page.evaluate(scan, { at: y, decor: DECOR, top: s.top, bottom: s.bottom, asks: [], within })) as Finding[]) add(size, `${x.kind}: ${x.detail}`)
              if (y >= max) break
            }
            await scroller.evaluate((e) => ((e as HTMLElement).scrollTop = 0))
          }
          const all = [...found].map(([f, size]) => ({ size, f }))
          keep(`${p.name}-${lang}-${at}-${style}`, all)
          const bad = fresh(p.name, style, all)
          expect(bad, `${bad.length} found\n${bad.slice(0, 40).join('\n')}`).toEqual([])
        })
      test(`${p.name}, ${lang}, ${style}: the framed words centred by their ink`, async ({ page }) => {
        test.skip(process.platform === 'linux', 'the ink is measured on the Mac, with the phone’s fonts')
        test.setTimeout(240_000)
        test.skip(!(await open(page, p, lang, 'day', style)), 'a build without «حبر»')
        const all = (await centre(page)).map((f) => ({ size: '390×844', f }))
        keep(`${p.name}-${lang}-centre-${style}`, all)
        expect(fresh(p.name, style, all)).toEqual([])
      })
    }
