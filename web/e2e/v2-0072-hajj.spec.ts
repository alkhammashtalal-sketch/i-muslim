import path from 'node:path'
import { expect, test } from '@playwright/test'
import data from '../src/lessons/hajj-data.json' with { type: 'json' }
import { canvasDrawn, HAVE_DATA, noSideScroll, openLesson, pageErrors, SHOTS, shotWhole, stepperFits, textsAreTheRows } from './lesson-helpers'

// «الحج والعمرة خطوة خطوة» (add-on 0072-add160 §ب5), in Arabic and English at 390: the umrah, every step reached by
// «التالي» (ihram from the miqat, the talbiya as 4535 words it, tawaf, the two rakahs, sa‘y, shaving), and the day of
// Arafah. Each step's title the data's own, every hadith and ayah text its row's bytes, every «فيها أكثر من قول» box
// with its fixed sentence, its texts and the referral, the companion drawn (in ihram), nothing wider than the screen, no
// console error and no request outside the page.
//   npx vite preview --port 4231 && BASE_URL=http://localhost:4231 npx playwright test e2e/v2-0072-hajj.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(!HAVE_DATA, 'the texts come from our server by id: answered here from data/processed, outside git')

type Step = { n: number; key: string; title: { ar: string; en: string }; khilafs: { topic: { ar: string; en: string }; texts: unknown[] }[]; say: unknown }
const STEPS = data.steps as unknown as Step[]
const at = (key: string) => STEPS.findIndex((s) => s.key === key)
const FIXED = { ar: 'هذه المسألة فيها أكثر من قول عند أهل العلم', en: 'Scholars hold more than one view on this matter' }

for (const lang of ['ar', 'en'] as const) {
  test(`the umrah (${lang}): every step by «التالي», its texts the rows’ own, its boxes with their texts and the referral`, async ({ page }) => {
    test.setTimeout(240_000)
    const from = at('u_what'), to = at('u_halq')
    const w = await openLesson(page, 'hajj', { data, step: from + 1, lang })
    await expect(page.locator('#lsn-hajj .card .kicker')).toContainText(lang === 'ar' ? 'العمرة' : 'Umrah')
    let boxes = 0
    for (let i = from; i <= to; i++) {
      const s = STEPS[i]
      if (i > from) await page.locator('#lsn-hajj nav.stepper .btn.primary').click()
      await expect(page).toHaveURL(new RegExp(`step=${i + 1}`))
      await expect(page.locator('#lsn-hajj .card h1').first()).toHaveText(s.title[lang])
      await expect(page.locator('#lsn-hajj .lsn-pending')).toHaveCount(0)
      expect(await textsAreTheRows(page, 'hajj'), s.key).toBeGreaterThan(0)
      const k = page.locator('#lsn-hajj .card .khilaf')
      await expect(k).toHaveCount(s.khilafs.length)
      for (let j = 0; j < s.khilafs.length; j++) {
        await expect(k.nth(j).locator('.topic').first()).toHaveText(s.khilafs[j].topic[lang])
        await expect(k.nth(j).locator('.fixed')).toHaveText(FIXED[lang])
        await expect(k.nth(j).locator('.how-item').first()).toBeVisible()
        await expect(k.nth(j).locator('a.referral')).toHaveAttribute('href', 'https://www.alifta.gov.sa')
        boxes++
      }
      if (s.key === 'u_ihram') {
        // the talbiya: 4535's own words, cut where the data cuts them
        const say = page.locator('#lsn-hajj .say-box [data-ref="hadith:4535"][data-lang="ar"][data-field="hadeeth"]')
        await expect(say).toHaveCount(1)
        const bare = (await say.textContent())!.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        expect(bare).toBe('لبيك اللهم، لبيك، لبيك لا شريك لك لبيك، إن الحمد والنعمة لك والملك لا شريك لك')
      }
      await noSideScroll(page)
    }
    // the perfume, the ihram prayer and the leather socks: three boxes in the umrah
    expect(boxes).toBe(3)
    await stepperFits(page, 'hajj')
    if (SHOTS) await shotWhole(page, path.join(SHOTS, `hajj-umrah-${lang}-last.png`))
    expect(pageErrors(w)).toEqual([])
    expect(w.outside).toEqual([])
  })

  test(`the day of Arafah (${lang}): its texts and the companion in ihram`, async ({ page }) => {
    test.setTimeout(120_000)
    const i = at('h_arafa')
    const w = await openLesson(page, 'hajj', { data, step: i + 1, lang })
    await expect(page.locator('#lsn-hajj .card h1').first()).toHaveText(STEPS[i].title[lang])
    await expect(page.locator('#lsn-hajj .card .kicker')).toContainText(lang === 'ar' ? 'أيام الحج' : 'The days of Hajj')
    expect(await textsAreTheRows(page, 'hajj')).toBeGreaterThan(8)
    // Jabir's description carries whose words it is; the virtue of the day is 8288's own
    await expect(page.locator('#lsn-hajj .card .speaker').first()).toHaveText(lang === 'ar' ? 'من وصف جابر رضي الله عنه لحجة النبي ﷺ' : 'Jabir describing the Hajj of the Prophet ﷺ (may Allah be pleased with him)')
    await expect(page.locator('#lsn-hajj .card [data-ref="hadith:8288"]').first()).toBeVisible()
    await expect(page.locator('#lsn-hajj .card .khilaf')).toHaveCount(0)
    // the companion is drawn (WebGL in the test browser)
    await expect.poll(() => canvasDrawn(page, '#lsn-hajj .stage-canvas canvas'), { timeout: 15_000 }).toBe(true)
    await noSideScroll(page)
    await stepperFits(page, 'hajj')
    if (SHOTS) await shotWhole(page, path.join(SHOTS, `hajj-arafa-${lang}.png`))
    expect(pageErrors(w)).toEqual([])
    expect(w.outside).toEqual([])
  })
}

test('the starting path’s «الحج» step offers the lesson, as «الصلاة» and «الطهارة» offer theirs', async ({ page }) => {
  await page.goto('/start/hajj?lang=ar&theme=light')
  await expect(page.locator('.ss-ask')).toBeVisible()
  const card = page.getByTestId('starter-lesson')
  await expect(card.getByRole('link', { name: 'علّمني الحج والعمرة' })).toBeVisible()
  await card.getByRole('link', { name: 'علّمني الحج والعمرة' }).click()
  await expect(page).toHaveURL(/\/today\/lesson\/hajj/)
  await expect(page.locator('#lsn-hajj')).toBeAttached({ timeout: 20_000 })
})
