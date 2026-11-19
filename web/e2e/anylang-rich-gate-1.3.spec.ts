import { expect, test, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'

// «اعرضه بلغتي» on request in a world language (decision 143 of 1.3, decision 149; web/src/anylang/AnyRich.tsx) at 390, in
// Kazakh (kk, a listed world language): the name card's explanation, the lessons' scholars' words (wudu, prayer, hajj)
// and the mawaqif note.
//   - before the deploy (the server under test as it is: GET /api/explain with no `anyrich`, the routes 404): no button,
//     no page error;
//   - once the Worker says `anyrich`: the button under the Arabic; pressed while the route is still missing (404), a
//     quiet line and no page error; pressed with an answer, the translation with its mark and the Arabic kept with the
//     human text beside it.
// The rest of the card from the server under test:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:5231 npx playwright test e2e/anylang-rich-gate-1.3.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, '390 px only')
test.skip(!process.env.BASE_URL || /\/\/i-muslim\.alkhammashtalal/.test(process.env.BASE_URL ?? ''), 'previews and next only, never the live link')

const LANG = 'kk'
const ASK = '[data-testid="anylang-rich-ask"]'
type Mode = 'before' | 'served-404' | 'served-answer'
const ANSWER = {
  status: 'made',
  tr: 'Ол былай деді: «فَادْعُوهُ بِهَا» — бұл дұғаны қамтиды.',
  quotes: [{ kind: 'arabic', text: 'فَادْعُوهُ بِهَا', source: 'quran:7:180', beside: { text: 'so invoke Him by them', source: 'quran:7:180', translator: 'Sahih International', lang: 'en', whole: false } }],
  mark: 'machine',
  label: 'ترجمة آلية',
}

async function server(page: Page, mode: Mode, errors: string[], asked: string[]) {
  page.on('pageerror', (e) => errors.push(String(e)))
  // the interface's parts: empty (the English frame in the language's direction), as before the packs are made
  await page.route(/\/api\/anylang\/ui\?/, (r) => {
    const part = Number(new URL(r.request().url()).searchParams.get('part') ?? '0')
    return r.fulfill({ json: { lang: LANG, version: 'e2e', part, parts: 1, status: 'stored', strings: {} } })
  })
  if (mode === 'before') return // GET /api/explain and the rich routes as the server under test has them
  await page.route(/\/api\/explain$/, (r) => r.fulfill({ json: { enabled: true, mode: 'mock', anylang: true, anyrich: true } }))
  await page.route(/\/api\/anylang\/(names|lessons|adhkar)$/, (r) => {
    asked.push(new URL(r.request().url()).pathname + ' ' + r.request().postData())
    return mode === 'served-404' ? r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }) : r.fulfill({ json: ANSWER })
  })
}

async function welcomed(page: Page) {
  const start = page.getByTestId('welcome-start')
  if (await start.isVisible().catch(() => false)) await start.click()
}

/** After the gate settles: the buttons (none before the deploy), and with them pressed, what each mode shows. */
async function check(page: Page, mode: Mode, errors: string[], asked: string[], where: string) {
  // GET /api/explain answered and the effect run
  await page.waitForTimeout(1200)
  const asks = page.locator(ASK)
  if (mode === 'before') {
    await expect(asks, `${where}: no «اعرضه بلغتي» before the deploy`).toHaveCount(0)
    await expect(page.getByTestId('anylang-rich')).toHaveCount(0)
  } else {
    expect(await asks.count(), `${where}: «اعرضه بلغتي» once the Worker says anyrich`).toBeGreaterThan(0)
    const b = asks.first()
    await b.scrollIntoViewIfNeeded()
    await expect(b).toBeVisible()
    await b.click()
    if (mode === 'served-404') {
      await expect(page.locator('.al-line[role="status"]').first()).toBeVisible()
      await expect(page.getByTestId('anylang-rich')).toHaveCount(0)
    } else {
      const t = page.getByTestId('anylang-rich').first()
      await expect(t).toBeVisible()
      await expect(t).toHaveAttribute('lang', 'kk')
      await expect(t.locator('.al-mark')).toBeVisible()
      await expect(t.getByTestId('anylang-rich-ar')).toHaveAttribute('lang', 'ar')
      await expect(t.getByTestId('anylang-rich-beside')).toContainText('so invoke Him by them')
    }
    expect(asked.length).toBeGreaterThan(0)
    // by id, never a text
    expect(JSON.parse(asked[0].split(' ').slice(1).join(' '))).toEqual(expect.objectContaining({ lang: LANG, id: expect.any(String) }))
    expect(Object.keys(JSON.parse(asked[0].split(' ').slice(1).join(' '))).sort()).toEqual(['id', 'lang', 'support'])
  }
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(sw).toBeLessThanOrEqual(iw)
  expect(errors, `${where}: page errors`).toEqual([])
}

for (const mode of ['before', 'served-404', 'served-answer'] as const)
  test.describe(`${LANG} at 390, ${mode}`, () => {
    test('the name card (99): its explanation', async ({ page }) => {
      const errors: string[] = []
      const asked: string[] = []
      await server(page, mode, errors, asked)
      await namesRoute(page)
      await page.goto(`/today/name/99?lang=${LANG}&theme=light`)
      await welcomed(page)
      await expect(page.getByTestId('name-page')).toHaveAttribute('data-n', '99')
      await expect(page.getByTestId('name-quoted-meaning').first()).toBeVisible()
      await check(page, mode, errors, asked, 'name 99')
    })

    test('the mawaqif note (crescent)', async ({ page }) => {
      const errors: string[] = []
      const asked: string[] = []
      await server(page, mode, errors, asked)
      await page.goto(`/mawaqif/crescent?lang=${LANG}&theme=light`)
      await welcomed(page)
      await expect(page.getByTestId('mq-note')).toBeVisible()
      await check(page, mode, errors, asked, 'mawaqif crescent')
    })

    // the lessons' texts from the server under test (by id), on vite dev with no CSP wrapper (lesson-helpers' openLesson
    // serves the production CSP, which refuses vite dev's own inline scripts)
    for (const [id, query] of [
      ['wudu', ''],
      ['hajj', ''],
      ['prayer', '&prayer=fajr'],
    ] as const)
      test(`the ${id} lesson: a scholar's words`, async ({ page }) => {
        test.setTimeout(180_000)
        const errors: string[] = []
        const asked: string[] = []
        await server(page, mode, errors, asked)
        // the first step from 2 with a scholar's excerpt slot (prayer: rakah by rakah, so searched)
        let found = 0
        for (let s = 2; s < 16 && !found; s++) {
          await page.goto(`/today/lesson/${id}?lang=${LANG}&theme=light${query}&step=${s}&still=1`)
          await welcomed(page)
          await expect(page.locator(`#lsn-${id}[data-ready="1"]`)).toBeAttached({ timeout: 30_000 })
          await expect(page.locator(`#lsn-${id} .lsn-pending`)).toHaveCount(0, { timeout: 30_000 })
          if ((await page.locator('.lsn-rich').count()) > 0) found = s
        }
        expect(found, `a step of ${id} with a scholar's words`).toBeGreaterThan(0)
        await check(page, mode, errors, asked, `${id} step ${found}`)
      })
  })
