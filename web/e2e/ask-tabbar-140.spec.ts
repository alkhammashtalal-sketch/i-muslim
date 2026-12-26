// «اسأل» premium (B19, VITE_POLISH_ASK=on): the floating bar of tabs never covers the question box. The simulator's
// shots of 15 Dec (relay/w1/0072-review-queue/design-audit/ask/impl/sim/01-start-*, 04-offline-*) had the bar over the
// privacy line above the box and over the box's top, until the page was scrolled; the rule is that the bar never
// covers the last row or control (add-on 0072-add151 §1.2). The box alone is held at the screen's foot; the privacy line
// over it and the line under it stay in the page's flow (review of 13fbae6e4: the held part was 315 of 568 px on the
// SE). Here, in Chrome (Playwright, not the simulator: «ليس محاكي») at 390×844 (the iPhone's insets), 360×640 and
// 320×568 (the SE's), in ar and en, at the phone's text size 100 %, 150 % and 200 % (src/text-size.ts --phone-scale):
//   - on the first view of the start screen (a long one: three recent questions), with no scrolling: the box wholly on
//     the screen and clear of the bar, the held box taking at most 30 % of the screen over the bar;
//   - at the start screen's end, scrolled down: the privacy line, the box and the line under it in that order, each
//     wholly on the screen, none cut, none over another, all clear of the bar (where the small screen and the large text
//     keep the privacy line under the header at the end, it is read whole a little higher up, the box still clear);
//   - with the keyboard open, where the screen gets shorter (the app's shell and Android resize the page);
//   - after an answer (the bar gone there, the box at the screen's foot).
//   cd web && VITE_POLISH_ASK=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> SHOTS=<dir> npx playwright test e2e/ask-tabbar-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import { pastWelcome } from './past-welcome'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(180_000)

const SHOTS = process.env.SHOTS ?? ''
type Size = { key: string; w: number; h: number; top: number; bottom: number }
const SIZES: Size[] = [
  { key: '390x844', w: 390, h: 844, top: 47, bottom: 34 },
  { key: '360x640', w: 360, h: 640, top: 24, bottom: 0 },
  { key: '320x568', w: 320, h: 568, top: 20, bottom: 0 },
]
const SCALES = [1, 1.5, 2] as const
const Q = { ar: 'لماذا يعبد المسلمون الكعبة؟', en: 'Why do Muslims worship the Kaaba?' } as const
const MORE = { ar: ['ما هي أركان الإسلام؟', 'ما أركان الإيمان؟'], en: ['What are the pillars of Islam?', 'What are the pillars of faith?'] } as const
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const AT = '2026-12-14T14:00:00+03:00'

async function open(page: Page, s: Size, lang: 'ar' | 'en', scale = 1, at: string = AT) {
  await page.setViewportSize({ width: s.w, height: s.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: s.top, bottom: s.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(at))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/ask', (r) => r.fulfill({ json: { ...kaaba, answer_lang: lang } }))
  const now = Date.parse(at)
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
  // the phone's Text Size as the app reads it (src/text-size.ts: --phone-scale on the root; 2 is Apple's AX3)
  if (scale !== 1) await page.addStyleTag({ content: `:root{--phone-scale:${scale} !important}` })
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
/** The privacy line over the box and the line under it (start screen), the box (the field, the mic, «أرسل»), its held
 *  part (the box with its room, .ak-composer), the bar where it is drawn (moved under the screen's edge while hidden, it
 *  covers nothing), the header's foot and the screen's height; and for each line whether its text is cut (wider or
 *  higher than its own box) or covered (another element on top at its row's middle). */
async function boxes(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element | null): Box | null => {
      if (!el || !el.getClientRects().length) return null
      const b = el.getBoundingClientRect()
      return { x: b.left, y: b.top, w: b.width, h: b.height }
    }
    const lineOf = (sel: string) => {
      const el = document.querySelector(sel) as HTMLElement | null
      if (!el || !el.getClientRects().length) return null
      const b = el.getBoundingClientRect()
      const cut = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      // another element on top at the middle of its first and its last row
      const covered = [0.2, 0.5, 0.8].some((f) => {
        const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height * f)
        return !!top && !el.contains(top)
      })
      return { x: b.left, y: b.top, w: b.width, h: b.height, cut, covered }
    }
    const nav = document.querySelector('.v2-nav')
    const head = document.querySelector('[data-testid="painted-header"]')
    return {
      head: head ? head.getBoundingClientRect().bottom : 0,
      line: lineOf('.ak .ak-priv'),
      foot: lineOf('.ak .ak-foot'),
      box: r(document.querySelector('[data-testid="ak-composer"] .composer form')),
      held: r(document.querySelector('[data-testid="ak-composer"]')),
      nav: nav && !nav.classList.contains('is-hidden') ? r(nav) : null,
      vh: window.innerHeight,
    }
  })
}
const meets = (a: Box, b: Box) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5
/** The box wholly on the screen (under the header, over the screen's foot) and clear of the bar. */
async function clear(page: Page, what: string, start: boolean) {
  const m = await boxes(page)
  expect(m.box, `${what}: the box`).not.toBeNull()
  if (!start) expect(m.line ?? m.foot, `${what}: no start screen`).toBeNull()
  const b = m.box!
  expect(b.y, `${what}: the box's top on the screen, under the header`).toBeGreaterThanOrEqual(Math.max(0, m.head) - 0.5)
  expect(b.y + b.h, `${what}: the box's foot on the screen (${JSON.stringify(b)}, screen ${m.vh})`).toBeLessThanOrEqual(m.vh + 0.5)
  if (m.nav) expect(meets(b, m.nav), `${what}: the bar over the box (box ${JSON.stringify(b)}, bar ${JSON.stringify(m.nav)})`).toBe(false)
  return m
}
type Line = Box & { cut: boolean; covered: boolean }
/** A line of the start screen wholly on the screen, under the header, not cut, not covered, clear of the bar. */
function whole(m: Awaited<ReturnType<typeof boxes>>, what: string, name: string, l: Line | null) {
  expect(l, `${what}: ${name}`).not.toBeNull()
  expect(l!.y, `${what}: ${name} under the header (${JSON.stringify(l)}, header ${m.head})`).toBeGreaterThanOrEqual(m.head - 0.5)
  expect(l!.y + l!.h, `${what}: ${name} on the screen`).toBeLessThanOrEqual(m.vh + 0.5)
  expect(l!.cut, `${what}: ${name} cut`).toBe(false)
  expect(l!.covered, `${what}: ${name} covered`).toBe(false)
  if (m.nav) expect(meets(l!, m.nav), `${what}: the bar over ${name} (${JSON.stringify(l)}, bar ${JSON.stringify(m.nav)})`).toBe(false)
}
/** The start screen's end: the box and the line under it, each wholly on the screen, at least 8 px apart, over the bar;
 *  the privacy line over the box with them where the screen holds the three. */
async function end(page: Page, what: string) {
  const m = await clear(page, what, true)
  whole(m, what, 'the line under the box', m.foot)
  expect(m.foot!.y - (m.box!.y + m.box!.h), `${what}: the line under the box, 8 px apart`).toBeGreaterThanOrEqual(8)
  if (m.nav) expect(m.nav.y - (m.foot!.y + m.foot!.h), `${what}: the line under the box over the bar, 8 px apart`).toBeGreaterThanOrEqual(8)
  const line = m.line!
  expect(m.box!.y - (line.y + line.h), `${what}: the privacy line over the box, 8 px apart`).toBeGreaterThanOrEqual(8)
  if (line.y >= m.head - 0.5) whole(m, what, 'the privacy line', line)
}
/** The privacy line read whole: the page scrolled up from its end until the line's top is 8 px under the header (where
 *  the small screen and the large text keep it under the header at the end); the box still clear of the bar. */
async function privacy(page: Page, what: string) {
  await page.getByTestId('ask-premium').evaluate((e) => {
    const l = e.querySelector('.ak-priv')!.getBoundingClientRect()
    const h = document.querySelector('[data-testid="painted-header"]')!.getBoundingClientRect()
    const dy = l.top - (h.bottom + 8)
    if (dy < 0) e.scrollTop += dy
  })
  await page.waitForTimeout(1300)
  const m = await clear(page, what, true)
  const room = m.held!.y + 14 - m.head // between the header and the held box's paper
  if (m.line!.h + 16 <= room) return whole(m, what, 'the privacy line', m.line)
  // A line higher than the room the screen leaves it (320×568 at 200 %: five rows of English in 187 px) is read as any
  // long text is, scrolling: its top rows here, under the header, uncut and uncovered, the rest as the page goes down.
  test.info().annotations.push({ type: 'privacy', description: `${Math.round(m.line!.h)} px of line in ${Math.round(room)} px` })
  expect(m.line!.cut, `${what}: the privacy line cut`).toBe(false)
  expect(m.line!.y, `${what}: the privacy line's top under the header`).toBeGreaterThanOrEqual(m.head - 0.5)
  const top = await page.evaluate(() => {
    const el = document.querySelector('.ak .ak-priv')!
    const b = el.getBoundingClientRect()
    const at = document.elementFromPoint(b.left + b.width / 2, b.top + 20)
    return !!at && el.contains(at)
  })
  expect(top, `${what}: the privacy line's first row uncovered`).toBe(true)
}

/** No panel under the held box (second review of 13fbae6e4 §1): in the screen's side margins, where no text passes,
 *  the pixels from under the box (and its own shadow) to the screen's foot, past the held part's foot, are the page's own, the same with the held part
 *  drawn and with it hidden (its paper and time light are the page's, set where the page's stand). */
async function seamless(page: Page, what: string) {
  const m = await boxes(page)
  const w = page.viewportSize()!.width
  // under the box and its own shadow (0 8px 20px, part of the box as approved): the room over the bar down to the foot
  const y = Math.ceil(m.box!.y + m.box!.h + 30)
  const h = Math.floor(m.vh - y)
  const clips = [
    { x: 2, y, width: 8, height: h },
    { x: w - 10, y, width: 8, height: h },
  ]
  const take = async () => Promise.all(clips.map((c) => page.screenshot({ clip: c, animations: 'disabled' }).then((b) => b.toString('base64'))))
  const drawn = await take()
  await page.getByTestId('ak-composer').evaluate((e) => ((e as HTMLElement).style.visibility = 'hidden'))
  const bare = await take()
  await page.getByTestId('ak-composer').evaluate((e) => ((e as HTMLElement).style.visibility = ''))
  const d = await page.evaluate(
    async ([a, b]) => {
      const load = async (src: string) => {
        const i = new Image()
        i.src = `data:image/png;base64,${src}`
        await i.decode()
        const c = document.createElement('canvas')
        c.width = i.width
        c.height = i.height
        const x = c.getContext('2d')!
        x.drawImage(i, 0, 0)
        return x.getImageData(0, 0, c.width, c.height).data
      }
      // per pixel (the paper's grain resampled moves a pixel by a few levels) and the strips' average colour (a panel of
      // its own, lighter or darker than the page, moves it as a whole)
      let max = 0
      let sum = 0
      let n = 0
      const avg = [0, 0, 0]
      for (let k = 0; k < a.length; k++) {
        const [p, q] = [await load(a[k]), await load(b[k])]
        for (let j = 0; j < p.length; j += 4)
          for (let c = 0; c < 3; c++) {
            const v = Math.abs(p[j + c] - q[j + c])
            max = Math.max(max, v)
            sum += v
            avg[c] += p[j + c] - q[j + c]
            n++
          }
      }
      return { max, mean: sum / n, shift: Math.max(...avg.map((v) => Math.abs(v) / (n / 3))) }
    },
    [drawn, bare] as const,
  )
  test.info().annotations.push({ type: 'seam', description: `${what}: max ${d.max}, mean ${d.mean.toFixed(2)}, shift ${d.shift.toFixed(2)}` })
  expect(d.max, `${what}: the page under the held part differs from the page (${JSON.stringify(d)})`).toBeLessThanOrEqual(12)
  expect(d.mean, `${what}: the page under the held part differs from the page (${JSON.stringify(d)})`).toBeLessThanOrEqual(2)
  expect(d.shift, `${what}: the page under the held part lighter or darker than the page (${JSON.stringify(d)})`).toBeLessThanOrEqual(0.6)
}

for (const s of SIZES)
  for (const lang of ['ar', 'en'] as const)
    for (const scale of SCALES) {
      const tag = `${s.key}-${lang}-x${scale}`
      test(`the bar never covers the box ${tag}: first view, the end, the keyboard, after an answer`, async ({ page }) => {
        await open(page, s, lang, scale)
        // first view: nothing scrolled, the bar shown; the held part small
        expect(await page.getByTestId('ask-premium').evaluate((e) => e.scrollTop)).toBe(0)
        await shot(page, `tabbar-${tag}-1-first`)
        const first = await clear(page, 'first view', true)
        expect(first.nav, 'the bar is shown on the start screen').not.toBeNull()
        // what the held box takes over the bar (the bar's own place is there on every page): at most 30 % of the screen
        const over = first.nav!.y - first.held!.y
        test.info().annotations.push({ type: 'held', description: `${Math.round(over)} px over the bar, ${Math.round(first.held!.h)} px with the bar's room, of ${first.vh}` })
        expect(over / first.vh, `the held box ${Math.round(over)} px over the bar, of ${first.vh} px`).toBeLessThanOrEqual(0.3)
        await seamless(page, 'first view')
        // the start screen's end
        await page.getByTestId('ask-premium').evaluate((e) => e.scrollTo({ top: e.scrollHeight }))
        await page.waitForTimeout(1300) // the bar comes back after a second with no scrolling
        await shot(page, `tabbar-${tag}-2-end`)
        await end(page, 'the end')
        await seamless(page, 'the end')
        await privacy(page, 'the privacy line')
        await shot(page, `tabbar-${tag}-2-privacy`)
        await page.getByTestId('ask-premium').evaluate((e) => e.scrollTo({ top: 0 }))
        await page.waitForTimeout(1300)
        // the keyboard as iOS lays it (Safari, the installed app, the shell): over the page, whose size stays; the field
        // focused, nothing under the bar
        await page.locator('.ak textarea#q').focus()
        await settle(page)
        await clear(page, 'the keyboard (iOS)', true)
        // the keyboard as Android and Chrome lay it: the page 260 px shorter (on 320×568 only iOS's way: no such Android)
        if (scale === 1 && s.w >= 360) {
          await page.setViewportSize({ width: s.w, height: s.h - 260 })
          await settle(page)
          await shot(page, `tabbar-${tag}-3-keyboard`)
          await clear(page, 'the keyboard (Android)', true)
          await page.setViewportSize({ width: s.w, height: s.h })
          await settle(page)
        }
        // after an answer
        await page.locator('.ak textarea#q').fill(Q[lang])
        await page.locator('.ak .send').click()
        await expect(page.locator('.ak .card.v2-answer')).toBeVisible({ timeout: 30_000 })
        await settle(page)
        await shot(page, `tabbar-${tag}-4-answer`)
        await clear(page, 'after an answer', false)
      })
    }

// The header's title at the phone's largest text: on one row, clear of the language's pill and the settings button
// (review of 13fbae6e4 §2: «Demander» broke inside the word and reached the pill at 200 %).
for (const lang of ['fr', 'es', 'ru'] as const)
  for (const s of [SIZES[0], SIZES[2]])
    test(`the header's title on one row at 200 % ${s.key}-${lang}`, async ({ page }) => {
      await page.setViewportSize({ width: s.w, height: s.h })
      await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      await page.addInitScript((l) => {
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      }, lang)
      await pastWelcome(page)
      await page.goto('/ask')
      await page.addStyleTag({ content: ':root{--phone-scale:2 !important}' })
      await expect(page.getByTestId('ak-start')).toBeVisible({ timeout: 90_000 })
      await settle(page)
      await shot(page, `title-${s.key}-${lang}-x2`)
      const m = await page.evaluate(() => {
        const r = (el: Element | null) => {
          const b = el!.getBoundingClientRect()
          return { x: b.left, y: b.top, w: b.width, h: b.height }
        }
        const t = document.querySelector('.ak .ph-title')!
        const cs = getComputedStyle(t)
        const range = document.createRange()
        range.selectNodeContents(t)
        return { title: r(t), ink: range.getClientRects().length, line: parseFloat(cs.lineHeight), pill: r(document.querySelector('[data-testid="ak-lang"]')), gear: r(document.querySelector('[data-testid="ak-settings"]')) }
      })
      expect(m.title.h, `one row (${JSON.stringify(m)})`).toBeLessThanOrEqual(m.line * 1.05)
      expect(meets(m.title, m.pill), `the title over the language's pill (${JSON.stringify(m)})`).toBe(false)
      expect(meets(m.title, m.gear), `the title over the settings button (${JSON.stringify(m)})`).toBe(false)
    })

// The time's light under the held box at dawn, by day, at maghrib and by night (second review of 13fbae6e4 §1): at the
// page's end and on the first view the page under the held part is the page's own (seamless), in ar and en at 390×844
// and 320×568.
const TIMES = [
  { light: 'fajr', at: '2026-12-14T05:45:00+03:00' },
  { light: 'morning', at: '2026-12-14T09:00:00+03:00' },
  { light: 'maghrib', at: '2026-12-14T17:20:00+03:00' },
  { light: 'night', at: '2026-12-14T21:00:00+03:00' },
] as const
for (const t of TIMES)
  for (const s of [SIZES[0], SIZES[2]])
    for (const lang of ['ar', 'en'] as const)
      test(`the page's own paper under the held box: ${t.light} ${s.key}-${lang}`, async ({ page }) => {
        await open(page, s, lang, 1, t.at)
        await expect(page.getByTestId('ask-premium')).toHaveAttribute('data-light', t.light)
        await seamless(page, `${t.light} first view`)
        await page.getByTestId('ask-premium').evaluate((e) => e.scrollTo({ top: e.scrollHeight }))
        await page.waitForTimeout(1300)
        await shot(page, `under-${t.light}-${s.key}-${lang}-end`)
        await seamless(page, `${t.light} the end`)
      })

// PROBE, never merged
test.only('PROBE paper', async ({ page }, info) => {
  const t = TIMES.find((x) => x.light === 'night')!
  await open(page, SIZES[2], 'ar', 1, t.at)
  await page.getByTestId('ask-premium').evaluate((e) => e.scrollTo({ top: e.scrollHeight }))
  await page.waitForTimeout(1300)
  const a = await page.screenshot({ animations: 'disabled' })
  await page.getByTestId('ak-composer').evaluate((e) => ((e as HTMLElement).style.visibility = 'hidden'))
  const b = await page.screenshot({ animations: 'disabled' })
  await info.attach('with', { body: a, contentType: 'image/png' })
  await info.attach('without', { body: b, contentType: 'image/png' })
  console.log('SEEN boxes', JSON.stringify(await boxes(page)))
  console.log('SEEN edge', JSON.stringify(await page.evaluate(() => { const out: string[] = []; for (const x of [4, 6, 8, 312, 314, 316]) for (let y = 440; y < 568; y += 6) { const e = document.elementFromPoint(x, y); const s = `${e?.tagName}.${(e as HTMLElement)?.className}`; if (out.at(-1)?.split('|')[1] !== s) out.push(`${x},${y}|${s}`) } return out })))
})
