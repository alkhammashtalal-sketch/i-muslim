import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { ALL_LANGS } from '../../shared/langs'

// The clipping check in the 27 languages not yet checked on the new home (add-on 0072-add230 §1, decision 263(هـ)):
// the sky top was checked in ar, en, ml, de and ta (e2e/home-sky-0072-add220.spec.ts), the cards in the 32 at 200 %
// (e2e/home-wcard-0072-add220.spec.ts). Here, in every other language, at the default text size and the largest
// (200 %, the phone's AX3: web/src/text-size.ts), on the iPhone 16 Pro Max (440 × 956) and the SE (375 × 667):
//   the sky top (the date block, the weather line, the Maghrib pill, the rain line, the qibla label, the top bar),
//   the no-city and offline states, the looks sheet with «الشكل السابق», the «تراجع» toast, and the bottom bar.
// It fails on any text clipped (a box narrower than its text, a clamp, a line cut by a clipping ancestor), any text
// running outside its button, pill, card or the screen, two lines of the date block over each other, and any button
// smaller than 44 × 44.
//   npm run build:native && npx vite preview --mode native --port <port>, then:
//   BASE_URL=http://127.0.0.1:<port> [CLIP_LANGS=fr,ru] [CLIP_SHOTS=<dir>] npx playwright test e2e/clip27-0072-add230.spec.ts --project mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: false })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.setTimeout(180_000)

const CHECKED = ['ar', 'en', 'ml', 'de', 'ta']
const LANGS = process.env.CLIP_LANGS ? process.env.CLIP_LANGS.split(',') : ALL_LANGS.filter((l) => !CHECKED.includes(l))
const SIZES = ['100%', '200%'] as const
const PHONES = { promax: { width: 440, height: 956 }, se: { width: 375, height: 667 } } as const
const SHOTS = process.env.CLIP_SHOTS ?? ''
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
/** Riyadh on 20 November 2026: Maghrib 17:05; a thunderstorm, so the weather line, the pill and the rain line show. */
const AT = '2026-11-20T17:06:00+03:00'
const STORM = { cloud: 98, precip: 2.4, code: 95, temp: 18 }

test('the 27 languages are the 32 less the five already checked', () => {
  expect(ALL_LANGS.length).toBe(32)
  if (!process.env.CLIP_LANGS) expect(LANGS.length).toBe(27)
})

async function setup(page: Page, o: { lang: string; size: string; place: boolean; look?: string; history?: string[] }) {
  await page.clock.setFixedTime(new Date(AT))
  const t0 = Date.parse(AT) - 24 * 3600_000
  const time = Array.from({ length: 72 }, (_, i) => new Date(t0 + i * 3600_000).toISOString().slice(0, 13) + ':00')
  const col = (k: keyof typeof STORM) => time.map(() => STORM[k])
  await page.route('https://api.open-meteo.com/**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ hourly: { time, cloud_cover: col('cloud'), precipitation: col('precip'), weather_code: col('code'), temperature_2m: col('temp') } }) }),
  )
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|api\.open-meteo\.com)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(
    ([place, look, lang, history, size]) => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1')
        localStorage.setItem('muslim.welcome.v1', '1')
        if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
        else localStorage.removeItem('muslim.place.v1')
        const s: Record<string, unknown> = { lang, content: lang, fontSize: 'md', simple: false }
        // «السماء», the default this spec was written for (add220 §4); the default is «السماء في المحراب» since add255 §2
        s.look = look ?? 'sky'
        if (history) s.lookHistory = history
        localStorage.setItem('imuslim.settings.v1', JSON.stringify(s))
      }
      // the largest text: the root at 200 %, as the phone's AX3 sets it (CSSOM, so the native build's CSP allows it)
      if (size !== '100%') {
        const apply = () => document.documentElement && (document.documentElement.style.setProperty('font-size', size, 'important'), true)
        if (!apply()) new MutationObserver((_, mo) => apply() && mo.disconnect()).observe(document, { childList: true, subtree: true })
      }
    },
    [o.place ? RIYADH : null, o.look ?? null, o.lang, o.history ?? null, o.size] as const,
  )
}

async function open(page: Page, lang: string, drawn = true) {
  await page.goto(`/?lang=${lang}`)
  await page.locator('[data-testid=sky-full]').waitFor({ timeout: 30_000 })
  if (drawn)
    await page.waitForFunction(() => {
      const c = document.querySelector<HTMLCanvasElement>('.sf-base')
      return !!c && c.width > 200 && !document.querySelector('.sf-wait')
    }, null, { timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
}

/**
 * The gates inside the boxes `scopes` (CSS selectors): every element with its own text, and every button.
 * - clipped: its text wider than its box (overflow not visible, so an ellipsis counts), or taller under a clip/clamp;
 * - cut: a line of its text outside the nearest ancestor that clips;
 * - outside: a line of its text outside its own button, link, pill, chip, card or toast, or outside the screen; in a
 *   frame the app centres by its letters' ink (src/v2/ink-nudge.ts writes the padding on it), up and down the letters as
 *   drawn, wholly inside with no pixel of grace: the font's line box stands off the middle there by design (CLAUDE.md §8
 *   «القياس بالحبر الفعلي للحروف لا بصندوق السطر»), and at 200 % it is taller than the 44 px pill whose letters fill 30;
 * - small: a button, a radio or a bar link under 44 × 44;
 * - over: two lines of the sky's date block over each other.
 */
async function gates(page: Page, scopes: string[], where: string) {
  return page.evaluate(
    ([scopes, where]) => {
      const bad: string[] = []
      const vis = (e: Element) => {
        const r = e.getBoundingClientRect()
        const cs = getComputedStyle(e)
        return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.01
      }
      const name = (e: Element) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}${(e as HTMLElement).dataset.testid ? `[${(e as HTMLElement).dataset.testid}]` : ''}`
      const say = (e: Element) => (e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)
      const BOX = 'button, a, [role=button], [role=radio], [role=status], .sf-pill, .sf-offline, .sf-qibla-label, .v2-look-prev, .look-toast, .v2-look, nav.v2-nav a'
      const W = innerWidth
      const pen = document.createElement('canvas').getContext('2d')!
      /** A line's letters as drawn, up and down: from the baseline of its line box, by the font's own measure of its words. */
      const inkOf = (text: string, cs: CSSStyleDeclaration, q: DOMRect) => {
        pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        pen.direction = cs.direction as CanvasDirection
        const m = pen.measureText(text.trim())
        const base = q.top + (q.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
        return { top: base - m.actualBoundingBoxAscent, bottom: base + m.actualBoundingBoxDescent }
      }
      for (const sel of scopes)
        for (const root of document.querySelectorAll(sel)) {
          if (!vis(root)) continue
          const all = [root, ...root.querySelectorAll('*')]
          for (const e of all) {
            if (!vis(e) || e.closest('[aria-hidden=true], .sr-only, svg')) continue
            const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim())
            const cs = getComputedStyle(e)
            if (own.length) {
              const el = e as HTMLElement
              if (cs.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) bad.push(`${where} clipped: ${name(e)} «${say(e)}» ${el.scrollWidth} > ${el.clientWidth}`)
              if ((cs.overflowY === 'hidden' || cs.overflowY === 'clip' || cs.webkitLineClamp !== 'none') && el.scrollHeight > el.clientHeight + 2)
                bad.push(`${where} clipped: ${name(e)} «${say(e)}» height ${el.scrollHeight} > ${el.clientHeight}`)
              // the text's own lines against its box, its clipping ancestor and the screen
              const box = e.closest(BOX)
              const b = box?.getBoundingClientRect()
              // the nearest ancestor that does not let its content show past it (a scrolling box shows it by scrolling)
              const cuts = (x: Element) => getComputedStyle(x).overflowX !== 'visible' || getComputedStyle(x).overflowY !== 'visible'
              let clip: Element | null = e.parentElement
              while (clip && !cuts(clip)) clip = clip.parentElement
              const c = clip && clip !== document.documentElement && clip !== document.body ? clip.getBoundingClientRect() : null
              // each axis on its own: a sheet that scrolls down and hides across cuts only across
              const ccs = clip ? getComputedStyle(clip) : null
              const cutX = !!ccs && /hidden|clip/.test(ccs.overflowX)
              const cutY = !!ccs && /hidden|clip/.test(ccs.overflowY)
              for (const n of own) {
                const range = document.createRange()
                range.selectNodeContents(n)
                for (const q of range.getClientRects()) {
                  if (q.width < 1) continue
                  if (q.left < -1 || q.right > W + 1) bad.push(`${where} outside the screen: ${name(e)} «${say(e)}» (${Math.round(q.left)}–${Math.round(q.right)} of 0–${W})`)
                  // (a frame with ink-nudge.ts's padding on it, one line of words)
                  const ink = (box as HTMLElement | null)?.style.paddingTop && range.getClientRects().length === 1 ? inkOf(n.textContent!, cs, q) : null
                  if (b && (q.left < b.left - 1 || q.right > b.right + 1 || (ink ? ink.top < b.top || ink.bottom > b.bottom : q.top < b.top - 2 || q.bottom > b.bottom + 2)))
                    bad.push(`${where} outside its box ${name(box!)}: «${say(e)}» (${Math.round(q.left)},${Math.round(q.top)}–${Math.round(q.right)},${Math.round(q.bottom)} of ${Math.round(b.left)},${Math.round(b.top)}–${Math.round(b.right)},${Math.round(b.bottom)})`)
                  if (c && ((cutX && (q.left < c.left - 1 || q.right > c.right + 1)) || (cutY && (q.top < c.top - 2 || q.bottom > c.bottom + 2))))
                    bad.push(`${where} cut by ${name(clip!)}: «${say(e)}»`)
                }
              }
            }
            if (e.matches('button, [role=radio], nav.v2-nav a, .sf-date > a')) {
              const r = e.getBoundingClientRect()
              if (r.width < 44 - 0.5 || r.height < 44 - 0.5) bad.push(`${where} small: ${name(e)} «${say(e)}» ${Math.round(r.width)} × ${Math.round(r.height)}`)
            }
          }
        }
      // the date block: its lines never over each other, and inside the sky
      const sky = document.querySelector('[data-testid=sky-full]')
      if (sky && scopes.some((s) => s.includes('sky-full'))) {
        const lines = [...sky.querySelectorAll('.sf-date > *, .sf-qibla-label')].filter(vis)
        const rs = lines.map((e) => e.getBoundingClientRect())
        for (let i = 0; i < rs.length; i++)
          for (let j = i + 1; j < rs.length; j++) {
            const a = rs[i]
            const b = rs[j]
            const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left)
            const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
            if (ox > 2 && oy > 2 && !lines[i].contains(lines[j]) && !lines[j].contains(lines[i])) bad.push(`${where} over: «${say(lines[i])}» and «${say(lines[j])}» (${Math.round(oy)} px)`)
          }
      }
      return bad
    },
    [scopes, where] as const,
  )
}

const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled' })
}

const TOP = ['[data-testid=sky-full]', 'header.topbar']
const BAR = ['nav.v2-nav']

for (const lang of LANGS)
  for (const [phone, viewport] of Object.entries(PHONES))
    for (const size of SIZES)
      test(`no clipped text: ${lang}, ${phone}, ${size}`, async ({ page, context }) => {
        await page.setViewportSize(viewport)
        const tag = `${lang}-${phone}-${size.replace('%', '')}`
        const bad: string[] = []
        // 1. the sky top at Maghrib in a storm: the date block, the weather line, the pill, the rain line; the bar
        await setup(page, { lang, size, place: true })
        await open(page, lang)
        await expect(page.locator('[data-testid=sky-weather-line]')).toBeVisible({ timeout: 15_000 })
        bad.push(...(await gates(page, [...TOP, ...BAR], 'top')))
        await shot(page, `top-${tag}`)
        // 2. offline: the chip
        await context.setOffline(true)
        await expect(page.locator('[data-testid=sky-offline]')).toBeVisible()
        bad.push(...(await gates(page, TOP, 'offline')))
        await shot(page, `offline-${tag}`)
        await context.setOffline(false)
        await page.close()

        // 3. no city: the stand-in line and «حدّد مدينتك»
        const p2 = await context.newPage()
        await p2.setViewportSize(viewport)
        await setup(p2, { lang, size, place: false })
        await open(p2, lang)
        await expect(p2.locator('[data-testid=sky-set-city]')).toBeVisible()
        bad.push(...(await gates(p2, TOP, 'no city')))
        await shot(p2, `nocity-${tag}`)
        await p2.close()

        // 4. the looks sheet with «الشكل السابق» and «وقبله», then the toast with «تراجع»
        const p3 = await context.newPage()
        await p3.setViewportSize(viewport)
        await setup(p3, { lang, size, place: true, look: 'viewer', history: ['sky', 'khalil'] })
        await open(p3, lang, false)
        await p3.locator('.topbar.v2 .v2-icon-btn').last().click()
        const sheet = p3.locator('[data-testid=home-look-settings]')
        await sheet.scrollIntoViewIfNeeded()
        await expect(p3.locator('[data-testid=look-prev]')).toBeVisible()
        bad.push(...(await gates(p3, ['[data-testid=home-look-settings]'], 'looks')))
        await shot(p3, `looks-${tag}`)
        await p3.locator('[data-testid=look-back]').click()
        await expect(p3.locator('[data-testid=look-toast] [role=status]')).not.toBeEmpty()
        bad.push(...(await gates(p3, ['[data-testid=look-toast]'], 'toast')))
        await shot(p3, `toast-${tag}`)
        await p3.close()

        const uniq = [...new Set(bad)]
        test.info().annotations.push({ type: 'clip', description: JSON.stringify({ lang, phone, size, bad: uniq.length }) })
        expect(uniq, uniq.join('\n')).toEqual([])
      })
