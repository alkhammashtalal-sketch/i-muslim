// «الإعدادات» in «حبر» (all-pages-1224/screens/settings.png; web/src/theme/settings), on a build with VITE_THEME_INK=on and
// VITE_POLISH_SETTINGS=on, in Chrome. It is a page over the page it was opened from (the home here), one in both styles, so its
// checks are its own beside ink-screens-1224.spec.ts's:
//   1 the home under it is a home again as it closes: its mark on the root lifted while the page is open (ink-runtime.ts
//     coverHome), and back;
//   2 the style changed inside it: the page stays, what was typed and the place it was scrolled to with it, both ways, and the
//     choice kept where it was;
//   3 every text and name of «مزخرف» in «حبر», in four languages;
//   4 the contrast of every text by day and by night, 4.5 and over;
//   5 at 320 points, at the phone's text size and at 1.5 of it: nothing past the edge, cut, or under the clock;
//   6 44 to the finger, and its framed words centred by their ink;
//   7 «اللغة», which it opens, is a page of «حبر»; the one the welcome opens keeps its look (a locked first screen, CLAUDE.md §8).
//   BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/ink-settings-1224.spec.ts --project=mobile
import { expect, test, type Page } from '@playwright/test'
import { inkCentred } from './helpers/ink'
import { openSettings } from './helpers/look'
import { pastWelcome } from './past-welcome'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(600_000)

const AT = { day: '2026-12-15T13:05:00+03:00', night: '2026-12-15T21:38:00+03:00' } as const
const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps', country: 'SA' }
type Style = 'ink' | 'ornate'

let handled = false
async function open(page: Page, o: { style: Style; lang?: string; at?: keyof typeof AT; w?: number; h?: number; safe?: number; text?: number }) {
  const { style, lang = 'ar', at = 'day', w = 390, h = 844, safe = 47, text = 1 } = o
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: safe, bottom: safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.setFixedTime(new Date(AT[at]))
  if (!handled) {
    handled = true
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await pastWelcome(page)
  }
  const store = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
    'muslim.style.v1': JSON.stringify({ style, appearance: 'auto' }),
  }
  await page.goto('about:blank')
  await page.goto('/today/times')
  await page.evaluate((s) => {
    localStorage.clear()
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
  }, store)
  await page.goto('about:blank')
  await page.goto('/')
  if (text !== 1) await page.evaluate((px) => document.documentElement.style.setProperty('font-size', `${px}px`, 'important'), 16 * text)
  await openSettings(page)
  const box = page.getByTestId('settings-premium')
  await expect(box).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('settings-language')).toBeVisible()
  await expect(page.getByTestId('style-settings')).toBeAttached({ timeout: 30_000 })
  await expect(box).toHaveClass(style === 'ink' ? /sp-inked/ : /sp-ornate/)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
}
test.beforeEach(() => {
  handled = false
})
const MAIN = '[data-testid="settings-premium"] .sp-main'
const isHome = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute('data-ink-home'))

test('1. over the home: a page of «حبر» while it is open, the home as it was once it closes', async ({ page }) => {
  await open(page, { style: 'ink' })
  expect(await isHome(page)).toBe(false)
  const box = page.getByTestId('settings-premium')
  expect(await box.evaluate((e) => [getComputedStyle(e).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()])).toEqual(['rgb(244, 239, 229)', '#f4efe5'])
  await box.locator('.ik-back').click()
  await expect(box).toBeHidden()
  expect(await isHome(page)).toBe(true)
  // and again, by the phone's own way out
  await openSettings(page)
  await expect(box).toBeVisible()
  expect(await isHome(page)).toBe(false)
  await page.keyboard.press('Escape')
  await expect(box).toBeHidden()
  expect(await isHome(page)).toBe(true)
})

test('2. the style changed inside it: the page, what is typed and the place it is at stay, both ways; the choice kept where it was', async ({ page }) => {
  await open(page, { style: 'ink' })
  const box = page.getByTestId('settings-premium')
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.style.v1') ?? '{}').style)
  /** How far the chosen card is from the top of the screen: what the reader is looking at must not jump away. */
  const top = () => box.locator('[data-style-choice="ornate"]').evaluate((e) => Math.round(e.getBoundingClientRect().top))
  await box.locator('[data-style-choice="ornate"]').scrollIntoViewIfNeeded()
  for (const [k, cls] of [
    ['ornate', /sp-ornate/],
    ['ink', /sp-inked/],
  ] as const) {
    await box.locator(`[data-style-choice="${k}"]`).click()
    await expect(box).toHaveClass(cls)
    expect(await kept()).toBe(k)
    await page.waitForTimeout(400)
    const y = await top()
    expect(y, `${k}: the cards still on the screen`).toBeGreaterThan(-60)
    expect(y, `${k}: the cards still on the screen`).toBeLessThan(700)
  }
  await box.getByTestId('sp-search').fill('الخط')
  await expect(box.getByTestId('sp-count')).toBeVisible()
  const n = await box.getByTestId('sp-count').innerText()
  await page.evaluate(() => {
    const k = 'muslim.style.v1'
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), style: 'ornate' }))
  })
  await expect(box.getByTestId('sp-search')).toHaveValue('الخط')
  await expect(box.getByTestId('sp-count')).toHaveText(n)
})

const words = (page: Page) =>
  page.getByTestId('settings-premium').evaluate((box) => {
    const flat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, ' ').trim()
    const runs: string[] = []
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
    let all = ''
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.parentElement?.closest('style, .bd-thumb')) continue
      all += n.textContent
      const s = flat(n.textContent ?? '')
      if (s) runs.push(s)
    }
    const names = [...box.querySelectorAll('[aria-label]')].map((e) => flat(e.getAttribute('aria-label')!)).filter(Boolean)
    return { runs, all: `${flat(all)} \u0001 ${names.join(' \u0001 ')}`, names, roles: [...box.querySelectorAll('button, a[href], input, [role="switch"], [role="radio"]')].length }
  })
test('3. every text, name and control of «مزخرف» is in «حبر», in four languages', async ({ page }) => {
  const bad: string[] = []
  for (const lang of ['ar', 'en', 'de', 'ur']) {
    await open(page, { style: 'ornate', lang })
    const was = await words(page)
    await open(page, { style: 'ink', lang })
    const now = await words(page)
    expect(was.runs.length, lang).toBeGreaterThan(50)
    for (const r of new Set([...was.runs, ...was.names])) if (!now.all.includes(r)) bad.push(`${lang}: «${r}»`)
    // «المظهر» (four choices) is «حبر»'s own block, in either page only while the style is «حبر»
    if (now.roles < was.roles) bad.push(`${lang}: ${was.roles} controls, ${now.roles} now`)
  }
  expect(bad).toEqual([])
})

const steps = async (page: Page, each: () => Promise<void>) => {
  for (let k = 0; k < 14; k++) {
    await each()
    const more = await page.locator(MAIN).evaluate((e) => {
      const was = e.scrollTop
      e.scrollTop += e.clientHeight * 0.75
      return e.scrollTop > was + 1
    })
    if (!more) return
    await page.waitForTimeout(120)
  }
}
test('4. the contrast of every text with the page’s ground, by day and by night: 4.5 and over', async ({ page }) => {
  const bad: string[] = []
  let n = 0
  for (const at of ['day', 'night'] as const) {
    await open(page, { style: 'ink', at })
    // the ground is one colour under every row (settings-ink.css), and the light over it only the top's: the darker of the
    // two by day and the lighter by night is measured with the pixel the row stands on
    await steps(page, async () => {
      const tag = await page.addStyleTag({ content: '[data-testid="settings-premium"] * { color: transparent !important; -webkit-text-fill-color: transparent !important }' })
      const ground = (await page.screenshot({ animations: 'disabled', caret: 'hide' })).toString('base64')
      await tag.evaluate((e) => e.remove())
      const got = await page.evaluate(async (src) => {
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
        const box = document.querySelector('[data-testid="settings-premium"]')!
        const head = box.querySelector('.ik-head')!.getBoundingClientRect().bottom
        const out: { text: string; ratio: number }[] = []
        const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
        for (let t = walk.nextNode(); t; t = walk.nextNode()) {
          const p = t.parentElement!
          // (the two styles' still pictures and the looks' thumbnails are pictures)
          if (!t.textContent?.trim() || p.closest('.sts-prev, .bd-thumb, :disabled')) continue
          const range = document.createRange()
          range.selectNodeContents(t)
          const r = range.getBoundingClientRect()
          const cut = p.closest('.v2-set-section > h3')
          if (r.width < 4 || (cut && cut.clientWidth < 4) || (!p.closest('.ik-head') && (r.top < head + 24 || r.bottom > innerHeight - 24))) continue
          const d = g.getImageData(...([r.left * k, r.top * k, Math.max(1, r.width * k), Math.max(1, r.height * k)].map(Math.round) as [number, number, number, number])).data
          const px: number[][] = []
          for (let i = 0; i < d.length; i += 28) px.push([d[i], d[i + 1], d[i + 2]])
          px.sort((a, b) => lum(a) - lum(b))
          const under = px[px.length >> 1]
          let alpha = 1
          for (let e: Element | null = p; e; e = e.parentElement) alpha *= Number(getComputedStyle(e).opacity)
          const m = (getComputedStyle(p).color.match(/[\d.]+/g) ?? []).map(Number)
          alpha *= m[3] ?? 1
          const [a, b] = [lum([0, 1, 2].map((i) => m[i] * alpha + under[i] * (1 - alpha))), lum(under)].sort((u, v) => v - u)
          out.push({ text: `${p.tagName.toLowerCase()}.${String(p.className).split(' ')[0]} «${t.textContent.trim().slice(0, 24)}»`, ratio: (a + 0.05) / (b + 0.05) })
        }
        return out
      }, ground)
      for (const t of got) {
        n++
        if (t.ratio < 4.5) bad.push(`${at}: ${t.text} ${t.ratio.toFixed(2)}`)
      }
    })
  }
  expect(n, 'texts measured').toBeGreaterThan(80)
  expect([...new Set(bad)]).toEqual([])
})

test('5. at 320 points, at the phone’s text size and at 1.5 of it: nothing past the edge, cut, or under the clock', async ({ page }) => {
  const bad: string[] = []
  for (const text of [1, 1.5])
    for (const lang of ['ar', 'de', 'ur', 'bn']) {
      await open(page, { style: 'ink', lang, text, w: 320, h: 568, safe: 20 })
      const got = await page.getByTestId('settings-premium').evaluate((box) => {
        const out: string[] = []
        const main = box.querySelector('.sp-main')!
        if (main.scrollWidth > main.clientWidth + 1) out.push(`the page is ${main.scrollWidth} wide`)
        const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const p = n.parentElement!
          // (what a screen reader alone is told, «تُفتح في المتصفح», is cut by its own way of being hidden)
          if (!n.textContent?.trim() || p.closest('.sts-prev, .bd-thumb, .sr-only') || !p.checkVisibility()) continue
          const cs = getComputedStyle(p)
          const s = n.textContent.trim().slice(0, 28)
          const range = document.createRange()
          range.selectNodeContents(n)
          const hidden = p.closest('.v2-set-section > h3')
          if (hidden && hidden.clientWidth < 4) continue
          for (const r of range.getClientRects()) {
            if (r.width < 2) continue
            if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`past the edge: «${s}»`)
            if (p.closest('.ik-head') && r.top < 19) out.push(`under the clock: «${s}»`)
          }
          if ((cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && p.scrollWidth > p.clientWidth + 1) out.push(`cut: «${s}»`)
        }
        return [...new Set(out)]
      })
      for (const b of got) bad.push(`${lang} ×${text}: ${b}`)
    }
  expect(bad).toEqual([])
})

test('6. 44 to the finger; the title in the middle; the framed words centred by their ink', async ({ page }) => {
  const bad: string[] = []
  for (const lang of ['ar', 'en']) {
    await open(page, { style: 'ink', lang })
    const box = page.getByTestId('settings-premium')
    const small = await box.evaluate((b) => {
      const out: string[] = []
      for (const e of b.querySelectorAll<HTMLElement>('a[href], button, input, [role="switch"]')) {
        if (!e.checkVisibility() || (e.matches('a') && getComputedStyle(e).display === 'inline')) continue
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
      const g = document.createRange()
      g.selectNodeContents(b.querySelector('.ik-title')!)
      const r = g.getBoundingClientRect()
      if (Math.abs(r.left + r.width / 2 - innerWidth / 2) > 1) out.push(`the title ${(r.left + r.width / 2 - innerWidth / 2).toFixed(1)} from the middle`)
      return [...new Set(out)]
    })
    for (const s of small) bad.push(`${lang}: ${s}`)
    const frames = box.locator('.sp-seg button').filter({ visible: true })
    for (let i = 0; i < (await frames.count()); i++) for (const b of (await inkCentred(page, frames.nth(i), 'both')).bad) bad.push(`${lang}: ${b}`)
  }
  expect(bad).toEqual([])
})

test('7. «اللغة» from the settings in «حبر»; from the welcome as it was', async ({ page }) => {
  await open(page, { style: 'ink' })
  await page.getByTestId('settings-language').click()
  await expect(page.getByTestId('lang-ink')).toBeVisible({ timeout: 30_000 })
  expect(await isHome(page)).toBe(false)
  await page.getByTestId('lang-ink').locator('.ik-back').click()
  await expect(page.getByTestId('lang-ink')).toHaveCount(0)
  // the welcome as on a first run, not passed this time: its own button to the picker
  await page.removeLocatorHandler(page.getByTestId('welcome-start'))
  await page.evaluate(() => localStorage.removeItem('muslim.welcome.v1'))
  await page.goto('about:blank')
  await page.goto('/')
  await page.getByTestId('welcome-lang').click({ timeout: 30_000 })
  await expect(page.locator('.lp-row').first()).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(600)
  expect(await isHome(page)).toBe(true)
  await expect(page.getByTestId('lang-ink')).toHaveCount(0)
})
