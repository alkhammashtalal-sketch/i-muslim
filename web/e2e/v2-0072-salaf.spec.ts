import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import data from '../../data/salaf-daily.json' with { type: 'json' }
import { digitsIn } from '../src/i18n/digits'
import { openCard } from './helpers/yourday-open'

// «من أقوال السلف» on the home page (reply 0072 item 11; add-on 0072-add4): one card a day by the Riyadh date, under
// «يومك» after «اسم من أسماء الله», in the Arabic interface only. By a fixed clock: day 0 (1 January 2026) is card 32
// (عوف بن مالك, add-on 0072-add157 §5.1: it replaced the «يُروى عن» card 1, with «ثبوت الإسناد»); each other card on its
// own day, its place in the list (dayOf): a «قال» card (8, طلق بن حبيب), card 35 (ابن عمر, with «التوضيح» to HadeethEnc
// 4704), the gloss (23), «المَلِك» (13). The source line «الكتاب» لمؤلفه، ج…، ص… (add-on 0072-add7 §3.4). At 390 and 320, at 100% and 135% text: the card whole and nothing of it cut; the link a 44 px target opening
// outside; the eight languages whose method 2 rows were drafts (am, ha, ku, ml, ps, so, ta, yo) with the card since their rows' review by another model (add-on 0072-add181 §5; before it, add-on 0072-add163 §ب kept it off). The card needs no server: its words are data/salaf-daily.json's.
//   npx vite preview --port 4193 && BASE_URL=http://127.0.0.1:4193 npx playwright test e2e/v2-0072-salaf.spec.ts --project=mobile
// SHOTS=<dir> also saves the card at 390 (ar, by day and with the phone on dark: the app is day only, reply 0043-add7)
// and the English home without it.
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')

type Card = (typeof data.cards)[number]
const SHOTS = process.env.SHOTS ?? ''
const HEIGHT: Record<number, number> = { 390: 844, 320: 568 }
/** Noon in Riyadh, `d` days after the rotation's epoch. */
const dayAt = (d: number) => new Date(Date.parse(`${data.epoch}T09:00:00Z`) + d * 86_400_000)
const cardOf = (n: number) => data.cards.find((c) => c.n === n) as Card
/** A card's day: its place in the list (salaf-model.ts salafIndex). Read from the list, not written as a number: the
 *  reviews withdrew cards before some of these (decisions 41 and 51: cards 34 and 45 among them, eed486f0a), moving
 *  their days and not the cards. */
const dayOf = (n: number) => data.cards.findIndex((c) => c.n === n)
const EIGHT = ['am', 'ha', 'ku', 'ml', 'ps', 'so', 'ta', 'yo']
type M2Salaf = { salaf: { labels: { title: string }; cards: Record<string, { text: string }> } }
const M2 = (lang: string) => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../../data/method2/web/${lang}.json`), 'utf8')) as M2Salaf

async function open(page: Page, lang: string, width: number, day: number, scale?: string, dark = false) {
  await page.setViewportSize({ width, height: HEIGHT[width] ?? 844 })
  if (dark) await page.emulateMedia({ colorScheme: 'dark' })
  if (scale) await page.addInitScript((x) => document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('font-size', x, 'important')), scale)
  await page.clock.setFixedTime(dayAt(day))
  await page.goto(`/?lang=${lang}${dark ? '' : '&theme=light'}`)
  await expect(page.locator('.dt-today')).toBeVisible()
  // «يومك» folds every card since add-on 0072-add177 §0: the salaf card opened as the reader does, where it is shown
  if (await page.locator('.yd-frame[data-card="salaf"]').count()) await openCard(page, 'salaf')
  await page.evaluate(() => document.fonts.ready)
}

/** Every element of the card inside the card, and no text wider or taller than its box. */
async function cutOf(page: Page) {
  return page.getByTestId('salaf-day').evaluate((card) => {
    const out: string[] = []
    const box = card.getBoundingClientRect()
    if (box.left < -0.5 || box.right > window.innerWidth + 0.5) out.push(`card out of the screen ${box.left}–${box.right}`)
    for (const el of card.querySelectorAll<HTMLElement>('*')) {
      // kept for screen readers alone (the opened card's title, under its header's same words: yourday.css)
      if (getComputedStyle(el).clip === 'rect(0px, 0px, 0px, 0px)') continue
      // inside a closed «التوضيح» (a <details>): laid out by the browser, not drawn until it is opened
      if (el.closest('details:not([open])') && !el.closest('summary')) continue
      const r = el.getBoundingClientRect()
      if (r.left < box.left - 0.5 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5) out.push(`${el.className || el.tagName} out of the card`)
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`${el.className || el.tagName} wider than its box`)
      if (el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY === 'hidden') out.push(`${el.className || el.tagName} cut at the bottom`)
    }
    return out
  })
}

async function shoot(page: Page, name: string) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  const card = page.getByTestId('salaf-day')
  const size = page.viewportSize()!
  await page.setViewportSize({ width: size.width, height: 2600 })
  await card.scrollIntoViewIfNeeded()
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await card.screenshot({ path: path.join(SHOTS, name), animations: 'disabled' })
  await page.setViewportSize(size)
}

async function checkCard(page: Page, c: Card) {
  const card = page.getByTestId('salaf-day')
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute('data-n', String(c.n))
  await expect(card.locator('.sl-title')).toHaveText('من أقوال السلف')
  await expect(card.locator('.sl-topic')).toHaveText(c.topic)
  await expect(card.locator('.sl-text')).toHaveText(c.text)
  await expect(card.locator('.sl-sayer')).toHaveText(`${c.attribution === 'yurwa' ? 'يُروى عن' : 'قال'} ${c.sayer}`)
  // The book with its author, then the volume and page (add-on 0072-add7 §3.4), then the link; the numbers in Arabic digits, as in
  // every source on an Arabic page (the council of 24 December 2026, item 12).
  await expect(card.locator('.sl-source')).toHaveText(digitsIn(`«${c.book_title}» ${c.author_by}، ${c.vol_page.replace(' - ', '، ')}`, 'ar'))
  const link = card.locator('.sl-ref').first().locator('a.sl-link')
  await expect(link).toHaveAttribute('href', c.url)
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  const lb = (await link.boundingBox())!
  // 44 px, read back through the layout's sub-pixel units (43.99997 is 44)
  expect(lb.height).toBeGreaterThanOrEqual(44 - 0.01)
  // The saying in the text face and the page's text ink; no motion.
  const st = await card.locator('.sl-text').evaluate((el) => {
    const s = getComputedStyle(el)
    const root = getComputedStyle(document.documentElement)
    return { font: s.fontFamily, color: s.color, ink: root.getPropertyValue('--text').trim(), anim: getComputedStyle(el.closest('section')!).animationName, tr: getComputedStyle(el.closest('section')!).transitionDuration }
  })
  expect(st.font).toContain('Amiri')
  expect(st.color).toBe('rgb(29, 25, 20)')
  expect(st.ink).toBe('#1d1914')
  expect(st.anim).toBe('none')
  expect(st.tr).toBe('0s')
  // Under «يومك», after «اسم من أسماء الله» when that card is there.
  const order = await page.evaluate(() => {
    const t = document.querySelector('.dt-today')!
    const s = document.querySelector('[data-testid="salaf-day"]')!
    const n = document.querySelector('[data-testid="name-day"]')
    const after = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    return { underToday: after(t, s), afterName: n ? after(n, s) : true }
  })
  expect(order).toEqual({ underToday: true, afterName: true })
}

for (const width of [390, 320]) {
  test(`ar at ${width}: day 0 (1 January), card 32, which replaced a «يُروى عن» card, with the proof of its chain`, async ({ page }) => {
    await open(page, 'ar', width, 0)
    const c = cardOf(32)
    await checkCard(page, c)
    await expect(page.getByTestId('salaf-day').locator('.sl-source')).toHaveText('«الزهد» للإمام أحمد بن حنبل، ص١٦٥')
    await expect(page.getByTestId('salaf-day').locator('.sl-sayer')).toHaveText('قال عوف بن مالك')
    // its proofs (Sahih Muslim, «تقريب التهذيب») are outside the fixed sources: in the data, not linked on the card until
    // Talal decides (CLAUDE.md §2); the card reads «قال», the chain established
    await expect(page.getByTestId('salaf-proof')).toHaveCount(0)
    expect((c as { chain: { narrators: unknown[] } }).chain.narrators.length).toBe(5)
    await expect(page.getByText('ولا يثبت')).toHaveCount(0)
    expect(await cutOf(page)).toEqual([])
    if (width === 390) await shoot(page, 'card-32-390-day.png')
  })

  test(`ar at ${width}: card 35 (ابن عمر): «التوضيح» opens HadeethEnc 4704 in the app`, async ({ page }) => {
    await open(page, 'ar', width, dayOf(35))
    await checkCard(page, cardOf(35))
    const proof = page.getByTestId('salaf-proof')
    await expect(proof).toHaveText('ثبوت الإسناد')
    await expect(proof).toHaveAttribute('href', 'https://hadeethenc.com/ar/browse/hadith/4704')
    await expect(proof).toHaveAttribute('target', '_blank')
    // 44 px, read back through the layout's sub-pixel units (43.99997 is 44)
    expect((await proof.boundingBox())!.height).toBeGreaterThanOrEqual(44 - 0.01)
    const ex = page.getByTestId('salaf-explain')
    await expect(ex).toHaveText('التوضيح')
    await expect(ex).toHaveAttribute('href', '/hadith/4704')
    expect(await cutOf(page)).toEqual([])
    if (width === 390) await shoot(page, 'card-35-390-day.png')
    await ex.click()
    await expect(page).toHaveURL(/\/hadith\/4704(\?|$)/)
  })

  test(`ar at ${width}: card 25 (مطرف): «التوضيح» opens Ibn Rajab's words from the same page`, async ({ page }) => {
    await open(page, 'ar', width, dayOf(25))
    const c = cardOf(25) as Card & { explain: { text: string; url: string } }
    await checkCard(page, c)
    const box = page.getByTestId('salaf-explain-quote')
    await expect(box.locator('.sl-explain-text')).toBeHidden()
    await box.locator('summary').click()
    await expect(box.locator('.sl-explain-text')).toContainText(`قال ابن رجب: «${c.explain.text}»`)
    await expect(box.locator('a.sl-link')).toHaveAttribute('href', c.explain.url)
    expect((await box.locator('summary').boundingBox())!.height).toBeGreaterThanOrEqual(44 - 0.01)
    expect(await cutOf(page)).toEqual([])
    if (width === 390) await shoot(page, 'card-25-390-explain.png')
  })

  test(`ar at ${width}: a «قال» day (card 8)`, async ({ page }) => {
    await open(page, 'ar', width, dayOf(8))
    await checkCard(page, cardOf(8))
    expect(await cutOf(page)).toEqual([])
    if (width === 390) await shoot(page, 'qala-8-390-day.png')
    // The card in its place on the home page, down to its end.
    if (width === 390 && SHOTS) {
      const end = await page.getByTestId('salaf-day').evaluate((el) => el.getBoundingClientRect().bottom + (document.querySelector('.scroll')?.scrollTop ?? 0))
      await page.setViewportSize({ width, height: Math.ceil(end) + 200 })
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await page.screenshot({ path: path.join(SHOTS, 'ar-home-390-day.png'), clip: { x: 0, y: 0, width, height: Math.ceil(end) + 14 } })
    }
  })

  test(`ar at ${width}: the gloss lighter (card 23) and «المَلِك» (card 13)`, async ({ page }) => {
    await open(page, 'ar', width, dayOf(23))
    await checkCard(page, cardOf(23))
    const gloss = page.getByTestId('salaf-day').locator('.sl-gloss')
    await expect(gloss).toHaveText('-يعني: كتبه-')
    expect(await gloss.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(107, 97, 83)')
    if (width === 390) await shoot(page, 'gloss-23-390-day.png')
    await page.clock.setFixedTime(dayAt(dayOf(13)))
    await page.reload()
    // folded again after the reload (add-on 0072-add177 §0): opened as the reader does
    await openCard(page, 'salaf')
    await checkCard(page, cardOf(13))
    expect(await cutOf(page)).toEqual([])
    if (width === 390) await shoot(page, 'malik-13-390-day.png')
  })

  for (const scale of ['130%', '135%'])
    test(`ar at ${width}, text ${scale}: the longest saying whole (card 11)`, async ({ page }) => {
      await open(page, 'ar', width, dayOf(11), scale)
      expect(await page.evaluate(() => document.documentElement.style.fontSize)).toBe(scale)
      await checkCard(page, cardOf(11))
      expect(await cutOf(page)).toEqual([])
    })

  // add-on 0072-add163 §ب: the card shows in each language whose method 2 rows are reviewed (English among them,
  // e2e/method2-wired-0072-add163.spec.ts); a language still in draft (Amharic) keeps the home without it
  // Add-on 0072-add181 §5: the eight languages whose method-2 rows were in draft (am, ha, ku, ml, ps, so, ta, yo) now
  // show the card, their rows reviewed by another model: the title and lines in the language, the saying in Arabic in
  // its frame, its meaning under it marked «ترجمة آلية». The day's card is one with words in the language.
  for (const lang of width === 390 ? EIGHT : ['am'])
    test(`${lang} at ${width}: the card in the language's reviewed words, marked, the Arabic above them (add181 §5)`, async ({ page }) => {
      const m2 = M2(lang)
      await open(page, lang, width, 5)
      const card = page.getByTestId('salaf-day')
      await expect(card).toBeVisible()
      await expect(card).toHaveAttribute('lang', lang)
      const n = Number(await card.getAttribute('data-n'))
      const row = m2.salaf.cards[String(n)]
      expect(row, `card ${n} has its reviewed words in ${lang}`).toBeTruthy()
      await expect(card.locator('.sl-title')).toHaveText(m2.salaf.labels.title)
      // the Arabic saying as on the Arabic card, then its meaning in the language, marked
      const ar = card.locator('.sl-quote')
      await expect(ar).toHaveAttribute('lang', 'ar')
      await expect(ar.locator('.sl-text')).toHaveText(cardOf(n).text)
      const tr = card.getByTestId('salaf-tr')
      await expect(tr).toContainText(row.text)
      await expect(tr).toHaveAttribute('data-machine', '')
      await expect(tr.getByTestId('m2-mark')).toBeVisible()
      const [qa, qt] = [(await ar.boundingBox())!, (await tr.boundingBox())!]
      expect(qt.y).toBeGreaterThanOrEqual(qa.y + qa.height - 0.5)
      expect(await cutOf(page)).toEqual([])
      await shoot(page, `${lang}-card-${width}.png`)
    })
}

test('ar at 390 with the phone on dark: the same day look (the app is day only, reply 0043-add7)', async ({ page }) => {
  await open(page, 'ar', 390, dayOf(8), undefined, true)
  await checkCard(page, cardOf(8))
  expect(await cutOf(page)).toEqual([])
  await shoot(page, 'qala-8-390-dark.png')
  await page.clock.setFixedTime(dayAt(0))
  await page.reload()
  await openCard(page, 'salaf')
  await checkCard(page, cardOf(32))
  await shoot(page, 'card-32-390-dark.png')
})
