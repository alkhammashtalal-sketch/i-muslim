// The sixth batch of «حبر» (relay: BATCH-6.md, section أ), what is its own; the rules every screen answers to are
// ink-screens-1224.spec.ts's, by its list of screens.
//   1 the opening words of «عن التطبيق» and «المصادر والشكر» 8 points and more from the vines, by the ink, in all 32 languages;
//     and with the phone's larger text in the longest;
//   2 what is turned to from a page is read from its first word: another saying, the next name;
//   3 «رياض الصالحين»: a chapter and a hadith from their first word, the index where it was left (where the build has the book);
//   4 «خطتي»: from its setting to its day, the day memorised and not, a pause and its end, its sheets; one filled button in each;
//   5 «محفوظاتي»: a row opens, its «✕» only removes; each tab its own;
//   6 a hadith's question in «حبر»: a wrong answer, the right one, the next, and folded when done, the head where it stands;
//   7 «الأربعون»: a hadith covered and shown keeps its frame round it.
//   cd web && VITE_THEME_INK=on VITE_ADHKAR_FOCUS=1 VITE_POLISH_…=on npx vite --port <p>
//   BASE_URL=http://127.0.0.1:<p> npx playwright test e2e/ink-b6a-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { INTERFACE_LANGS } from '../../shared/langs'
import { fromVines } from './helpers/vines'
import { workerRoutes } from './helpers/worker-data'
import { DATA as NAMES, fromData } from './names-stub'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.setTimeout(900_000)

const PLACE = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'gps', country: 'SA' }

/** A page of the app in «حبر», with no network but the server's own files, the welcome seen, the clock still. */
async function open(page: Page, route: string, o: { lang?: string; w?: number; h?: number; at?: string; store?: Record<string, unknown>; quiz?: { id: string } } = {}) {
  const lang = o.lang ?? 'ar'
  await page.setViewportSize({ width: o.w ?? 390, height: o.h ?? 844 })
  await page.clock.setFixedTime(new Date(o.at ?? '2026-12-15T13:05:00+03:00'))
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => r.fulfill({ status: 404, json: { ok: false, error: 'not_found' } }))
  await workerRoutes(page, undefined, { samples: true })
  await page.route(/\/api\/names\//, (r) => {
    const x = fromData(new URL(r.request().url()))
    return r.fulfill({ status: x.status, json: x.body })
  })
  if (o.quiz) await page.route(new RegExp(`/api/hadith/${o.quiz.id}/quiz`), (r) => r.fulfill({ json: o.quiz }))
  // the storage written from a file of the app's own origin, then the page opened new
  await page.goto('/robots.txt')
  await page.evaluate(
    ([lang, place, more]) => {
      localStorage.clear()
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('muslim.style.v1', JSON.stringify({ style: 'ink', appearance: 'auto' }))
      for (const [k, v] of Object.entries(more)) localStorage.setItem(k, JSON.stringify(v))
    },
    [lang, PLACE, o.store ?? {}] as const,
  )
  await page.goto(route)
  await page.locator('.ik-page, [data-testid="welcome-start"]').first().waitFor()
  if (await page.getByTestId('welcome-start').isVisible()) await page.getByTestId('welcome-start').click()
  await page.locator('.ik-page').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

/** The languages in eights, each a test of its own (every page is shot three times). */
const EIGHTS = Array.from({ length: Math.ceil(INTERFACE_LANGS.length / 8) }, (_, i) => INTERFACE_LANGS.slice(i * 8, i * 8 + 8))
for (const langs of EIGHTS)
  test(`1. the opening words of «عن التطبيق» and «المصادر والشكر» 8 and more from the vines, by the ink: ${langs.join(' ')}`, async ({ page }) => {
    const bad: string[] = []
    const look = async (what: string) => {
      const v = await fromVines(page)
      if (v.art < 1200) bad.push(`${what}: the vines were not painted`)
      if (v.words < 150) bad.push(`${what}: no words were painted`)
      if (v.least < 8) bad.push(`${what}: ${v.least.toFixed(1)}`)
    }
    for (const lang of langs)
      for (const route of ['/#about', '/sources']) {
        await open(page, route, { lang })
        await page.locator('.ik-headpiece-art img').first().evaluate((e: HTMLImageElement) => e.decode().catch(() => undefined))
        await look(`${route} ${lang}`)
        if (!['ar', 'de', 'ur', 'ta'].includes(lang)) continue
        for (const [w, k] of [[320, 1], [440, 1], [390, 1.5], [375, 2]] as const) {
          await page.setViewportSize({ width: w, height: 1100 })
          await page.evaluate((k) => (document.documentElement.style.fontSize = `${16 * k}px`), k)
          await page.waitForTimeout(150)
          await look(`${route} ${lang} ${w} × ${k}`)
        }
      }
    expect(bad).toEqual([])
  })

/** How far the page is scrolled. */
const depth = (page: Page) => page.locator('.ik-scroll').evaluate((e) => Math.round(e.scrollTop))
/** The buttons of the page (not of a sheet over it) that are filled. */
const filled = (page: Page) =>
  page.locator('.ik-page').evaluate((e) =>
    [...e.querySelectorAll('button, a')]
      .filter((x) => !x.closest('dialog') && x.checkVisibility() && x.getBoundingClientRect().height > 30 && Number(getComputedStyle(x).backgroundColor.match(/[\d.]+/g)![3] ?? 1) > 0.5)
      .map((x) => x.textContent!.trim()),
  )

test('2. what is turned to from a page is read from its first word: another saying, the next name', async ({ page }) => {
  await open(page, '/today/salaf/3')
  await page.getByTestId('salaf-row-12').click()
  await expect(page).toHaveURL(/\/today\/salaf\/12$/)
  await expect(page.getByTestId('salaf-page')).toHaveAttribute('data-n', '12')
  expect(await depth(page)).toBe(0)
  await open(page, '/today/name/1')
  await page.getByTestId('name-next').click()
  await expect(page).toHaveURL(/\/today\/name\/2$/)
  await expect(page.locator('.nci .nc-name')).toHaveText(NAMES.entries[1].name)
  expect(await depth(page)).toBe(0)
})

test('3. «رياض الصالحين»: a chapter and a hadith from their first word, the index where it was left', async ({ page }) => {
  await open(page, '/today/riyad', { h: 600 })
  await page.locator('[data-testid="riyad-index"], .ryi .dt-intro').first().waitFor()
  test.skip(!(await page.getByTestId('riyad-index').count()), 'no data/processed/riyad-book in this checkout')
  await page.getByTestId('riyad-bab-2').scrollIntoViewIfNeeded()
  await page.locator('.ik-scroll').evaluate((e) => e.scrollBy(0, 40))
  const at = await depth(page)
  expect(at).toBeGreaterThan(20)
  await page.getByTestId('riyad-bab-2').click()
  await expect(page.getByTestId('riyad-chapter')).toHaveAttribute('data-bab', '2')
  expect(await depth(page)).toBe(0)
  await page.locator('.ik-scroll').evaluate((e) => e.scrollTo(0, 700))
  await page.goBack()
  await expect(page.getByTestId('riyad-index')).toBeVisible()
  expect(await depth(page)).toBe(at)
  await open(page, '/today/riyad/1/1', { h: 600 })
  await page.locator('.ik-scroll').evaluate((e) => e.scrollTo(0, 300))
  await page.getByTestId('riyad-next-hadith').click()
  await expect(page.getByTestId('riyad-hadith')).toHaveAttribute('data-riyad', '2')
  expect(await depth(page)).toBe(0)
  expect(await filled(page)).toHaveLength(1)
})

test('4. «خطتي»: from its setting to its day, the day memorised and not, a pause and its end, its sheets; one filled button in each', async ({ page }) => {
  await open(page, '/today/wird')
  expect(await filled(page)).toHaveLength(1)
  await page.getByTestId('lines-3').click()
  await expect(page.getByTestId('lines-3')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('what-juz').click()
  await expect(page.getByTestId('juz-select')).toBeVisible()
  await page.getByTestId('save-plan').click()
  await expect(page.getByTestId('plan-hero')).toBeVisible()
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('muslim.wird.v1')!) as { what: unknown; lines: number; done: number; doneOn?: string; pause?: unknown })
  expect(await kept()).toMatchObject({ what: { kind: 'juz', n: 30 }, lines: 3 })
  // its day: memorised, and not
  expect(await filled(page)).toHaveLength(1)
  await page.getByTestId('memorised').click()
  await expect(page.getByTestId('memorised')).toHaveAttribute('aria-pressed', 'true')
  expect((await kept()).doneOn).toBeTruthy()
  // («افتح ورد اليوم», at the screen's foot: the one filled button of the day, memorised or not; the council's third round, 13 and 14)
  await expect(page.locator('.ik-foot > [data-testid="open-portion"]')).toBeInViewport({ ratio: 1 })
  expect(await filled(page)).toHaveLength(1)
  await page.getByTestId('memorised').click()
  await expect(page.getByTestId('memorised')).toHaveAttribute('aria-pressed', 'false')
  // the prayer a part follows, from its sheet
  await page.getByTestId('after-new').click()
  await page.getByTestId('pick-after-new').getByRole('radio').last().click()
  await expect(page.getByTestId('part-new')).toHaveAttribute('data-after', 'isha')
  // a pause, and its end
  await page.getByTestId('open-pause').click()
  await page.getByTestId('pause-it').click()
  await expect(page.getByTestId('resume')).toBeVisible()
  expect(await filled(page)).toHaveLength(1)
  await page.getByTestId('resume').click()
  await expect(page.getByTestId('memorised')).toBeVisible()
  // the whole plan taken off, after it is asked
  await page.getByTestId('edit-plan').click()
  await page.locator('dialog[open] .dt-textbtn').click()
  await page.locator('dialog[open] .dt-btn-primary').click()
  await expect(page.getByTestId('save-plan')).toBeVisible()
})

test('5. «محفوظاتي»: a row opens, its «✕» only removes; each tab its own', async ({ page }) => {
  const at = '2026-12-10T10:00:00Z'
  await open(page, '/quran/saved', {
    store: {
      'muslim.reading.v1': {
        bookmarks: [
          { sura: 2, aya: 255, first: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ', more: true, at },
          { sura: 112, aya: 1, first: 'قُلْ هُوَ اللَّهُ أَحَدٌ', more: false, at },
        ],
        notes: [{ sura: 1, aya: 5, first: 'إِيَّاكَ نَعْبُدُ', more: true, text: 'أراجع التفسير', at }],
        ward: { days: 30, done: 0, reminder: false },
        favReciters: [],
      },
    },
  })
  const rows = page.locator('.svi-list > .ik-row')
  await expect(rows).toHaveCount(2)
  await rows.first().locator('.svi-x').click()
  await expect(rows).toHaveCount(1)
  await expect(page).toHaveURL(/\/quran\/saved$/)
  await page.getByRole('tab').nth(1).click()
  await expect(page.locator('.svi-note')).toHaveCount(1)
  await page.getByRole('tab').nth(2).click()
  await expect(page.locator('.svi-none')).toBeVisible()
  await page.getByRole('tab').first().click()
  await rows.first().locator('a').click()
  await expect(page).toHaveURL(/\/quran\/112\/1$/)
  // a place to read from: no ayah's panel over it
  await page.waitForTimeout(700)
  await expect(page.locator('dialog[open]')).toHaveCount(0)
})

test('6. a hadith’s question: a wrong answer beside the right one, the next, and folded when done; a choice a row, one filled button', async ({ page }) => {
  // the questions made of the samples' own benefits, as the generator makes them (scripts/index/hadith-quiz.mjs): the hadith's
  // among three of others
  const rows = fs
    .readFileSync(path.resolve(import.meta.dirname, '../../data/samples/hadith.sample.jsonl'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { id: string; lang: string; title: string; hints: string[] })
    .filter((r) => r.lang === 'ar' && r.hints?.length)
  const me = rows.find((r) => r.id === '4560')!
  const others = rows.filter((r) => r.id !== me.id).slice(0, 3)
  const questions = me.hints.slice(0, 2).map((h, i) => ({ n: i + 1, answer: 1, options: [others[0], me, others[1], others[2]].map((o) => ({ text: o === me ? h : o.hints[0], id: o.id, title: o.title })) }))
  // the iPhone's own insets: the page takes both, and nothing that holds it may move by them
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: 47, bottom: 34, left: 0, right: 0 } } as never)
  await open(page, '/hadith/4560', { quiz: { id: me.id, lang: 'ar', questions } })
  const head = () => page.locator('.ik-head').evaluate((e) => Math.round(e.getBoundingClientRect().top))
  const quiz = page.locator('#hd-quiz')
  await quiz.waitFor()
  const seen = () => quiz.locator('button, a').evaluateAll((all) => all.filter((e) => e.checkVisibility()).map((e) => ({ t: e.textContent!.trim().slice(0, 30), h: e.getBoundingClientRect().height })).filter((e) => e.h < 43.5))
  await quiz.locator('.hd-opt-btn').first().click()
  expect(await seen()).toEqual([])
  expect(await filled(page)).toHaveLength(1)
  await quiz.locator('.hd-quiz-primary').click()
  await expect(quiz.locator('.hd-opt.is-wrong')).toHaveCount(1)
  await expect(quiz.locator('.hd-opt.is-right .hd-opt-text')).toHaveText(me.hints[0])
  expect(await seen()).toEqual([])
  expect((await filled(page)).length).toBeLessThanOrEqual(1)
  await quiz.locator('.hd-quiz-primary').click()
  expect(await head()).toBe(0)
  await quiz.locator('.hd-opt-btn').nth(1).click()
  await quiz.locator('.hd-quiz-primary').click()
  await expect(quiz.locator('.hd-opt.is-wrong')).toHaveCount(0)
  await quiz.locator('.hd-quiz-primary').click()
  await expect(quiz).toHaveClass(/is-folded/)
  expect(await filled(page)).toHaveLength(0)
  expect(await head()).toBe(0)
})

test('7. «الأربعون»: a hadith covered and shown keeps its frame round it', async ({ page }) => {
  await open(page, '/today/forty')
  const row = page.locator('.wd-forty-item').first()
  await row.locator('.wd-forty-head').click()
  const text = row.locator('.wd-hadith-text')
  // the picture of the frame no larger than its text's box, and the text's room inside it
  const round = () =>
    text.evaluate((e) => {
      const a = e.querySelector('.ik-framed-art')!.firstElementChild!.getBoundingClientRect()
      const b = e.getBoundingClientRect()
      return [a.width - b.width, a.height - b.height].map(Math.round).concat(parseFloat(getComputedStyle(e).paddingTop))
    })
  const was = await round()
  expect(was[2]).toBeGreaterThan(20)
  await row.locator('.wd-btn-row > .dt-btn').first().click()
  await expect(text).toHaveClass(/is-hidden/)
  expect(await round()).toEqual(was)
  await row.locator('.wd-btn-row > .dt-btn').first().click()
  await expect(text).not.toHaveClass(/is-hidden/)
  expect(await round()).toEqual(was)
})
