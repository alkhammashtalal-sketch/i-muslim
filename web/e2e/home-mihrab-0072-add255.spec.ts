import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { qudsiRoute } from './helpers/worker-data'

// add-on 0072-add255 §1–§2: the home as sections with skins, and the default look «السماء في المحراب» (board
// HomeFinal2) with the golden Kaaba. Run on the app's own build (vite preview): BASE_URL=http://localhost:<port>.
//   1. the new default home in ar/en/ur at 375, 390, 430 and the iPad: the hero, order B on the path, nothing wider
//      than the screen, the Kaaba and its label;
//   2. the registry: every skin of every section, chosen in code (?skin.<section>=<id>), renders with no error;
//   3. the Kaaba's three states, with the heading source mocked (window.__mihrabHeading, read by Kaaba.tsx);
//   4. the text-in-frame rule (§5) in all 32 languages: every text box of the new skins inside its frame box; the
//      results written to relay/w1/0072-review-queue/final-1.3.1/text-in-frame-A.md (TIF_OUT overrides).
// SHOTS=<dir> saves the five times of day and the three Kaaba states for the side-by-side review.

test.skip(({ isMobile }) => !isMobile, 'phone layouts (the mobile project)')

const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: 'الرياض' }
const DAY = '2026-11-20'
const SHOTS = process.env.SHOTS ?? ''

async function open(page: Page, o: { lang?: string; at?: string; place?: boolean; look?: string; q?: string; heading?: boolean; qudsi?: boolean } = {}) {
  const lang = o.lang ?? 'ar'
  await page.clock.install({ time: new Date(`${DAY}T${o.at ?? '16:40'}:00+03:00`) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  // the day's hadith qudsi where the build has none of its files (web/public/qudsi, outside git)
  if (o.qudsi) await qudsiRoute(page)
  await page.addInitScript(
    ([lang, place, look, heading]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      else localStorage.removeItem('muslim.place.v1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, ...(look ? { look } : {}) }))
      if (heading) {
        const w = window as unknown as { __mihrabHeading: unknown; __push: ((r: { heading: number; accuracy?: number }) => void) | null }
        w.__push = null
        w.__mihrabHeading = async (on: (r: { heading: number }) => void) => {
          w.__push = on
          return () => {
            w.__push = null
          }
        }
      }
    },
    [lang, o.place === false ? null : RIYADH, o.look ?? null, !!o.heading] as const,
  )
  await page.goto(`/?lang=${lang}${o.q ? `&${o.q}` : ''}`)
  await page.locator('[data-testid=mihrab-home]').waitFor({ timeout: 20_000 })
  // with a mocked heading, its first reading comes before the gem's 3 s «no compass» timer (qibla-gem.ts NO_READING_MS)
  await page.clock.runFor(o.heading ? 300 : 4500)
  await page.evaluate(() => document.fonts.ready)
}

/** The board's close-up of the band's centre: the medallion and the line under it. */
async function shotKaaba(page: Page, name: string) {
  if (!SHOTS) return
  const m = (await page.getByTestId('mihrab-kaaba').boundingBox())!
  // (its words are not drawn on an occasion's own day, whose line stands there: mihrab.css .mh-page[data-line=''] .mh-qlabel.is-off)
  const l = (await page.getByTestId('mihrab-kaaba-label').boundingBox()) ?? m
  const x = Math.max(0, m.x + m.width / 2 - 100)
  await page.screenshot({ path: path.join(SHOTS, name), clip: { x, y: m.y - 4, width: 200, height: l.y + l.height + 8 - (m.y - 4) } })
}

/** Which side of the number's last digit the «°» is drawn on (add255 stage C fix 1: left in Arabic, «°٢٤٤», as on the
 *  board; right in English, «244°»). */
async function degreeSide(page: Page, sel: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel)!
    const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent!.includes('°'))!
    const t = node.textContent!
    const at = t.indexOf('°')
    const rect = (i: number) => {
      const r = document.createRange()
      r.setStart(node, i)
      r.setEnd(node, i + 1)
      return r.getBoundingClientRect()
    }
    const deg = rect(at)
    const digit = rect(at - 1)
    return deg.left >= digit.left + digit.width / 2 ? 'right' : 'left'
  }, sel)
}

const errorsOf = (page: Page) => {
  const errs: string[] = []
  page.on('pageerror', (e) => errs.push(String(e)))
  return errs
}

// ---- 1. the default home
const SIZES = [
  ['375', 375, 667, 2],
  ['390', 390, 844, 3],
  ['430', 430, 932, 3],
  ['ipad', 820, 1180, 2],
] as const
for (const lang of ['ar', 'en', 'ur'] as const)
  for (const [name, width, height, scale] of SIZES)
    test.describe(`the default home in ${lang} at ${name}`, () => {
      test.use({ viewport: { width, height }, deviceScaleFactor: scale })
      test('the hero, order B, nothing past the screen, the Kaaba and its label', async ({ page }) => {
        const errs = errorsOf(page)
        await open(page, { lang })
        await expect(page.getByTestId('mihrab-hero')).toBeVisible()
        // the hero scaled to the width as a whole
        // (the column's width: the phone's, or the app's reading column on the iPad)
        const box = (await page.getByTestId('mihrab-hero-box').boundingBox())!
        const pageBox = (await page.getByTestId('mihrab-home').boundingBox())!
        expect(Math.abs(box.width - pageBox.width)).toBeLessThanOrEqual(1)
        if (width < 500) expect(Math.abs(box.width - width)).toBeLessThanOrEqual(1)
        // order B in every language: Fajr's label left of Isha's
        const fx = (await page.locator('[data-label=fajr]').boundingBox())!.x
        const ix = (await page.locator('[data-label=isha]').boundingBox())!.x
        expect(fx).toBeLessThan(ix)
        await expect(page.locator('.mh-cell').first()).toHaveAttribute('data-prayer', 'fajr')
        await expect(page.locator('.mh-cell').last()).toHaveAttribute('data-prayer', 'isha')
        const cx = await page.locator('.mh-cell').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().x))
        for (let i = 1; i < cx.length; i++) expect(cx[i]).toBeGreaterThan(cx[i - 1])
        // the next prayer at 16:40 is Maghrib, ringed and gilded
        await expect(page.locator('.mh-cell.is-next')).toHaveAttribute('data-prayer', 'maghrib')
        // the sun on the left, the moon on the right, in every language
        const sun = (await page.getByTestId('mihrab-sun-emblem').boundingBox())!
        const moon = (await page.getByTestId('mihrab-moon-emblem').boundingBox())!
        expect(sun.x).toBeLessThan(moon.x)
        await expect(page.getByTestId('mihrab-sun-emblem')).toHaveAttribute('data-lit', '1')
        // the Kaaba (no compass in a desktop browser: off) and its line
        await expect(page.getByTestId('mihrab-kaaba')).toBeVisible()
        await expect(page.getByTestId('mihrab-kaaba-label')).not.toBeEmpty()
        // nothing wider than the screen
        const over = await page.evaluate(() => document.querySelector('.scroll')!.scrollWidth - document.querySelector('.scroll')!.clientWidth)
        expect(over).toBeLessThanOrEqual(0)
        // the app's top bar gives way to the hero's own header; «مسلم» once
        await expect(page.locator('.column > .topbar.v2')).toBeHidden()
        await expect(page.getByTestId('mihrab-settings')).toBeVisible()
        await expect(page.getByTestId('mihrab-lang')).toBeVisible()
        expect(errs).toEqual([])
      })
    })

test.describe('the header follows the reading direction; the welcome is untouched', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test('«العربية» at the start (right in Arabic, left in English), the settings at the end', async ({ page }) => {
    await open(page, { lang: 'ar' })
    const l = (await page.getByTestId('mihrab-lang').boundingBox())!
    const s = (await page.getByTestId('mihrab-settings').boundingBox())!
    expect(l.x).toBeGreaterThan(s.x)
    await page.getByTestId('mihrab-settings').click()
    await expect(page.getByTestId('home-look-settings')).toBeVisible()
    await expect(page.getByTestId('home-look-mihrab')).toHaveAttribute('aria-checked', 'true')
  })
  test('English: mirrored', async ({ page }) => {
    await open(page, { lang: 'en' })
    const l = (await page.getByTestId('mihrab-lang').boundingBox())!
    const s = (await page.getByTestId('mihrab-settings').boundingBox())!
    expect(l.x).toBeLessThan(s.x)
  })
  test('a reader who chose «السماء» keeps it', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false, look: 'sky' })))
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.goto('/?lang=ar')
    await page.locator('[data-testid=sky-full]').waitFor({ timeout: 20_000 })
    await expect(page.locator('[data-testid=mihrab-home]')).toHaveCount(0)
  })
})

// ---- 2. the registry: any skin per section, in code
const SKINS: [string, string[]][] = [
  ['base', ['paper', 'sky']],
  ['hero', ['mihrab-lobed', 'legacy-sky', 'legacy-instrument', 'none']],
  ['band', ['band-kaaba', 'none']],
  ['next', ['next-glyphs', 'legacy-line']],
  ['ask', ['ask-capsule', 'legacy-card']],
  ['tiles', ['tiles-stars', 'legacy-yourday']],
  ['name', ['name-niche', 'legacy-yourday']],
  ['cards', ['cards-surah', 'legacy-yourday']],
  ['footer', ['footer-colophon', 'legacy-footer']],
  ['nav', ['app-nav']],
]
test.describe('the section registry (add255 §1): every skin per section renders', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  for (const [section, ids] of SKINS)
    for (const id of ids)
      test(`${section} = ${id}`, async ({ page }) => {
        const errs = errorsOf(page)
        await open(page, { q: `skin.${section}=${id}` })
        await expect(page.getByTestId('mihrab-home')).toHaveAttribute('data-skins', new RegExp(`(^| )${id}( |$)`))
        await expect(page.locator('#q')).toBeVisible()
        expect(errs).toEqual([])
      })
  test('a skin of the new look inside one of today’s looks («السماء» with the lapis-star tiles)', async ({ page }) => {
    const errs = errorsOf(page)
    await open(page, { look: 'sky', q: 'skin.tiles=tiles-stars' })
    await expect(page.locator('[data-testid=sky-full]')).toBeVisible()
    await expect(page.getByTestId('mihrab-tiles')).toBeVisible()
    expect(errs).toEqual([])
  })
})

// ---- 3. the golden Kaaba
test.describe('the golden Kaaba (§2.6): three states, the heading source mocked', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  const push = (page: Page, heading: number, n = 40, accuracy?: number) =>
    page.evaluate(
      ([h, n, a]) => {
        const p = (window as unknown as { __push: ((r: { heading: number; accuracy?: number }) => void) | null }).__push
        for (let i = 0; i < n; i++) p?.({ heading: h, ...(a != null ? { accuracy: a } : {}) })
      },
      [heading, n, accuracy ?? null] as const,
    )
  test('active: the arrow at bearing − heading, «القبلة ٢٤٤°»; facing: the glow, «أنت مستقبل القبلة»; calibration: off', async ({ page }) => {
    await open(page, { heading: true })
    const k = page.getByTestId('mihrab-kaaba')
    await expect(k).toHaveAttribute('data-sensor', /starting|on/)
    await push(page, 200)
    await expect(k).toHaveAttribute('data-state', 'active')
    await expect(page.getByTestId('mihrab-kaaba-arrow')).toBeVisible()
    // stage C fix 1: the bearing and its «°» are one isolate in the line's direction: the sign follows the number in
    // reading order, left of it in Arabic («°٢٤٤», as on the board)
    await expect(page.getByTestId('mihrab-kaaba-label')).toHaveText(/^القبلة \u2067[٠-٩]+°\u2069$/)
    expect(await degreeSide(page, '[data-testid=mihrab-kaaba-label]')).toBe('left')
    const angle = Number(await page.getByTestId('mihrab-kaaba-arrow').getAttribute('data-angle'))
    expect(angle).toBeGreaterThan(30)
    expect(angle).toBeLessThan(60)
    await shotKaaba(page, 'kaaba-active.png')
    // the bearing from Riyadh: the gem's own (qibla.ts), read back from the angle at heading 200
    const bearing = 200 + angle
    await push(page, bearing, 60)
    await expect(k).toHaveAttribute('data-state', 'facing')
    await expect(page.getByTestId('mihrab-kaaba-glow')).toBeVisible()
    await expect(page.getByTestId('mihrab-kaaba-label')).toHaveText('أنت مستقبل القبلة')
    await shotKaaba(page, 'kaaba-facing.png')
    // iOS says the heading needs calibrating: off, after the note's hold
    await push(page, bearing, 5, -1)
    await page.clock.runFor(1500)
    await push(page, bearing, 5, -1)
    await expect(k).toHaveAttribute('data-state', 'off')
    await expect(page.getByTestId('mihrab-kaaba-arrow')).toHaveCount(0)
    await expect(page.getByTestId('mihrab-kaaba-label')).toHaveText('اضغط لترى اتجاه القبلة')
  })
  test('off with no place (no permission): the Kaaba still, «اضغط لترى اتجاه القبلة»; a tap opens the Qibla page', async ({ page }) => {
    await open(page, { heading: true, place: false })
    await expect(page.getByTestId('mihrab-kaaba')).toHaveAttribute('data-state', 'off')
    await expect(page.getByTestId('mihrab-kaaba-arrow')).toHaveCount(0)
    await expect(page.getByTestId('mihrab-kaaba-label')).toHaveText('اضغط لترى اتجاه القبلة')
    await shotKaaba(page, 'kaaba-off.png')
    await page.getByTestId('mihrab-kaaba').click()
    await expect(page).toHaveURL(/\/today\/qibla/)
  })
  test('the heading stops when the app goes to the background', async ({ page }) => {
    await open(page, { heading: true })
    await push(page, 200)
    await expect(page.getByTestId('mihrab-kaaba')).toHaveAttribute('data-state', 'active')
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(page.getByTestId('mihrab-kaaba')).toHaveAttribute('data-sensor', 'off')
    expect(await page.evaluate(() => (window as unknown as { __push: unknown }).__push)).toBeNull()
  })
})

// ---- stage C fixes 2 and 3: the weather in the hero; the band is the card's title
test.describe('stage C fixes: the hero’s weather, and one title per card', () => {
  test.use({ viewport: { width: 430, height: 932 } })
  /** Riyadh's hours as the weather cache keeps them (sky/weather.ts): clear, 27°, fetched at the clock's hour. */
  const seedWeather = (page: Page) =>
    page.addInitScript(() => {
      const time = Array.from({ length: 12 }, (_, i) => `2026-11-20T${String(4 + i).padStart(2, '0')}:00`)
      const n = time.length
      localStorage.setItem(
        'sky-weather-cache.v1',
        JSON.stringify({ lat: 24.7, lng: 46.7, fetched: Date.parse('2026-11-20T10:05:00Z'), time, cloud: Array(n).fill(5), precip: Array(n).fill(0), code: Array(n).fill(0), temp: Array(n).fill(27.2) }),
      )
    })
  test('with weather: «الرياض، صحو ٢٧°» (no «✦» on the home: 24 December, round 2, item 2), the «°» after the number as on the board', async ({ page }) => {
    await seedWeather(page)
    await open(page, { at: '13:00' })
    const city = page.locator('[data-testid=mihrab-date] .mh-city')
    await expect(city).toHaveText(/^الرياض، \S+ \u2067٢٧°\u2069$/)
    expect(await degreeSide(page, '[data-testid=mihrab-date] .mh-city')).toBe('left')
  })
  test('with weather, in English: «Riyadh · … 27°», the «°» right of the number', async ({ page }) => {
    await seedWeather(page)
    await open(page, { lang: 'en', at: '13:00' })
    await expect(page.locator('[data-testid=mihrab-date] .mh-city')).toHaveText(/ · .+ \u206627°\u2069$/)
    expect(await degreeSide(page, '[data-testid=mihrab-date] .mh-city')).toBe('right')
  })
  test('without weather: the city alone', async ({ page }) => {
    await open(page, { at: '13:00' })
    await expect(page.locator('[data-testid=mihrab-date] .mh-city')).toHaveText('الرياض')
  })
  test('the day’s cards: the band is the title, drawn once; the count line, the text and the controls stay', async ({ page }) => {
    const errs = errorsOf(page)
    await open(page, { at: '13:00', qudsi: true })
    const sec = page.getByTestId('mihrab-card-qudsi')
    await expect(sec).toBeVisible()
    const band = (await sec.locator('.mh-band-h').innerText()).trim()
    // every text drawn in the card (ignoring what is kept for screen readers only) holds the title no more
    const drawn = await sec.locator('.yd-frame').evaluate((f) => {
      const out: string[] = []
      const walk = (e: Element) => {
        const r = e.getBoundingClientRect()
        const cs = getComputedStyle(e)
        if (cs.display === 'none' || r.width <= 1 || r.height <= 1) return
        for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent!.trim()) out.push(n.textContent!.trim())
        for (const c of e.children) walk(c)
      }
      walk(f)
      return out
    })
    expect(drawn).not.toContain(band)
    await expect(page.getByTestId('qudsi-count')).toBeVisible()
    await expect(page.getByTestId('qudsi-count')).toHaveText(/[٠-٩]+.+[٠-٩]+/)
    // the title is still the card's name for a screen reader
    expect(await sec.locator('.wc-skytitle').count()).toBe(1)
    for (const id of ['hadith', 'salaf']) {
      const s2 = page.getByTestId(`mihrab-card-${id}`)
      if (!(await s2.count()) || (await s2.isHidden())) continue
      const title = (await s2.locator('.mh-band-h').innerText()).trim()
      const h = s2.locator('.wc-headrow > .wc-h').first()
      expect((await h.boundingBox())!.width).toBeLessThanOrEqual(1)
      expect(await h.textContent()).toContain(title)
    }
    expect(errs).toEqual([])
  })
})

// ---- the five times of day (the review's side-by-side shots), and the motion's off switch
test.describe('the five sky states', () => {
  test.use({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 })
  for (const [name, at, sky] of [
    ['before-fajr', '04:30', 'fajr'],
    ['day', '13:00', 'noon'],
    ['before-maghrib', '16:40', 'maghrib'],
    ['after-maghrib', '17:40', 'dusk'],
    ['night', '21:00', 'night'],
  ] as const)
    test(`${name}: the sky ${sky}`, async ({ page }) => {
      await open(page, { at })
      await expect(page.getByTestId('mihrab-hero')).toHaveAttribute('data-sky', sky)
      if (sky === 'night') await expect(page.getByTestId('mihrab-sun')).toHaveCount(0)
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `app-${name}.png`), clip: { x: 0, y: 0, width: 430, height: 700 } })
    })
  test('reduced motion: no glint, no drawing, no drift', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page)
    const anim = await page.evaluate(() => ['.mh-glint', '.mh-done', '.mh-sun', '.mh-cloud'].map((s) => getComputedStyle(document.querySelector(s)!).animationName))
    expect(anim).toEqual(['none', 'none', 'none', 'none'])
  })
})

// ---- 4. the text-in-frame rule in all 32 languages
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']
// the other served interfaces (stage E): ko from web/src/anylang/ready-ui, the six static packs of shared/static-ui.json
const EXTRA = ['ko', 'om', 'lg', 'ln', 'rn', 'ak', 'ff']
LANGS.push(...EXTRA)
const TIF_OUT = process.env.TIF_OUT ?? path.resolve('../relay/w1/0072-review-queue/final-1.3.1/text-in-frame-A.md') // a worktree: give TIF_OUT
type Row = { lang: string; width: number; checked: number; bad: string[] }
const rows: Row[] = []
test.describe('text in its frame (§5), 32 languages', () => {
  test.describe.configure({ mode: 'serial' })
  for (const width of [375, 430])
    for (const lang of LANGS)
      test(`${lang} at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await open(page, { lang, q: '' })
        const res = await page.evaluate(() => {
          const pairs: [Element, Element, string][] = []
          const add = (sel: string, frame: (e: Element) => Element | null, name: string) =>
            document.querySelectorAll(sel).forEach((e) => {
              const f = frame(e)
              if (f) pairs.push([e, f, name])
            })
          add('.mh-band-h > span', (e) => e.closest('.mh-band-title')?.querySelector('[data-frame]') ?? null, 'band title / cartouche')
          add('.mh-fit', (e) => e.parentElement, 'text / its frame')
          add('.mh-cell-name, .mh-cell-time', (e) => e.closest('.mh-cell'), 'cell')
          add('.mh-qlabel', (e) => e.closest('.mh-page'), 'qibla line / page')
          add('.mh-next-name, .mh-next-in', (e) => e.closest('.mh-page'), 'next prayer / page')
          add('.mh-ask .ask-label, .mh-ask .ask-note', (e) => e.closest('.mh-ask'), 'ask / frame')
          add('.mh-tiles .sc-label', (e) => e.closest('.sc-tile'), 'tile label / tile')
          const bad: string[] = []
          for (const [e, f, name] of pairs) {
            const a = e.getBoundingClientRect()
            const b = f.getBoundingClientRect()
            if (!a.width || !b.width) continue
            const out = a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1
            const clipped = (e as HTMLElement).scrollWidth > (e as HTMLElement).clientWidth + 1 && getComputedStyle(e).overflow !== 'visible'
            if (out || clipped) bad.push(`${name}: «${(e.textContent ?? '').trim().slice(0, 40)}» ${Math.round(a.left)}–${Math.round(a.right)} in ${Math.round(b.left)}–${Math.round(b.right)}`)
          }
          return { checked: pairs.length, bad }
        })
        rows.push({ lang, width, ...res })
        expect(res.checked).toBeGreaterThan(10)
        expect(res.bad).toEqual([])
      })
  test.afterAll(() => {
    if (!rows.length) return
    const ok = rows.filter((r) => !r.bad.length).length
    const lines = [
      '# Text in its frame, stage A (add-on 0072-add255 §5)',
      '',
      `Run ${new Date().toISOString()} by web/e2e/home-mihrab-0072-add255.spec.ts on the default look «السماء في المحراب» (every new skin: the hero's header, the bands' cartouches, the next prayer and its five cells, the Kaaba's line, the occasion pill, the ask frame and its chip, the lapis-star tiles). Each text's box is checked inside its frame's box (1 px tolerance); a text is never clipped or ellipsised.`,
      '',
      `**${ok} of ${rows.length} runs clean** (${LANGS.length} languages × 375 and 430 px).`,
      '',
      '| language | width | boxes checked | outside their frame |',
      '|---|---|---|---|',
      ...rows.map((r) => `| ${r.lang} | ${r.width} | ${r.checked} | ${r.bad.length ? r.bad.join('<br>') : '0'} |`),
      '',
    ]
    fs.mkdirSync(path.dirname(TIF_OUT), { recursive: true })
    fs.writeFileSync(TIF_OUT, lines.join('\n'))
  })
})
