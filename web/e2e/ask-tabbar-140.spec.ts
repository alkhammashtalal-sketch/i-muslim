// «اسأل» premium (B19, VITE_POLISH_ASK=on): the floating bar of tabs never covers the question box. The simulator's
// shots of 15 Dec (relay/w1/0072-review-queue/design-audit/ask/impl/sim/01-start-*, 04-offline-*) had the bar over the
// privacy line above the box and over the box's top, until the page was scrolled; the rule is that the bar never
// covers the last row or control (add-on 0072-add151 §1.2). Here, in Chrome (Playwright, not the simulator: «ليس محاكي»)
// at 390×844 (the iPhone's insets) and 320×568 (the SE's), in ar and en, the box with its line over it is wholly on the
// screen and clear of the bar:
//   - on the first view of the start screen (a long one: three recent questions), with no scrolling;
//   - at the start screen's end, scrolled down;
//   - with the keyboard open, where the screen gets shorter (the app's shell and Android resize the page);
//   - after an answer (the bar gone there, the box at the screen's foot).
//   cd web && VITE_POLISH_ASK=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> SHOTS=<dir> npx playwright test e2e/ask-tabbar-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import { pastWelcome } from './past-welcome'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

const SHOTS = process.env.SHOTS ?? ''
type Size = { key: string; w: number; h: number; top: number; bottom: number }
const SIZES: Size[] = [
  { key: '390x844', w: 390, h: 844, top: 47, bottom: 34 },
  { key: '320x568', w: 320, h: 568, top: 20, bottom: 0 },
]
const Q = { ar: 'لماذا يعبد المسلمون الكعبة؟', en: 'Why do Muslims worship the Kaaba?' } as const
const MORE = { ar: ['ما هي أركان الإسلام؟', 'ما أركان الإيمان؟'], en: ['What are the pillars of Islam?', 'What are the pillars of faith?'] } as const
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const AT = '2026-12-14T14:00:00+03:00'

async function open(page: Page, s: Size, lang: 'ar' | 'en') {
  await page.setViewportSize({ width: s.w, height: s.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: s.top, bottom: s.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(AT))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/ask', (r) => r.fulfill({ json: { ...kaaba, answer_lang: lang } }))
  const now = Date.parse(AT)
  const raw = JSON.stringify({ ...kaaba, answer_lang: lang })
  const recent = [Q[lang], ...MORE[lang]].map((q, i) => ({ id: `r${i}`, q, at: now - i * 30 * 3600_000, lang, ...(i === 0 ? { raw } : {}) }))
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
    'muslim.ask.recent.v1': JSON.stringify(recent),
  }
  await page.addInitScript((x) => {
    if (sessionStorage.getItem('akt-seeded')) return
    sessionStorage.setItem('akt-seeded', '1')
    for (const [k, v] of Object.entries(x)) localStorage.setItem(k, v)
  }, store)
  await pastWelcome(page)
  await page.goto('/ask')
  await expect(page.getByTestId('ak-start')).toBeVisible({ timeout: 90_000 })
  await settle(page)
}
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(600)
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}

type Box = { x: number; y: number; w: number; h: number }
/** The privacy line over the box (start screen), the box (the field, the mic, «أرسل»), the bar where it is drawn (moved
 *  under the screen's edge while hidden, it covers nothing), the header's foot and the screen's height. */
async function boxes(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element | null): Box | null => {
      if (!el || !el.getClientRects().length) return null
      const b = el.getBoundingClientRect()
      return { x: b.left, y: b.top, w: b.width, h: b.height }
    }
    const nav = document.querySelector('.v2-nav')
    const head = document.querySelector('[data-testid="painted-header"]')
    return {
      head: head ? head.getBoundingClientRect().bottom : 0,
      line: r(document.querySelector('.ak .ak-priv')),
      box: r(document.querySelector('[data-testid="ak-composer"] .composer form')),
      nav: nav && !nav.classList.contains('is-hidden') ? r(nav) : null,
      vh: window.innerHeight,
    }
  })
}
const meets = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const union = (a: Box, b: Box): Box => {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}
/** The box wholly on the screen (under the header, over the screen's foot) and clear of the bar; the line over it on
 *  the start screen too (`whole`), or only clear of the bar (`clear`: a small phone with the keyboard up, where the
 *  line may pass under the small header), or no line (`none`, a conversation). */
async function clear(page: Page, what: string, line: 'whole' | 'clear' | 'none') {
  const m = await boxes(page)
  expect(m.box, `${what}: the box`).not.toBeNull()
  if (line === 'none') expect(m.line, `${what}: no start screen`).toBeNull()
  else expect(m.line, `${what}: the line over the box`).not.toBeNull()
  const all = line === 'whole' ? union(m.line!, m.box!) : m.box!
  expect(all.y, `${what}: the top on the screen, under the header`).toBeGreaterThanOrEqual(Math.max(0, m.head) - 0.5)
  expect(all.y + all.h, `${what}: the foot on the screen (${JSON.stringify(all)}, screen ${m.vh})`).toBeLessThanOrEqual(m.vh + 0.5)
  if (m.nav) {
    expect(meets(all, m.nav), `${what}: the bar over the box (box ${JSON.stringify(all)}, bar ${JSON.stringify(m.nav)})`).toBe(false)
    if (m.line) expect(meets(m.line, m.nav), `${what}: the bar over the line`).toBe(false)
  }
  return m
}

for (const s of SIZES)
  for (const lang of ['ar', 'en'] as const) {
    const tag = `${s.key}-${lang}`
    test(`the bar never covers the box ${tag}: first view, the end, the keyboard, after an answer`, async ({ page }) => {
      await open(page, s, lang)
      // first view: nothing scrolled, the bar shown
      expect(await page.getByTestId('ask-premium').evaluate((e) => e.scrollTop)).toBe(0)
      await shot(page, `tabbar-${tag}-1-first`)
      const first = await clear(page, 'first view', 'whole')
      expect(first.nav, 'the bar is shown on the start screen').not.toBeNull()
      // the start screen's end
      await page.getByTestId('ask-premium').evaluate((e) => e.scrollTo({ top: e.scrollHeight }))
      await page.waitForTimeout(1300) // the bar comes back after a second with no scrolling
      await clear(page, 'the end', 'whole')
      await page.getByTestId('ask-premium').evaluate((e) => e.scrollTo({ top: 0 }))
      await page.waitForTimeout(1300)
      // the keyboard as iOS lays it (Safari, the installed app, the shell): over the page, whose size stays; the field
      // focused, nothing under the bar
      await page.locator('.ak textarea#q').focus()
      await settle(page)
      await clear(page, 'the keyboard (iOS)', 'whole')
      // the keyboard as Android and Chrome lay it: the page 260 px shorter (on 390×844; on 320×568 only iOS's way)
      if (s.w >= 390) {
        await page.setViewportSize({ width: s.w, height: s.h - 260 })
        await settle(page)
        await shot(page, `tabbar-${tag}-2-keyboard`)
        await clear(page, 'the keyboard (Android)', 'whole')
        await page.setViewportSize({ width: s.w, height: s.h })
        await settle(page)
      }
      // after an answer
      await page.locator('.ak textarea#q').fill(Q[lang])
      await page.locator('.ak .send').click()
      await expect(page.locator('.ak .card.v2-answer')).toBeVisible({ timeout: 30_000 })
      await settle(page)
      await shot(page, `tabbar-${tag}-3-answer`)
      await clear(page, 'after an answer', 'none')
    })
  }

test('the keyboard on a small Android phone (360×640, 380 px left): the box scrolled to the foot, under the header, clear of the bar', async ({ page }) => {
  const s = { key: '360x640', w: 360, h: 640, top: 24, bottom: 0 }
  await open(page, s, 'ar')
  await clear(page, 'first view', 'whole')
  await page.locator('.ak textarea#q').focus()
  await page.setViewportSize({ width: s.w, height: s.h - 260 })
  await settle(page)
  await shot(page, 'tabbar-360x640-ar-2-keyboard')
  await clear(page, 'the keyboard (Android)', 'clear')
})
