import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add158 §1.4 (Talal: «المعطي» و«المانع» بطاقتان، والعدد 99، وفي كل منهما سطر «يقرنهما السعدي» بمصدره):
// each of the two cards shows, at the head of «معنى الاسم عند العلماء», the line «يقرنهما السعدي» with al-Saʿdi's words
// letter for letter, his book, page and link, and the way to the other card; المانع is card 99 with no place among the
// 99 (it is not in the list of «القواعد المثلى»). The names routes come from this branch's data as
// worker/src/names-day.ts sends them with NAMES_READINGS on; every other text from the server under test.
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231
//   BASE_URL=http://localhost:5231 npx playwright test v2-0072-names-158 --project=mobile
//   SHOTS=<dir> also writes the two Arabic cards' pictures there (the report's).
test.use({ serviceWorkers: 'block' })
const ROOT = path.resolve(import.meta.dirname, '../..')
type Entry = { n: number; name: string; num: [number, number] | null; readings: unknown; pair?: unknown }
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-daily.json'), 'utf8')) as { count: number; epoch: string; entries: Entry[]; appendix: unknown[] }
const QUOTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-quoted.json'), 'utf8')).entries as Record<string, Record<string, unknown>>
const ar = (n: number) => new Intl.NumberFormat('ar-SA-u-nu-arab', { useGrouping: false }).format(n)
const SHAMELA = 'https://shamela.ws/book/10090/109#p4'

/** The report's picture: the card from its header down to the end of the line «يقرنهما السعدي». */
async function shot(page: Page, file: string) {
  const card = page.getByTestId('name-day').first()
  await card.getByTestId('name-pair').scrollIntoViewIfNeeded()
  const a = (await card.boundingBox())!
  const b = (await card.getByTestId('name-pair').boundingBox())!
  const y = a.y + (await page.evaluate(() => window.scrollY))
  await page.screenshot({ path: path.join(process.env.SHOTS!, file), fullPage: true, clip: { x: a.x, y, width: a.width, height: b.y + b.height - a.y + 24 } })
}

async function names(page: Page) {
  await page.route('**/api/names/**', async (route) => {
    const u = new URL(route.request().url())
    const n = DATA.entries.length
    const one = (k: number) => {
      const { readings, pair, ...entry } = DATA.entries[k]
      const q = QUOTED[String(entry.n)]
      return { entry, readings, ...(pair ? { pair } : {}), ...(q ? { quoted: { meaning: q.meaning, easy: q.easy, deep: q.deep } } : {}) }
    }
    const ref = (k: number) => ({ n: DATA.entries[(k + n) % n].n, name: DATA.entries[(k + n) % n].name })
    let body: unknown
    if (u.pathname === '/api/names/list') body = { count: DATA.count, cards: n, entries: DATA.entries.map((e) => ({ n: e.n, name: e.name, num: e.num })), appendix: DATA.appendix }
    else if (/^\/api\/names\/entry\/\d+$/.test(u.pathname)) {
      const k = Number(u.pathname.split('/').pop()) - 1
      body = { index: k, count: DATA.count, cards: n, ...one(k), prev: ref(k - 1), next: ref(k + 1) }
    } else {
      const day = u.searchParams.get('day') ?? new Date().toISOString().slice(0, 10)
      const d = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${DATA.epoch}T00:00:00Z`)) / 86_400_000)
      const k = ((d % n) + n) % n
      body = { day, index: k, count: DATA.count, cards: n, ...one(k) }
    }
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'cache-control': 'no-store' }, body: JSON.stringify(body) }).catch(() => undefined)
  })
}

test.beforeEach(async ({ page }) => {
  await names(page)
})

test('ar: المعطي, «٩٥ من ٩٩», the line «يقرنهما السعدي» with his words, page and link, and the way to المانع', async ({ page }) => {
  await page.goto('/today/name/93?lang=ar&theme=light')
  const card = page.getByTestId('name-day').first()
  await expect(card.getByTestId('name-line')).toContainText(`${ar(95)} من ${ar(99)}`)
  const pair = card.getByTestId('name-pair')
  await expect(pair).toBeVisible()
  await expect(pair.locator('.nc-label')).toHaveText('يقرنهما السعدي')
  await expect(pair.locator('.nc-quote-text')).toHaveText('المعطي المانع هذه من الأسماء المتقابلة التي لا ينبغي أن يثني على الله بها إلا كل واحد منها مع الآخر لأن الكمال المطلق من اجتماع الوصفين')
  await expect(pair).toContainText('عبد الرحمن بن ناصر السعدي')
  await expect(pair).toContainText('تفسير أسماء الله الحسنى')
  await expect(pair).toContainText('ص٢٣٤')
  await expect(pair.locator(`a[href="${SHAMELA}"]`)).toHaveCount(1)
  // At the head of the meaning, before the readings.
  const meaning = card.locator('[data-sec="meaning"]')
  await expect(meaning.getByTestId('name-pair')).toHaveCount(1)
  const link = pair.getByTestId('name-pair-link')
  await expect(link).toHaveText('انتقل إلى «المانع»')
  await expect(link).toHaveAttribute('href', '/today/name/99')
  if (process.env.SHOTS) await shot(page, 'name-93-al-muti-ar.png')
  await link.click()
  await expect(page).toHaveURL(/\/today\/name\/99/)
  const other = page.getByTestId('name-day').first()
  await expect(other).toHaveAttribute('data-n', '99')
})

test('ar: المانع, card 99 with no place among the 99, its three parts, and the line back to المعطي', async ({ page }) => {
  await page.goto('/today/name/99?lang=ar&theme=light')
  const card = page.getByTestId('name-day').first()
  await expect(card.locator('.nc-name')).toHaveText('المانع')
  await expect(card.getByTestId('name-line')).toHaveText('اسم من أسماء الله')
  const pair = card.getByTestId('name-pair')
  await expect(pair.locator('.nc-label')).toHaveText('يقرنهما السعدي')
  await expect(pair.locator(`a[href="${SHAMELA}"]`)).toHaveCount(1)
  await expect(pair.getByTestId('name-pair-link')).toHaveText('انتقل إلى «المعطي»')
  await expect(pair.getByTestId('name-pair-link')).toHaveAttribute('href', '/today/name/93')
  for (const part of ['meaning', 'easy', 'deep']) await expect(card.getByTestId(`name-quoted-${part}`)).toBeVisible()
  await expect(card.getByTestId('name-quoted-meaning')).toContainText('وهو الذي يعطيها لمن شاء ويمنعها من يشاء بحكمته ورحمته')
  await expect(card.getByTestId('name-quoted-meaning').locator('a[href="https://shamela.ws/book/10090/109#p5"]')).toHaveCount(1)
  // Its neighbours: المحسن before it, the first card after it.
  await expect(card.getByTestId('name-prev')).toContainText('المحسن')
  await expect(card.getByTestId('name-next')).toContainText('الصمد')
  if (process.env.SHOTS) await shot(page, 'name-99-al-mani-ar.png')
})

test('en: the label in the reader’s language, al-Saʿdi’s words in Arabic as in their source', async ({ page }) => {
  await page.goto('/today/name/99?lang=en&theme=light')
  const pair = page.getByTestId('name-day').first().getByTestId('name-pair')
  await expect(pair.locator('.nc-label')).toHaveText('Al-Saʿdi pairs the two names')
  await expect(pair.locator('.nc-quote')).toHaveAttribute('lang', 'ar')
  await expect(pair.getByTestId('name-pair-link')).toHaveText('Go to «المعطي»')
})

test('no other card has the line', async ({ page }) => {
  await page.goto('/today/name/94?lang=ar&theme=light')
  const card = page.getByTestId('name-day').first()
  await expect(card.getByTestId('name-quoted-meaning')).toBeVisible()
  await expect(card.getByTestId('name-pair')).toHaveCount(0)
})
