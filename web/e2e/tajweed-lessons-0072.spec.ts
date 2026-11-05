import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { check } from './fit-check'

// «دروس التجويد», on by default in 1.2 (add-ons 0072-add147 §4, 0072-add148): the poem «تحفة الأطفال» and al-Dabbaa's commentary from
// shamela.ws 9632, and the IslamHouse books outside Arabic. Every text on the page is its item in
// public/tajweed/tuhfa.json byte for byte, each page's texts under its reference; no audio; no side scroll at 390.
// Needs the built data (scripts/ingest/tajweed-build.mjs; outside git) and a server whose switch is not off:
//   cd web && VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5241 --strictPort
//   BASE_URL=http://localhost:5241 SHOTS=<dir> npx playwright test e2e/tajweed-lessons-0072.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'a local server with the flag, never a deployed link')

const DATA = path.resolve(import.meta.dirname, '../public/tajweed/tuhfa.json')
const HAVE = fs.existsSync(DATA)
const SHOTS = process.env.SHOTS ?? ''
type Item = { id: string; kind: string; text: string; ref: { page_id: number; page: string; url: string } }
type Data = {
  book: { url: string; card: string[]; title_page: Item[] }
  sections: { id: string; toc_title: string; items: Item[] }[]
  islamhouse: { lang: string; id: number; kind: string; url: string; title: string; lines: { label: string; names: string[]; kind: string }[] }[]
}
const data = (HAVE ? JSON.parse(fs.readFileSync(DATA, 'utf8')) : null) as Data

test.skip(!HAVE, 'no built data (node scripts/ingest/tajweed-build.mjs)')
test.skip(({ isMobile }) => !isMobile, 'mobile at 390')

type Watch = { errors: string[]; outside: string[] }
async function open(page: Page, lang: string, step = 0): Promise<Watch> {
  const w: Watch = { errors: [], outside: [] }
  page.on('console', (m) => m.type() === 'error' && w.errors.push(m.text()))
  page.on('pageerror', (e) => w.errors.push(e.message))
  const origin = new URL(process.env.BASE_URL ?? 'http://localhost').origin
  page.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith(origin) && !/^(data|blob):/.test(u)) w.outside.push(u)
  })
  await page.goto(`/today/lesson/tajweed?lang=${lang}&theme=light${step ? `&step=${step}` : ''}`)
  await expect(page.locator('#lsn-tajweed[data-ready="1"]')).toBeAttached({ timeout: 30_000 })
  await page.evaluate(() => document.fonts.ready)
  return w
}

/** Every element with data-ref holds its source text byte for byte; returns how many were checked. */
async function textsAreTheSource(page: Page) {
  const want = new Map<string, string>()
  for (const t of data.book.title_page) want.set(t.id, t.text)
  data.sections.forEach((s, i) => {
    want.set(`toc:${i}`, s.toc_title)
    for (const it of s.items) want.set(it.id, it.text)
  })
  data.book.card.forEach((l, i) => want.set(`card:${i}`, l))
  for (const b of data.islamhouse) {
    want.set(`ih:${b.lang}:${b.id}:title`, b.title)
    b.lines.forEach((l, i) => {
      want.set(`ih:${b.lang}:${b.id}:l${i}`, l.label)
      l.names.forEach((n, j) => want.set(`ih:${b.lang}:${b.id}:l${i}:${j}`, n))
    })
  }
  const shown = await page.locator('#lsn-tajweed [data-ref]').evaluateAll((els) => els.map((e) => ({ ref: (e as HTMLElement).dataset.ref!, text: e.textContent ?? '' })))
  for (const s of shown) expect(Buffer.from(s.text), s.ref).toEqual(Buffer.from(want.get(s.ref) ?? '\u0000not in the data'))
  return shown.length
}

async function noSideScroll(page: Page) {
  const r = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, w: window.innerWidth }))
  expect(r.doc).toBeLessThanOrEqual(r.w)
}

async function shotWhole(page: Page, file: string) {
  if (!SHOTS) return
  const vp = page.viewportSize()!
  const h = await page.evaluate(() => document.querySelector('.dt-screen')?.scrollHeight ?? document.documentElement.scrollHeight)
  await page.setViewportSize({ width: vp.width, height: Math.min(h + 8, 14_000) })
  await page.waitForTimeout(500)
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, file) })
  await page.setViewportSize(vp)
}

test('the Quran index offers the lessons, and back returns to it', async ({ page }) => {
  await page.goto('/quran?lang=ar&theme=light')
  const link = page.getByTestId('tajweed-lessons-link').getByRole('link', { name: 'دروس التجويد' })
  await expect(link).toBeVisible({ timeout: 30_000 })
  await link.click()
  await expect(page).toHaveURL(/\/today\/lesson\/tajweed/)
  await expect(page.locator('#lsn-tajweed[data-ready="1"]')).toBeAttached({ timeout: 30_000 })
  await expect(page.locator('.dt-head h1')).toHaveText('دروس التجويد')
  await page.locator('.dt-head .v2-icon-btn').click()
  await expect(page).toHaveURL(/\/quran(\?|$)/)
})

test('Arabic: the title page, the ten sections by the book’s contents, and the source’s card, as the source writes them', async ({ page }) => {
  const w = await open(page, 'ar')
  await expect(page.locator('#lsn-tajweed .tj-map button')).toHaveCount(data.sections.length)
  expect(await textsAreTheSource(page)).toBeGreaterThanOrEqual(data.book.title_page.length + data.sections.length + data.book.card.length)
  // our words in the Arabic interface: no Latin letter, no exclamation mark
  const ours = await page.locator('#lsn-tajweed').evaluate((el) => {
    const c = el.cloneNode(true) as HTMLElement
    c.querySelectorAll('[data-ref]').forEach((x) => x.remove())
    return c.textContent ?? ''
  })
  expect(ours).not.toMatch(/[A-Za-z!]/)
  await expect(page.locator('#lsn-tajweed .tj-src a').first()).toHaveAttribute('href', data.book.title_page[0].ref.url)
  await expect(page.locator('#lsn-tajweed footer .tj-src a')).toHaveAttribute('href', data.book.url)
  await noSideScroll(page)
  expect(w.errors).toEqual([])
  expect(w.outside).toEqual([])
  await shotWhole(page, 'tajweed-list-ar-390.png')
})

test('Arabic: every section, every verse, heading and note byte for byte, each page’s texts under its reference', async ({ page }) => {
  const w = await open(page, 'ar', 1)
  for (let n = 1; n <= data.sections.length; n++) {
    const sec = data.sections[n - 1]
    await expect(page.locator(`#lsn-tajweed article[data-section="${sec.id}"]`)).toBeVisible()
    await expect(page.locator('#lsn-tajweed .tj-count')).toHaveText(`الباب ${(n).toLocaleString('ar-u-nu-arab')} من ${data.sections.length.toLocaleString('ar-u-nu-arab')}`)
    // all of the section's items, in its order
    const refs = await page.locator('#lsn-tajweed article [data-ref]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.ref))
    expect(refs, sec.id).toEqual(sec.items.map((i) => i.id))
    expect(await textsAreTheSource(page)).toBeGreaterThan(0)
    // each run of one page ends with that page's reference
    const pages = [...new Set(sec.items.map((i) => i.ref.page_id))]
    const links = await page.locator('#lsn-tajweed article .tj-src a').evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).getAttribute('href')))
    expect(links.length, sec.id).toBe(pages.length)
    links.forEach((l, i) => expect(l, sec.id).toMatch(new RegExp(`^https://shamela\\.ws/book/9632/${pages[i]}#p\\d+$`)))
    await noSideScroll(page)
    if (n === 2) await shotWhole(page, 'tajweed-section-2-ar-390.png')
    if (n === 9) await shotWhole(page, 'tajweed-section-9-ar-390.png')
    if (n < data.sections.length) await page.getByRole('button', { name: 'التالي' }).click()
  }
  await expect(page.getByRole('button', { name: 'التالي' })).toBeDisabled()
  await expect(page).toHaveURL(new RegExp(`step=${data.sections.length}`))
  await page.getByRole('button', { name: 'كل الأبواب' }).click()
  await expect(page.locator('#lsn-tajweed .tj-map')).toBeVisible()
  // nothing to hear: no audio element, no voice (CLAUDE.md §11)
  expect(await page.locator('audio, video, .lsn-listen').count()).toBe(0)
  expect(w.errors).toEqual([])
  expect(w.outside).toEqual([])
})

test('a verse is laid as two halves, one under the other at 390, the « ... » kept in its text but not shown', async ({ page }) => {
  await open(page, 'ar', 1)
  const v = page.locator('#lsn-tajweed .tj-bait').first()
  // the text's own boxes (a range), not the halves' blocks: the first half to the right, the second to the left
  const [a, b, box] = await v.evaluate((p) => {
    const r = (e: Element) => {
      const g = document.createRange()
      g.selectNodeContents(e)
      return g.getBoundingClientRect().toJSON() as DOMRect
    }
    const [x, y] = [...p.querySelectorAll('.tj-sh')]
    return [r(x), r(y), p.getBoundingClientRect().toJSON() as DOMRect]
  })
  expect(b.top).toBeGreaterThanOrEqual(a.bottom - 1)
  expect(Math.abs(a.right - box.right)).toBeLessThan(2)
  expect(Math.abs(b.left - box.left)).toBeLessThan(2)
  await expect(v.locator('.tj-sep')).toBeHidden()
  // the halves' lines do not touch: the line box is at least twice the font size
  const lh = await v.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight) / parseFloat(getComputedStyle(e).fontSize))
  expect(lh).toBeGreaterThanOrEqual(2)
})

for (const [lang, n] of [
  ['en', 3],
  ['ur', 1],
] as const) {
  test(`${lang}: the Arabic original first, then the IslamHouse books in ${lang} with their titles and contributors as their pages give them`, async ({ page }) => {
    const w = await open(page, lang)
    const box = page.getByTestId('tajweed-books')
    await expect(box.locator('li')).toHaveCount(n)
    const books = data.islamhouse.filter((b) => b.lang === lang)
    const hrefs = await box.locator('.tj-src a').evaluateAll((els) => els.map((e) => e.getAttribute('href')))
    expect(hrefs).toEqual(books.map((b) => b.url))
    expect(await textsAreTheSource(page)).toBeGreaterThan(0)
    // the Arabic comes first: the title page above the books
    const [t, bx] = await Promise.all([page.locator('#lsn-tajweed .tj-title').boundingBox(), box.boundingBox()])
    expect(t!.y).toBeLessThan(bx!.y)
    if (lang === 'ur') await expect(page.locator('#lsn-tajweed .tj-mt')).toBeVisible()
    else await expect(page.locator('#lsn-tajweed .tj-mt')).toHaveCount(0)
    await noSideScroll(page)
    expect(w.errors).toEqual([])
    expect(w.outside).toEqual([])
    await shotWhole(page, `tajweed-list-${lang}-390.png`)
  })
}

test('the address keeps the section: a section opens from it, and an unknown one is the list', async ({ page }) => {
  await open(page, 'ar', 7)
  await expect(page.locator(`#lsn-tajweed article[data-section="${data.sections[6].id}"]`)).toBeVisible()
  await open(page, 'ar', 99)
  await expect(page.locator('#lsn-tajweed .tj-map')).toBeVisible()
})

// add-on 0072-add148: compatibility and performance. Apple's «Larger Text» (200%) with nothing wider than its box, a
// 320 px phone, the time to the lesson and to each section, and the page's memory after every section is opened.
const METRICS: Record<string, unknown> = {}
test.afterAll(() => {
  if (SHOTS && Object.keys(METRICS).length) fs.writeFileSync(path.join(SHOTS, 'metrics.json'), JSON.stringify(METRICS, null, 1) + '\n')
})

for (const [lang, width] of [
  ['ar', 390],
  ['ar', 320],
  ['en', 320],
] as const) {
  test(`${lang} at ${width} px and 200% text: nothing wider than its box, no ellipsis, no side scroll, in the list and every section`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 })
    await page.addInitScript(() => {
      const apply = () => (document.documentElement ? (document.documentElement.style.setProperty('font-size', '200%', 'important'), true) : false)
      if (!apply()) {
        const mo = new MutationObserver(() => apply() && mo.disconnect())
        mo.observe(document, { childList: true, subtree: true })
      }
    })
    await open(page, lang)
    const found: string[] = []
    found.push(...(await page.evaluate(check)).map((x) => `list: ${x}`))
    await noSideScroll(page)
    for (let n = 1; n <= data.sections.length; n++) {
      await page.locator('#lsn-tajweed .tj-map button').nth(n - 1).click()
      await expect(page.locator(`#lsn-tajweed article[data-section="${data.sections[n - 1].id}"]`)).toBeVisible()
      found.push(...(await page.evaluate(check)).map((x) => `section ${n}: ${x}`))
      await noSideScroll(page)
      await page.locator('#lsn-tajweed .tj-back button').click()
    }
    expect(found).toEqual([])
    if (lang === 'ar' && width === 390) {
      await page.locator('#lsn-tajweed .tj-map button').nth(1).click()
      await shotWhole(page, 'tajweed-section-2-ar-390-text200.png')
    }
  })
}

test('a 320 px phone: the lesson opens fast, each section fast, and the page stays small in memory', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage').catch(() => {})
    const m = (await cdp.send('Performance.getMetrics')).metrics
    return Math.round((m.find((x) => x.name === 'JSHeapUsedSize')?.value ?? 0) / 1024 / 1024 * 10) / 10
  }
  // the app first (its own chunks), then the lesson from the Quran index, as a reader comes to it
  await page.goto('/quran?lang=ar&theme=light')
  await expect(page.getByTestId('tajweed-lessons-link')).toBeVisible({ timeout: 30_000 })
  const before = await heap()
  const t0 = Date.now()
  await page.getByTestId('tajweed-lessons-link').getByRole('link').click()
  await expect(page.locator('#lsn-tajweed[data-ready="1"] .tj-map')).toBeVisible({ timeout: 30_000 })
  const toLesson = Date.now() - t0
  const steps: number[] = []
  await page.locator('#lsn-tajweed .tj-map button').first().click()
  for (let n = 1; n <= data.sections.length; n++) {
    await expect(page.locator(`#lsn-tajweed article[data-section="${data.sections[n - 1].id}"]`)).toBeVisible()
    if (n < data.sections.length) {
      const t = Date.now()
      await page.getByRole('button', { name: 'التالي' }).click()
      await expect(page.locator(`#lsn-tajweed article[data-section="${data.sections[n].id}"]`)).toBeVisible()
      steps.push(Date.now() - t)
    }
  }
  const after = await heap()
  const dom = await page.evaluate(() => document.querySelectorAll('*').length)
  Object.assign(METRICS, { width: 320, server: process.env.BASE_URL, build: process.env.METRICS_BUILD ?? '', toLessonMs: toLesson, sectionMs: steps, sectionMsMax: Math.max(...steps), heapBeforeMB: before, heapAfterMB: after, heapGrowthMB: Math.round((after - before) * 10) / 10, domElements: dom })
  // the budgets (loose enough for the unbundled dev server): the lesson within 5 s (its chunk and data on first open), a section
  // within 1 s, the heap's growth for the whole lesson under 15 MB, and a page of fewer than 3,000 elements
  expect(toLesson).toBeLessThan(5000)
  expect(Math.max(...steps)).toBeLessThan(1000)
  expect(after - before).toBeLessThan(15)
  expect(dom).toBeLessThan(3000)
  await noSideScroll(page)
})
