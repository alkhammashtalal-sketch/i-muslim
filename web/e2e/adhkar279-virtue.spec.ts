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
    // 3b fix verification: the version in the reader's digits, as the hadith's number beside it («الإصدار ١٫٧٫٠»);
    // QUEUE B4: its points the Arabic decimal separator with Arabic-Indic or Persian digits, as the update screen
    const srcs = (await page.locator('.dhikr-virtue .src').allInnerTexts()).join(' ')
    const groups = [1, 7, 0].map((n) => n.toLocaleString(lang === 'ar' ? 'ar-u-nu-arab' : lang === 'ur' ? 'ur-u-nu-arabext' : lang))
    expect(srcs).toContain(s.versionLabel.replace('{v}', groups.join(/[\u0660-\u0669\u06F0-\u06F9]/.test(groups[0]) ? '\u066B' : '.')))
    if (lang === 'ar') expect(srcs).not.toMatch(/[0-9]/)
    // 3b fix verification: batch 2's 65060 (the Mu'awwidhat before sleep) shows 65448's merit «من حديث آخر», as 5879
    const m = page.getByTestId('virtue-65060')
    await expect(m.locator('p.none').first()).toHaveText(s.virtueOther)
    await expect(m.locator('.dhikr-virtue-words').first()).toHaveText(`«${(V_OF.get('65060') as { other?: { words: string[] } }).other!.words.join(' … ')}»`)
    await expect(m.locator('.dhikr-virtue-none')).toHaveCount(0)
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await m.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, `batch2-sleep-${lang}-65060.png`) })
    }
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

// Fix verification (10 Dec 2026): the source line under a virtue's words, «Hadith 65448 · صحيح · رواه مسلم · Version 1.7.0»:
// the Arabic grade and narrator isolated, each separator a node of its own between its two neighbours, never doubled,
// in their reading order on the screen: left to right in en and de, right to left in ar and ur.
for (const lang of ['en', 'de', 'ar', 'ur'] as const) {
  test(`${lang}: the source line's parts and separators in their reading order, none doubled`, async ({ page }) => {
    await open(page, lang, 'sleep')
    const src = page.getByTestId('virtue-65060').locator('.src').first()
    await src.scrollIntoViewIfNeeded()
    const parts = await src.evaluate((p) =>
      [...p.childNodes]
        .filter((n) => (n.textContent ?? '').trim())
        .map((n) => {
          const r = document.createRange()
          r.selectNodeContents(n)
          const b = r.getBoundingClientRect()
          return { t: (n.textContent ?? '').trim(), tag: n.nodeType === 1 ? (n as Element).tagName : '#text', left: b.left, right: b.right, top: b.top }
        }),
    )
    // link · Arabic grade and narrator · version
    expect(parts.map((x) => x.tag)).toEqual(['A', '#text', 'BDI', '#text', 'SPAN'])
    expect(parts[1].t).toBe('·')
    expect(parts[3].t).toBe('·')
    expect(parts[2].t).toBe('صحيح · رواه مسلم')
    expect(await src.innerText()).not.toMatch(/·\s*·/)
    // one line at 390 px: each part beside the one before it, in the language's direction
    expect(new Set(parts.map((x) => Math.round(x.top / 4))).size, lang).toBe(1)
    const rtl = lang === 'ar' || lang === 'ur'
    for (let i = 1; i < parts.length; i++) {
      if (rtl) expect(parts[i].right, `${lang} ${i}`).toBeLessThanOrEqual(parts[i - 1].left + 1)
      else expect(parts[i].left, `${lang} ${i}`).toBeGreaterThanOrEqual(parts[i - 1].right - 1)
    }
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.screenshot({ path: path.join(SHOTS, `srcline-sleep-${lang}-65060.png`) })
    }
  })
}

// Batch 3a (ramadan148, 10 Dec 2026): «فضله» under the hadiths of HadeethEnc's categories on the page (302, 303, 306,
// 307), the same block as the lists'. Reviewed (the coordinator's flip of 10 Dec 2026, batch3Status «reviewed»): what
// the users see, with no preview flag. No «الوقت» line: a category names no time. 5511 has no entry (a warning, not a
// dhikr with a reward).
for (const lang of ['ar', 'en', 'fa', 'de'] as const) {
  test(`${lang}: batch 3a, «فضله» under the general adhkar (302), reviewed, with no preview`, async ({ page }) => {
    expect(virtues.batch3Status).toBe('reviewed')
    await open(page, lang, 'morning')
    await page.getByTestId('chip-302').click()
    const s = { ...TOOLS[lang], ...VIRTUE_TEXT[lang] }
    for (const id of ['3567', '5475', '5477', '5507', '6211', '6273', '65906', '65910', '65928']) {
      const v = V_OF.get(id)!
      const block = page.getByTestId(`virtue-${id}`)
      await expect(block, id).toHaveCount(1)
      await expect(block.locator('.dhikr-virtue-words').first()).toHaveText(`«${v.words!.join(' … ')}»`)
      await expect(page.getByTestId(`virtue-cond-${id}`)).toHaveCount(0)
      await expect(block.locator('.dhikr-virtue-explain')).toHaveCount(v.explain ? 1 : 0)
    }
    await expect(page.getByTestId('virtue-5511')).toHaveCount(0)
    expect(s.virtueLabel).toBeTruthy()
    expect(await noSideScroll(page)).toBe(true)
    if (SHOTS) {
      fs.mkdirSync(SHOTS, { recursive: true })
      await page.getByTestId('virtue-5507').scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, `batch3a-302-${lang}-5507.png`) })
      await page.getByTestId('virtue-65906').scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(SHOTS, `batch3a-302-${lang}-65906.png`) })
    }
  })
}

// Batch 3b (ramadan148, 10 Dec 2026): «فضله» under every hadith of HadeethEnc's categories 308, 313 and 465 on the page:
// the hadith's own words of its reward, or another hadith's «من حديث آخر», or the agreed line with the general proof;
// none under a warning (5403, 6014, 66069). Reviewed (the coordinator's flip of 10 Dec 2026, batch3Status «reviewed»):
// what the users see, with no preview flag, batch 2's 5882 under its category too (its block there is batch 3's). Then
// «أذكار المواقف»: a situation's page with its virtue (6272 at the adhan, 6270 by the sick, its condition kept), and none
// under «إني صائم» (65525).
const OUT_3B = ['5403', '6014', '66069', '65525', '3546', '6185', '4498']
/** A language of the packs: its own words of the virtue block, as the app loads them (web/src/i18n/packs/<lang>.json). */
const packed = (lang: string) =>
  (JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../src/i18n/packs/${lang}.json`), 'utf8')) as Record<string, Record<string, string>>)['web/src/v2/daily/adhkar/strings-virtue.ts#VIRTUE_TEXT']
type V3 = V & { at?: string; batch?: number }
const own = (id: string) => (virtues.virtues as V3[]).find((v) => v.id === id && !v.at)
// ar, en, and (3b review) a right-to-left and a left-to-right language of the packs, fa and de: the reworded line in each
for (const lang of ['ar', 'en', 'fa', 'de'] as const) {
  test(`${lang}: batch 3b, «فضله» under the categories 308, 313 and 465 and on the situations' pages, reviewed, with no preview`, async ({ page }) => {
    const s = { ...TOOLS[lang], ...VIRTUE_TEXT[lang], ...(lang === 'fa' || lang === 'de' ? packed(lang) : {}) }
    // 3b review: the reworded line, never «لم يثبت» or its old equivalent
    expect(s.virtueNone, lang).not.toMatch(/لم يثبت|is established|ثابت نشده|belegt/)
    // shown since the coordinator's flip, with no preview flag: 5431's block, and batch 2's 5882 under its category
    expect(virtues.batch3Status).toBe('reviewed')
    await open(page, lang, 'morning')
    expect(await page.evaluate(() => (globalThis as { __adhkar279Preview?: boolean }).__adhkar279Preview)).toBeFalsy()
    await page.getByTestId('chip-308').click()
    await expect(page.locator('main .tool-card[data-hadith="5431"]')).toHaveCount(1)
    await expect(page.getByTestId('virtue-5431')).toHaveCount(1)
    await expect(page.getByTestId('virtue-5882')).toHaveCount(1)
    let seen = 0
    for (const cat of ['308', '313', '465']) {
      await open(page, lang, 'morning')
      await page.getByTestId(`chip-${cat}`).click()
      const cards = page.locator('main .tool-card[data-hadith]')
      await expect(cards.first()).toBeVisible()
      const ids = await cards.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.hadith!))
      expect(ids.length, cat).toBeGreaterThan(20)
      for (const id of ids) {
        const v = own(id)
        const block = page.getByTestId(`virtue-${id}`)
        if (OUT_3B.includes(id)) {
          expect(v, `${cat} ${id}`).toBeUndefined()
          await expect(block, `${cat} ${id}`).toHaveCount(0)
          continue
        }
        expect(v, `${cat} ${id}`).toBeTruthy()
        await expect(block, `${cat} ${id}`).toHaveCount(1)
        await expect(block.locator('.lbl').first()).toHaveText(s.virtueLabel)
        if (v!.kind === 'stated') await expect(block.locator('.dhikr-virtue-words').first()).toHaveText(`«${v!.words!.join(' … ')}»`)
        else if (v!.kind === 'other') {
          // 3b review §5: another hadith's virtue for the same dhikr, «من حديث آخر»
          await expect(block.locator('p.none').first()).toHaveText(s.virtueOther)
          await expect(block.locator('.dhikr-virtue-words').first()).toHaveText(`«${(v as { other?: { words: string[] } }).other!.words.join(' … ')}»`)
        } else await expect(block.locator('.dhikr-virtue-none')).toHaveText(s.virtueNone)
        // 3b fix verification: 10930's «هؤلاء» shown with the four words it names, from the same narration of 65910
        if (id === '10930') {
          const w = (v as { other?: { words: string[] } }).other!.words
          expect(w.length).toBe(2)
          await expect(block.locator('.dhikr-virtue-words').first()).toContainText(w[0])
        }
        // a category names no time
        if (v!.kind === 'stated' && !(v as { when?: string }).when) await expect(page.getByTestId(`virtue-cond-${id}`)).toHaveCount(0)
        // the explanation's Arabic always, and a further hint of batch 2's (6076)
        if (v!.explain) await expect(block.locator('.dhikr-virtue-explain .txt[lang="ar"]')).toHaveCount(1 + ((v as { more?: unknown[] }).more?.length ?? 0))
        seen++
      }
      expect(await noSideScroll(page), `${lang} ${cat}`).toBe(true)
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true })
        const shots = { '308': ['5431', '5879'], '313': ['65915', '2932', '5329'], '465': ['10950', '5377', '3103', '10930'] }[cat]!
        for (const shot of shots) {
          await page.getByTestId(`virtue-${shot}`).scrollIntoViewIfNeeded()
          await page.screenshot({ path: path.join(SHOTS, `batch3b-${cat}-${lang}-${shot}.png`) })
        }
      }
    }
    expect(seen).toBeGreaterThan(90)
    // the situations' pages
    await page.goto(`/mawaqif/adhan?lang=${lang}&i=0`)
    await expect(page.getByTestId('virtue-6272').locator('.dhikr-virtue-words')).toHaveText(`«${own('6272')!.words!.join(' … ')}»`)
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `batch3b-mawaqif-adhan-${lang}-6272.png`), fullPage: true })
    await page.goto(`/mawaqif/sick?lang=${lang}&i=0`)
    await expect(page.getByTestId('virtue-6270').locator('.dhikr-virtue-words')).toHaveText(`«${own('6270')!.words!.join(' … ')}»`)
    await page.goto(`/mawaqif/fasting?lang=${lang}&i=0`)
    await expect(page.locator('.mq-card[data-hadith="65525"]')).toHaveCount(1)
    await expect(page.getByTestId('virtue-65525')).toHaveCount(0)
    const links = await inkCentred(page, page.locator('.dhikr-virtue .src a'))
    expect(links.bad, `${lang}: off the middle by their ink`).toEqual([])
  })
}
