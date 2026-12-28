import { expect, test, type Page } from '@playwright/test'
import { INTERFACE_LANGS as LANGS } from '../../shared/langs'
import { asPhone, type Rec } from './helpers/as-phone'
import { openSettings } from './helpers/look'

// «أيقونة المناسبات» on the iPhone, where it is on since 28 December 2026 (web/release-flags.json VITE_OCC_ICON; native/occasion-icon.ts): the one
// question over the home at rest in Ramadan and on an Eid announced, both answers in reach on a short phone in every language; «yes» puts the
// occasion's icon up and keeps the person's own, which is back after the Eid; «no» is never asked again; the settings' row under «مظهر المناسبات».
// The phone's own side (UIApplication.setAlternateIconName) is the simulator's: scripts/ios-sim/cloud.sh icon, on the branch ios-sim-1224.
// On the built app: there a page's own sizes may lose to a shared file's, which the dev server never shows (review of 28 December).
//   npx vite build --outDir <d> && npx vite preview --outDir <d> --port <p>   (web/)
//   BASE_URL=http://localhost:<p> npx playwright test e2e/occasion-icon-1228.spec.ts --project=mobile
// SHOTS=<dir> keeps the pictures.

test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: { cookies: [], origins: [] } })
test.skip(({ isMobile }) => !isMobile, 'a phone page')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { before: '2027-01-20T10:00:00+03:00', ramadan: '2027-02-10T10:00:00+03:00', later: '2027-02-11T10:00:00+03:00', night: '2027-02-15T21:01:00+03:00', fitr: '2027-03-09T10:00:00+03:00', after: '2027-03-20T10:00:00+03:00' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
const SHOTS = process.env.SHOTS ?? ''
type Day = keyof typeof WHEN
const time = (d: Day) => new Date(WHEN[d])

/** The app on an iPhone that has had it since before Ramadan, its icon `icon` (null: the primary), in «مزخرف», or in «حبر» where the build has it. */
async function iPhone(page: Page, day: Day, icon: string | null = null, style: 'ornate' | 'ink' = 'ornate') {
  await asPhone(page, { icon })
  await page.clock.install({ time: time(day) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
  await page.addInitScript(([p, style]) => {
    const once = (k: string, v: object | string) => localStorage.getItem(k) ?? localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
    once('muslim.place.v1', p)
    once('muslim.welcome.v1', '1')
    once('muslim.firstRun.v1', { v: 140, kind: 'upgrade', at: '2027-01-10T07:00:00.000Z', accepted: '2027-01-10T07:00:00.000Z' })
    once('muslim.journey.v1', { v: 1, asked: {}, dismissed: {}, done: { at: '2027-01-10T07:01:00.000Z', how: 'start', kind: 'upgrade' } })
    once('muslim.alertSound.v1', { prayer: 'adhan', asked: true })
    once('muslim.style.v1', { style, appearance: 'auto' })
  }, [RIYADH, style] as const)
}
const q = (page: Page) => page.getByTestId('occasion-icon')
/** An iPhone's screen, with what its clock and its home bar take of it. */
async function screen(page: Page, width: number, height: number, top: number, bottom: number) {
  await page.setViewportSize({ width, height })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
}
const home = async (page: Page, lang: string) => {
  await page.goto(`/?lang=${lang}`)
  await page.locator('main').waitFor()
}
/** Opened again on another day: the welcome that every opening shows is passed, and the home left to come to rest. */
async function settled(page: Page) {
  const start = page.getByTestId('welcome-start')
  await start.waitFor({ timeout: 8_000 }).then(
    () => start.click(),
    () => undefined,
  )
}
/** The app has looked at the icon that is up (three seconds into the home's rest) and done what that asks for: only then is «nothing» an answer. */
async function looked(page: Page) {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __calls: Rec[] }).__calls.filter((c) => c.plugin === 'AppIcon' && c.method === 'get').length), { timeout: 60_000 })
    .toBeGreaterThan(0)
  await page.waitForTimeout(700)
}
const icons = (page: Page) =>
  page.evaluate(() => (window as unknown as { __calls: Rec[] }).__calls.filter((c) => c.plugin === 'AppIcon' && c.method === 'set').map((c) => c.options.name ?? null))
const up = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('phone.icon') ?? 'null'))
const kept = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.occasions.icon.v1') ?? 'null'))

/** What is wrong with the question as it lies: a word past its button or the screen, the text and the two answers nearer than 8 points, an answer
 *  under the fold, the medallion not of the size this page gives it (native/occasion-icon.css). */
const wrong = (page: Page, foot: number) =>
  page.evaluate((foot) => {
    const root = document.querySelector<HTMLElement>('[data-testid="occasion-icon"]')!
    const bad: string[] = []
    const ink = (el: Element) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      const all = [...r.getClientRects()].filter((b) => b.width > 0)
      return { left: Math.min(...all.map((b) => b.left)), right: Math.max(...all.map((b) => b.right)), top: Math.min(...all.map((b) => b.top)), bottom: Math.max(...all.map((b) => b.bottom)) }
    }
    const [title, text] = [root.querySelector('.up-title')!, root.querySelector('.up-must')!]
    const [yes, no] = [root.querySelector('.up-btn')!, root.querySelector('.up-later')!]
    const icon = root.querySelector('.up-icon')!.getBoundingClientRect()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const size = Math.max(152, Math.min(innerWidth, innerHeight * (innerHeight <= 680 ? 0.4 : 0.46), 600, innerHeight - 27 * rem))
    const medal = root.querySelector('.up-medal')!.getBoundingClientRect().height
    if (Math.abs(medal - size) > 1) bad.push(`the medallion is ${medal.toFixed(1)}, not ${size.toFixed(1)}`)
    if (icon.width < 40) bad.push(`the icon is ${Math.round(icon.width)} wide`)
    for (const [name, el] of [['title', title], ['text', text], ['yes', yes], ['no', no]] as const) {
      const b = ink(el)
      if (b.left < 16 || b.right > innerWidth - 16) bad.push(`${name}: ${Math.round(b.left)} to ${Math.round(b.right)} of ${innerWidth}`)
    }
    const [y, yi, ni] = [yes.getBoundingClientRect(), ink(yes), ink(no)]
    if (yi.left - y.left < 12 || y.right - yi.right < 12 || yi.top < y.top || yi.bottom > y.bottom) bad.push('the words of «yes» leave their button')
    if (y.top - ink(text).bottom < 8) bad.push(`text to «yes»: ${(y.top - ink(text).bottom).toFixed(1)}`)
    if (ni.top - y.bottom < 8) bad.push(`«yes» to «no»: ${(ni.top - y.bottom).toFixed(1)}`)
    if (root.scrollTop !== 0 || ni.bottom > innerHeight - foot) bad.push(`«no» ends at ${Math.round(ni.bottom)} of ${innerHeight - foot}`)
    if (root.scrollWidth > root.clientWidth) bad.push('wider than the screen')
    return bad
  }, foot)

test('in Ramadan: asked once the home is at rest; «yes» puts the icon up and keeps the person’s own; the Eid’s after it; and their own is back', async ({ page }) => {
  test.setTimeout(240_000)
  await iPhone(page, 'before', 'AppIconIvory')
  await home(page, 'ar')
  await settled(page)
  await looked(page)
  await expect(q(page), 'an ordinary day').toHaveCount(0)
  // a day of Ramadan
  await page.clock.setSystemTime(time('ramadan'))
  await home(page, 'ar')
  await settled(page)
  await expect(q(page)).toBeVisible()
  await expect(q(page)).toHaveAttribute('data-icon', 'ramadan')
  await expect(q(page)).toContainText('هل نبدّل أيقونة التطبيق في رمضان والعيدين؟')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/icon-ask-ar.png` })
  expect(await icons(page)).toEqual([])
  await page.getByTestId('occasion-icon-yes').click()
  await expect.poll(() => up(page)).toBe('AppIconRamadan')
  expect(await kept(page)).toEqual({ wish: 'on', own: 'ivory' })
  // the day after: up already, nothing asked and nothing changed
  await page.clock.setSystemTime(time('later'))
  await home(page, 'ar')
  await settled(page)
  await looked(page)
  await expect(q(page)).toHaveCount(0)
  expect(await icons(page)).toEqual([])
  // the Eid, announced: its own; and the days after it, the person's
  await page.clock.setSystemTime(time('fitr'))
  await home(page, 'ar')
  await settled(page)
  await expect.poll(() => up(page), { timeout: 60_000 }).toBe('AppIconEid')
  await page.clock.setSystemTime(time('after'))
  await home(page, 'ar')
  await settled(page)
  await expect.poll(() => up(page), { timeout: 60_000 }).toBe('AppIconIvory')
  expect(await kept(page)).toEqual({ wish: 'on' })
})

test('«no»: the icon stays, and it is not asked again; the settings’ row turns it on, and off', async ({ page }) => {
  test.setTimeout(240_000)
  await iPhone(page, 'ramadan', null, 'ink')
  await home(page, 'en')
  await settled(page)
  await expect(q(page)).toBeVisible()
  await page.getByTestId('occasion-icon-no').click()
  await expect(q(page)).toHaveCount(0)
  expect(await kept(page)).toEqual({ wish: 'off' })
  await page.clock.setSystemTime(time('fitr'))
  await home(page, 'en')
  await settled(page)
  await looked(page)
  await expect(q(page)).toHaveCount(0)
  expect(await icons(page)).toEqual([])
  await openSettings(page)
  const row = page.getByTestId('occ-icon')
  await row.scrollIntoViewIfNeeded()
  await expect(row).toHaveAttribute('aria-checked', 'false')
  await expect(page.locator('#occ-icon-h')).toContainText('Your iPhone shows a notice at each change')
  await row.click()
  await expect.poll(() => up(page)).toBe('AppIconEid')
  await expect(row).toHaveAttribute('aria-checked', 'true')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/icon-row-en.png` })
  await row.click()
  await expect.poll(() => up(page)).toBe(null)
  await expect(row).toHaveAttribute('aria-checked', 'false')
})

for (const part of [0, 1, 2, 3])
  test(`every language, ${part + 1} of 4: the question whole on a short phone and on a tall one, both answers in reach; the row of the settings`, async ({ page }) => {
    test.setTimeout(900_000)
    const bad: string[] = []
    const langs = LANGS.filter((_, i) => i % 4 === part)
    expect(LANGS.length).toBe(32)
    await iPhone(page, 'ramadan')
    for (const lang of langs)
      for (const day of ['ramadan', 'fitr', 'night'] as const) {
        await screen(page, 375, 667, 20, 0)
        await page.clock.setSystemTime(time(day))
        await home(page, lang)
        await settled(page)
        await expect(q(page), `${lang} ${day}`).toBeVisible({ timeout: 60_000 })
        await expect(q(page), `${lang} ${day}`).toHaveAttribute('data-icon', day === 'fitr' ? 'eid' : 'ramadan')
        await page.evaluate(() => document.fonts.ready)
        for (const [w, h, top, foot] of [[375, 667, 20, 0], [390, 844, 47, 34], [440, 956, 62, 34]] as const) {
          await screen(page, w, h, top, foot)
          // by day in the settings' «كبير» too
          for (const font of day === 'ramadan' ? ['lg', 'md'] : ['md']) {
            await page.evaluate((f) => (document.documentElement.dataset.font = f), font)
            await page.waitForTimeout(250)
            for (const x of await wrong(page, foot)) bad.push(`${lang} ${day} ${w} ${font}: ${x}`)
            if (SHOTS && w !== 440) await page.screenshot({ path: `${SHOTS}/icon-${lang}-${day}-${w}${font === 'lg' ? '-lg' : ''}.png` })
          }
        }
        // (never answered on the Eid's day nor by night: the next opening asks again)
        if (day !== 'ramadan') continue
        await screen(page, 375, 667, 20, 0)
        await page.getByTestId('occasion-icon-no').click()
        await openSettings(page)
        await page.getByTestId('occ-icon').scrollIntoViewIfNeeded()
        const row = await page.evaluate(() => {
          const [l, s, h] = ['#occ-icon-l', '[data-testid="occ-icon"]', '#occ-icon-h'].map((x) => document.querySelector<HTMLElement>(x)!)
          const r = document.createRange()
          r.selectNodeContents(l)
          const words = [...r.getClientRects()]
          const sw = s.getBoundingClientRect()
          const out: string[] = []
          for (const b of words) if (b.right > sw.left - 8 && b.left < sw.right + 8 && b.bottom > sw.top && b.top < sw.bottom) out.push('the row’s name touches its switch')
          for (const el of [l, h]) if (el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth || el.getBoundingClientRect().left < 0) out.push(`${el.id} is cut`)
          return out
        })
        for (const x of row) bad.push(`${lang} settings: ${x}`)
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/icon-row-${lang}.png` })
        await page.evaluate(() => localStorage.removeItem('muslim.occasions.icon.v1'))
      }
    expect(bad).toEqual([])
  })
