import { expect, test, type Page } from '@playwright/test'

// The welcome page in Ramadan and on the two Eids (relay islamic-art-1224.md, «الترحيب», approved 24 December 12:03; web/src/v2/
// occasions-art/WelcomeOccasion.tsx), in a build with VITE_OCC_LANTERNS=on: two lanterns and the crescent lit, or two stars and the sun,
// clear of every word and button of the page on the small and the large phones; the page itself where it was; nothing of it, and none of
// its pictures asked for, on an ordinary day, on an Eid nobody announced, or with «مظهر المناسبات» off; and on every launch of the app, its
// home in the same look behind it. And the flower arch's meadow to the foot of a screen taller than it (Android's 20:9).
//   (in web/) VITE_OCC_LANTERNS=on npx vite build && npx vite preview --port 5291 &   then
//   BASE_URL=http://localhost:5291 npx playwright test e2e/occasions-welcome-1225.spec.ts --project=mobile
// Against a build without the switch it is skipped. SHOTS=<dir> keeps the pictures.

test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', storageState: { cookies: [], origins: [] } })
test.skip(({ isMobile }) => !isMobile, 'a phone page')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { ramadan: '2027-02-15T21:01:00+03:00', eidFitr: '2027-03-09T10:00:00+03:00', eidAdha: '2027-05-16T10:00:00+03:00', none: '2027-04-10T10:00:00+03:00' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
const PHONES = [[320, 568], [375, 667], [390, 844], [412, 915], [440, 956]] as const
const SHOTS = process.env.SHOTS ?? ''

/** The app is told it is Android, whose plugins answer nothing but where its cutouts are: none. */
const asApp = (page: Page) =>
  page.addInitScript(() => {
    const names = ['AndroidBars', 'StatusBar', 'SystemBars', 'SplashScreen', 'App', 'Preferences', 'Device', 'Haptics', 'LocalNotifications', 'Geolocation', 'Filesystem', 'Share', 'Keyboard', 'Network']
    const methods = ['cutout', 'setBehind', 'setStyle', 'hide', 'show', 'getInfo', 'get', 'set', 'remove', 'addListener', 'removeAllListeners', 'checkPermissions', 'getLanguageCode', 'getState']
    const win = window as unknown as Record<string, unknown>
    win.androidBridge = { postMessage() {} }
    win.Capacitor = {
      PluginHeaders: names.map((name) => ({ name, methods: methods.map((m) => ({ name: m, rtype: 'promise' })) })),
      nativePromise: (p: string, m: string) => Promise.resolve(p === 'AndroidBars' && m === 'cutout' ? { rects: [], width: innerWidth, height: innerHeight } : {}),
      nativeCallback: () => '0',
    }
  })

async function open(page: Page, when: keyof typeof WHEN, o: { lang?: string; occasions?: object; look?: string; seen?: boolean; app?: boolean; late?: number } = {}) {
  if (o.app) await asApp(page)
  const asked: string[] = []
  page.on('request', (r) => void (/(?:lamp\d|fitr\d|adha\d|wl-(?:moon|sun|fitr|adha))[^/]*\.webp|WelcomeOccasion|Hangings/.test(r.url()) && asked.push(r.url())))
  await page.clock.install({ time: new Date(WHEN[when]) })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/config/hijri.json', async (r) => {
    if (o.late) await new Promise((f) => setTimeout(f, o.late))
    await r.fulfill({ json: { offset: 0, months: { '1448-09': 0 }, occasions: o.occasions ?? EIDS } })
  })
  await page.addInitScript(
    ([p, look, seen]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
      if (seen) localStorage.setItem('muslim.welcome.v1', '1')
    },
    [RIYADH, o.look ?? '', o.seen ?? false] as const,
  )
  await page.goto(`/?lang=${o.lang ?? 'ar'}`)
  await page.locator('.wl-drawn').waitFor({ timeout: 60_000 })
  return asked
}
const occasion = (page: Page) => page.getByTestId('welcome-occasion')
const built = async (page: Page) => {
  await open(page, 'ramadan')
  const on = await occasion(page)
    .waitFor({ state: 'attached', timeout: 8000 })
    .then(() => true)
    .catch(() => false)
  // the pages after it are a phone that has opened nothing yet
  await page.evaluate(() => localStorage.clear())
  await page.goto('about:blank')
  return on
}
/** The least room between an ornament and a word or a button of the page, in the page's own 440. */
const room = (page: Page) =>
  page.evaluate(() => {
    const u = document.querySelector('.wl-art')!.getBoundingClientRect().width / 440
    const texts = [...document.querySelectorAll('.wl-name, .wl-ref, .wl-lang-pill, .wl-start, .wl-ayah-text, .wl-mark')].map((e) => e.getBoundingClientRect())
    const pics = [...document.querySelectorAll('.wl-occ .oa-hang img')].map((e) => e.getBoundingClientRect())
    let least = Infinity
    for (const p of pics) for (const t of texts) least = Math.min(least, Math.max(t.left - p.right, p.left - t.right, t.top - p.bottom, p.top - t.bottom) / u)
    return { n: pics.length, texts: texts.length, least, wide: document.documentElement.scrollWidth <= innerWidth }
  })

test('two ornaments and a light, clear of every word, on five phones and in short and long languages', async ({ page }) => {
  test.setTimeout(600_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  for (const [w, h] of PHONES)
    for (const [when, lang] of [['ramadan', 'ar'], ['ramadan', 'ta'], ['eidFitr', 'en'], ['eidAdha', 'ur']] as const) {
      const p = await page.context().newPage()
      await p.setViewportSize({ width: w, height: h })
      await open(p, when, { lang })
      await expect(occasion(p)).toHaveAttribute('data-set', when)
      await expect(p.locator('.wl-occ .oa-hang')).toHaveCount(2)
      await expect(p.locator('.oa-lit')).toHaveAttribute('data-light', when === 'ramadan' ? 'moon' : 'sun')
      await expect.poll(() => p.locator('.wl-occ img').evaluateAll((l) => l.every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))).toBe(true)
      const r = await room(p)
      const at = `${w} ${lang} ${when} ${JSON.stringify(r)}`
      expect(r.texts, at).toBeGreaterThan(7)
      expect(r.least, at).toBeGreaterThanOrEqual(8)
      expect(r.wide, at).toBe(true)
      if (SHOTS) {
        await p.clock.runFor(2500)
        await p.waitForTimeout(300)
        await p.screenshot({ path: `${SHOTS}/welcome-${when}-${w}-${lang}.png` })
      }
      await p.evaluate(() => localStorage.clear())
      await p.close()
    }
})

test('nothing on an ordinary day, on an Eid nobody announced, or with the look off; and no picture of it asked for', async ({ page }) => {
  test.setTimeout(300_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  for (const [name, when, o] of [
    ['an ordinary day', 'none', {}],
    ['an Eid nobody announced', 'eidFitr', { occasions: {} }],
    ['the look off', 'ramadan', { look: 'off' }],
  ] as const) {
    const p = await page.context().newPage()
    const asked = await open(p, when, o)
    await p.waitForTimeout(1500)
    await expect(occasion(p), name).toHaveCount(0)
    expect(asked, name).toEqual([])
    await p.evaluate(() => localStorage.clear())
    await p.close()
  }
})

test('an Eid announced since the phone was last opened: the server’s answer, late, brings it to the welcome that stands, and the page does not move', async ({ page }) => {
  test.setTimeout(120_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  const p = await page.context().newPage()
  // (the app waits four seconds for its file: store.ts GLOBAL_OFFSET_TIMEOUT_MS)
  await open(p, 'eidFitr', { late: 3000 })
  const places = () => p.evaluate(() => [...document.querySelectorAll('.wl-name, .wl-ref, .wl-lang-pill, .wl-start, .wl-ayah-text, .wl-mark')].map((e) => { const r = e.getBoundingClientRect(); return [r.top, r.left, r.width, r.height].map(Math.round) }))
  const before = await places()
  await expect(occasion(p)).toHaveAttribute('data-set', 'eidFitr')
  await expect(p.locator('.wl-occ .oa-hang')).toHaveCount(2)
  expect(await places()).toEqual(before)
  // and the home behind it is in the same look when «ابدأ» shows it
  await p.getByTestId('welcome-start').click()
  await expect(p.getByTestId('occ-hangings')).toHaveAttribute('data-set', 'eidFitr')
  await p.evaluate(() => localStorage.clear())
  await p.close()
})

test('on every launch of the app after the first as well, and «ابدأ» goes to the home in the same look', async ({ page }) => {
  test.setTimeout(120_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  const p = await page.context().newPage()
  await open(p, 'ramadan', { seen: true, app: true })
  await expect(occasion(p)).toHaveAttribute('data-set', 'ramadan')
  await expect(p.locator('.wl-occ .oa-hang')).toHaveCount(2)
  await p.getByTestId('welcome-start').click()
  await expect(p.getByTestId('welcome')).toHaveCount(0)
  await expect(p.getByTestId('occ-hangings')).toHaveAttribute('data-set', 'ramadan')
  await p.close()
})

test('the meadow goes to the foot of a screen taller than the painting', async ({ page }) => {
  for (const [w, h] of [[412, 915], [360, 800]] as const) {
    await page.setViewportSize({ width: w, height: h })
    await open(page, 'none')
    if ((await page.locator('.wl').getAttribute('data-design')) !== 'flower') return
    await expect(page.getByTestId('welcome-flower-foot')).toBeVisible()
    await page.waitForTimeout(400)
    const last = await page.screenshot({ clip: { x: 0, y: h - 6, width: w, height: 5 } })
    const mean = await page.evaluate(async (b64) => {
      const i = new Image()
      i.src = `data:image/png;base64,${b64}`
      await i.decode()
      const c = document.createElement('canvas')
      ;[c.width, c.height] = [i.naturalWidth, i.naturalHeight]
      const g = c.getContext('2d')!
      g.drawImage(i, 0, 0)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const s = [0, 0, 0]
      for (let k = 0; k < d.length; k += 4) for (const j of [0, 1, 2]) s[j] += d[k + j]
      return s.map((x) => x / (d.length / 4))
    }, last.toString('base64'))
    // the meadow's green, not the page's lapis (24, 44, 87)
    expect(mean[1], JSON.stringify(mean)).toBeGreaterThan(mean[2] + 20)
  }
  // and none under a screen of the painting's own shape
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, 'none')
  await expect(page.getByTestId('welcome-flower-foot')).toHaveCount(0)
})
