// add174 #1 «وعدنا» and #12 «احذف نشاطي» (decision 104), in the page as each build shows it.
// - The web build (npm run build, vite preview): «وعدنا» in Settings and in «عن التطبيق», five lines (no crash line),
//   and no «احذف نشاطي» (the browser's bells live on our server).
// - The app's own build (npm run build:native, vite preview), run as the iPhone app over a stand-in for the native side
//   (Preferences and the iCloud key-value store CloudStore, kept in sessionStorage so that they outlive a reload, as
//   UserDefaults and iCloud do; the same stand-in as v2-0072-welcome-persist.spec.ts), or as the Android app
//   (Preferences alone): six lines, and the erase: a press opens the confirmation and erases nothing, «إلغاء» erases
//   nothing, «امسح» erases the activity and opens the app again, with the settings, the alerts, the language, the city
//   and the downloads kept; with «وامسح اللغة والمدينة أيضًا» the language and the city go too. With iCloud on, the
//   confirmation says so and iCloud's copy of the activity keys is written erased, so nothing comes back at the next
//   launch's merge.
//   BASE_URL=http://localhost:<port> [PE_SHOTS=<dir>] npx playwright test e2e/promise-erase-1.3.spec.ts --project mobile
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { ERASE_TEXT } from '../src/storage/erase-strings'
import { PROMISE, PROMISE_LINES } from '../src/trust/promise-strings'
import { pastWelcome } from './past-welcome'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })

const SHOTS = process.env.PE_SHOTS ?? ''
/** A shot of the element whole: a tall page (so the sheet, 88vh, holds it), the element just below the sheet's bar. */
const shot = async (el: Locator, name: string) => {
  if (!SHOTS) return
  const page = el.page()
  const vp = page.viewportSize()!
  await page.setViewportSize({ width: vp.width, height: 2400 })
  await page.waitForTimeout(200)
  await el.evaluate((e) => {
    e.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior })
    let s: HTMLElement | null = e.parentElement
    while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement
    ;(s ?? document.scrollingElement)?.scrollBy({ top: -120, behavior: 'instant' as ScrollBehavior })
  })
  await page.waitForTimeout(200)
  const b = (await el.boundingBox())!
  await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: 0, y: Math.max(0, b.y - 12), width: vp.width, height: b.height + 24 } })
  await page.setViewportSize(vp)
  await page.waitForTimeout(200)
}
const quiet = (page: Page) => page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
const isNativeBuild = async (request: import('@playwright/test').APIRequestContext) => /http-equiv="Content-Security-Policy"/.test(await (await request.get('/')).text())
type L = 'ar' | 'en' | 'ur'
const SETTINGS_NAME: Record<L, string> = { ar: 'الإعدادات', en: 'Settings', ur: 'ترتیبات' }

const SETTINGS = 'imuslim.settings.v1'
const settingsOf = (lang: L) => JSON.stringify({ lang, fontSize: 'lg', simple: true, content: lang })
const READING = JSON.stringify({ bookmarks: [{ sura: 2, aya: 255, at: '2026-11-01T00:00:00Z' }], notes: [{ sura: 1, aya: 1, text: 'n' }], ward: { days: 30, done: 5, reminder: true }, favReciters: [7] })
const TASBIH = JSON.stringify({ day: '2026-11-15', total: 50, word: 1, limit: 33, n: 3, vibrate: false, after: true, step: 1 })
/** The city as the app keeps it: its name with the language it is written in (and the edition of that language's names:
 *  NAMES_EDITION, src/daily/location.ts), so that the app has nothing to look up and nothing to write. */
const placeIn = (lang: L) => JSON.stringify({ lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', source: 'city', name: { ar: 'الرياض', en: 'Riyadh', ur: 'ریاض' }[lang], nameLang: lang, nameEd: { ar: 2, en: undefined, ur: 2 }[lang] })
/** Activity (erased whole), with values the screens read. */
const ACTIVITY: Record<string, string> = {
  'muslim.wird.v1': JSON.stringify({ k: 'wird' }),
  'muslim.goals.v1': JSON.stringify([{ id: 'g1', title: 'x', days: ['2026-11-14'] }]),
  'muslim.prayed.v1': JSON.stringify({ '2026-11-15': ['fajr'] }),
  'muslim.qada.v1': JSON.stringify({ fajr: 2 }),
  'muslim.home.cards.v1': JSON.stringify({ order: ['times'] }),
  'muslim.today.state.v1': JSON.stringify({ k: 'state' }),
  'imuslim.starter.v1': JSON.stringify({ done: ['s1'] }),
  'ask.pending': JSON.stringify([]),
}
/** Kept: settings, alerts, downloads (decision 104). */
const KEPT: Record<string, string> = {
  'muslim.fajrAlarm.v1': JSON.stringify({ on: true, minutes: 0 }),
  'muslim.adhan.v1': JSON.stringify({ fajr: true, dhuhr: true }),
  // as the app keeps it once the first opening's page is answered (first-run-defaults.ts settleSoundQuestion): the choice, and that
  // it was asked; without the second the app itself writes it before the erase, and what is compared is not what was kept
  'muslim.alertSound.v1': JSON.stringify({ prayer: 'calm', asked: true }),
  'muslim.cards.style.v1': JSON.stringify('sky'),
  'imuslim.downloads.v1': JSON.stringify({ k: 'dl' }),
}
const langPlace = (lang: L): Record<string, string> => ({ 'muslim.place.v1': placeIn(lang), 'muslim.place.gpsAt.v1': '1763200000000', 'muslim.lang.v1': JSON.stringify({ prev: 'ar' }) })
const seedOf = (lang: L): Record<string, string> => ({
  [SETTINGS]: settingsOf(lang),
  'muslim.welcome.v1': '1',
  'muslim.reading.v1': READING,
  'muslim.tasbih.v1': TASBIH,
  ...ACTIVITY,
  ...KEPT,
  ...langPlace(lang),
})

/** Another phone's writes in iCloud (src/storage/cloud.ts Entry), counter 5. */
const entry = (v: string) => JSON.stringify({ c: 5, t: 5, d: 'other', v, x: {}, a: {} })
const OTHER_PHONE: Record<string, string> = {
  'muslim.goals.v1': entry(JSON.stringify([{ id: 'g2', title: 'y', days: ['2026-11-13'] }])),
  'muslim.reading.v1': entry(JSON.stringify({ bookmarks: [{ sura: 3, aya: 7, at: '2026-11-02T00:00:00Z' }], favReciters: [7] })),
}
type Native = { platform: 'ios' | 'android'; prefs: Record<string, string>; icloud?: boolean; cloud?: Record<string, string> }
/** The app's native side: Preferences, and on the iPhone CloudStore (available or not), kept in sessionStorage. */
async function asApp(page: Page, seed: Native) {
  await pastWelcome(page)
  await page.addInitScript((seed: Native) => {
    const ss = window.sessionStorage
    if (!ss.getItem('fake.seeded')) {
      ss.setItem('fake.prefs', JSON.stringify(seed.prefs))
      ss.setItem('fake.icloud', JSON.stringify(seed.cloud ?? {}))
      ss.setItem('fake.seeded', '1')
    }
    const get = (k: string) => JSON.parse(ss.getItem(k) ?? '{}') as Record<string, string>
    const put = (k: string, o: Record<string, string>) => ss.setItem(k, JSON.stringify(o))
    const methods = (names: string[], cb: string[] = []) => [...names.map((name) => ({ name, rtype: 'promise' })), ...cb.map((name) => ({ name, rtype: 'callback' }))]
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: seed.platform, plugins: {} }
    let id = 0
    const headers = [{ name: 'Preferences', methods: methods(['get', 'set', 'remove', 'keys', 'clear']) }]
    if (seed.platform === 'ios') headers.push({ name: 'CloudStore', methods: methods(['available', 'getAll', 'set'], ['addListener']) })
    w.Capacitor = {
      PluginHeaders: headers,
      nativeCallback: () => String(++id),
      nativePromise: async (plugin: string, method: string, o: Record<string, string> = {}) => {
        const mirror = (window as unknown as { __pref?: (m: string, k: string, v?: string) => void }).__pref
        if (plugin === 'Preferences' && mirror && (method === 'set' || method === 'remove')) mirror(method, o.key, o.value)
        if (plugin === 'Preferences') {
          const p = get('fake.prefs')
          if (method === 'get') return { value: p[o.key] ?? null }
          if (method === 'set') return void put('fake.prefs', { ...p, [o.key]: o.value })
          if (method === 'remove') return void (delete p[o.key], put('fake.prefs', p))
          if (method === 'keys') return { keys: Object.keys(p) }
          return undefined
        }
        if (plugin === 'CloudStore') {
          const c = get('fake.icloud')
          if (method === 'available') return { available: seed.icloud === true }
          if (method === 'getAll') return { values: seed.icloud ? c : {} }
          if (method === 'set') return put('fake.icloud', { ...c, [o.key]: o.value }), { ok: true }
        }
        return undefined
      },
    }
  }, seed)
}
const native = (page: Page, which: 'fake.prefs' | 'fake.icloud') => page.evaluate((k) => JSON.parse(sessionStorage.getItem(k) ?? '{}') as Record<string, string>, which)
const cloudEntry = async (page: Page, key: string) => JSON.parse((await native(page, 'fake.icloud'))[key] ?? 'null') as { v: string | null; c: number } | null

async function openSettings(page: Page, lang: L) {
  await page.goto('/')
  await expect(page.locator('#q')).toBeVisible()
  await page.getByRole('button', { name: SETTINGS_NAME[lang] }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  return dialog
}

/** Serious or critical axe findings inside an element (WCAG 2.2 AA: contrast, names, roles). */
async function axe(page: Page, selector: string) {
  const r = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`))
}
/** Lines that touch (CLAUDE.md §8): within each block of text inside the element, the glyph boxes of one line must not
 *  run into the next line's (text nodes only, so a checkbox beside its label is not a line), and two blocks one under
 *  the other must not overlap. */
const touching = (el: Locator) =>
  el.evaluate((root) => {
    const out: string[] = []
    const blocks = [...root.querySelectorAll('li, p, label, h2, h3, button')].filter((b) => b.getBoundingClientRect().height > 0)
    for (const b of blocks) {
      const rects: DOMRect[] = []
      const walk = document.createTreeWalker(b, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.textContent?.trim()) continue
        const r = document.createRange()
        r.selectNodeContents(n)
        for (const x of r.getClientRects()) if (x.width >= 1) rects.push(x)
      }
      rects.sort((x, y) => x.top - y.top)
      const lines: DOMRect[] = []
      for (const x of rects) {
        const last = lines[lines.length - 1]
        if (last && Math.abs(x.top + x.height / 2 - (last.top + last.height / 2)) < Math.min(x.height, last.height) / 2) continue
        lines.push(x)
      }
      for (let i = 1; i < lines.length; i++) if (lines[i].top < lines[i - 1].bottom - 2) out.push(`${b.tagName} line ${i} runs ${Math.round(lines[i - 1].bottom - lines[i].top)} px into the one above: ${(b.textContent ?? '').slice(0, 30)}`)
    }
    for (let i = 1; i < blocks.length; i++) {
      const a = blocks[i - 1].getBoundingClientRect()
      const c = blocks[i].getBoundingClientRect()
      if (blocks[i - 1].contains(blocks[i]) || blocks[i].contains(blocks[i - 1])) continue
      const sameRow = Math.abs(a.top - c.top) < 2
      if (!sameRow && c.top < a.bottom - 0.5 && c.left < a.right && a.left < c.right) out.push(`overlap ${blocks[i - 1].tagName}/${blocks[i].tagName}: ${(blocks[i].textContent ?? '').slice(0, 30)}`)
    }
    return out
  })

// ---- the web build ------------------------------------------------------------------------------------------------
test.describe('the web build: «وعدنا» with five lines, no «احذف نشاطي»', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(await isNativeBuild(request), 'the web build only (npm run build)')
    await quiet(page)
    await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
  })
  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`${lang}: Settings and «عن التطبيق»`, async ({ page }) => {
      const t = PROMISE[lang]
      await page.addInitScript((s) => localStorage.setItem('imuslim.settings.v1', s), settingsOf(lang))
      const dialog = await openSettings(page, lang)
      const card = dialog.getByTestId('our-promise-settings')
      await card.scrollIntoViewIfNeeded()
      await expect(dialog.getByRole('heading', { level: 3, name: t.title })).toBeVisible()
      await expect(card.locator('li')).toHaveText(PROMISE_LINES.filter((k) => k !== 'crash').map((k) => t[k]))
      await expect(dialog.getByTestId('erase-settings')).toHaveCount(0)
      expect(await axe(page, '[data-testid="our-promise-settings"]')).toEqual([])
      expect(await touching(card.locator('xpath=ancestor::section[1]'))).toEqual([])
      await shot(card.locator('xpath=ancestor::section[1]'), `web-settings-promise-${lang}`)
      await page.goto(`/?lang=${lang}#about`)
      const about = page.getByTestId('our-promise-about')
      await expect(page.getByRole('heading', { level: 2, name: t.title })).toBeVisible()
      await expect(about.locator('li')).toHaveCount(5)
      await about.scrollIntoViewIfNeeded()
      expect(await axe(page, '[data-testid="our-promise-about"]')).toEqual([])
      await shot(about.locator('xpath=ancestor::section[1]'), `web-about-promise-${lang}`)
    })
})

// ---- the app's build ------------------------------------------------------------------------------------------------
test.describe('the app: «وعدنا» with six lines, and «احذف نشاطي»', () => {
  test.beforeEach(async ({ page, request }) => {
    test.skip(!(await isNativeBuild(request)), 'the native build only (npm run build:native)')
    await quiet(page)
  })

  test('«وعدنا» in Settings and in «عن التطبيق»: the six lines, the crash line with them', async ({ page }) => {
    await asApp(page, { platform: 'ios', prefs: seedOf('ar') })
    const dialog = await openSettings(page, 'ar')
    const card = dialog.getByTestId('our-promise-settings')
    await expect(card.locator('li')).toHaveText(PROMISE_LINES.map((k) => PROMISE.ar[k]))
    await page.goto('/#about')
    await expect(page.getByTestId('our-promise-about').locator('li')).toHaveText(PROMISE_LINES.map((k) => PROMISE.ar[k]))
  })

  test('a press opens the confirmation and erases nothing; «إلغاء» erases nothing; the keyboard reaches it all', async ({ page }) => {
    const t = ERASE_TEXT.ar
    await asApp(page, { platform: 'ios', prefs: seedOf('ar'), icloud: true })
    const dialog = await openSettings(page, 'ar')
    const sec = dialog.getByTestId('erase-settings')
    await sec.scrollIntoViewIfNeeded()
    await expect(sec.getByRole('heading', { level: 3, name: t.title })).toBeVisible()
    const row = sec.getByTestId('erase-open')
    await expect(row).toHaveAccessibleName(t.button)
    await expect(row).toBeEnabled()
    await expect(row).toHaveAttribute('aria-expanded', 'false')
    const before = await native(page, 'fake.prefs')
    // by the keyboard
    await row.focus()
    await page.keyboard.press('Enter')
    const confirm = sec.getByTestId('erase-confirm')
    await expect(confirm).toBeVisible()
    await expect(row).toHaveAttribute('aria-expanded', 'true')
    await expect(confirm).toHaveAttribute('role', 'group')
    await expect(confirm).toHaveAccessibleName(t.confirmTitle)
    await expect(confirm.locator('li')).toHaveText(t.items)
    const box = confirm.getByRole('checkbox', { name: t.withLangPlace })
    await expect(box).not.toBeChecked()
    await expect(confirm.getByTestId('erase-icloud')).toHaveText(t.icloud)
    await expect(confirm).toContainText(t.noUndo)
    await expect(confirm).toContainText(t.keptSettings)
    await expect(confirm).toContainText(t.keptLangPlace)
    // Tab moves through the choice, «امسح» and «إلغاء»
    await box.focus()
    await page.keyboard.press('Tab')
    await expect(confirm.getByRole('button', { name: t.confirmYes })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(confirm.getByRole('button', { name: t.cancel })).toBeFocused()
    // the space bar ticks the choice, and its sentence follows
    await box.focus()
    await page.keyboard.press('Space')
    await expect(box).toBeChecked()
    await expect(confirm).not.toContainText(t.keptLangPlace)
    expect(await native(page, 'fake.prefs')).toEqual(before)
    await confirm.getByRole('button', { name: t.cancel }).click()
    await expect(confirm).toHaveCount(0)
    await expect(row).toHaveAttribute('aria-expanded', 'false')
    expect(await native(page, 'fake.prefs')).toEqual(before)
    // opened again: the choice is off again
    await row.click()
    await expect(sec.getByRole('checkbox', { name: t.withLangPlace })).not.toBeChecked()
  })

  for (const lang of ['ar', 'ur'] as const)
    test(`${lang}: «امسح» (the choice off) erases the activity; settings, alerts, language, city and downloads stay; iCloud's copy erased, nothing comes back`, async ({ page }) => {
      const t = ERASE_TEXT[lang]
      // iCloud holds another phone's goal and bookmark: the launch merges them in, the erase must take them too
      await asApp(page, { platform: 'ios', prefs: seedOf(lang), icloud: true, cloud: OTHER_PHONE })
      const dialog = await openSettings(page, lang)
      await expect.poll(async () => JSON.parse((await native(page, 'fake.prefs'))['muslim.goals.v1'] ?? '[]').map((g: { id: string }) => g.id).sort(), { timeout: 8000 }).toEqual(['g1', 'g2'])
      const sec = dialog.getByTestId('erase-settings')
      await sec.scrollIntoViewIfNeeded()
      await sec.getByTestId('erase-open').click()
      await expect(sec.getByTestId('erase-icloud')).toBeVisible()
      await Promise.all([page.waitForEvent('load'), sec.getByTestId('erase-confirm-yes').click()])
      await expect(page.locator('#q')).toBeVisible()
      const check = async () => {
        const p = await native(page, 'fake.prefs')
        for (const k of Object.keys(ACTIVITY)) expect(p[k], k).toBeUndefined()
        expect(JSON.stringify(p)).not.toContain('g2')
        const reading = JSON.parse(p['muslim.reading.v1'] ?? '{}')
        expect(reading.bookmarks ?? []).toEqual([])
        expect(reading.notes ?? []).toEqual([])
        expect(reading.favReciters).toEqual([7])
        expect(reading.ward?.reminder).toBe(true)
        const tasbih = JSON.parse(p['muslim.tasbih.v1'] ?? '{}')
        expect(tasbih.total ?? 0).toBe(0)
        expect(tasbih).toMatchObject({ word: 1, limit: 33, vibrate: false, after: true })
        expect(JSON.parse(p[SETTINGS])).toMatchObject({ lang, content: lang, fontSize: 'lg', simple: true })
        for (const [k, v] of Object.entries({ ...KEPT, ...langPlace(lang) })) expect(p[k], k).toBe(v)
      }
      await check()
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      // iCloud: the activity keys written erased, newer than what was there; the settings never sent erased
      expect((await cloudEntry(page, 'muslim.goals.v1'))!.c).toBeGreaterThan(5)
      for (const k of ['muslim.goals.v1', 'imuslim.starter.v1', 'muslim.home.cards.v1', 'muslim.reading.v1', 'muslim.tasbih.v1']) expect((await cloudEntry(page, k))?.v ?? null, k).toBeNull()
      expect(JSON.parse((await cloudEntry(page, SETTINGS))?.v ?? '{}')).toMatchObject({ lang })
      // the next launch merges iCloud again: nothing comes back
      await page.reload()
      await expect(page.locator('#q')).toBeVisible()
      await page.waitForTimeout(2500)
      await check()
      void t
    })

  test('«امسح» with «وامسح اللغة والمدينة أيضًا»: the language and the city go, the other settings stay; the app opens in the phone’s language', async ({ page }) => {
    const t = ERASE_TEXT.ur
    await asApp(page, { platform: 'ios', prefs: seedOf('ur'), icloud: true })
    const dialog = await openSettings(page, 'ur')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur')
    const sec = dialog.getByTestId('erase-settings')
    await sec.scrollIntoViewIfNeeded()
    await sec.getByTestId('erase-open').click()
    await sec.getByRole('checkbox', { name: t.withLangPlace }).check()
    await Promise.all([page.waitForEvent('load'), sec.getByTestId('erase-confirm-yes').click()])
    await expect(page.locator('#q')).toBeVisible()
    const p = await native(page, 'fake.prefs')
    for (const k of [...Object.keys(ACTIVITY), ...Object.keys(langPlace('ur'))]) expect(p[k], k).toBeUndefined()
    for (const [k, v] of Object.entries(KEPT)) expect(p[k], k).toBe(v)
    expect(JSON.parse(p[SETTINGS])).toMatchObject({ fontSize: 'lg', simple: true })
    // the phone's language (the test browser's locale is Arabic)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  })

  test('iCloud off on the iPhone: no iCloud line', async ({ page }) => {
    await asApp(page, { platform: 'ios', prefs: seedOf('ar'), icloud: false })
    const dialog = await openSettings(page, 'ar')
    await dialog.getByTestId('erase-open').click()
    await expect(dialog.getByTestId('erase-confirm')).toBeVisible()
    await expect(dialog.getByTestId('erase-icloud')).toHaveCount(0)
  })

  // The Android app: in this harness (the app's build with Capacitor's platform set to «android»), the page never
  // finishes any reload, with or without the erase (a plain location.reload() hangs the same way), so the erase is
  // checked by what reaches Preferences, mirrored here as it is written, and the reopen is checked on the device.
  test('the Android app: no iCloud line; «امسح» writes the erase to Preferences', async ({ page }) => {
    const t = ERASE_TEXT.ar
    const prefs: Record<string, string> = { ...seedOf('ar') }
    await page.exposeFunction('__pref', (m: string, k: string, v?: string) => {
      if (m === 'set') prefs[k] = v ?? ''
      else delete prefs[k]
    })
    await asApp(page, { platform: 'android', prefs: seedOf('ar') })
    const dialog = await openSettings(page, 'ar')
    const sec = dialog.getByTestId('erase-settings')
    await sec.scrollIntoViewIfNeeded()
    await sec.getByTestId('erase-open').click()
    await expect(sec.getByTestId('erase-icloud')).toHaveCount(0)
    await expect(sec.getByText(t.noUndo)).toBeVisible()
    await sec.getByTestId('erase-confirm-yes').click({ noWaitAfter: true, timeout: 5000 }).catch(() => undefined)
    await expect.poll(() => Object.keys(ACTIVITY).filter((k) => k in prefs), { timeout: 10_000 }).toEqual([])
    expect(JSON.parse(prefs['muslim.reading.v1']).bookmarks ?? []).toEqual([])
    for (const [k, v] of Object.entries({ ...KEPT, ...langPlace('ar') })) expect(prefs[k], k).toBe(v)
    expect(JSON.parse(prefs[SETTINGS])).toMatchObject({ lang: 'ar', fontSize: 'lg' })
  })

  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`${lang}: AA contrast, names, no lines touching; the shots`, async ({ page }) => {
      const t = ERASE_TEXT[lang]
      await asApp(page, { platform: 'ios', prefs: seedOf(lang), icloud: true })
      const dialog = await openSettings(page, lang)
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'en' ? 'ltr' : 'rtl')
      const promise = dialog.getByTestId('our-promise-settings').locator('xpath=ancestor::section[1]')
      await promise.scrollIntoViewIfNeeded()
      expect(await axe(page, '[data-testid="our-promise-settings"]')).toEqual([])
      expect(await touching(promise)).toEqual([])
      await shot(promise, `settings-promise-${lang}`)
      const sec = dialog.getByTestId('erase-settings')
      await sec.scrollIntoViewIfNeeded()
      await shot(sec, `erase-row-${lang}`)
      await sec.getByTestId('erase-open').click()
      const confirm = sec.getByTestId('erase-confirm')
      await expect(confirm.getByTestId('erase-icloud')).toHaveText(t.icloud)
      await confirm.evaluate((e) => e.scrollIntoView({ block: 'start' }))
      expect(await axe(page, '[data-testid="erase-settings"]')).toEqual([])
      expect(await touching(sec)).toEqual([])
      await shot(sec, `erase-sheet-off-${lang}`)
      await shot(confirm.getByTestId('erase-icloud'), `erase-icloud-line-${lang}`)
      await confirm.getByRole('checkbox', { name: t.withLangPlace }).check()
      expect(await touching(sec)).toEqual([])
      await shot(sec, `erase-sheet-on-${lang}`)
      // 200% text: still whole, nothing touching
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await confirm.evaluate((e) => e.scrollIntoView({ block: 'start' }))
      expect(await touching(sec)).toEqual([])
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(sw).toBeLessThanOrEqual(1)
      await page.evaluate(() => (document.documentElement.style.fontSize = ''))
      await page.goto('/#about')
      const about = page.getByTestId('our-promise-about').locator('xpath=ancestor::section[1]')
      await about.scrollIntoViewIfNeeded()
      expect(await axe(page, '[data-testid="our-promise-about"]')).toEqual([])
      await shot(about, `about-promise-${lang}`)
    })
})
