// The visual polish, batch 1 (relay/w1/topics/design-audit-1.md G1; Talal 12 Dec 18:43), in a browser at 390 and 320 px,
// in ar, en and ur, by day and by night (the clock fixed: 10:20 and 21:30 in Riyadh):
//   with POLISH_G1=1, on a build with VITE_POLISH_G1=on, the acceptance column:
//     1 the bar: nothing of the page's words shows inside the bar's box (the box shot with the page's words and without
//       them: the same pixels); at the end of the page the last element wholly over the bar;
//     2 no element of the app's UI with a line under its words (quoted texts aside);
//     3 a goal's reminder days: seven in one row, of one width, the chosen filled with lapis; centred by their ink;
//     4 «Taif» saved with more decimals than its row: the place line in Arabic and Urdu has no Latin letter;
//     5 no green outside the hadith's grade on «أهدافي» (a goal half done) and the adhkar (the grade stays green);
//     6 the tools' one header row: 52 px or less, no app bar over it, back, title, language and settings; centred by ink;
//     7 a sheet's band clear of its rounded corners (both corners zoomed in the shots);
//   without it, on the default build, the same pages as they are (the «before»), and nothing of the polish on them;
//   SHOTS=<dir> saves every scene (the «before» or «after» by the build) for the contact sheets, and the home's sky
//   alternatives for defects 8 and 9 (shots only: the home is locked; the page is changed in the browser, not in code).
//   ink measures go to <dir>/ink.txt. PW_WEBKIT=1 runs the same in WebKit (the iPhone's engine).
//   (the store's switches beside it, never the premium build's: there these pages are drawn by other code, with its own specs)
//     cd web && VITE_POLISH_G1=on npx vite build --outDir <on> && npx vite preview --outDir <on> --port 5246
//     BASE_URL=http://localhost:5246 POLISH_G1=1 SHOTS=<dir> npx playwright test e2e/polish-g1.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'
import { openSettings } from './helpers/look'
import { pastWelcome } from './past-welcome'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(process.env.RELEASE_FLAGS === 'premium', 'its own build: the premium one draws these pages by other switches (gate-specs.mjs STORE)')
test.skip(!HAVE_ROWS, 'data/processed (the rows the adhkar come from) is not in this tree')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
if (process.env.PW_WEBKIT === '1') test.use({ browserName: 'webkit', channel: '', isMobile: false })

const POLISH = process.env.POLISH_G1 === '1'
const SHOTS = process.env.SHOTS ?? ''
const TAG = process.env.SHOT_TAG ?? (POLISH ? 'after' : 'before')
const ENGINE = process.env.PW_WEBKIT === '1' ? 'webkit' : 'chrome'
const WIDTHS = [390, 320] as const
const LANGS = ['ar', 'en', 'ur'] as const
type Lang = (typeof LANGS)[number]
const TIMES = { day: '2026-12-13T10:20:00+03:00', night: '2026-12-13T21:30:00+03:00' } as const
type Time = keyof typeof TIMES
const H = { 390: 844, 320: 568 } as const
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
// the e2e fixture the store shots came from (prayer-now-0072-add271.spec.ts): the list's row is 21.27, 40.416
const TAIF = { lat: 21.2703, lng: 40.4158, timeZone: 'Asia/Riyadh', name: 'Taif', source: 'city', country: 'SA' }

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})
const inkLine = (what: string, r: { all: Ink[] }) => {
  for (const x of r.all) INK.push(`${ENGINE} ${TAG} ${what} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
}

async function shot(page: Page, defect: string, name: string, clip?: { x: number; y: number; width: number; height: number }) {
  if (!SHOTS) return
  const dir = path.join(SHOTS, defect)
  fs.mkdirSync(dir, { recursive: true })
  // the clip kept inside the screen (a scene near the foot of the 568 px one)
  const vp = page.viewportSize()!
  const c = clip && { ...clip, y: Math.max(0, Math.min(clip.y, vp.height - Math.min(clip.height, vp.height))) }
  if (c) c.height = Math.min(c.height, vp.height - c.y)
  await page.screenshot({ path: path.join(dir, `${TAG}-${name}.png`), animations: 'disabled', ...(c ? { clip: c } : {}) })
}

/** The page with the Worker's rows answered from data/processed and nothing else leaving it, a place (or none) and goals
 *  seeded; `native`: as the iPhone app, the way qa134-ink.spec.ts runs it (Capacitor's platform «ios», its plugins
 *  answered here), for the settings' adhan section and a goal's reminder, which only the apps have. */
async function app(page: Page, o: { lang: Lang; w: number; at: Time; place?: unknown; goals?: unknown[]; native?: boolean }) {
  await page.setViewportSize({ width: o.w, height: H[o.w as 390 | 320] })
  await page.clock.setFixedTime(new Date(TIMES[o.at]))
  if (o.native) await pastWelcome(page)
  await workerRoutes(page)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(
    ([l, place, goals]) => {
      if (sessionStorage.getItem('pg1-seeded')) return
      sessionStorage.setItem('pg1-seeded', '1')
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false }))
      if (place) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      if ((goals as unknown[]).length) localStorage.setItem('muslim.goals.v1', JSON.stringify(goals))
    },
    [o.lang, o.place === undefined ? RIYADH : o.place, o.goals ?? []] as const,
  )
  if (o.native) await page.addInitScript(() => {
    const answers: Record<string, Record<string, (o: unknown) => unknown>> = {
      AlertSounds: { status: () => ({ ready: {} }), prepare: () => ({ ok: true }), channels: () => ({ ready: {} }), timeSensitive: () => ({ setting: 'disabled' }), diagnose: () => ({ sound: 'enabled' }), voices: () => ({ voices: [] }), preview: () => ({ ok: true }), stopPreview: () => ({}), openSettings: () => ({}) },
      AdhanAlarm: { available: () => ({ supported: true, auth: 'notDetermined', scheduled: 0 }), configure: () => ({ ok: true, scheduled: 0 }), check: () => ({ items: [] }) },
      FajrAlarm: { available: () => ({ supported: false, auth: 'notDetermined', on: false, scheduled: 0 }) },
      GoalReminders: { configure: () => ({}), store: () => ({ scheduled: 0 }), setAlarms: () => ({ ids: [] }), alarmStatus: () => ({ supported: true, auth: 'authorized' }), exactStatus: () => ({ exact: true }) },
      LocalNotifications: { checkPermissions: () => ({ display: 'granted' }), requestPermissions: () => ({ display: 'granted' }), getPending: () => ({ notifications: [] }), cancel: () => ({}), schedule: (o) => ({ notifications: (o as { notifications: { id: number }[] }).notifications.map((n) => ({ id: n.id })) }), checkExactNotificationSetting: () => ({ exact_alarm: 'granted' }) },
      WidgetBridge: { read: () => ({ json: null }), write: () => ({}) },
    }
    const w = window as unknown as Record<string, unknown>
    w.CapacitorCustomPlatform = { name: 'ios', plugins: {} }
    w.Capacitor = {
      PluginHeaders: Object.entries(answers).map(([name, m]) => ({ name, methods: [...Object.keys(m).map((x) => ({ name: x, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }] })),
      nativePromise: async (plugin: string, method: string, options: unknown) => answers[plugin]?.[method]?.(options) ?? {},
      nativeCallback: () => 'cb',
    }
  })
}
async function settle(page: Page, ms = 900) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(ms)
}
/** Whether the build under test carries the polish (its mark on the root). */
const polished = (page: Page) => page.evaluate(() => document.documentElement.dataset.polish === 'g1')

/** What of the page's words shows inside the bar's box: the box shot as it is and with every word of the page (not the
 *  bar's) made transparent; the largest and the 99th percentile of the per-pixel difference (sum of RGB, 0–765). */
async function behindBar(page: Page) {
  const nav = page.locator('nav.v2-nav')
  const bb = await nav.boundingBox()
  if (!bb) return null
  const clip = { x: Math.max(0, Math.floor(bb.x)), y: Math.floor(bb.y), width: Math.ceil(bb.width), height: Math.ceil(bb.height) }
  const a = await page.screenshot({ clip, animations: 'disabled' })
  const tag = await page.addStyleTag({ content: '#main, #main * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important }' })
  const b = await page.screenshot({ clip, animations: 'disabled' })
  await tag.evaluate((x) => x.remove())
  return page.evaluate(
    async ([a, b]) => {
      const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
      const [ia, ib] = await Promise.all([load(a), load(b)])
      const px = (im: HTMLImageElement) => {
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d')!
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const da = px(ia)
      const db = px(ib)
      const d: number[] = []
      for (let i = 0; i < da.length; i += 4) d.push(Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]))
      d.sort((x, y) => x - y)
      return { max: d[d.length - 1], p99: d[Math.floor(d.length * 0.99)] }
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`] as const,
  )
}
/** Scrolls the page's scroller to a share of its length and waits for the bar to come back (bar-hide.ts: 1 s idle). */
async function scrollTo(page: Page, share: number) {
  await page.evaluate((s) => {
    const m = document.querySelector<HTMLElement>('#main')
    if (m) m.scrollTop = s * (m.scrollHeight - m.clientHeight)
  }, share)
  await page.waitForTimeout(1300)
}

/** The controls the audit names (G1 #2): the text buttons and the dhikr's source line. */
const NAMED = '.text-link, .dhikr-virtue .src a, .adhkar-times .src a, .dhikr-hisn .src a, .dhikr-wording a'
/** The page's underlines with the polish and, for a moment, without its mark (the same page, the base sheets alone):
 *  `named` the named controls still underlined, `lost` any other element the polish took the line from, `kept` the
 *  other underlines the polish left (a source's reference, a citation). */
const underlined = (page: Page) =>
  page.evaluate((named) => {
    const html = document.documentElement
    const lined = () =>
      new Set([...document.querySelectorAll<HTMLElement>('body *')].filter((el) => getComputedStyle(el).textDecorationLine.includes('underline') && !!el.textContent?.trim() && el.getClientRects().length > 0))
    const name = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}: ${(el.textContent ?? '').trim().slice(0, 30)}`
    const now = lined()
    const mark = html.dataset.polish
    delete html.dataset.polish
    const base = lined()
    if (mark) html.dataset.polish = mark
    return {
      named: [...now].filter((el) => el.matches(named)).map(name),
      lost: [...base].filter((el) => !el.matches(named) && !now.has(el)).map(name),
      kept: [...now].filter((el) => !el.matches(named)).map(name),
    }
  }, NAMED)
/** Every element painted green (#2f6b57 or its 9 % tint, the tokens' green) outside the grade's badges. */
/** Every element painted green outside the hadith's grade, inside `within` (the settings' dialog over the locked home). */
const greens = (page: Page, within = 'body') =>
  page.evaluate((root) => {
    const isGreen = (v: string) => /rgba?\(47, 107, 87|rgba?\(210, 236, 224/.test(v)
    const out: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>(`${root} *`)) {
      if (el.closest('.grade-badge, .dt-grade, .tool-badge, .tool-badge-tr, .ss-grade, .lp-badge')) continue
      // the home's own page (locked), also drawn in the settings' «صمّم صفحتك» previews: its library tile's glow stays
      if (el.matches('.tile-glow')) continue
      if (el.getClientRects().length === 0) continue
      const cs = getComputedStyle(el)
      const hit = [cs.color, cs.backgroundColor, cs.borderTopColor, cs.backgroundImage].some(isGreen) && (isGreen(cs.color) ? !!el.textContent?.trim() : true)
      if (hit) out.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`)
    }
    return out
  }, within)

for (const w of WIDTHS)
  for (const lang of LANGS) {
    test.describe(`G1 ${lang} ${w}`, () => {
      // ── 1 · the bar ──
      for (const at of ['day', 'night'] as Time[])
        test(`1 the bar covers no text (${at})`, async ({ page }) => {
          await app(page, { lang, w, at, place: null })
          await page.goto(`/?lang=${lang}`)
          await page.locator('nav.v2-nav').waitFor()
          await settle(page, 1500)
          const home = await behindBar(page)
          await shot(page, 'd1-bar', `home-${lang}-${w}-${at}`)
          // the locked home: the polish takes no underline from it (G1 review)
          const homeLines = await underlined(page)
          INK.push(`${ENGINE} ${TAG} home-lines ${lang} ${w} ${at}: named ${homeLines.named.length}, lost ${homeLines.lost.length}, kept ${homeLines.kept.length} [${homeLines.kept.slice(0, 3).join(' | ')}]`)
          if (POLISH) expect(homeLines.lost, 'the home’s underlines kept').toEqual([])
          await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
          await page.locator('main .tool-card').first().waitFor()
          await settle(page)
          await scrollTo(page, 0.35)
          const mid = await behindBar(page)
          await shot(page, 'd1-bar', `adhkar-mid-${lang}-${w}-${at}`)
          await scrollTo(page, 1)
          await shot(page, 'd1-bar', `adhkar-end-${lang}-${w}-${at}`)
          const end = await page.evaluate(() => {
            const m = document.querySelector<HTMLElement>('#main')!
            const kids = [...m.children].filter((k) => k.getClientRects().length && (k as HTMLElement).offsetHeight > 0)
            const last = kids[kids.length - 1].getBoundingClientRect().bottom
            const nav = document.querySelector('nav.v2-nav')!.getBoundingClientRect().top
            return { last, nav }
          })
          INK.push(`${ENGINE} ${TAG} bar ${lang} ${w} ${at}: home behind-bar max/p99 ${home?.max}/${home?.p99}; adhkar mid ${mid?.max}/${mid?.p99}; end last ${end.last.toFixed(1)} bar top ${end.nav.toFixed(1)}`)
          expect(end.last, 'the last element wholly over the bar').toBeLessThanOrEqual(end.nav)
          if (POLISH) {
            expect(await polished(page)).toBe(true)
            expect(home!.p99, 'no word of the page inside the bar (home)').toBeLessThanOrEqual(12)
            expect(mid!.p99, 'no word of the page inside the bar (adhkar)').toBeLessThanOrEqual(12)
            expect(end.nav - end.last, 'the 24 px under the last element').toBeGreaterThanOrEqual(23)
          } else expect(await polished(page)).toBe(false)
        })

      // ── 2 · the dhikr's source line; 5 · the grade stays green, nothing else is ──
      test('2 5 the adhkar: source line, grade', async ({ page }) => {
        await app(page, { lang, w, at: 'day' })
        await page.goto(`/today/adhkar?lang=${lang}&part=morning`)
        await page.locator('main .tool-card').first().waitFor()
        await settle(page)
        const SRC = '.dhikr-virtue .src a, .dhikr-hisn .src a, .dhikr-wording a, .adhkar-times .src a'
        // the first one a finger can reach (not inside a folded part): the point at its middle is the link itself
        const at = await page.evaluate((sel) => {
          const all = [...document.querySelectorAll<HTMLElement>(sel)]
          for (let i = 0; i < all.length; i++) {
            all[i].scrollIntoView({ block: 'center' })
            const r = all[i].getBoundingClientRect()
            const hit = r.width > 0 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            if (hit && all[i].contains(hit)) return i
          }
          return -1
        }, SRC)
        const src = page.locator(SRC).nth(Math.max(0, at))
        if (at >= 0) {
          // centred twice: the cards above it still take their height (their hadiths come in) after the first
          await src.evaluate((x) => x.scrollIntoView({ block: 'center' }))
          await page.waitForTimeout(1300)
          await src.evaluate((x) => x.scrollIntoView({ block: 'center' }))
          await page.waitForTimeout(1300)
          const bb = (await src.boundingBox())!
          await shot(page, 'd2-links', `source-${lang}-${w}`, { x: 0, y: Math.max(0, bb.y - 110), width: w, height: 220 })
          // the chevron points onward in the reading's direction: ‹ in Arabic and Urdu, › in English (flipped)
          const chev = await src.evaluate((a) => ({ t: getComputedStyle(a, '::after').transform, dir: getComputedStyle(a).direction, html: document.documentElement.dir }))
          INK.push(`${ENGINE} ${TAG} source-chevron ${lang} ${w}: ${JSON.stringify(chev)}`)
          if (POLISH) expect(chev.t === 'none' ? 'rtl' : 'ltr', 'the chevron onward').toBe(chev.dir)
        }
        const links = await underlined(page)
        const green = await greens(page)
        INK.push(`${ENGINE} ${TAG} adhkar ${lang} ${w}: named underlined ${links.named.length}, lost ${links.lost.length}, kept ${links.kept.length} [${links.kept.slice(0, 3).join(' | ')}], green ${green.length} [${green.slice(0, 4).join(' | ')}]`)
        if (POLISH) {
          expect(links.named, 'no line under the named controls').toEqual([])
          expect(links.lost, 'every other underline kept').toEqual([])
          expect(green, 'no green outside the grade').toEqual([])
          expect(await page.locator('.tool-badge').first().evaluate((x) => getComputedStyle(x).color), 'the grade keeps its green').toBe('rgb(47, 107, 87)')
        }
      })

      // ── 2 · «استمع», «جرّب الأذان الآن»; 3 · the days; 5 · green; 7 · the sheet's band (the settings and «أهدافي», as the app) ──
      test('2 3 5 7 settings and goals: links, days, green, band', async ({ page }) => {
        test.setTimeout(120_000)
        const d = '2026-12-13'
        const goals = [
          { id: 'pg1', title: lang === 'en' ? 'Read a juz' : 'قراءة جزء', createdAt: '2026-12-01', doneDays: ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-08', '2026-12-10', '2026-12-12'], target: 30, reminder: { on: true, times: ['10:00'], repeat: 'weekdays', weekdays: [5], start: d, span: { kind: 'none' }, style: 'notification', sound: 'calm', message: '', slot: 0 } },
        ]
        await app(page, { lang, w, at: 'day', goals, native: true })
        // «أهدافي»: the progress bar, then the reminder's days
        await page.goto(`/today/goals?lang=${lang}`)
        const card = page.locator('.dt-goal').first()
        await card.waitFor()
        await settle(page)
        await shot(page, 'd5-green', `goal-${lang}-${w}`, { x: 0, y: Math.max(0, ((await card.boundingBox())?.y ?? 0) - 8), width: w, height: 200 })
        const greenGoals = await greens(page)
        const linksGoals = await underlined(page)
        await page.getByTestId('goal-remind').first().click()
        const sheet = page.getByTestId('goal-reminder')
        await expect(sheet).toBeVisible()
        const days = sheet.locator('.gr-days .dt-chip')
        await expect(days).toHaveCount(7)
        await days.first().evaluate((x) => x.scrollIntoView({ block: 'center' }))
        await settle(page, 600)
        const row = (await sheet.locator('.gr-days').boundingBox())!
        const top = Math.max(0, row.y - 70)
        await shot(page, 'd3-days', `days-${lang}-${w}`, { x: 0, y: top, width: w, height: Math.min(H[w] - top, row.height + 140) })
        const fitSeen = await sheet.locator('.gr-days').evaluate((row) => {
          const chips = [...row.querySelectorAll<HTMLElement>('.dt-chip')]
          const range = document.createRange()
          const ws = chips.map((c) => {
            range.selectNodeContents(c)
            return +range.getBoundingClientRect().width.toFixed(1)
          })
          return { fs: getComputedStyle(chips[0]).fontSize, v: row.style.getPropertyValue('--pg1-day-fs'), two: row.classList.contains('pg1-two-rows'), rw: row.clientWidth, gap: getComputedStyle(row).columnGap, ws, kids: chips[0].childNodes.length }
        })
        INK.push(`${ENGINE} ${TAG} days-fit ${lang} ${w}: ${JSON.stringify(fitSeen)}`)
        const geo = await days.evaluateAll((els) => els.map((e) => ({ ...e.getBoundingClientRect().toJSON(), on: e.getAttribute('aria-pressed') === 'true', bg: getComputedStyle(e).backgroundColor, sw: e.scrollWidth, cw: e.clientWidth })))
        const ink = await inkCentred(page, days, 'both')
        inkLine(`days ${lang} ${w}`, ink)
        // the sheet's band, both corners zoomed
        const dlg = page.locator('dialog.sheet[open]').last()
        await dlg.locator('.sheet-body').evaluate((x) => x.scrollTo(0, 0))
        await page.waitForTimeout(300)
        const db = (await dlg.boundingBox())!
        await shot(page, 'd7-band', `corner-start-${lang}-${w}`, { x: db.x, y: db.y, width: 72, height: 40 })
        await shot(page, 'd7-band', `corner-end-${lang}-${w}`, { x: db.x + db.width - 72, y: db.y, width: 72, height: 40 })
        await shot(page, 'd7-band', `top-${lang}-${w}`, { x: db.x, y: db.y, width: db.width, height: 64 })
        const band = await dlg.locator('.tashjir').boundingBox()
        await page.keyboard.press('Escape')
        // the settings: «استمع» and «جرّب الأذان الآن»
        await page.goto(`/?lang=${lang}`)
        await openSettings(page)
        const set = page.getByTestId('adhan-settings')
        await expect(set).toBeVisible()
        await settle(page, 600)
        const tryIt = set.getByTestId('adhan-try')
        if (await tryIt.count()) {
          await tryIt.evaluate((x) => x.scrollIntoView({ block: 'center' }))
          await settle(page, 600)
          const tb = (await tryIt.boundingBox())!
          await shot(page, 'd2-links', `try-${lang}-${w}`, { x: 0, y: Math.max(0, tb.y - 60), width: w, height: 120 })
          inkLine(`try ${lang} ${w}`, await inkCentred(page, tryIt, 'y'))
        }
        const listen = page.locator('dialog[open] .sound-listen').first()
        if (await listen.count()) {
          await listen.evaluate((x) => x.scrollIntoView({ block: 'center' }))
          await settle(page, 600)
          const lb = (await listen.boundingBox())!
          await shot(page, 'd2-links', `listen-${lang}-${w}`, { x: 0, y: Math.max(0, lb.y - 70), width: w, height: 140 })
          // the first row's: the same button down the list (WebKit measures each slowly)
          inkLine(`listen ${lang} ${w}`, await inkCentred(page, listen, 'y'))
        }
        const linksSettings = await underlined(page)
        const greenSettings = await greens(page, 'dialog[open]')
        INK.push(`${ENGINE} ${TAG} settings+goals ${lang} ${w}: named underlined ${linksGoals.named.length + linksSettings.named.length}, lost ${linksGoals.lost.length + linksSettings.lost.length}, kept ${linksGoals.kept.length + linksSettings.kept.length} [${[...linksGoals.kept, ...linksSettings.kept].slice(0, 3).join(' | ')}]; green goals ${greenGoals.length} [${greenGoals.slice(0, 3).join(' | ')}], settings ${greenSettings.length}; days ${geo.map((g) => Math.round(g.top)).join(',')} w ${geo.map((g) => g.width.toFixed(1)).join(',')}; band ${band ? `${(band.x - db.x).toFixed(1)}..${(db.x + db.width - band.x - band.width).toFixed(1)}` : 'none'}`)
        if (POLISH) {
          expect([...linksGoals.named, ...linksSettings.named], 'no line under the named controls').toEqual([])
          expect([...linksGoals.lost, ...linksSettings.lost], 'every other underline kept').toEqual([])
          // a source's reference keeps its line with the switch on: the settings' credit to the weather source
          expect(linksSettings.kept.length, 'a source reference still underlined').toBeGreaterThan(0)
          expect([...greenGoals, ...greenSettings], 'no green outside the grade').toEqual([])
          // seven in one row, of one width, none cut; the chosen filled with lapis, the others not
          // one row; Urdu at 320 alone has a name («جمعرات») too long for a seventh of the row at 11 px: there the
          // fallback, two even rows of four (reported as not met, for Talal's vote)
          expect(new Set(geo.map((g) => Math.round(g.top))).size, 'one row').toBe(lang === 'ur' && w === 320 ? 2 : 1)
          expect(Math.max(...geo.map((g) => g.width)) - Math.min(...geo.map((g) => g.width)), 'one width').toBeLessThanOrEqual(1)
          for (const g of geo) expect(g.sw, 'the day’s name whole').toBeLessThanOrEqual(g.cw + 1)
          for (const g of geo) expect(g.bg).toBe(g.on ? 'rgb(30, 58, 107)' : 'rgba(0, 0, 0, 0)')
          expect(geo.filter((g) => g.on)).toHaveLength(1)
          expect(ink.bad, 'the days centred by their ink').toEqual([])
          // the band begins after the 28 px corners
          expect(band!.x - db.x).toBeGreaterThanOrEqual(28)
          expect(db.x + db.width - (band!.x + band!.width)).toBeGreaterThanOrEqual(28)
        }
      })

      // ── 4 · the place's name ──
      test('4 the place in the interface’s language', async ({ page }) => {
        test.skip(lang === 'en', 'the place line in Arabic script')
        await app(page, { lang, w, at: 'day', place: TAIF })
        await page.goto(`/today/times?lang=${lang}`)
        const line = page.locator('.dt-place-btn').first()
        await line.waitFor()
        await settle(page, 1500)
        const text = (await line.innerText()).trim()
        await shot(page, 'd4-place', `times-${lang}-${w}`, { x: 0, y: 0, width: w, height: 170 })
        INK.push(`${ENGINE} ${TAG} place ${lang} ${w}: «${text.replace(/\s+/g, ' ')}»`)
        if (POLISH) expect(text, 'no Latin letter in the place’s name').not.toMatch(/[A-Za-z]/)
      })

      // ── 6 · one header row ──
      test('6 one header row on the tools', async ({ page }) => {
        await app(page, { lang, w, at: 'day' })
        for (const tool of ['adhkar', 'tasbih', 'names'] as const) {
          await page.goto(`/today/${tool}?lang=${lang}${tool === 'adhkar' ? '&part=morning' : ''}`)
          await page.locator('main#main').waitFor()
          await settle(page, 1200)
          await shot(page, 'd6-header', `${tool}-${lang}-${w}`, { x: 0, y: 0, width: w, height: 180 })
          if (!POLISH) continue
          await expect(page.locator('header.topbar')).toHaveCount(0)
          const head = page.getByTestId('polish-head')
          await expect(head).toBeVisible()
          const hb = (await head.boundingBox())!
          expect(hb.height, `${tool}: 52 px or less over the status bar`).toBeLessThanOrEqual(52.5)
          for (const part of ['.ph-back', '.ph-title', '.v2-lang-pill', '.ph-end .v2-icon-btn']) {
            const b = (await head.locator(part).boundingBox())!
            expect(b.y, `${tool} ${part} in the row`).toBeGreaterThanOrEqual(hb.y - 0.5)
            expect(b.y + b.height, `${tool} ${part} in the row`).toBeLessThanOrEqual(hb.y + hb.height + 0.5)
          }
          const r1 = await inkCentred(page, head.locator('.v2-lang-pill'), 'both')
          inkLine(`header-lang ${tool} ${lang} ${w}`, r1)
          expect(r1.bad, `${tool}: the language button by its ink`).toEqual([])
        }
      })
    })
  }

// ── 8 · 9 · the home's sky (locked): shots of two alternatives each, made in the browser, nothing in the code ──
const SKY_ALT: Record<string, string> = {
  // 8a: the labels in one colour, no outline, a very soft shadow of the sky's own dark (or light) under them
  '8a': `for (const t of document.querySelectorAll('[data-testid=mihrab-sunpath] text')) {
    const halo = t.getAttribute('stroke') || 'rgba(0,0,0,.5)'
    const m = halo.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/)
    t.removeAttribute('stroke'); t.removeAttribute('stroke-width'); t.removeAttribute('paint-order')
    t.style.filter = m ? 'drop-shadow(0 0.5px 1.2px rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',.55))' : ''
  }`,
  // 8b: the labels in one colour, no outline, on a small half-clear panel of the sky's dark (or light)
  '8b': `for (const t of document.querySelectorAll('[data-testid=mihrab-sunpath] text')) {
    const halo = t.getAttribute('stroke') || 'rgba(0,0,0,.5)'
    const m = halo.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/)
    t.removeAttribute('stroke'); t.removeAttribute('stroke-width'); t.removeAttribute('paint-order')
    const b = t.getBBox(); const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    r.setAttribute('x', String(b.x - 6)); r.setAttribute('y', String(b.y - 2)); r.setAttribute('width', String(b.width + 12)); r.setAttribute('height', String(b.height + 4))
    r.setAttribute('rx', String((b.height + 4) / 2)); r.setAttribute('fill', m ? 'rgba(' + m[1] + ',' + m[2] + ',' + m[3] + ',.42)' : 'rgba(0,0,0,.3)')
    t.parentNode.insertBefore(r, t)
  }`,
  // 9a: the three ridges in layers: each fades into the haze toward its foot (air between them), and a band of mist
  //     over the two nearer ones; the far one the palest
  '9a': `const svg = [...document.querySelectorAll('.mh-sky svg.mh-abs')].pop(); const paths = svg.querySelectorAll('path');
    const defs = svg.querySelector('defs'); const ns = 'http://www.w3.org/2000/svg'; const haze = svg.querySelector('rect').getAttribute('fill');
    const hz = [...defs.querySelectorAll('linearGradient')].pop().querySelector('stop').getAttribute('stop-color');
    paths.forEach((p, i) => {
      const base = defs.querySelectorAll('linearGradient')[i].querySelectorAll('stop')[1].getAttribute('stop-color');
      const g = document.createElementNS(ns, 'linearGradient'); g.id = 'pg9a' + i; g.setAttribute('x1', '0'); g.setAttribute('y1', '0'); g.setAttribute('x2', '0'); g.setAttribute('y2', '1');
      const s1 = document.createElementNS(ns, 'stop'); s1.setAttribute('offset', '0'); s1.setAttribute('stop-color', base);
      const s2 = document.createElementNS(ns, 'stop'); s2.setAttribute('offset', i === 0 ? '.55' : '.7'); s2.setAttribute('stop-color', hz); s2.setAttribute('stop-opacity', i === 0 ? '.9' : '.65');
      g.append(s1, s2); defs.append(g); p.setAttribute('fill', 'url(#pg9a' + i + ')'); p.setAttribute('opacity', ['.55', '.75', '.9'][i] || '.8');
      if (i > 0) { const b = p.getBBox(); const mist = document.createElementNS(ns, 'rect'); const mg = document.createElementNS(ns, 'linearGradient'); mg.id = 'pg9m' + i; mg.setAttribute('x1', '0'); mg.setAttribute('y1', '0'); mg.setAttribute('x2', '0'); mg.setAttribute('y2', '1');
        const a = document.createElementNS(ns, 'stop'); a.setAttribute('offset', '0'); a.setAttribute('stop-color', hz); a.setAttribute('stop-opacity', '0');
        const c = document.createElementNS(ns, 'stop'); c.setAttribute('offset', '.6'); c.setAttribute('stop-color', hz); c.setAttribute('stop-opacity', '.38');
        const e = document.createElementNS(ns, 'stop'); e.setAttribute('offset', '1'); e.setAttribute('stop-color', hz); e.setAttribute('stop-opacity', '0');
        mg.append(a, c, e); defs.append(mg); mist.setAttribute('x', '0'); mist.setAttribute('y', String(b.y - 18)); mist.setAttribute('width', '430'); mist.setAttribute('height', '34'); mist.setAttribute('fill', 'url(#pg9m' + i + ')'); p.parentNode.insertBefore(mist, p) }
    })`,
  // 9b: no mountains: the sky goes down into the haze and the paper
  '9b': `const svg = [...document.querySelectorAll('.mh-sky svg.mh-abs')].pop(); svg.querySelectorAll('path').forEach((p) => p.setAttribute('display', 'none'))`,
}
for (const w of WIDTHS)
  for (const lang of LANGS)
    for (const at of ['day', 'night'] as Time[])
      test(`8 9 the home's sky, shots of the alternatives (${lang} ${w} ${at})`, async ({ page }) => {
        test.skip(!SHOTS || TAG !== 'before', 'shots only, from the default build (the home is the same in both)')
        await app(page, { lang, w, at })
        const open = async () => {
          await page.goto(`/?lang=${lang}`)
          await page.getByTestId('mihrab-sunpath').waitFor()
          await settle(page, 1800)
        }
        await open()
        const sky = (await page.locator('.mh-sky').first().boundingBox())!
        const clip = { x: 0, y: Math.max(0, sky.y), width: w, height: Math.min(sky.height, H[w] - Math.max(0, sky.y)) }
        await shot(page, 'd8-labels', `now-${lang}-${w}-${at}`, clip)
        await shot(page, 'd9-mountains', `now-${lang}-${w}-${at}`, clip)
        for (const k of ['8a', '8b', '9a', '9b']) {
          await open()
          await page.evaluate((code) => new Function(code)(), SKY_ALT[k])
          await page.waitForTimeout(150)
          await shot(page, k.startsWith('8') ? 'd8-labels' : 'd9-mountains', `${k}-${lang}-${w}-${at}`, clip)
        }
      })
