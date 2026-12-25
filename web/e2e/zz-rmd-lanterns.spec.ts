import { test, type Page } from '@playwright/test'
import { ORNATE } from '../playwright.config'
// vite preview
// VITE_POLISH_TIMES=on npx vite build
test.use({ storageState: ORNATE, serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const WHEN = { dark: '2027-01-25T21:00:00+03:00', dusk: '2027-01-25T17:15:00+03:00', night: '2027-02-15T21:01:00+03:00', day: '2027-02-15T10:00:00+03:00', fitr: '2027-03-09T10:00:00+03:00', adha: '2027-05-16T10:00:00+03:00', normal: '2027-01-25T10:00:00+03:00', doubt: '2027-03-08T18:50:00+03:00' }
const PHONES = [
  [320, 640, 0],
  [375, 667, 20],
  [390, 844, 47],
  [440, 956, 62],
] as const

/** Both Eids announced, on the days the clock stands on (WHEN). */
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }

/** `occasions`: the server's file (the two Eids announced by default); null, a phone that never read one. */
async function open(page: Page, when: keyof typeof WHEN, path: string, o: { occasions?: object | null; look?: string; runs?: boolean } = {}) {
  // `runs`: a clock that goes on from there (what is measured again after a while: the ink's centring)
  if (o.runs) await page.clock.install({ time: new Date(WHEN[when]) })
  else await page.clock.setFixedTime(new Date(WHEN[when]))
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.unroute('**/config/hijri.json')
  await page.route('**/config/hijri.json', (r) => (o.occasions === null ? r.abort() : r.fulfill({ json: { offset: 0, occasions: o.occasions ?? EIDS } })))
  await page.addInitScript(
    ([p, look]) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      // the welcome seen: the home is at rest, so what the server's file brings shows as it comes
      localStorage.setItem('muslim.welcome.v1', '1')
      if (look) localStorage.setItem('muslim.occasions.look.v1', look as string)
    },
    [RIYADH, o.look ?? ''] as const,
  )
  await page.goto(path)
}
async function phone(page: Page, [w, h, top]: readonly [number, number, number], bottom = 0) {
  await page.setViewportSize({ width: w, height: h })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top, topMax: top, bottom, bottomMax: bottom } } as never)
}

test('probe', async ({ page }) => {
  test.setTimeout(600_000)
  for (const size of [PHONES[2], PHONES[3], PHONES[1], PHONES[0]])
    for (const lang of ['ar', 'ur', 'en', 'de'])
      for (const when of ['day', 'night'] as const) {
        await phone(page, size)
        await open(page, when, `/today/ramadan?lang=${lang}`)
        await page.waitForSelector('[data-testid=ramadan-countdown]')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(3000)
        const got = await page.evaluate(() => {
          const card = document.querySelector('[data-testid=ramadan-head]')
          if (!card) return { none: document.querySelector('.rmh-arch') ? 'the mihrab' : 'neither' }
          const o = card.getBoundingClientRect()
          const b = (e: Element | null) => {
            if (!e) return null
            const r = e.getBoundingClientRect()
            return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top].map((v) => Math.round(v * 10) / 10)
          }
          const words: string[] = []
          const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT)
          for (let n = walk.nextNode(); n; n = walk.nextNode()) {
            if (!n.textContent?.trim()) continue
            const r = document.createRange()
            r.selectNodeContents(n)
            const q = r.getBoundingClientRect()
            words.push(`${n.textContent.trim().slice(0, 26)} ${[q.left - o.left, q.top - o.top, q.right - o.left, q.bottom - o.top].map((v) => Math.round(v)).join(',')}`)
          }
          return { card: [Math.round(o.width), Math.round(o.height)], rtx: b(card.querySelector('.tp-rtx')), art: b(card.querySelector('.tp-rart')), count: b(card.querySelector('.rm-count')), hang: [...card.querySelectorAll('.oa-hang')].map((e) => b(e)), oa: card.querySelectorAll('.oa').length, moved: document.getAnimations().length, words }
        })
        console.log(size[0], lang, when, JSON.stringify(got))
        if (process.env.SHOTS && when === 'day') await page.screenshot({ path: `${process.env.SHOTS}/rmd-${size[0]}-${lang}.png`, clip: { x: 0, y: 0, width: size[0], height: 520 } })
      }
})
