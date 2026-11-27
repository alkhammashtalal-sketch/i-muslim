import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import pathData from '../src/starter/new-muslim/path.json' with { type: 'json' }
import base from '../src/starter/new-muslim/texts/base.json' with { type: 'json' }
import en from '../src/starter/new-muslim/texts/en.json' with { type: 'json' }
import fr from '../src/starter/new-muslim/texts/fr.json' with { type: 'json' }

// «المسلم الجديد» and «أول 30 يومًا» (add-on 0072-add160 §ج2; add-on 0072-add163 §٥ #5), at 390 px in Arabic and English,
// on the app's own build with no server (every text is in the page's chunk, from our data):
//   npm run build:native && npx vite preview --port 4251
//   BASE_URL=http://localhost:4251 npx playwright test e2e/new-muslim-1.3.spec.ts --project=mobile
// The questions wait for the coordinator: this build has them off, and the spec checks none is shown. With a build made
// with VITE_NEW_MUSLIM_QUESTIONS=1, QUIZ=1 checks them instead (the review's screenshots). SHOTS=dir saves the screens.
test.skip(!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(process.env.BASE_URL ?? ''), 'a local preview only')
test.skip(({ isMobile }) => !isMobile, 'mobile project only (390 px)')
test.use({ serviceWorkers: 'block' })

const QUIZ = process.env.QUIZ === '1'
const SHOTS = process.env.SHOTS
type Step = { id: string; title: Record<string, string>; body: Record<string, string>; texts: string[] }
const STEPS = (pathData as { steps: Step[] }).steps
const AYAT = base.ayat as Record<string, { text: string; text_en: string }>
const HADITH = base.hadith as Record<string, { text: string; grade: string }>

async function quiet(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route('**/api/**', (r) => r.abort())
}
async function shot(page: Page, name: string, full = false) {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled', fullPage: full })
}
async function noSideScroll(page: Page) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(w[0]).toBeLessThanOrEqual(w[1])
}

test.beforeEach(async ({ page }) => quiet(page))

test('Arabic: the steps in order, then the plan; no question while they wait for the coordinator', async ({ page }) => {
  await page.goto('/today/newmuslim?lang=ar&theme=light')
  await expect(page.getByTestId('nm-index')).toBeVisible()
  await expect(page.locator('.dt-head h1')).toHaveText('المسلم الجديد')
  await expect(page.getByTestId('nm-steps').locator('[data-step]')).toHaveText(STEPS.map((s) => new RegExp(s.title.ar)))
  await expect(page.getByTestId('nm-plan-start')).toBeVisible()
  // our words in Arabic carry no «ترجمة آلية»
  await expect(page.locator('.nm-mt')).toHaveCount(0)
  await noSideScroll(page)
  await shot(page, 'ar-index', true)
})

test('Arabic, a step: our words, the ayah and the hadith letter for letter, the lesson link; the questions only with the flag', async ({ page }) => {
  await page.goto('/today/newmuslim/wudu?lang=ar&theme=light')
  const step = page.getByTestId('nm-step')
  await expect(step).toHaveAttribute('data-step', 'wudu')
  const S = STEPS.find((s) => s.id === 'wudu')!
  await expect(page.locator('.nm-body')).toHaveText(S.body.ar)
  await expect(page.locator('[data-text="quran:5:6"] .nm-ayah')).toHaveText(AYAT['quran:5:6'].text)
  await expect(page.locator('[data-text="hadith:3534"] .dt-hadith-text')).toHaveText(HADITH['3534'].text)
  await expect(page.locator('[data-text="hadith:3534"] .dt-grade')).toHaveText(HADITH['3534'].grade)
  // al-Muyassar folded under the ayah, for the Arabic reader
  await expect(page.locator('[data-text="quran:5:6"] .nm-tafsir summary')).toHaveText('التفسير الميسر')
  await expect(page.getByTestId('nm-step-links').locator('[data-item="lesson:wudu"]')).toBeVisible()
  if (QUIZ) {
    const quiz = page.getByTestId('nm-quiz')
    await expect(quiz.locator('[data-question]')).toHaveCount(2)
    const q = quiz.locator('[data-question="wudu-1"]')
    await q.getByTestId('nm-show').click()
    // the answer is the grounding text itself, verbatim
    await expect(q.locator('[data-text="hadith:3534"] .dt-hadith-text')).toHaveText(HADITH['3534'].text)
    await q.getByRole('button', { name: 'أراجعها' }).click()
    await expect(q.getByRole('status')).toHaveText('تبقى هنا حين تعود إليها.')
    await shot(page, 'ar-step-wudu-questions', true)
  } else {
    await expect(page.getByTestId('nm-quiz')).toHaveCount(0)
    await expect(page.locator('[data-question]')).toHaveCount(0)
    await shot(page, 'ar-step-wudu', true)
  }
  await noSideScroll(page)
  // the next step, and the lesson opens in the app
  await page.getByTestId('nm-next').click()
  await expect(page).toHaveURL(/\/today\/newmuslim\/salah/)
  await page.getByTestId('nm-step-links').locator('[data-item="lesson:prayer"]').click()
  await expect(page).toHaveURL(/\/today\/lesson\/prayer/)
})

test('English, a step: our words, Sahih International beside the ayah, HadeethEnc’s English beside the hadith', async ({ page }) => {
  await page.goto('/today/newmuslim/shahada?lang=en&theme=light')
  const S = STEPS.find((s) => s.id === 'shahada')!
  await expect(page.locator('.dt-head h1')).toHaveText(S.title.en)
  await expect(page.locator('.nm-body')).toHaveText(S.body.en)
  await expect(page.locator('.nm-mt')).toHaveCount(0)
  await expect(page.locator('[data-text="quran:47:19"] .nm-ayah')).toHaveText(AYAT['quran:47:19'].text)
  await expect(page.locator('[data-text="quran:47:19"] .translation')).toHaveText(AYAT['quran:47:19'].text_en)
  const h = (en as { hadith: Record<string, { text: string }> }).hadith['3414']
  await expect(page.locator('[data-text="hadith:3414"] .dt-hadith-tr')).toHaveText(h.text)
  await expect(page.locator('[data-text="hadith:3414"] .dt-hadith-text')).toHaveText(HADITH['3414'].text)
  await noSideScroll(page)
  await shot(page, 'en-step-shahada', true)
})

test('French (a machine-translated interface): our words marked, the ayah’s human meaning from QuranEnc, the hadith in French', async ({ page }) => {
  await page.goto('/today/newmuslim/salah?lang=fr&theme=light')
  await expect(page.locator('.nm-mt')).toHaveText('Traduction automatique')
  const m = (fr as { ayat: Record<string, { text: string }> }).ayat['quran:20:14']
  await expect(page.locator('[data-text="quran:20:14"] .meaning-block .translation').first()).toHaveText(m.text)
  const h = (fr as { hadith: Record<string, { text: string; lang: string }> }).hadith['4968']
  await expect(page.locator('[data-text="hadith:4968"] .dt-hadith-tr')).toHaveText(h.text)
})

test('the plan: start, next, skip, pause, resume, jump, restart; kept on the device; no count shown', async ({ page }) => {
  await page.goto('/today/newmuslim?lang=ar&theme=light')
  await page.getByTestId('nm-plan-start').click()
  const today = page.getByTestId('nm-today')
  await expect(today).toHaveAttribute('data-day', '1')
  await expect(today.locator('[data-item="nm:shahada"]')).toBeVisible()
  await page.getByTestId('nm-plan-next').click()
  await expect(today).toHaveAttribute('data-day', '2')
  await page.getByTestId('nm-plan-skip').click()
  await expect(today).toHaveAttribute('data-day', '3')
  await shot(page, 'ar-plan-day3', true)
  await page.getByTestId('nm-plan-pause').click()
  await expect(page.getByTestId('nm-plan').getByRole('status')).toHaveText('الخطة متوقفة الآن. تعود إليها متى شئت.')
  await page.reload()
  await expect(page.getByTestId('nm-plan-resume')).toBeVisible()
  await page.getByTestId('nm-plan-resume').click()
  await expect(today).toHaveAttribute('data-day', '3')
  // any day from the list; the review day says so
  await page.locator('.nm-days summary').click()
  await page.locator('.nm-day-btn[data-day="7"]').click()
  await expect(today).toHaveAttribute('data-day', '7')
  await expect(today.locator('.dt-note')).toHaveText('يوم هادئ: راجع ما قرأت على مهل')
  await shot(page, 'ar-plan-days', true)
  // no number of days done, no percentage, no streak anywhere on the page
  const text = await page.getByTestId('nm-plan').innerText()
  expect(text).not.toMatch(/%|٪|من ٣٠|of 30/)
  await page.getByTestId('nm-plan-restart').first().click()
  await expect(today).toHaveAttribute('data-day', '1')
  await noSideScroll(page)
})

test('the way in: the starting path’s sheet; the settings only with «شرح مبسّط» on; the home page itself unchanged', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  await expect(page.locator('.dt-today')).toBeVisible()
  await expect(page.getByText('المسلم الجديد', { exact: false })).toHaveCount(0)
  await page.getByTestId('home-starter').click() // «مسار البداية», its own card since add220 §3
  const entry = page.getByTestId('nm-entry')
  await expect(entry).toHaveText('المسلم الجديد: خطوات قصيرة وخطة لأول ٣٠ يومًا')
  await shot(page, 'ar-starter-sheet')
  await entry.click()
  await expect(page).toHaveURL(/\/today\/newmuslim/)
  await expect(page.getByTestId('nm-index')).toBeVisible()
  // the settings: nothing until the reader turns «شرح مبسّط للجديد على الإسلام» on
  await page.goto('/?lang=ar&theme=light')
  await page.getByRole('button', { name: 'الإعدادات' }).filter({ visible: true }).first().click()
  await expect(page.getByTestId('nm-entry-settings')).toHaveCount(0)
  await page.getByRole('switch', { name: 'شرح مبسّط للجديد على الإسلام' }).click()
  await expect(page.getByTestId('nm-entry-settings')).toBeVisible()
  await page.getByTestId('nm-entry-settings').scrollIntoViewIfNeeded()
  await shot(page, 'ar-settings-simple-on')
  await page.getByTestId('nm-entry-settings').click()
  await expect(page).toHaveURL(/\/today\/newmuslim/)
})

test('English: the index and the sheet’s line', async ({ page }) => {
  await page.goto('/today/newmuslim?lang=en&theme=light')
  await expect(page.locator('.dt-head h1')).toHaveText('The new Muslim')
  await expect(page.getByTestId('nm-steps').locator('[data-step]')).toHaveCount(STEPS.length)
  await page.getByTestId('nm-plan-start').click()
  await expect(page.getByTestId('nm-today').locator('.nm-day')).toHaveText('Day 1')
  await noSideScroll(page)
  await shot(page, 'en-index', true)
  await page.goto('/?lang=en&theme=light')
  await page.getByTestId('home-starter').click() // «مسار البداية», its own card since add220 §3
  await expect(page.getByTestId('nm-entry')).toHaveText('The new Muslim: short steps and a plan for the first 30 days')
})

test('an unknown step goes to the steps; 320 px at 130% text: nothing scrolls sideways', async ({ page }) => {
  await page.goto('/today/newmuslim/nothing?lang=ar&theme=light')
  await expect(page).toHaveURL(/\/today\/newmuslim(\?|$)/)
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/today/newmuslim/pillars?lang=ar&theme=light')
  await expect(page.getByTestId('nm-step')).toBeVisible()
  await page.evaluate(() => document.documentElement.style.setProperty('font-size', '130%'))
  await noSideScroll(page)
})
