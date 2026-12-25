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
  test.setTimeout(400_000)
  const text = Array.from({ length: 14 }, (_, i) => `نص للقياس وحده، السطر ${i + 1} من أربعة عشر.`).join(' ')
  await page.route(/\/api\/adhkar\/hadith\/(\d+)/, (r) => r.fulfill({ json: { id: r.request().url().match(/hadith\/(\d+)/)![1], title: 'عنوان للقياس', text, grade: 'صحيح', takhrij: 'رواه مسلم', url: 'https://hadeethenc.com/ar/browse/hadith/1' } }))
  for (const [when, id] of [['fitr', 'eidFitr'], ['adha', 'eidAdha']] as const)
    for (const lang of ['ar', 'en', 'de', 'ur'])
      for (const size of [PHONES[2], PHONES[1], PHONES[3], PHONES[0]]) {
        await phone(page, size)
        await open(page, when, `/today/reminder/${id}?lang=${lang}`)
        await page.waitForSelector('[data-testid=occasion-page]')
        await page.evaluate(() => document.fonts.ready)
        await page.waitForTimeout(2500)
        const got = await page.evaluate(() => {
          const b = (e: Element | null) => {
            if (!e) return null
            const r = e.getBoundingClientRect()
            return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10)
          }
          const head = document.querySelector('.ph')
          const title = document.querySelector('.ph-title')
          const range = document.createRange()
          if (title) range.selectNodeContents(title)
          const t = title ? range.getBoundingClientRect() : null
          return {
            premium: !!document.querySelector('[data-testid=occasion-premium]'),
            head: b(head),
            k: (head as HTMLElement | null)?.style.getPropertyValue('--ph-k'),
            title: t && [t.left, t.top, t.right, t.bottom].map((v) => Math.round(v * 10) / 10),
            buttons: [...(head?.querySelectorAll('button, a') ?? [])].map((e) => [e.className, b(e)]),
            texts: [...(head?.querySelectorAll('*') ?? [])].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => [e.className, (e.textContent ?? '').slice(0, 20), b(e)]),
            oa: b(document.querySelector('.ph [data-testid=occ-hangings]')),
            hangs: [...document.querySelectorAll('.ph .oa-hang')].map((e) => [e.className, b(e)]),
            safe: getComputedStyle(document.documentElement).getPropertyValue('--safe-top'),
          }
        })
        console.log(`EID ${when} ${lang} ${size.join('x')} ${JSON.stringify(got)}`)
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${when}-${lang}-${size[0]}.png`, clip: { x: 0, y: 0, width: size[0], height: 300 } })
      }
})
