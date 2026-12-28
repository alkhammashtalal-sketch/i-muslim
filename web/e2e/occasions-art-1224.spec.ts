import { expect, test, type Page } from '@playwright/test'
import { ORNATE } from '../playwright.config'

// «معلّقات» of the occasions (relay islamic-art-1224.md; web/src/v2/occasions-art/), in a build with VITE_OCC_LANTERNS=on:
// by the fake clock on the home and the Ramadan page, on the small and the large phones and in the languages with the
// longest month names: no ornament (its sway at its widest included) within 8 points of a text's letters, a button or
// the phone's clock; the next prayer's line always there; the page no wider than the phone; nothing on the mushaf, off
// by the settings' switch and by the server's; still with reduced motion. An Eid is announced by the server's file, with
// its date (web/src/occasions/engine.ts eidNow): with no file, or another date, the day is an ordinary one.
//   (in web/) VITE_OCC_LANTERNS=on npx vite build && npx vite preview --port 5291 &   then
//   BASE_URL=http://localhost:5291 npx playwright test e2e/occasions-art-1224.spec.ts --project=mobile
// Against a build without the switch it is skipped.

test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { hour: '2027-01-25T12:11:00+03:00', long: '2027-05-01T10:00:00+03:00', dark: '2027-01-25T21:00:00+03:00', dusk: '2027-01-25T17:15:00+03:00', night: '2027-02-15T21:01:00+03:00', day: '2027-02-15T10:00:00+03:00', fitr: '2027-03-09T10:00:00+03:00', adha: '2027-05-16T10:00:00+03:00', normal: '2027-01-25T10:00:00+03:00', late: '2027-01-25T15:20:00+03:00', white: '2027-01-22T10:00:00+03:00', doubt: '2027-03-08T18:50:00+03:00', iftar: '2027-02-15T17:45:20+03:00', fajr: '2027-02-15T05:06:20+03:00' }
const PHONES = [
  [320, 640, 0],
  [375, 667, 20],
  [390, 844, 47],
  [440, 956, 62],
] as const

/** Both Eids announced, on the days the clock stands on (WHEN). */
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }

/** `occasions`: the server's file (the two Eids announced by default); null, a phone that never read one. */
async function open(page: Page, when: keyof typeof WHEN, path: string, o: { occasions?: object | null; look?: string; runs?: boolean; place?: null } = {}) {
  // `runs`: a clock that goes on from there (what is measured again after a while: the ink's centring)
  if (o.runs) await page.clock.install({ time: new Date(WHEN[when]) })
  else await page.clock.setFixedTime(new Date(WHEN[when]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.unroute('**/config/hijri.json')
  await page.route('**/config/hijri.json', (r) => (o.occasions === null ? r.abort() : r.fulfill({ json: { offset: 0, occasions: o.occasions ?? EIDS } })))
  await page.addInitScript(
    ([p, look]) => {
      // `place` null: no city chosen yet
      if (p) localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      else localStorage.removeItem('muslim.place.v1')
      // the welcome seen: the home is at rest, so what the server's file brings shows as it comes
      localStorage.setItem('muslim.welcome.v1', '1')
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
    },
    [o.place === null ? null : RIYADH, o.look ?? ''] as const,
  )
  await page.goto(path)
}
async function phone(page: Page, [w, h, top]: readonly [number, number, number], bottom = 0) {
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
}
/** The ink of each line's letters (its first line), top and bottom: the lines under the home's belt, and the boxes round them. */
const lines = (page: Page) =>
  page.evaluate(() => {
    const g = document.createElement('canvas').getContext('2d')!
    const box = (q: string) => {
      const r = document.querySelector(q)?.getBoundingClientRect()
      return r ? ([r.top, r.bottom] as const) : null
    }
    const ink = (q: string) => {
      const el = document.querySelector(q)
      const n = el && document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()
      if (!n) return null
      const cs = getComputedStyle(n.parentElement!)
      const m = document.createElement('i')
      m.style.cssText = 'display:inline-block;width:0;height:0'
      n.parentElement!.insertBefore(m, n)
      const base = m.getBoundingClientRect().bottom
      m.remove()
      // the rows its letters are drawn on (the canvas's own measure of a Hindi or a Malayalam line is a point more than its ink)
      const c = g.canvas
      ;[c.width, c.height] = [4 * 500, 4 * 160]
      g.scale(4, 4)
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      g.textAlign = 'center'
      g.fillText(n.textContent!.trim(), 250, 80)
      const d = g.getImageData(0, 0, c.width, c.height).data
      const rows: number[] = []
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) {
        rows.push(y)
        break
      }
      return [base + rows[0] / 4 - 80, base + (rows[rows.length - 1] + 1) / 4 - 80] as const
    }
    const id = (x: string) => `[data-testid=${x}]`
    return { medal: box('.mh-medal-svg')!, label: ink(id('mihrab-kaaba-label'))!, band: box('.mh-next .mh-band-svg > rect')!, frame: box('.mh-next .mh-band-svg [data-frame]')!, title: ink('.mh-next .mh-band-h')!, big: ink(id('occ-big'))!, meaning: ink(id('occ-meaning')), next: ink(id('occ-next'))!, bar: box('.v2-nav')! }
  })
/** How far the band's title stands from the middle of its cartouche, by its ink, or past its edges; a title on two lines is not read. */
const titleOff = async (page: Page) => {
  if (await page.locator('.mh-next .mh-band-h.is-wrap').count()) return 0
  const { title, frame } = await lines(page)
  return Math.max(Math.abs(title[0] + title[1] - frame[0] - frame[1]) / 2, title[0] < frame[0] || title[1] > frame[1] ? 99 : 0)
}
/** The title set in the middle within some seconds: the page centres it once its size is set and its fonts are in (ink-nudge.ts, at most
 *  once in 120 ms by the page's own clock, so on a page opened with `runs`; a clock held still leaves it at its first measure). */
const titleSet = async (page: Page) => {
  for (let i = 0; i < 30; i++) {
    if ((await titleOff(page)) <= 1) return true
    await page.waitForTimeout(150)
  }
  return false
}
/** The least room between any ornament drawn, its sway at its widest, and any text's letters or button in its scene. */
const room = (page: Page, scene: string) =>
  page.evaluate(
    async (scene) => {
      // (its pictures in: one still on its way has no width to read)
      await Promise.all([...document.querySelectorAll<HTMLImageElement>(`${scene} .oa-hang img`)].map((i) => i.decode()))
      const el = document.querySelector<HTMLElement>(scene)!
      const texts: DOMRect[] = []
      const g = document.createElement('canvas').getContext('2d')!
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const p = n.parentElement!
        if (!n.textContent?.trim() || p.closest('.sr-only, .oa, defs, style')) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        const cs = getComputedStyle(p)
        g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = g.measureText(n.textContent.trim())
        for (const r of range.getClientRects()) {
          if (r.width < 1) continue
          const k = r.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
          const base = r.top + m.fontBoundingBoxAscent * k
          const [y0, y1] = p instanceof SVGElement ? [r.top, r.bottom] : [base - m.actualBoundingBoxAscent * k, base + m.actualBoundingBoxDescent * k]
          texts.push(new DOMRect(r.left, y0, r.width, y1 - y0))
        }
      }
      for (const b of el.querySelectorAll('button')) texts.push(b.getBoundingClientRect())
      const pics = [...el.querySelectorAll<HTMLElement>('.oa-hang')]
      let least = Infinity
      for (const p of pics) {
        // still, so the picture is read upright, then its own columns (from the file's alpha) with the sway's reach
        p.style.animation = 'none'
        const img = p.querySelector('img')!
        const r = img.getBoundingClientRect()
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        const x = c.getContext('2d')!
        x.drawImage(img, 0, 0)
        const d = x.getImageData(0, 0, c.width, c.height).data
        for (let row = 0; row < c.height; row += 6) {
          let [a, b] = [-1, -1]
          for (let i = 0; i < c.width; i++) if (d[(row * c.width + i) * 4 + 3] > 40) {
            b = i
            if (a < 0) a = i
          }
          if (a < 0) continue
          const y = r.top + (row / c.height) * r.height
          const sway = Math.sin((1.7 * Math.PI) / 180) * (y - r.top)
          const [x0, x1] = [r.left + (a / c.width) * r.width - sway, r.left + ((b + 1) / c.width) * r.width + sway]
          for (const t of texts) least = Math.min(least, Math.max(t.left - x1, x0 - t.right, t.top - y, y - t.bottom))
        }
      }
      return { n: pics.length, least, texts: texts.length }
    },
    scene,
  )
/** The Ramadan page this build draws (ramadan-page.ts): the night mihrab, or in the premium build «مزخرف»’s own page, whose first card
 *  holds the two lanterns beside its painting (PremiumLanterns.tsx). */
const ramadanScene = async (page: Page) => ((await page.locator('.rmh-arch').count()) ? '.rmh-arch' : '[data-testid=ramadan-head]')
const built = async (page: Page) => {
  await open(page, 'day', '/?lang=ar')
  await page.waitForSelector('[data-testid=mihrab-hero]')
  return page
    .waitForSelector('[data-testid=occ-hangings]', { state: 'attached', timeout: 8000 })
    .then(() => true)
    .catch(() => false)
}

test('the home: 8 points clear of every text on four phones, in short and long languages, in the four scenes', async ({ page }) => {
  test.setTimeout(600_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  const seen: Record<string, number> = {}
  for (const p of PHONES) {
    await phone(page, p)
    for (const lang of ['ar', 'ur', 'en', 'uz', 'ml', 'vi'])
      for (const when of ['night', 'fitr', 'adha'] as const) {
        await open(page, when, `/?lang=${lang}`)
        await page.waitForSelector('[data-testid=occ-hangings]', { state: 'attached' })
        await expect(page.locator('[data-testid=occ-next]')).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        const r = await room(page, '.mh-hero-in')
        const at = `${p[0]} ${lang} ${when}`
        seen[at] = r.n
        expect(r.texts, at).toBeGreaterThan(8)
        expect(r.least, `${at}: ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(8)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), at).toBe(true)
        // the greeting as given, in Arabic in every language; the count in Ramadan
        const big = page.locator('[data-testid=occ-big]')
        if (when === 'night') await expect(big).toHaveAttribute('data-kind', 'count')
        else await expect(big).toHaveText('تقبل الله منا ومنك')
      }
  }
  console.log(JSON.stringify(seen))
  expect(seen['390 ar night']).toBe(4)
  expect(seen['440 ar fitr']).toBe(4)
})

test('the Ramadan page, whichever is built: its two lanterns clear of its texts; the dhikr, the table and the fatwa as they were', async ({ page }) => {
  test.setTimeout(300_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  const seen: string[] = []
  for (const p of PHONES) {
    await phone(page, p)
    for (const lang of ['ar', 'ur', 'en', 'de'])
      for (const when of ['day', 'night'] as const) {
        await open(page, when, `/today/ramadan?lang=${lang}`)
        await page.waitForSelector('[data-testid=ramadan-countdown]')
        await page.evaluate(() => document.fonts.ready)
        const scene = await ramadanScene(page)
        // (the premium card's lanterns come in a part of their own, after the page: none yet after half a second on a busy machine,
        // run 51772769136)
        await expect(page.locator(`${scene} [data-testid=occ-hangings]`)).toBeAttached({ timeout: 20_000 })
        await page.waitForTimeout(500)
        const r = await room(page, scene)
        seen.push(`${p[0]} ${lang} ${when} ${scene}: ${r.n}, ${r.least === Infinity ? '-' : r.least.toFixed(1)}`)
        expect(r.least, `${p[0]} ${lang} ${when} ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(8)
        // (the premium card is narrower beside its painting: on the smallest phones there may be no room for them)
        if (lang === 'ar' && (scene === '.rmh-arch' || p[0] >= 390)) expect(r.n, `${p[0]} ${when}`).toBe(2)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      }
  }
  console.log(seen.join('\n'))
  // the page's own section of the iftar (Ramadan 1.4.0: open from Asr to Isha, or when its notification asks for it)
  await open(page, 'day', '/today/ramadan?part=iftar&lang=ar')
  await expect(page.locator('[data-testid=ramadan-iftar] [data-testid=mq-words]')).toHaveText('«ذهب الظمأُ، وابتلت العروق، وثبت الأجر إن شاء الله»')
  await expect(page.locator('[data-testid=ramadan-table] tbody tr')).toHaveCount(29)
  await expect(page.locator('[data-testid=ramadan-fatwa] h3')).toHaveText('حكم الإمساكيات التي توزع في شهر رمضان')
})

test('the ordinary day, the server’s switch, the settings’ switch and the mushaf: no ornament; reduced motion: still', async ({ page }) => {
  test.setTimeout(180_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  const none = async () => {
    await page.waitForSelector('[data-testid=mihrab-next]')
    await page.waitForTimeout(700)
    await expect(page.locator('[data-testid=occ-hangings], [data-testid=occ-big], [data-testid=mihrab-moon-phase]')).toHaveCount(0)
  }
  await open(page, 'normal', '/?lang=ar')
  await none()
  await open(page, 'day', '/?lang=ar', { occasions: { ramadan: { on: false } } })
  await page.waitForTimeout(500)
  await page.reload()
  await none()
  await open(page, 'fitr', '/?lang=ar', { occasions: { eidFitr: { on: false } } })
  await page.waitForTimeout(500)
  await page.reload()
  await none()
  await open(page, 'night', '/quran/2?lang=ar')
  await page.waitForTimeout(1500)
  await expect(page.locator('.oa')).toHaveCount(0)
  const calm = await page.context().newPage()
  await calm.emulateMedia({ reducedMotion: 'reduce' })
  await open(calm, 'fitr', '/?lang=ar')
  await calm.waitForSelector('.oa-hang', { state: 'attached' })
  await calm.waitForTimeout(600)
  expect(await calm.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest?.('.oa')).length)).toBe(0)
  await expect(calm.locator('[data-testid=occ-glitter]')).toHaveCount(0)
  await open(page, 'day', '/?lang=ar', { look: 'off' })
  await none()
})

test('an Eid is the server’s word: with no file, no date, another day’s date or another country, no Eid that day', async ({ page }) => {
  test.setTimeout(180_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  await page.evaluate(() => localStorage.removeItem('muslim.hijri.server.v1'))
  const files = [
    ['no file', null],
    ['no date', { eidFitr: { on: true } }],
    ['turned off', { eidFitr: { on: false, date: '2027-03-09' } }],
    ['another day', { eidFitr: { on: true, date: '2027-03-10' } }],
    ['another country', { eidFitr: { on: true, date: '2027-03-09', zones: ['Asia/Kuwait'] } }],
  ] as const
  for (const [at, occasions] of files) {
    // the file of the case before it is kept, and not read again for five minutes: forgotten
    await page.evaluate(() => localStorage.removeItem('muslim.hijri.server.v1'))
    await open(page, 'fitr', '/?lang=ar', { occasions })
    await page.waitForSelector('[data-testid=mihrab-next]')
    await page.waitForTimeout(900)
    // announced for tomorrow, today is the thirtieth of Ramadan (the month itself goes by the announcement): its count and
    // its lanterns still, and no greeting; else nothing does
    await expect(page.locator('[data-testid=occ-big]'), at).toHaveCount(at === 'another day' ? 1 : 0)
    await expect(page.locator('[data-testid=occ-big][data-kind=greeting]'), at).toHaveCount(0)
    const sets = await page.locator('[data-testid=occ-hangings]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.set))
    expect(sets, at).toEqual(at === 'another day' ? ['ramadan'] : [])
    // nor the calendar's computed «عيد الفطر اليوم»: the line is the next occasion's («الأيام البيض بعد …»), and names
    // the Eid only where the server announced it for tomorrow
    const line = (await page.locator('[data-testid=mihrab-occasion]').allTextContents()).join(' ')
    if (at === 'another day') expect(line, at).toContain('عيد الفطر غدًا')
    else expect(line, at).not.toContain('عيد')
  }
  // announced; then taken back while the page lies open: gone as the file is read, with no launch
  await page.evaluate(() => localStorage.removeItem('muslim.hijri.server.v1'))
  await open(page, 'fitr', '/?lang=ar', { runs: true })
  const big = page.locator('[data-testid=occ-big]')
  await expect(big).toHaveText('تقبل الله منا ومنك')
  await page.evaluate(() => ((window as unknown as { same: boolean }).same = true))
  await page.unroute('**/config/hijri.json')
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: { eidFitr: { on: false, date: '2027-03-09' } } } }))
  await page.clock.fastForward('06:00')
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(big).toHaveCount(0)
  await expect(page.locator('[data-testid=occ-hangings]')).toHaveCount(0)
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true)
})

test('the evening of the 29th of Ramadan: the lanterns stay until the word, and nothing names the day after', async ({ page }) => {
  test.setTimeout(120_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  const sets = () => page.locator('[data-testid=occ-hangings]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.set))
  await phone(page, PHONES[2])
  for (const [at, occasions] of [['nothing said', {}], ['the Eid tomorrow', EIDS]] as const) {
    const said = at !== 'nothing said'
    await page.evaluate(() => localStorage.removeItem('muslim.hijri.server.v1'))
    await open(page, 'doubt', '/?lang=ar', { occasions })
    await page.waitForSelector('[data-testid=mihrab-next]')
    await page.waitForTimeout(900)
    expect(await sets(), at).toEqual(said ? [] : ['ramadan'])
    // the next prayer's own card, as on any day: no count to a Fajr nobody may be fasting from, and no greeting
    await expect(page.locator('[data-testid=occ-big]'), at).toHaveCount(0)
    const line = (await page.locator('[data-testid=mihrab-occasion]').allTextContents()).join(' ')
    if (said) expect(line, at).toContain('عيد الفطر غدًا')
    // and no count to any other occasion either: that the announcement decides stands in the line's place
    else expect(line, at).toBe('')
    await expect(page.locator('[data-testid=mihrab-eid-note]'), at).toHaveCount(said ? 0 : 1)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/doubt-home-${said ? 'said' : 'waits'}.png` })
    if (!(await page.goto('/today/ramadan?lang=ar').then(() => page.locator('.rmh-arch').waitFor({ timeout: 8_000 }).then(() => true, () => false)))) continue // the premium page, or «حبر»'s own
    await expect(page.locator('[data-testid=ramadan-head]'), at).toHaveAttribute('data-phase', said ? 'before' : 'off')
    await expect(page.locator('.rmh-big'), at).toHaveText(said ? /يبقى على رمضان/ : 'رمضان ١٤٤٨')
    expect(await sets(), at).toEqual(said ? [] : ['ramadan'])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/doubt-page-${said ? 'said' : 'waits'}.png` })
  }
})

test('390 by 844: the lines under the belt clear of each other, the title in its cartouche’s middle, the next prayer’s line over the bar', async ({ page: first, context }) => {
  test.setTimeout(420_000)
  test.skip(!(await built(first)), 'a build without VITE_OCC_LANTERNS')
  for (const lang of ['ar', 'en', 'ur', 'hi', 'th', 'ps', 'ja', 'ru'])
    for (const when of ['night', 'fitr'] as const) {
      const page = await context.newPage()
      await phone(page, [390, 844, 47], 34)
      await open(page, when, `/?lang=${lang}`, { runs: true })
      await page.waitForSelector('[data-testid=occ-next]')
      await page.evaluate(() => document.fonts.ready)
      // the title is centred by its ink once its size is set (occ-air.ts); its first line is what `lines` reads
      const off = (x: Awaited<ReturnType<typeof lines>>) => Math.abs((x.title[0] + x.title[1]) / 2 - (x.frame[0] + x.frame[1]) / 2)
      await expect.poll(async () => off(await lines(page)), { message: `${lang} ${when}: the title in the middle`, timeout: 8000 }).toBeLessThanOrEqual(1)
      // and read at rest: the page sets its lines once more when its title's size is known, within a third of a second (run 52008556064:
      // 7 points in English at first and 9 from then on, with either list of faces)
      let [l, same] = [await lines(page), 0]
      for (let i = 0; same < 2 && i < 25; i++) {
        await page.waitForTimeout(200)
        const next = await lines(page)
        same = JSON.stringify(next) === JSON.stringify(l) ? same + 1 : 0
        l = next
      }
      const at = `${lang} ${when} ${JSON.stringify(l)}`
      expect(same, `at rest: ${at}`).toBe(2)
      const down = [l.medal, l.label, l.band, l.big, ...(l.meaning ? [l.meaning] : []), l.next, l.bar]
      // eight points of ink between every two of them (the council, item 14); the last over the app's bar
      for (let i = 1; i < down.length; i++) {
        const [air, least] = [down[i][0] - down[i - 1][1], i < down.length - 1 ? 7.5 : 1]
        expect(air, `${i} ${at}`).toBeGreaterThanOrEqual(least)
      }
      expect(!!l.meaning, at).toBe(when === 'fitr' && lang !== 'ar')
      await page.close()
    }
})

// every language of the app (shared/langs.ts), for what a longer word or taller letters could break
const ALL = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'am', 'az', 'bs', 'de', 'fa', 'ha', 'it', 'ja', 'ku', 'ml', 'ps', 'pt', 'ru', 'so', 'sw', 'ta', 'th', 'tl', 'uz', 'vi', 'yo', 'zh']

test('no star within ten points of a letter in the mihrab, in the 32 languages', async ({ page }) => {
  test.setTimeout(420_000)
  await phone(page, [390, 844, 47], 34)
  for (const lang of ALL) {
    await open(page, 'dark', `/?lang=${lang}`)
    await page.waitForSelector('.mh-stars circle', { state: 'attached' })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(300)
    const r = await page.evaluate(() => {
      const hero = document.querySelector('.mh-hero-in')!
      const texts: { t: string; r: DOMRect }[] = []
      const g = document.createElement('canvas').getContext('2d')!
      const walk = document.createTreeWalker(hero, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const p = n.parentElement!
        if (!n.textContent?.trim() || p.closest('.sr-only, .oa, defs, style')) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        const cs = getComputedStyle(p)
        g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = g.measureText(n.textContent.trim())
        for (const b of range.getClientRects()) {
          // the letters themselves, about their baseline
          const k = b.height / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
          const base = b.top + m.fontBoundingBoxAscent * k
          if (b.width > 1) texts.push({ t: n.textContent.trim(), r: new DOMRect(b.left, base - m.actualBoundingBoxAscent * k, b.width, (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * k) })
        }
      }
      let least = 1e3
      let by = ''
      let shown = 0
      for (const c of hero.querySelectorAll<SVGCircleElement>('.mh-stars circle')) {
        if (getComputedStyle(c).visibility !== 'visible') continue
        shown++
        const s = c.getBoundingClientRect()
        for (const { t, r } of texts) {
          const d = Math.hypot(Math.max(r.left - s.right, s.left - r.right, 0), Math.max(r.top - s.bottom, s.top - r.bottom, 0))
          if (d < least) [least, by] = [d, t]
        }
      }
      return { least, by, shown, texts: texts.length }
    })
    expect(r.texts, lang).toBeGreaterThan(8)
    expect(r.shown, lang).toBeGreaterThan(40)
    expect(r.least, `${lang} ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(9.9)
  }
})

// (a test for each day: the three in one run past ten minutes on a slow machine)
for (const [when, what] of [['night', 'the count under its name over the app’s bar'], ['fitr', 'the greeting under the Eid’s name over the app’s bar'], ['normal', 'on a day with the next occasion’s line, the whole band «الصلاة القادمة» over the app’s bar']] as const)
  test(`a phone under 700 points high, in the 32 languages, nothing scrolled, ${when}: ${what}`, async ({ page }) => {
    test.setTimeout(600_000)
    test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
    await phone(page, [375, 667, 20])
    const low: string[] = []
    for (const lang of ALL) {
      await open(page, when, `/?lang=${lang}`, { runs: when === 'normal' })
      await page.waitForSelector(when === 'normal' ? '[data-testid=mihrab-occasion]' : '[data-testid=occ-big]')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      const y = await page.evaluate(() => {
        const box = (q: string) => document.querySelector(q)?.getBoundingClientRect()
        const labels = [...document.querySelectorAll('.mh-path text')].map((t) => t.getBoundingClientRect().bottom)
        return { band: box('.mh-next .mh-band-svg > rect')!.bottom, bar: box('.v2-nav')!.top, label: Math.max(...labels), belt: box('.mh-bandrow')!.top, wide: document.documentElement.scrollWidth > innerWidth }
      })
      // the count's or the greeting's letters, or the band under the line, over the bar; the prayers' names over the belt
      const last = when === 'normal' ? y.band : (await lines(page)).big[1]
      if (last > y.bar + 0.5) low.push(`${lang} ${Math.round(last - y.bar)}`)
      if (when === 'normal' && !(await titleSet(page))) low.push(`${lang}: the title off its cartouche’s middle`)
      expect(y.label, `${lang} ${JSON.stringify(y)}`).toBeLessThanOrEqual(y.belt)
      expect(y.wide, lang).toBe(false)
    }
    expect(low).toEqual([])
  })

/** Under the belt: the medallion, its hint and the occasion's line, the band, the next prayer's line and the prayers' table, the
 *  letters by their ink; and the app's bar. */
const belt = (page: Page) =>
  page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)!.getBoundingClientRect()
    const g = document.createElement('canvas').getContext('2d')!
    // a text's letters, the top of its first line and the foot of its last
    const ink = (q: string) => {
      const el = document.querySelector(q)!
      const cs = getComputedStyle(el)
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const m = g.measureText(el.textContent!.trim())
      const range = document.createRange()
      range.selectNodeContents(el)
      const r = [...range.getClientRects()]
      if (!r.length) return null
      const base = (b: DOMRect) => b.top + (b.height * m.fontBoundingBoxAscent) / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)
      return [base(r[0]) - m.actualBoundingBoxAscent, base(r.at(-1)!) + m.actualBoundingBoxDescent]
    }
    const line = document.querySelector('[data-testid=mihrab-occasion]')!
    const pill = line.getBoundingClientRect()
    // what answers a finger 22 points over the line's middle and under it (its first and last pixel of the 44)
    const touch = [-22, 21].every((d) => {
      const at = document.elementFromPoint(pill.left + pill.width / 2, pill.top + pill.height / 2 + d)
      return !!at && (at === line || line.contains(at))
    })
    return { touch, next: Math.max(ink('.mh-next-name')![1], ink('.mh-next-in')![1]), bar: box('.v2-nav').top, hint: ink('[data-testid=mihrab-kaaba-label]'), medal: box('.mh-medal-svg').bottom, pill: [pill.top, pill.bottom], band: [box('.mh-next .mh-band-svg > rect').top, box('.mh-next .mh-band-svg > rect').bottom], table: box('[data-testid=mihrab-table]').bottom, wide: document.documentElement.scrollWidth > innerWidth }
  })

test('an occasion’s own day, 390 by 844: its line stands in the place of the medallion’s hint, and the next prayer’s line by 720, eight points over the app’s bar, in the 32 languages', async ({ page }) => {
  test.setTimeout(600_000)
  await phone(page, [390, 844, 47], 34)
  const out: string[] = []
  for (const lang of ALL) {
    await open(page, 'white', `/?lang=${lang}`, { runs: true })
    await page.waitForSelector('[data-testid=mihrab-occasion]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    const y = await belt(page)
    const at = `${lang} ${JSON.stringify(y)}`
    expect(y.hint, at).toBeNull()
    expect(Math.abs(y.pill[0] - y.medal - 8), at).toBeLessThanOrEqual(1)
    expect(Math.abs(y.band[0] - y.pill[1] - 8), at).toBeLessThanOrEqual(0.6)
    if (y.next > y.bar - 7.2) out.push(`${lang} ${Math.round(y.next - y.bar + 8)}`)
    if (!(await titleSet(page))) out.push(`${lang}: the title off its cartouche’s middle`)
  }
  expect(out).toEqual([])
})

// The coordinator, 25 December, item 18: «عبارة «اضغط لتفعيل القبلة» تعود في اليوم الذي لا مناسبة فيه، ما لم تُفعَّل القبلة». The home
// names the next occasion every day, so on a day that only counts to it the hint stands and the line is under it, or under the
// prayers' table where the phone has no room for both; the next prayer's line over the app's bar on every phone.
for (const [w, h, top, bottom, langs, both] of [
  [390, 844, 47, 34, ALL, ['ar', 'en', 'ur', 'id', 'tr', 'fr', 'es', 'bn', 'hi', 'az', 'bs', 'de', 'fa', 'it', 'ku', 'ps', 'pt', 'ru', 'th', 'uz', 'zh']],
  [440, 956, 62, 34, ['ar', 'en', 'ur', 'de', 'tr', 'ta'], ['ar', 'en', 'ur', 'de', 'tr', 'ta']],
  [375, 812, 50, 34, ALL, ['ar', 'ur']],
  [360, 740, 0, 0, ['ar', 'en', 'ur', 'de', 'tr', 'ta', 'ml', 'fr'], []],
  [375, 667, 20, 0, ['ar', 'en', 'ur', 'de', 'tr', 'ta', 'ml', 'fr'], []],
] as const)
  test(`a day that counts to an occasion, ${w} by ${h}: the medallion’s hint stands, the line under it or under the prayers’ table, and the next prayer’s line over the app’s bar`, async ({ page }) => {
    test.setTimeout(600_000)
    await phone(page, [w, h, top], bottom)
    const out: string[] = []
    const under: string[] = []
    for (const lang of langs)
      for (const when of ['normal', 'late', 'dark'] as const) {
        await open(page, when, `/?lang=${lang}`, { runs: true })
        await page.waitForSelector('[data-testid=mihrab-occasion]')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(400)
        const y = await belt(page)
        const at = `${lang} ${when} ${JSON.stringify(y)}`
        expect(y.hint, at).not.toBeNull()
        // (eight points for Arabic and Latin letters; the marks of a Thai or a Hindi word reach higher)
        if (y.hint![0] - y.medal < (['th', 'hi', 'bn', 'vi', 'ja'].includes(lang) ? 3.5 : 6.9)) out.push(`${lang} ${when}: the hint by the medallion ${(y.hint![0] - y.medal).toFixed(2)}`)
        const low = y.pill[0] >= y.table
        if (!low) {
          under.push(`${lang} ${when}`)
          if (y.pill[0] - y.hint![1] < 3.5 || Math.abs(y.band[0] - y.pill[1] - 8) > 0.6) out.push(`${lang} ${when}: the line between the hint and the band ${at}`)
          // (it is 34 points high as drawn; under the table it is in v2-0072-visual-audit.spec.ts)
          if (!y.touch) out.push(`${lang} ${when}: the line under 44 points for the finger`)
        } else {
          if (y.pill[0] - y.table < 8) out.push(`${lang} ${when}: the line by the table`)
          if (y.band[0] - y.hint![1] < 4.5) out.push(`${lang} ${when}: the hint by the band ${at}`)
        }
        // (on a phone under 700 points high the band that names the prayer, whole)
        const foot = h < 700 ? y.band[1] + 2.5 : y.next + 7.2
        if (foot > y.bar) out.push(`${lang} ${when} ${(foot - y.bar).toFixed(2)}`)
        if (y.wide) out.push(`${lang} ${when}: wider than the phone`)
        if (!(await titleSet(page))) out.push(`${lang} ${when}: the title off its cartouche’s middle`)
        if (process.env.SHOTS && when === 'normal' && ['ar', 'en', 'de', 'ta'].includes(lang)) await page.screenshot({ path: `${process.env.SHOTS}/count-${w}x${h}-${lang}.png` })
      }
    console.log('UNDER THE HINT', w, h, under.join(', '))
    expect(out).toEqual([])
    for (const lang of both) expect(under, lang).toContain(`${lang} normal`)
    // the same place at every hour, on every phone (foot.ts dayLine): never over the band by day and under the table by night
    for (const lang of langs) {
      const at = under.filter((x) => x.startsWith(`${lang} `))
      expect([0, 3], `${lang}: ${at.join(', ')}`).toContain(at.length)
    }
  })

// The line's words are made to fit their pill as it is put on the page (fit.ts); an answer left for the home puts it there anew, under
// the hint or under the prayers' table (review-ink-1226.md, seventh reading, 2). 320 points wide, on the first of May: most of these lines
// are longer than the pill; and 390 by 844, the most common phone, for the line's place (ninth reading, 3).
for (const [w, h, top, bottom] of [
  [320, 640, 20, 0],
  [320, 844, 20, 0],
  [390, 844, 47, 34],
] as const)
  test(`the next occasion’s line, ${w} by ${h}: fitted to its pill as the home comes, and again once an answer is left for it`, async ({ page }) => {
    test.setTimeout(300_000)
    await phone(page, [w, h, top], bottom)
    const line = () =>
      page.evaluate(() => {
        const f = document.querySelector<HTMLElement>('[data-testid=mihrab-occasion] .mh-fit')
        if (!f) return null
        const p = f.parentElement!
        const cs = getComputedStyle(p)
        const room = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
        return { fit: f.style.getPropertyValue('--fit'), wrap: 'wrap' in f.dataset, low: !!p.closest('.mh-occ-low'), over: Math.max(0, Math.round(f.scrollWidth - room)), old: 'old' in f.dataset }
      })
    const out: string[] = []
    let [fitted, low] = [0, 0]
    for (const lang of ['ar', 'en', 'es', 'fr', 'ms', 'de', 'pt', 'ru', 'ta', 'vi']) {
      await open(page, 'long', `/?lang=${lang}`, { runs: true })
      await page.waitForSelector('[data-testid=mihrab-occasion]')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(700)
      const first = (await line())!
      if (first.over) out.push(`${lang}: out of its pill as the home comes ${JSON.stringify(first)}`)
      if (first.low) low++
      // that this sees a line not fitted: the same words with nothing done to them
      const bare = await page.evaluate(() => {
        const f = document.querySelector<HTMLElement>('[data-testid=mihrab-occasion] .mh-fit')!
        f.dataset.old = ''
        const [fit, wrap] = [f.style.getPropertyValue('--fit'), 'wrap' in f.dataset]
        f.style.removeProperty('--fit')
        delete f.dataset.wrap
        const cs = getComputedStyle(f.parentElement!)
        const [wide, room] = [f.scrollWidth, f.parentElement!.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)]
        if (fit) f.style.setProperty('--fit', fit)
        if (wrap) f.dataset.wrap = ''
        return { wide, room }
      })
      if (first.fit) {
        fitted++
        expect(bare.wide, `${lang} ${JSON.stringify(bare)}`).toBeGreaterThan(bare.room)
      }
      const field = page.locator('main textarea').first()
      await field.fill('zakat')
      await field.press('Enter')
      await expect(page.locator('[data-testid=mihrab-occasion]'), lang).toHaveCount(0)
      // the answer left, as Android's Back leaves it (App.tsx)
      await page.evaluate(() => window.dispatchEvent(new Event('muslim:answer-back')))
      await page.waitForSelector('[data-testid=mihrab-occasion]')
      await page.waitForTimeout(700)
      const again = (await line())!
      expect(again.old, `${lang}: a line put on the page anew`).toBe(false)
      if (JSON.stringify(again) !== JSON.stringify(first)) out.push(`${lang}: ${JSON.stringify(first)}, and after an answer ${JSON.stringify(again)}`)
    }
    console.log('FITTED', w, h, fitted, 'under the table', low)
    expect(out).toEqual([])
    if (w === 320) expect(fitted, 'lines longer than their pill').toBeGreaterThan(4)
  })

// Android 17's keyboard makes the window shorter: the hero went from 574 to 511 under the reader's finger, and back
// (review-last3-1225.md, 14). 914 to 578 is that phone's; the minute passes too while the reader types.
test('while the question is typed in, the home keeps its place, whatever the keyboard leaves of the window; once left, it is measured again', async ({ page }) => {
  await phone(page, [411, 914, 24], 24)
  await open(page, 'normal', '/?lang=en', { runs: true })
  await page.waitForSelector('[data-testid=mihrab-occasion]')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(400)
  const hero = () => page.evaluate(() => Math.round(document.querySelector('.mh-hero')!.getBoundingClientRect().height))
  const rest = await hero()
  const field = page.locator('main textarea').first()
  await field.focus()
  await page.setViewportSize({ width: 411, height: 578 })
  await page.waitForTimeout(300)
  const at = () => field.evaluate((e) => Math.round(e.getBoundingClientRect().top - document.querySelector('.mh-page')!.getBoundingClientRect().top))
  const place = await at()
  await page.clock.fastForward(61_000)
  await page.waitForTimeout(300)
  expect(await hero(), 'the keyboard up').toBe(rest)
  expect(await at(), 'the field under the finger, a minute later').toBe(place)
  // Android's Back puts the keyboard away and leaves the field its focus: the page is laid anew at each minute, as with no field
  await page.setViewportSize({ width: 411, height: 914 })
  await page.waitForTimeout(300)
  expect(await hero(), 'the keyboard put away').toBe(rest)
  const line = () => page.evaluate(() => document.querySelector<HTMLElement>('.mh-page')!.style.getPropertyValue('--mh-main'))
  expect(await line()).not.toBe('')
  await page.evaluate(() => document.querySelector<HTMLElement>('.mh-page')!.style.removeProperty('--mh-main'))
  for (let i = 0; i < 12 && !(await line()); i++) {
    await page.clock.fastForward(61_000)
    await page.waitForTimeout(300)
  }
  expect(await line(), 'measured with the field still in focus').not.toBe('')
  await expect(field).toBeFocused()
  await page.setViewportSize({ width: 411, height: 578 })
  await page.waitForTimeout(300)
  expect(await hero(), 'the keyboard up again').toBe(rest)
  // left with the window still short (a tablet's half, a keyboard that floats): laid for the window there is
  await field.blur()
  await page.clock.fastForward(600)
  await page.waitForTimeout(300)
  const short = await hero()
  await page.setViewportSize({ width: 411, height: 914 })
  await page.waitForTimeout(300)
  expect(await hero(), 'the keyboard down again').toBe(rest)
  expect(short, 'measured once the field is left').not.toBe(rest)
})

// The home read further down: the medallion left the screen, its compass rested, its word was the hint again, and the lines under the
// belt were laid anew (the word stays now: Kaaba.tsx); so they are at each minute. Chrome keeps the page under the finger while they are
// laid (its scroll anchoring), so what was read of the scroll before is not the page's place after: the home sent back from 800 points
// down to 481, the next prayer's line 272 points over its place (Android 10 and 14, runs 52187148912 and 52165175874; Chrome,
// 52198739343). Its screen as a phone's: a desktop's Chrome of one point a pixel did none of it from 560 points down.
for (const [w, h, top, bottom, dpr] of [
  [412, 843, 24, 0, 2.625],
  [390, 844, 47, 34, 3],
  [375, 667, 20, 0, 2],
] as const)
  test(`the home scrolled, ${w} by ${h}: the lines under the belt and the page keep their places as the compass rests and the minutes pass`, async ({ browser }) => {
    test.setTimeout(720_000)
    const context = await browser.newContext({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true })
    // (the browser's own frames, before the page's clock takes their place)
    await context.addInitScript(() => {
      ;(window as unknown as { __frame: unknown }).__frame = String(window.requestAnimationFrame).includes('[native code]') ? window.requestAnimationFrame.bind(window) : null
    })
    const page = await context.newPage()
    await phone(page, [w, h, top], bottom)
    // a compass that points: «القبلة ٢٤٤°» under the medallion, and at rest while it is off the screen
    await page.addInitScript(() => {
      ;(window as unknown as { __mihrabHeading: unknown }).__mihrabHeading = async (on: (r: { heading: number }) => void) => {
        const t = setInterval(() => on({ heading: 120 }), 100)
        on({ heading: 120 })
        return () => clearInterval(t)
      }
    })
    const laid = () =>
      page.evaluate(() => {
        const p = document.querySelector<HTMLElement>('.mh-page')!
        const at = (q: string) => Math.round((document.querySelector(q)?.getBoundingClientRect().top ?? NaN) - p.getBoundingClientRect().top) || 0
        return {
          word: document.querySelector('[data-testid=mihrab-kaaba-label]')!.className.replace(/.*is-/, ''),
          scroll: Math.round(document.querySelector('main')!.scrollTop),
          at: { low: !!document.querySelector('.mh-occ-low > .mh-occ'), band: at('.mh-next .mh-band-title'), line: at('.mh-next-name'), big: at('.oh-big'), next: at('.oh-next'), ask: at('main textarea') },
        }
      })
    // what stands under the finger, «اسأل»'s own field, on the screen, as each frame was drawn: its places over `ms`
    const frames = (ms: number) =>
      page.evaluate(
        (ms) =>
          new Promise<number[]>((done, no) => {
            const frame = (window as unknown as { __frame: ((f: () => void) => void) | null }).__frame
            if (!frame) return no(new Error('the browser’s own frames are not to be had'))
            const seen: number[] = []
            const start = Number(document.timeline.currentTime)
            const next = () => {
              // (after the frame is drawn, not in the middle of its work)
              const c = new MessageChannel()
              c.port1.onmessage = () => {
                const y = Math.round(document.querySelector('main textarea')!.getBoundingClientRect().top)
                if (seen.at(-1) !== y) seen.push(y)
                if (Number(document.timeline.currentTime) - start < ms) frame(next)
                else done(seen)
              }
              c.port2.postMessage(0)
            }
            frame(next)
          }),
        ms,
      )
    // (a point or two: the wait is said anew at each minute, and its size with it)
    const near = (a: Record<string, number | boolean>, b: Record<string, number | boolean>) => Object.keys(a).every((k) => (typeof a[k] === 'number' ? Math.abs(Number(a[k]) - Number(b[k])) <= 2 : a[k] === b[k]))
    const out: string[] = []
    // a day that counts, in the short and the long languages, and at an hour's turn, when «in 3 hours» is «in 2 hours 59 minutes»: the
    // lines are laid anew under the finger; and Ramadan's and the Eid's own lines (occ-air.ts)
    const days = [
      // (the hour's turn five times: Chrome moved the scroll once in eighteen, run 52210347607)
      ...Array.from({ length: 5 }, () => ['en', 'fr', 'ar']).flat().map((l) => ['hour', l, 800] as const),
      ...['ar', 'en', 'ur', 'de', 'tr', 'ta'].flatMap((l) => [800, 1100].map((d) => ['normal', l, d] as const)),
      ...(['day', 'fitr'] as const).flatMap((w) => ['ar', 'en', 'ta'].map((l) => [w, l, 800] as const)),
      // the count's end in Ramadan, at Maghrib and at Fajr: its title and the lines under it are another's a minute later
      ...(['iftar', 'fajr'] as const).flatMap((w) => ['ar', 'en', 'ta', 'ml', 'ru'].map((l) => [w, l, 800] as const)),
    ]
    for (const [when, lang, down] of days) {
      await open(page, when, `/?lang=${lang}`, { runs: true })
      const own = when !== 'hour' && when !== 'normal'
      // (a day whose lines are other lines a minute later: they have their new places, and the scroll goes with them)
      const turns = when === 'hour' || when === 'iftar' || when === 'fajr'
      const title = () => page.evaluate(() => document.querySelector('.mh-next .mh-band-h')!.textContent)
      const free = () => page.evaluate(() => document.querySelector<HTMLElement>('main')!.style.getPropertyValue('overflow-anchor'))
      await page.waitForSelector(own ? '.oh-big' : '[data-testid=mihrab-occasion]')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(900)
      const first = await laid()
      const name = `${when} ${lang}`
      expect(first.word, `${name}: the compass points`).toBe('active')
      expect(first.at[own ? 'big' : 'line'], name).toBeGreaterThan(400)
      // the large line's letters over the app's bar with the compass pointing too, on the shortest phone as on the others
      if (own) {
        const bar = await page.evaluate(() => document.querySelector('.v2-nav')!.getBoundingClientRect().top)
        const big = (await lines(page)).big
        if (big[1] > bar + 0.5) out.push(`${name}: the large line ${Math.round(big[1] - bar)} behind the app’s bar`)
      }
      const tell = async (what: string, was: Awaited<ReturnType<typeof laid>>, scroll: number) => {
        const now = await laid()
        // (the word under the medallion too: the compass rests while it is off the screen, and the bearing is true as ever)
        if (now.word !== 'active' || Math.abs(now.scroll - scroll) > 2 || !near(was.at, now.at)) out.push(`${name} ${what}: ${JSON.stringify(was)}, now ${JSON.stringify(now)}`)
        return now
      }
      const held = (what: string, seen: number[], from: number) => {
        if (seen.some((y) => Math.abs(y - from) > 2)) out.push(`${name} ${what}: under the finger ${from}, then ${seen.join(' ')}`)
      }
      await page.evaluate((y) => (document.querySelector('main')!.scrollTop = y), down)
      held(`${down} down`, await frames(700), first.at.ask - down)
      let now = await tell(`${down} down`, first, down)
      // (the last minute before Maghrib or Fajr is «1 minute» twice over: there it is the count itself that must end while they are read)
      const ends = when === 'iftar' || when === 'fajr'
      let ended = false
      for (let i = 0; i < 2; i++) {
        const from = now.at.ask - now.scroll
        // (before Maghrib and Fajr in Ramadan the next prayer's line says its hour, and the count over it the minutes)
        const wait = () => page.evaluate(() => [...document.querySelectorAll('.oh-big, .oh-next, .mh-next-in')].map((e) => e.textContent).join(' | '))
        const [said, titled] = [await wait(), await title()]
        const seen = frames(500)
        await page.clock.fastForward(61_000)
        held(`${down} down, ${i + 1} minutes later`, await seen, from)
        // (the minute did come while the frames were read: a slow machine says so, it does not pass by it)
        if (ends) ended ||= (await title()) !== titled
        else expect(await wait(), `${name}: the wait said anew`).not.toBe(said)
        // the scroll is the browser's own again
        expect(await free(), `${name}: the scroll let go`).toBe('')
        if (turns) {
          now = await laid()
          held(`${down} down, laid after ${i + 1} minutes`, [now.at.ask - now.scroll], from)
        } else await tell(`${down} down, ${i + 1} minutes later`, first, down)
      }
      // at the top again: as it was, and laid anew there it stands as it was laid under the finger
      await page.evaluate(() => (document.querySelector('main')!.scrollTop = 0))
      await page.waitForTimeout(700)
      if (ends) expect(ended, `${name}: another count, while the frames were read`).toBe(true)
      now = await tell(`at the top again from ${down}`, turns ? now : first, 0)
      await page.evaluate(() => window.dispatchEvent(new Event('resize')))
      await page.waitForTimeout(300)
      await tell(`laid anew at the top, from ${down}`, turns ? now : first, 0)
    }
    await context.close()
    expect(out).toEqual([])
  })

// A reader who passed over the city in the journey: the button that asks for one stands where the next prayer's line does, so over the
// app's bar as that line is; the occasion's line is on the page, on the shortest phone too; and once a city is chosen there, by its
// name, the page is laid for its next prayer.
for (const [w, h, top, bottom] of [
  [390, 844, 47, 34],
  [440, 956, 62, 34],
  [375, 812, 50, 34],
  [360, 740, 0, 0],
  [375, 667, 20, 0],
] as const)
  test(`no city chosen, ${w} by ${h}: the button that asks for one over the app’s bar, the occasion’s line on the page, and the next prayer’s line over the bar once a city is chosen`, async ({ page }) => {
    await phone(page, [w, h, top], bottom)
    for (const [lang, city] of [['ar', 'الرياض'], ['en', 'Riyadh']] as const) {
      await open(page, 'normal', `/?lang=${lang}`, { runs: true, place: null })
      const button = page.locator('[data-testid=mihrab-set-city]')
      await button.waitFor()
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(400)
      await expect(page.locator('[data-testid=mihrab-occasion]'), lang).toBeVisible()
      // (under 700 points high the most the foot gives does not bring the button there, as it does not the next prayer's line)
      if (h < 700) continue
      const [foot, bar] = await page.evaluate(() => ['[data-testid=mihrab-set-city]', '.v2-nav'].map((q, i) => document.querySelector(q)!.getBoundingClientRect()[i ? 'top' : 'bottom']))
      expect(foot, `${lang}: the button, the bar at ${bar}`).toBeLessThanOrEqual(bar - 7.2)
      await button.click()
      await page.locator('dialog[open] input[type=search]').fill(city)
      await page.locator('.dt-city-list button').first().click()
      await page.waitForSelector('.mh-next-main')
      await page.waitForTimeout(600)
      const y = await belt(page)
      expect(y.next, `${lang}: the next prayer’s line, the city chosen ${JSON.stringify(y)}`).toBeLessThanOrEqual(y.bar - 7.2)
    }
  })

test('by day the city and the Gregorian date at 4.5 to 1 or more on the sky under them', async ({ page }) => {
  await phone(page, [390, 844, 47], 34)
  for (const when of ['normal', 'dusk'] as const) {
    await open(page, when, '/?lang=ar')
    await page.waitForSelector('[data-testid=mihrab-date]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(900)
    // on what is under the letters themselves, their light halo with it: the pixels that change with them
    const shot = async () => `data:image/png;base64,${(await page.screenshot({ animations: 'disabled' })).toString('base64')}`
    const on = await shot()
    const at = await page.evaluate(() =>
      ['.mh-city', '.mh-gdate'].map((q) => {
        const el = document.querySelector(q)!
        const r = el.getBoundingClientRect()
        return { q, c: getComputedStyle(el).color.match(/[\d.]+/g)!.map(Number), r: [r.left, r.top, r.width, r.height].map(Math.round) }
      }),
    )
    await page.addStyleTag({ content: '.mh-city, .mh-gdate { color: transparent !important; }' })
    await page.waitForTimeout(150)
    const small = await page.evaluate(
      async ([on, off, at]) => {
        const read = async (src: string) => {
          const i = new Image()
          i.src = src
          await i.decode()
          const c = document.createElement('canvas')
          ;[c.width, c.height] = [i.naturalWidth, i.naturalHeight]
          const g = c.getContext('2d', { willReadFrequently: true })!
          g.drawImage(i, 0, 0)
          return { g, k: i.naturalWidth / innerWidth }
        }
        const [a, b] = [await read(on), await read(off)]
        const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        const lum = (x: ArrayLike<number>, i = 0) => 0.2126 * lin(x[i]) + 0.7152 * lin(x[i + 1]) + 0.0722 * lin(x[i + 2])
        return at.map(({ q, c, r }) => {
          const box = r.map((v) => Math.round(v * a.k)) as [number, number, number, number]
          const [x, y] = [a.g.getImageData(...box).data, b.g.getImageData(...box).data]
          const all: number[] = []
          for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 150) all.push((Math.max(lum(c), lum(y, i)) + 0.05) / (Math.min(lum(c), lum(y, i)) + 0.05))
          all.sort((m, n) => m - n)
          return { q, letters: all.length, ratio: Math.round((all[Math.floor(all.length * 0.05)] ?? 0) * 100) / 100 }
        })
      },
      [on, await shot(), at] as const,
    )
    for (const x of small) {
      expect(x.letters, `${when} ${JSON.stringify(x)}`).toBeGreaterThan(80)
      expect(x.ratio, `${when} ${JSON.stringify(x)}`).toBeGreaterThanOrEqual(4.5)
    }
  }
})

test('text at 200 % on a 375-point phone: the Ramadan mihrab grows; the count, the arc and the two times one under the other', async ({ page }) => {
  test.setTimeout(120_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  await phone(page, [375, 667, 20])
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style')
      s.textContent = ':root{font-size:200% !important}'
      document.head.append(s)
    }),
  )
  for (const lang of ['ar', 'en', 'de'])
    for (const when of ['day', 'night'] as const) {
      await open(page, when, `/today/ramadan?lang=${lang}`)
      await page.waitForSelector('[data-testid=ramadan-countdown]', { state: 'attached' })
      test.skip((await ramadanScene(page)) !== '.rmh-arch', 'the premium build’s ornate page has no mihrab: its own card is times-premium-140’s')
      await page.waitForSelector('[data-testid=ramadan-arc]', { state: 'attached' })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(500)
      const r = await page.evaluate(() => {
        const box = (q: string) => document.querySelector(q)!.getBoundingClientRect()
        const [text, arc, ends, arch] = ['.rmh-text', '[data-testid=ramadan-arc]', '.rmh-ends', '.rmh-arch'].map(box)
        const [a, b] = [...document.querySelectorAll('.rmh-ends p')].map((x) => x.getBoundingClientRect())
        return { down: [text.bottom, arc.top, arc.bottom, ends.top, ends.bottom, arch.bottom], apart: Math.max(a.left - b.right, b.left - a.right), wide: document.documentElement.scrollWidth > innerWidth }
      })
      for (let i = 1; i < r.down.length; i++) expect(r.down[i], `${i} ${lang} ${when} ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(r.down[i - 1])
      expect(r.apart, `${lang} ${when}`).toBeGreaterThan(0)
      expect(r.wide).toBe(false)
    }
})

/** Each text's contrast with what is painted under it: its own colour over the page's pixels with every letter clear. */
async function contrasts(page: Page, under = 'main') {
  const texts = await page.evaluate((under) => {
    const out: { t: string; c: string; r: [number, number, number, number]; cls: string }[] = []
    const walk = document.createTreeWalker(document.querySelector(under)!, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement!
      if (!n.textContent?.trim() || p.closest('.sr-only, style, defs, [hidden]') || p instanceof SVGElement) continue
      const cs = getComputedStyle(p)
      if (cs.visibility !== 'visible' || Number(cs.opacity) < 0.05) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) if (r.width > 2 && r.height > 2) out.push({ t: n.textContent.trim().slice(0, 30), c: cs.color, r: [r.left + scrollX, r.top + scrollY, r.width, r.height], cls: p.className })
    }
    return out
  }, under)
  await page.addStyleTag({ content: '*, *::before, *::after { color: transparent !important; transition: none !important; animation: none !important; } .oa { visibility: hidden !important; }' })
  await page.waitForTimeout(150)
  const shot = `data:image/png;base64,${(await page.screenshot({ fullPage: true })).toString('base64')}`
  return page.evaluate(
    async ([texts, shot]) => {
      const img = new Image()
      img.src = shot as string
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const g = c.getContext('2d', { willReadFrequently: true })!
      g.drawImage(img, 0, 0)
      const k = img.naturalWidth / document.documentElement.clientWidth
      const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      const lum = (r: number, gg: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(gg) + 0.0722 * lin(b)
      return (texts as { t: string; c: string; r: number[]; cls: string }[]).flatMap(({ t, c: col, r, cls }) => {
        const [x, y, w, h] = [Math.max(0, Math.round(r[0] * k)), Math.round(r[1] * k), Math.round(r[2] * k), Math.round(r[3] * k)]
        if (x + 2 >= c.width || y + 2 >= c.height) return []
        const d = g.getImageData(x, y, Math.min(w, c.width - x), Math.min(h, c.height - y)).data
        const m = col.match(/[\d.]+/g)!.map(Number)
        const text = lum(m[0], m[1], m[2])
        const all: number[] = []
        for (let i = 0; i < d.length; i += 4 * 7) {
          const b = lum(d[i], d[i + 1], d[i + 2])
          all.push((Math.max(text, b) + 0.05) / (Math.min(text, b) + 0.05))
        }
        all.sort((a, b) => a - b)
        // the ground most of it stands on (a hairline or a star under one letter is no ground)
        return [{ t, cls, ratio: Math.round(all[Math.floor(all.length * 0.1)] * 100) / 100 }]
      })
    },
    [texts, shot] as const,
  )
}
test('the Ramadan page, whichever is built: every text at 4.5 to 1 or more on what is under it, by day and by night', async ({ page }) => {
  test.setTimeout(240_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  await phone(page, [390, 844, 47], 34)
  for (const when of ['day', 'night'] as const) {
    await open(page, when, '/today/ramadan?lang=ar')
    await page.waitForSelector('[data-testid=ramadan-countdown]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(900)
    const all = await contrasts(page)
    // the page was read whole: the mihrab page writes some 27 lines at its top, the premium page over 60
    expect(all.length, when).toBeGreaterThan(20)
    expect(all.filter((x) => x.ratio < 4.5).map((x) => `${x.ratio} «${x.t}» ${x.cls}`), when).toEqual([])
  }
})

test('the motion: transform and opacity only, over within twenty seconds', async ({ page }) => {
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  await open(page, 'night', '/?lang=ar')
  await page.waitForSelector('.oa-hang', { state: 'attached' })
  const a = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((x) => (x.effect as KeyframeEffect).target?.closest?.('.oa'))
      .map((x) => ({ end: x.effect!.getComputedTiming().endTime as number, props: (x.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)) })),
  )
  expect(a.length).toBeGreaterThanOrEqual(12)
  for (const x of a) {
    expect(x.end).toBeLessThanOrEqual(20_100)
    for (const p of x.props) expect(['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity']).toContain(p)
  }
})

test('an Eid’s page, a hadith with no translation of the Encyclopedia’s: our explanation of it, marked, or that there is none yet', async ({ page }) => {
  await phone(page, PHONES[2])
  await page.route(/\/api\/adhkar\/hadith\/(\d+)/, (r) => r.fulfill({ json: { id: r.request().url().match(/hadith\/(\d+)/)![1], title: 'عنوان للقياس', text: 'نص للقياس وحده.', grade: 'صحيح', attribution: 'سطر للقياس', tier: '1', version: 'v1' } }))
  for (const lang of ['de', 'ur', 'ja', 'ar']) {
    await open(page, 'adha', `/today/reminder/eidAdha?lang=${lang}`)
    const one = page.locator('[data-testid=occasion-hadith-65519]')
    const has = lang !== 'ja' && lang !== 'ar'
    await expect(one.locator('.tool-text p'), lang).toHaveText('نص للقياس وحده.')
    await expect(one.locator('[data-testid=sharh-m2-sharh]'), lang).toHaveCount(has ? 1 : 0)
    if (has) {
      await expect(one.locator('.hd-m2-badges .m2-mark').first(), lang).toBeVisible()
      expect((await one.locator('.hd-m2-text').innerText()).length, lang).toBeGreaterThan(80)
    }
    await expect(one.locator('[data-testid=occasion-untranslated]'), lang).toHaveCount(lang === 'ja' ? 1 : 0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), lang).toBe(true)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/eid-page-${lang}.png` })
  }
})

test('an Eid’s page in the premium build: each hadith whole in one card with no box in it, its two stars at the title’s sides, clear of every text', async ({ page }) => {
  test.setTimeout(180_000)
  const lanterns = await built(page)
  // (the server's texts are not in the repository: a stand-in that says what it is, long enough to fill a card)
  const text = Array.from({ length: 14 }, (_, i) => `نص للقياس وحده، السطر ${i + 1} من أربعة عشر.`).join(' ')
  for (const [size, lang] of [[PHONES[2], 'ar'], [PHONES[1], 'ar'], [PHONES[2], 'en']] as const) {
    await phone(page, size)
    // the first's title is its text's own words, the second's is not
    await page.route(/\/api\/adhkar\/hadith\/(\d+)/, (r) => r.fulfill({ json: { id: r.request().url().match(/hadith\/(\d+)/)![1], title: r.request().url().includes('65481') ? 'نصّ للقياس وحده السطر 3' : 'عنوان للقياس', text, grade: 'صحيح', attribution: 'سطر التخريج', tier: 'sahih', version: null } }))
    await open(page, 'fitr', `/today/reminder/eidFitr?lang=${lang}`)
    await page.waitForSelector('[data-testid=occasion-page]')
    test.skip(!(await page.locator('[data-testid=occasion-premium]').count()), 'a build without the premium times')
    const cards = page.locator('.op-card')
    await expect(cards).toHaveCount(2)
    await expect(cards.first().locator('.tool-text p')).toHaveText(text)
    await expect(cards.first().locator('.tool-title')).toHaveCount(0)
    await expect(cards.nth(1).locator('.occ-title .tool-title')).toHaveText('عنوان للقياس')
    await expect(cards.first().getByRole('button', { name: /نصّ للقياس وحده السطر 3$/ })).toHaveCount(1)
    const r = await page.evaluate(() => {
      const box = (e: Element) => getComputedStyle(e)
      return {
        framed: [...document.querySelectorAll('.op-card .tool-text, .op-card .cd-make, .op-card .tool-badge')].filter((e) => parseFloat(box(e).borderTopWidth) > 0 || box(e).backgroundImage !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(box(e).backgroundColor)).map((e) => e.className),
        cut: [...document.querySelectorAll<HTMLElement>('.op-card, .op-card *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).overflowX !== 'visible').map((e) => e.className),
        wide: document.documentElement.scrollWidth > innerWidth,
      }
    })
    expect(r, `${size} ${lang}`).toEqual({ framed: [], cut: [], wide: false })
    if (!lanterns) continue
    await expect(page.locator('.ph .oa-hang')).toHaveCount(2)
    // one at each side of the title, as far from its middle as the other (read while the title came in, both stood 23 px to one side)
    const off = await page.evaluate(() => {
      const range = document.createRange()
      range.selectNodeContents(document.querySelector('.ph-title')!)
      const [t, o] = [range.getBoundingClientRect(), document.querySelector('.ph')!.getBoundingClientRect()]
      const at = [...document.querySelectorAll<HTMLElement>('.ph .oa-hang')].map((e) => parseFloat(e.style.left) + parseFloat(e.style.width) / 2)
      return (at[0] + at[1]) / 2 - ((t.left + t.right) / 2 - o.left)
    })
    expect(Math.abs(off), `${size} ${lang}: the two stars about the title`).toBeLessThanOrEqual(1)
    const air = await room(page, '.ph')
    expect(air.n, `${size} ${lang}`).toBe(2)
    expect(air.least, `${size} ${lang}`).toBeGreaterThanOrEqual(7.5)
  }
})

test('an Eid’s page in «حبر»: two stars where its name leaves them room, and where it leaves none its head stands no higher for them', async ({ page }) => {
  await phone(page, PHONES[2])
  await page.addInitScript(() => localStorage.setItem('muslim.style.v1', '{"style":"ink","appearance":"auto"}'))
  await page.route(/\/api\/adhkar\/hadith\/(\d+)/, (r) => r.fulfill({ json: { id: r.request().url().match(/hadith\/(\d+)/)![1], title: 'عنوان للقياس', text: 'نص للقياس وحده.', grade: 'صحيح', attribution: 'سطر للقياس', tier: '1', version: 'v1' } }))
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  // (Arabic first: the announcement is read then, and known from the start on the pages after it)
  for (const lang of ['ar', 'de', 'en', 'ur', 'ja']) {
    await open(page, 'adha', `/today/reminder/eidAdha?lang=${lang}`)
    await page.waitForSelector('[data-testid=occasion-page]')
    test.skip(!(await page.locator('[data-testid=occasion-ink]').count()), 'a build without «حبر»')
    await expect(page.locator('.oi-eid .oa-hang'), `${lang}: its stars`).toHaveCount(lang === 'ja' ? 0 : 2)
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)))))
    const at = await page.evaluate(() => {
      const [head, name] = [document.querySelector('.oi-eid')!, document.querySelector('.oi-eid h2')!]
      return { over: name.getBoundingClientRect().top - head.getBoundingClientRect().top, hung: head.querySelectorAll('.oa-hang').length }
    })
    if (at.hung) expect(at.over, `${lang}: the room its stars hang in`).toBeGreaterThan(40)
    else expect(at.over, `${lang}: nothing over a name with no star`).toBeLessThanOrEqual(14.5)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/eid-ink-${lang}.png` })
  }
})

// The phone's larger text (round 51995730940: in English at 200 % the whole home was gone, its place taken by the error's card, on every
// build: the next occasion's line went to and fro between its two places until React ended the page, foot.ts mayTurn). The home comes to
// rest: no error, its settings button there, and nothing drawn again with nobody touching it.
async function larger(page: Page, size: string) {
  await phone(page, [390, 844, 47], 34)
  await page.addInitScript((size) => {
    const apply = () => !!document.documentElement && (document.documentElement.style.setProperty('font-size', size, 'important'), true)
    if (!apply()) new MutationObserver((_, o) => apply() && o.disconnect()).observe(document, { childList: true, subtree: true })
    localStorage.setItem('muslim.welcome.v1', '1')
  }, size)
  await page.addInitScript((p) => localStorage.setItem('muslim.place.v1', JSON.stringify(p)), RIYADH)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.unroute('**/config/hijri.json')
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
  /** What is wrong with the home in `lang` at the hour `at`, or ''. */
  return async (lang: string, at: string, wait: number) => {
    errors.length = 0
    await page.clock.setFixedTime(new Date(`${at}:00+03:00`))
    await page.goto(`/?lang=${lang}`)
    const came = await page.locator('[data-testid=mihrab-settings]').waitFor({ timeout: 15_000 }).then(() => true, () => false)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(wait)
    const moves = came
      ? await page.evaluate(
          () =>
            new Promise<number>((r) => {
              let n = 0
              const o = new MutationObserver((l) => (n += l.filter((m) => m.type === 'childList' || (m.target as Element).matches?.('.mh-page, .mh-hero')).length))
              o.observe(document.querySelector('.mh-page')!, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'data-line'] })
              setTimeout(() => (o.disconnect(), r(n)), 600)
            }),
        )
      : -1
    const bad = !came || errors.length > 0 || moves > 6
    if (process.env.SHOTS && bad) await page.screenshot({ path: `${process.env.SHOTS}/larger-${size.replace('%', '')}-${lang}-${at.replace(/\W/g, '-')}.png` })
    return bad ? `${size} ${lang} ${at}: ${came ? '' : 'the home is not there; '}${moves} changes at rest; ${[...new Set(errors)].join(' | ')}` : ''
  }
}
for (const lang of ['ar', 'en', 'ru', 'ta'])
  test(`the phone's largest text, ${lang}: the home comes to rest at every hour, its settings button there`, async ({ page }) => {
    test.setTimeout(300_000)
    const out: string[] = []
    const look = await larger(page, '200%')
    for (const at of ['2026-12-15T04:40', '2026-12-15T09:00', '2026-12-15T12:30', '2026-12-15T15:20', '2026-12-15T17:30', '2026-12-15T22:00', '2026-12-26T12:30', '2027-02-04T12:30']) out.push(await look(lang, at, 900))
    expect(out.filter(Boolean)).toEqual([])
  })
for (const size of ['130%', '200%'])
  test(`the phone's text at ${size}: the home comes to rest in the 32 languages`, async ({ page }) => {
    test.setTimeout(600_000)
    const out: string[] = []
    const look = await larger(page, size)
    for (const lang of ALL) out.push(await look(lang, '2026-12-15T12:30', 500))
    expect(out.filter(Boolean)).toEqual([])
  })
