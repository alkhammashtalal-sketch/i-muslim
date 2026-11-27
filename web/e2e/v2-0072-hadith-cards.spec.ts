import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Download, type Page } from '@playwright/test'
import { expandCard } from './helpers/yourday-open'

// Add-on 0072-add104 §2 and §4, «اصنع كروت»:
//   §2 the hadith page's button and its set (the hadith with its grade and takhrij, «المعنى الإجمالي», «من فوائد
//      الحديث», HadeethEnc's translation of each when its row has it); none on a weak hadith; «حديث اليوم» on home
//      reaches it through its page.
//   §4 «آية اليوم» on home: one tap opens the ayah's panel, and «اصنع كروت» is in it.
// The hadith is HadeethEnc 4560 from data/samples/hadith.sample.jsonl (Arabic and English rows as stored), served by
// a route for /api/hadith and /api/today; the ayah's panel reads the reader's API (VITE_API_PROXY, next or v11).
//   BASE_URL=http://localhost:5231 npx playwright test v2-0072-hadith-cards --project=mobile
// SHOTS=<dir> saves the builder at 390 and two cards of the set, in Arabic and in English.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
test.describe.configure({ timeout: 120_000 })
const SHOTS = process.env.SHOTS ?? ''

type Row = Record<string, unknown> & { id: string; lang: string; hadeeth: string; hints: string[] | null }
const ROWS = fs
  .readFileSync(path.resolve(import.meta.dirname, '../../data/samples/hadith.sample.jsonl'), 'utf8')
  .split('\n')
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l) as Row)
/** A sample row as GET /api/hadith/:id returns it (worker/src/hadith.ts toHadith). */
const asHadith = (r: Row) => ({
  id: r.id,
  lang: r.lang,
  title: r.title,
  text: r.hadeeth,
  intro: r.hadeeth_intro,
  attribution: r.attribution,
  grade: r.grade,
  explanation: r.explanation,
  hints: (r.hints ?? []).filter((h) => h.trim()),
  words: [],
  reference: r.reference,
  categories: r.categories ?? [],
  class: r.class,
  tier: r.tier,
  version: r.version,
  mawquf: !!r.mawquf,
  url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
const ID = '4560'
const pairOf = (lang: string, over: Record<string, unknown> = {}) => {
  const ar = { ...asHadith(ROWS.find((r) => r.id === ID && r.lang === 'ar')!), ...over }
  const tr = lang !== 'ar' ? ROWS.find((r) => r.id === ID && r.lang === lang) : undefined
  return { ar, ...(tr ? { tr: { ...asHadith(tr), ...over } } : {}) }
}

/** /api/hadith/:id (and its quiz and same-topic routes) and /api/today, from the sample. */
async function stub(page: Page, over: Record<string, unknown> = {}) {
  await page.route('**/api/hadith/**', (r) => {
    const u = new URL(r.request().url())
    const lang = u.searchParams.get('lang') ?? 'ar'
    if (u.pathname.endsWith('/quiz')) return r.fulfill({ json: { id: ID, lang, questions: [] } })
    if (u.pathname.endsWith('/same-topic')) return r.fulfill({ json: { items: [] } })
    return r.fulfill({ json: pairOf(lang, over) })
  })
  await page.route('**/api/today?*', (r) => r.fulfill({ json: { day: '2026-11-02', hadith: pairOf(new URL(r.request().url()).searchParams.get('lang') ?? 'ar') } }))
  // the build's day-hadith files come before /api/today (add-on 0072-add236 §2): left out, so the route stubbed here is read
  await page.route('**/hadith-day/**', (r) => r.fulfill({ status: 404, body: '' }))
}

async function builder(page: Page) {
  const sheet = page.getByTestId('cards-sheet')
  await expect(sheet).toBeVisible()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return sheet
}
const sectionIds = (page: Page) => page.getByTestId('cards-sheet').locator('.cd-row').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-section')))

/** «احفظ الكل»: one PNG a card at 1080 × 1440 (the post); with SHOTS, the builder and every card (in all-<name>/) saved,
 *  and the cards `keep` (1-based; negative from the end) beside the builder. */
async function saveAndShoot(page: Page, name: string, keep: number[]) {
  const n = Number(await page.getByTestId('cards-preview').getAttribute('data-count'))
  const got: Download[] = []
  const on = (d: Download) => void got.push(d)
  page.on('download', on)
  await page.getByTestId('cards-save').click()
  await expect.poll(() => got.length, { timeout: 30_000 }).toBe(n)
  page.off('download', on)
  const files = await Promise.all(got.map(async (d) => fs.readFileSync((await d.path())!)))
  for (const f of files) {
    expect(f.subarray(1, 4).toString()).toBe('PNG')
    expect([f.readUInt32BE(16), f.readUInt32BE(20)]).toEqual([1080, 1440])
  }
  expect(got[0].suggestedFilename()).toMatch(new RegExp(`^muslim-cards-hadith-${ID}-post-`))
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.getByTestId('cards-preview').scrollIntoViewIfNeeded()
  await page.screenshot({ path: path.join(SHOTS, `builder-${name}-390.png`) })
  fs.mkdirSync(path.join(SHOTS, `all-${name}`), { recursive: true })
  files.forEach((f, i) => fs.writeFileSync(path.join(SHOTS, `all-${name}`, `${String(i + 1).padStart(2, '0')}.png`), f))
  for (const k of keep) {
    const i = k > 0 ? k : files.length + 1 + k
    if (files[i - 1]) fs.writeFileSync(path.join(SHOTS, `card-${name}-${String(i).padStart(2, '0')}.png`), files[i - 1])
  }
}

test.describe('§2 the hadith page', () => {
  test('Arabic: the button, the hadith, «المعنى الإجمالي», «من فوائد الحديث», and the files', async ({ page }) => {
    await stub(page)
    await page.goto(`/hadith/${ID}?lang=ar&theme=light`)
    await expect(page.locator(`[data-hadith="${ID}"]`)).toBeVisible()
    await page.getByTestId('hadith-cards').click()
    const sheet = await builder(page)
    expect(await sectionIds(page)).toEqual(['hadith', 'meaning', 'benefits'])
    await expect(sheet.locator('.cd-row')).toContainText(['الحديث', 'المعنى الإجمالي', 'من فوائد الحديث'])
    await expect(sheet.locator('.cd-row input:checked')).toHaveCount(3)
    // The cover, at least a card a section, the closing card.
    expect(Number(await page.getByTestId('cards-preview').getAttribute('data-count'))).toBeGreaterThanOrEqual(5)
    await saveAndShoot(page, 'ar', [3, -2])
  })

  test('English: HadeethEnc’s English row first, the Arabic after it', async ({ page }) => {
    await stub(page)
    await page.goto(`/hadith/${ID}?lang=en&theme=light`)
    await expect(page.locator(`[data-hadith="${ID}"]`)).toBeVisible()
    await page.getByTestId('hadith-cards').click()
    const sheet = await builder(page)
    expect(await sectionIds(page)).toEqual(['hadith', 'meaning-tr', 'benefits-tr', 'meaning', 'benefits'])
    await expect(sheet.locator('.cd-row[data-section="meaning"]')).toContainText('Overall meaning · Text in Arabic')
    await saveAndShoot(page, 'en', [6, 10])
  })

  test('a weak hadith has no button (rule 10)', async ({ page }) => {
    await stub(page, { class: 'weak', grade: 'ضعيف' })
    await page.goto(`/hadith/${ID}?lang=ar&theme=light`)
    await expect(page.locator(`[data-hadith="${ID}"]`)).toBeVisible()
    await expect(page.getByTestId('hadith-cards')).toHaveCount(0)
  })
})

test.describe('home', () => {
  // The articles with the hadith's link, «a.dc-zone» and «التفسير» are the expanded size's since add-on 0072-add220 §3
  // (opened in place, the folded paper card draws the widget's pages: their own specs); helpers/yourday-open.ts
  test.beforeEach(({ page }) => expandCard(page, 'ayah', 'hadith'))
  test('§2 «حديث اليوم»: its page, then its set', async ({ page }) => {
    await stub(page)
    await page.goto('/?lang=ar&theme=light')
    const card = page.locator('article.dc-hadith-card')
    await expect(card).toBeVisible({ timeout: 20_000 })
    await card.locator('a.dc-hadith').click()
    await expect(page).toHaveURL(new RegExp(`/hadith/${ID}`))
    await page.getByTestId('hadith-cards').click()
    await builder(page)
    expect(await sectionIds(page)).toEqual(['hadith', 'meaning', 'benefits'])
  })

  test('§4 «آية اليوم»: one tap opens the ayah’s panel, with «اصنع كروت» in it', async ({ page }) => {
    await stub(page)
    await page.goto('/?lang=ar&theme=light')
    const card = page.locator('article.dc-ayah-card')
    await expect(card).toBeVisible({ timeout: 20_000 })
    const id = await card.locator('[data-ayah]').getAttribute('data-ayah')
    const [, sura, aya] = id!.match(/^quran:(\d+):(\d+)$/)!
    // One tap: the ayah itself.
    await card.locator('a.dc-zone').click()
    await expect(page).toHaveURL(new RegExp(`/quran/${sura}/${aya}(\\?|$)`))
    const panel = page.locator('dialog.sheet[open]')
    await expect(panel.locator(`[data-ayah="${id}"]`)).toBeVisible({ timeout: 20_000 })
    await expect(panel.getByTestId('make-cards')).toHaveCount(1)
    await panel.getByTestId('make-cards').click()
    await builder(page)
    expect((await sectionIds(page))[0]).toBe('ayah')
  })

  test('§4 «التفسير» under «آية اليوم» opens the same panel', async ({ page }) => {
    await stub(page)
    await page.goto('/?lang=ar&theme=light')
    const card = page.locator('article.dc-ayah-card')
    await expect(card).toBeVisible({ timeout: 20_000 })
    await card.locator('.dc-pill').click()
    await expect(page.locator('dialog.sheet[open]').getByTestId('make-cards')).toHaveCount(1, { timeout: 20_000 })
  })
})

test.describe('§2 in the real faces', () => {
  test('the longest explanation in the sample (HadeethEnc 4182) and 4560 in English: every card fits at every size and design, each text whole, the hadith on its cards', async ({ page }) => {
    await page.goto('/?lang=ar&theme=light')
    await expect(page.locator('#q:visible')).toBeVisible()
    const pairs = [
      ['4182-ar', { ar: asHadith(ROWS.find((r) => r.id === '4182' && r.lang === 'ar')!) }, 'ar'],
      ['4560-en', pairOf('en'), 'en'],
    ] as const
    const r = await page.evaluate(async (pairs) => {
      // The app's own modules from the dev server (a dynamic import the test's transform leaves alone).
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
      const draw = await load('/src/v2/cards/draw.ts')
      const model = await load('/src/v2/cards/model.ts')
      const decks = await load('/src/v2/cards/decks.ts')
      const out: { form: string; cards: number; kept: number; bad: string[]; left: boolean }[] = []
      for (const [name, pair, lang] of pairs) {
        const deck = decks.hadithDeck(pair, lang)
        await draw.loadFonts(deck)
        // Whatever designs STYLES holds (others are added on other branches).
        for (const shape of ['post', 'story', 'square'] as const)
          for (const style of model.STYLES as string[]) {
            const m = draw.measureFor(deck, shape, style)
            const chosen = new Set(model.defaultChoice(deck.sections, m))
            const pages = model.layoutDeck(deck.sections.filter((s: { id: string }) => chosen.has(s.id)), m)
            const cs = await draw.drawCards({ deck, shape, style, pages, corner: '{i} / {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 0.2)
            const bad = cs.map((c: HTMLCanvasElement, i: number) => [i, c.dataset.fits, Number(c.dataset.scale)] as const).filter(([, f, k]: readonly [number, string | undefined, number]) => f !== 'true' || k < model.MIN_SCALE - 1e-6).map(([i, f, k]: readonly [number, string | undefined, number]) => `${i}:${f}:${k}`)
            for (const sec of deck.sections)
              for (const b of sec.blocks) {
                const pcs = pages.flatMap((pg: any) => (pg.kind === 'body' && pg.section.id === sec.id ? pg.pieces.filter((x: any) => x.block === b).map((x: any) => x.text) : []))
                if (pcs.length && pcs.join('') !== b.text) bad.push(`join ${sec.id}`)
              }
            // Add-on 0072-add162 §2: every section chosen by default, no limit (a set over 20 cards is made as posts of
            // 20 by layoutFor). The hadith is `left` only where no card of this design and size holds a piece of it at
            // the least sizes: the builder then draws the set in a design that holds it (CardsSheet).
            if (!chosen.has('hadith')) bad.push('hadith not chosen')
            const left = !model.layoutSectionX(deck.sections.find((s: { id: string }) => s.id === 'hadith'), m).fits
            out.push({ form: `${name}-${shape}-${style}`, cards: pages.length, kept: chosen.size, bad, left })
          }
      }
      return out
    }, pairs as unknown as [string, unknown, string][])
    expect(r.length).toBeGreaterThanOrEqual(18)
    for (const x of r) expect(x.bad, x.form).toEqual([])
    // Add-on 0072-add134: 4182's isnad ends at its narrator's «قال:» (it was left off «تشجير» at the three sizes, and
    // «زليج» and «إزنيق» square), and 4560's English translation is cut inside its quoted speech when no card holds a
    // sentence of it (it was left off «تذهيب» and «تشجير» at the three sizes, «زليج» and «إزنيق» square). One form is
    // left: in «زليج» square, «Text in Arabic» over the isnad («… قال: قال رسول الله ﷺ:») and the matn's first word
    // is taller than the frame at the smallest size, and the isnad is never alone on a card (add-on 0072-add111 §1).
    // Add-on 0072-add162: at the least sizes the art's frames hold fewer: what they cannot hold the builder draws in one
    // of the three first designs, which hold every text (a part with no stop a card holds cut between words, «يتبع»).
    expect(r.filter((x) => x.left && /-(manuscript|paper|geometry)$/.test(x.form)).map((x) => x.form)).toEqual([])
    test.info().annotations.push({ type: 'left in the art designs', description: r.filter((x) => x.left).map((x) => x.form).join('; ') || '-' })
    test.info().annotations.push({ type: 'cards', description: r.map((x) => `${x.form}: ${x.cards} cards, ${x.kept} sections`).join('; ') })
  })
})
