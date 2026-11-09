import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add157 §1: the names page numbers all 99 of «القواعد المثلى» (98 rows: a pair on one row, «٩١–٩٢»),
// and a name card says its place «٩٨ من ٩٩» and shows the readings rewritten from the scholars' quoted words, each with
// its book, page and link, the plain reading beside the words it simplifies. The names routes come from this branch's
// data (data/names-daily.json, data/names-quoted.json), as worker/src/names-day.ts sends them with NAMES_READINGS on;
// every other text (the ayat, the hadiths) from the server under test.
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231
//   BASE_URL=http://localhost:5231 npx playwright test v2-0072-names-157 --project=mobile
test.use({ serviceWorkers: 'block' })
const ROOT = path.resolve(import.meta.dirname, '../..')
type Entry = { n: number; name: string; num: [number, number] | null; readings: unknown; pair?: unknown }
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-daily.json'), 'utf8')) as { count: number; epoch: string; entries: Entry[]; appendix: { n: number; name: string; note: string }[] }
const QUOTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-quoted.json'), 'utf8')).entries as Record<string, Record<string, unknown>>
const ar = (n: number) => new Intl.NumberFormat('ar-SA-u-nu-arab', { useGrouping: false }).format(n)

async function names(page: Page) {
  await page.route('**/api/names/**', async (route) => {
    const u = new URL(route.request().url())
    const n = DATA.entries.length
    const one = (k: number) => {
      // `pair` (add-on 0072-add158 §1.4) beside the readings, never inside the entry, as the server sends it.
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

test('the names page: all 99 numbered, 1 to 99, on 99 rows (add158: المانع the last, no number); a pair on one row; الحفي and المحسن no longer in the appendix', async ({ page }) => {
  await page.goto('/today/names?lang=ar&theme=light')
  const list = page.getByTestId('names-list')
  await expect(list.locator('li')).toHaveCount(99)
  await expect(page.getByTestId('names-order')).toContainText(ar(99))
  const nums = await list.locator('.nm-n').allTextContents()
  const shown = nums.flatMap((t) => {
    const m = t.split('–').map((x) => Number(x.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660))))
    return t ? (m.length === 2 ? Array.from({ length: m[1] - m[0] + 1 }, (_, k) => m[0] + k) : m) : []
  })
  expect(shown).toEqual(Array.from({ length: 99 }, (_, k) => k + 1))
  await expect(list.locator('a[data-n="91"] .nm-n')).toHaveText(`${ar(91)}–${ar(92)}`)
  await expect(list.locator('a[data-n="97"] .nm-n')).toHaveText(ar(98))
  await expect(list.locator('a[data-n="98"] .nm-n')).toHaveText(ar(99))
  await expect(list.locator('a[data-n="97"]')).toContainText('الحفي')
  await expect(list.locator('a[data-n="99"]')).toContainText('المانع')
  await expect(list.locator('a[data-n="99"] .nm-n')).toHaveText('')
  await expect(page.getByTestId('names-appendix').locator('.nm-name')).not.toContainText(['الحفي', 'المحسن'])
})

test('a name card: «٩٨ من ٩٩», and its readings from the scholars’ quoted words, each with its book, page and link', async ({ page }) => {
  await page.goto('/today/name/97?lang=ar&theme=light')
  const card = page.getByTestId('name-day').first()
  await expect(card.getByTestId('name-line')).toContainText(`${ar(98)} من ${ar(99)}`)
  const meaning = card.getByTestId('name-quoted-meaning')
  await expect(meaning).toContainText('وإن كان عندنا تردد في إدخال (الحفي)')
  await expect(meaning.locator('a[href="https://shamela.ws/book/8874/20#p3"]')).toHaveCount(1)
  await expect(meaning).toContainText('ص١٦')
  // The plain reading: each sentence with the words it simplifies beside it.
  const easy = card.getByTestId('name-quoted-easy')
  await expect(easy.locator('.nc-simple')).toHaveCount(3)
  for (const s of await easy.locator('.nc-simple').all()) await expect(s.locator('.nc-quote')).toHaveCount(1)
  // The deeper reading: the evidence ayah from our data, and the dua by the names (al-Saʿdi on al-Aʿraf 180).
  const deep = card.getByTestId('name-quoted-deep')
  await expect(deep.locator('[data-part="ayah"][data-id="quran:19:47"]')).toHaveCount(1)
  await expect(deep).toContainText('فيدعى في كل مطلوب بما يناسب ذلك المطلوب')
  // The old heading of the app's own reading is gone from this card.
  await expect(card).not.toContainText('شرح تعليمي أعدّه التطبيق، وليس نقلًا عن العلماء')
})

test('every card now has them: card 1, «١ من ٩٩», its three parts, and no «شرح تعليمي أعدّه التطبيق»', async ({ page }) => {
  await page.goto('/today/name/1?lang=ar&theme=light')
  const card = page.getByTestId('name-day').first()
  await expect(card.getByTestId('name-line')).toContainText(`${ar(1)} من ${ar(99)}`)
  for (const part of ['meaning', 'easy', 'deep']) await expect(card.getByTestId(`name-quoted-${part}`)).toBeVisible()
  await expect(card).not.toContainText('شرح تعليمي أعدّه التطبيق، وليس نقلًا عن العلماء')
})

test('the label above the quoted words is in the reader’s language and direction: «Meaning:», never «:Meaning» (shots-12)', async ({ page }) => {
  await page.goto('/today/name/1?lang=en&theme=light')
  const label = page.getByTestId('name-day').first().getByTestId('name-quoted-meaning').locator('.nc-label').first()
  await expect(label).toHaveText('Meaning:')
  expect(await label.evaluate((el) => getComputedStyle(el).direction)).toBe('ltr')
  await expect(label).not.toHaveAttribute('dir', 'rtl')
})
