// add174 #7: the bookmarks, the last place read, the wird, the khatma and the memorisation plan in the person's own
// iCloud, item by item, the newest of each (src/storage/cloud.ts); the switch «مزامنة آي كلاود» under «بياناتك»; and
// Android's Auto Backup line in its place.
// The app's own build (npm run build:native, vite preview), run as two iPhones of one person: each page has its own
// Preferences (kept in sessionStorage, so it outlives a reload as UserDefaults does), and both share one iCloud
// key-value store (CloudStore), held here in the test and reached through a binding, as NSUbiquitousKeyValueStore is
// one store for the account. A launch merges before the first screen; a write is sent a moment later; another phone's
// change is taken at its next launch (or when the switch is turned on). No real data: every value is made up here.
//   BASE_URL=http://localhost:<port> npx playwright test e2e/icloud7-1.3.spec.ts --project mobile
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { SYNC_TEXT } from '../src/storage/sync-strings'
import { pastWelcome } from './past-welcome'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })

const quiet = (page: Page) => page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
const isNativeBuild = async (request: import('@playwright/test').APIRequestContext) => /http-equiv="Content-Security-Policy"/.test(await (await request.get('/')).text())
type L = 'ar' | 'en' | 'ur'
const SETTINGS_NAME: Record<L, string> = { ar: 'الإعدادات', en: 'Settings', ur: 'ترتیبات' }
const SETTINGS = 'imuslim.settings.v1'
const settingsOf = (lang: L, simple = false) => JSON.stringify({ lang, fontSize: 'md', simple, content: lang })

const T = (d: string) => `2026-11-${d}.000Z`
const plan = { v: 1, what: { kind: 'juz', n: 30 }, lines: 5, after: { new: 'fajr', review: 'asr', khatma: 'isha' }, withKhatma: true, from: [78, 1], ends: [[78, 11], [78, 23], [78, 40]], done: 1, doneOn: '2026-11-14', start: '2026-11-12' }
const card = (lastReview: string, reps: number) => ({ due: T('20T00:00:00'), stability: 3, difficulty: 5, elapsed_days: 1, scheduled_days: 5, learning_steps: 0, reps, lapses: 0, state: 2, last_review: lastReview })
/** Phone A: a bookmark on 2:255, the place read 18:10 (page 294) this morning, the white paper chosen on the 1st, the
 *  khatma at 5 of 30, the memorisation plan, a review card of page 2. */
const A_PREFS: Record<string, string> = {
  [SETTINGS]: settingsOf('ar'),
  'muslim.welcome.v1': '1',
  'muslim.reading.v1': JSON.stringify({ bookmarks: [{ sura: 2, aya: 255, first: 'ٱللَّهُ لَآ إِلَٰهَ', more: true, at: T('14T08:00:00') }], notes: [{ sura: 1, aya: 1, text: 'ملاحظة على هذا الجهاز', first: 'بِسۡمِ', more: true, at: T('14T08:00:00') }], ward: { days: 30, done: 5, reminder: false, since: T('01T00:00:00') }, favReciters: [] }),
  'imuslim.reader.v1': JSON.stringify({ mode: 'mushaf', last: { sura: 18, aya: 10 }, lastPage: 294, paper: 'white', at: { last: T('15T07:00:00'), lastPage: T('15T07:00:00'), paper: T('01T00:00:00') } }),
  'muslim.wird.v1': JSON.stringify(plan),
  'imuslim.hifz.j01.v1': JSON.stringify({ v: 1, cards: { '2': card(T('14T06:00:00'), 3) } }),
}
/** Phone B: a bookmark on 3:7, the cream paper chosen on the 14th, the same khatma at 3. */
const B_PREFS: Record<string, string> = {
  [SETTINGS]: settingsOf('ar'),
  'muslim.welcome.v1': '1',
  'muslim.reading.v1': JSON.stringify({ bookmarks: [{ sura: 3, aya: 7, first: 'هُوَ ٱلَّذِيٓ', more: true, at: T('13T20:00:00') }], notes: [], ward: { days: 30, done: 3, reminder: false, since: T('01T00:00:00') }, favReciters: [] }),
  'imuslim.reader.v1': JSON.stringify({ mode: 'mushaf', paper: 'cream', at: { paper: T('14T21:00:00') } }),
}
/** A third device's write already in iCloud: both phones meet their iCloud copy at their first launch. */
const SEED = { 'muslim.sources.v1': JSON.stringify({ c: 1, t: 1, d: 'third', v: '{"pins":{"tafsir":"muyassar"}}', x: {}, a: {} }) }

type Native = { platform: 'ios' | 'android'; prefs: Record<string, string>; icloud: boolean }
/** One phone: its own Preferences in sessionStorage, the shared iCloud through the binding `__icloud`. */
async function phone(browser: Browser, store: Map<string, string>, seed: Native): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ ...test.info().project.use, serviceWorkers: 'block', storageState: { cookies: [], origins: [] } })
  await ctx.exposeBinding('__icloud', (_src, op: string, key?: string, value?: string) => {
    if (op === 'getAll') return Object.fromEntries(store)
    if (op === 'set' && key && value !== undefined) store.set(key, value)
    return true
  })
  const page = await ctx.newPage()
  await quiet(page)
  await pastWelcome(page)
  await page.addInitScript((seed: Native) => {
    const ss = window.sessionStorage
    if (!ss.getItem('fake.seeded')) {
      ss.setItem('fake.prefs', JSON.stringify(seed.prefs))
      ss.setItem('fake.seeded', '1')
    }
    const get = () => JSON.parse(ss.getItem('fake.prefs') ?? '{}') as Record<string, string>
    const put = (o: Record<string, string>) => ss.setItem('fake.prefs', JSON.stringify(o))
    const methods = (names: string[], cb: string[] = []) => [...names.map((name) => ({ name, rtype: 'promise' })), ...cb.map((name) => ({ name, rtype: 'callback' }))]
    const w = window as unknown as Record<string, unknown> & { __icloud: (op: string, k?: string, v?: string) => Promise<unknown> }
    w.CapacitorCustomPlatform = { name: seed.platform, plugins: {} }
    let id = 0
    const headers = [{ name: 'Preferences', methods: methods(['get', 'set', 'remove', 'keys', 'clear']) }]
    if (seed.platform === 'ios') headers.push({ name: 'CloudStore', methods: methods(['available', 'getAll', 'set'], ['addListener']) })
    w.Capacitor = {
      PluginHeaders: headers,
      nativeCallback: () => String(++id),
      nativePromise: async (plugin: string, method: string, o: Record<string, string> = {}) => {
        if (plugin === 'Preferences') {
          const p = get()
          if (method === 'get') return { value: p[o.key] ?? null }
          if (method === 'set') return void put({ ...p, [o.key]: o.value })
          if (method === 'remove') return void (delete p[o.key], put(p))
          if (method === 'keys') return { keys: Object.keys(p) }
          return undefined
        }
        if (plugin === 'CloudStore') {
          if (method === 'available') return { available: seed.icloud }
          if (method === 'getAll') return { values: seed.icloud ? await w.__icloud('getAll') : {} }
          if (method === 'set') return { ok: !!(await w.__icloud('set', o.key, o.value)) }
        }
        return undefined
      },
    }
  }, seed)
  return { ctx, page }
}
const prefs = (page: Page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('fake.prefs') ?? '{}') as Record<string, string>)
const value = async (page: Page, key: string) => JSON.parse((await prefs(page))[key] ?? 'null')
const cloudValue = (store: Map<string, string>, key: string) => {
  const e = JSON.parse(store.get(key) ?? 'null') as { v: string | null } | null
  return e?.v ? JSON.parse(e.v) : null
}
const marks = (reading: { bookmarks: { sura: number; aya: number }[] } | null) => (reading?.bookmarks ?? []).map((b) => `${b.sura}:${b.aya}`).sort()
async function launch(page: Page) {
  await page.goto('/')
  await expect(page.locator('#q')).toBeVisible()
}
async function openData(page: Page, lang: L = 'ar') {
  await page.getByRole('button', { name: SETTINGS_NAME[lang] }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const data = dialog.getByTestId('backup-settings')
  await data.scrollIntoViewIfNeeded()
  return { dialog, data }
}

test.describe('two iPhones on one iCloud account', () => {
  test.beforeEach(async ({ request }) => {
    test.skip(!(await isNativeBuild(request)), 'the app’s own build only (npm run build:native)')
  })

  test('they converge item by item: both bookmarks, A’s place read with B’s paper, the khatma’s furthest, the plan and its cards; the notes stay on A', async ({ browser }) => {
    const store = new Map(Object.entries(SEED))
    const a = await phone(browser, store, { platform: 'ios', prefs: A_PREFS, icloud: true })
    const b = await phone(browser, store, { platform: 'ios', prefs: B_PREFS, icloud: true })
    try {
      await launch(a.page)
      await expect.poll(() => marks(cloudValue(store, 'muslim.reading.v1'))).toEqual(['2:255'])
      await launch(b.page)
      await expect.poll(() => marks(cloudValue(store, 'muslim.reading.v1'))).toEqual(['2:255', '3:7'])
      await launch(a.page) // A's next launch takes what B sent
      for (const p of [a.page, b.page]) {
        const reading = await value(p, 'muslim.reading.v1')
        expect(marks(reading)).toEqual(['2:255', '3:7'])
        expect(reading.ward).toMatchObject({ days: 30, done: 5 })
        const reader = await value(p, 'imuslim.reader.v1')
        expect(reader).toMatchObject({ last: { sura: 18, aya: 10 }, lastPage: 294, paper: 'cream' })
        expect(await value(p, 'muslim.wird.v1')).toEqual(plan)
        expect(Object.keys((await value(p, 'imuslim.hifz.j01.v1')).cards)).toEqual(['2'])
      }
      // the note is A's alone: on A, never in iCloud, never on B
      expect((await value(a.page, 'muslim.reading.v1')).notes).toHaveLength(1)
      expect((await value(b.page, 'muslim.reading.v1')).notes).toEqual([])
      expect(cloudValue(store, 'muslim.reading.v1').notes).toBeUndefined()
      expect([...store.values()].join(' ')).not.toContain('ملاحظة على هذا الجهاز')
    } finally {
      await a.ctx.close()
      await b.ctx.close()
    }
  })

  test('the switch: on by default with its line; off, a change made on A is not taken; on again, it comes at once', async ({ browser }) => {
    const store = new Map(Object.entries(SEED))
    const a = await phone(browser, store, { platform: 'ios', prefs: A_PREFS, icloud: true })
    const b = await phone(browser, store, { platform: 'ios', prefs: B_PREFS, icloud: true })
    try {
      await launch(a.page)
      await launch(b.page)
      const { data } = await openData(b.page)
      const sw = data.getByTestId('sync-switch')
      await expect(sw).toHaveAttribute('aria-checked', 'true')
      await expect(data.getByRole('switch', { name: SYNC_TEXT.ar.label })).toBeVisible()
      await expect(data.getByTestId('sync-line')).toHaveText(SYNC_TEXT.ar.on)
      await sw.click()
      await expect(sw).toHaveAttribute('aria-checked', 'false')
      await expect(data.getByTestId('sync-line')).toHaveText(SYNC_TEXT.ar.off)
      expect(await value(b.page, 'muslim.icloud.v1')).toEqual({ on: false })
      // A turns «شرح مبسّط» on: sent a moment later
      const { dialog: da } = await openData(a.page)
      const simple = da.getByRole('switch', { name: 'شرح مبسّط للجديد على الإسلام' })
      await simple.scrollIntoViewIfNeeded()
      await simple.click()
      await expect.poll(() => cloudValue(store, SETTINGS)?.simple).toBe(true)
      // B, off, launches again: nothing taken
      await launch(b.page)
      expect((await value(b.page, SETTINGS)).simple).toBe(false)
      // B turns it on: merged at once, and the app opens again with A's choice
      const again = await openData(b.page)
      await again.data.getByTestId('sync-switch').click()
      await expect.poll(async () => (await value(b.page, SETTINGS)).simple).toBe(true)
      expect(await value(b.page, 'muslim.icloud.v1')).toEqual({ on: true })
    } finally {
      await a.ctx.close()
      await b.ctx.close()
    }
  })

  test('no iCloud account on the device: the line says nothing is copied; Android: the Auto Backup line and no switch', async ({ browser }) => {
    const store = new Map(Object.entries(SEED))
    const ios = await phone(browser, store, { platform: 'ios', prefs: B_PREFS, icloud: false })
    const android = await phone(browser, store, { platform: 'android', prefs: B_PREFS, icloud: false })
    try {
      await launch(ios.page)
      const { data } = await openData(ios.page)
      await expect(data.getByTestId('sync-line')).toHaveText(SYNC_TEXT.ar.noAccount)
      await android.page.goto('/')
      await expect(android.page.locator('#q')).toBeVisible()
      const ad = await openData(android.page)
      await expect(ad.data.getByTestId('sync-android')).toHaveText(SYNC_TEXT.ar.android)
      await expect(ad.data.getByTestId('sync-switch')).toHaveCount(0)
      expect([...store.keys()]).toEqual(Object.keys(SEED)) // neither wrote to iCloud
    } finally {
      await ios.ctx.close()
      await android.ctx.close()
    }
  })

  for (const lang of ['ar', 'en', 'ur'] as const)
    test(`${lang}: the section reads well: AA, no lines touching, no horizontal scroll at 200% text`, async ({ browser }) => {
      const store = new Map(Object.entries(SEED))
      const p = await phone(browser, store, { platform: 'ios', prefs: { ...B_PREFS, [SETTINGS]: settingsOf(lang) }, icloud: true })
      try {
        await launch(p.page)
        const { data } = await openData(p.page, lang)
        await expect(data.getByTestId('sync-line')).toHaveText(SYNC_TEXT[lang].on)
        const r = await new AxeBuilder({ page: p.page }).include('[data-testid="sync-settings"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
        expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
        await p.page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
        const over = await p.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(over).toBeLessThanOrEqual(0)
        const touching = await data.getByTestId('sync-line').evaluate((el) => {
          const r = document.createRange()
          r.selectNodeContents(el)
          const rects = [...r.getClientRects()].filter((x) => x.width >= 1).sort((x, y) => x.top - y.top)
          const lines: DOMRect[] = []
          for (const x of rects) if (!lines.length || x.top >= lines[lines.length - 1].top + lines[lines.length - 1].height / 2) lines.push(x)
          return lines.slice(1).filter((x, i) => x.top < lines[i].bottom - 2).length
        })
        expect(touching).toBe(0)
      } finally {
        await p.ctx.close()
      }
    })
})
