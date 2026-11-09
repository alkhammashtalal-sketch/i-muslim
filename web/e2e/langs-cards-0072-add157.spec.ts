import { expect, test, type Page } from '@playwright/test'
import { check } from './fit-check'
import { frames } from './helpers/frames'
import fs from 'node:fs'
import path from 'node:path'
import { fromData, PLACEHOLDER_MEANINGS } from './names-stub'

// The cards add-on 0072-add157 changed, in languages with long words (§7 «ما أبغى لغة فيها نواقص»): the name card of
// «الشافي» with its «more than one view» box, and the sky's star card, at 320 and 390 wide with the normal and the
// largest text, through the fit sweep (e2e/fit-check.ts); the box's matter, heading and link in the reader's language.
// (The lessons' boxes with their views: e2e/langs-lessons-0072-add157.spec.ts.)
//   CARDS_LANGS=de,ru,ta,am BASE_URL=http://localhost:<port> npx playwright test e2e/langs-cards-0072-add157.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })
test.describe.configure({ mode: 'parallel' })

const LANGS = (process.env.CARDS_LANGS ?? 'de,ru,ta,am').split(',')
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
// the names' routes from this branch's data, the box from data/disputed-views.json as worker/src/names-day.ts sends it
const VIEWS = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../data/disputed-views.json'), 'utf8')) as { places: { key: string; topic?: unknown; views: unknown[] }[] }
async function names(page: Page) {
  await page.route('**/api/names/**', async (route) => {
    const r = fromData(new URL(route.request().url()))
    const name = (r.body.entry as { name?: string } | undefined)?.name
    const place = VIEWS.places.find((p) => p.key === `name:${name}`)
    if (r.status === 200 && name) Object.assign(r.body, { meaning: PLACEHOLDER_MEANINGS }, place ? { khilaf: { topic: place.topic, views: place.views } } : {})
    await route.fulfill({ status: r.status, contentType: 'application/json', body: JSON.stringify(r.body) }).catch(() => undefined)
  })
}
const SIZES: [number, number][] = [
  [320, 568],
  [390, 844],
]

async function seed(page: Page, lang: string, font: 'md' | 'lg') {
  await page.addInitScript(
    ([l, f, place]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: f, simple: false, look: 'maghribi' }))
    },
    [lang, font, RIYADH] as const,
  )
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
}

async function fit(page: Page, what: string, font: string, found: string[]) {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(300)
    await frames(page)
    for (const x of await page.evaluate(check)) found.push(`${what} ${w}×${h} ${font}: ${x}`)
  }
}

for (const lang of LANGS)
  for (const font of ['md', 'lg'] as const)
    test(`${lang} ${font}: the name card's «more than one view» box and the star card fit, in the reader's language`, async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'one project: the sizes are set here')
      test.setTimeout(300_000)
      const found: string[] = []
      await seed(page, lang, font)
      await names(page)
      await page.clock.setFixedTime(new Date('2026-10-25T10:00:00+03:00'))
      await page.goto(`/today/name/4?lang=${lang}&theme=light`)
      const card = page.getByTestId('name-page').getByTestId('name-day')
      await expect(card).toHaveAttribute('data-n', '4')
      const box = card.locator('[data-part="khilaf"]')
      if (await box.count()) {
        await box.scrollIntoViewIfNeeded()
        // our own words in the reader's language: no Arabic letter in the matter, the heading or the link (in a
        // language not written in Arabic letters; Arabic, Urdu, Persian, Pashto and Kurdish are, and only fit there:
        // every language since visual-158, add-on 0072-add158 §2.2)
        if (!['ar', 'ur', 'fa', 'ps', 'ku'].includes(lang)) {
          for (const sel of ['.nc-khilaf-topic', '.nc-khilaf-head'])
            expect(await box.locator(sel).innerText(), `${lang} ${sel}`).not.toMatch(/[؀-ۿ]/)
          expect(await box.locator('.nc-view a').first().innerText(), `${lang} link`).not.toMatch(/[؀-ۿ]/)
        }
      } else found.push('name card: no «more than one view» box on الشافي (the enriched batch missing)')
      await fit(page, 'name card', font, found)
      // the star card: Sirius, from the wide sky
      await page.setViewportSize({ width: 390, height: 844 })
      await page.clock.setFixedTime(new Date('2026-11-03T04:00:00+03:00')) // Sirius up over Riyadh (the sky spec's night)
      await page.goto(`/?lang=${lang}`)
      await page.locator('[data-testid=sky-top]').waitFor({ timeout: 30_000 })
      await page.waitForFunction(() => (document.querySelector<HTMLCanvasElement>('.sky-win')?.width ?? 0) > 300, null, { timeout: 30_000 })
      await page.locator('[data-testid=sky-pad]').focus()
      await page.keyboard.press('+')
      await page.locator('[data-testid=sky-wide]').click()
      const vp = page.locator('[data-testid=sky-viewer-pad]')
      await expect(page.locator('[data-testid=sky-viewer]')).toBeVisible()
      await page.waitForTimeout(300)
      const vb = (await vp.boundingBox())!
      const [sx, sy] = (await vp.getAttribute('data-stars'))!.split(' ')[0].split(',').map(Number)
      await page.mouse.click(vb.x + sx, vb.y + sy)
      await expect(page.locator('[data-testid=sky-card-star]')).toBeVisible()
      await fit(page, 'star card', font, found)
      expect([...new Set(found)], [...new Set(found)].slice(0, 30).join('\n')).toEqual([])
    })
