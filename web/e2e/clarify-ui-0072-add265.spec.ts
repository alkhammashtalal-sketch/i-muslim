import { expect, test, type Page } from '@playwright/test'
import salahAr from './fixtures/clarify-salah-ar.json' with { type: 'json' }
import prayerEn from './fixtures/clarify-prayer-en.json' with { type: 'json' }
import { noTip } from './helpers/no-tip'

// The unclear question's card (add-ons 0072-add262, 0072-add265; Talal approved the three shapes). A mocked /api/ask
// (fixtures built from stored rows: fatwas' own titles and subtopics, ayat 2:43 and 4:103, HadeethEnc 65000): no
// request leaves the machine.
//   BASE_URL=http://127.0.0.1:5241 npx playwright test e2e/clarify-ui-0072-add265.spec.ts --project=mobile
test.beforeEach(({ page }) => noTip(page))
test.use({ serviceWorkers: 'block' })

type Body = { q: string; lang: string; prev?: { q: string; ids: string[]; clarify?: boolean } }
const ABSTAIN_AR = { type: 'abstain', message: salahAr.message, link: 'https://www.alifta.gov.sa' }
const ABSTAIN_EN = { type: 'abstain', message: prayerEn.message, link: 'https://www.alifta.gov.sa' }

/** /api/ask answers each question from `replies` (by its text), every later one with today's abstain; the bodies sent. */
async function mockAsk(page: Page, replies: Record<string, unknown>, after: unknown = ABSTAIN_AR) {
  const sent: Body[] = []
  await page.route('**/api/ask', (r) => {
    const body = JSON.parse(r.request().postData() ?? '{}') as Body
    sent.push(body)
    return r.fulfill({ json: replies[body.q] ?? after })
  })
  return sent
}

async function ask(page: Page, lang: string, q: string) {
  await page.goto(`/?lang=${lang}`)
  await page.locator('#q').fill(q)
  await page.locator('button.send').click()
  const card = page.locator('.turn').last().locator('article.card')
  await expect(card).toBeVisible()
  return card
}

const top = async (p: Page, sel: string) => (await p.locator(sel).first().boundingBox())!.y

for (const [lang, q, fixture] of [
  ['ar', 'الصلاة', salahAr],
  ['en', 'prayer', prayerEn],
] as const) {
  test(`«${q}» (${lang}): the fixed abstain at the top, then the aspects and box, «هل تقصد؟», the near texts`, async ({ page }) => {
    await mockAsk(page, { [q]: fixture }, lang === 'ar' ? ABSTAIN_AR : ABSTAIN_EN)
    const card = await ask(page, lang, q)
    const clr = card.getByTestId('clarify')
    await expect(clr).toBeVisible()
    // today's abstain first, as it is
    await expect(card.locator('.card-body-strong')).toHaveText(fixture.message)
    // the three parts, in add265's order
    const parts = clr.locator('[data-part]')
    await expect(parts).toHaveCount(3)
    expect(await parts.evaluateAll((xs) => xs.map((x) => (x as HTMLElement).dataset.part))).toEqual(['aspects', 'choices', 'near'])
    const ys = [await top(page, '.card-body-strong'), await top(page, '[data-part=aspects]'), await top(page, '[data-part=choices]'), await top(page, '[data-part=near]')]
    expect([...ys].sort((a, b) => a - b)).toEqual(ys)
    // the aspects (Arabic only: the fatwas' own subtopics) and the box
    const aspects = clr.locator('[data-part=aspects] .clr-chip')
    await expect(aspects).toHaveCount(lang === 'ar' ? 4 : 0)
    if (lang === 'ar') await expect(aspects).toHaveText((salahAr.clarify.aspects ?? []).map((a) => a.text))
    await expect(clr.locator('.clr-input')).toBeVisible()
    // the stored questions as sent, each in its own language
    await expect(clr.locator('[data-part=choices] .clr-chip')).toHaveText(fixture.clarify.choices.map((c) => c.text))
    // the near texts letter for letter, «مطابق للمصدر», their way to open
    const near = clr.locator('[data-part=near] .clr-near')
    await expect(near).toHaveCount(3)
    await expect(near.nth(0).locator('.sacred')).toHaveText(fixture.clarify.near[0].text)
    await expect(near.nth(1).locator('.sacred')).toHaveText(fixture.clarify.near[1].text)
    await expect(near.nth(2).locator('.sacred').first()).toHaveText(fixture.clarify.near[2].text)
    await expect(near.locator('.badge-verified')).toHaveCount(3)
    await expect(near.nth(0).locator('a[href="/quran/2/43"]')).toBeVisible()
    await expect(near.nth(2).locator('a[href="/hadith/65000"]')).toBeVisible()
    // no explanation on them
    await expect(clr.locator('.explain-btn, .tafsir, .explanation')).toHaveCount(0)
    // every target at least 44 px
    for (const b of await clr.locator('button, input').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    // no horizontal scroll
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}

test('«الصلاة»: tapping an aspect sends it with the first question kept, marked clarify, through /api/ask', async ({ page }) => {
  const sent = await mockAsk(page, { الصلاة: salahAr })
  const card = await ask(page, 'ar', 'الصلاة')
  await card.getByRole('button', { name: 'اسأل: وقت الصلاة' }).click()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[0].prev).toBeUndefined()
  expect(sent[1]).toMatchObject({ q: 'وقت الصلاة', lang: 'ar', prev: { q: 'الصلاة', ids: [], clarify: true } })
  // the question shows as the reader's own, and its reply comes as any reply
  await expect(page.locator('.turn').last()).toContainText('وقت الصلاة')
  await expect(page.locator('.turn').last().locator('article.card .card-body-strong')).toHaveText(salahAr.message)
})

test('«الصلاة»: a stored question by keyboard, and a written clarification, each with the first question', async ({ page }) => {
  const sent = await mockAsk(page, { الصلاة: salahAr })
  const card = await ask(page, 'ar', 'الصلاة')
  const chip = card.locator('[data-part=choices] .clr-chip').first()
  await chip.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toMatchObject({ q: salahAr.clarify.choices[0].text, prev: { q: 'الصلاة', ids: [], clarify: true } })
  // the first card's box, by its label
  const box = page.locator('.turn').first().getByLabel('أو اكتب توضيحك')
  await box.fill('صلاة الفجر')
  await box.press('Enter')
  await expect.poll(() => sent.length).toBe(3)
  expect(sent[2]).toMatchObject({ q: 'صلاة الفجر', prev: { q: 'الصلاة', ids: [], clarify: true } })
})

test('«prayer» (en): the written clarification goes with the first question', async ({ page }) => {
  const sent = await mockAsk(page, { prayer: prayerEn }, ABSTAIN_EN)
  const card = await ask(page, 'en', 'prayer')
  await card.getByLabel('Write what you mean').fill('times of prayer')
  await card.getByRole('button', { name: 'Send' }).click()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[1]).toMatchObject({ q: 'times of prayer', lang: 'en', prev: { q: 'prayer', ids: [], clarify: true } })
})

test('a near ayah opens as it always does: the mushaf at the ayah', async ({ page }) => {
  await mockAsk(page, { الصلاة: salahAr })
  const card = await ask(page, 'ar', 'الصلاة')
  await card.locator('[data-part=near] a[href="/quran/2/43"]').click()
  await expect(page).toHaveURL(/\/quran\/2\/43/)
})

const C = { type: 'referral', level: 'C', message: 'هذا السؤال يحتاج فتوى من جهة مختصة', link: 'https://www.alifta.gov.sa' }
const D = { type: 'referral', level: 'D', message: 'هذا السؤال يحتاج فتوى من جهة مختصة', link: 'https://www.alifta.gov.sa' }
for (const [name, reply, q] of [
  ['level C', C, 'ما حكم الموسيقى؟'],
  ['level D', D, 'طلقت زوجتي ثلاثا فهل وقع الطلاق؟'],
  ['out of scope', ABSTAIN_AR, 'ما عاصمة اليابان؟'],
] as const) {
  test(`${name}: the fixed reply untouched, no clarify part`, async ({ page }) => {
    await mockAsk(page, { [q]: reply })
    const card = await ask(page, 'ar', q)
    await expect(card.getByTestId('clarify')).toHaveCount(0)
    await expect(card.locator('input, .clr-chip')).toHaveCount(0)
    if (reply.type === 'referral') {
      await expect(card.locator('.card-title')).toHaveText('هذا السؤال يحتاج فتوى من جهة مختصة')
    } else {
      await expect(card.locator('.card-body-strong')).toHaveText(ABSTAIN_AR.message)
      // element for element as before: the badge, the two lines, the link
      expect(await card.evaluate((a) => [...a.children].map((x) => x.tagName + '.' + x.className))).toEqual(['DIV.badges', 'P.card-body-strong', 'P.card-body', 'A.text-link'])
    }
  })
}

test('reduced motion: nothing on the card moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mockAsk(page, { الصلاة: salahAr })
  const card = await ask(page, 'ar', 'الصلاة')
  const moves = await card.getByTestId('clarify').evaluate((el) =>
    [...el.querySelectorAll('*')].filter((x) => {
      const s = getComputedStyle(x)
      return s.transitionDuration.split(',').some((d) => parseFloat(d) > 0) || s.animationName !== 'none'
    }).length,
  )
  expect(moves).toBe(0)
})

