import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred } from './helpers/ink'
import { pastWelcome } from './past-welcome'
import { LIGHTS, skyLightLayers, type Light } from '../src/v2/daily/names/time-light'
import { paperLightLayers } from '../src/v2/daily/names/paper-light'

// CLAUDE.md §8 breaches older than the recent work, found by the audits on ramadan-148 (item rules8-1224:
// relay/w1/0072-review-queue/occasions-boards/README.md and design-audit/design-system/impl/after-merge/ink-rules.txt),
// held fixed here:
//   centre   the framed texts and icons centred by their ink (Talal 3 Dec 09:43): the gap above and under the ink within
//            1.5 px or 4 % of the frame's height (and across for the centred ones), in ar, en, ur and fr, at 390:
//            the home's «العربية», settings and occasion line and its bands' titles, the welcome's «العربية», the bar's
//            language button, «اقرأ», «شغّل البوصلة», the sources' rows, the Quran's shortcuts, the times' «الآن», buttons
//            and source line (each icon measured with its words: e2e/helpers/ink.ts `icons`);
//   light    «ضوء الوقت» on the prayer times (Talal 4 Dec 11:06): the widget's state on the screen (day-clock.ts), by day
//            the paper's light of the hour, by night the sky (the lapis, SkyLight's night, the widget's stars) under the
//            whole screen and its status area, the words off the cards in the paper's colour; every line off the cards,
//            links and buttons too, AA from the page's top to its foot, wherever it stands as the page scrolls over the
//            light; as the iPhone app too (the adhan's source link, the countdown's lines, the clock and the battery);
//            the paper plain with no city; nothing moves;
//   gap      the library's links at least 8 pt apart (16 Dec §7.3), each by what it paints, its lists open;
//   latin    no Latin inside an Arabic line of «المصادر» and «المكتبة» (§8): a Latin name stands in its own element.
// On the store's build alone (web/scripts/gate-specs.mjs): in the premium one a phone with no look kept opens in «حبر», whose pages are
// others (ink-rules-140, ink-screens-1224).
//   cd web && npx vite --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/rules8-1224.spec.ts --project=mobile --workers=1
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })

const SHOTS = process.env.SHOTS ?? ''
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const DAY = '2026-10-22'
const TIMES: Record<Light, string> = { fajr: '05:05', morning: '08:00', dhuhr: '12:15', asr: '15:45', maghrib: '17:40', night: '21:30' }
const at = (hhmm: string) => new Date(`${DAY}T${hhmm}:00+03:00`)
const RTL = new Set(['ar', 'ur'])

const routed = new WeakSet<Page>()
let seeds = 0
async function open(page: Page, lang: string, route: string, o: { time?: string; welcome?: boolean; place?: null } = {}) {
  await page.clock.setFixedTime(at(o.time ?? '21:30'))
  if (!routed.has(page)) {
    routed.add(page)
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    // the server's routes only (a dev server's modules live under /src/api/ too)
    await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  }
  // each open seeds the store once, the latest seed alone (the earlier opens' scripts stand aside)
  const n = ++seeds
  await page.addInitScript(
    ([lang, place, welcome, n]) => {
      if (location.protocol === 'about:') return
      const was = Number(sessionStorage.getItem('rules8-seeded') ?? 0)
      if (was >= (n as number)) return
      sessionStorage.setItem('rules8-seeded', String(n))
      localStorage.clear()
      if (!welcome) localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
    },
    [lang, o.place === null ? null : RIYADH, !!o.welcome, n] as const,
  )
  await page.goto('about:blank')
  await page.goto(route)
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.evaluate(() => document.fonts.ready)
  // the lazy measure (ink-nudge.ts) after the fonts, and its 120 ms pace
  await page.waitForTimeout(900)
}

/** The iPhone app as e2e/v2-0072-adhan-player.spec.ts shows it (Capacitor's platform «ios», the app's plugins answered in
 *  the page): the adhans it carries, so their source line; a phone that can show the Lock Screen's countdown but has it
 *  off, so its line; and each status-bar style asked for, kept in `__bars`. */
async function asIosApp(page: Page) {
  await pastWelcome(page)
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>
    const bars: string[] = []
    w.__bars = bars
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    const answers: Record<string, Record<string, (o?: { style?: string }) => unknown>> = {
      AlertSounds: { status: () => ({ ready: {} }), prepare: () => ({ ok: true }), channels: () => ({ ready: {} }) },
      LocalNotifications: { checkPermissions: () => ({ display: 'granted' }), getPending: () => ({ notifications: [] }), cancel: () => ({}), schedule: () => ({ notifications: [] }) },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
      PrayerCountdown: { available: () => ({ supported: true, enabled: false, active: false }) },
      StatusBar: { setStyle: (o) => (bars.push(o?.style ?? ''), {}), show: () => ({}), hide: () => ({}) },
    }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, o?: { style?: string }) => answers[plugin]?.[method]?.(o) ?? {},
      nativeCallback: () => 'cb',
    }
  })
}

const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled' })
}

/** The screens and their frames: [route, selector, axes, at least this many measured (in every language)]. */
const FRAMES: { key: string; route: string; welcome?: boolean; sel: string; axes: 'y' | 'both'; min: number }[] = [
  { key: 'home', route: '/', sel: '.mh-lang, .mh-set, .mh-occ', axes: 'both', min: 3 },
  { key: 'home-band', route: '/', sel: '.mh-band-h', axes: 'y', min: 1 },
  { key: 'welcome', route: '/', welcome: true, sel: '.wl-lang-pill', axes: 'both', min: 1 },
  { key: 'bar', route: '/quran', sel: '.topbar .v2-lang-pill', axes: 'both', min: 1 },
  { key: 'quran', route: '/quran', sel: '.rd-shortcut', axes: 'y', min: 3 },
  { key: 'library', route: '/books', sel: '.lib-actions .sr-btn', axes: 'both', min: 3 },
  { key: 'qibla', route: '/today/qibla', sel: '.dt-qibla .dt-btn', axes: 'both', min: 1 },
  { key: 'sources', route: '/sources', sel: '.sr-row', axes: 'y', min: 10 },
  { key: 'times', route: '/today/times', sel: '.dt-now-tag, .dt-btn, .dt-chip', axes: 'both', min: 1 },
  { key: 'times-source', route: '/today/times', sel: '.dt-source', axes: 'y', min: 1 },
]

for (const lang of ['ar', 'en', 'ur', 'fr'])
  test(`centre: the audits' frames by their ink, ${lang}`, async ({ page }) => {
    // Measured on the Mac only: the ink is the font engine's. On the Mac (24 December, ca9946ada) every frame passes in
    // the four languages; on Linux the same CSS draws the text 1.5–2 px off in the same frames (run 24 December). The
    // limit stays as it is, and the Mac's run before every release measures it.
    test.skip(process.platform === 'linux', 'the ink is measured with the Mac\'s font engine (Linux draws it 1.5–2 px off)')
    test.setTimeout(600_000)
    const bad: string[] = []
    const rows: string[] = []
    for (const f of FRAMES) {
      await open(page, lang, f.route, { welcome: f.welcome })
      if (f.welcome) await page.locator('.wl-drawn').waitFor({ timeout: 15000 })
      // the page read (a lazy chunk), so a slow machine never measures an empty one
      await page.locator(f.sel).first().waitFor({ timeout: 30000 }).catch(() => undefined)
      const r = await inkCentred(page, page.locator(f.sel), f.axes, { icons: true })
      rows.push(...r.all.map((x) => `${f.key} «${x.label}» ${x.above.toFixed(1)}/${x.under.toFixed(1)} ${x.start.toFixed(1)}/${x.end.toFixed(1)} in ${x.h}${x.off ? ' OFF' : ''}`))
      if (r.n < f.min) bad.push(`${f.key}: ${r.n} frames measured, ${f.min} at least`)
      await shot(page, `centre-${f.key}-${lang}`)
      bad.push(...r.bad.map((b) => `${f.key}: ${b}`))
    }
    if (process.env.RULES8_OUT) {
      fs.mkdirSync(process.env.RULES8_OUT, { recursive: true })
      fs.writeFileSync(path.join(process.env.RULES8_OUT, `centre-${lang}.txt`), rows.join('\n') + '\n')
    }
    expect(bad, `${lang}: off the middle by their ink`).toEqual([])
  })

/** Each layer as the page holds it equals the one expected (both read back through the browser's own serializer). */
async function sameLayers(page: Page, sel: string, want: { background: string; blend: string }[]) {
  const got = await page.evaluate(
    ([sel, want]) => {
      const els = [...document.querySelectorAll<HTMLElement>(sel)]
      const norm = (bg: string) => {
        const d = document.createElement('span')
        d.style.background = bg
        return d.style.background
      }
      return { n: els.length, bad: els.flatMap((e, i) => (!want[i] || e.style.background !== norm(want[i].background) || getComputedStyle(e).mixBlendMode !== want[i].blend ? [`${i}: ${e.style.background} ${getComputedStyle(e).mixBlendMode}`] : [])) }
    },
    [sel, want] as const,
  )
  expect(got.n).toBe(want.length)
  expect(got.bad).toEqual([])
}

/** The words of the screen off its cards against their ground, links and buttons too: each line where it stands from the
 *  page's top to its foot (the light is held to the screen, so a line's ground changes as the page scrolls under it): the
 *  texts made transparent, the ground under each line read from the screen, its worst tenth against the text's colour;
 *  4.5, or 3 for large text. A line never seen clear of what floats over the page is a miss, not a pass. `lines`: the
 *  lines measured, each with its lowest. */
async function offCardContrast(page: Page) {
  const worst = new Map<string, { t: string; big: boolean; r: number }>()
  const every = new Map<string, string>()
  const scr = page.locator('.dt-screen')
  const end = await scr.evaluate((e) => (e.scrollTo(0, 0), e.scrollHeight - e.clientHeight))
  const STEP = 260
  for (let y = 0; ; y = Math.min(end, y + STEP)) {
    await scr.evaluate((e, y) => e.scrollTo(0, y), y)
    await page.waitForTimeout(60)
    const texts = await page.evaluate(() => {
      const out: { id: string; t: string; x: number; y: number; w: number; h: number; big: boolean; color: string; clear: boolean }[] = []
      const root = document.querySelector('.dt-screen')!
      const all = [...root.querySelectorAll<HTMLElement>('*')]
      all.forEach((e, i) => {
        if (e.closest('.dt-card, dialog, .sr-only, svg, :disabled')) return
        const cs = getComputedStyle(e)
        if (cs.visibility === 'hidden' || cs.display === 'none') return
        e.childNodes.forEach((n, j) => {
          if (n.nodeType !== 3 || !n.textContent!.trim()) return
          const range = document.createRange()
          range.selectNodeContents(n)
          ;[...range.getClientRects()].forEach((q, k) => {
            if (q.width < 1) return
            // clear: the whole line on the screen, nothing floating over it (the bar at the foot)
            const on = q.top >= 0 && q.bottom <= innerHeight && [0.1, 0.5, 0.9].every((f) => {
              const at = document.elementFromPoint(q.left + q.width * f, (q.top + q.bottom) / 2)
              return !!at && (at === e || e.contains(at) || at.contains(e))
            })
            out.push({ id: `${i}.${j}.${k}`, t: n.textContent!.trim().slice(0, 24), x: q.left, y: q.top, w: q.width, h: q.height, big: parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && parseInt(cs.fontWeight) >= 700), color: cs.color, clear: on })
          })
        })
      })
      return out
    })
    for (const t of texts) every.set(t.id, t.t)
    const seen = texts.filter((t) => t.clear)
    const tag = await page.addStyleTag({ content: '.dt-screen, .dt-screen * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
    const png = await page.screenshot({ animations: 'disabled' })
    await tag.evaluate((x) => x.remove())
    const ratios = await page.evaluate(
      async ([src, texts]) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0)
        const k = img.naturalWidth / innerWidth
        const lum = (r: number, gg: number, b: number) => {
          const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b)
        }
        return texts.map((t) => {
          const m = t.color.match(/[\d.]+/g)!.map(Number)
          const L1 = lum(m[0], m[1], m[2])
          const d = g.getImageData(Math.max(0, Math.floor(t.x * k)), Math.max(0, Math.floor(t.y * k)), Math.max(1, Math.ceil(t.w * k)), Math.max(1, Math.ceil(t.h * k))).data
          const r: number[] = []
          for (let i = 0; i < d.length; i += 4) {
            const L2 = lum(d[i], d[i + 1], d[i + 2])
            r.push((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05))
          }
          r.sort((a, b) => a - b)
          return r[Math.floor(r.length / 10)]
        })
      },
      [`data:image/png;base64,${png.toString('base64')}`, seen] as const,
    )
    seen.forEach((t, i) => {
      const was = worst.get(t.id)
      if (!was || ratios[i] < was.r) worst.set(t.id, { t: t.t, big: t.big, r: ratios[i] })
    })
    if (y >= end) break
  }
  await scr.evaluate((e) => e.scrollTo(0, 0))
  const bad = [...worst.values()].filter((w) => w.r < (w.big ? 3 : 4.5)).map((w) => `«${w.t}» ${w.r.toFixed(2)}:1`)
  for (const [id, t] of every) if (!worst.has(id)) bad.push(`«${t}» never seen clear`)
  return { n: worst.size, bad, lines: [...worst.values()].map((w) => `«${w.t}» ${w.r.toFixed(2)}:1`) }
}

const keep = (name: string, rows: string[]) => {
  if (!process.env.RULES8_OUT) return
  fs.mkdirSync(process.env.RULES8_OUT, { recursive: true })
  fs.writeFileSync(path.join(process.env.RULES8_OUT, name), rows.join('\n') + '\n')
}

for (const lang of ['ar', 'en'])
  test(`light: the prayer times carry the time of day, ${lang}`, async ({ page }) => {
    test.setTimeout(300_000)
    const rtl = RTL.has(lang)
    const texts: string[] = []
    const rows: string[] = []
    const low: string[] = []
    for (const light of LIGHTS) {
      await open(page, lang, '/today/times', { time: TIMES[light] })
      const scr = page.locator('.dt-screen')
      await expect(scr).toHaveAttribute('data-light', light)
      await page.waitForTimeout(400)
      const w = (await scr.boundingBox())!.width
      const want = light === 'night' ? [{ background: "#0f1f45 url('/art/lapis3x.webp') center / 384px", blend: 'normal' }, ...skyLightLayers('night', 1, rtl)] : paperLightLayers(light, w / 328, rtl)
      await sameLayers(page, '.dt-light > .tl-pl', want.length ? want : [{ background: 'none', blend: 'normal' }])
      const stars = page.locator('.dt-screen .tl-stars')
      if (light === 'night') expect(Number(await stars.getAttribute('data-count'))).toBeGreaterThan(0)
      else await expect(stars).toHaveCount(0)
      // the status area and the head: the screen's own light from the phone's top edge (no day sky over a night)
      const edge = await page.evaluate(() => {
        const s = document.querySelector('.dt-light')!.getBoundingClientRect()
        return { top: s.top, bottom: s.bottom }
      })
      expect(edge.top, 'the light reaches the top edge').toBeLessThanOrEqual(0.5)
      expect(edge.bottom, 'and the foot').toBeGreaterThanOrEqual(843.5)
      await shot(page, `times-${light}-${lang}`)
      const c = await offCardContrast(page)
      // the title, the place's button, the date and the privacy line at the least
      expect(c.n).toBeGreaterThan(3)
      const privacy = (await page.locator('.dt-privacy p').innerText()).trim().slice(0, 24)
      expect(c.lines.some((x) => x.startsWith(`«${privacy}»`)), 'the privacy line at the foot measured').toBe(true)
      rows.push(...c.lines.map((x) => `${light} ${x}`))
      low.push(...c.bad.map((x) => `${light}: ${x}`))
      // the light held to the screen as the reader scrolls
      await page.evaluate(() => document.querySelector('.dt-screen')!.scrollBy(0, 700))
      await page.waitForTimeout(150)
      const held = await page.evaluate(() => Math.abs(document.querySelector('.dt-light > .tl-pl')!.getBoundingClientRect().top))
      expect(held, 'the light held to the screen').toBeLessThanOrEqual(0.5)
      // nothing of the light moves, and the words are the same in every light
      for (const d of await page.locator('.dt-screen .tl-pl, .dt-screen .tl-stars').evaluateAll((xs) => xs.map((x) => [getComputedStyle(x).transitionDuration, getComputedStyle(x).animationName])))
        expect(d).toEqual(['0s', 'none'])
      // the words of the rows, but «الآن», which moves to the prayer of the hour as it should
      texts.push(
        await page.evaluate(() => {
          const r = document.querySelector('.dt-screen .dt-rows')!.cloneNode(true) as HTMLElement
          r.querySelectorAll('.dt-now-tag').forEach((e) => e.remove())
          return (r.textContent ?? '').replace(/\s+/g, ' ')
        }),
      )
    }
    keep(`contrast-${lang}.txt`, rows)
    expect(low, `${lang}: off the cards under AA`).toEqual([])
    for (const t of texts) expect(t.replace(/[\d٠-٩:]+/g, '#')).toBe(texts[0].replace(/[\d٠-٩:]+/g, '#'))
  })

for (const lang of ['ar', 'en'])
  test(`light: in the iPhone app the adhan's source and the countdown's line AA in the six lights, the clock light over the lapis, ${lang}`, async ({ page }) => {
    test.setTimeout(300_000)
    await asIosApp(page)
    const rows: string[] = []
    const low: string[] = []
    for (const light of LIGHTS) {
      await open(page, lang, '/today/times', { time: TIMES[light] })
      await expect(page.locator('.dt-screen')).toHaveAttribute('data-light', light)
      const link = page.getByTestId('adhan-source').getByRole('link')
      await expect(link).toBeVisible()
      await expect(page.locator('.dt-lock-countdown .dt-note')).toBeVisible()
      await page.waitForTimeout(400)
      const c = await offCardContrast(page)
      const name = (await link.innerText()).trim().slice(0, 24)
      expect(c.lines.some((x) => x.startsWith(`«${name}»`)), 'the source link measured').toBe(true)
      rows.push(...c.lines.map((x) => `${light} ${x}`))
      low.push(...c.bad.map((x) => `${light}: ${x}`))
      await link.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await shot(page, `times-app-${light}-${lang}`)
      // the phone's clock and battery: light over the lapis only, dark again once the page is left
      const bars = () => page.evaluate(() => (window as unknown as { __bars: string[] }).__bars)
      if (light === 'night') {
        await expect.poll(async () => (await bars()).at(-1)).toBe('DARK')
        await page.evaluate(() => (history.pushState({}, '', '/today/qibla'), window.dispatchEvent(new PopStateEvent('popstate'))))
        await expect(page.locator('.dt-qibla')).toBeVisible()
        await expect.poll(async () => (await bars()).at(-1)).toBe('LIGHT')
      } else expect(await bars()).not.toContain('DARK')
    }
    keep(`contrast-app-${lang}.txt`, rows)
    expect(low, `${lang}: off the cards under AA`).toEqual([])
  })

for (const time of [TIMES.dhuhr, TIMES.night])
  test(`light: with no city yet the paper plain, no night, at ${time}`, async ({ page }) => {
    await open(page, 'ar', '/today/times', { time, place: null })
    await expect(page.locator('.dt-screen')).toHaveAttribute('data-light', 'dhuhr')
    await expect(page.locator('.dt-light > .tl-pl')).toHaveCount(1)
    await expect(page.locator('.dt-screen .tl-stars')).toHaveCount(0)
    await sameLayers(page, '.dt-light > .tl-pl', [{ background: 'none', blend: 'normal' }])
    expect((await offCardContrast(page)).bad).toEqual([])
    await shot(page, `times-no-city-${time.replace(':', '')}`)
  })

test('quran: the shortcuts keep the 2 px at their sides to 360 px wide, 4 px above', async ({ page }) => {
  for (const [width, side] of [[320, '2px'], [360, '2px'], [361, '4px'], [390, '4px']] as const) {
    await page.setViewportSize({ width, height: 844 })
    await open(page, 'en', '/quran')
    await page.locator('.rd-shortcut').first().waitFor()
    const pads = await page.locator('.rd-shortcut').evaluateAll((xs) => xs.map((x) => [getComputedStyle(x).paddingLeft, getComputedStyle(x).paddingRight]))
    expect(pads.length).toBeGreaterThan(2)
    for (const p of pads) expect(p, `at ${width}`).toEqual([side, side])
  }
})

test('light: with reduced motion nothing on the prayer times moves', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Riyadh', serviceWorkers: 'block' })
  const page = await ctx.newPage()
  await open(page, 'ar', '/today/times', { time: TIMES.maghrib })
  await expect(page.locator('.dt-screen')).toHaveAttribute('data-light', 'maghrib')
  const longest = await page.locator('.dt-screen').evaluate((el) =>
    Math.max(
      0,
      ...[el, ...el.querySelectorAll('*')].flatMap((x) => {
        const cs = getComputedStyle(x)
        return [...cs.transitionDuration.split(','), ...cs.animationDuration.split(',')].map((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000))
      }),
    ),
  )
  expect(longest).toBe(0)
  await ctx.close()
})

/** Two controls closer than 8 px, each by what it paints (its box when painted, else its words and icons). */
async function glue(page: Page, scope: string) {
  return page.evaluate((scope) => {
    const root = document.querySelector(scope)!
    const clear = (c: string) => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c)
    const painted = (e: Element) => {
      const s = getComputedStyle(e)
      return !clear(s.backgroundColor) || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none'
    }
    const box = (e: Element) => {
      if (painted(e)) return e.getBoundingClientRect()
      const rs: DOMRect[] = []
      const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
      for (let t = w.nextNode(); t; t = w.nextNode())
        if (t.textContent?.trim()) {
          const r = document.createRange()
          r.selectNodeContents(t)
          rs.push(...r.getClientRects())
        }
      for (const g of e.querySelectorAll('svg, img')) rs.push(g.getBoundingClientRect())
      const v = rs.filter((r) => r.width > 0 && r.height > 0)
      if (!v.length) return null
      return v
    }
    const seen = (e: Element) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && !e.closest('details:not([open]) > :not(summary)')
    }
    const ctl = [...root.querySelectorAll('a[href], button, summary')]
      .filter(seen)
      .filter((e, _, all) => !all.some((o) => o !== e && o.contains(e)))
      .map((e) => ({ e, rs: ((b) => (b === null ? [] : Array.isArray(b) ? b : [b]))(box(e)) }))
      .filter((x) => x.rs.length)
    const out: string[] = []
    const name = (e: Element) => `${e.tagName.toLowerCase()} «${(e.textContent ?? '').trim().slice(0, 20)}»`
    for (let i = 0; i < ctl.length; i++)
      for (let j = i + 1; j < ctl.length; j++)
        for (const a of ctl[i].rs)
          for (const b of ctl[j].rs) {
            const vy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
            const vx = Math.min(a.right, b.right) - Math.max(a.left, b.left)
            let gap: number | null = null
            if (vy > 0 && vx <= 0) gap = Math.max(a.left, b.left) - Math.min(a.right, b.right)
            else if (vx > 0 && vy <= 0) gap = Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)
            if (gap !== null && gap < 8 - 0.5) out.push(`${name(ctl[i].e)} and ${name(ctl[j].e)} ${gap.toFixed(1)} px apart`)
          }
    return { n: ctl.length, out: [...new Set(out)] }
  }, scope)
}

for (const lang of ['ar', 'en', 'ur', 'fr'])
  test(`gap: the library's links at least 8 pt apart, every list open, ${lang}`, async ({ page }) => {
    test.setTimeout(120_000)
    await open(page, lang, '/books')
    await page.evaluate(() => document.querySelectorAll('.lib-others').forEach((d) => d.setAttribute('open', '')))
    await page.waitForTimeout(200)
    const g = await glue(page, '.lib')
    expect(g.n).toBeGreaterThan(50)
    expect(g.out, lang).toEqual([])
  })

/** Text nodes with Arabic and Latin letters together outside an element of their own (dir="ltr" or another language). */
const latinInArabic = (page: Page, scope: string) =>
  page.evaluate((scope) => {
    const AR = /[؀-ۿ]/
    const out: string[] = []
    const w = document.createTreeWalker(document.querySelector(scope)!, NodeFilter.SHOW_TEXT)
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      const s = t.textContent ?? ''
      const p = t.parentElement
      if (!p || !s.trim() || p.closest('.sr-only')) continue
      if (AR.test(s) && /[A-Za-z]{2,}/.test(s) && !p.closest('[dir="ltr"], [lang]:not([lang="ar"])')) out.push(`${p.className} «${s.trim().slice(0, 40)}»`)
    }
    return out
  }, scope)

test('latin: no Latin inside an Arabic line of «المصادر» and «المكتبة», the names spelt as they are', async ({ page }) => {
  await open(page, 'ar', '/sources')
  expect(await latinInArabic(page, '.dt-screen')).toEqual([])
  // the credit of a photo word for word, its Latin parts each in its own element
  const credit = page.locator('[data-source="photo-aldosari"] .sr-row-sub')
  await expect(credit).toHaveText('Hudhayfah Ammar، CC BY-SA 2.0، عبر فليكر')
  await expect(credit.locator('bdi[dir="ltr"]')).toHaveText(['Hudhayfah Ammar', 'CC BY-SA 2.0'])
  await shot(page, 'sources-ar')
  await open(page, 'ar', '/books')
  await page.evaluate(() => document.querySelectorAll('.lib-others').forEach((d) => d.setAttribute('open', '')))
  expect(await latinInArabic(page, '.lib')).toEqual([])
})
