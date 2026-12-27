// «الأذكار» and the situations in the premium design (relay/w1/topics/mawaqif-premium.md B10; web/src/v2/polish/mawaqif),
// on a build with VITE_POLISH_EMPTY=on, in Chrome at the iPhone 17 Pro Max's and the SE's sizes (Playwright, not the
// simulator: so named in the shots), in Arabic, English and Urdu, by day (10:30) and by night (22:00):
//   1 the home: three time cards, one marked «الآن» (nowPart; and none between noon and Asr), the switch, the 28 situations in five groups in order;
//     no chip, so no button for the duplicate sections (item 6); every framed word and icon centred by its ink (helpers/
//     ink.ts: ≤ 1.5 px or 4% of the frame), the cards' names and the switch AA in either light; by night the lapis;
//   2 the switch: «أدعية» shows the five sections by their names; a section opens in the frame, and back comes home;
//   3 the scroll (item 7): the header shrinks to the small one, the switch stays in view under it, and at the end the
//     last card stands wholly above the floating bar;
//   4 a situation (the home's): its page in the frame with its icon in the header, and «أذكار أخرى في الموضوع» with
//     every hadith of HadeethEnc's section 303 as the Worker answers it (item 5), the same count.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_EMPTY=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5413
//   BASE_URL=http://localhost:5413 SHOTS=<dir> npx playwright test e2e/mawaqif-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { farOff, inkCentred, type Ink } from './helpers/ink'
import { adhkarOut, HAVE_ROWS, workerRoutes } from './helpers/worker-data'
import { MQ_PREMIUM_TEXT } from '../src/v2/polish/mawaqif/strings-mawaqif-premium'
import { TOOLS } from '../src/v2/daily/strings-tools'
import { ORNATE } from '../playwright.config'
// the model's groups and sections as written in mawaqif-premium.ts (the unit test holds the model to them; the model itself
// reads data/mawaqif.json, which Playwright's loader cannot import)
const MQ_GROUPS = [
  { key: 'groupDay', ids: ['waking', 'home', 'toilet', 'mosque', 'adhan', 'food', 'clothes', 'sleep'] },
  { key: 'groupSky', ids: ['travel', 'rain', 'wind', 'crescent'] },
  { key: 'groupFasting', ids: ['fasting', 'iftar'] },
  { key: 'groupStates', ids: ['distress', 'anger', 'pain', 'calamity', 'fear', 'debt', 'istikhara', 'dream'] },
  { key: 'groupPeople', ids: ['sneeze', 'sick', 'condolence', 'majlis', 'graves', 'marriage'] },
] as const
const DUAS_CATS = ['465', '313', '302', '307', '308'] as const

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
] as const
// (before noon: between the noon prayer and Asr «الآن» stands under no list, adhkar-model.ts nowPart)
const TIMES = { day: '2026-12-13T10:30:00+03:00', night: '2026-12-13T22:00:00+03:00', noon: '2026-12-13T12:30:00+03:00' } as const
const LANGS = ['ar', 'en', 'ur'] as const

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

async function open(page: Page, d: (typeof DEVICES)[number], lang: string, at: keyof typeof TIMES, url: string) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['adhkar', 'hadith'], { samples: true })
  await page.addInitScript((l) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
  }, lang)
  await page.goto(url)
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
}

const scroller = (page: Page) => page.locator('.pe').first()

async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  // a situation's card: its circle and its name together are its ink (the circle's ring is drawn, not text)
  const tag = await page.addStyleTag({ content: '[data-ink-off] .mq-rd { background: transparent !important; box-shadow: none !important }' })
  const r = await inkCentred(page, page.locator(sel), axes)
  await tag.evaluate((x) => x.remove())
  for (const x of r.all as Ink[]) INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  // (the Mac judges the 1.5 px, with the phone's own drawing of the fonts: mawaqif 60 passed and goals 38, 26 December 2026)
  if (process.platform !== 'linux') return r.bad
  return farOff(r.bad)
}

async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-playwright.png`) })
}

/** WCAG contrast of an element's computed text colour on the colour its design puts under it. */
async function contrast(page: Page, sel: string, ground: string) {
  return page.locator(sel).first().evaluate((el, ground) => {
    const rgb = (c: string) => {
      const m = c.match(/[\d.]+/g)!.map(Number)
      return m.slice(0, 3)
    }
    const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const a = lum(rgb(getComputedStyle(el).color))
    const b = lum(hex(ground))
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }, ground)
}

for (const d of DEVICES)
  for (const lang of LANGS)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      const T = MQ_PREMIUM_TEXT[lang]

      test(`1 home ${tag}: time cards, «الآن», the switch, the 28 situations in their groups, ink and AA`, async ({ page }) => {
        await open(page, d, lang, at, '/today/adhkar')
        const home = page.getByTestId('adhkar-premium')
        await expect(home).toBeVisible({ timeout: 90_000 })
        await expect(home).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
        await expect(page.locator('header.topbar')).toHaveCount(0)
        await expect(page.locator('.mq-tc')).toHaveCount(3)
        await expect(page.getByTestId('mq-now')).toHaveCount(1)
        await expect(page.getByTestId('mq-now')).toHaveText(T.now)
        // 10:30 in Riyadh is after Fajr and before noon: the morning (adhkar-model.ts nowPart); 22:00 the evening
        await expect(page.getByTestId(`mq-time-${at === 'day' ? 'morning' : 'evening'}`)).toHaveAttribute('aria-current', 'time')
        await expect(page.getByTestId('mq-tab-mawaqif')).toHaveText(T.tabMawaqif)
        await expect(page.getByTestId('mq-tab-mawaqif')).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('.tool-chip')).toHaveCount(0)
        const groups = await page.locator('[data-testid^="mq-group-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(9)))
        expect(groups).toEqual(MQ_GROUPS.map((g) => g.key))
        const tiles = await page.locator('.mq-ptile').evaluateAll((els) => els.map((e) => e.getAttribute('href')!.split('/').pop()))
        expect(tiles).toEqual(MQ_GROUPS.flatMap((g) => [...g.ids]))
        // sizes: names 13.5, nothing under 13, targets 44
        const small = await page.locator('.mq-p').evaluate((root) =>
          [...root.querySelectorAll('.mq-tct, .mq-tn, .mq-nowb, .mq-seg button, .mq-h')].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 13).length,
        )
        expect(small).toBe(0)
        expect(parseFloat(await page.locator('.mq-tn').first().evaluate((e) => getComputedStyle(e).fontSize))).toBeCloseTo(13.5, 1)
        for (const sel of ['.mq-tc', '.mq-ptile', '.mq-seg button', '.ph-back']) {
          const hs = await page.locator(sel).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
          expect(Math.min(...hs), sel).toBeGreaterThanOrEqual(44)
        }
        // AA on the lit paper and the lapis, by day and by night (the computed colours)
        expect(await contrast(page, '.mq-tc:not(.is-now) .mq-tct', '#f3e6c8')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.mq-tc.is-now .mq-tct', '#27498a')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.mq-nowb', '#c9a24a')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.mq-tn', '#f6ecd4')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.mq-seg button[aria-pressed="true"]', '#27498a')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.mq-seg button[aria-pressed="false"]', '#fffaee')).toBeGreaterThanOrEqual(4.5)
        expect(await contrast(page, '.mq-h', at === 'night' ? '#1c3366' : '#f3e9d2')).toBeGreaterThanOrEqual(4.5)
        await settle(page)
        const bad = [
          ...(await ink(page, tag, '.ph-back', 'both')),
          ...(await ink(page, tag, '.mq-nowb', 'both')),
          ...(await ink(page, tag, '.mq-seg button', 'both')),
          ...(await ink(page, tag, '.mq-rd', 'both')),
          ...(await ink(page, tag, '.mq-ptile', 'y')),
        ]
        await scroller(page).evaluate((e) => e.scrollTo({ top: 0 }))
        await page.waitForTimeout(400)
        await shot(page, `mawaqif-${tag}-1-top`)
        expect(bad, `${tag}: centred by ink`).toEqual([])
      })

      test(`2 switch ${tag}: «أدعية» lists the five sections; one opens in the frame and back comes home`, async ({ page }) => {
        await open(page, d, lang, at, '/today/adhkar')
        await expect(page.getByTestId('adhkar-premium')).toBeVisible({ timeout: 90_000 })
        await page.getByTestId('mq-tab-duas').click()
        await expect(page.getByTestId('mq-tab-duas')).toHaveAttribute('aria-pressed', 'true')
        await expect(page).toHaveURL(/part=duas/)
        const rows = await page.locator('[data-testid^="mq-cat-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice(7)))
        expect(rows).toEqual([...DUAS_CATS])
        await expect(page.getByTestId('mq-enc').locator('.mq-h')).toHaveText(T.fromEnc)
        await settle(page)
        const bad = await ink(page, tag, '.mq-enc-row', 'y')
        await scroller(page).evaluate((e) => e.scrollTo({ top: 0 }))
        await page.waitForTimeout(400)
        await shot(page, `mawaqif-${tag}-3-list`)
        expect(bad, `${tag}: centred by ink`).toEqual([])
        await page.getByTestId('mq-cat-465').click()
        await expect(page.getByTestId('adhkar-premium-list')).toBeVisible({ timeout: 30_000 })
        await expect(page.locator('.ph-title')).toHaveText(TOOLS[lang].cat['465'])
        // (its cards where the server's rows are; GitHub's samples have none of this section in English)
        if (HAVE_ROWS || adhkarOut('465', lang)?.items.length) await expect(page.locator('.tool-card').first()).toBeVisible({ timeout: 30_000 })
        await page.goBack()
        await expect(page.getByTestId('adhkar-premium')).toBeVisible({ timeout: 30_000 })
        await expect(page.getByTestId('mq-tab-duas')).toHaveAttribute('aria-pressed', 'true')
      })

      test(`3 scroll ${tag}: the header shrinks, the switch stays in view, the last card above the bar`, async ({ page }) => {
        await open(page, d, lang, at, '/today/adhkar')
        await expect(page.getByTestId('adhkar-premium')).toBeVisible({ timeout: 90_000 })
        await settle(page)
        // the switch's band shows only while it is held under the header
        await expect(page.locator('.mq-segwrap')).not.toHaveAttribute('data-stuck', '')
        await scroller(page).evaluate((e) => e.scrollTo({ top: 520 }))
        await page.waitForTimeout(500)
        await expect(page.locator('.mq-segwrap')).toHaveAttribute('data-stuck', '')
        await expect(page.getByTestId('painted-header')).toHaveAttribute('style', /--ph-k: 1/)
        const hd = await page.getByTestId('painted-header').boundingBox()
        const sw = await page.getByTestId('mq-switch').boundingBox()
        expect(Math.round(hd!.height)).toBe(d.safe + 118)
        expect(sw!.y).toBeGreaterThanOrEqual(hd!.y + hd!.height - 0.5)
        expect(sw!.y).toBeLessThan(hd!.y + hd!.height + 12)
        // its band under the head's foot, which melts over its last 14: no row is seen between the two
        const band = await page.locator('.mq-segwrap').boundingBox()
        expect(band!.y).toBeLessThanOrEqual(hd!.y + hd!.height - 14)
        await shot(page, `mawaqif-${tag}-2-scrolled`)
        // the end: the last card wholly above where the floating bar stands (its height, 22 px over the edge and the
        // home indicator's area), whether it is shown or hidden by the scroll at that moment
        await scroller(page).evaluate((e) => e.scrollTo({ top: e.scrollHeight }))
        await page.waitForTimeout(600)
        const navH = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.shell')!).getPropertyValue('--v2-nav-h')) || 60)
        const lastBottom = await page.locator('.mq-ptile').last().evaluate((e) => e.getBoundingClientRect().bottom)
        const barTop = d.h - d.bottom - 22 - navH
        expect(lastBottom, `last card ${lastBottom} vs bar top ${barTop}`).toBeLessThanOrEqual(barTop)
      })

      test(`4 situation ${tag}: the home's page, its icon in the header, and section 303 under «أذكار أخرى في الموضوع»`, async ({ page }) => {
        await open(page, d, lang, at, '/today/adhkar')
        await expect(page.getByTestId('adhkar-premium')).toBeVisible({ timeout: 90_000 })
        await page.getByTestId('mq-home').click()
        await expect(page.getByTestId('mq-sit-premium')).toBeVisible({ timeout: 30_000 })
        await expect(page).toHaveURL(/\/mawaqif\/home/)
        await expect(page.getByTestId('mq-head-icon')).toBeVisible()
        const more = page.getByTestId('mq-more')
        await expect(more).toHaveAttribute('data-cat', '303')
        await expect(more.locator('.mq-h')).toHaveText(T.moreInTopic)
        await expect(more).toHaveAttribute('data-count', /\d+/, { timeout: 30_000 })
        if (HAVE_ROWS) {
          const want = adhkarOut('303', lang)!.items.length
          expect(want).toBeGreaterThan(0)
          await expect(more.locator('.tool-card')).toHaveCount(want)
          expect(await more.locator('.tool-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-hadith')))).toEqual(adhkarOut('303', lang)!.items.map((x) => x.id))
        }
        await settle(page)
        const bad = [...(await ink(page, `${tag}-situation`, '.mq-hd-ic', 'both')), ...(await ink(page, `${tag}-situation`, '.ph-back', 'both'))]
        await scroller(page).evaluate((e) => e.scrollTo({ top: 0 }))
        await page.waitForTimeout(400)
        await shot(page, `mawaqif-${tag}-4-situation`)
        await more.scrollIntoViewIfNeeded()
        await page.waitForTimeout(300)
        await shot(page, `mawaqif-${tag}-5-more`)
        expect(bad, `${tag}: centred by ink`).toEqual([])
        // back to the home, the situations' choice kept
        await page.getByTestId('ph-back').click()
        await expect(page.getByTestId('adhkar-premium')).toBeVisible({ timeout: 30_000 })
      })
    }

// item 6 (review condition): the duplicate sections are no button of the premium screen, and an old link still opens each
// in the premium frame, with its dhikrs and no chips; and item 5 on the mosque's page: section 306, every hadith of it.
const HIDDEN = ['travel', 'sleep', 'toilet', 'food', 'fasting'] as const
for (const lang of ['ar', 'en'] as const) {
  const d = DEVICES[0]
  // between noon and Asr it is the time of neither list (adhkar-model.ts nowPart; the council, 25 December 2026)
  test(`1b noon ${lang}: «الآن» stands under no list`, async ({ page }) => {
    await open(page, d, lang, 'noon', '/today/adhkar')
    await expect(page.locator('.mq-tc')).toHaveCount(3, { timeout: 90_000 })
    await settle(page)
    await expect(page.getByTestId('mq-now')).toHaveCount(0)
    await expect(page.locator('[data-testid^="mq-time-"][aria-current]')).toHaveCount(0)
  })
  for (const k of HIDDEN)
    test(`6 old link ${lang}: ?part=${k} still opens its section in the frame`, async ({ page }) => {
      await open(page, d, lang, 'day', `/today/adhkar?part=${k}`)
      await expect(page.getByTestId('adhkar-premium-list')).toBeVisible({ timeout: 90_000 })
      await expect(page.getByTestId('adhkar-premium')).toHaveCount(0)
      await expect(page.locator('.tool-chip')).toHaveCount(0)
      await expect(page.locator('.dhikr-intro').first()).toBeVisible({ timeout: 30_000 })
      expect(await page.locator('.dhikr-intro').count()).toBeGreaterThan(0)
      const title = (await page.locator('.ph-title').innerText()).trim()
      if (k === 'sleep') expect(title).toBe(TOOLS[lang].sleepWaking)
      else expect(title).not.toBe(TOOLS[lang].adhkarTitle)
      expect(title.length).toBeGreaterThan(0)
    })

  test(`7 mosque ${lang}: /mawaqif/mosque shows section 306 under «أذكار أخرى في الموضوع», every hadith, its links centred`, async ({ page }) => {
    await open(page, d, lang, 'day', '/mawaqif/mosque')
    await expect(page.getByTestId('mq-sit-premium')).toBeVisible({ timeout: 90_000 })
    const more = page.getByTestId('mq-more')
    await expect(more).toHaveAttribute('data-cat', '306')
    await expect(more.locator('.mq-h')).toHaveText(MQ_PREMIUM_TEXT[lang].moreInTopic)
    await expect(more).toHaveAttribute('data-count', /\d+/, { timeout: 30_000 })
    if (HAVE_ROWS) {
      const want = adhkarOut('306', lang)!.items
      expect(want.length).toBeGreaterThan(0)
      await expect(more.locator('.tool-card')).toHaveCount(want.length)
      expect(await more.locator('.tool-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-hadith')))).toEqual(want.map((x) => x.id))
    }
    await settle(page)
    // the cards' «فضله» source links, centred by their ink as on the adhkar page (watchInk with Adhkar.tsx INK)
    const bad = await ink(page, `${d.key}-${lang}-mosque-more`, '.mq-more .dhikr-virtue .src a', 'y')
    await more.scrollIntoViewIfNeeded()
    await shot(page, `mawaqif-${d.key}-${lang}-day-6-mosque-more`)
    expect(bad, 'centred by ink').toEqual([])
  })
}
