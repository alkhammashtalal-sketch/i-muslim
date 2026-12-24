import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { openCard } from './helpers/yourday-open'
import salafData from '../../data/salaf-daily.json' with { type: 'json' }
import { HAS_HADITH, hadithLinesOf } from '../../worker/test/hadith-data'

// Method 2 wired (add-on 0072-add163 §ب; CLAUDE.md §1, the first rule; §3.10), in Arabic, English, Urdu, French and
// German at 390: on a hadith page, its share card, a dhikr and the salaf card. HadeethEnc 3008 has rows in English,
// Urdu and French (their grade and takhrij shown as they are, unmarked) and none in German (the reviewed method 2 line,
// marked «ترجمة آلية»); the Arabic grade and takhrij stay verbatim everywhere, and the Arabic page is as it was. The
// salaf card: card 35 (day 2 since decision 51), Ibn ʿUmar's words in HadeethEnc's own translation (4704) under the
// Arabic; day 0 is card 32, our translation, marked. A language still in draft (Amharic) has no card.
//   npx vite preview --port 4161 && BASE_URL=http://localhost:4161 SHOTS=<dir> npx playwright test e2e/method2-wired-0072-add163.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAS_HADITH, 'data/processed/hadith.jsonl absent')
test.use({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } })

const SHOTS = process.env.SHOTS ?? ''
const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'fr', 'de'] as const
const ID = '3008'
type Row = { id: string; lang: string; title: string | null; hadeeth: string; hadeeth_intro: string | null; grade: string; attribution: string; tier: string; version: string; class: string; explanation: string | null; hints: string[] | null; reference: string | null; categories: string[] | null; mawquf?: boolean }
const ROWS = new Map((HAS_HADITH ? hadithLinesOf([ID]) : []).filter((l) => l.trim()).map((l) => JSON.parse(l) as Row).map((r) => [r.lang, r]))
const m2 = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/method2/web/${l}.json`), 'utf8')) as { mark: string; grade: Record<string, string>; takhrij: Record<string, string>; salaf: { labels: Record<string, string>; cards: Record<string, { text: string; human?: { hadith: string } }> } }
const MARK: Record<string, string> = { de: 'Maschinelle Übersetzung', en: 'Machine translation', ur: 'مشینی ترجمہ', fr: 'Traduction automatique' }

const asHadith = (r: Row) => ({
  id: r.id,
  lang: r.lang,
  title: r.title,
  text: r.hadeeth,
  intro: r.hadeeth_intro,
  attribution: r.attribution,
  grade: r.grade,
  explanation: r.explanation,
  hints: (r.hints ?? []).filter((h) => typeof h === 'string' && h.trim()),
  words: [],
  reference: r.reference,
  categories: r.categories ?? [],
  class: r.class,
  tier: r.tier,
  version: r.version,
  mawquf: !!r.mawquf,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})

/** Nothing leaves the page; the hadith and the adhkar list answer as the Worker would, from data/processed. */
async function quiet(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
    const u = new URL(r.request().url())
    const lang = u.searchParams.get('lang') ?? 'ar'
    const ar = ROWS.get('ar')!
    const tr = lang !== 'ar' ? ROWS.get(lang) : undefined
    if (u.pathname === `/api/hadith/${ID}/quiz`) return r.fulfill({ json: { id: ID, lang, questions: [] } })
    if (u.pathname === `/api/hadith/${ID}/same-topic`) return r.fulfill({ json: { items: [] } })
    if (u.pathname === `/api/hadith/${ID}`) return r.fulfill({ json: { ar: asHadith(ar), ...(tr ? { tr: asHadith(tr) } : {}) } })
    if (u.pathname === '/api/adhkar/301')
      return r.fulfill({
        json: {
          category: '301',
          items: [
            {
              id: ar.id,
              title: ar.title,
              text: ar.hadeeth,
              grade: ar.grade,
              attribution: ar.attribution,
              tier: ar.tier,
              version: ar.version,
              highlights: [],
              count: null,
              ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
            },
          ],
        },
      })
    return r.abort()
  })
  await page.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
}

async function shot(page: Page, name: string, el?: ReturnType<Page['locator']>) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  if (el) await el.screenshot({ path: path.join(SHOTS, name), animations: 'disabled' })
  else await page.screenshot({ path: path.join(SHOTS, name), animations: 'disabled' })
}

for (const lang of LANGS)
  test(`${lang} at 390: the hadith page, its card, a dhikr`, async ({ page }) => {
    await quiet(page)
    const ar = ROWS.get('ar')!
    const tr = lang !== 'ar' ? ROWS.get(lang) : undefined
    const human = !!tr
    await page.goto(`/hadith/${ID}?lang=${lang}&theme=light`)
    const frame = page.locator('.hd-part#hd-text')
    await expect(frame).toBeVisible()
    // the Arabic grade and takhrij, verbatim
    const badge = frame.locator('.grade-badge').first()
    await expect(badge.locator('.grade-text')).toHaveText(ar.grade)
    await expect(badge.locator('.grade-text')).toHaveAttribute('lang', 'ar')
    const row = frame.locator('.hd-row').filter({ hasText: ar.attribution }).first()
    await expect(row).toContainText(ar.attribution)
    if (lang === 'ar') {
      await expect(page.locator('.grade-alt')).toHaveCount(0)
      await expect(page.locator('.hd-row-tr')).toHaveCount(0)
      await expect(page.getByTestId('m2-mark')).toHaveCount(0)
    } else if (human) {
      // HadeethEnc's own wording, as it is, unmarked
      await expect(badge.locator('.grade-alt')).toHaveText(`· ${tr!.grade}`)
      await expect(row.locator('.hd-row-tr')).toHaveText(tr!.attribution)
      await expect(frame.getByTestId('m2-mark')).toHaveCount(0)
    } else {
      const f = m2(lang)
      await expect(badge.locator('.grade-alt')).toHaveText(`· ${f.grade[ar.grade]}`)
      await expect(badge.locator('.grade-alt')).toHaveAttribute('lang', lang)
      await expect(row.locator('.hd-row-tr')).toContainText(f.takhrij[ar.attribution])
      await expect(frame.getByTestId('m2-mark')).toHaveCount(2)
      await expect(frame.getByTestId('m2-mark').first()).toHaveText(MARK[lang])
    }
    await shot(page, `hadith-${lang}-390.png`, frame)

    // its share card: the set opens (the line under the Arabic one is held by worker/test/method2-wired-0072-add163.test.ts)
    await page.getByTestId('hadith-cards').click()
    await expect(page.getByTestId('cards-sheet')).toBeVisible()
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
    await shot(page, `card-${lang}-390.png`, page.locator('dialog.sheet[open]'))
    // the hadith's own card (the second): the Arabic «grade · takhrij», and under it the reader's line
    if (SHOTS) {
      // the fan opens on it (add-on 0072-add173)
      await expect(page.getByTestId('cards-pager')).toHaveAttribute('data-at', '1')
      await page.waitForTimeout(400)
      await shot(page, `card-${lang}-390-hadith.png`, page.locator('.cd-thumb').nth(1))
    }
    await page.keyboard.press('Escape')

    // a dhikr of «أذكار الصباح»
    await page.goto(`/today/adhkar?lang=${lang}&part=morning&theme=light`)
    const card = page.locator(`.tool-card[data-hadith="${ID}"]`)
    await expect(card).toBeVisible()
    await expect(card.locator('.dhikr-src .tool-badge')).toHaveText(ar.grade)
    await expect(card.locator('.dhikr-src .tool-muted')).toHaveText(ar.attribution)
    const line = card.getByTestId('src-tr')
    if (lang === 'ar') await expect(line).toHaveCount(0)
    else if (human) {
      await expect(line.locator('.tool-badge-tr')).toHaveText(tr!.grade)
      await expect(line.getByTestId('m2-mark')).toHaveCount(0)
    } else {
      const f = m2(lang)
      await expect(line).toHaveAttribute('lang', lang)
      await expect(line.locator('.tool-badge-tr')).toHaveText(f.grade[ar.grade])
      await expect(line.locator('.tool-muted-tr')).toHaveText(f.takhrij[ar.attribution])
      await expect(line.getByTestId('m2-mark')).toHaveText(MARK[lang])
    }
    await shot(page, `dhikr-${lang}-390.png`, card)
  })

/** Noon in Riyadh, `d` days after the rotation's epoch. */
const dayAt = (d: number) => new Date(Date.parse(`${salafData.epoch}T09:00:00Z`) + d * 86_400_000)
const cardOf = (n: number) => salafData.cards.find((c) => c.n === n)!

// The day of a card is its place in the list (salaf-model.ts salafIndex; every card of the list has its meaning in
// these four languages, so the same card in each). Card 35 was day 3 until decision 51 (eed486f0a) withdrew card 34
// before it; its place is read from the list, so a later withdrawal moves the day and not the card.
const dayOfCard = (n: number) => salafData.cards.findIndex((c) => c.n === n)
for (const lang of LANGS)
  for (const [day, n] of [
    [dayOfCard(35), 35],
    [dayOfCard(32), 32],
  ] as const)
    test(`${lang} at 390: the salaf card ${n}`, async ({ page }) => {
      await quiet(page)
      await page.clock.setFixedTime(dayAt(day))
      await page.goto(`/?lang=${lang}&theme=light`)
      await expect(page.locator('.dt-today')).toBeVisible()
      await openCard(page, 'salaf')
      const card = page.getByTestId('salaf-day')
      await expect(card).toHaveAttribute('data-n', String(n))
      const c = cardOf(n)
      // the Arabic saying, letter for letter, in every language
      await expect(card.locator('.sl-text')).toHaveText(c.text)
      // the Arabic card as it was (its whole section Arabic); in another language, the saying's frame Arabic
      if (lang === 'ar') await expect(card).toHaveAttribute('lang', 'ar')
      else await expect(card.locator('.sl-quote')).toHaveAttribute('lang', 'ar')
      if (lang === 'ar') {
        await expect(card.locator('.sl-title')).toHaveText('من أقوال السلف')
        await expect(card.getByTestId('salaf-tr')).toHaveCount(0)
        await expect(card.getByTestId('m2-mark')).toHaveCount(0)
      } else {
        const f = m2(lang)
        await expect(card).toHaveAttribute('lang', lang)
        await expect(card.locator('.sl-title')).toHaveText(f.salaf.labels.title)
        const t = card.getByTestId('salaf-tr')
        await expect(t).toContainText(f.salaf.cards[String(n)].text)
        if (f.salaf.cards[String(n)].human) {
          await expect(t).toHaveAttribute('data-human', '4704')
          await expect(t.getByTestId('salaf-tr-source')).toHaveAttribute('href', '/hadith/4704')
          await expect(t.getByTestId('m2-mark')).toHaveCount(0)
        } else await expect(t.getByTestId('m2-mark')).toHaveText(MARK[lang])
      }
      await card.scrollIntoViewIfNeeded()
      await shot(page, `salaf-${n}-${lang}-390.png`, card)
    })

test('am (method 2 still in draft): no salaf card, as today', async ({ page }) => {
  await quiet(page)
  await page.clock.setFixedTime(dayAt(3))
  await page.goto('/?lang=am&theme=light')
  await expect(page.locator('.dt-today')).toBeVisible()
  await expect(page.getByTestId('salaf-day')).toHaveCount(0)
})
