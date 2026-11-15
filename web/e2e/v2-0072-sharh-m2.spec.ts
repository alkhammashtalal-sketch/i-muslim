import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import fixture from './fixtures/hadith-65509-ar.json' with { type: 'json' }
import { STRINGS } from '../src/i18n'
import { HADITH } from '../src/v2/hadith/strings'

// «معناه» on the hadith page (item A2 of 1.3; decisions-1.3 #82): HadeethEnc's Arabic explanation and benefits, and
// under each our reviewed translation in the reader's language from its static file (web/public/sharh/<lang>/<id>.json,
// scripts/translate/publish-sharh-m2.mjs), marked «ترجمة آلية», the hadith's own words kept in Arabic in Naskh inside
// the line, and HadeethEnc named and linked. Hadith 65509 (the fasting calendar, set (ج)): the Arabic row from
// e2e/fixtures/hadith-65509-ar.json, its translations read from web/public/sharh as published. A language whose
// HadeethEnc row has its own explanation (4560 from data/samples, English) shows that, and nothing of ours; Arabic shows
// nothing new.
//   BASE_URL=http://localhost:5231 npx playwright test v2-0072-sharh-m2 --workers=2
// SHOTS=<dir> saves the part at 390 px (mobile) and on the desktop, in en, fr, ur, id and tr.
test.use({ serviceWorkers: 'block' })
const SHOTS = process.env.SHOTS ?? ''
const ID = '65509'
const PUB = path.resolve(import.meta.dirname, '../public/sharh')
const published = (lang: string) => JSON.parse(fs.readFileSync(path.join(PUB, lang, `${ID}.json`), 'utf8'))

type Row = Record<string, unknown> & { id: string; lang: string; hadeeth: string; hints: string[] | null }
const SAMPLE = fs
  .readFileSync(path.resolve(import.meta.dirname, '../../data/samples/hadith.sample.jsonl'), 'utf8')
  .split('\n')
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l) as Row)
const asHadith = (r: Row) => ({
  id: r.id,
  lang: r.lang,
  title: r.title,
  text: r.hadeeth,
  intro: r.hadeeth_intro ?? null,
  attribution: r.attribution,
  grade: r.grade,
  explanation: r.explanation,
  hints: (r.hints ?? []).filter((h) => h.trim()),
  words: [],
  reference: r.reference,
  categories: r.categories ?? [],
  class: r.class,
  tier: r.tier,
  version: r.version,
  mawquf: false,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})

/** GET /api/hadith/:id as the Worker answers: 65509 has no row in the languages published; 4560 its sample rows. */
async function stub(page: Page, tr: Record<string, unknown> | null = null) {
  // the last route added is asked first: the catch-all goes in first
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  // the Worker's /api/ only (a glob would also catch the app's own modules under src/api/)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, json: {} }))
  await page.route(/^https?:\/\/[^/]+\/api\/hadith\//, (r) => {
    const u = new URL(r.request().url())
    const lang = u.searchParams.get('lang') ?? 'ar'
    if (u.pathname.endsWith('/quiz')) return r.fulfill({ json: { id: '', lang, questions: [] } })
    if (u.pathname.endsWith('/same-topic')) return r.fulfill({ json: { items: [] } })
    if (u.pathname.endsWith(`/${ID}`)) return r.fulfill({ json: { ar: fixture.ar, ...(tr && lang !== 'ar' ? { tr: { ...fixture.ar, ...tr, lang } } : {}) } })
    const id = u.pathname.split('/').pop()!
    const ar = SAMPLE.find((x) => x.id === id && x.lang === 'ar')
    const row = SAMPLE.find((x) => x.id === id && x.lang === lang)
    return ar ? r.fulfill({ json: { ar: asHadith(ar), ...(row && lang !== 'ar' ? { tr: asHadith(row) } : {}) } }) : r.fulfill({ status: 404, json: {} })
  })
}
async function open(page: Page, lang: string, id = ID) {
  await page.goto(`/hadith/${id}?lang=${lang}`)
  await expect(page.locator('#hd-sharh')).toBeVisible()
}
async function shot(page: Page, name: string, isMobile: boolean) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  // the whole part: the page scrolls inside the app's shell, so the window is made as tall as the part for the shot
  const vp = page.viewportSize()!
  const h = await page.locator('#hd-sharh').evaluate((e) => Math.ceil(e.getBoundingClientRect().height))
  await page.setViewportSize({ width: vp.width, height: Math.max(vp.height, h + 400) })
  await page.locator('#hd-sharh').screenshot({ path: path.join(SHOTS, `${name}-${isMobile ? '390' : 'desktop'}.png`), animations: 'disabled' })
  await page.setViewportSize(vp)
}

for (const lang of ['en', 'fr'] as const)
  test(`${lang}: «معناه» under the Arabic explanation and benefits, marked, the hadith’s words in Naskh, HadeethEnc linked`, async ({ page, isMobile }) => {
    await stub(page)
    await open(page, lang)
    const file = published(lang)
    // the Arabic explanation and benefits stay, verbatim, above
    await expect(page.locator('#hd-ex')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('#hd-ex')).toHaveText(fixture.ar.explanation)
    await expect(page.locator('#hd-sharh > .hd-hints:not(.hd-m2-hints)')).toHaveAttribute('lang', 'ar')
    const sharh = page.getByTestId('sharh-m2-sharh')
    const benefits = page.getByTestId('sharh-m2-benefits')
    await expect(sharh).toBeVisible()
    await expect(benefits).toBeVisible()
    // the order: Arabic explanation, ours, the Arabic benefits, ours
    const order = await page.locator('#hd-ex, [data-testid="sharh-m2-sharh"], [data-testid="sharh-m2-benefits"], #hd-sharh > .hd-hints:not(.hd-m2-hints)').evaluateAll((els) => els.map((e) => e.id || e.getAttribute('data-testid') || 'ar-benefits'))
    expect(order).toEqual(['hd-ex', 'sharh-m2-sharh', 'ar-benefits', 'sharh-m2-benefits'])
    // the label, in the interface's language, names the group for a screen reader
    await expect(sharh.getByTestId('m2-mark')).toHaveText(STRINGS[lang].badgeMT)
    await expect(benefits.getByTestId('m2-mark')).toHaveText(STRINGS[lang].badgeMT)
    await expect(page.getByRole('group', { name: new RegExp(STRINGS[lang].badgeMT) })).toHaveCount(2)
    // the text in the reader's language, paragraph by paragraph from `breaks`; the benefits a list
    await expect(sharh.locator('.hd-m2-text')).toHaveAttribute('lang', lang)
    await expect(sharh.locator('.hd-m2-p')).toHaveCount(file.rows.sharh.breaks.length)
    await expect(benefits.locator('ol li')).toHaveCount(file.rows.benefits.breaks.length)
    const whole = (await sharh.locator('.hd-m2-text').innerText()).replace(/\s+/g, ' ')
    expect(whole).toContain(file.rows.sharh.sentences[0].replace(/\s+/g, ' ').slice(0, 60))
    // the hadith's own words: Arabic, right to left, in Naskh, inside the line, byte for byte as published
    const kept = sharh.locator('.hd-m2-ar')
    const want = file.rows.sharh.arabic.flatMap((spans: [number, number][], i: number) => spans.map(([a, b]) => file.rows.sharh.sentences[i].slice(a, b)))
    expect(want.length).toBeGreaterThan(0)
    await expect(kept).toHaveText(want)
    for (const k of await kept.all()) {
      await expect(k).toHaveAttribute('lang', 'ar')
      await expect(k).toHaveAttribute('dir', 'rtl')
      expect(await k.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/Amiri/)
      expect(await k.evaluate((e) => getComputedStyle(e).display)).toBe('inline')
    }
    // no two lines touch: Amiri's letters with their marks stay inside the line pitch of the Latin text around them
    const fit = await sharh.locator('.hd-m2-p').first().evaluate((p) => {
      const pitch = parseFloat(getComputedStyle(p).lineHeight)
      const tallest = Math.max(...[...p.querySelectorAll('.hd-m2-ar')].flatMap((s) => [...s.getClientRects()].map((r) => r.height)))
      return { pitch, tallest }
    })
    expect(fit.tallest).toBeGreaterThan(0)
    expect(fit.tallest).toBeLessThanOrEqual(fit.pitch)
    // HadeethEnc named once, at the end, and linked to the Arabic it was translated from
    const src = page.getByTestId('sharh-m2-source')
    await expect(src).toHaveCount(1)
    await expect(benefits.getByTestId('sharh-m2-source')).toHaveCount(1)
    await expect(src).toHaveAttribute('href', file.source.url)
    await expect(src).toContainText('HadeethEnc')
    await expect(src).toContainText(file.source.version.replace(/^v/, ''))
    await shot(page, `sharh-m2-${lang}`, isMobile)
  })

test('the keyboard reaches the source link after the text; the text grows with the app’s text size', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the keyboard and the size on the desktop')
  await stub(page)
  await open(page, 'en')
  const src = page.getByTestId('sharh-m2-source')
  let reached = false
  for (let i = 0; i < 80 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = await src.evaluate((e) => e === document.activeElement)
  }
  expect(reached).toBe(true)
  const size = () => page.getByTestId('sharh-m2-sharh').locator('.hd-m2-p').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
  const before = await size()
  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '150%'))
  expect(await size()).toBeGreaterThan(before * 1.3)
})

for (const lang of ['ur', 'id', 'tr'] as const)
  test(`${lang}: «معناه» in the reader’s language and direction`, async ({ page, isMobile }) => {
    await stub(page)
    await open(page, lang)
    const sharh = page.getByTestId('sharh-m2-sharh')
    await expect(sharh.locator('.hd-m2-text')).toHaveAttribute('lang', lang)
    await expect(sharh.locator('.hd-m2-text')).toHaveAttribute('dir', lang === 'ur' ? 'rtl' : 'ltr')
    await expect(sharh.locator('.hd-m2-ar').first()).toHaveAttribute('lang', 'ar')
    await expect(page.getByTestId('sharh-m2-benefits')).toBeVisible()
    await shot(page, `sharh-m2-${lang}`, isMobile)
  })

test('a hadith text with a human translation stays above «معناه» as before', async ({ page }) => {
  // the language row with the text and no explanation of its own: its translation under the Arabic text, ours below
  await stub(page, { text: 'The hadith in English (a stand-in for HadeethEnc’s row).', explanation: null, hints: [], grade: null, attribution: null })
  await open(page, 'en')
  await expect(page.locator('.hd-tr-text')).toHaveText('The hadith in English (a stand-in for HadeethEnc’s row).')
  await expect(page.getByTestId('sharh-m2-sharh')).toBeVisible()
  const above = await page.evaluate(() => {
    const a = document.querySelector('.hd-tr-text')!
    const b = document.querySelector('[data-testid="sharh-m2-sharh"]')!
    return !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
  })
  expect(above).toBe(true)
})

test('a language whose HadeethEnc row has its own explanation shows that, and none of ours', async ({ page }) => {
  // even if a file were there for it (a stand-in route), the human explanation wins and ours is not shown
  await stub(page)
  const fake = { ...published('en'), hadith: '4560' }
  await page.route(/^https?:\/\/[^/]+\/sharh\/en\/4560\.json$/, (r) => r.fulfill({ json: fake }))
  await open(page, 'en', '4560')
  await expect(page.locator('#hd-ex')).toHaveAttribute('lang', 'en')
  await expect(page.locator('[data-testid^="sharh-m2-"]')).toHaveCount(0)
})

test('Arabic shows nothing new, and reads no «معناه» file', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (r) => {
    if (/\/sharh\//.test(new URL(r.url()).pathname)) asked.push(r.url())
  })
  await stub(page)
  await open(page, 'ar')
  await expect(page.locator('#hd-ex')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('#hd-sharh-h')).toHaveText(HADITH.ar.explanation)
  await expect(page.locator('[data-testid^="sharh-m2-"], .hd-m2, .hd-m2-ar')).toHaveCount(0)
  expect(asked).toEqual([])
})
