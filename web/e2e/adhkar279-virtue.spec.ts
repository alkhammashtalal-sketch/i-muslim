import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { TOOLS } from '../src/v2/daily/strings-tools'
import { VIRTUE_TEXT } from '../src/v2/daily/adhkar/strings-virtue'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'
import { inkCentred } from './helpers/ink'
import virtues from '../../data/adhkar-virtues.json' with { type: 'json' }
import times from '../../data/adhkar-times.json' with { type: 'json' }

// Add-on 0072-add279 §2, §4 and §5 on the adhkar page (Talal 3 Dec 10:46): the three lists, «أذكار الليل» its own;
// «متى تقال» at each list's head, the sources' words with their links; «فضله» under every dhikr, the hadith's words of the
// reward (build 44: none where the hadith names none, QUEUE A3ب), its conditions and the encyclopedia's explanation; a widget's page
// (?i=) opening its dhikr. In ar, en, a third right-to-left (ur) and left-to-right (fr) language, at 390 px:
//   every new framed text centred by its ink (CLAUDE.md §8: the gap above and under within 1.5 px or 4 %);
//   no horizontal scroll; the Arabic of a virtue the hadith's own, in every language.
// The files are reviewed (5 Dec 2026, review-1 and review-2): what the users see, with no preview flag.
//   npx vite --port 5279 & BASE_URL=http://localhost:5279 [SHOTS=dir] npx playwright test e2e/adhkar279-virtue.spec.ts --project=mobile
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'data/processed (the rows D1 is loaded from) is not in this tree')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.SHOTS ?? ''
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
type V = { id: string; kind: string; words?: string[]; noWhen?: boolean; explain?: unknown }
const V_OF = new Map((virtues.virtues as V[]).map((v) => [v.id, v]))

async function open(page: Page, lang: string, part: string, extra = '') {
  await workerRoutes(page)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.addInitScript(
    ([place, lang]) => {
      localStorage.setItem('muslim.welcome.v1', '1')
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false }))
    },
    [RIYADH, lang] as const,
  )
  await page.goto(`/today/adhkar?lang=${lang}&part=${part}${extra}`)
  await expect(page.locator('main .tool-card').first()).toBeVisible()
}

const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)

for (const lang of ['ar', 'en', 'ur', 'fr'] as const) {
  test(`${lang}: the three lists, their times and every dhikr's virtue, framed texts centred by their ink`, async ({ page }) => {
    const s = { ...TOOLS[lang], ...VIRTUE_TEXT[lang] }
    const bad: string[] = []
    for (const part of ['morning', 'evening', 'night'] as const) {
      await open(page, lang, part)
      await expect(page.locator('.tool-chip[aria-pressed="true"]')).toHaveText(s.cat[part])
      // «متى تقال»: folded; opened, every statement with its link
      const panel = page.getByTestId(`times-${part}`)
      await expect(panel.locator('summary')).toHaveText(s.timesLabel)
      await panel.locator('summary').click()
      const say = (times.lists as Record<string, { say: unknown[]; differ?: boolean }>)[part]
      await expect(panel.locator('li')).toHaveCount(say.say.length)
      // each statement's own source line (a link to the explanation in the reader's language may come before it)
      await expect(panel.locator('li > p.src:last-child a')).toHaveCount(say.say.length)
      await expect(panel.locator('.adhkar-times-differ')).toHaveCount(say.differ ? 1 : 0)
      // «فضله» under every dhikr of the list
      const cards = page.locator('main .tool-card')
      const ids = await cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.hadith!))
      expect(ids.length, part).toBeGreaterThan(0)
      for (const id of ids) {
        const v = V_OF.get(id)!
        const block = page.getByTestId(`virtue-${id}`)
        if (v.kind === 'none') {
          // build 44 (QUEUE A3ب, recommendation 5): where the hadith names no reward, no «فضله», no line «لم يثبت له فضل
          // خاص» and no general proof; the encyclopedia's explanation alone where it has one, else no block at all
          if (v.explain) {
            await expect(block.locator('.dhikr-virtue-explain')).toHaveCount(1)
            await expect(block.locator('.lbl').first()).toHaveText(s.explainLabel)
            await expect(block.locator('.dhikr-virtue-explain .txt[lang="ar"]')).toHaveCount(1)
          } else await expect(block).toHaveCount(0)
          await expect(block.locator('.dhikr-virtue-none')).toHaveCount(0)
          await expect(block.locator('.dhikr-virtue-words')).toHaveCount(0)
          await expect(page.locator('main')).not.toContainText(s.virtueNone)
          continue
        }
        await expect(block.locator('.lbl').first()).toHaveText(s.virtueLabel)
        if (v.kind === 'stated') await expect(block.locator('.dhikr-virtue-words')).toHaveText(`«${v.words!.join(' … ')}»`)
        // review-1: «الوقت» only under its own hadith's reward when its words do not say it (not 5503, not 65260's 6260)
        if (v.kind === 'stated' && !v.noWhen) await expect(page.getByTestId(`virtue-cond-${id}`)).toContainText(s.timeName[part])
        else await expect(page.getByTestId(`virtue-cond-${id}`)).toHaveCount(0)
        // the Arabic of the explanation always, beside a language's row (review-1, CLAUDE.md §4)
        if (v.explain) await expect(block.locator('.dhikr-virtue-explain .txt[lang="ar"]')).toHaveCount(1)
      }
      expect(await noSideScroll(page), `${lang} ${part}: no horizontal scroll`).toBe(true)
      // §8: the list's chips, «متى تقال», and the virtues' and the times' links, centred by their ink
      const chips = await inkCentred(page, page.locator('.tool-chip'), 'both')
      const summary = await inkCentred(page, panel.locator('summary'))
      const links = await inkCentred(page, page.locator('.dhikr-virtue .src a, .adhkar-times .src a'))
      expect(chips.n + summary.n + links.n).toBeGreaterThan(3)
      bad.push(...[...chips.bad, ...summary.bad, ...links.bad].map((x) => `${part}: ${x}`))
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        const h = await page.evaluate(() => document.querySelector('main')!.scrollHeight + 300)
        const vp = page.viewportSize()!
        await page.setViewportSize({ width: vp.width, height: h })
        await page.screenshot({ path: path.join(SHOTS, `adhkar279-${lang}-${part}-390.png`) })
        await page.setViewportSize(vp)
      }
    }
    expect(bad, `${lang}: off the middle by their ink`).toEqual([])
  })
}

test('a widget page opens its dhikr in the list, with its virtue (add-on 0072-add279 §5)', async ({ page }) => {
  // the night list's second widget page: 65260
  await open(page, 'ar', 'night', '&i=1')
  await expect(page.getByTestId('fold-65260')).toBeVisible()
  await expect(page.getByTestId('fold-6274')).toBeHidden()
  await expect(page.getByTestId('virtue-65260')).toBeVisible()
})

// Batch 2: «النوم» and «الاستيقاظ» — on the adhkar page's section and on the situations' own pages, «متى تقال» and «فضله»
// with the same rules; the new framed texts centred by their ink (CLAUDE.md §8).
for (const lang of ['ar', 'en', 'ur', 'fr'] as const) {
  test(`${lang}: sleep and waking, their times and virtues, on the section and the situation pages`, async ({ page }) => {
    const s = { ...TOOLS[lang], ...VIRTUE_TEXT[lang] }
    const bad: string[] = []
    await open(page, lang, 'sleep')
    // review-2: «الاستيقاظ» has no panel (no statement on its time)
    await expect(page.getByTestId('times-waking')).toHaveCount(0)
    for (const k of ['sleep']) {
      const panel = page.getByTestId(`times-${k}`)
      await expect(panel.locator('summary')).toHaveText(s.timesLabel)
      await panel.locator('summary').click()
      await expect(panel.locator('li > p.src:last-child a')).toHaveCount((times.lists as Record<string, { say: unknown[] }>)[k].say.length)
    }
    // 65911: its reward in its words, «الوقت: عند النوم»; 65913 on waking: 3731's, no time line
    await expect(page.getByTestId('virtue-65911').locator('.dhikr-virtue-words')).toContainText('الفِطْرَةِ')
    await expect(page.getByTestId('virtue-cond-65911')).toContainText(s.timeName.sleep)
    // 65725: once, under its second step, with no time line; 6274 in «النوم»: «الوقت: الليل» (its words)
    await expect(page.getByTestId('virtue-65725')).toHaveCount(1)
    await expect(page.getByTestId('virtue-cond-65725')).toHaveCount(0)
    await expect(page.getByTestId('virtue-cond-6274')).toContainText(s.timeName.night)
    // build 44 (QUEUE A3ب): 6034 names no reward, so its explanation alone, and the line «لم يثبت له فضل خاص» nowhere
    await expect(page.getByTestId('virtue-6034').locator('.lbl')).toHaveText([s.explainLabel])
    await expect(page.getByTestId('virtue-6034').locator('.dhikr-virtue-words')).toHaveCount(0)
    await expect(page.locator('.dhikr-virtue-none')).toHaveCount(0)
    await expect(page.locator('main')).not.toContainText(s.virtueNone)
    // review-2: no Latin letter in an Arabic line (HadeethEnc's version in the reader's words)
    if (lang === 'ar') expect(await page.locator('main').innerText()).not.toMatch(/v\d+\.\d/)
    expect(await noSideScroll(page)).toBe(true)
    const summary = await inkCentred(page, page.locator('.adhkar-times summary'))
    const links = await inkCentred(page, page.locator('.dhikr-virtue .src a, .adhkar-times .src a'))
    expect(summary.n + links.n).toBeGreaterThan(3)
    bad.push(...summary.bad, ...links.bad)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `adhkar279-${lang}-sleep-390.png`), fullPage: true })
    // the situation's page: its time over the dhikr, its virtue under the source line
    await page.goto(`/mawaqif/sleep?lang=${lang}&i=2`)
    await expect(page.getByTestId('times-sleep')).toBeVisible()
    await expect(page.getByTestId('virtue-65911')).toBeVisible()
    const page2 = await inkCentred(page, page.locator('.adhkar-times summary, .dhikr-virtue .src a'))
    bad.push(...page2.bad.map((x) => `page: ${x}`))
    expect(bad, `${lang}: off the middle by their ink`).toEqual([])
  })
}
