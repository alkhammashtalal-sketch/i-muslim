import { expect, test, type Page } from '@playwright/test'

// «معلّقات» of the occasions (relay islamic-art-1224.md; web/src/v2/occasions-art/), in a build with VITE_OCC_LANTERNS=on:
// by the fake clock on the home and the Ramadan page, on the small and the large phones and in the languages with the
// longest month names: no ornament (its sway at its widest included) within 8 points of a text's letters, a button or
// the phone's clock; the next prayer's line always there; the page no wider than the phone; nothing on the mushaf, off
// by the settings' switch and by the server's; still with reduced motion.
//   BASE_URL=http://localhost:5291 npx playwright test e2e/occasions-art-1224.spec.ts --project=mobile
// Against a build without the switch it is skipped.

test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { night: '2027-02-15T21:01:00+03:00', day: '2027-02-15T10:00:00+03:00', fitr: '2027-03-09T10:00:00+03:00', adha: '2027-05-16T10:00:00+03:00', normal: '2027-01-25T10:00:00+03:00' }
const PHONES = [
  [320, 640, 0],
  [375, 667, 20],
  [390, 844, 47],
  [440, 956, 62],
] as const

async function open(page: Page, when: keyof typeof WHEN, path: string, o: { occasions?: object; look?: string } = {}) {
  await page.clock.setFixedTime(new Date(WHEN[when]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, ...(o.occasions ? { occasions: o.occasions } : {}) } }))
  await page.addInitScript(
    ([p, look]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
    },
    [RIYADH, o.look ?? ''] as const,
  )
  await page.goto(path)
}
async function phone(page: Page, [w, h, top]: readonly [number, number, number]) {
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom: 0, bottomMax: 0 } } as never)
}
/** The least room between any ornament drawn, its sway at its widest, and any text's letters or button in its scene. */
const room = (page: Page, scene: string) =>
  page.evaluate(
    (scene) => {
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

test('the Ramadan page: the mihrab’s two lanterns clear of its texts; the dhikr, the table and the fatwa as they were', async ({ page }) => {
  test.setTimeout(300_000)
  test.skip(!(await built(page)), 'a build without VITE_OCC_LANTERNS')
  for (const p of PHONES) {
    await phone(page, p)
    for (const lang of ['ar', 'ur', 'en', 'de'])
      for (const when of ['day', 'night'] as const) {
        await open(page, when, `/today/ramadan?lang=${lang}`)
        await page.waitForSelector('[data-testid=ramadan-countdown]')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(500)
        const r = await room(page, '.rmh-arch')
        expect(r.least, `${p[0]} ${lang} ${when} ${JSON.stringify(r)}`).toBeGreaterThanOrEqual(8)
        if (lang === 'ar') expect(r.n, `${p[0]} ${when}`).toBe(2)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      }
  }
  await open(page, 'day', '/today/ramadan?lang=ar')
  await expect(page.locator('[data-testid=ramadan-iftar] .rmh-dhikr')).toHaveText('ذهب الظمأُ، وابتلت العروق، وثبت الأجر إن شاء الله')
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
