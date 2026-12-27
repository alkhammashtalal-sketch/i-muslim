import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { DIST, nativeApp, type NetAnswer } from './helpers/native-offline'
import ar from '../src/i18n/ar'
import { appOpen, pastJourney } from './past-welcome'

// «ماذا لو سقط الخادم كله (الأذان، المصحف، الأذكار، القبلة تعمل؟)» (24 December 2026, relay/w1/topics/final-review-1224.md
// أ2): the native build with a phone that has its connection and a server that is not there, in three ways: the Worker
// gone (Cloudflare's own 404, as read that day: plain text, no CORS header), failing on every request, and taking each
// request without ever answering. Every screen of worship opens with its content, with no alert; «اسأل» says it politely.
//   cd web && npm run build:native && BASE_URL=http://localhost:4141 npx playwright test e2e/server-down-1224.spec.ts --project mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!fs.existsSync(path.join(DIST, 'offline/manifest.json')), 'the native build (npm run build:native) first')
test.skip(({ isMobile }) => !isMobile, 'the phone app: mobile project only')
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })

const DOWN: Record<string, NetAnswer> = {
  gone: { status: 404, body: 'error code: 1042', type: 'text/plain', cors: false },
  failing: { status: 500, body: '{"ok":false,"error":"internal"}' },
  silent: { body: '', silent: true },
}
/** Our server is the workers.dev origin the app is built with; every other origin is refused, as in the offline tests. */
const down = (a: NetAnswer, asked: string[]) => (u: URL) => {
  if (!u.pathname.startsWith('/api/')) return null
  asked.push(u.pathname)
  return a
}
/** The app's own copy of an answer, and whether the page shows a run of its words (spaces aside: words may be buttons). */
const copy = <T,>(rel: string) => JSON.parse(fs.readFileSync(path.join(DIST, 'offline', rel), 'utf8')) as T
/** A sura as the reader writes it: the Complex's own words where the build has its file (outside git), else the app's copy. */
const sura = (n: number) => {
  const own = path.join(DIST, 'uthmani/hafs.json')
  if (!fs.existsSync(own)) return copy<{ ayat: { text: string }[] }>(`sura/${n}.json`).ayat.map((x) => x.text)
  const suras = (JSON.parse(fs.readFileSync(own, 'utf8')) as { suras: { sura: number; ayat: { words: string[] }[] }[] }).suras
  return suras.find((s) => s.sura === n)!.ayat.map((x) => x.words.join(' '))
}
const runs = (text: string) => {
  const w = text.split(/\s+/).filter(Boolean)
  return w.length <= 4 ? [w.join('')] : w.slice(0, -4).map((_, i) => w.slice(i, i + 5).join(''))
}
const shows = (page: Page, texts: () => string[], atLeast: number) =>
  expect
    .poll(async () => {
      const seen = (await page.locator('body').innerText()).replace(/\s+/g, '')
      return texts().filter((t) => runs(t).some((r) => seen.includes(r))).length
    }, { timeout: 25_000 })
    .toBeGreaterThanOrEqual(atLeast)
async function open(page: Page, url: string) {
  await pastJourney(page)
  await page.goto(url)
  const start = page.getByTestId('welcome-start')
  if (await start.waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    await start.click()
    await start.waitFor({ state: 'hidden' })
    await appOpen(page)
  }
}

for (const [how, answer] of Object.entries(DOWN)) {
  test(`the server ${how}: every screen of worship opens with its content and no alert`, async ({ context, page }) => {
    test.setTimeout(300_000)
    const asked: string[] = []
    await nativeApp(context, page, { lang: 'ar', online: true, net: down(answer, asked) })
    // a silent server has eight seconds before the phone answers (offline.ts timeoutMs)
    const soon = { timeout: 25_000 }
    const main = page.locator('main').first()
    const calm = async (url: string) => expect((await page.locator('[role="alert"]:visible').allInnerTexts()).filter((t) => t.trim()), url).toEqual([])
    const screens: [string, () => Promise<void>][] = [
      ['/', () => expect(page.locator('.yd-frame[data-card="ayah"] > [data-yd-head]')).toBeVisible(soon)],
      ['/today/times', () => expect(main).toContainText('الفجر', soon)],
      ['/today/qibla', () => expect(main).toContainText('القبلة', soon)],
      ['/today/calendar', () => expect(main).toContainText(/14\d\d|١٤[٠-٩]{2}/, soon)],
      ['/today/adhkar?part=morning', () => shows(page, () => copy<{ items: { text: string }[] }>('adhkar/301.ar.json').items.map((x) => x.text), 3)],
      ['/today/tasbih', () => expect(main).toContainText('سُبْحَانَ اللهِ', soon)],
      ['/today/names', () => expect(main).toContainText('الأحد', soon)],
      ['/quran/112', () => shows(page, () => sura(112), 4)],
      ['/quran/2/255', () => expect(page.getByRole('dialog').getByRole('button', { name: /الميسر/ }).first()).toBeAttached(soon)],
      // a print's own pages come from Quran Foundation through our server: a new app reads the Complex's text, and a page of the
      // mushaf opens its sura there with that page first (Al Imran 1 to 9)
      ['/quran/page/50', async () => {
        await expect(page.getByRole('region', { name: 'صفحة ٥٠' })).toBeInViewport({ timeout: 25_000 })
        await shows(page, () => sura(3).slice(0, 9), 9)
      }],
      ['/hadith/65351', () => expect(page.locator('.hd-page p[lang="ar"]').first()).toBeVisible(soon)],
    ]
    for (const [url, shown] of screens) {
      await test.step(url, async () => {
        await open(page, `${url}${url.includes('?') ? '&' : '?'}lang=ar`)
        await shown()
        await calm(url)
      })
    }
    // the server was really asked, and really did not answer
    expect(asked.length).toBeGreaterThan(0)
  })
}

for (const how of ['gone', 'failing'] as const)
  test(`the server ${how}: «اسأل» says it in one polite line, with the button to ask again`, async ({ context, page }) => {
    await nativeApp(context, page, { lang: 'ar', online: true, net: down(DOWN[how], []) })
    await open(page, '/?lang=ar')
    await page.locator('#q:visible').fill('ما أركان الإسلام؟')
    await page.locator('button.send:visible').click()
    const card = page.locator('.turn:last-child article.card')
    await expect(card).toContainText(how === 'gone' ? ar.errConnection : ar.errServer, { timeout: 30_000 })
    await expect(card.getByRole('button', { name: ar.retry })).toBeVisible()
  })
