import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { check } from './fit-check'
import { inkCentred } from './helpers/ink'
import { openSettings, pinLook } from './helpers/look'
import { pastWelcome } from './past-welcome'
import { RAMADAN_PARTS } from '../src/v2/daily/ramadan/parts/strings'
import { SUHOOR_TEXT } from '../src/native/suhoor-strings'
import { ALARM_TEXT } from '../src/native/alarm-strings'
import { GOAL_REMINDER_TEXT } from '../src/v2/daily/goal-reminder-strings'
import { TODAY } from '../src/v2/daily/strings-today'

/** What to allow, in the app's own words (src/native/suhoor-way.ts suhoorNeedText). Written here and not imported: that
 *  module reads the Quran's table of parts, a JSON Playwright's loader refuses, and the whole file then ran no test. */
const suhoorNeedText = (need: 'notifications' | 'alarms' | 'exact', lang: 'ar') =>
  need === 'exact' ? GOAL_REMINDER_TEXT[lang].exactWhy : need === 'alarms' ? ALARM_TEXT[lang].denied : TODAY[lang].bellDeniedApp

// The Ramadan page's sections (Ramadan 1.4.0; QUEUE 24 December 11:43 item 4, r140/spec.md §2–§5; the boards approved by
// Talal 24 December 11:36), touch by touch, in the current look:
//   iftar    «عند الإفطار» under the head: open from Asr to Isha on a day of Ramadan and folded otherwise, a tap opens it;
//            HadeethEnc 65511 with its grade, takhrij and link; from the Maghrib notification's address it is open and at
//            the top; the count says «ساعتان», never «ساعتين»;
//   suhoor   in the app only: the row's state, its sheet, the switch (the alarm is asked for on that tap alone), the
//            minutes, the next ring, the other days, the sound; the settings show the same. What the phone refuses is
//            said for as long as it is refused, with its button, and nothing says «يرنّ» where nothing would come: iOS 26,
//            iOS 18 and Android, the grant given and seen on the return;
//   khatma   one, two or three; the plan's days and pages; «ابدأ الخطة» writes «وردي» and the goal; today's portion; done;
//            the edit (of the reminder alone: the plan and «وردي» as they were); a khatma under way goes on or begins
//            again; the focus on the section's name after «ابدأ الخطة»;
//   hijri    the settings' row opens the calendar's sheet and moves the same store;
//   look     no frame inside a frame, 8 pt between what is pressed, no sideways scroll at 320, words centred by their ink,
//            day and night, in ar, en, ur and fr; at 200 % text nothing cut or off the screen at 320 and 390, the page and
//            both sheets, in ar, fr, ur, ta and de.
//   cd web && npx vite --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/ramadan-screens-1224.spec.ts --project=mobile --workers=1
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })

type Lang = 'ar' | 'en' | 'ur' | 'fr'
const LANGS: Lang[] = ['ar', 'en', 'ur', 'fr']
const SHOTS = process.env.SHOTS ?? ''
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const DAY = '2027-02-20' // 13 Ramadan 1448 by Umm al-Qura
const shot = async (page: Page, name: string, full = true) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: full, animations: 'disabled' })
}

type Rec = { plugin: string; method: string; options: Record<string, unknown> }
/** What the phone answers, read at each call from window.__phone, so a case can change it: the person back from the
 *  phone's settings (back). `alarm`: AlarmKit's word on iOS 26 and «Alarms & reminders» on Android (`inexact` without it);
 *  `supported` false: an iPhone before iOS 26. */
type Phone = { os: 'ios' | 'android'; supported: boolean; alarm: 'authorized' | 'denied' | 'notDetermined' | 'inexact'; notifications: 'granted' | 'denied' }
/** The app's bridge stood in for (as v2-0072-ramadan.spec.ts). */
async function asPhone(page: Page, o: Partial<Phone> = {}) {
  await page.addInitScript((phone) => {
    const w = window as unknown as Record<string, unknown>
    const calls: Rec[] = []
    w.__calls = calls
    w.__phone = phone
    w.CapacitorCustomPlatform = { name: phone.os }
    const method = { name: '*', rtype: 'promise' }
    w.Capacitor = {
      PluginHeaders: { find: () => ({ name: '*', methods: { find: () => method } }) },
      nativePromise: async (plugin: string, m: string, options: Record<string, unknown>) => {
        calls.push({ plugin, method: m, options })
        if (plugin === 'SuhoorAlarm' && m === 'available') return { supported: phone.supported, auth: phone.alarm }
        if (plugin === 'SuhoorAlarm') return { ok: phone.alarm === 'authorized', scheduled: 3 }
        if (plugin === 'AdhanService' && m === 'status') return { exact: phone.alarm === 'authorized', sdk: 36 }
        if (plugin === 'LocalNotifications' && /Permissions$/.test(m)) return { display: phone.notifications }
        if (plugin === 'LocalNotifications' && m === 'getPending') return { notifications: [] }
        if (plugin === 'LocalNotifications' && m === 'listChannels') return { channels: [] }
        if (m === 'addListener') return 'cb'
        return {}
      },
      nativeCallback: () => 'cb',
    }
  }, { os: 'ios', supported: true, alarm: 'authorized', notifications: 'granted', ...o } satisfies Phone)
}
/** The person back in the app from the phone's settings, where they allowed something. */
const back = (page: Page, o: Partial<Phone>) =>
  page.evaluate((o) => {
    Object.assign((window as unknown as { __phone: Phone }).__phone, o)
    document.dispatchEvent(new Event('visibilitychange'))
  }, o)
const called = (page: Page, plugin: string, method: string) => page.evaluate(([p, m]) => (window as unknown as { __calls: Rec[] }).__calls.filter((c) => c.plugin === p && c.method === m).length, [plugin, method] as const)

async function open(page: Page, lang: string, route: string, hhmm: string, o: { day?: string; store?: Record<string, unknown> } = {}) {
  await pastWelcome(page)
  await page.clock.setFixedTime(new Date(`${o.day ?? DAY}T${hhmm}:00+03:00`))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route((u) => u.pathname.startsWith('/api/'), (r) => r.abort())
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0 } }))
  await page.addInitScript(
    ([place, store]) => {
      if (sessionStorage.getItem('seeded')) return
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      for (const [k, v] of Object.entries(store as Record<string, unknown>)) localStorage.setItem(k, JSON.stringify(v))
    },
    [RIYADH, o.store ?? {}] as const,
  )
  await page.goto(`${route}${route.includes('?') ? '&' : '?'}lang=${lang}`)
}
const stored = (page: Page, k: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), k)
const iftar = (page: Page) => page.getByTestId('ramadan-iftar')

/** §8: one layer of frame to a section. A frame inside another, the section's own or one within it: a bordered or shadowed box
 *  that holds words and is neither a control nor a badge. A section open on the page's paper, with no frame of its own (the page in
 *  its night mihrab), may hold one layer: the iftar's words in a manuscript's rule. */
const framesInside = (card: Locator) =>
  card.evaluate((root) => {
    const framed = (e: Element) => {
      const s = getComputedStyle(e)
      const sides = ['top', 'right', 'bottom', 'left'].filter((x) => parseFloat(s.getPropertyValue(`border-${x}-width`)) > 0 && s.getPropertyValue(`border-${x}-style`) !== 'none')
      return sides.length === 4 || s.boxShadow !== 'none'
    }
    const out: string[] = []
    for (const e of root.querySelectorAll<HTMLElement>('*')) {
      if (e.closest('button, a, summary, [role=radiogroup], [role=progressbar], .tool-badge, .tool-badge-tr')) continue
      const r = e.getBoundingClientRect()
      if (r.width < 120 || r.height < 24 || !e.textContent?.trim() || !framed(e)) continue
      let up = e.parentElement
      while (up && up !== root && !framed(up)) up = up.parentElement
      if (up && framed(up)) out.push(`${e.tagName}.${e.className}`)
    }
    return out
  })
/** §8: at least 8 pt between two things that are pressed, side by side or one over the other. A link of words with no
 *  frame of its own is measured by its words (what is seen), and its room for the finger never lies over another's. */
const tightControls = (root: Locator) =>
  root.evaluate((el) => {
    const box = [...el.querySelectorAll<HTMLElement>('button, a[href]')]
      .filter((b) => b.offsetParent && !b.closest('[role=radiogroup]'))
      .map((b) => {
        const s = getComputedStyle(b)
        const bare = b.matches('a') && s.borderTopWidth === '0px' && s.boxShadow === 'none' && s.backgroundImage === 'none' && s.backgroundColor === 'rgba(0, 0, 0, 0)' && !b.querySelector('svg, img')
        const words = document.createRange()
        words.selectNodeContents(b)
        return { b, touch: b.getBoundingClientRect(), r: bare ? words.getBoundingClientRect() : b.getBoundingClientRect() }
      })
      .filter((x) => x.r.width > 0 && x.r.height > 0)
    const bad: string[] = []
    for (let i = 0; i < box.length; i++)
      for (let j = i + 1; j < box.length; j++) {
        const [a, c] = [box[i], box[j]]
        if (a.b.contains(c.b) || c.b.contains(a.b)) continue
        const apart = (p: DOMRect, q: DOMRect) => Math.max(Math.max(p.left, q.left) - Math.min(p.right, q.right), Math.max(p.top, q.top) - Math.min(p.bottom, q.bottom))
        const gap = apart(a.touch, c.touch) < -0.5 ? apart(a.touch, c.touch) : apart(a.r, c.r)
        // rows of one list touch by design (each a full line with its own padding)
        // …as do the sounds' rows, a line between them; the two buttons of one row are measured
        const [ra, rc] = [a.b.closest('.sound-row'), c.b.closest('.sound-row')]
        if (ra && rc && ra !== rc && ra.parentElement === rc.parentElement && gap > -0.5) continue
        if (gap < 7.5 && !(a.b.matches('.dt-mawaqif, .row *, .v2-set-row, .sound-pick') && c.b.matches('.dt-mawaqif, .row *, .v2-set-row, .sound-pick'))) bad.push(`${gap.toFixed(1)} «${a.b.textContent?.trim()}» «${c.b.textContent?.trim()}»`)
      }
    return bad
  })
/** §8: nothing pressed and no line of words within 8 px of the frame it stands in (its nearest box with a border of its
 *  own: a group of the settings, the sheet). */
const atEdge = (root: Locator) =>
  root.evaluate((b) =>
    [...b.querySelectorAll<HTMLElement>('button, .row-label, .v2-set-hint')]
      .filter((e) => e.offsetParent !== null)
      .flatMap((e) => {
        let f = e.parentElement!
        while (f.parentElement && !['Left', 'Right'].every((x) => parseFloat(getComputedStyle(f)[`border${x}Width` as 'borderLeftWidth']) > 0) && !f.matches('dialog')) f = f.parentElement
        const o = f.getBoundingClientRect()
        const r = e.getBoundingClientRect()
        return Math.min(r.left - o.left, o.right - r.right) < 8 ? [`${e.dataset.testid ?? e.className} «${(e.textContent ?? '').slice(0, 20)}» in ${f.className}`] : []
      }),
  )
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

test.beforeEach(({ page }) => pinLook(page))

test.describe('«عند الإفطار»', () => {
  test('folded at noon, a tap opens it: the words, the grade, the takhrij and the link, as «أذكار المواقف» shows them', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '12:00')
    await expect(iftar(page)).toHaveAttribute('data-open', 'false')
    const head = iftar(page).getByRole('button', { name: 'عند الإفطار' })
    await expect(head).toHaveAttribute('aria-expanded', 'false')
    await expect(iftar(page).getByTestId('mq-words')).toHaveCount(0)
    await head.click()
    await expect(head).toHaveAttribute('aria-expanded', 'true')
    const words = await iftar(page).getByTestId('mq-words').innerText()
    const body = await iftar(page).innerText()
    expect(body).toContain('حسن')
    expect(body).toContain('أبو داود')
    expect(body).not.toContain('دعاء الإفطار')
    // the whole hadith and its page are under «الحديث كاملًا», asked of the server by its number (the server is off here)
    const asked = page.waitForRequest((r) => r.url().includes('65511'))
    await iftar(page).getByTestId('mq-full').locator('summary').click()
    await asked
    // the very words of the situation's own page
    await page.goto('/mawaqif/iftar?lang=ar')
    await expect(page.getByTestId('mq-words').first()).toHaveText(words)
    await page.goBack()
    await iftar(page).waitFor()
  })
  test('open by itself from Asr to Isha, folded after; the person’s tap stands until the hour turns', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '17:00')
    await expect(iftar(page)).toHaveAttribute('data-open', 'true')
    await expect(page.getByTestId('ramadan-head')).toContainText('يبقى على الإفطار')
    await iftar(page).getByRole('button').first().click()
    await expect(iftar(page)).toHaveAttribute('data-open', 'false')
    await page.clock.setFixedTime(new Date(`${DAY}T21:30:00+03:00`))
    await page.reload()
    await expect(iftar(page)).toHaveAttribute('data-open', 'false')
  })
  test('from the Maghrib notification: open and at the top of the screen, whatever the hour', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan?part=iftar', '21:30')
    await expect(iftar(page)).toHaveAttribute('data-open', 'true')
    await expect.poll(() => iftar(page).evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBeLessThan(160)
  })
  test('what is left stands in the nominative: «ساعتان», not «ساعتين»', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '15:40')
    const head = await page.getByTestId('ramadan-head').innerText()
    expect(head).toMatch(/ساعتان/)
    expect(head).not.toMatch(/ساعتين/)
  })
  test('outside Ramadan it is folded at any hour, and the khatma is not offered', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '17:00', { day: '2027-01-20' })
    await expect(iftar(page)).toHaveAttribute('data-open', 'false')
    await expect(page.getByTestId('ramadan-khatma')).toHaveCount(0)
  })
})

test.describe('«منبّه السحور»', () => {
  test('never on the web: no row on the page, nothing in the settings', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '12:00')
    await page.getByTestId('ramadan-adhkar').waitFor()
    await expect(page.getByTestId('ramadan-suhoor')).toHaveCount(0)
    await page.goto('/?lang=ar')
    await openSettings(page)
    await page.getByTestId('hijri-settings').waitFor()
    await expect(page.getByTestId('suhoor-settings')).toHaveCount(0)
  })
  test('in the app: off, turned on by a tap (the alarm asked for then alone), its minutes, days and sound; the row follows', async ({ page }) => {
    await asPhone(page)
    await open(page, 'ar', '/today/ramadan', '21:00')
    const row = page.getByTestId('ramadan-suhoor')
    await expect(row).toContainText(SUHOOR_TEXT.ar.name)
    await expect(row).toContainText('مطفأ')
    const enabled = () => page.evaluate(() => (window as unknown as { __calls: Rec[] }).__calls.filter((c) => c.plugin === 'SuhoorAlarm' && c.method !== 'available' && c.options.on === true).length)
    expect(await enabled()).toBe(0)
    await row.click()
    const box = page.getByTestId('suhoor-controls')
    await expect(box).toBeVisible()
    await expect(page.getByTestId('suhoor-hint')).toHaveAttribute('data-as', 'alarm')
    await expect(page.getByTestId('suhoor-min-45')).toHaveCount(0)
    await page.getByTestId('suhoor-switch').click()
    await expect(page.getByTestId('suhoor-switch')).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('suhoor-min-45')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByTestId('suhoor-next')).toContainText('يرنّ غدًا')
    await expect(page.getByTestId('suhoor-next')).toContainText('وأذان الفجر')
    await shot(page, 'suhoor-sheet-ar', false)
    await page.getByTestId('suhoor-min-60').click()
    await expect.poll(async () => (await stored(page, 'muslim.suhoor.v1'))?.minutes).toBe(60)
    await page.getByTestId('suhoor-monThu').click()
    await page.getByTestId('suhoor-sound-gentle').click()
    await expect.poll(() => stored(page, 'muslim.suhoor.v1')).toMatchObject({ on: true, minutes: 60, monThu: true, white: false, sound: 'gentle' })
    // five taps at once, each before the phone is set by the one before it: none is lost, and each shows at once
    await box.evaluate((b) => {
      for (const id of ['suhoor-min-15', 'suhoor-white', 'suhoor-monThu', 'suhoor-monThu', 'suhoor-min-60']) b.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click()
    })
    await expect(page.getByTestId('suhoor-white')).toHaveAttribute('aria-checked', 'true')
    await expect.poll(() => stored(page, 'muslim.suhoor.v1')).toMatchObject({ on: true, minutes: 60, monThu: true, white: true, sound: 'gentle' })
    await page.getByTestId('suhoor-white').click()
    await expect.poll(() => stored(page, 'muslim.suhoor.v1')).toMatchObject({ white: false })
    expect(await atEdge(box)).toEqual([])
    expect(await framesInside(box)).toEqual([])
    expect(await tightControls(box)).toEqual([])
    await page.getByTestId('suhoor-sound-gentle').evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await shot(page, 'suhoor-sheet-ar-end', false)
    await page.keyboard.press('Escape')
    await expect(row).toContainText('قبل الفجر بساعة')
    // and the settings show the same, from the same store
    await page.goto('/?lang=ar')
    await openSettings(page)
    await expect(page.getByTestId('suhoor-settings').getByTestId('suhoor-switch')).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByTestId('suhoor-settings').getByTestId('suhoor-min-60')).toHaveAttribute('aria-pressed', 'true')
    expect(await atEdge(page.getByTestId('suhoor-settings'))).toEqual([])
    expect(await tightControls(page.getByTestId('suhoor-settings'))).toEqual([])
    await page.getByTestId('suhoor-settings').evaluate((e) => e.scrollIntoView({ block: 'start' }))
    await shot(page, 'suhoor-settings-ar', false)
  })
  test('iOS 26, alarms refused: it says it comes as a notification, under the silent switch, and what to allow', async ({ page }) => {
    await asPhone(page, { alarm: 'denied' })
    await open(page, 'ar', '/today/ramadan', '21:00')
    const row = page.getByTestId('ramadan-suhoor')
    await row.click()
    const hint = page.getByTestId('suhoor-hint')
    await expect(hint).toHaveAttribute('data-as', 'notification')
    await expect(hint).toContainText(RAMADAN_PARTS.ar.suhoorNote)
    // not «in this version of the system»: this one has alarms, they are refused
    await expect(hint).not.toContainText(RAMADAN_PARTS.ar.suhoorOld)
    await expect(hint).not.toContainText('ولو كان الجوال صامتًا')
    await expect(page.getByTestId('suhoor-need')).toHaveCount(0) // off: nothing is asked for
    await page.getByTestId('suhoor-switch').click()
    await expect(page.getByTestId('suhoor-need')).toHaveAttribute('data-needs', 'alarms')
    await expect(page.getByTestId('suhoor-next')).toBeVisible()
    await shot(page, 'suhoor-refused-ios26-ar', false)
    expect(await atEdge(page.getByTestId('suhoor-controls'))).toEqual([])
    expect(await tightControls(page.getByTestId('suhoor-controls'))).toEqual([])
    await page.getByTestId('suhoor-allow').click()
    await expect.poll(() => called(page, 'AlertSounds', 'openSettings')).toBe(1)
    await back(page, { alarm: 'authorized' })
    await expect(page.getByTestId('suhoor-need')).toHaveCount(0)
    await expect(hint).toHaveAttribute('data-as', 'alarm')
  })
  for (const [name, phone, opens] of [
    ['iOS 18', { supported: false, alarm: 'notDetermined', notifications: 'denied' }, ['AlertSounds', 'openSettings']],
    ['iOS 26 with its alarm refused too', { alarm: 'denied', notifications: 'denied' }, null],
    ['Android', { os: 'android', alarm: 'authorized', notifications: 'denied' }, ['AdhanService', 'openAppSettings']],
  ] as const)
    test(`${name}, notifications refused: no ring is promised, on the sheet or the row, now or at the next opening; allowed, it is`, async ({ page }) => {
      await asPhone(page, phone)
      await open(page, 'ar', '/today/ramadan', '21:00')
      const row = page.getByTestId('ramadan-suhoor')
      const needs = 'alarm' in phone && phone.alarm === 'denied' ? 'alarms' : 'notifications'
      const refused = async () => {
        await expect(page.getByTestId('suhoor-switch')).toHaveAttribute('aria-checked', 'true')
        await expect(page.getByTestId('suhoor-need')).toHaveAttribute('data-needs', needs)
        await expect(page.getByTestId('suhoor-hint')).toHaveAttribute('data-as', 'none')
        await expect(page.getByTestId('suhoor-next')).toHaveCount(0)
        await expect(page.getByTestId('suhoor-controls')).not.toContainText('يرنّ غدًا')
      }
      await row.click()
      await page.getByTestId('suhoor-switch').click()
      await refused()
      // the choice is kept all the same: allowed later, it comes
      await expect.poll(async () => (await stored(page, 'muslim.suhoor.v1'))?.on).toBe(true)
      await shot(page, `suhoor-refused-${name.split(' ').slice(0, 2).join('')}-ar`, false)
      await page.keyboard.press('Escape')
      await expect(row).toContainText(suhoorNeedText(needs, 'ar'))
      await expect(row).not.toContainText('قبل الفجر')
      await row.click()
      await refused()
      if (opens) {
        await page.getByTestId('suhoor-allow').click()
        await expect.poll(() => called(page, opens[0], opens[1])).toBe(1)
      }
      await back(page, { notifications: 'granted', ...('alarm' in phone && phone.alarm === 'denied' ? { alarm: 'authorized' } : {}) })
      await expect(page.getByTestId('suhoor-need')).toHaveCount(0)
      await expect(page.getByTestId('suhoor-next')).toContainText('يرنّ غدًا')
      await page.keyboard.press('Escape')
      await expect(row).toContainText('قبل الفجر')
    })
  test('Android without «المنبّهات والتذكيرات»: it rings, and the line says what makes it exact, until it is allowed', async ({ page }) => {
    await asPhone(page, { os: 'android', alarm: 'inexact' })
    await open(page, 'ar', '/today/ramadan', '21:00')
    await page.getByTestId('ramadan-suhoor').click()
    await page.getByTestId('suhoor-switch').click()
    await expect(page.getByTestId('suhoor-hint')).toHaveAttribute('data-as', 'alarm')
    await expect(page.getByTestId('suhoor-need')).toHaveAttribute('data-needs', 'exact')
    await expect(page.getByTestId('suhoor-need')).toHaveText(suhoorNeedText('exact', 'ar'))
    await expect(page.getByTestId('suhoor-next')).toContainText('يرنّ غدًا')
    await shot(page, 'suhoor-inexact-android-ar', false)
    await page.getByTestId('suhoor-allow').click()
    await expect.poll(() => called(page, 'AdhanService', 'openExactSettings')).toBe(1)
    await back(page, { alarm: 'authorized' })
    await expect(page.getByTestId('suhoor-need')).toHaveCount(0)
    await expect(page.getByTestId('suhoor-allow')).toHaveCount(0)
  })
})

test.describe('«ختمة رمضان»', () => {
  const card = (page: Page) => page.getByTestId('ramadan-khatma')
  test('two khatmas from the 13th: the days and pages, «ابدأ الخطة», «وردي» and the goal, today’s portion, done', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '12:00')
    await expect(card(page)).toHaveAttribute('data-kind', 'none')
    expect(await stored(page, 'muslim.goals.v1')).toBeNull()
    await page.getByTestId('khatma-open').click()
    await expect(page.getByTestId('khatma-sheet')).toBeVisible()
    await expect(page.getByTestId('khatma-remind')).toHaveCount(0) // the web has no reminder for a goal
    await expect(page.getByTestId('khatma-every')).toHaveAttribute('data-days', '17')
    await page.getByTestId('khatma-count-2').click()
    await expect(page.getByTestId('khatma-every')).toHaveAttribute('data-days', '8')
    await expect(page.getByTestId('khatma-every')).toHaveText('ختمة كل ٨ أيام')
    await expect(page.getByTestId('khatma-sheet')).toContainText('٧٦ صفحة')
    await shot(page, 'khatma-sheet-ar', false)
    expect(await tightControls(page.getByTestId('khatma-sheet'))).toEqual([])
    await page.getByTestId('khatma-start').click()
    await expect(page.getByTestId('khatma-sheet')).toHaveCount(0)
    await expect(card(page)).toHaveAttribute('data-kind', 'running')
    await expect(card(page)).toContainText('ختمتان')
    // the button that opened the sheet is gone: a screen reader goes on from the section's name
    await expect(card(page).getByRole('heading')).toBeFocused()
    const goals = (await stored(page, 'muslim.goals.v1')) as { id: string; title: string; reminder?: { on: boolean } }[]
    expect(goals).toHaveLength(1)
    expect(goals[0]).toMatchObject({ id: 'ramadan-khatma-1448', title: 'ختمة رمضان', reminder: { on: false } })
    const portion = page.getByTestId('khatma-portion')
    const was = await portion.innerText()
    await page.getByTestId('khatma-done').click()
    await expect(portion).not.toHaveText(was)
    await expect(card(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
    // «أهدافي» carries it by its name, ticked today
    await page.goto('/today/goals?lang=ar')
    await expect(page.getByText('ختمة رمضان').first()).toBeVisible()
  })
  test('in the app the reminder is offered, on in the sheet, after Isha; saved with the plan', async ({ page }) => {
    await asPhone(page)
    await open(page, 'ar', '/today/ramadan', '12:00')
    await page.getByTestId('khatma-open').click()
    await expect(page.getByTestId('khatma-remind')).toHaveAttribute('aria-checked', 'true')
    await page.getByTestId('khatma-start').click()
    await expect(card(page)).toHaveAttribute('data-kind', 'running')
    await expect(card(page)).toContainText('التذكير')
    expect(((await stored(page, 'muslim.goals.v1')) as { reminder: { on: boolean } }[])[0].reminder.on).toBe(true)
  })
  test('«عدّل الخطة», the reminder alone: the days, the pages, today’s portion and «وردي» as they were', async ({ page }) => {
    await asPhone(page)
    await open(page, 'ar', '/today/ramadan', '12:00')
    await page.getByTestId('khatma-open').click()
    await page.getByTestId('khatma-start').click()
    for (let i = 0; i < 3; i++) {
      const at = await page.getByTestId('khatma-portion').innerText()
      await page.getByTestId('khatma-done').click()
      await expect(page.getByTestId('khatma-portion')).not.toHaveText(at)
    }
    const seen = async () => ({ plan: await card(page).locator('.rp-plan').innerText(), portion: await page.getByTestId('khatma-portion').innerText(), done: await card(page).getByRole('progressbar').getAttribute('aria-valuenow') })
    const was = await seen()
    const ward = (await stored(page, 'muslim.reading.v1')).ward
    expect(was.done).toBe('3')
    // five days later, five portions behind: an edit of the reminder still touches nothing of the plan
    await page.clock.setFixedTime(new Date('2027-02-25T12:00:00+03:00'))
    await page.reload()
    await page.getByTestId('khatma-edit').click()
    await page.getByTestId('khatma-remind').click()
    await expect(page.getByTestId('khatma-remind')).toHaveAttribute('aria-checked', 'false')
    await page.getByTestId('khatma-start').click()
    await expect(page.getByTestId('khatma-sheet')).toHaveCount(0)
    await expect(card(page)).not.toContainText('التذكير')
    expect(await seen()).toEqual(was)
    expect((await stored(page, 'muslim.reading.v1')).ward).toEqual(ward)
    expect(((await stored(page, 'muslim.goals.v1')) as { reminder: { on: boolean } }[])[0].reminder.on).toBe(false)
  })
  test('the last two days of the month: a plan under way stays, a new one is not offered', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '12:00', { day: '2027-03-07' }) // 28 Ramadan of 29
    await iftar(page).waitFor()
    await expect(card(page)).toHaveCount(0)
  })
  test('a khatma under way in «وردي»: it goes on from its place, or from the first page when asked', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '12:00', { store: { 'muslim.reading.v1': { ward: { days: 30, done: 12, reminder: false } } } })
    await page.getByTestId('khatma-open').click()
    await expect(page.getByTestId('khatma-go-on')).toHaveAttribute('aria-checked', 'true')
    await page.getByTestId('khatma-start').click()
    await expect(card(page)).toHaveAttribute('data-kind', 'running')
    await expect(page.getByTestId('khatma-portion')).not.toContainText('من صفحة ١ ')
    await page.getByTestId('khatma-edit').click()
    await page.getByTestId('khatma-fresh').click()
    await page.getByTestId('khatma-start').click()
    await expect(page.getByTestId('khatma-portion')).toContainText('١')
    await expect(card(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0')
  })
  test('«اقرأ ورد اليوم» opens the Mushaf at the portion’s first ayah', async ({ page }) => {
    await open(page, 'ar', '/today/ramadan', '12:00')
    await page.getByTestId('khatma-open').click()
    await page.getByTestId('khatma-start').click()
    await page.getByTestId('khatma-read').click()
    // the text itself, with no ayah's panel over it (the coordinator, 25 December, item 16)
    await expect(page).toHaveURL(/\/quran\/1(\?|$)/)
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  })
})

test('the Hijri date in the settings: the calendar’s own sheet and store, and today’s date after it', async ({ page }) => {
  await open(page, 'ar', '/', '12:00')
  await openSettings(page)
  const today = page.getByTestId('set-hijri-today')
  await expect(today).toContainText('١٣ رمضان ١٤٤٨')
  await page.getByTestId('set-hijri-row').click()
  await page.getByTestId('hijri-plus').click()
  await expect.poll(() => stored(page, 'muslim.hijri.offset.v1')).toBe(1)
  await expect(today).toContainText('١٤ رمضان ١٤٤٨')
  await page.goto('/today/calendar?lang=ar')
  await expect(page.locator('main')).toContainText('١٤ رمضان')
  await page.getByRole('button', { name: TODAY.ar.adjustDate }).click()
  await expect(page.getByText(TODAY.ar.offsetTitle).first()).toBeVisible()
})

for (const lang of LANGS)
  for (const [part, hhmm, scheme] of [['day', '16:30', 'light'], ['night', '20:30', 'dark']] as const)
    test(`the look, ${lang}, ${part}: one frame to a section, 8 pt, no sideways scroll at 320, no word cut`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await asPhone(page)
      await open(page, lang, '/today/ramadan', hhmm)
      if ((await iftar(page).getAttribute('data-open')) === 'false') await iftar(page).getByRole('button').first().click()
      await page.getByTestId('khatma-open').click()
      await page.getByTestId('khatma-start').click()
      await expect(page.getByTestId('khatma-sheet')).toHaveCount(0)
      await expect(page.getByTestId('ramadan-khatma')).toHaveAttribute('data-kind', 'running')
      await page.evaluate(() => document.fonts.ready)
      await shot(page, `page-${lang}-${part}`)
      for (const id of ['ramadan-iftar', 'ramadan-khatma']) expect(await framesInside(page.getByTestId(id)), id).toEqual([])
      expect(await tightControls(page.locator('main'))).toEqual([])
      await noSideScroll(page)
      await page.setViewportSize({ width: 320, height: 640 })
      await noSideScroll(page)
      const cut = await page.locator('main').evaluate((m) => [...m.querySelectorAll<HTMLElement>('.rp-fold, .rp-plan, .dt-mawaqif b, .dt-mawaqif span, .dt-btn, .rp-done')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent))
      expect(cut).toEqual([])
      if (part === 'day') await shot(page, `page-${lang}-320`)
    })

// Apple's «Larger Text» at 200 % (CLAUDE.md §8; the checks of the fit sweep, as v2-0072-a11y.spec.ts): the languages with
// the longest words of these sections (Tamil, German), Nastaliq, and the page's own Arabic and French.
for (const lang of ['ar', 'fr', 'ur', 'ta', 'de'])
  test(`at 200 % text, ${lang}: nothing cut or off the screen at 320 and 390, the page, the plan and both sheets`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.addInitScript(() => {
      const apply = () => (document.documentElement ? (document.documentElement.style.setProperty('font-size', '200%', 'important'), true) : false)
      if (!apply()) {
        const mo = new MutationObserver(() => apply() && mo.disconnect())
        mo.observe(document, { childList: true, subtree: true })
      }
    })
    // Android without its exact grant: the sheet with everything it can hold
    await asPhone(page, { os: 'android', alarm: 'inexact' })
    await open(page, lang, '/today/ramadan', '16:30')
    const found: string[] = []
    // the month's table moves sideways in a frame of its own at any size (ramadan.css .rm-scroll, a region that takes the
    // focus), so its columns past the edge are not «off the screen»: looked at on their own instead, each cell whole in its
    // column, and the last column wholly in sight once the frame is moved to its end
    const monthTable = () =>
      page.evaluate(() => {
        const out: string[] = []
        for (const box of document.querySelectorAll<HTMLElement>('.rm-scroll')) {
          if (!/^(auto|scroll)$/.test(getComputedStyle(box).overflowX) || box.tabIndex !== 0) out.push('the table’s frame does not move sideways by touch and by keyboard')
          for (const cell of box.querySelectorAll<HTMLElement>('th, td')) if (cell.scrollWidth > cell.clientWidth + 1) out.push(`cut in its cell «${cell.textContent}»`)
          const rtl = getComputedStyle(box).direction === 'rtl'
          box.scrollLeft = rtl ? -box.scrollWidth : box.scrollWidth
          const b = box.getBoundingClientRect()
          const r = box.querySelector('thead th:last-child')!.getBoundingClientRect()
          if (r.left < b.left - 1 || r.right > b.right + 1) out.push(`the last column is not reached ${Math.round(r.left)}..${Math.round(r.right)} in ${Math.round(b.left)}..${Math.round(b.right)}`)
          box.scrollLeft = 0
        }
        return out
      })
    const look = async (name: string) => {
      await page.evaluate(() => document.fonts.ready)
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 })
        await page.waitForTimeout(200)
        for (const f of await monthTable()) found.push(`${name} ${width}: ${f}`)
        await page.evaluate(() => document.querySelectorAll('.rm-scroll').forEach((e) => e.setAttribute('aria-hidden', 'true')))
        for (const f of await page.evaluate(check)) found.push(`${name} ${width}: ${f}`)
        await page.evaluate(() => document.querySelectorAll('.rm-scroll').forEach((e) => e.removeAttribute('aria-hidden')))
        await noSideScroll(page)
        await shot(page, `200-${lang}-${name}-${width}`, name.startsWith('page'))
      }
    }
    await page.getByTestId('khatma-open').waitFor()
    await look('page')
    await page.getByTestId('khatma-open').click()
    await page.getByTestId('khatma-start').waitFor()
    await look('khatma')
    await page.getByTestId('khatma-start').click()
    await expect(page.getByTestId('ramadan-khatma')).toHaveAttribute('data-kind', 'running')
    await look('page-plan')
    await page.getByTestId('ramadan-suhoor').click()
    await page.getByTestId('suhoor-switch').click()
    await page.getByTestId('suhoor-need').waitFor()
    await look('suhoor')
    expect(found, found.slice(0, 30).join('\n')).toEqual([])
  })

// The fonts of a Linux runner set the glyphs a pixel or two off: the ink is measured on the Mac, the limit unchanged.
for (const lang of LANGS)
  test(`centred by the ink, ${lang}: the sections' buttons and the sheets' choices`, async ({ page }) => {
    test.skip(process.platform === 'linux', 'the ink is measured on the Mac, with the phone’s fonts')
    await asPhone(page)
    await open(page, lang, '/today/ramadan', '16:30')
    await page.evaluate(() => document.fonts.ready)
    const bad: string[] = []
    const measure = async (l: Locator, axes: 'y' | 'both') => bad.push(...(await inkCentred(page, l, axes)).bad)
    await page.getByTestId('khatma-open').click()
    await measure(page.locator('[data-testid^=khatma-count-]'), 'both')
    await measure(page.getByTestId('khatma-start'), 'both')
    await page.getByTestId('khatma-start').click()
    await expect(page.getByTestId('khatma-sheet')).toHaveCount(0)
    await expect(page.getByTestId('ramadan-khatma')).toHaveAttribute('data-kind', 'running')
    await measure(page.locator('[data-testid=khatma-read], [data-testid=khatma-edit]'), 'both')
    await page.getByTestId('ramadan-suhoor').click()
    await page.getByTestId('suhoor-switch').click()
    await page.getByTestId('suhoor-min-45').waitFor()
    await measure(page.locator('.suhoor-min .dt-chip'), 'both')
    expect(bad).toEqual([])
  })
