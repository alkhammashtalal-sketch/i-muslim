// «القرّاء» and «التنزيلات» in the premium design (relay/w1/topics/reciters-premium.md B22, with its addendum 03:05;
// web/src/v2/polish/reciters), on a build with VITE_POLISH_RECITERS=on, in Chrome at the iPhone 17 Pro Max's and the
// SE's sizes (Playwright, not the simulator: so named in the shots, «ليس محاكي»), by day (14:00) and by night (22:00),
// on the web (the browser's Cache API holds the files), with mp3quran answered here by a silent file and the browser's
// connection type faked (navigator.connection):
//   1 «القرّاء»: «قارئك الآن» with his photo on the waves, the Fatiha sample (his own recording, from his server), the
//     whole-Quran box and «من سورة إلى سورة», the rows with «منزّلة N», ▷, the star and the chosen mark; ink; AA;
//   2 «التنزيلات»: the total's ring, «حسب القارئ» opened with its suras, delete one reciter with the confirmation;
//     the empty card with its painting whole and its two buttons, then the Wi-Fi switch;
//   3 offline: the sample and the download disabled, with t.failed;
//   4 mobile data, the switch on: the confirmation's note, the queue waits and goes on by itself on Wi-Fi; the switch
//     off: the warning as it was, the queue runs on mobile data;
//   5 pause and resume after the app was closed: a queue that waited for Wi-Fi goes on; one paused by hand stays paused;
//   6 widths 320 and 390 in ar, en and ur: nothing wider than the screen, «منزّلة N» on its line at 390.
// SHOTS=<dir> saves each scene; the ink and contrast measures go to <dir>/ink.txt.
//   cd web && VITE_POLISH_RECITERS=on npx vite build --mode native --outDir <on> && npx vite preview --mode native --outDir <on> --port 5422
//   BASE_URL=http://localhost:5422 SHOTS=<dir> npx playwright test e2e/reciters-premium-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { inkCentred, type Ink } from './helpers/ink'
import { fakeRecitation } from './helpers/fake-recitation'
import { RECITERS_PREMIUM_TEXT } from '../src/v2/polish/reciters/strings-reciters-premium'
import { DOWNLOADS } from '../src/quran/download-strings'
import { ORNATE } from '../playwright.config'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(300_000)

const SHOTS = process.env.SHOTS ?? ''
type Device = { key: string; w: number; h: number; safe: number; bottom: number }
const DEVICES: Device[] = [
  { key: 'iphone-17-pro-max', w: 440, h: 956, safe: 62, bottom: 34 },
  { key: 'iphone-se', w: 375, h: 667, safe: 20, bottom: 0 },
]
const TIMES = { day: '2026-12-15T14:00:00+03:00', night: '2026-12-15T22:00:00+03:00' } as const
const PLACE = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
// al-Sudais (54, with a licensed photo) has two suras on the device but not the Fatiha (his sample comes from his
// server), al-Afasy (123) has the Fatiha (his sample plays from the device) and Ya-Sin
const SOME = { '54': { '2': 68_200_000, '3': 38_100_000 }, '123': { '1': 812_000, '36': 6_900_000 } }
const SILENCE = fs.readFileSync(path.resolve(import.meta.dirname, 'fixtures/silence-8s.mp3')).toString('base64')
const SERVER: Record<string, string> = { '54': 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/', '123': 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/' }

const INK: string[] = []
test.afterAll(() => {
  if (!SHOTS || !INK.length) return
  fs.mkdirSync(SHOTS, { recursive: true })
  fs.appendFileSync(path.join(SHOTS, 'ink.txt'), `${INK.join('\n')}\n`)
})

type Seed = { reciter?: number; index?: Record<string, Record<string, number>> | null; conn?: 'wifi' | 'cellular'; wifiOff?: boolean }
async function open(page: Page, d: { w: number; h: number; safe: number; bottom: number }, lang: string, at: keyof typeof TIMES, url: string, seed: Seed = {}) {
  await page.setViewportSize({ width: d.w, height: d.h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: d.safe, bottom: d.bottom, left: 0, right: 0 } } as never)
  await page.clock.setFixedTime(new Date(TIMES[at]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1|cdn\.mp3quran\.net)/, (r) => r.abort())
  const store: Record<string, string> = {
    'muslim.welcome.v1': '1',
    'imuslim.settings.v1': JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }),
    'muslim.place.v1': JSON.stringify(PLACE),
    'imuslim.reciter.v1': String(seed.reciter ?? 54),
  }
  if (seed.index !== null) store['imuslim.downloads.v1'] = JSON.stringify(seed.index ?? SOME)
  if (seed.wifiOff) store['imuslim.downloads.wifiOnly.v1'] = JSON.stringify({ on: false, wait: null })
  await page.addInitScript(
    ([s, conn]) => {
      if (!sessionStorage.getItem('rp-seeded')) {
        sessionStorage.setItem('rp-seeded', '1')
        sessionStorage.setItem('fake-conn', conn)
        for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v)
      }
      // the browser's connection, as a phone's: wifi or cellular, with its change event
      const target = new EventTarget()
      let type = sessionStorage.getItem('fake-conn') ?? 'wifi'
      Object.defineProperty(target, 'type', { get: () => type })
      Object.defineProperty(Navigator.prototype, 'connection', { get: () => target, configurable: true })
      ;(window as unknown as { __conn: (x: string) => void }).__conn = (x: string) => {
        type = x
        sessionStorage.setItem('fake-conn', x)
        target.dispatchEvent(new Event('change'))
      }
    },
    [store, seed.conn ?? 'wifi'] as const,
  )
  // the files themselves in the browser's cache, as a download leaves them (a missing file is dropped from the list)
  const index = seed.index === null ? {} : (seed.index ?? SOME)
  if (Object.keys(index).length) {
    await page.goto('/robots.txt')
    await page.evaluate(
      async ([index, server, b64]) => {
        const body = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
        const c = await caches.open('imuslim-recitations-v1')
        for (const [read, suras] of Object.entries(index))
          for (const s of Object.keys(suras)) await c.put(`${server[read]}${s.padStart(3, '0')}.mp3`, new Response(body, { headers: { 'content-type': 'audio/mpeg' } }))
      },
      [index, SERVER, SILENCE] as const,
    )
  }
  await page.goto(url)
  const root = page.getByTestId(url.endsWith('downloads') ? 'downloads-premium' : 'reciters-premium')
  await expect(root).toBeVisible({ timeout: 90_000 })
  await expect(root).toHaveAttribute('data-light', at === 'night' ? 'night' : /^(?!night)/)
  await settle(page)
}
const setConn = (page: Page, x: 'wifi' | 'cellular') => page.evaluate((x) => (window as unknown as { __conn: (x: string) => void }).__conn(x), x)
async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => Promise.all([...document.images].filter((i) => !i.complete).map((i) => new Promise((ok) => (i.onload = i.onerror = ok)))))
  await page.waitForTimeout(700)
}
async function ink(page: Page, name: string, sel: string, axes: 'y' | 'both') {
  if (!(await page.locator(sel).count())) return []
  const r = await inkCentred(page, page.locator(sel), axes)
  for (const x of r.all as Ink[])
    INK.push(`${name} ${sel} «${x.label}» above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} start/end ${x.start.toFixed(2)}/${x.end.toFixed(2)} h ${x.h}${x.off ? ' OFF' : ''}`)
  return r.bad
}
async function inkAll(page: Page, tag: string) {
  const out: string[] = []
  // the framed words, and the icon buttons (▷, the star, the chosen mark, a sura's delete) in the first rows of each list
  const ICONS = ['.rcp-pv', '.rd-star', '.rcp-ck.is-on', '.rcp-del'].map((x) => `.rcp-card > :nth-child(-n+4) ${x}`)
  for (const sel of ['.rcp-smp', '.rcp .rd-chip', '.rcp-snum', '.rcp-pz', '.rcp .dl-actions > button', '.rcp .dl-range-open', '.rcp-btn', '.rcp-danger', '.ph-back', ...ICONS])
    out.push(...(await ink(page, tag, sel, 'both')))
  return out
}
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}-ليس-محاكي-playwright.png`) })
}
const toView = (page: Page, testId: string) => page.getByTestId(testId).first().evaluate((x) => x.scrollIntoView({ block: 'center' }))

/** WCAG contrast measured on the screen: the element shot with its text and with its text made transparent; the
 *  pixels that change are its ink, and the ground under each of them (the shot with the text hidden) is set against the
 *  computed colour of the text. The figure is the 5th percentile of those pixels (the glyphs' own ground, not one
 *  stray pixel of a frame's edge). */
async function contrastHidden(page: Page, loc: Locator) {
  const f = loc.first()
  await f.evaluate((x) => x.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(80)
  const bb = (await f.boundingBox())!
  const clip = { x: Math.floor(bb.x), y: Math.floor(bb.y), width: Math.ceil(bb.width), height: Math.ceil(bb.height) }
  const color = await f.evaluate((x) => getComputedStyle(x).color)
  const a = await page.screenshot({ clip, animations: 'disabled' })
  await f.evaluate((x) => x.setAttribute('data-ink-off', ''))
  const tag = await page.addStyleTag({ content: '[data-ink-off], [data-ink-off] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important } [data-ink-off] svg { visibility: hidden !important }' })
  const b = await page.screenshot({ clip, animations: 'disabled' })
  await tag.evaluate((x) => x.remove())
  await f.evaluate((x) => x.removeAttribute('data-ink-off'))
  return page.evaluate(
    async ([a, b, color]) => {
      const load = (src: string) => new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src }))
      const px = (im: HTMLImageElement) => {
        const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
        const g = c.getContext('2d')!
        g.drawImage(im, 0, 0)
        return g.getImageData(0, 0, c.width, c.height).data
      }
      const [da, db] = (await Promise.all([load(a), load(b)])).map(px)
      const lum = (r: number, g: number, bl: number) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(bl)
      }
      const [r, g, bl] = color.match(/[\d.]+/g)!.map(Number)
      const lt = lum(r, g, bl)
      let max = 0
      const diff: number[] = []
      for (let i = 0; i < da.length; i += 4) {
        const v = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2])
        diff.push(v)
        max = Math.max(max, v)
      }
      const th = Math.max(60, max / 3)
      const cs: number[] = []
      diff.forEach((v, k) => {
        if (v <= th) return
        const lg = lum(db[k * 4], db[k * 4 + 1], db[k * 4 + 2])
        cs.push((Math.max(lt, lg) + 0.05) / (Math.min(lt, lg) + 0.05))
      })
      cs.sort((x, y) => x - y)
      return cs.length ? cs[Math.floor(cs.length * 0.05)] : 21
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`, color] as const,
  )
}
async function aa(page: Page, tag: string, sels: string[]) {
  const low: string[] = []
  for (const sel of sels) {
    const loc = page.locator(sel)
    if (!(await loc.count()) || !(await loc.first().isVisible())) continue
    const c = await contrastHidden(page, loc)
    INK.push(`${tag} contrast ${sel} ${c.toFixed(2)}`)
    if (c < 4.5) low.push(`${sel} ${c.toFixed(2)}`)
  }
  expect(low, `${tag}: AA, measured with the text hidden`).toEqual([])
}

/** The header clear of the clock and the island. */
async function clearOfTop(page: Page, d: { safe: number }) {
  const title = await page.locator('.ph-title, [data-testid="painted-header"] h1').first().boundingBox()
  expect(title!.y, 'the title under the status bar').toBeGreaterThanOrEqual(d.safe)
  const back = await page.locator('.ph-back').first().boundingBox()
  expect(back!.y, 'the back button under the status bar').toBeGreaterThanOrEqual(d.safe)
}
/** Every text at least 13 px; every target at least 44. */
async function sizes(page: Page) {
  const small = await page.locator('.pe-main').evaluate((main) => {
    const out: string[] = []
    for (const el of main.querySelectorAll<HTMLElement>('*')) {
      if (el.closest('svg') || el.closest('.sr-only') || !el.getClientRects().length) continue
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden') continue
      if (parseFloat(st.fontSize) < 12.99) out.push(`${el.className} ${st.fontSize} «${el.textContent!.trim().slice(0, 20)}»`)
    }
    return out
  })
  expect(small, 'text under 13 px').toEqual([])
  const tiny = await page
    .locator('.rcp-smp, .rcp-pv, .rcp .rd-star, .rcp-pick, .rcp .rd-chip, .rcp-dr, .rcp-del, .rcp-pz, .rcp-act-x, .rcp-sw, .rcp-btn, .rcp-danger, .rcp .dl-actions > button, .rcp .dl-range-open, .ph-back')
    .evaluateAll((els) =>
      els
        .filter((e) => e.getClientRects().length)
        .map((e) => [e.className, e.getBoundingClientRect()] as const)
        .filter(([, r]) => r.height < 43.5 || r.width < 43.5)
        .map(([c, r]) => `${c} ${r.width}×${r.height}`),
    )
  expect(tiny, 'targets under 44').toEqual([])
}
/** Nothing wider than the screen (the chips scroll on their own row). */
async function fits(page: Page) {
  const r = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const wide: string[] = []
    for (const el of document.querySelectorAll<HTMLElement>('.pe-main *')) {
      if (el.closest('svg') || el.closest('.rd-chips') || !el.getClientRects().length) continue
      const b = el.getBoundingClientRect()
      if (b.right > vw + 0.5 || b.left < -0.5) wide.push(`${el.className} ${b.left.toFixed(1)}–${b.right.toFixed(1)}`)
    }
    return wide.slice(0, 12)
  })
  expect(r, 'wider than the screen').toEqual([])
}
/** «منزّلة N» and the riwaya each whole (addendum 03:05 §2): neither truncated, neither past the name's column (so
 *  never under the ▷), and «منزّلة N» on one line wherever the row is 375 or wider. */
async function whole(page: Page) {
  const bad = await page.locator('[data-testid="rcp-row"]').evaluateAll((rows) =>
    rows.flatMap((r) => {
      const col = r.querySelector('.rcp-rt')!.getBoundingClientRect()
      const out: string[] = []
      for (const c of r.querySelectorAll<HTMLElement>('.rcp-sub > *')) {
        const b = c.getBoundingClientRect()
        if (c.scrollWidth > c.clientWidth + 1) out.push(`cut ${c.textContent}`)
        if (b.left < col.left - 0.5 || b.right > col.right + 0.5) out.push(`past the column ${c.textContent}`)
        const lh = parseFloat(getComputedStyle(c).lineHeight)
        if (c.classList.contains('rcp-dl') && document.documentElement.clientWidth >= 375 && b.height > lh * 1.5) out.push(`broken ${c.textContent}`)
      }
      return out
    }),
  )
  expect(bad, '«منزّلة N» and the riwaya whole').toEqual([])
}
async function rangeAsk(page: Page, from: number, to: number) {
  await page.getByTestId('range-open').click()
  await page.getByTestId('range-from').selectOption(String(from))
  await page.getByTestId('range-to').selectOption(String(to))
  await page.getByTestId('range-ask').click()
}
const downloaded = (page: Page, read: number) =>
  page.evaluate((read) => Object.keys((JSON.parse(localStorage.getItem('imuslim.downloads.v1') ?? '{}') as Record<string, Record<string, number>>)[read] ?? {}).map(Number).sort((a, b) => a - b), read)

for (const d of DEVICES)
  for (const lang of ['ar', 'en'] as const)
    for (const at of ['day', 'night'] as const) {
      const tag = `${d.key}-${lang}-${at}`
      const P = RECITERS_PREMIUM_TEXT[lang]
      const t = DOWNLOADS[lang]

      test(`1 «القرّاء» ${tag}: «قارئك الآن», the sample, the whole Quran, the rows`, async ({ page }) => {
        const asked = await fakeRecitation(page)
        await open(page, d, lang, at, '/quran/reciters')
        await clearOfTop(page, d)
        const cur = page.getByTestId('rcp-current')
        await expect(cur.locator('.rd-avatar.is-large img')).toBeVisible()
        await expect(cur.getByText(P.now)).toBeVisible()
        await expect(cur.getByTestId('mushaf-download')).toBeVisible()
        await expect(page.getByTestId('range-open')).toBeVisible()
        await shot(page, `reciters-${tag}-1-top`)
        // the sample: his own recording from his server, the Fatiha
        await page.getByTestId('rcp-sample').click()
        await expect(page.getByTestId('rcp-sample')).toHaveAttribute('aria-pressed', 'true')
        await expect.poll(() => asked.some((u) => /abdulrahman-sudais\/r1\/001\.mp3$/.test(u))).toBe(true)
        await expect(page.getByTestId('rcp-sample')).toHaveText(P.sampleStop)
        // another sample stops the first
        const afasy = page.locator('[data-testid="rcp-row"][data-read="123"]')
        await afasy.getByTestId('rcp-sample-row').click()
        await expect(page.getByTestId('rcp-sample')).toHaveAttribute('aria-pressed', 'false')
        await expect(afasy.getByTestId('rcp-sample-row')).toHaveAttribute('aria-pressed', 'true')
        // his Fatiha is on the device: nothing asked of his server
        expect(asked.some((u) => /mishary-alafasy\/r1\/001\.mp3$/.test(u))).toBe(false)
        await afasy.getByTestId('rcp-sample-row').click()
        await expect(afasy.getByTestId('rcp-sample-row')).toHaveAttribute('aria-pressed', 'false')
        // the rows: «منزّلة N», the star, the chosen mark; nothing removed
        await expect(page.locator('[data-testid="rcp-row"][data-read="54"] [data-testid="rcp-downloaded"]')).toContainText(lang === 'ar' ? '٢' : '2')
        await expect(afasy.getByTestId('rcp-downloaded')).toContainText(lang === 'ar' ? '٢' : '2')
        await expect(afasy.getByTestId('rcp-downloaded')).toBeVisible()
        await expect(page.locator('.rcp-row.is-sel')).toHaveCount(1)
        await expect(page.locator('#reciter-q')).toBeVisible()
        await expect(page.locator('.rcp .rd-chip').first()).toBeVisible()
        await expect(page.locator('.rcp .rd-star').first()).toBeVisible()
        await toView(page, 'rcp-row')
        await settle(page)
        await shot(page, `reciters-${tag}-2-rows`)
        await whole(page)
        // leaving the page stops a sample
        await page.getByTestId('rcp-sample').click()
        await expect(page.getByTestId('rcp-sample')).toHaveAttribute('aria-pressed', 'true')
        await page.locator('.ph-back').click()
        await expect(page.getByTestId('reciters-premium')).toHaveCount(0)
        expect(await page.evaluate(() => [...document.querySelectorAll('audio')].some((a) => !a.paused))).toBe(false)
        await page.goBack().catch(() => undefined)
        await page.goto('/quran/reciters')
        await expect(page.getByTestId('reciters-premium')).toBeVisible()
        await settle(page)
        await sizes(page)
        await fits(page)
        await aa(page, tag, ['.rcp-cur-k', '#rcp-cur-name', '.rcp-cur-w', '.rcp-smp', '.rcp-cur-dl .rd-group-title', '.rcp-cur-dl .rd-row-sub', '.rcp-sgt', '.rcp-row .rd-reciter-name', '.rcp-row .rcp-dl', '.rcp-row .rd-row-sub span[lang]'])
        // (the ink is measured with the Mac's font engine: Linux draws it 1.5–2 px off; here and wherever this file asks it)
        if (process.platform !== 'linux') expect(await inkAll(page, tag), `${tag}: centred by ink`).toEqual([])
      })

      test(`2 «التنزيلات» ${tag}: the total, the active card, the switch, «حسب القارئ», delete a reciter`, async ({ page }) => {
        await open(page, d, lang, at, '/quran/downloads')
        await clearOfTop(page, d)
        await expect(page.getByTestId('rcp-ring')).toBeVisible()
        await expect(page.getByTestId('downloads-total')).toContainText(P.offline)
        await expect(page.getByTestId('rcp-wifi-switch')).toHaveAttribute('aria-checked', 'true')
        await expect(page.getByTestId('rcp-empty')).toHaveCount(0)
        await shot(page, `downloads-${tag}-1-top`)
        await page.getByTestId('downloads-54').click()
        await expect(page.getByTestId('downloads-54')).toHaveAttribute('aria-expanded', 'true')
        await expect(page.getByTestId('downloads-open-54').locator('.rcp-sr')).toHaveCount(2)
        await toView(page, 'downloads-open-54')
        await settle(page)
        await shot(page, `downloads-${tag}-2-opened`)
        await sizes(page)
        await fits(page)
        await aa(page, tag, ['.rcp-ring-v', '.rcp-tot-k', '.rcp-tot-b', '.rcp-tot-i', '.rcp-wf-t', '.rcp-wf .rd-row-sub', '.rcp-sgt', '.rcp-dr .rd-reciter-name', '.rcp-sr .rd-reciter-name', '.rcp-danger'])
        if (process.platform !== 'linux') expect(await inkAll(page, tag), `${tag}: centred by ink`).toEqual([])
        // delete all of his: the same confirmation, then gone
        await page.getByTestId('downloads-ask-delete-54').click()
        await expect(page.getByTestId('downloads-open-54').locator('.dl-confirm')).toBeVisible()
        await expect(page.getByTestId('downloads-delete-54')).toBeVisible()
        await shot(page, `downloads-${tag}-3-confirm`)
        await page.getByTestId('downloads-delete-54').click()
        await expect(page.getByTestId('downloads-54')).toHaveCount(0)
        expect(await downloaded(page, 54)).toEqual([])
        expect(await downloaded(page, 123)).toEqual([1, 36])
        // the other's suras one by one
        await page.getByTestId('downloads-123').click()
        await page.getByTestId('downloads-sura-36').click()
        await expect(page.getByTestId('downloads-sura-36')).toHaveCount(0)
        await page.getByTestId('downloads-sura-1').click()
        await expect(page.getByTestId('rcp-empty')).toBeVisible()
      })

      test(`2b «التنزيلات» empty ${tag}: the painting whole, the two buttons, the switch`, async ({ page }) => {
        await open(page, d, lang, at, '/quran/downloads', { index: null })
        const art = page.getByTestId('rcp-empty-art')
        await expect(art).toBeVisible()
        await expect(page.getByTestId('rcp-empty')).toContainText(P.emptyTitle)
        // the painting whole: its box at 2:1, its pixels all drawn (no crop, no stretch)
        const [w, h, nw, nh, fit] = await art.evaluate((i: HTMLImageElement) => [i.getBoundingClientRect().width, i.getBoundingClientRect().height, i.naturalWidth, i.naturalHeight, getComputedStyle(i).objectFit])
        expect([nw, nh]).toEqual([1500, 750])
        expect(Math.abs(w / h - 2)).toBeLessThan(0.02)
        expect(fit).not.toBe('cover')
        await expect(page.getByTestId('rcp-wifi-switch')).toBeVisible()
        await shot(page, `downloads-${tag}-4-empty`)
        await toView(page, 'rcp-wifi')
        await settle(page)
        await shot(page, `downloads-${tag}-5-empty-switch`)
        await sizes(page)
        await fits(page)
        await aa(page, tag, ['.rcp-emp-t', '.rcp-emp-s', '.rcp-btn', '.rcp-wf-t'])
        if (process.platform !== 'linux') expect(await inkAll(page, tag), `${tag}: centred by ink`).toEqual([])
        // «نزّل المصحف كاملًا» opens the reciters on MushafDownload
        await page.getByTestId('rcp-empty-mushaf').click()
        await expect(page.getByTestId('reciters-premium')).toBeVisible()
        await expect(page.getByTestId('mushaf-download')).toBeInViewport()
      })
    }

test.describe('3–5 the states', () => {
  const d = DEVICES[0]
  for (const lang of ['ar', 'en'] as const) {
    const P = RECITERS_PREMIUM_TEXT[lang]
    const t = DOWNLOADS[lang]

    test(`3 offline ${lang}: the sample and the download disabled, with t.failed; a downloaded Fatiha still plays`, async ({ page, context }) => {
      await fakeRecitation(page)
      await open(page, d, lang, 'day', '/quran/reciters', { reciter: 54 })
      await context.setOffline(true)
      await expect(page.getByTestId('rcp-sample')).toBeDisabled()
      await expect(page.getByTestId('rcp-sample-failed')).toHaveText(t.failed)
      await expect(page.getByTestId('mushaf-ask')).toBeDisabled()
      await expect(page.getByTestId('rcp-download-failed')).toHaveText(t.failed)
      // every row whose al-Fatiha is not on the device: its ▷ disabled, with the same words above the list
      await expect(page.getByTestId('rcp-list-failed')).toHaveText(t.failed)
      const basit = page.locator('[data-testid="rcp-row"][data-read="53"] [data-testid="rcp-sample-row"]')
      await expect(basit).toBeDisabled()
      await expect(basit).toHaveAttribute('aria-describedby', 'rcp-list-note')
      // al-Afasy's Fatiha is on the device: his sample still plays
      const afasy = page.locator('[data-testid="rcp-row"][data-read="123"] [data-testid="rcp-sample-row"]')
      await expect(afasy).toBeEnabled()
      await afasy.click()
      await expect(afasy).toHaveAttribute('aria-pressed', 'true')
      await afasy.click()
      await shot(page, `state-offline-${lang}`)
      await expect(afasy).not.toHaveAttribute('aria-describedby', /./)
      await toView(page, 'rcp-list-failed')
      await settle(page)
      await shot(page, `state-offline-${lang}-2-list`)
      await aa(page, `offline-${lang}`, ['#rcp-smp-note', '.rcp-cur-dl .rcp-note', '.rcp-list-note'])
      await context.setOffline(false)
      await expect(page.getByTestId('rcp-sample')).toBeEnabled()
      await expect(page.getByTestId('rcp-sample-failed')).toHaveCount(0)
      await expect(page.getByTestId('rcp-list-failed')).toHaveCount(0)
      await expect(basit).toBeEnabled()
    })

    test(`4a mobile data, the switch on ${lang}: the note, the queue waits, Wi-Fi resumes it by itself`, async ({ page }) => {
      const asked = await fakeRecitation(page)
      await open(page, d, lang, 'day', '/quran/reciters', { reciter: 123, conn: 'cellular' })
      await rangeAsk(page, 4, 6)
      await expect(page.getByTestId('rcp-wifi-confirm')).toHaveText(P.wifiConfirm)
      await expect(page.locator('.dl-warn')).toHaveCount(0)
      await shot(page, `state-cellular-on-${lang}-1-confirm`)
      await page.getByTestId('range-start').click()
      await expect(page.getByTestId('rcp-wifi-waiting')).toHaveText(P.wifiWaiting)
      await expect(page.getByTestId('mushaf-resume')).toBeVisible()
      await shot(page, `state-cellular-on-${lang}-2-waiting`)
      expect(asked.filter((u) => /mishary-alafasy/.test(u))).toEqual([])
      // the downloads page shows the same wait
      await page.goto('/quran/downloads')
      await expect(page.getByTestId('rcp-active').getByTestId('rcp-wifi-waiting')).toBeVisible()
      await settle(page)
      await shot(page, `state-cellular-on-${lang}-3-downloads`)
      await setConn(page, 'wifi')
      await expect.poll(() => downloaded(page, 123), { timeout: 30_000 }).toEqual([1, 4, 5, 6, 36])
      await expect(page.getByTestId('rcp-active')).toHaveCount(0)
    })

    test(`4b mobile data, the switch off ${lang}: the warning as it was; the queue runs`, async ({ page }) => {
      await fakeRecitation(page)
      await open(page, d, lang, 'day', '/quran/downloads', { reciter: 123, conn: 'cellular' })
      await page.getByTestId('rcp-wifi-switch').click()
      await expect(page.getByTestId('rcp-wifi-switch')).toHaveAttribute('aria-checked', 'false')
      expect(JSON.parse((await page.evaluate(() => localStorage.getItem('imuslim.downloads.wifiOnly.v1')))!)).toEqual({ on: false, wait: null })
      await shot(page, `state-cellular-off-${lang}-1-switch`)
      await page.goto('/quran/reciters')
      await expect(page.getByTestId('reciters-premium')).toBeVisible()
      await rangeAsk(page, 4, 5)
      await expect(page.locator('.dl-warn')).toBeVisible()
      await expect(page.getByTestId('rcp-wifi-confirm')).toHaveCount(0)
      await shot(page, `state-cellular-off-${lang}-2-warning`)
      await page.getByTestId('range-start').click()
      await expect.poll(() => downloaded(page, 123), { timeout: 30_000 }).toEqual([1, 4, 5, 36])
    })

    test(`5 after the app was closed ${lang}: the waiting queue goes on; a queue paused by hand stays paused`, async ({ page }) => {
      await fakeRecitation(page)
      await open(page, d, lang, 'day', '/quran/reciters', { reciter: 123, conn: 'cellular' })
      await rangeAsk(page, 4, 6)
      await page.getByTestId('range-start').click()
      await expect(page.getByTestId('rcp-wifi-waiting')).toBeVisible()
      // closed on mobile data, opened on Wi-Fi
      await page.evaluate(() => sessionStorage.setItem('fake-conn', 'wifi'))
      await page.reload()
      await expect(page.getByTestId('reciters-premium')).toBeVisible({ timeout: 90_000 })
      await expect.poll(() => downloaded(page, 123), { timeout: 30_000 }).toEqual([1, 4, 5, 6, 36])
      // paused by hand: slow files, so the pause comes before the end
      await page.route(/cdn\.mp3quran\.net/, async (r) => {
        await new Promise((ok) => setTimeout(ok, 1500))
        return r.fallback()
      })
      await rangeAsk(page, 10, 20)
      await page.getByTestId('range-start').click()
      await page.getByTestId('mushaf-pause').click()
      await expect(page.getByTestId('mushaf-resume')).toBeVisible()
      await page.waitForTimeout(2000)
      const had = (await downloaded(page, 123)).length
      await page.reload()
      await expect(page.getByTestId('reciters-premium')).toBeVisible({ timeout: 90_000 })
      await settle(page)
      await page.waitForTimeout(4000)
      await expect(page.getByTestId('mushaf-resume')).toBeVisible()
      expect((await downloaded(page, 123)).length).toBe(had)
      await shot(page, `state-relaunch-paused-${lang}`)
      await page.getByTestId('mushaf-resume').click()
      await expect.poll(async () => (await downloaded(page, 123)).length, { timeout: 60_000 }).toBe(5 + 11)
    })
  }
})

test.describe('7 ink in a third RTL and LTR language', () => {
  for (const lang of ['ur', 'fr'] as const) {
    test(`${lang}: the words and the icon buttons of both pages centred by ink`, async ({ page }) => {
      const d = DEVICES[0]
      await open(page, d, lang, 'day', '/quran/reciters')
      if (process.platform !== 'linux') expect(await inkAll(page, `ink-${lang}`), `${lang}: «القرّاء» centred by ink`).toEqual([])
      await page.goto('/quran/downloads')
      await expect(page.getByTestId('downloads-premium')).toBeVisible()
      await settle(page)
      await page.getByTestId('downloads-54').click()
      await settle(page)
      if (process.platform !== 'linux') expect(await inkAll(page, `ink-${lang}`), `${lang}: «التنزيلات» centred by ink`).toEqual([])
    })
  }
})

test.describe('6 widths 320 and 390', () => {
  for (const w of [320, 390])
    for (const lang of ['ar', 'en', 'ur'] as const) {
      const dev = { key: `w${w}`, w, h: 760, safe: 20, bottom: 0 }
      test(`${w} ${lang}: «القرّاء» and «التنزيلات» fit`, async ({ page }) => {
        await open(page, dev, lang, 'day', '/quran/reciters')
        await fits(page)
        await shot(page, `width-${w}-${lang}-reciters`)
        await whole(page)
        await toView(page, 'rcp-row')
        await settle(page)
        await fits(page)
        await shot(page, `width-${w}-${lang}-reciters-rows`)
        if (process.platform !== 'linux') expect(await ink(page, `w${w}-${lang}`, '.rcp-smp', 'both')).toEqual([])
        await page.goto('/quran/downloads')
        await expect(page.getByTestId('downloads-premium')).toBeVisible()
        await settle(page)
        await page.getByTestId('downloads-54').click()
        await fits(page)
        await shot(page, `width-${w}-${lang}-downloads`)
        if (process.platform !== 'linux') expect(await ink(page, `w${w}-${lang}`, '.rcp-snum', 'both')).toEqual([])
      })
    }
})
