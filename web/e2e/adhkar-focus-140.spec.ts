import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { TOOLS } from '../src/v2/daily/strings-tools'
import { FOCUS_TEXT } from '../src/v2/daily/adhkar/focus/strings-focus'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'
import { inkCentred } from './helpers/ink'
import { openSettings } from './helpers/look'
import { ORNATE } from '../playwright.config'

// The adhkar's reading mode (relay/w1/topics/adhkar-focus.md G3, G4; Talal 12 Dec 18:57: «لازم يكون اللي بينطقه في نفس
// الوقت هو اللي جاهز قدامك»), in a browser, on a build with VITE_ADHKAR_FOCUS=1:
//   - text identity: every dhikr of the three lists, in ar, en, fr and ur, shows in the reading mode (its card, then its
//     sheet with the hadith opened) exactly the texts of its card in the list (?view=list), in the same order;
//   - the counter: each press counts with a light tap, the last with the success vibration and the next after 0.6 s;
//     a dhikr without a number reads «تمّ»; the progress and «٤ من ٨»; the counts are the list's own;
//   - the place kept on reopening, the start again the next day; «القائمة» and back; the sheet (Esc, the focus back);
//     the closing screen; the swipe and the arrows in the reading's direction;
//   - the motion: a view transition between adhkar, none with «تقليل الحركة» (a fade); the vibration switch;
//   - the framed texts centred by their ink (CLAUDE.md §8) on the first screen, the sheet and the closing screen, by
//     day and by night (the time light).
// And on the default build (no flag): the page is the list as before, and the settings have no vibration row.
//   cd web && VITE_ADHKAR_FOCUS=1 npx vite build --outDir <dir> && npx vite preview --outDir <dir> --port 5245
//   BASE_URL=http://localhost:5245 ADHKAR_FOCUS=1 npx playwright test e2e/adhkar-focus-140.spec.ts --project=mobile
// SHOTS=dir saves the first screen, the sheet open and the closing screen (ar, en; day, night) there.
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'data/processed (the rows D1 is loaded from) is not in this tree')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ storageState: ORNATE, serviceWorkers: 'block' })

const FOCUS = process.env.ADHKAR_FOCUS === '1'
const SHOTS = process.env.SHOTS ?? ''
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
const DAY = '2026-12-13T08:40:00+03:00'
const NIGHT = '2026-12-13T21:30:00+03:00'
const PARTS = ['morning', 'evening', 'night'] as const
type Part = (typeof PARTS)[number]

async function open(page: Page, lang: string, part: Part, o: { at?: string; extra?: string; reduced?: boolean } = {}) {
  await page.clock.setFixedTime(new Date(o.at ?? DAY))
  if (o.reduced) await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`/today/adhkar?lang=${lang}&part=${part}${o.extra ?? ''}`)
}
async function setup(page: Page, lang: string) {
  await workerRoutes(page)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(
    ([place, lang]) => {
      if (!sessionStorage.getItem('fx-seeded')) {
        sessionStorage.setItem('fx-seeded', '1')
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('muslim.place.v1', JSON.stringify(place))
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      }
      // what the page asks of the device and of the browser's motion, counted
      const w = window as unknown as { __buzz: number[]; __vt: number }
      w.__buzz = []
      w.__vt = 0
      Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (ms: number) => (w.__buzz.push(ms), true) })
      const d = document as Document & { startViewTransition?: (cb: () => void) => unknown }
      const vt = d.startViewTransition?.bind(document)
      if (vt) d.startViewTransition = (cb: () => void) => (w.__vt++, vt(cb))
    },
    [RIYADH, lang] as const,
  )
}
const buzzes = (page: Page) => page.evaluate(() => (window as unknown as { __buzz: number[] }).__buzz.slice())
const vts = (page: Page) => page.evaluate(() => (window as unknown as { __vt: number }).__vt)
const card = (page: Page) => page.getByTestId('focus-card')
const idOf = (page: Page) => card(page).getAttribute('data-hadith')

/** An element's runs of text in order, without the subtrees `drop` names (the unit test's measure, in the page). */
const texts = (l: Locator, drop: string) =>
  l.evaluate((el, drop) => {
    const out: string[] = []
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement
      if (!p || (drop && p.closest(drop))) continue
      const t = n.textContent!.trim()
      if (t) out.push(t)
    }
    return out
  }, drop)
/** The texts once they stop changing (the meanings, the ayat and the virtues' rows arrive after the words). */
async function settled(read: () => Promise<string[]>) {
  let last = await read()
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 250))
    const now = await read()
    if (JSON.stringify(now) === JSON.stringify(last)) return now
    last = now
  }
  return last
}
async function ayatIn(l: Locator) {
  const q = l.locator('.dhikr-quran')
  if (await q.count()) await expect(q.locator('[data-testid^="ayat-"]').first()).toBeVisible({ timeout: 15_000 })
}
/** The list's dhikrs in the list's own order (?view=list). */
async function listIds(page: Page, lang: string, part: Part) {
  await open(page, lang, part, { extra: '&view=list' })
  const cards = page.locator('main .tool-card[data-hadith]')
  await expect(cards.first()).toBeVisible()
  return cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.hadith!))
}
/** No move under way (the view transition over). */
const still = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.dataset.fxMove ?? '')).toBe('')
/** A box once its entrance has run (the sheet comes up in 200 ms). */
const settledIn = (l: Locator) => l.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)).then(() => undefined))
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)

test.describe('the reading mode (VITE_ADHKAR_FOCUS=1)', () => {
  test.skip(!FOCUS, 'a build with VITE_ADHKAR_FOCUS=1 (and ADHKAR_FOCUS=1 here)')

  for (const lang of ['ar', 'en', 'fr', 'ur'] as const)
    test(`${lang}: text identity, each dhikr of the three lists as its card in the list, letter for letter`, async ({ page }) => {
      test.setTimeout(240_000)
      await setup(page, lang)
      for (const part of PARTS) {
        // the list as it is: each card, its hadith opened
        await open(page, lang, part, { extra: '&view=list' })
        const cards = page.locator('main .tool-card[data-hadith]')
        await expect(cards.first()).toBeVisible()
        const ids = await cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.hadith!))
        const list = new Map<string, string[]>()
        // «شارك كبطاقة» is a button and not the dhikr's text: it stands at the card's foot in the list and under the source in the
        // reading mode (24 December), so it is counted by itself, the same in both, and left out of the words compared
        const shares = new Map<string, number>()
        for (const id of ids) {
          const c = page.locator(`main .tool-card[data-hadith="${id}"]`)
          await c.getByTestId(`more-${id}`).click()
          await expect(c.getByTestId(`fold-${id}`)).toBeVisible()
          await ayatIn(c)
          list.set(id, await settled(() => texts(c, `.tool-count, button.dhikr-more, [data-testid="dhikr-cards-${id}"]`)))
          shares.set(id, await c.getByTestId(`dhikr-cards-${id}`).count())
        }
        // the reading mode, from its first dhikr to its last
        await page.evaluate(() => localStorage.removeItem('muslim.adhkar.focus.v1'))
        await open(page, lang, part)
        await expect(card(page)).toBeVisible()
        const seen: string[] = []
        for (let i = 0; i < ids.length; i++) {
          const id = (await idOf(page))!
          seen.push(id)
          await ayatIn(card(page))
          const head = await settled(() => texts(card(page), '.fx-more, [data-testid="focus-cards"]'))
          expect(await card(page).getByTestId('focus-cards').count(), `${lang} ${part} ${id}: «شارك كبطاقة» as in the list`).toBe(shares.get(id))
          await page.getByTestId('focus-more').click()
          const sheet = page.getByTestId('focus-sheet')
          await expect(sheet).toBeVisible()
          await sheet.getByTestId(`more-${id}`).click()
          await expect(sheet.getByTestId(`fold-${id}`)).toBeVisible()
          const rest = await settled(() => texts(sheet, '.fx-rule, button.dhikr-more'))
          expect([...head, ...rest], `${lang} ${part} ${id}`).toEqual(list.get(id))
          await page.keyboard.press('Escape')
          await expect(sheet).toBeHidden()
          if (i < ids.length - 1) {
            await page.getByTestId('focus-next').click()
            await expect(card(page)).not.toHaveAttribute('data-hadith', id)
          }
        }
        expect([...shares.values()].filter(Boolean).length, `${lang} ${part}: dhikrs that can be shared`).toBeGreaterThan(0)
        // the list's dhikrs in the list's order, none added or dropped
        expect(seen, `${lang} ${part}`).toEqual(ids)
        expect(await noSideScroll(page)).toBe(true)
      }
    })

  test('ar: the counter, the progress, the place kept, the list and back, a new day', async ({ page }) => {
    const s = TOOLS.ar
    const f = FOCUS_TEXT.ar
    await setup(page, 'ar')
    // the list's order as the list shows it (the server's: by grade, then by number)
    const ids = await listIds(page, 'ar', 'morning')
    const k = ids.indexOf('5508')
    expect(ids.length).toBe(8)
    expect(k).toBeGreaterThan(0)
    await open(page, 'ar', 'morning')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[0])
    await expect(page.getByTestId('focus-of')).toHaveText('١ من ٨')
    await expect(page.locator('.fx-prog i')).toHaveCount(8)
    await expect(page.locator('.fx-prog i.cur')).toHaveCount(1)
    await expect(page.getByTestId('focus-prev')).toBeDisabled()
    await expect(page.locator('.fx-title')).toHaveText(s.cat.morning)
    // a dhikr without a number (3008): «تمّ», and the next after the pause
    expect(ids[0]).toBe('3008')
    await expect(page.getByTestId('focus-count')).toHaveText(s.done)
    await expect(page.locator('.fx-hint')).toHaveText(f.markHint)
    await page.getByTestId('focus-count').click()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1], { timeout: 3000 })
    await expect(page.locator('.fx-prog i').nth(0)).toHaveClass(/done/)
    await expect(page.getByTestId('focus-of')).toHaveText('٢ من ٨')
    // to 5508 (three times): a light tap at each press, the success at the third, the next 0.6 s after
    for (let i = 1; i < k; i++) await page.getByTestId('focus-next').click()
    await expect(card(page)).toHaveAttribute('data-hadith', '5508')
    await expect(page.getByTestId('focus-count')).toHaveText('٠/٣')
    await expect(page.locator('.fx-hint')).toHaveText(s.tapEach)
    await page.evaluate(() => ((window as unknown as { __buzz: number[] }).__buzz.length = 0))
    await page.getByTestId('focus-count').click()
    await expect(page.getByTestId('focus-count')).toHaveText('١/٣')
    await page.getByTestId('focus-count').click()
    await expect(page.getByTestId('focus-count')).toHaveText('٢/٣')
    const t0 = Date.now()
    await page.getByTestId('focus-count').click()
    await expect(page.getByTestId('focus-count')).toHaveText(s.done)
    await expect(card(page)).toHaveAttribute('data-hadith', '5508')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[k + 1], { timeout: 3000 })
    expect(Date.now() - t0).toBeGreaterThanOrEqual(550)
    expect(await buzzes(page)).toEqual([10, 10, 120])
    await expect(page.locator('.fx-prog i').nth(k)).toHaveClass(/done/)
    // the counts are the list's own
    const counts = await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.adhkar.v1')!))
    expect(counts.n['morning:5508']).toBe(3)
    // reopened: where it was left, its marks kept
    await page.reload()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[k + 1])
    await expect(page.locator('.fx-prog i.done')).toHaveCount(2)
    // «القائمة»: the page whole, 5508 counted there; back: the reading again, at its place
    await page.getByTestId('focus-list').click()
    await expect(page.locator('main .tool-card').first()).toBeVisible()
    await expect(page.getByTestId('count-5508')).toHaveText(s.done)
    await expect(page.getByTestId('adhkar-focus')).toHaveCount(0)
    expect(new URL(page.url()).searchParams.get('view')).toBe('list')
    await page.goBack()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[k + 1])
    // the next day: from the start, nothing counted
    await open(page, 'ar', 'morning', { at: '2026-12-14T08:40:00+03:00' })
    await expect(card(page)).toHaveAttribute('data-hadith', ids[0])
    await expect(page.locator('.fx-prog i.done')).toHaveCount(0)
    // a link to a dhikr opens it (?hadith=, the widget's page)
    await open(page, 'ar', 'evening', { extra: '&hadith=66086' })
    await expect(card(page)).toHaveAttribute('data-hadith', '66086')
  })

  test('ar: «فضله وشرحه», the closing screen, the swipe and the arrows; the motion and «تقليل الحركة»', async ({ page }) => {
    const f = FOCUS_TEXT.ar
    await setup(page, 'ar')
    const ids = await listIds(page, 'ar', 'morning')
    await open(page, 'ar', 'morning')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[0])
    // the sheet: a dialog named by its button, «فضله» first, Esc closes it and the focus comes back to the button
    const more = page.getByTestId('focus-more')
    await expect(more).toHaveText(f.more)
    await more.click()
    const sheet = page.getByRole('dialog', { name: f.more })
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId(`virtue-${ids[0]}`)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(more).toBeFocused()
    // a drag down on its handle closes it (once it has come up)
    await more.click()
    await expect(sheet).toBeVisible()
    await settledIn(sheet)
    const grab = (await page.getByTestId('focus-sheet-grab').boundingBox())!
    await page.mouse.move(grab.x + grab.width / 2, grab.y + grab.height / 2)
    await page.mouse.down()
    await page.mouse.move(grab.x + grab.width / 2, grab.y + 260, { steps: 6 })
    await page.mouse.up()
    await expect(sheet).toBeHidden()
    // a short drag settles it back
    await more.click()
    await settledIn(sheet)
    const g2 = (await page.getByTestId('focus-sheet-grab').boundingBox())!
    await page.mouse.move(g2.x + g2.width / 2, g2.y + g2.height / 2)
    await page.mouse.down()
    await page.mouse.move(g2.x + g2.width / 2, g2.y + 30, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(400)
    await expect(sheet).toBeVisible()
    expect(await sheet.evaluate((d) => (d as HTMLElement).style.transform)).toBe('')
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    // the move between adhkar is a view transition where the browser has one (this Chrome does)
    const v0 = await vts(page)
    await page.getByTestId('focus-next').click()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1])
    expect(await vts(page)).toBe(v0 + 1)
    // a tap while the words slide is not lost (the browser hit-tests its picture of the page then): two quick «التالي»
    // are two steps, and two quick «السابق» bring it back
    const tapTwice = async (id: string) => {
      const b = (await page.getByTestId(id).boundingBox())!
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
      await page.waitForTimeout(30)
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
    }
    await tapTwice('focus-next')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[3])
    await tapTwice('focus-prev')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1])
    await still(page)
    // a swipe: in a right-to-left page the finger moves right for the next, left for the previous
    const st = (await page.locator('.fx-stage').boundingBox())!
    const y = st.y + st.height / 2
    const swipe = async (from: number, to: number) => {
      await page.mouse.move(from, y)
      await page.mouse.down()
      await page.mouse.move(to, y, { steps: 5 })
      await page.mouse.up()
    }
    await swipe(st.x + 60, st.x + st.width - 40)
    await expect(card(page)).toHaveAttribute('data-hadith', ids[2])
    await still(page)
    await swipe(st.x + st.width - 40, st.x + 60)
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1])
    await still(page)
    // a short drag is no swipe
    await swipe(st.x + 150, st.x + 165)
    await page.waitForTimeout(300)
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1])
    // the arrows as on the screen: ← the next in Arabic
    await page.keyboard.press('ArrowLeft')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[2])
    await page.keyboard.press('ArrowRight')
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1])
    // to the end: the closing screen, its vibration, and «من البداية»
    await page.evaluate(() => ((window as unknown as { __buzz: number[] }).__buzz.length = 0))
    for (let i = 1; i < ids.length; i++) await page.getByTestId('focus-next').click()
    const end = page.getByTestId('focus-end')
    await expect(end).toBeVisible()
    await expect(end.locator('.fx-end-title')).toHaveText(f.closing.morning)
    expect(await buzzes(page)).toEqual([200])
    await page.reload()
    await expect(end).toBeVisible()
    await page.getByTestId('focus-again').click()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[0])
    // «تقليل الحركة»: no view transition, the new dhikr fades in, nothing slides
    await open(page, 'ar', 'morning', { reduced: true })
    const v1 = await vts(page)
    await page.getByTestId('focus-next').click()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[1])
    expect(await vts(page)).toBe(v1)
    await expect(card(page)).toHaveAttribute('data-enter', 'fade')
    expect(await card(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('fx-fade')
  })

  test('the vibration switch: on by default, off in the settings, and then nothing vibrates', async ({ page }) => {
    await setup(page, 'ar')
    const ids = await listIds(page, 'ar', 'morning')
    await page.goto('/')
    await openSettings(page)
    const sw = page.getByTestId('haptics-adhkar')
    await expect(sw).toBeVisible()
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('muslim.haptics.v1')!))).toEqual({ adhkar: false })
    await open(page, 'ar', 'morning', { extra: '&hadith=5508' })
    await expect(card(page)).toHaveAttribute('data-hadith', '5508')
    for (let i = 0; i < 3; i++) await page.getByTestId('focus-count').click()
    await expect(card(page)).toHaveAttribute('data-hadith', ids[ids.indexOf('5508') + 1], { timeout: 3000 })
    expect(await buzzes(page)).toEqual([])
  })

  for (const lang of ['ar', 'en'] as const)
    for (const [when, at] of [
      ['day', DAY],
      ['night', NIGHT],
    ] as const)
      test(`${lang} ${when}: the time light, and the framed texts centred by their ink on the first screen, the sheet and the closing screen`, async ({ page }) => {
        await setup(page, lang)
        await open(page, lang, 'morning', { at })
        await expect(card(page)).toBeVisible()
        await expect(page.getByTestId('adhkar-focus')).toHaveAttribute('data-light', when === 'night' ? 'night' : /^(fajr|morning|dhuhr|asr|maghrib)$/)
        // by night the stars, round the words where there is room and round the counter
        if (when === 'night')
          await expect
            .poll(() => page.getByTestId('time-paper-stars').evaluateAll((els) => els.reduce((n, e) => n + Number(e.getAttribute('data-count') ?? 0), 0)))
            .toBeGreaterThan(0)
        const bad: string[] = []
        const shot = async (name: string) => {
          if (!SHOTS) return
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `focus-${lang}-${when}-${name}-390.png`), animations: 'disabled' })
        }
        await page.waitForTimeout(400)
        await shot('first')
        const both = await inkCentred(page, page.locator('.fx-ib, .fx-pill-in, .fx-nav, .fx-count-in'), 'both')
        const y = await inkCentred(page, page.locator('.fx-more, .fx .dhikr-box'))
        expect(both.n + y.n).toBeGreaterThanOrEqual(6)
        bad.push(...both.bad, ...y.bad)
        // the sheet
        await page.getByTestId('focus-more').click()
        await expect(page.getByTestId('focus-sheet')).toBeVisible()
        await page.waitForTimeout(400)
        await shot('sheet')
        const sheet = await inkCentred(page, page.locator('.fx-sheet .dhikr-virtue .src a, .fx-full'))
        expect(sheet.n).toBeGreaterThanOrEqual(1)
        bad.push(...sheet.bad.map((x) => `sheet: ${x}`))
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('focus-sheet')).toBeHidden()
        // the closing screen
        for (let i = 0; i < 8; i++) await page.getByTestId('focus-next').click()
        await expect(page.getByTestId('focus-end')).toBeVisible()
        await page.waitForTimeout(400)
        await shot('end')
        const endB = await inkCentred(page, page.locator('.fx-end-btn, .fx-ib, .fx-pill-in'), 'both')
        const endY = await inkCentred(page, page.locator('.fx-again'))
        bad.push(...[...endB.bad, ...endY.bad].map((x) => `end: ${x}`))
        expect(bad, `${lang} ${when}: off the middle by their ink`).toEqual([])
        expect(await noSideScroll(page)).toBe(true)
      })
})

test.describe('the default build (no flag): the list as before', () => {
  test.skip(FOCUS, 'the default build only')
  test('the adhkar page is the list, with no reading mode, and the settings have no vibration row', async ({ page }) => {
    await setup(page, 'ar')
    await open(page, 'ar', 'morning')
    await expect(page.locator('main .tool-card').first()).toBeVisible()
    await expect(page.getByTestId('adhkar-focus')).toHaveCount(0)
    await expect(page.locator('main.adhkar-motion')).toHaveCount(0)
    await page.goto('/')
    await openSettings(page)
    await expect(page.getByTestId('settings-language')).toBeVisible()
    await expect(page.getByTestId('haptics-adhkar')).toHaveCount(0)
  })
})
