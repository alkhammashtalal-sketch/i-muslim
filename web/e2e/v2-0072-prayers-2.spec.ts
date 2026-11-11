import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import data from '../src/lessons/prayer-data.json' with { type: 'json' }
import batch1 from '../src/lessons/prayer/prayers-batch-1.json' with { type: 'json' }
import batch2 from '../src/lessons/prayer/prayers-batch-2.json' with { type: 'json' }
import views from '../../data/disputed-views.json' with { type: 'json' }
import { buildSteps, mergeSets } from '../src/lessons/prayer/prayers.js'
import { HAVE_DATA, noSideScroll, openLesson as open, pageErrors, SHOTS, shotWhole, stepperFits, textsAreTheRows } from './lesson-helpers'

// «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6): the other prayers under the five, each step by step. Here four of
// them, in Arabic and English at 390: the witr (one rakah, its qunut), the funeral prayer (four takbirs, no rakah, no
// map, no «تدرّب معي»), the Eid prayer (behind the imam, its boxes of more than one view) and istikhara (its
// supplication exactly as its hadith, 3293). Every step reached by «التالي», its title the definitions' own, every
// hadith and ayah text its row's bytes, every «فيها أكثر من قول» box with its views and their links, nothing wider
// than the screen, no console error and no request outside the page.
//   npx vite preview --port 4191 && BASE_URL=http://localhost:4191 npx playwright test e2e/v2-0072-prayers-2.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(!HAVE_DATA, 'the texts come from our server by id: answered here from data/processed, outside git')

type Def = Parameters<typeof buildSteps>[0]
type Step = { key: string; title: { ar: string; en: string }; at: { r: number | null }; khilafs: { khilaf: { topic: { ar: string } } }[] }
const SET = mergeSets(batch1, batch2, data) as unknown as Parameters<typeof buildSteps>[1] & { prayers: Def[]; steps: unknown[] }
const ALL = [...data.steps, ...SET.steps]
const steps = (id: string) => buildSteps(SET.prayers.find((p) => p.id === id)!, SET, ALL) as unknown as Step[]
// the rows the page asks for: the approved lesson's and batch 2's
const ROWS = { hadith: { ...data.hadith, ...(batch2.hadith as Record<string, unknown>) }, quran: data.quran }
const openLesson = (page: Page, o: Parameters<typeof open>[2] = {}) => open(page, 'prayer', { data: ROWS, ...o })
const VIEWS = new Map((views as { places: { key: string; views: unknown[] }[] }).places.map((p) => [p.key, p.views.length]))

test('the cards: the five, then «صلوات أخرى» with batch 2’s thirteen', async ({ page }) => {
  const w = await openLesson(page, { prayer: undefined, step: 0 })
  await expect(page.locator('#lsn-prayer .pm-other-h')).toHaveText('صلوات أخرى')
  const names = (batch2.prayers as unknown as Def[]).map((p) => p.name.ar)
  await expect(page.locator('#lsn-prayer .pm-cards-other .pm-name')).toHaveText(names)
  // the funeral prayer and the missed prayer have no count of rakahs on their card; the witr's line says its one rakah
  await expect(page.locator('#lsn-prayer .pm-card[data-prayer="janazah"] .pm-meta')).toHaveText(['أربع تكبيرات وأنت قائم'])
  await expect(page.locator('#lsn-prayer .pm-card[data-prayer="witr"] .pm-meta')).toHaveText(['ركعة واحدة، أو أكثر وترًا'])
  await noSideScroll(page)
  if (SHOTS) await shotWhole(page, path.join(SHOTS, 'prayers-2-choose-ar.png'))
  await page.locator('#lsn-prayer .pm-card[data-prayer="witr"]').click()
  await expect(page).toHaveURL(/prayer=witr/)
  await expect(page.locator('#lsn-prayer .intro-text')).toContainText('صلاة الوتر خطوةً خطوة')
  expect(pageErrors(w)).toEqual([])
  expect(w.outside).toEqual([])
})

for (const lang of ['ar', 'en'] as const) {
  for (const id of ['witr', 'janazah', 'eid', 'istikhara']) {
    test(`${id} (${lang}): every step by «التالي», its texts the rows’ own, its boxes with their views`, async ({ page }) => {
      test.setTimeout(240_000)
      const list = steps(id)
      const w = await openLesson(page, { prayer: id, step: 1, lang })
      let boxes = 0
      for (let i = 0; i < list.length; i++) {
        const s = list[i]
        if (i) await page.locator('#lsn-prayer nav.stepper .btn.primary').click()
        await expect(page.locator('#lsn-prayer .card h1').first()).toHaveText(s.title[lang])
        await expect(page.locator('#lsn-prayer .lsn-pending')).toHaveCount(0)
        await textsAreTheRows(page, 'prayer')
        // the boxes of more than one view: the fixed sentence, and the views with their links where our file has them
        const k = page.locator('#lsn-prayer .card .khilaf')
        await expect(k).toHaveCount(s.khilafs.length)
        for (let j = 0; j < s.khilafs.length; j++) {
          await expect(k.nth(j).locator('.fixed')).toHaveText(lang === 'ar' ? 'هذه المسألة فيها أكثر من قول عند أهل العلم' : 'Scholars hold more than one view on this matter')
          const n = VIEWS.get(s.khilafs[j].khilaf.topic.ar) ?? 0
          await expect(k.nth(j).locator('.views .view')).toHaveCount(n)
          for (const a of await k.nth(j).locator('.views .view a').all()) await expect(a).toHaveAttribute('href', /^https:\/\/(binbaz\.org\.sa|binothaimeen\.net)\//)
          await expect(k.nth(j).locator('a.referral')).toHaveAttribute('href', 'https://www.alifta.gov.sa')
          boxes++
        }
        if (i === 0 || i === list.length - 1) await noSideScroll(page)
      }
      await stepperFits(page, 'prayer')
      if (id === 'janazah') {
        // no rakah: no map, no «تدرّب معي»; the four takbirs, the second the Ibrahimi blessing's own step
        await expect(page.locator('#lsn-prayer .pm-map')).toHaveCount(0)
        await expect(page.locator('#lsn-prayer .pm-practice-btn')).toHaveCount(0)
        expect(list.map((s) => s.key)).toEqual(['intro', 'b2_jz_what', 'b2_jz_t1', 'ibrahimiyya', 'b2_jz_t3', 'b2_jz_t4'])
        expect(boxes).toBe(1)
      }
      if (id === 'witr') {
        await expect(page.locator('#lsn-prayer .pm-map .pm-r')).toHaveCount(1)
        expect(list.some((s) => s.key === 'b2_wt_qunut')).toBe(true)
      }
      if (id === 'eid') expect(boxes).toBeGreaterThanOrEqual(2)
      if (id === 'istikhara') {
        // the supplication: 3293's own words, cut where the definitions cut them
        await expect(page.locator('#lsn-prayer .say-box [data-ref="hadith:3293"][data-lang="ar"]')).toHaveCount(1)
        await expect(page.locator('#lsn-prayer .say-box [data-ref="hadith:3293"][data-lang="ar"]')).toContainText('أَسْتَخِيرُكَ بِعِلْمِكَ')
      }
      if (SHOTS) await shotWhole(page, path.join(SHOTS, `prayers-2-${id}-${lang}-last.png`))
      expect(pageErrors(w)).toEqual([])
      expect(w.outside).toEqual([])
    })
  }
}

test('the Eid prayer: behind the imam, no choice of alone or imam on its first step', async ({ page }) => {
  const w = await openLesson(page, { prayer: 'eid', step: 1 })
  await expect(page.locator('#lsn-prayer .card .pm-mode')).toHaveCount(0)
  await expect(page.locator('#lsn-prayer .card .do-text')).toHaveText('تتوضأ، ثم تقف مع الناس خلف الإمام مستقبل القبلة، ناويًا صلاة العيد بقلبك.')
  if (SHOTS) await shotWhole(page, path.join(SHOTS, 'prayers-2-eid-ar-1.png'))
  expect(pageErrors(w)).toEqual([])
})
