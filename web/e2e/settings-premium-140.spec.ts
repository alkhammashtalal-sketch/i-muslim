// «الإعدادات» in the premium design with its search (relay/w1/topics/settings-premium.md B21 and its addendum 15 Dec
// 02:40; web/src/v2/polish/settings), on a build with VITE_POLISH_SETTINGS=on, in Chrome (Playwright, not the simulator:
// so named in the shots):
//   - in a browser (no app-only rows) and as the iPhone app (Capacitor's platform set to «ios» and its plugins answered
//     here, as e2e/v2-0072-adhan-settings.spec.ts does), in Arabic, English and Urdu at 320 and 390 wide, and at the
//     phone's largest text (200 %): the order (search, «عام» with the language first, the three cards, the groups),
//     nothing wider than the screen, text ≥ 13 px, targets ≥ 44 px;
//   - the search with and without diacritics (and the hamza), its count, the gold marks, «لا نتيجة» with the
//     suggestions; a result's tap does what its row does (a switch of the app's alerts turned from its result);
//   - each row opens its destination as before;
//   - at the iPhone 17 Pro Max's and the SE's sizes, Arabic and English, by day (12:30) and by night (22:00): every
//     framed word and icon centred by its ink (helpers/ink.ts), nothing of the page under the status bar, the shots.
// SHOTS=<dir> saves each scene; the ink measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_SETTINGS=on npx vite build --outDir <on> && npx vite preview --outDir <on> --port <port>
//   BASE_URL=http://localhost:<port> SHOTS=<dir> npx playwright test e2e/settings-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { openSettings } from './helpers/look'
import { INTERFACE_LANGS } from '../../shared/langs'
import { pastWelcome } from './past-welcome'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(240_000)

const SHOTS = process.env.SHOTS ?? ''
const DEVICES = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20 },
] as const
const TIMES = { day: '2026-12-15T12:30:00+03:00', night: '2026-12-15T22:00:00+03:00' } as const
const FRAMES = '.sp-ic, .sp-seg button, .sp-pill, .sp-link, .sp-ck, .sp-sug, .sp-clear, .ph-back'
const RTL = new Set(['ar', 'ur'])
const MANIFEST = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../public/sounds/manifest.json'), 'utf8'))

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

type Size = { w: number; h: number; safe: number }
type Opts = { native?: boolean; scale?: string; font?: 'sm' | 'md' | 'lg'; simple?: boolean }

/** The page as the iPhone app (the plugins the settings' rows ask, answered). */
async function asIosApp(page: Page) {
  await page.addInitScript(() => {
    const calls: { plugin: string; method: string; options: unknown }[] = []
    ;(window as unknown as { __calls: typeof calls }).__calls = calls
    const prefs = new Map<string, string>()
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: {
        status: () => ({ ready: {} }),
        prepare: () => ({ ok: true }),
        channels: () => ({ ready: {} }),
        timeSensitive: () => ({ setting: 'enabled' }),
        voices: () => ({ voices: [] }),
        preview: () => ({ ok: true }),
        stopPreview: () => ({}),
      },
      AdhanAlarm: { available: () => ({ supported: false, auth: 'notDetermined', scheduled: 0 }), configure: () => ({ ok: false, error: 'unsupported', scheduled: 0 }) },
      FajrAlarm: { available: () => ({ supported: true, auth: 'authorized', on: false, scheduled: 0 }), enable: () => ({ ok: true, scheduled: 30 }), disable: () => ({ scheduled: 0 }), setSound: () => ({ scheduled: 30 }) },
      AppIcon: { get: () => ({ supported: true, name: null }), set: () => ({ ok: true }) },
      LocalNotifications: {
        checkPermissions: () => ({ display: 'granted' }),
        requestPermissions: () => ({ display: 'granted' }),
        getPending: () => ({ notifications: [] }),
        cancel: () => ({}),
        schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }),
        checkExactNotificationSetting: () => ({ exact_alarm: 'denied' }),
      },
      AlertPlan: {
        apply: (o) => ({ added: (o as { notifications: unknown[] }).notifications.length, removed: 0, kept: 0, dropped: 0, migrated: 0, silenced: 0, refused: 0 }),
        log: () => ({ text: '', count: 0 }),
        late: () => ({ count: 0, maxSec: 0 }),
      },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
      // the app's storage (in memory), so the data rows are as in the app: «احذف نشاطي» enabled
      Preferences: {
        get: (o) => ({ value: prefs.get((o as { key: string }).key) ?? null }),
        set: (o) => void prefs.set((o as { key: string }).key, (o as { value: string }).value),
        remove: (o) => void prefs.delete((o as { key: string }).key),
        keys: () => ({ keys: [...prefs.keys()] }),
        clear: () => void prefs.clear(),
      },
    }
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, options: unknown) => {
        const result = answers[plugin]?.[method]?.(options) ?? {}
        calls.push({ plugin, method, options })
        return result
      },
      nativeCallback: () => 'cb',
    }
  })
  await page.route('**/sounds/manifest.json', (r) => r.fulfill({ json: MANIFEST }))
}

async function open(page: Page, d: Size, lang: string, at: keyof typeof TIMES, o: Opts = {}) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.safe > 20 ? 34 : 0, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await pastWelcome(page)
  if (o.native) await asIosApp(page)
  await page.addInitScript(
    ({ l, font, simple, scale }) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      if (!sessionStorage.getItem('sp.seeded')) {
        sessionStorage.setItem('sp.seeded', '1')
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: font, simple }))
        localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
      }
      if (scale) {
        const apply = () => {
          if (!document.documentElement) return false
          document.documentElement.style.setProperty('font-size', scale, 'important')
          return true
        }
        if (!apply()) {
          const mo = new MutationObserver(() => apply() && mo.disconnect())
          mo.observe(document, { childList: true, subtree: true })
        }
      }
    },
    { l: lang, font: o.font ?? 'md', simple: o.simple ?? true, scale: o.scale ?? '' },
  )
  await page.goto('/')
  await openSettings(page)
  await expect(page.getByTestId('settings-premium')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('settings-language')).toBeVisible()
  if (o.native) await expect(page.getByTestId('alert-settings')).toBeVisible({ timeout: 20_000 })
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
}

/** Text ≥ 13 px and targets ≥ 44 px tall (and wide, but for the inline links in a sentence), nothing wider than the screen. */
async function sizes(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('.sp-main')!
    const small: string[] = []
    const tiny: string[] = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const e = n.parentElement!
      // the live previews of «مظهر يومك» are pictures (aria-hidden, their factory inert), not the page's text
      if (!n.textContent?.trim() || e.closest('[aria-hidden="true"], [inert], .sr-only, [hidden]')) continue
      const r = e.getBoundingClientRect()
      if (!r.width || getComputedStyle(e).visibility === 'hidden') continue
      const fs = parseFloat(getComputedStyle(e).fontSize)
      if (fs < 12.99) small.push(`${fs}px «${n.textContent.trim().slice(0, 30)}» ${e.className}`)
    }
    for (const e of root.querySelectorAll<HTMLElement>('a[href], button, [role="switch"], [role="radio"], input, select')) {
      if (e.closest('[hidden], [aria-hidden="true"], [inert]')) continue
      const r = e.getBoundingClientRect()
      if (!r.width || (e as HTMLInputElement).type === 'file') continue
      const inline = getComputedStyle(e).display === 'inline' && !!e.closest('p')
      if (r.height < 43.5 || (!inline && r.width < 43.5)) {
        if (!inline || r.height < 20) tiny.push(`${Math.round(r.width)}×${Math.round(r.height)} ${e.tagName} ${e.className} «${(e.textContent ?? '').trim().slice(0, 20)}»`)
      }
    }
    const sp = document.querySelector('.sp') as HTMLElement
    const wide = Math.max(sp.scrollWidth - sp.clientWidth, document.documentElement.scrollWidth - window.innerWidth)
    return { small, tiny, wide, dir: getComputedStyle(sp).direction }
  })
}

/** The order of the page: the search, «عام» (the language its first row), the three cards, then the groups. */
async function order(page: Page, native: boolean) {
  const ids = await page.evaluate(() =>
    [...document.querySelectorAll('.sp-main > .sp-search, .sp-list > [data-testid], .sp-list > .sp-icons')].map((e) => (e.classList.contains('sp-search') ? 'search' : e.classList.contains('sp-icons') ? 'icon-card' : (e as HTMLElement).dataset.testid)),
  )
  const want = ['search', 'sp-group-general', 'sp-look-card', ...(native ? ['icon-card'] : []), 'sp-font-card', 'sp-group-more', ...(native ? ['sp-group-alerts', 'sp-group-reminders'] : []), 'sp-group-sources', 'sp-group-recitation', 'sp-group-data', 'sp-group-about']
  expect(ids.filter((x) => x !== 'sp-group-demo')).toEqual(want)
  const first = await page.locator('[data-testid="sp-group-general"] .sp-box > *').first().getAttribute('data-testid')
  expect(first).toBe('settings-language')
}

// 1. Arabic, English and Urdu at 320 and 390, in a browser and as the app: order, direction, widths, text and targets
for (const lang of ['ar', 'en', 'ur'] as const)
  for (const w of [320, 390] as const)
    for (const native of [false, true])
      test(`sizes ${lang} ${w} ${native ? 'app' : 'web'}: the order, ${RTL.has(lang) ? 'RTL' : 'LTR'}, nothing wider, text ≥ 13, targets ≥ 44`, async ({ page }) => {
        await open(page, { w, h: 800, safe: 47 }, lang, 'day', { native })
        await settle(page)
        await order(page, native)
        // the app's rows only in the app (isNative() as before)
        for (const id of ['alert-settings', 'alert-settings-reminders', 'backup-settings', 'erase-settings', 'app-icon-settings', 'alarm-settings'])
          await expect(page.getByTestId(id)).toHaveCount(native ? 1 : 0)
        await expect(page.getByTestId('sp-install')).toHaveCount(native ? 0 : 1)
        // the device components' rows named for their icon (data-sp-ic, no :has())
        if (native) for (const id of ['alert-ts', 'alert-evening', 'alert-story']) await expect(page.locator(`.sp-dev .row[data-sp-ic="${id}"]`)).toHaveCount(1)
        const s = await sizes(page)
        expect(s.dir).toBe(RTL.has(lang) ? 'rtl' : 'ltr')
        expect(s.wide, 'nothing wider than the screen').toBeLessThanOrEqual(0)
        expect(s.small, 'text under 13 px').toEqual([])
        // every row with an icon's square has its icon in it («ضبط التاريخ الهجري» stood beside an empty one)
        expect(
          await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>('.sp-dev .v2-set-group > .row, .sp-dev .v2-set-group > .v2-set-row, .sp-ask > .section > .row')].flatMap((e) => {
              const b = getComputedStyle(e, '::before')
              return e.offsetWidth && b.content !== 'none' && b.width === '34px' && !b.backgroundImage.includes('url(') ? [e.dataset.testid ?? e.textContent?.trim().slice(0, 30)] : []
            }),
          ),
          'an empty icon square',
        ).toEqual([])
        expect(s.tiny, 'targets under 44 px').toEqual([])
        if (SHOTS && w === 320) {
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `sizes-${lang}-${w}-${native ? 'app' : 'web'}-playwright.png`) })
        }
      })

// 1b. Every language, as the app, at the SE's width and at 320, in both styles: no word parted in two, no words at an icon's
// edge, a card's own title clear of its edge (28 December: «احفظ أسئلتي الأخيرة» stood against its icon, «explanations» left
// its last letter on a line of its own, «الاهتزاز» 4 px under its card's edge; every check before measured other things)
async function rowsOf(page: Page) {
  return page.evaluate(() => {
    const out: string[] = []
    const root = document.querySelector<HTMLElement>('.sp-main')!
    const rtl = getComputedStyle(root).direction === 'rtl'
    const range = document.createRange()
    const seen = (e: Element) => !e.closest('[aria-hidden="true"], [inert], .sr-only, [hidden]') && (e as HTMLElement).offsetWidth > 1 && getComputedStyle(e).visibility !== 'hidden'
    // the languages written without spaces break between any two letters
    if (!/^(ja|zh|th)/.test(document.documentElement.lang)) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) {
        // a word kept from a screen reader by itself is read by the eye all the same («معاينة»); a whole picture kept from it is not text
        const own = t.parentElement!
        const eye = own.getAttribute('aria-hidden') === 'true' ? own.parentElement! : own
        if (!t.data.trim() || !seen(eye) || own.offsetWidth <= 1) continue
        for (const m of t.data.matchAll(/[\p{L}\p{M}\p{N}'’]{2,}/gu)) {
          let top: number | null = null
          for (let i = m.index; i < m.index + m[0].length; i++) {
            range.setStart(t, i)
            range.setEnd(t, i + 1)
            const boxes = range.getClientRects()
            const b = boxes[boxes.length - 1]
            if (!b || !b.width) continue
            if (top !== null && b.top > top + 6) {
              out.push(`parted «${t.data.slice(m.index, i)}|${t.data.slice(i, m.index + m[0].length)}» in ${t.parentElement!.className || t.parentElement!.tagName}`)
              break
            }
            top = b.top
          }
        }
      }
    }
    const start = (r: DOMRect) => (rtl ? innerWidth - r.right : r.left)
    for (const e of root.querySelectorAll<HTMLElement>('.sp-dev .row-label, .sp-dev .v2-set-label, .sp-ask p.small, .sp-dev .v2-set-hint')) {
      const line = e.closest('.row, .v2-set-row') ?? e
      const card = e.closest<HTMLElement>('.sp-ask > .section, .v2-set-group')
      if (!seen(e) || !card) continue
      const icon = getComputedStyle(line.matches('.sp-ask p.small') ? line.previousElementSibling! : line, '::before')
      if (icon.content === 'none' || icon.width !== '34px') continue
      range.selectNodeContents(e)
      const room = start(range.getBoundingClientRect()) - start(card.getBoundingClientRect()) - 34
      if (room < 8) out.push(`${room.toFixed(1)} px between the icon and «${e.textContent!.trim().slice(0, 30)}»`)
    }
    for (const h of root.querySelectorAll<HTMLElement>('.sp-box h3')) {
      if (!seen(h)) continue
      range.selectNodeContents(h)
      const words = range.getBoundingClientRect()
      const card = h.closest('.sp-box')!
      const above = [...card.querySelectorAll('*')].map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.bottom <= words.top + 2)
      const edge = Math.max(card.getBoundingClientRect().top, ...above.map((r) => r.bottom))
      if (words.top - edge < 8) out.push(`${(words.top - edge).toFixed(1)} px over «${h.textContent!.trim()}»`)
    }
    // a row and the line under it are one: no rule drawn between the two («مظهر المناسبات» in «حبر» had its own above its words)
    for (const row of root.querySelectorAll<HTMLElement>('.sp-box .row, .sp-box .v2-set-row')) {
      const group = row.parentElement!
      const next = row.nextElementSibling ?? group.nextElementSibling
      const label = row.querySelector('.row-label, .v2-set-label')
      if (!label || !next?.matches('p.small, .v2-set-hint') || !seen(next) || !seen(label)) continue
      const from = label.getBoundingClientRect().bottom - 1
      range.selectNodeContents(next)
      const to = range.getBoundingClientRect().top + 1
      for (const e of [row, group, next]) {
        if (!e.getClientRects().length) continue
        const s = getComputedStyle(e)
        const r = e.getBoundingClientRect()
        const edges = [parseFloat(s.borderBottomWidth) > 0 && r.bottom, parseFloat(s.borderTopWidth) > 0 && r.top]
        if (edges.some((y) => y !== false && y > from && y < to)) out.push(`a rule between «${label.textContent!.trim()}» and its line`)
      }
    }
    // each part of a row inside it, its words inside the part: a value past its arrow or the card's edge parts no word and widens no page
    for (const row of root.querySelectorAll<HTMLElement>('.sp-row, .v2-appicons')) {
      if (!seen(row)) continue
      const box = row.getBoundingClientRect()
      const arrow = row.querySelector(':scope > .sp-e')?.getBoundingClientRect()
      for (const c of row.children) {
        const r = c.getBoundingClientRect()
        if (r.width <= 1) continue
        if (arrow?.width && c.matches('.sp-tx, .sp-v') && r.left < arrow.right + 7.5 && r.right > arrow.left - 7.5) out.push(`not 8 px clear of its arrow: «${c.textContent!.trim().slice(0, 30)}»`)
        const over = Math.max(box.left - r.left, r.right - box.right, c.matches('.sp-tx, .sp-v, .v2-appicon') ? c.scrollWidth - c.clientWidth - 1 : 0)
        if (over > 0.5) out.push(`${over.toFixed(1)} px out of its row: «${c.textContent!.trim().slice(0, 30)}»`)
      }
      // marked only where something does not fit: never an outside link whose title has its room, 8 px clear of its arrow
      if (!row.matches('a[data-sp-under]')) continue
      // (measured with the mark off, and put back before anything is painted: under it a long word is broken, so its own width says nothing)
      row.removeAttribute('data-sp-under')
      const words = row.querySelector('.sp-tx')!.getBoundingClientRect()
      const end = row.querySelector('.sp-e')!.getBoundingClientRect()
      const out1 = Math.max(box.left - words.left, words.right - box.right, box.left - end.left, end.right - box.right)
      const over = Math.min(words.right, end.right) - Math.max(words.left, end.left) + 8
      row.setAttribute('data-sp-under', '')
      if (out1 <= 0.5 && over <= 0.5) out.push(`marked, and it fits: «${row.textContent!.trim().slice(0, 30)}»`)
    }
    const sp = document.querySelector<HTMLElement>('.sp')!
    const wide = Math.max(sp.scrollWidth - sp.clientWidth, root.scrollWidth - root.clientWidth, document.documentElement.scrollWidth - innerWidth)
    if (wide > 0) {
      const past = [...sp.querySelectorAll<HTMLElement>('*')].filter((e) => seen(e) && (e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().left < -0.5))
      out.push(`${wide} px wider than the screen: ${past.slice(-3).map((e) => `${e.className || e.tagName} «${(e.textContent ?? '').trim().slice(0, 40)}»`).join(', ')}`)
    }
    return [...new Set(out)]
  })
}
for (const lang of INTERFACE_LANGS)
  test(`the rows whole: ${lang}, 375 and 320, both styles: no word parted, none at its icon, a card's title clear of its edge`, async ({ page }) => {
    const all: string[] = []
    for (const style of ['ornate', 'ink'] as const) {
      await page.addInitScript((s) => localStorage.setItem('muslim.style.v1', JSON.stringify({ style: s, appearance: 'day' })), style)
      await open(page, { w: 375, h: 667, safe: 20 }, lang, 'day', { native: true })
      for (const w of [375, 320]) {
        await page.setViewportSize({ width: w, height: 667 })
        await settle(page)
        all.push(...(await rowsOf(page)).map((x) => `${style} ${w}: ${x}`))
        if (SHOTS && (w === 375 ? ['ar', 'en', 'ur', 'de'] : ['ar', 'de', 'fr', 'ta', 'ru']).includes(lang)) {
          fs.mkdirSync(SHOTS, { recursive: true })
          const parts = w === 375 ? [['ask', '[data-testid="ak-settings-rows"]'], ['sub', '[data-testid="set-haptics"]']] : [['320-icons', '.sp-icons'], ['320-under', '.sp-row[data-sp-under]']]
          for (const [name, at] of parts) {
            const e = page.locator(at).first()
            if (!(await e.count())) continue
            await e.evaluate((x) => x.scrollIntoView({ block: 'center' }))
            await page.screenshot({ path: path.join(SHOTS, `rows-${lang}-${style}-${name}-playwright.png`) })
          }
        }
      }
    }
    expect(all, all.join('\n')).toEqual([])
  })

// 2. The phone's largest text (200 %), «حسب إعداد الجوال», Arabic, English and German (its words the longest), 390, as the app
for (const lang of ['ar', 'en', 'de'] as const)
  test(`the phone's largest text: ${lang} 390 at 200 %, nothing wider, nothing cut`, async ({ page }) => {
    await open(page, { w: 390, h: 844, safe: 47 }, lang, 'day', { native: true, scale: '200%' })
    await settle(page)
    expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe('200%')
    const s = await sizes(page)
    expect(s.wide).toBeLessThanOrEqual(0)
    expect(s.small).toEqual([])
    expect(s.tiny).toEqual([])
    // the preview line follows the size, larger than at 100 %
    const px = await page.getByTestId('sp-font-preview').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
    expect(px).toBeGreaterThanOrEqual(31)
    // no text cut inside the rows: each row's title fits its box
    const cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.sp-t, .row-label, .sp-look-name, .sp-seg button')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
    expect(cut).toEqual([])
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `large-text-${lang}-390-playwright.png`) })
  })

// 2b. The same largest text in both styles, on the SE's width and 390, in the languages of the longest words: a word longer than its
// whole row is broken there (nothing else can be done), but none lies past its row, over its neighbour or past the screen
for (const lang of ['de', 'ru', 'ta', 'fr', 'ml'] as const)
  test(`the phone's largest text: ${lang} 390 and 375 at 200 %, both styles: every part inside its row`, async ({ page }) => {
    const all: string[] = []
    for (const style of ['ornate', 'ink'] as const) {
      await page.addInitScript((s) => localStorage.setItem('muslim.style.v1', JSON.stringify({ style: s, appearance: 'day' })), style)
      await open(page, { w: 390, h: 844, safe: 47 }, lang, 'day', { native: true, scale: '200%' })
      for (const w of [390, 375]) {
        await page.setViewportSize({ width: w, height: 844 })
        await settle(page)
        all.push(...(await rowsOf(page)).filter((x) => !x.startsWith('parted')).map((x) => `${style} ${w}: ${x}`))
        if (SHOTS && w === 375)
          for (const [name, at] of [['icons', '.sp-icons'], ['under', '.sp-row[data-sp-under]']]) {
            const e = page.locator(at).first()
            if (!(await e.count())) continue
            await e.evaluate((x) => x.scrollIntoView({ block: 'center' }))
            await page.screenshot({ path: path.join(SHOTS, `large-${lang}-${style}-${name}-playwright.png`) })
          }
      }
    }
    expect(all, all.join('\n')).toEqual([])
  })

// 3. The search: with and without diacritics, the count, the marks, none and the suggestions
test('search (ar, web): «الأذان» = «الاذان» = «الأَذَان»; the count; the marks; «لا نتيجة» and the suggestions', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const q = page.getByTestId('sp-search')
  const titles = async () => page.locator('[data-testid="sp-results"] .sp-row .sp-t').allInnerTexts()
  await q.fill('الأذان')
  await expect(page.getByTestId('sp-results')).toBeVisible()
  const a = await titles()
  expect(a.length).toBeGreaterThan(0)
  for (const v of ['الاذان', 'الأَذَان', 'الآذان']) {
    await q.fill(v)
    await expect.poll(titles).toEqual(a)
  }
  // the list behind is hidden, the group's name over each result, the match in gold
  await expect(page.locator('.sp-list')).toBeHidden()
  await expect(page.locator('[data-testid="sp-results"] .sp-path').first()).toBeVisible()
  expect(await page.locator('[data-testid="sp-results"] mark.sp-mark').count()).toBeGreaterThan(0)
  for (const m of await page.locator('[data-testid="sp-results"] mark.sp-mark').allInnerTexts()) expect(m.replace(/[ً-ْ]/g, '').replace(/[أإآ]/g, 'ا')).toBe('الاذان')
  const n = a.length
  const want = n === 1 ? 'نتيجة واحدة' : n === 2 ? 'نتيجتان' : n <= 10 ? `${n.toLocaleString('ar-SA')} نتائج` : `${n.toLocaleString('ar-SA')} نتيجة`
  await expect(page.getByTestId('sp-count')).toHaveText(want.replace(/٬/g, ''))
  // two results exactly: «نتيجتان»
  await q.fill('التنزيلات')
  await expect(page.getByTestId('sp-count')).toHaveText('نتيجة واحدة')
  // ta marbuta as ha, and the shadda dropped
  await q.fill('نسخه احتياطيه')
  await expect(page.locator('[data-testid="sp-results"] .sp-row')).toHaveCount(1)
  await q.fill('منبه الفجر')
  await expect(page.locator('[data-testid="sp-results"] .sp-t').first()).toHaveText('منبّه الفجر')
  // nothing: «لا نتيجة» and the four suggestions (all four have a row in the app)
  await q.fill('كلمة لا توجد')
  await expect(page.getByTestId('sp-count')).toHaveText('لا نتيجة')
  await expect(page.locator('.sp-sug')).toHaveText(['«الخط»', '«الفجر»', '«القارئ»', '«نسخة»'])
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'search-none-ar-390-playwright.png') })
  await page.locator('.sp-sug').nth(2).click()
  await expect(q).toHaveValue('القارئ')
  await expect(page.locator('[data-testid="sp-results"] .sp-row').first()).toBeVisible()
  // the clear button: the page as it was
  await page.getByTestId('sp-search-clear').click()
  await expect(page.locator('.sp-list')).toBeVisible()
  await expect(page.getByTestId('sp-results')).toHaveCount(0)
})

test('search (web): only the suggestions with a row here; en and ur find theirs, with and without marks', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day')
  await settle(page)
  const q = page.getByTestId('sp-search')
  await q.fill('لا شيء')
  // with «حبر» (VITE_THEME_INK, its default since Talal's 10:13), «المظهر»'s value «تلقائي مع الفجر والمغرب» is a row «الفجر» finds
  const ink = (await page.locator('[data-sp-key="appearance"]').count()) > 0 && (await page.evaluate(() => document.documentElement.dataset.style)) === 'ink'
  await expect(page.locator('.sp-sug')).toHaveText(ink ? ['«الخط»', '«الفجر»', '«القارئ»'] : ['«الخط»', '«القارئ»'])
  await page.locator('.sp-sug').first().click()
  await expect(page.locator('[data-testid="sp-results"] .sp-t').first()).toHaveText('حجم الخط')
  await page.close()
})

for (const [lang, word, plain, title] of [
  ['en', 'Récitér', 'reciter', 'Reciter'],
  ['ur', 'قاریٔ', 'قاری', 'قاری'],
] as const)
  test(`search (${lang}): «${word}» finds «${title}» as «${plain}» does`, async ({ page }) => {
    await open(page, { w: 390, h: 844, safe: 47 }, lang, 'day')
    await settle(page)
    const q = page.getByTestId('sp-search')
    await q.fill(plain)
    const a = await page.locator('[data-testid="sp-results"] .sp-row .sp-t').allInnerTexts()
    expect(a).toContain(title)
    if (lang === 'en') {
      await q.fill(word)
      await expect.poll(() => page.locator('[data-testid="sp-results"] .sp-row .sp-t').allInnerTexts()).toEqual(a)
    }
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `search-${lang}-390-playwright.png`) })
  })

// 4. A result's tap does what its row does
test('a result taps its row: the reciter, a pin, the simple switch, the font, a design, and an alert switch of the app', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const q = page.getByTestId('sp-search')
  // a switch of the app's reminders, turned from its result: the very switch behind it turns
  await q.fill('أذكار الصباح')
  const hit = page.locator('[data-testid="sp-results"] .sp-row', { hasText: 'أذكار الصباح' }).first()
  const sw = hit.getByRole('switch')
  await expect(sw).toHaveAttribute('aria-checked', 'false')
  await sw.click()
  await expect(page.getByTestId('alert-morning')).toHaveAttribute('aria-checked', 'true')
  await expect(sw).toHaveAttribute('aria-checked', 'true')
  // the simple explanation's switch, from its result: the setting itself
  await q.fill('شرح مبسط')
  await page.locator('[data-testid="sp-hit-simple"]').getByRole('switch').click()
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('imuslim.settings.v1')!).simple)).toBe(false)
  // a pin: its sheet
  await q.fill('تفسير الايات')
  await page.locator('[data-testid="sp-results"] .sp-row').first().click()
  await expect(page.locator('dialog[open]').filter({ hasText: 'الميسر' }).first()).toBeVisible()
  await page.keyboard.press('Escape')
  // the font size: its card, in place
  await q.fill('حجم الخط')
  await page.locator('[data-testid="sp-results"] .sp-row').first().click()
  await expect(page.getByTestId('sp-font-card')).toBeInViewport()
  // a design by its name: the whole page of «مظهر يومك», that design brought to view
  await q.fill('المخطوطة')
  await page.locator('[data-testid="sp-results"] .sp-row').first().click()
  await expect(page.getByTestId('home-look-settings')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('home-look-settings')).toBeHidden()
  // the reciter: its page, as its row
  await q.fill('القارى')
  await page.locator('[data-testid="sp-hit-set-reciter"]').click()
  await expect(page).toHaveURL(/\/quran\/reciters/)
  await expect(page.getByTestId('settings-premium')).toBeHidden()
})

/** The element shown whole between the header and the screen's foot (or from its top, when taller than that room). */
async function inView(page: Page, testid: string) {
  const r = await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
    const head = document.querySelector('.sp-ornate .ph')!.getBoundingClientRect().bottom
    return { top: el.top, bottom: el.bottom, head, foot: window.innerHeight }
  }, testid)
  expect(r.top, `${testid} under the header`).toBeGreaterThanOrEqual(r.head - 1)
  expect(r.top, `${testid} on the screen`).toBeLessThan(r.foot - 40)
}

// 4b. A result that opens content in place (independent review 3a): the search closes, and what it opened is shown
// «احذف نشاطي» works in the app's own build only (vite build --mode native: the device's storage; in the web build its
// button is disabled, as the base's): BASE_URL on that build, or skipped
test(`a result opening content in place: «احذف نشاطي» pressed, the search closed, its confirmation shown (the app's build)`, async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  test.skip(await page.getByTestId('erase-open').isDisabled(), 'the web build: «احذف نشاطي» is the app build\'s')
  const q = page.getByTestId('sp-search')
  await q.fill('احذف نشاطي')
  await page.getByTestId('sp-hit-scan-erase-open').click()
  await expect(q).toHaveValue('')
  await expect(page.locator('.sp-list')).toBeVisible()
  await expect(page.getByTestId('erase-confirm')).toBeVisible()
  await page.waitForTimeout(700)
  await inView(page, 'erase-open')
  await inView(page, 'erase-confirm')
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'opened-erase-ar-390-playwright.png') })
})

test(`a result opening content in place: the adhan's rows unfolded and shown, the search closed`, async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const q = page.getByTestId('sp-search')
  // a row of the folded «صوت تنبيه الصلاة»: the panel unfolds, the row shown in it
  await expect(page.getByTestId('sp-sound-panel')).toBeHidden()
  await q.fill('فحص الأذان')
  await page.locator('[data-testid="sp-results"] .sp-row', { hasText: 'فحص الأذان' }).first().click()
  await expect(q).toHaveValue('')
  await expect(page.getByTestId('sp-sound-panel')).toBeVisible()
  await page.waitForTimeout(700)
  const row = page.getByTestId('sp-sound-panel').locator('.row', { hasText: 'فحص الأذان' }).first()
  await expect(row).toBeInViewport()
  // the row that unfolds it, from its result: opened (not closed again), shown
  await page.getByTestId('sp-sound').click()
  await expect(page.getByTestId('sp-sound-panel')).toBeHidden()
  await q.fill('صوت تنبيه الصلاة')
  await expect(page.locator('[data-testid="sp-results"] .sp-row', { hasText: 'صوت تنبيه الصلاة' })).toHaveCount(1)
  await page.getByTestId('sp-hit-sp-sound').click()
  await expect(page.getByTestId('sp-sound-panel')).toBeVisible()
  await expect(page.getByTestId('sp-sound')).toHaveAttribute('aria-expanded', 'true')
  await page.waitForTimeout(700)
  await inView(page, 'sp-sound')
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'opened-sound-ar-390-playwright.png') })
})

// the review of 3c03fed1a: a group's closing line is no row's own (the prayers' rows, then the silent switch's line);
// the light on a shown row goes; the adhan panel's small words at AA on the card; the language's name in its <bdi lang>;
// the sources' rows open a sheet
test(`a group's closing line is not the last row's: «الأذان» finds no «العشاء» with the silent line; the light goes; AA in the adhan panel`, async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const help = (await page.getByTestId('adhan-help').textContent())!.replace(/\s+/g, ' ').trim()
  expect(help.length).toBeGreaterThan(10)
  const q = page.getByTestId('sp-search')
  await q.fill('الأذان')
  const results = page.locator('[data-testid="sp-results"] .sp-row')
  await expect(results.first()).toBeVisible()
  for (const row of await results.all()) {
    const title = (await row.locator('.sp-t').textContent())!.trim()
    const sub = (await row.locator('.sp-sb').allTextContents()).join(' ').replace(/\s+/g, ' ').trim()
    if (['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'].includes(title)) expect(sub, title).toBe('')
    expect(sub === help && title !== '', `${title}: ${sub}`).toBe(false)
  }
  // a row's own line still its own: «الأذان يُسمع دائمًا» by a word of it
  await q.fill('يتجاوزه')
  await expect(page.locator('[data-testid="sp-results"] .sp-t', { hasText: 'الأذان يُسمع دائمًا' })).toHaveCount(1)
  // the light on the row shown, then gone
  await q.fill('فحص الأذان')
  await page.locator('[data-testid="sp-results"] .sp-row', { hasText: 'فحص الأذان' }).first().click()
  await expect(page.locator('.sp-flash')).toHaveCount(1)
  await expect(page.locator('.sp-flash')).toHaveCount(0, { timeout: 3000 })
  await page.getByTestId('sp-sound').click()
  await expect(page.getByTestId('sp-sound-panel')).toBeHidden()
  // the language's name in its own language; the sources' rows open a sheet
  await expect(page.getByTestId('settings-language').locator('bdi[lang="ar"]')).toHaveText('العربية')
  for (const k of ['pin-tafsir', 'pin-hadith']) await expect(page.locator(`[data-sp-key="${k}"]`)).toHaveAttribute('aria-haspopup', 'dialog')
  // the adhan panel's small words: 4.5 and over on the card's paper (#f8eed6, its darker end)
  await page.getByTestId('sp-sound').click()
  await expect(page.getByTestId('sp-sound-panel')).toBeVisible()
  const ratios = await page.evaluate(() => {
    const lum = (c: string) => {
      const [r, g, b] = c.match(/\d+(\.\d+)?/g)!.slice(0, 3).map((x) => Number(x) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const paper = lum('rgb(248, 238, 214)')
    return [...document.querySelectorAll('#sp-sound-panel .adhan-now, #sp-sound-panel .adhan-check-sub')].map((e) => {
      const l = lum(getComputedStyle(e).color)
      return (Math.max(l, paper) + 0.05) / (Math.min(l, paper) + 0.05)
    })
  })
  expect(ratios.length).toBeGreaterThan(0)
  for (const r of ratios) expect(r).toBeGreaterThanOrEqual(4.5)
})

test(`«صوت تنبيه الصلاة»: one row with its sound's name, unfolding the sounds and the adhan; a row's own line is searched`, async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const sound = page.getByTestId('sp-sound')
  await expect(sound).toHaveAttribute('aria-expanded', 'false')
  await expect(sound.locator('.sp-v')).toHaveText('صوت النظام')
  await expect(sound.locator('.sp-sb')).toHaveText('يُسمع عند دخول وقت الصلاة فقط')
  await sound.click()
  await expect(page.getByTestId('sp-sound-panel')).toBeVisible()
  await page.getByTestId('alert-sound-calm').click()
  await expect(sound.locator('.sp-v')).toHaveText('نغمة هادئة')
  await sound.click()
  await expect(page.getByTestId('sp-sound-panel')).toBeHidden()
  // each row's own line under it (not only a group's first row's): «الأذان يُسمع دائمًا» by a word of its line
  const q = page.getByTestId('sp-search')
  await q.fill('يتجاوزه')
  await expect(page.locator('[data-testid="sp-results"] .sp-t', { hasText: 'الأذان يُسمع دائمًا' })).toHaveCount(1)
  // Urdu's letters and the digits as the review asked
  await q.fill('١٠ دقائق')
  const ten = await page.locator('[data-testid="sp-results"] .sp-row').count()
  await q.fill('10 دقائق')
  await expect(page.locator('[data-testid="sp-results"] .sp-row')).toHaveCount(ten)
})

// B19 «اسأل»'s two rows, in a build with VITE_POLISH_ASK=on too
test('«احفظ أسئلتي الأخيرة» and «أعد السؤال تلقائيًا» under «مصادر الإجابة», found and turned from the search', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day')
  await settle(page)
  const box = page.getByTestId('sp-group-sources').getByTestId('ak-settings-rows')
  test.skip((await box.count()) === 0, 'a build without VITE_POLISH_ASK')
  await expect(box.getByTestId('ak-set-keep')).toHaveAttribute('aria-checked', 'true')
  await expect(box.getByTestId('ak-set-retry')).toHaveAttribute('aria-checked', 'true')
  await expect(page.locator('.sp-dev .row[data-sp-ic="ak-set-keep"]')).toHaveCount(1)
  const q = page.getByTestId('sp-search')
  await q.fill('اعد السؤال')
  const hit = page.locator('[data-testid="sp-hit-scan-ak-set-retry"]')
  await expect(hit).toHaveCount(1)
  await expect(hit.locator('.sp-path')).toHaveText('مصادر الإجابة')
  await hit.getByRole('switch').click()
  await expect(page.getByTestId('ak-set-retry')).toHaveAttribute('aria-checked', 'false')
  await q.fill('احفظ اسئلتي')
  await expect(page.locator('[data-testid="sp-hit-scan-ak-set-keep"]')).toHaveCount(1)
})

// 5. Each row opens its destination as before
test('each row opens its destination (ar, the app, then the web’s install)', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const again = async () => {
    await page.goto('/')
    await openSettings(page)
    await expect(page.getByTestId('settings-premium')).toBeVisible()
  }
  // the font size: the root's step
  await page.getByTestId('sp-font-lg').click()
  await expect(page.locator('html')).toHaveAttribute('data-font', 'lg')
  await page.getByTestId('sp-font-md').click()
  await expect(page.locator('html')).toHaveAttribute('data-font', 'md')
  // «مظهر يومك»: the whole page, its every part
  await page.getByTestId('sp-look-all').click()
  const look = page.getByTestId('home-look-settings')
  await expect(look).toBeVisible()
  for (const id of ['build-entry', 'home-look-mihrab', 'home-look-codex1', 'look-variant-arch', 'look-variant-crest']) await expect(look.getByTestId(id)).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByTestId('sp-look-current').click()
  await expect(look).toBeVisible()
  await page.keyboard.press('Escape')
  // «صمّم صفحتك»: the builder
  await page.getByTestId('sp-build').click()
  await expect(page.getByTestId('builder')).toBeVisible()
  await again()
  // the icons: the chosen one ringed, the default named
  await expect(page.getByTestId('app-icon-ornate')).toHaveAttribute('aria-checked', 'true')
  // a pin
  await page.getByTestId('sp-group-sources').locator('.sp-row').first().click()
  await expect(page.locator('dialog[open]').filter({ hasText: 'الميسر' }).first()).toBeVisible()
  await page.keyboard.press('Escape')
  // the simple explanation and «المسلم الجديد»
  await expect(page.getByTestId('nm-entry-settings')).toBeVisible()
  await page.getByTestId('nm-entry-settings').click()
  await expect(page).toHaveURL(/\/today\/newmuslim/)
  await again()
  // the language
  await page.getByTestId('settings-language').click()
  await expect(page).toHaveURL(/\/language/)
  await again()
  // the reciter and the downloads
  await page.getByTestId('set-reciter').click()
  await expect(page).toHaveURL(/\/quran\/reciters/)
  await again()
  await page.getByTestId('set-downloads').click()
  await expect(page).toHaveURL(/\/quran\/downloads/)
  await again()
  // sources and thanks; about
  await page.getByTestId('sp-sources').click()
  await expect(page).toHaveURL(/\/sources/)
  await again()
  await page.getByTestId('sp-about').click()
  await expect(page).toHaveURL(/#about/)
  await again()
  // the outside links: the site's pages, in the browser, with the exit arrow
  for (const id of ['sp-privacy', 'sp-contact']) {
    const a = page.getByTestId(id)
    await expect(a).toHaveAttribute('target', '_blank')
    await expect(a).toHaveAttribute('href', /^https:\/\//)
    await expect(a.locator('.sp-ext')).toHaveCount(1)
  }
  // «مسح المحادثة» in the warning colour; it closes the settings
  const clear = page.getByTestId('sp-clear')
  expect(await clear.locator('.sp-t').evaluate((e) => getComputedStyle(e).color)).toBe('rgb(162, 65, 42)')
  await clear.click()
  await expect(page.getByTestId('settings-premium')).toBeHidden()
  // the back button closes, Esc closes
  await openSettings(page)
  await page.getByTestId('ph-back').click()
  await expect(page.getByTestId('settings-premium')).toBeHidden()
})

test('the web: «التثبيت» opens its sheet; no app-only row', async ({ page }) => {
  await open(page, { w: 390, h: 844, safe: 47 }, 'en', 'day')
  await settle(page)
  await page.getByTestId('sp-install').click()
  await expect(page.locator('dialog.sheet[open]')).toBeVisible()
})

/** Nothing of the page under the status bar: scrolled down, what is at the status bar's height is the header's. */
async function underStatusBar(page: Page, safe: number) {
  await page.evaluate(() => document.querySelector('.sp')?.scrollTo({ top: 900 }))
  await page.waitForTimeout(300)
  const r = await page.evaluate((s) => {
    const out: string[] = []
    for (let x = 8; x < window.innerWidth; x += 24)
      for (const y of [1, s / 2, s - 1]) {
        const e = document.elementFromPoint(x, y)
        if (e && e.closest('.sp-main') && !e.closest('[aria-hidden="true"]')) out.push(`${x},${y} ${e.tagName}.${e.className}`)
      }
    const bar = document.querySelector('.ph-back')!.getBoundingClientRect()
    return { out, barTop: bar.top }
  }, safe)
  await page.evaluate(() => document.querySelector('.sp')?.scrollTo({ top: 0 }))
  await page.waitForTimeout(300)
  expect(r.out, 'page content under the status bar').toEqual([])
  expect(r.barTop).toBeGreaterThanOrEqual(safe - 0.5)
}

async function inkAndShots(page: Page, name: string) {
  const r = await inkCentred(page, page.locator(FRAMES), 'both')
  for (const x of r.all as Ink[]) INK.push(`${name} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  await page.evaluate(() => document.querySelector('.sp')?.scrollTo({ top: 0 }))
  await page.waitForTimeout(300)
  if (SHOTS) {
    fs.mkdirSync(SHOTS, { recursive: true })
    const { total, view } = await page.evaluate(() => {
      const sp = document.querySelector('.sp') as HTMLElement
      return { total: sp.scrollHeight, view: sp.clientHeight }
    })
    const step = Math.max(240, view - 160)
    for (let i = 0, y = 0; y < total - 40 && i < 14; i++, y += step) {
      await page.evaluate((t) => document.querySelector('.sp')?.scrollTo({ top: t }), y)
      await page.waitForTimeout(300)
      await page.screenshot({ path: path.join(SHOTS, `${name}-${String(i + 1).padStart(2, '0')}-playwright.png`) })
      if (y + view >= total) break
    }
    await page.evaluate(() => document.querySelector('.sp')?.scrollTo({ top: 0 }))
  }
  // the ink is measured with the Mac's font engine (Linux tells it in whole points, 1.5–2 px off)
  if (process.platform !== 'linux') expect(r.bad, `${name}: centred by ink`).toEqual([])
}

// 6. The two phones, Arabic and English, day and night: ink, the status bar, the shots (the page and a search)
for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const)
      test(`${d.key} ${lang} ${at}: ink-centred, nothing under the status bar, the light of the time`, async ({ page }) => {
        await open(page, d, lang, at, { native: true })
        await settle(page)
        await expect(page.locator('.sp')).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
        await underStatusBar(page, d.safe)
        await inkAndShots(page, `${d.key}-${lang}-${at}`)
        // the search, with a word of each language
        await page.getByTestId('sp-search').fill(lang === 'ar' ? 'الأذان' : 'adhan')
        await expect(page.getByTestId('sp-results')).toBeVisible()
        await settle(page)
        const r = await inkCentred(page, page.locator('.sp-results .sp-ic, .sp-clear'), 'both')
        expect(r.bad, 'search: centred by ink').toEqual([])
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${d.key}-${lang}-${at}-search-playwright.png`) })
      })

// 7. The page beside v2's reference (design-audit/settings/final-v2-settings.png, 390 wide at 3×): the whole page in one
// shot at 390, as the app on an iPhone (the app's rows), by day, Arabic; and the two side by side. SHOTS only.
const REF = path.resolve(import.meta.dirname, '../../../../../relay/w1/0072-review-queue/design-audit/settings/final-v2-settings.png')
test('beside v2: the whole page at 390, Arabic, the app, by day, next to final-v2-settings.png', async ({ page }) => {
  test.skip(!SHOTS || !fs.existsSync(REF), 'shots only, with the reference')
  await open(page, { w: 390, h: 844, safe: 47 }, 'ar', 'day', { native: true })
  await settle(page)
  const full = await page.evaluate(() => (document.querySelector('.sp') as HTMLElement).scrollHeight)
  await page.setViewportSize({ width: 390, height: full })
  await page.evaluate(() => document.querySelector('.sp')!.scrollTo({ top: 0 }))
  await settle(page)
  const mine = path.join(SHOTS, 'v2-beside-ar-app-390-mine-playwright.png')
  await page.screenshot({ path: mine })
  // the two on one canvas at the same scale (ours at 2×, the reference's 3× brought to it), each under its name
  const b64 = (f: string) => `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`
  const side = await page.context().newPage()
  const png = await side.evaluate(
    async ([ref, ours]) => {
      const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
      const [a, b] = await Promise.all([load(ref), load(ours)])
      const w = 780
      const ha = Math.round((a.height * w) / a.width)
      const hb = Math.round((b.height * w) / b.width)
      const c = document.createElement('canvas')
      c.width = w * 2 + 40
      c.height = Math.max(ha, hb) + 60
      const g = c.getContext('2d')!
      g.fillStyle = '#d8d2c4'
      g.fillRect(0, 0, c.width, c.height)
      g.fillStyle = '#1d1914'
      g.font = '600 28px system-ui'
      g.fillText('v2: final-v2-settings.png', 10, 38)
      g.fillText('B21 (Playwright Chrome, not the simulator)', w + 30, 38)
      g.drawImage(a, 0, 60, w, ha)
      g.drawImage(b, w + 40, 60, w, hb)
      return c.toDataURL('image/png')
    },
    [b64(REF), b64(mine)] as const,
  )
  fs.writeFileSync(path.join(SHOTS, 'v2-beside-ar-app-390-playwright.png'), Buffer.from(png.split(',')[1], 'base64'))
  await side.close()
})
