// The tasbih in the premium design (relay/w1/topics/tasbih-premium.md B11; web/src/v2/polish/tasbih), on a build with
// VITE_POLISH_TASBIH=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so named
// in the shots), in Arabic and English, by day (12:30) and by night (22:00):
//   - the painted header with no app bar over it; the words in one row that scrolls across, then «+ ذكر أكتبه», each
//     word letter for letter as the current screen cuts it from its hadith (tasbih-model.ts over the rows);
//   - «٠» large at zero; twelve taps: twelve gold dots of 33, the twelfth glowing, the number centred in the ring by its
//     ink (≤ 1.5 px, the screen's pixels with and without the words), the light vibration each tap from the existing
//     function, the longer one and the whole ring's light at the round's end;
//   - «بعد الصلاة» with «ابدأ»: running, its steps on top, the first done in gold, the second current in lapis; the
//     floating bar never over the card;
//   - the focus mode: the whole screen, a tap anywhere counts (corners and middle), its buttons do not count, the limit
//     goes 33 → 100 → none, «إنهاء ملء الشاشة» closes;
//   - the count's storage as before (muslim.tasbih.v1, the same fields).
// SHOTS=<dir> saves each scene; the ring's ink goes to <dir>/ink.txt.
//   cd web && VITE_POLISH_TASBIH=on npx vite --port 5521
//   BASE_URL=http://127.0.0.1:5521 SHOTS=<dir> npx playwright test e2e/tasbih-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { HAVE_ROWS, toolHadithOut, workerRoutes } from './helpers/worker-data'
import { cutVerbatim } from '../src/v2/daily/verbatim'
import data from '../../data/tasbih-after-prayer.json' with { type: 'json' }
import { TASBIH_PREMIUM_TEXT } from '../src/v2/polish/tasbih/strings-tasbih-premium'
import { TOOLS } from '../src/v2/daily/strings-tools'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'the hadith rows (data/processed) are not on this machine')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(240_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20 },
] as const
const TIMES = { day: '2026-12-13T12:30:00+03:00', night: '2026-12-13T22:00:00+03:00' } as const
const digits = (lang: string, n: number) => new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-arab' : 'en', { useGrouping: false }).format(n)

// the words and steps as the current screen cuts them (tasbih-model.ts tasbihWords, tasbihSteps, whose module the test
// runner cannot load for its JSON import), from the same rows the Worker serves
const text = (id: string) => String(toolHadithOut(id, 'ar')!.text)
// (only with the rows: read as the file loads, they stopped the whole Playwright run on GitHub, where they are absent)
const WORDS = (HAVE_ROWS ? data.words : []).map((w) => {
  const at = cutVerbatim(text(w.id), w.phrase)
  return at && 'cut' in w && w.cut ? cutVerbatim(at, w.cut) : at
})
const STEPS = (HAVE_ROWS ? data.steps : []).map((x) => ({ words: cutVerbatim(text(data.id), x.phrase), label: 'label' in x && x.label ? cutVerbatim(text(data.id), x.label) : null, count: x.count }))

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES, saved?: object) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['adhkar', 'hadith'])
  await page.addInitScript(
    ([l, s]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      if (s) localStorage.setItem('muslim.tasbih.v1', s)
      // the existing vibration function's calls, recorded (navigator.vibrate is what it uses in a browser)
      const w = window as unknown as { __vib: number[] }
      w.__vib = []
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => (w.__vib.push(ms), true) })
    },
    [lang, saved ? JSON.stringify(saved) : ''] as const,
  )
  await page.goto('/today/tasbih')
  await expect(page.getByTestId('tasbih-premium')).toBeVisible({ timeout: 90_000 })
  await expect(page.getByTestId('tasbih-ring')).toBeVisible({ timeout: 90_000 })
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}

/** The ring's number by its ink: the frame is the disc's inside; ≤ 1.5 px both ways. */
async function ringInk(page: Page, name: string, scope = page.locator('body')) {
  const r = await inkCentred(page, scope.locator('.tb-face'), 'both')
  if (process.env.DEBUG_INK) console.log(name, await scope.locator('.tb-face').first().evaluate((e) => [(e as HTMLElement).style.cssText, e.getBoundingClientRect().toJSON()]))
  for (const x of r.all as Ink[]) {
    INK.push(`${name} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}`)
    expect.soft(Math.abs(x.above - x.under), `${name}: the number centred up and down`).toBeLessThanOrEqual(1.5)
    expect.soft(Math.abs(x.start - x.end), `${name}: the number centred across`).toBeLessThanOrEqual(1.5)
  }
  expect(r.n, `${name}: the ring's number measured`).toBeGreaterThan(0)
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`), animations: 'disabled' })
}

const tapRing = async (page: Page, k: number) => {
  for (let i = 0; i < k; i++) await page.getByTestId('tasbih-ring').first().click()
}

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      const S = TOOLS[lang]
      const P = TASBIH_PREMIUM_TEXT[lang]

      test(`count ${tag}: the words letter for letter, «٠» large, 12 dots of 33, the number by its ink`, async ({ page }) => {
        await open(page, d, lang, at)
        await expect(page.getByTestId('tasbih-premium')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
        await expect(page.getByTestId('painted-header')).toBeVisible()
        await expect(page.locator('header.topbar')).toHaveCount(0)
        // item 1: one row, scrolling across, the reader's own words last
        const chips = page.getByTestId('tasbih-chip')
        await expect(chips).toHaveCount(WORDS.length)
        const row = await page.locator('.tb-chips').evaluate((e) => ({ tops: [...e.children].map((c) => (c as HTMLElement).offsetTop), sw: e.scrollWidth, cw: e.clientWidth, ox: getComputedStyle(e).overflowX }))
        expect(new Set(row.tops).size, 'one row').toBe(1)
        expect(row.ox).toBe('auto')
        await expect(page.locator('.tb-add')).toContainText(S.customDhikr)
        // item 8: each word exactly as cut from its hadith
        for (let i = 0; i < WORDS.length; i++) expect(await chips.nth(i).locator('.tb-chip-w').textContent(), `word ${i}`).toBe(WORDS[i])
        await expect(page.getByTestId('tasbih-word')).toHaveText(WORDS[0]!)
        // item 4: «٠» large at zero (Arabic digits), never the font's speck
        await expect(page.getByTestId('tasbih-ring')).toHaveAttribute('data-filled', '0')
        if (lang === 'ar') {
          const z = await page.getByTestId('tasbih-n').evaluate((e) => ({ zero: e.classList.contains('is-zero'), fs: parseFloat(getComputedStyle(e).fontSize) }))
          expect(z.zero).toBe(true)
          expect(z.fs).toBeGreaterThan(100)
        }
        await settle(page)
        await ringInk(page, `zero-${tag}`)
        await shot(page, `tasbih-zero-${tag}`)
        // item 3: twelve taps, twelve gold dots, the twelfth glowing; the light vibration each tap
        await tapRing(page, 12)
        await expect(page.getByTestId('tasbih-ring')).toHaveAttribute('data-filled', '12')
        await expect(page.getByTestId('tasbih-n')).toHaveText(digits(lang, 12))
        await expect(page.locator('.tb-med .tb-dot.on')).toHaveCount(12)
        await expect(page.locator('.tb-med .tb-dot.cur')).toHaveCount(1)
        expect(await page.locator('.tb-med .tb-dot').nth(11).getAttribute('class')).toContain('cur')
        expect(await page.evaluate(() => (window as unknown as { __vib: number[] }).__vib)).toEqual(Array(12).fill(15))
        await settle(page)
        await ringInk(page, `count-${tag}`)
        // the bar never over «بعد الصلاة»
        await barClear(page, tag)
        await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 0 }))
        await shot(page, `tasbih-count-${tag}`)
        // the round's end: the longer vibration and the whole ring lit once, then a new round from one
        await tapRing(page, 21)
        await expect(page.getByTestId('tasbih-ring')).toHaveAttribute('data-filled', '33')
        expect((await page.evaluate(() => (window as unknown as { __vib: number[] }).__vib)).at(-1)).toBe(200)
        await expect(page.getByTestId('tasbih-glow')).toHaveCount(1)
        await tapRing(page, 1)
        await expect(page.getByTestId('tasbih-ring')).toHaveAttribute('data-filled', '1')
        // no limit: the dots fill and start a new round after the 33rd
        await page.locator('.tb-seg [role="tab"]').nth(2).click()
        await tapRing(page, 34)
        await expect(page.getByTestId('tasbih-ring')).toHaveAttribute('data-filled', '1')
        await expect(page.getByTestId('tasbih-n')).toHaveText(digits(lang, 34))
        // the storage as before
        const saved = JSON.parse((await page.evaluate(() => localStorage.getItem('muslim.tasbih.v1')))!)
        expect(Object.keys(saved).sort()).toEqual(['after', 'custom', 'day', 'limit', 'n', 'step', 'total', 'vibrate', 'word'])
        expect(saved).toMatchObject({ n: 34, limit: 0, total: 68, after: false, word: 0 })
      })

      test(`after the prayer ${tag}: the card with «ابدأ», running its steps on top, the words as cut`, async ({ page }) => {
        await open(page, d, lang, at)
        const card = page.getByTestId('after-card')
        await expect(card).toBeVisible()
        await expect(card.getByTestId('after-prayer')).toHaveText(P.start)
        await expect(card.getByTestId('tasbih-step')).toHaveCount(4)
        for (let i = 0; i < STEPS.length; i++) expect(await card.locator('.tb-sw').nth(i).textContent()).toBe(STEPS[i].label ?? STEPS[i].words)
        await card.getByTestId('after-prayer').click()
        const head = page.getByTestId('after-head')
        await expect(head).toBeVisible()
        await expect(page.locator('.tb-chips')).toHaveCount(0)
        await tapRing(page, 33 + 21)
        const st = head.getByTestId('tasbih-step')
        await expect(st.nth(0)).toHaveClass(/done/)
        await expect(st.nth(1)).toHaveClass(/cur/)
        await expect(st.nth(1)).toHaveAttribute('aria-current', 'step')
        await expect(st.nth(1).locator('.tb-sc')).toHaveText(digits(lang, 21))
        await expect(page.getByTestId('tasbih-word')).toHaveText(STEPS[1].words!)
        await expect(page.getByTestId('tasbih-ring')).toHaveAttribute('data-filled', '21')
        await settle(page)
        await ringInk(page, `after-${tag}`)
        await page.evaluate(() => document.querySelector('.pe')?.scrollTo({ top: 0 }))
        await shot(page, `tasbih-after-${tag}`)
        // «صفّر» leaves the session as the current screen's button does
        await page.getByTestId('after-prayer').click()
        await expect(page.getByTestId('after-card')).toBeVisible()
      })

      test(`focus ${tag}: the whole screen, a tap anywhere counts, its buttons do not`, async ({ page }) => {
        await open(page, d, lang, at, { day: '2026-12-13', total: 27, word: 0, limit: 33, n: 27, custom: '', vibrate: true, after: false, step: 0 })
        await expect(page.getByTestId('tasbih-n')).toHaveText(digits(lang, 27))
        await page.getByTestId('tasbih-focus-open').click()
        const f = page.getByTestId('tasbih-focus')
        await expect(f).toBeVisible()
        const box = (await f.boundingBox())!
        expect(box.width).toBe(d.w)
        expect(box.height).toBe(d.h)
        await expect(f.getByTestId('focus-end')).toHaveText(P.endFocus)
        await expect(f.locator('.tb-fbtn')).toHaveCount(3)
        await settle(page)
        await ringInk(page, `focus-${tag}`, f)
        await shot(page, `tasbih-focus-${tag}`)
        // anywhere: a corner, the words, under the ring
        const fb = (await f.locator('.tb-fbar').boundingBox())!
        await page.mouse.click(12, d.safe + 12)
        await f.locator('.tb-word').click()
        await page.mouse.click(d.w / 2, fb.y - 12)
        await expect(f.getByTestId('tasbih-n')).toHaveText(digits(lang, 30))
        // the limit button counts nothing and goes 33 → 100 → none
        await f.getByTestId('focus-limit').click()
        await expect(f.getByTestId('tasbih-n')).toHaveText(digits(lang, 0))
        await expect(f.getByTestId('focus-limit')).toHaveText(digits(lang, 100))
        await f.getByTestId('focus-limit').click()
        await expect(f.getByTestId('focus-limit')).toHaveText(S.limitNone)
        await page.mouse.click(d.w - 12, d.h / 2)
        await expect(f.getByTestId('tasbih-n')).toHaveText(digits(lang, 1))
        await f.getByTestId('focus-reset').click()
        await expect(f.getByTestId('tasbih-n')).toHaveText(digits(lang, 0))
        await page.keyboard.press('Escape')
        await expect(f).toHaveCount(0)
        await page.getByTestId('tasbih-focus-open').click()
        await page.getByTestId('focus-end').click()
        await expect(page.getByTestId('tasbih-focus')).toHaveCount(0)
      })
    }

/** The floating bar is hidden, or nowhere over «بعد الصلاة», at every place the page scrolls to. */
async function barClear(page: Page, tag: string) {
  const H = await page.evaluate(() => document.querySelector('.pe')!.scrollHeight)
  for (let y = 0; y < H; y += 120) {
    await page.evaluate((top) => document.querySelector('.pe')!.scrollTo({ top }), y)
    // the bar's own move (≤ 200 ms) over before it is measured
    await page.waitForTimeout(400)
    const hit = await page.evaluate(() => {
      const nav = document.querySelector<HTMLElement>('nav.v2-nav')
      const card = document.querySelector<HTMLElement>('.tb-after')
      if (!nav || !card || nav.classList.contains('is-hidden')) return null
      const a = nav.getBoundingClientRect()
      const r = card.getBoundingClientRect()
      // the card as seen: its part on the screen
      const b = { top: Math.max(0, r.top), bottom: Math.min(innerHeight, r.bottom) }
      return b.bottom > b.top && a.top < b.bottom && a.bottom > b.top ? `${Math.round(a.top)}..${Math.round(a.bottom)} over ${Math.round(b.top)}..${Math.round(b.bottom)}` : null
    })
    expect(hit, `${tag}: the bar over «بعد الصلاة» at ${y}`).toBeNull()
  }
}
