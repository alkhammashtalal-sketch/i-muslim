import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { HAS_HADITH, hadithLinesOf } from '../../worker/test/hadith-data'
// Our server's routes only (/api/… at the root): on vite dev a glob «**/api/**» also caught the app's own modules
// under /src/api/ and the page never started (release 1.3's e2e pass).
const API = /^https?:\/\/[^/]+\/api\//

// Decision 15 of 1.3: the dhikr's meaning from Hisn al-Muslim (IslamHouse) in the reader's language, a human
// translation, under the Arabic, which stays, with its credit «<book> · <translator or publisher> · IslamHouse» linking
// the book's page; a dhikr with no confident match shows nothing new. Italian and French, at 390 px (the mobile
// project): «أذكار الصباح» and «أذكار المساء» (3008, 5490) and a page of «أذكار المواقف». The adhkar list is mocked
// from data/processed as the Worker answers it (no request leaves the page).
//   cd web && BASE_URL=http://localhost:5231 npx playwright test e2e/hisn-1.3.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAS_HADITH, 'data/processed/hadith.jsonl absent')
// at 390 px, the mobile project (its header): on the desktop project the line ran past 390 by the window's width
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.use({ serviceWorkers: 'block' })

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) as T
type HisnFile = { lang: string; source: { url: string; by: string | null }; rows: Record<string, { text: string }> }
const HL = new Map(read<{ highlights: { id: string; segments: string[] }[] }>('data/adhkar-highlights.json').highlights.map((h) => [h.id, h.segments]))
const IDS = ['3008', '5490']
type Row = { id: string; lang: string; title: string | null; hadeeth: string; grade: string; attribution: string; tier: string; version: string }
const ROWS = (HAS_HADITH ? hadithLinesOf(IDS) : []).filter((l) => l.trim()).map((l) => JSON.parse(l) as Row)
const SHOTS = path.join(ROOT, 'relay/w1/0072-review-queue/hisn-1.3/shots')

async function quiet(page: Page) {
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(API, (r) => {
    const u = new URL(r.request().url())
    if (u.pathname !== '/api/adhkar/301') return r.abort()
    const lang = u.searchParams.get('lang') ?? 'ar'
    const items = IDS.map((id) => {
      const ar = ROWS.find((x) => x.id === id && x.lang === 'ar')!
      const tr = ROWS.find((x) => x.id === id && x.lang === lang)
      return {
        id,
        title: ar.title,
        text: ar.hadeeth,
        grade: ar.grade,
        attribution: ar.attribution,
        tier: ar.tier,
        version: ar.version,
        highlights: HL.get(id) ?? [],
        count: null,
        ...(tr ? { translation: { lang: tr.lang, title: tr.title, text: tr.hadeeth, grade: tr.grade, attribution: tr.attribution, version: tr.version } } : {}),
      }
    })
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ category: '301', items }) })
  })
}

const CASES = [
  { lang: 'it', book: 'La fortezza del musulmano', shown: ['morning:3008', 'morning:5490'], none: ['evening:3008'], mq: { sit: 'travel', key: 'mq:travel-0' } },
  // scope-1.3.2 item 2.4: fr morning:3008 now has binwahaf.com's meaning (e2e/hisn-fr-ur-r132.spec.ts checks it)
  { lang: 'fr', book: 'La Citadelle du musulman', shown: ['morning:5490'], none: [], mq: { sit: 'sleep', key: 'mq:sleep-0' } },
] as const

for (const c of CASES)
  test(`${c.lang}: Hisn al-Muslim's meaning under the dhikr, credited, and nothing where it did not match`, async ({ page }) => {
    const file = read<HisnFile>(`data/hisn-meanings/${c.lang}.json`)
    const credit = [c.book, file.source.by, 'IslamHouse'].filter(Boolean).join(' · ')
    await quiet(page)
    for (const part of ['morning', 'evening'] as const) {
      await page.goto(`/today/adhkar?lang=${c.lang}&part=${part}`)
      for (const k of [...c.shown, ...c.none].filter((x) => x.startsWith(`${part}:`))) {
        const id = k.split(':')[1]
        const card = page.locator(`.tool-card[data-hadith="${id}"]`)
        await expect(card).toBeVisible()
        // the Arabic box is there as before
        await expect(card.getByTestId(`box-${id}`)).toHaveAttribute('lang', 'ar')
        const m = card.getByTestId(`hisn-${k}`)
        if ((c.shown as readonly string[]).includes(k)) {
          await expect(m.locator('.txt')).toHaveText(file.rows[k].text)
          await expect(m.locator('.txt')).toHaveAttribute('lang', c.lang)
          await expect(m.locator('[data-human]')).toBeVisible()
          // add-on 0072-add266: the meaning's edition is credited first; a reading from another edition after it
          const a = m.getByTestId('hisn-credit').first()
          await expect(a).toHaveText(credit)
          await expect(a).toHaveAttribute('href', file.source.url)
          // inside the card at 390 px: no line runs past the screen
          const box = await m.boundingBox()
          expect(box!.x + box!.width).toBeLessThanOrEqual(390)
        } else {
          // add-on 0072-add266: no approved meaning in the reader's language: the line that says so, never another
          // language's text as if it were the reader's (the English edition's follows, marked English)
          await expect(m.getByTestId('dhikr-none')).toBeVisible()
          if (await m.locator('.txt').count()) await expect(m.locator('.txt')).toHaveAttribute('lang', 'en')
        }
      }
      fs.mkdirSync(SHOTS, { recursive: true })
      if (part === 'morning') {
        await page.getByTestId(`hisn-${c.shown[0]}`).scrollIntoViewIfNeeded()
        await page.screenshot({ path: path.join(SHOTS, `${c.lang}-morning-390.png`) })
      }
    }
    // «أذكار المواقف»: the situation's page
    await page.goto(`/mawaqif/${c.mq.sit}?lang=${c.lang}`)
    const mq = page.locator('.mq-card')
    await expect(mq).toBeVisible()
    await expect(mq.getByTestId(`hisn-${c.mq.key}`).locator('.txt')).toHaveText(file.rows[c.mq.key].text)
    // add-on 0072-add264: the reading may come from another edition, credited beside it; the meaning's edition is first
    await expect(mq.getByTestId('hisn-credit').first()).toHaveAttribute('href', file.source.url)
    await page.screenshot({ path: path.join(SHOTS, `${c.lang}-mawaqif-${c.mq.sit}-390.png`) })
  })

test('Arabic: no meaning block, the adhkar as before', async ({ page }) => {
  await quiet(page)
  await page.goto('/today/adhkar?lang=ar&part=morning')
  await expect(page.locator('.tool-card[data-hadith="3008"]')).toBeVisible()
  await expect(page.locator('.dhikr-hisn')).toHaveCount(0)
})
