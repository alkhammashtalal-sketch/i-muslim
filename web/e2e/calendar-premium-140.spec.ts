// B16 (relay/w1/topics/calendar-premium.md): «التقويم» in the premium design on a build with VITE_POLISH_CALENDAR=on,
// in Chrome at 320 and 390 wide and at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the simulator: so
// named in the shots), with a fake clock in Riyadh on 13 December 2026 (Rajab 1448, the board's month):
//   1 every number of the grid and every framed button, pill and medal centred by its ink (helpers/ink.ts, ≤ 1.5 px or
//     4% of the frame), no text under 13 px, no button under 44 high; in Arabic, English and Urdu, by day and by night;
//   2 nothing of the page under the status bar: every box of the page below the emulated safe area, the header's crescent
//     and sun below it too;
//   3 the day's sheet: a tap on a marked day opens it, its evidence byte for byte as data/fasting-days.json, Tab stays
//     inside it, Escape closes it and the focus goes back to the day; the close button closes it too;
//   4 the month's slide: after «التالي» the grid comes in from the left in Arabic and from the right in English, 200 ms
//     at most; with «تقليل الحركة» a fade with no move;
//   5 a month of 30 days that begins on Saturday (six rows), one of 29 days, Ramadan and Dhul-Hijjah with their marks;
//   6 (add-on 19:10 §3–7) the day sheet's suhoor and iftar, «نويتُ صيامه» on a day ahead (saved in the suhoor's days),
//     «صمتُ هذا اليوم» today (the gold mark), an occasion added from the day, its diamond and its row in «القادم», edited
//     and deleted; «صيامي» and «قضاء رمضان»; the key's two entries; ink and sizes in each sheet.
// SHOTS=<dir> saves each scene as <name>-playwright.png; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_CALENDAR=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port <p>
//   BASE_URL=http://localhost:<p> SHOTS=<dir> npx playwright test e2e/calendar-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { CP_FRAME_SELECTOR } from '../src/v2/polish/calendar/frames'
import { ORNATE } from '../playwright.config'

test.use({ storageState: ORNATE })
import days from '../../data/fasting-days.json' with { type: 'json' }

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.setTimeout(600_000)

const BASE = process.env.BASE_URL ?? ''
const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'w320', w: 320, h: 640, safe: 20, dpr: 2 },
  { key: 'w390', w: 390, h: 844, safe: 47, dpr: 3 },
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, dpr: 3 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, dpr: 2 },
] as const
type Device = (typeof DEVICES)[number]
type L = 'ar' | 'en' | 'ur'
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'Riyadh', source: 'city', country: 'SA' }
const DAY_AT = '2026-12-13T12:30:00+03:00'
const NIGHT_AT = '2026-12-13T21:38:00+03:00'

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function newPage(browser: Browser, d: Device, reduced = false) {
  const ctx = await browser.newContext({
    viewport: { width: d.w, height: d.h },
    deviceScaleFactor: d.dpr,
    isMobile: true,
    hasTouch: true,
    timezoneId: RIYADH.timeZone,
    serviceWorkers: 'block',
    bypassCSP: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const page = await ctx.newPage()
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  return page
}

async function open(page: Page, lang: L, at: string) {
  await page.clock.setFixedTime(new Date(at))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await page.addInitScript(
    ([l, c]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(c))
    },
    [lang, lang === 'en' ? RIYADH : { ...RIYADH, name: 'الرياض' }] as const,
  )
  await page.addLocatorHandler(page.getByTestId('welcome-start'), (s) => s.click())
  await page.goto(`${BASE}/today/calendar`)
  await page.getByTestId('cp-grid').waitFor({ timeout: 60_000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}

async function shot(page: Page, name: string, full = false) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`), fullPage: full })
}

const top = (page: Page) => page.evaluate(() => document.querySelector('.dt-screen')?.scrollTo({ top: 0 }))

async function sizes(page: Page, name: string, root = '[data-testid="calendar-premium"]') {
  const r = await page.evaluate((sel) => {
    const small: string[] = []
    const tiny: string[] = []
    const el0 = document.querySelector(sel)!
    for (const el of el0.querySelectorAll<HTMLElement>('*')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
      if (!own || !el.offsetParent || el.closest('.sr-only, [aria-hidden="true"], .cp-wd-measure')) continue
      if (parseFloat(getComputedStyle(el).fontSize) < 12.99) small.push(`${el.className} «${el.textContent!.trim().slice(0, 20)}» ${getComputedStyle(el).fontSize}`)
    }
    for (const el of el0.querySelectorAll<HTMLElement>('button, a[href]')) {
      const b = el.getBoundingClientRect()
      if (!b.width) continue
      // a day's cell: its whole column is its target (seven columns cannot be 44 wide at 320); 56 high
      const minW = el.classList.contains('cp-day') ? 0 : 43.5
      if (b.height < 43.5 || b.width < minW) if (!el.closest('.dt-source, .text-link, .ph-bar')) tiny.push(`${el.className} ${b.width.toFixed(0)}×${b.height.toFixed(0)}`)
    }
    return { small, tiny }
  }, root)
  expect(r.small, `${name}: no text under 13 px`).toEqual([])
  expect(r.tiny, `${name}: no target under 44`).toEqual([])
}

async function ink(page: Page, name: string, sel = CP_FRAME_SELECTOR) {
  const r = await inkCentred(page, page.locator(sel), 'both')
  for (const x of r.all as Ink[]) INK.push(`${name} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  expect(r.bad, `${name}: centred by ink`).toEqual([])
  return r.all.length
}

// ── 1, 2: ink, sizes, the status bar, shots ──
for (const d of DEVICES)
  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`1-2 ${d.key} ${lang}: day and night, ink, sizes, nothing under the status bar`, async ({ browser }) => {
      const page = await newPage(browser, d)
      for (const [when, at] of [
        ['day', DAY_AT],
        ['night', NIGHT_AT],
      ] as const) {
        const tag = `${d.key}-${lang}-${when}`
        await open(page, lang, at)
        await expect(page.getByTestId('calendar-premium')).toHaveAttribute('data-light', when === 'day' ? /^(?!night).*/ : 'night')
        await expect(page.getByTestId('cp-grid')).toHaveAttribute('data-days', '30')
        // today (4 Rajab) a medal, the white days glowing, the key's fourth entry
        await expect(page.locator('.cp-day.is-today')).toHaveAttribute('data-h', '4')
        await expect(page.locator('.cp-day.is-white')).toHaveCount(3)
        await expect(page.getByTestId('cp-legend-white')).toBeVisible()
        await expect(page.getByTestId('cp-up-white')).toHaveAttribute('data-days', '9')
        await expect(page.getByTestId('cp-up-ramadan')).toHaveAttribute('data-days', '57')
        await sizes(page, tag)
        const n = await ink(page, tag)
        expect(n, `${tag}: frames measured`).toBeGreaterThanOrEqual(30)
        await top(page)
        await page.waitForTimeout(300)
        // nothing of the page under the status bar: every box of the page's content below the safe area
        const under = await page.evaluate((safe) => {
          const out: string[] = []
          for (const el of document.querySelectorAll<HTMLElement>('.pe-main *')) {
            const b = el.getBoundingClientRect()
            if (b.width && b.height && b.top < safe - 0.5 && b.bottom > 0) out.push(`${el.className} ${Math.round(b.top)}`)
          }
          for (const id of ['ph-moon', 'ph-sun', 'ph-back']) {
            const b = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
            if (b && b.top < safe) out.push(`${id} ${Math.round(b.top)}`)
          }
          return out
        }, d.safe)
        expect(under, `${tag}: under the status bar`).toEqual([])
        await shot(page, `calendar-${tag}`)
        if (d.key === 'iphone-17-pro-max' || d.key === 'iphone-se') await shot(page, `calendar-${tag}-full`, true)
      }
      await page.context().close()
    })

// ── 3: the day's sheet ──
for (const lang of ['ar', 'en'] as const)
  test(`3 ${lang}: the day's sheet, its evidence, Tab inside, Escape and the close button`, async ({ browser }) => {
    const page = await newPage(browser, DEVICES[1])
    await open(page, lang, DAY_AT)
    // Thursday 1 Rajab: «يُستحب صيامه», the Monday and Thursday hadith
    const day1 = page.locator('.cp-day[data-h="1"]')
    await day1.click()
    const sheet = page.getByTestId('cp-sheet')
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(300)
    const mt = days.reasons.mon_thu
    await expect(sheet.getByTestId('cp-quote').first()).toHaveText(`«${mt.quote.ar}»`)
    await expect(sheet.getByTestId('cp-grade').first()).toHaveText(mt.gradeAr)
    await expect(sheet.getByTestId('cp-attr').first()).toHaveText(mt.attributionAr)
    await expect(sheet.getByTestId('cp-read').first()).toHaveAttribute('href', `/hadith/${mt.id}`)
    // byte for byte: the DOM's text equals the file's
    expect(await sheet.getByTestId('cp-quote').first().evaluate((e) => e.textContent)).toBe(`«${mt.quote.ar}»`)
    await sizes(page, `sheet-${lang}`, '[data-testid="cp-sheet"]')
    await ink(page, `sheet-${lang}`, '.cp-sheet .cp-x, .cp-sheet .cp-grade, .cp-sheet .cp-medal, .cp-sheet .cp-cta')
    await shot(page, `calendar-sheet-w390-${lang}`)
    // Tab stays inside
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="cp-sheet"]')), `Tab ${i}`).toBe(true)
    }
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Shift+Tab')
      expect(await page.evaluate(() => !!document.activeElement?.closest('[data-testid="cp-sheet"]')), `Shift+Tab ${i}`).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.h)).toBe('1')
    // the close button; and the white day 13's sheet holds its own hadith
    await page.locator('.cp-day[data-h="13"]').click()
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('[data-reason="white_days"] [data-testid="cp-quote"]')).toHaveText(`«${days.reasons.white_days.quote.ar}»`)
    await page.getByTestId('cp-sheet-close').click()
    await expect(sheet).toHaveCount(0)
    // the fasting line opens tomorrow's sheet (Monday 5 Rajab)
    await page.getByTestId('cp-tomorrow').click()
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('[data-reason="mon_thu"]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await page.context().close()
  })

// ── 4: the month's slide ──
for (const [lang, sign] of [
  ['ar', -1],
  ['en', 1],
] as const)
  test(`4 ${lang}: the next month slides in from the ${sign < 0 ? 'left' : 'right'}, 200 ms at most; a fade with less motion`, async ({ browser }) => {
    for (const reduced of [false, true]) {
      const page = await newPage(browser, DEVICES[1], reduced)
      await open(page, lang, DAY_AT)
      await page.getByTestId('cp-next').click()
      const a = await page.getByTestId('cp-grid').evaluate((g) =>
        g.getAnimations().map((x) => ({ d: Number((x.effect as KeyframeEffect).getTiming().duration), k: (x.effect as KeyframeEffect).getKeyframes() })),
      )
      expect(a.length).toBe(1)
      expect(a[0].d).toBeLessThanOrEqual(200)
      const from = a[0].k[0] as { transform?: string; opacity?: string }
      if (reduced) expect(from.transform ?? 'none').toBe('none')
      else {
        const dx = await page.getByTestId('cp-grid').evaluate((g) => getComputedStyle(g).getPropertyValue('--cp-dx'))
        expect(Math.sign(parseFloat(dx))).toBe(sign)
      }
      await expect(page.getByTestId('cp-mname')).not.toHaveText(/رجب|Rajab/)
      await page.waitForTimeout(400)
      await expect(page.getByTestId('cp-grid')).not.toHaveClass(/cp-slide/)
      await page.context().close()
    }
  })

// ── 5: months of 29 and 30 days, Saturday, Ramadan, Dhul-Hijjah ──
test('5 the months: Sha\'ban 1448 (29 or 30), Ramadan, Shawwal and Dhul-Hijjah with their marks; a Saturday month in six rows', async ({ browser }) => {
  const page = await newPage(browser, DEVICES[1])
  await open(page, 'ar', DAY_AT)
  const seen: Record<string, { days: number; rows: number; first: number }> = {}
  for (let i = 0; i < 18; i++) {
    const name = (await page.getByTestId('cp-mname').innerText()).trim()
    const g = page.getByTestId('cp-grid')
    const n = Number(await g.getAttribute('data-days'))
    const rows = Number(await g.getAttribute('data-rows'))
    const blanks = await g.locator('.cp-blank').count()
    seen[`${i}:${name}`] = { days: n, rows, first: blanks }
    expect(rows).toBe(Math.ceil((blanks + n) / 7))
    // the grid's height holds its rows
    const h = (await g.boundingBox())!.height
    expect(h).toBeGreaterThan(rows * 56 - 1)
    if (name === 'رمضان') {
      await expect(g.locator('.cp-day[data-fast]')).toHaveCount(0)
      await expect(g.locator('.cp-day.is-white')).toHaveCount(0)
      await shot(page, 'calendar-ramadan-w390-ar')
    }
    if (name === 'شوال') await expect(g.locator('.cp-day[data-h="1"]')).toHaveAttribute('data-fast', 'not')
    if (name === 'ذو الحجة') {
      await expect(g.locator('.cp-day[data-h="9"]')).toHaveAttribute('data-fast', 'recommended')
      for (const n of ['10', '11', '12', '13']) await expect(g.locator(`.cp-day[data-h="${n}"]`)).toHaveAttribute('data-fast', 'not')
      // the 13th is Tashreeq's; and the 14th may be, till the Adha is announced (occasions/eid-rule.ts drift): the 15th alone is white
      await expect(g.locator('.cp-day.is-white')).toHaveCount(1)
      await expect(g.locator('.cp-day.is-white')).toHaveAttribute('data-h', '15')
      await shot(page, 'calendar-dhulhijjah-w390-ar')
    }
    if (blanks === 6 && n === 30) {
      expect(rows).toBe(6)
      await shot(page, 'calendar-saturday-six-rows-w390-ar')
    }
    await page.getByTestId('cp-next').click()
    await page.waitForTimeout(260)
  }
  const all = Object.values(seen)
  expect(all.some((x) => x.days === 29)).toBe(true)
  expect(all.some((x) => x.days === 30)).toBe(true)
  // Sha'ban 1448 begins on Saturday 9 January 2027, 30 days: six rows
  expect(all.some((x) => x.first === 6 && x.days === 30 && x.rows === 6)).toBe(true)
  INK.push(`months ${JSON.stringify(seen)}`)
  await page.context().close()
})

// ── 6: «مناسباتي» and «صيامي» (add-on 19:10 §3–7) ──
for (const lang of ['ar', 'en'] as const)
  test(`6 ${lang}: the day's times and intention, a day fasted, an occasion added, edited and deleted, «صيامي»`, async ({ browser }) => {
    const page = await newPage(browser, DEVICES[1])
    await open(page, lang, DAY_AT)
    await expect(page.getByTestId('cp-legend-mine')).toBeVisible()
    await expect(page.getByTestId('cp-legend-fasted')).toBeVisible()
    if (lang === 'ar') {
      await expect(page.getByTestId('cp-legend-mine')).toHaveText('مناسبتك')
      await expect(page.getByTestId('cp-legend-fasted')).toHaveText('صمتَه')
    }
    const sheet = page.getByTestId('cp-sheet')
    // Thursday 8 Rajab (17 December): ahead, recommended: the times and «نويتُ صيامه»; no «صمتُ»
    await page.locator('.cp-day[data-h="8"]').click()
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId('cp-times').locator('.cp-times-v')).toHaveCount(2)
    await expect(sheet.getByTestId('cp-fasted')).toHaveCount(0)
    await sheet.getByTestId('cp-intend').click()
    await expect(sheet.getByTestId('cp-intend')).toHaveAttribute('aria-checked', 'true')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.suhoor.v1') ?? '{}').days)).toEqual(['2026-12-17'])
    await sizes(page, `mine-day-${lang}`, '[data-testid="cp-sheet"]')
    await ink(page, `mine-day-${lang}`, '.cp-sheet .cp-x, .cp-sheet .cp-medal, .cp-sheet .cp-cta, .cp-sheet .cp-times > span')
    await shot(page, `calendar-mine-day-w390-${lang}`)
    await page.keyboard.press('Escape')
    // today, 4 Rajab: «صمتُ هذا اليوم», no intention; the cell's gold mark
    await page.locator('.cp-day[data-h="4"]').click()
    await expect(sheet.getByTestId('cp-intend')).toHaveCount(0)
    await sheet.getByTestId('cp-fasted').click()
    await page.keyboard.press('Escape')
    await expect(page.locator('.cp-day[data-h="4"]')).toHaveAttribute('data-fasted', 'true')
    // an occasion on 20 Rajab from the day's sheet
    await page.locator('.cp-day[data-h="20"]').click()
    await sheet.getByTestId('cp-add-event').click()
    const ev = page.getByTestId('cp-event-sheet')
    await expect(ev).toBeVisible()
    await expect(ev.getByTestId('cp-event-privacy')).toBeVisible()
    if (lang === 'ar') await expect(ev.getByTestId('cp-event-privacy')).toHaveText('مناسباتك على جهازك، ولا تصلنا.')
    await ev.getByTestId('cp-event-name').fill(lang === 'ar' ? 'ذكرى العائلة' : 'Family day')
    await page.waitForTimeout(250)
    await sizes(page, `mine-event-${lang}`, '[data-testid="cp-event-sheet"]')
    await ink(page, `mine-event-${lang}`, '.cp-sheet .cp-x, .cp-sheet .cp-cta')
    await shot(page, `calendar-mine-event-w390-${lang}`)
    await ev.getByTestId('cp-event-save').click()
    await expect(ev).toHaveCount(0)
    await expect(page.locator('.cp-day[data-h="20"]')).toHaveAttribute('data-mine', 'true')
    await expect(page.locator('.cp-day[data-h="20"] .cp-corner-mine')).toHaveCount(1)
    const row = page.getByTestId('cp-up-mine-e1')
    await expect(row).toBeVisible()
    await expect(row).toHaveAttribute('data-days', '16')
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.myEvents.v1') ?? '{}'))
    expect(stored.list).toEqual([expect.objectContaining({ id: 'e1', basis: 'hijri', y: 1448, m: 7, d: 20, repeat: 'yearly' })])
    await shot(page, `calendar-mine-month-w390-${lang}`, true)
    // edited from «القادم»: once, on the Gregorian 29 December; then deleted
    await row.click()
    await expect(ev).toBeVisible()
    await ev.getByTestId('cp-event-name').fill('X')
    await ev.getByTestId('cp-event-save').click()
    await expect(row.locator('.cp-row-name')).toHaveText('X')
    await row.click()
    await ev.getByTestId('cp-event-delete').click()
    await expect(row).toHaveCount(0)
    await expect(page.locator('.cp-day[data-h="20"]')).not.toHaveAttribute('data-mine', 'true')
    // «صيامي»: today counted; «قضاء رمضان» set to 3, no ruling text
    await expect(page.getByTestId('cp-fasted-count')).toContainText(lang === 'ar' ? '١' : '1')
    await page.getByTestId('cp-tile-fasts').click()
    const fs_ = page.getByTestId('cp-fasts-sheet')
    for (let i = 0; i < 3; i++) await fs_.getByTestId('cp-qada-more').click()
    await expect(fs_.getByTestId('cp-qada-owed')).toHaveText(lang === 'ar' ? '٣' : '3')
    expect(await fs_.textContent()).not.toMatch(/يجب|واجب|فتوى|must|obligat|fatwa/i)
    await sizes(page, `mine-fasts-${lang}`, '[data-testid="cp-fasts-sheet"]')
    await ink(page, `mine-fasts-${lang}`, '.cp-sheet .cp-x, .cp-sheet .cp-medal, .cp-qada .cp-nav')
    await shot(page, `calendar-mine-fasts-w390-${lang}`)
    await page.context().close()
  })
