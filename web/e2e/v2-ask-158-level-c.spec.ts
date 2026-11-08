import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// «اسأل» at level C (add-on 0072-add158 §1.3, Talal 16 October: «حتى الأشياء اللي محتاجة فتوى … تدوّر له فتوى …
// وتعطيها»): the card shows the published fatwa(s) on the matter verbatim, with the scholar, the number and the page,
// and the texts the matter rests on, then the referral and the end line; and the disputed matter's card (add157 §4.1).
// The end line's bodies are the five Talal named: the three for everyone, Egypt's and Jordan's for readers there.
// The replies are fixtures (no question reaches the model); with ASK158_SRC (a JSONL of {q, body} replies captured from
// the v11 preview) the pictures use those real replies instead. Pictures go to ASK158_SHOTS when it is set.
//   BASE_URL=http://localhost:<port> [ASK158_SHOTS=dir] [ASK158_SRC=file] npx playwright test e2e/v2-ask-158-level-c.spec.ts --project=mobile
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.skip(({ isMobile }) => !isMobile, 'the answer screen is checked on the phone')

const SHOTS = process.env.ASK158_SHOTS ?? ''
const SRC = process.env.ASK158_SRC ?? ''
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true, animations: 'disabled' })
}
/** A captured reply whose question starts with `q`, when ASK158_SRC is given. */
const captured = (q: string): object | null => {
  if (!SRC || !fs.existsSync(SRC)) return null
  const row = fs.readFileSync(SRC, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { q: string; body: Record<string, unknown> }).find((r) => r.q.startsWith(q))
  if (!row) return null
  const { eval: _e, ...body } = row.body
  return body
}

const fatwa = (n: number, site: 'binbaz.org.sa' | 'binothaimeen.net') => ({
  id: site === 'binbaz.org.sa' ? `fatwa:binbaz:${9000 + n}` : `fatwa:binothaimeen:0000000${n}-0000-4000-8000-000000000000`,
  site,
  scholar: site === 'binbaz.org.sa' ? 'ابن باز' : 'ابن عثيمين',
  ...(site === 'binbaz.org.sa' ? { number: String(9000 + n) } : { series: 'لقاء الباب المفتوح [1]' }),
  title: `عنوان الفتوى ${n} (للاختبار)`,
  question: `سؤال الفتوى ${n} للاختبار؟`,
  answer: `جواب الفتوى ${n} للاختبار.\nسطر ثانٍ من الجواب.\nسطر ثالث.\nسطر رابع.\nسطر خامس.`,
  url: site === 'binbaz.org.sa' ? `https://binbaz.org.sa/fatwas/${9000 + n}/test` : `https://binothaimeen.net/ar/voice_library/lessonDetails/test-${n}`,
})
const AYAH = {
  id: 'quran:17:79',
  kind: 'ayah',
  text: 'وَمِنَ اللَّيْلِ فَتَهَجَّدْ بِهِ نَافِلَةً لَّكَ عَسَىٰ أَن يَبْعَثَكَ رَبُّكَ مَقَامًا مَّحْمُودًا',
  text_en: 'And from [part of] the night, pray with it as additional [worship] for you; it is expected that your Lord will resurrect you to a praised station.',
  ref: 'الإسراء: 79',
  url: 'https://quran.ksu.edu.sa/tafseer/saadi/sura17-aya79.html',
  verified: true,
}
const ONE = { type: 'referral', level: 'C', message: 'هذا السؤال يحتاج فتوى من جهة مختصة', link: 'https://www.alifta.gov.sa', fatwas: [fatwa(1, 'binothaimeen.net')] }
const MANY = { ...ONE, evidence: [AYAH], fatwas: [fatwa(2, 'binbaz.org.sa'), fatwa(3, 'binothaimeen.net')] }
const DISPUTED = {
  type: 'answer',
  level: 'C',
  disputed: true,
  message: 'هذه المسألة فيها أكثر من قول عند أهل العلم',
  quotes: [AYAH],
  fatwas: [fatwa(4, 'binbaz.org.sa'), fatwa(5, 'binothaimeen.net')],
  topic: 'test-topic',
  explanation: [],
  machineTranslated: false,
  answer_lang: 'ar',
  fromCache: false,
  explain_mode: 'on_demand',
}

async function ask(page: Page, reply: object, lang = 'ar', q = 'هل صلاة الوتر واجبة أم سنة؟') {
  await page.route('**/api/ask', (r) => r.fulfill({ json: reply }))
  await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
  await page.goto(`/?lang=${lang}`)
  await page.locator('#q:visible').fill(q)
  await page.locator('button.send:visible').click()
  const card = page.locator('.turn').last().locator('article.card')
  await expect(card).toBeVisible({ timeout: 15_000 })
  return card
}

test('a level C with one published fatwa: the referral, the fatwa verbatim with its scholar and page, the end line', async ({ page }) => {
  const card = await ask(page, ONE)
  await expect(card).toContainText('هذا السؤال يحتاج فتوى من جهة مختصة')
  const f = card.locator('.ref-fatwa')
  await expect(f).toHaveCount(1)
  await expect(f).toContainText('فتوى منشورة في مسألة مشابهة')
  await expect(f).toContainText('سؤال الفتوى 1 للاختبار؟')
  await expect(f).toContainText('جواب الفتوى 1 للاختبار.')
  await expect(f.locator('.ref')).toContainText('ابن عثيمين')
  await expect(f.locator('a.text-link')).toHaveAttribute('href', ONE.fatwas[0].url)
  // «حالتك قد تختلف» belongs to a personal case (D) only
  await expect(card).not.toContainText('حالتك قد تختلف')
  await expect(card.locator('a.btn-primary')).toHaveAttribute('href', 'https://www.alifta.gov.sa')
  const more = card.locator('[data-testid=more-help] a.v2-more-link')
  await expect(more).toHaveCount(3)
})

test('a level C with the texts and several fatwas: «من النصوص في المسألة», then «أقوال أهل العلم في المسألة», each under its title', async ({ page }) => {
  const card = await ask(page, MANY)
  await expect(card).toContainText('من النصوص في المسألة')
  await expect(card).toContainText('الإسراء')
  await expect(card).toContainText('أقوال أهل العلم في المسألة')
  const f = card.locator('.ref-fatwa')
  await expect(f).toHaveCount(2)
  await expect(f.nth(0).locator('.ref-fatwa-name')).toHaveText('عنوان الفتوى 2 (للاختبار)')
  await expect(f.nth(0).locator('.ref')).toContainText('9002')
  await expect(f.nth(1).locator('.ref-fatwa-name')).toHaveText('عنوان الفتوى 3 (للاختبار)')
  // folded until «اقرأ المزيد», the text whole
  await f.nth(0).getByRole('button', { name: 'اقرأ المزيد' }).click()
  await expect(f.nth(0)).toContainText('سطر خامس.')
})

test('English: the same card, the fatwa kept in Arabic with its line', async ({ page }) => {
  const card = await ask(page, MANY, 'en', 'Is witr obligatory or sunnah?')
  await expect(card).toContainText('This question needs a fatwa from a qualified authority')
  await expect(card).toContainText('What scholars say on this matter')
  await expect(card).toContainText('The fatwa is shown in Arabic, as it was published.')
  await expect(card.locator('.ref-fatwa-text').first()).toHaveAttribute('lang', 'ar')
  await expect(card).not.toContainText('Your case may differ')
})

test('the disputed matter’s card (add157 §4.1): the fixed sentence, the texts, the scholars’ fatwas, the end line', async ({ page }) => {
  const card = await ask(page, DISPUTED)
  await expect(card).toHaveAttribute('data-testid', 'disputed-card')
  await expect(card).toContainText('هذه المسألة فيها أكثر من قول عند أهل العلم')
  await expect(card).toContainText('أدلة المسألة')
  await expect(card).toContainText('أقوال أهل العلم في المسألة')
  await expect(card.locator('.ref-fatwa')).toHaveCount(2)
  await expect(card.locator('[data-testid=more-help]')).toBeVisible()
})

test.describe('the end line in Egypt and Jordan: the country’s checked official body after the three', () => {
  test.use({ timezoneId: 'Africa/Cairo' })
  test('Egypt, Arabic then English', async ({ page }) => {
    const card = await ask(page, MANY)
    const more = card.locator('[data-testid=more-help] a.v2-more-link')
    await expect(more).toHaveCount(4)
    await expect(more.nth(3)).toHaveAttribute('href', 'https://www.dar-alifta.org/ar')
    await expect(more.nth(3)).toContainText('دار الإفتاء المصرية')
    for (let i = 0; i < 4; i++) expect((await more.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    const en = await ask(page, MANY, 'en', 'Is witr obligatory or sunnah?')
    await expect(en.locator('[data-testid=more-help] a.v2-more-link').nth(3)).toHaveAttribute('href', 'https://www.dar-alifta.org/en')
  })
})
test.describe('Jordan', () => {
  test.use({ timezoneId: 'Asia/Amman' })
  test('the General Iftaa’ Department', async ({ page }) => {
    const card = await ask(page, ONE)
    const more = card.locator('[data-testid=more-help] a.v2-more-link')
    await expect(more).toHaveCount(4)
    await expect(more.nth(3)).toHaveAttribute('href', 'https://www.aliftaa.jo')
  })
})

test.describe('pictures (ASK158_SHOTS): a level C with its fatwa, and the end line with the bodies, Arabic and English', () => {
  test.skip(!SHOTS, 'pictures only when ASK158_SHOTS is set')
  test.use({ timezoneId: 'Africa/Cairo' })
  for (const lang of ['ar', 'en'] as const) {
    test(`level C with the fatwa (${lang})`, async ({ page }) => {
      const reply = captured('هل التسمية قبل الوضوء') ?? ONE
      const card = await ask(page, reply, lang, lang === 'ar' ? 'هل التسمية قبل الوضوء واجبة أم سنة؟' : 'Is saying bismillah before wudu obligatory or sunnah?')
      await expect(card.locator('.ref-fatwa').first()).toBeVisible()
      await card.scrollIntoViewIfNeeded()
      await shot(page, `level-c-fatwa-${lang}-390`)
    })
    test(`the disputed card (${lang})`, async ({ page }) => {
      const reply = captured(lang === 'ar' ? 'هل القنوت' : 'Is qunut') ?? DISPUTED
      const card = await ask(page, reply, lang, lang === 'ar' ? 'هل القنوت في الفجر بدعة أم سنة؟' : 'Is qunut in the Fajr prayer a sunnah?')
      await expect(card.locator('.ref-fatwa').first()).toBeVisible()
      await shot(page, `disputed-card-${lang}-390`)
    })
    test(`the end line with the bodies (${lang})`, async ({ page }) => {
      const card = await ask(page, captured('هل التسمية قبل الوضوء') ?? ONE, lang)
      const more = card.locator('[data-testid=more-help]')
      await more.scrollIntoViewIfNeeded()
      await expect(more.locator('a.v2-more-link')).toHaveCount(4)
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        await more.screenshot({ path: path.join(SHOTS, `end-line-bodies-${lang}-390.png`), animations: 'disabled' })
      }
    })
  }
})
