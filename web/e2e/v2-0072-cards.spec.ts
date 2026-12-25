import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Download, type Page } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import arkan from './fixtures/answer-hadith-arkan.json' with { type: 'json' }
import salaf from '../../data/salaf-daily.json' with { type: 'json' }
import { DATA, namesRoute } from './names-stub'

// Add-on 0072-add30 §1, «اصنع كروت»: the button under the ayah and its tafsir, the answer of «اسأل», the name's card
// and page, the salaf saying, each lesson step and «الدرس كله»; the builder (sections kept or left out and moved, the
// size, the style), every card in the preview, and «احفظ الكل» giving one PNG a card at the size chosen.
//   BASE_URL=http://localhost:5173 npx playwright test v2-0072-cards --project=mobile
// CARDS_SHOTS=<dir> saves every card of each size × style (and a contact sheet of each), and the builder at 390.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
const SHOTS = process.env.CARDS_SHOTS ?? ''
// CARDS_B4=1: «المخطوطة» with the parts of the welcome painting (draw.ts CARDS_USE_B4_PARTS, the dev server's switch),
// its comparison shots in compare-b4/ beside the default's (CLAUDE.md §8: parts of an approved picture await Talal).
const B4 = process.env.CARDS_B4 === '1'
if (B4) test.beforeEach(async ({ page }) => page.addInitScript(() => ((window as { __cardsB4?: boolean }).__cardsB4 = true)))
// Every size × design (thirty) of a set, each drawn at full size, and with SHOTS saved: longer than the default minute.
test.describe.configure({ timeout: SHOTS ? 900_000 : 480_000 })
const SIZE = { post: [1080, 1440], story: [1080, 1920], snap: [1080, 1920], square: [1080, 1080] } as const
const SHAPE_AR = { post: 'منشور ٣:٤', story: 'قصة إنستغرام', snap: 'سناب', square: 'مربع' } as const
const STYLE_AR = { manuscript: 'المخطوطة', paper: 'الورق', geometry: 'الهندسة', tadhhib: 'تذهيب', goldleaf: 'ورق الذهب', tashjir: 'تشجير', mamluk: 'النجمة المملوكية', zellige: 'زليج', iznik: 'إزنيق الكلاسيكي', kufic: 'كوفي' } as const
const SHAPE_EN = { post: 'Post 3:4', story: 'Instagram story', snap: 'Snapchat', square: 'Square' } as const
const STYLE_EN = { manuscript: 'Manuscript', paper: 'Paper', geometry: 'Geometry', tadhhib: 'Illumination', goldleaf: 'Gold leaf', tashjir: 'Floral Gilding', mamluk: 'Mamluk Star', zellige: 'Zellige', iznik: 'Iznik · Classic', kufic: 'Kufic' } as const
/** The ten designs this spec walks (add-on 0072-add39, the two of add-on 0072-add104 §1, the five of add-ons 0072-add107
 *  and 0072-add110; the first «إزنيق» is «إزنيق الكلاسيكي» since the new one took its name, 1 December). */
const STYLES = ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'] as const
/** The designs the builder offers: every one at every size (add-on 0072-add273 §4, Talal 2 December 15:40, which replaced
 *  decision 72's square without «زليج» and «إزنيق»). One that does not suit a size is there with the line that says so, and
 *  chosen, the set is drawn in a last resort (src/v2/cards/CardsSheet.tsx NOT_SQUARE and FALLBACK). */
const EVERY = 23
const NOT_SQUARE: readonly string[] = ['zellige', 'iznik']
const LAST_RESORTS = ['manuscript', 'paper', 'geometry']

async function builder(page: Page) {
  const sheet = page.getByTestId('cards-sheet')
  await expect(sheet).toBeVisible()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return sheet
}

/** «احفظ الكل»: the downloads, one a card, each a PNG of the chosen size. */
async function saveAll(page: Page, shape: keyof typeof SIZE) {
  const n = Number(await page.getByTestId('cards-preview').getAttribute('data-count'))
  const got: Download[] = []
  const on = (d: Download) => void got.push(d)
  page.on('download', on)
  await page.getByTestId('cards-save').click()
  await expect.poll(() => got.length, { timeout: 30_000 }).toBe(n)
  page.off('download', on)
  const files: Buffer[] = []
  for (const d of got) files.push(fs.readFileSync((await d.path())!))
  for (const f of files) {
    expect(f.subarray(1, 4).toString()).toBe('PNG')
    expect([f.readUInt32BE(16), f.readUInt32BE(20)]).toEqual(SIZE[shape])
  }
  return { n, files, names: got.map((d) => d.suggestedFilename()) }
}

/** Every size × style: the preview's cards and the files; with SHOTS, the files and one contact sheet each. */
async function allForms(page: Page, base: string, lang: 'ar' | 'en' = 'ar') {
  const sheet = await builder(page)
  const shapes = lang === 'ar' ? SHAPE_AR : SHAPE_EN
  const styles = lang === 'ar' ? STYLE_AR : STYLE_EN
  for (const shape of B4 ? (['post'] as const) : (['post', 'story', 'square'] as const)) {
    await sheet.getByRole('tab', { name: shapes[shape], exact: true }).click()
    for (const style of B4 ? (['manuscript'] as const) : STYLES) {
      await sheet.getByRole('radio', { name: styles[style], exact: true }).click()
      await expect(sheet.getByRole('radio', { name: styles[style], exact: true })).toHaveAttribute('aria-checked', 'true')
      // Each design's choice shows its cover.
      // the twenty-three designs' covers (the twenty of add-on 0072-add163 §٤, «الأندلس» of add203, «المسجد النبوي» of
      // add204 and the new «إزنيق»), at every size alike
      await expect(page.getByTestId('cards-styles').locator('img')).toHaveCount(EVERY, { timeout: 90_000 })
      const strip = page.getByTestId('cards-preview')
      await expect(strip).toHaveAttribute('data-shape', shape)
      await expect(strip).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      // The design chosen, or (add-on 0072-add162 §2) the first that holds every chosen section at the least sizes,
      // with the line that says so: no section is left out.
      const unfitLine = page.getByTestId('cards-style-unfit')
      const drawnStyle = (await unfitLine.count()) ? await unfitLine.getAttribute('data-drawn') : style
      await expect(strip).toHaveAttribute('data-style', drawnStyle!)
      if (shape === 'square' && NOT_SQUARE.includes(style)) {
        await expect(unfitLine).toContainText(lang === 'ar' ? `«${styles[style]}»` : `“${styles[style]}”`)
        expect(LAST_RESORTS, `${style} in the square: drawn in a last resort`).toContain(drawnStyle)
      }
      const n = Number(await strip.getAttribute('data-count'))
      expect(n).toBeGreaterThanOrEqual(3)
      // No limit (add-on 0072-add162 §2): over 20 cards a post or a square is made as posts of 20, listed; the buttons
      // never wait.
      await expect(page.getByTestId('cards-save')).toBeEnabled()
      if (n > 20 && shape !== 'story' && shape !== 'snap') await expect(page.getByTestId('cards-posts')).toBeVisible()
      // the fan draws only the cards near its middle (add-on 0072-add169 §١, add-on 0072-add253 §1.2): the front card and
      // three each side, 7 of a longer set; the set's own count is data-count
      await expect(strip.locator('img')).toHaveCount(Math.min(n, 7))
      // Drawn at the base size, except where a card one text has alone (an ayah, one sentence or clause) needs it smaller:
      // never squeezed to fit more; and the other cards of its section at that one size (add-on 0072-add115 §2). On the
      // gold leaf a section may be drawn a step smaller still, so its block has a place clear of the leaf's dark specks.
      const scaled = await strip.locator('img').evaluateAll((xs) => xs.map((x) => [Number(x.getAttribute('data-scale')), x.getAttribute('data-single')] as const))
      if (style !== 'goldleaf')
        for (const [k] of scaled) if (k < 1) expect(scaled.some(([k2, one]) => one === 'true' && k2 === k), `${style} ${shape}: a card drawn at ${k} with no card one text has alone at that size`).toBe(true)
      for (const [k] of scaled) expect(k, `${style} ${shape}`).toBeGreaterThanOrEqual(0.6)
      if (!SHOTS) continue
      const { files } = await saveAll(page, shape)
      const dir = path.join(SHOTS, B4 ? `${base}-b4` : base)
      fs.mkdirSync(dir, { recursive: true })
      fs.mkdirSync(path.join(SHOTS, 'compare'), { recursive: true })
      fs.mkdirSync(path.join(SHOTS, 'compare-b4'), { recursive: true })
      files.forEach((f, i) => fs.writeFileSync(path.join(dir, `${shape}-${style}-${String(i + 1).padStart(2, '0')}.png`), f))
      if (!B4) fs.writeFileSync(path.join(SHOTS, `${base}-${shape}-${style}.png`), await contact(page, files, SIZE[shape]))
      if (shape === 'post' && !B4) fs.writeFileSync(path.join(SHOTS, 'compare', `${base}-${style}.png`), await contact(page, files, SIZE[shape]))
      if (shape === 'post' && style === 'manuscript') fs.writeFileSync(path.join(SHOTS, 'compare-b4', `${base}-manuscript-${B4 ? 'b4' : 'plain'}.png`), await contact(page, files, SIZE[shape]))
    }
  }
}

/** The cards side by side, a quarter of their size, in a new page's canvas (no image tool on this Mac). */
async function contact(page: Page, files: Buffer[], [w, h]: readonly [number, number]) {
  const p = await page.context().newPage()
  await p.setContent('<html><body></body></html>')
  const png = await p.evaluate(
    async ({ srcs, w, h }) => {
      const k = 0.25
      const cols = Math.min(5, srcs.length)
      const rows = Math.ceil(srcs.length / cols)
      const c = document.createElement('canvas')
      c.width = cols * (w * k + 16) + 16
      c.height = rows * (h * k + 16) + 16
      const x = c.getContext('2d')!
      x.fillStyle = '#d9d4c7'
      x.fillRect(0, 0, c.width, c.height)
      for (let i = 0; i < srcs.length; i++) {
        const img = new Image()
        img.src = srcs[i]
        await img.decode()
        x.drawImage(img, 16 + (i % cols) * (w * k + 16), 16 + Math.floor(i / cols) * (h * k + 16), w * k, h * k)
      }
      return c.toDataURL('image/png').split(',')[1]
    },
    { srcs: files.map((f) => `data:image/png;base64,${f.toString('base64')}`), w, h },
  )
  await p.close()
  return Buffer.from(png, 'base64')
}

async function shotSheet(page: Page, name: string) {
  if (!SHOTS || B4) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `builder-${name}.png`) })
}

test.describe('the ayah and its tafsir', () => {
  for (const lang of ['ar', 'en'] as const) {
    test(`«اصنع كروت» on the ayah panel: sections, size, style, and the files (${lang}, a long tafsir)`, async ({ page }) => {
      await page.goto(`/quran/2/255?lang=${lang}&theme=light`)
      const panel = page.locator('dialog.sheet[open]')
      await expect(panel.locator('[data-ayah="quran:2:255"]')).toBeVisible()
      await panel.getByTestId('make-cards').click()
      const sheet = await builder(page)
      // The ayah, al-Muyassar and al-Saʿdi, in that order, each kept.
      const rows = sheet.locator('.cd-row')
      await expect(rows).toHaveCount(3)
      await expect(rows.locator('input:checked')).toHaveCount(3)
      await shotSheet(page, `ayah-${lang}`)
      const before = Number(await page.getByTestId('cards-preview').getAttribute('data-count'))
      // Leaving al-Saʿdi out takes its cards out; moving al-Muyassar up puts it first.
      await rows.nth(2).locator('input').uncheck()
      await expect.poll(async () => Number(await page.getByTestId('cards-preview').getAttribute('data-count'))).toBeLessThan(before)
      await rows.nth(2).locator('input').check()
      await rows.nth(1).locator('.cd-move').first().click()
      await expect(sheet.locator('.cd-row').first()).toHaveAttribute('data-section', 'muyassar')
      await sheet.locator('.cd-row').nth(1).locator('.cd-move').first().click()
      await expect(sheet.locator('.cd-row').first()).toHaveAttribute('data-section', 'ayah')
      await allForms(page, `ayah-255-${lang}`, lang)
      // The painting-parts shots stop here: they draw the post in «المخطوطة» alone.
      if (B4) return
      // al-Saʿdi left out: one post at any size.
      await sheet.locator('.cd-row[data-section="saadi"] input').uncheck()
      await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      const { n, names } = await saveAll(page, 'square')
      expect(names[0]).toMatch(/^muslim-cards-2-255-square-kufic-01\.png$/)
      expect(names).toHaveLength(n)
    })
  }

  test('«المخطوطة» first; the last design chosen is kept for the next set', async ({ page }) => {
    await page.goto('/quran/112/1?lang=ar&theme=light')
    const panel = page.locator('dialog.sheet[open]')
    await panel.getByTestId('make-cards').click()
    let sheet = await builder(page)
    await expect(sheet.getByRole('radio', { name: 'المخطوطة', exact: true })).toHaveAttribute('aria-checked', 'true')
    await sheet.getByRole('radio', { name: 'الورق', exact: true }).click()
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-style', 'paper')
    await page.reload()
    await page.locator('dialog.sheet[open]').getByTestId('make-cards').click()
    sheet = await builder(page)
    await expect(sheet.getByRole('radio', { name: 'الورق', exact: true })).toHaveAttribute('aria-checked', 'true')
  })

  test('a short ayah (al-Ikhlas 1), English: its meaning under it', async ({ page }) => {
    await page.goto('/quran/112/1?lang=en&theme=light')
    const panel = page.locator('dialog.sheet[open]')
    await panel.getByTestId('make-cards').click()
    await allForms(page, 'ayah-112-1-en', 'en')
  })
})

test.describe('«من أقوال السلف»', () => {
  test('a short saying: one section, the cover, the saying, the closing card', async ({ page }) => {
    const c = salaf.cards[0]
    await page.goto(`/today/salaf/${c.n}/share?lang=ar&theme=light`)
    // The widget's link opens the share image first: closed, then the cards.
    await expect(page.getByTestId('salaf-share-image')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByTestId('salaf-cards').click()
    const sheet = await builder(page)
    await expect(sheet.locator('.cd-row')).toHaveCount(1)
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-count', '3')
    await allForms(page, `salaf-${c.n}-ar`)
  })
})

test.describe('«اسم من أسماء الله»', () => {
  test('the name’s page: its sections in the card’s order, the cover with the shamsa', async ({ page }) => {
    await namesRoute(page)
    const n = 2
    await page.clock.setFixedTime(new Date(Date.parse(`${DATA.epoch}T09:00:00Z`) + (n - 1) * 86_400_000))
    await page.goto(`/today/name/${n}?lang=ar&theme=light`)
    await expect(page.getByTestId('name-page')).toHaveAttribute('data-n', String(n))
    await page.getByTestId('name-cards').click()
    const sheet = await builder(page)
    const ids = await sheet.locator('.cd-row').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-section')))
    expect(ids[0]).toBe('evidence')
    expect(ids).toContain('heart')
    await shotSheet(page, 'name-ar')
    await allForms(page, `name-${n}-ar`)
  })
})

// The answer's first-time tip over its tafsir sources (TafsirBox, reply 0071 §5) is a dialog with a backdrop, claimed by
// the first box with several sources that is on screen as it loads: here it is seen already, as v2-answer seeds it (its
// own test is v2-answer c20); else, when the box laid out in time, it took the touch of «شارك العلم» (cards255).
const tipSeen = (page: Page) => page.addInitScript(() => localStorage.setItem('muslim.sources.v1', JSON.stringify({ tipSeen: true })))

test.describe('«اسأل»', () => {
  test.beforeEach(({ page }) => tipSeen(page))
  for (const lang of ['ar', 'en'] as const)
    test(`the answer: each text with its source, its tafsir (${lang})`, async ({ page }) => {
      await page.route('**/api/ask', (r) => r.fulfill({ json: { ...kaaba, answer_lang: lang } }))
      await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
      await page.goto(`/?lang=${lang}`)
      await page.locator('#q:visible').fill('لماذا يعبد المسلمون الكعبة؟')
      await page.locator('button.send:visible').click()
      const card = page.locator('.turn').last().locator('article.card')
      await expect(card.getByTestId('make-cards')).toBeVisible({ timeout: 15_000 })
      await card.getByTestId('make-cards').click()
      const sheet = await builder(page)
      expect(await sheet.locator('.cd-row').count()).toBeGreaterThanOrEqual(kaaba.quotes.length)
      await shotSheet(page, `answer-${lang}`)
      if (lang === 'ar') await allForms(page, 'answer-kaaba-ar')
    })
})

test.describe('a hadith (the answer to a question on the pillars)', () => {
  test.beforeEach(({ page }) => tipSeen(page))
  test('the hadith in the large face, its grade and takhrij, its source', async ({ page }) => {
    await page.route('**/api/ask', (r) => r.fulfill({ json: { ...arkan, answer_lang: 'ar' } }))
    await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
    await page.goto('/?lang=ar')
    await page.locator('#q:visible').fill('ما أركان الإسلام؟')
    await page.locator('button.send:visible').click()
    const card = page.locator('.turn').last().locator('article.card')
    await expect(card.getByTestId('make-cards')).toBeVisible({ timeout: 15_000 })
    await card.getByTestId('make-cards').click()
    await allForms(page, 'hadith-arkan-ar')
  })
})

test.describe('the lessons', () => {
  test('a step of «علّمني الوضوء», then the whole lesson', async ({ page }) => {
    // The texts from the server under test (the helpers' openLesson applies the production CSP, which the dev server's
    // inline preamble does not pass): the step once ready and every text in.
    await page.goto('/today/lesson/wudu?lang=ar&theme=light&step=2&still=1')
    await expect(page.locator('#lsn-wudu[data-ready="1"]')).toBeAttached({ timeout: 20_000 })
    await expect(page.locator('#lsn-wudu .lsn-pending')).toHaveCount(0, { timeout: 20_000 })
    const step = page.locator('#lsn-wudu article.card')
    await step.getByTestId('lesson-cards').click()
    let sheet = await builder(page)
    expect(await sheet.locator('.cd-row').count()).toBeGreaterThanOrEqual(2)
    await shotSheet(page, 'lesson-step-ar')
    await allForms(page, 'lesson-wudu-step2-ar')
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('cards-sheet')).toBeHidden()
    await step.getByTestId('lesson-cards-all').click()
    sheet = await builder(page)
    // One section a step, every one kept by default (add-on 0072-add162 §2: no limit): more than one post holds, so the
    // set is made as posts of 20 at most, each its cover and closing card, listed; «احفظ الكل» saves them all.
    await expect(sheet.locator('.cd-row')).toHaveCount(14)
    await expect(sheet.locator('.cd-row input:not(:checked)')).toHaveCount(0)
    await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
    const total = Number(await page.getByTestId('cards-preview').getAttribute('data-count'))
    expect(total).toBeGreaterThan(20)
    const posts = page.getByTestId('cards-post')
    await expect(posts).toHaveCount(Math.ceil((total) / 20) > 1 ? await posts.count() : 0)
    expect(await posts.count()).toBeGreaterThan(1)
    await expect(posts.first()).toHaveText(/^المنشور ١ \(١–٢٠\)$/)
    await expect(page.getByTestId('cards-save')).toBeEnabled()
    await shotSheet(page, 'lesson-all-ar')
    // The step on the page is as it was.
    await page.keyboard.press('Escape')
    await expect(step.locator('h1')).toBeVisible()
    await expect(page).toHaveURL(/step=2/)
  })
})

test.describe('the longest texts, in the real faces', () => {
  test('every card made fits its card at every size and design; a text no card holds leaves its section out (Ibn Kathir 5:92, al-Saʿdi 2:255 and 18:104, hadith 3261)', async ({ page }) => {
    test.skip(B4, 'the default only')
    await page.goto('/?lang=ar&theme=light')
    await expect(page.locator('#q:visible')).toBeVisible()
    const r = await page.evaluate(async () => {
      // The app's own modules from the dev server (a dynamic import the test's transform leaves alone).
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
      const draw = await load('/src/v2/cards/draw.ts')
      const model = await load('/src/v2/cards/model.ts')
      const get = async (u: string) => (await fetch(u)).json()
      const p592 = await get('/api/passage/quran%3A5%3A92?with=katheer')
      const p255 = await get('/api/passage/quran%3A2%3A255')
      const p18 = await get('/api/passage/quran%3A18%3A104')
      const h = await get('/api/hadith/3261?lang=ar')
      const taf = (x: { tafsir?: { key: string; text: string; paragraphs?: string[] }[] }, k: string) => {
        const t = x.tafsir?.find((y) => y.key === k)
        return t ? (t.paragraphs?.length ? t.paragraphs : [t.text]).join('\n') : ''
      }
      const texts: [string, string][] = [
        ['katheer-5-92', taf(p592, 'katheer')],
        ['saadi-2-255', taf(p255, 'saadi')],
        ['saadi-18-104', taf(p18, 'saadi')],
        ['hadith-3261', h?.ar?.text ?? ''],
        ['hadith-3261-ex', h?.ar?.explanation ?? ''],
      ]
      const sections = texts
        .filter(([, t]) => t)
        .map(([id, text]) => ({ id, label: id, heading: id, blocks: [{ kind: 'quote', text, lang: 'ar', dir: 'rtl', source: 'المصدر', big: id.startsWith('hadith-3261') && !id.endsWith('ex') }] }))
      const deck = { title: 'اختبار', lang: 'ar', dir: 'rtl', quoteNote: null, sections, tone: 'ayah', fileBase: 'x' }
      await draw.loadFonts(deck as never)
      const out: { form: string; cards: number; left: string[]; bad: string[] }[] = []
      for (const shape of ['post', 'story', 'square'] as const)
        for (const style of ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'] as const) {
          const m = draw.measureFor(deck as never, shape, style)
          const pages = model.layoutDeck(sections as never, m)
          const cs = await draw.drawCards({ deck: deck as never, shape, style, pages, corner: '{i} من {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 0.2)
          const bad = cs.map((c, i) => [i, c.dataset.fits, Number(c.dataset.scale)] as const).filter(([, f, k]) => f !== 'true' || k < model.MIN_SCALE - 1e-6).map(([i, f, k]) => `${i}:${f}:${k}`)
          // The cards of each section kept join back to its text.
          for (const sec of sections) {
            const pcs = pages.flatMap((pg) => (pg.kind === 'body' && pg.section.id === sec.id ? pg.pieces.map((x) => x.text) : []))
            if (pcs.length && pcs.join('') !== sec.blocks[0].text) bad.push(`join ${sec.id}`)
          }
          const kept = new Set(pages.flatMap((pg) => (pg.kind === 'body' ? [pg.section.id] : [])))
          out.push({ form: `${shape}-${style}`, cards: pages.length, left: sections.filter((x) => !kept.has(x.id)).map((x) => x.id), bad })
        }
      return { n: sections.length, out }
    })
    expect(r.n).toBe(5)
    for (const x of r.out) expect(x.bad, x.form).toEqual([])
    // What is left out where (a calm line in the builder says so): recorded with the test.
    test.info().annotations.push({ type: 'left out', description: r.out.map((x) => `${x.form}: ${x.left.join(',') || '-'} (${x.cards})`).join('; ') })
  })

  // Add-on 0072-add162 §2: no section is left out. Ibn Kathir on 5:92 (20,000 letters, chains with no stop) was left out
  // of every design; the three first now cut a part with no stop a card holds between two words, with «يتبع».
  test('no section is left out: Ibn Kathir 5:92 kept, checked, on its cards at every size', async ({ page }) => {
    test.skip(B4, 'the default only')
    await page.goto('/quran/5/92?lang=ar&theme=light')
    const panel = page.locator('dialog.sheet[open]')
    await expect(panel.locator('[data-ayah="quran:5:92"]')).toBeVisible()
    // Ibn Kathir is asked for when chosen: then its long entry is in the set.
    await panel.getByRole('button', { name: 'ابن كثير', exact: true }).click()
    await expect(panel.locator('#katheer-text')).toBeAttached({ timeout: 20_000 })
    await panel.getByTestId('make-cards').click()
    await builder(page)
    const sheet = page.getByTestId('cards-sheet')
    for (const shape of ['post', 'story', 'square'] as const) {
      await sheet.getByRole('tab', { name: SHAPE_AR[shape], exact: true }).click()
      await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      await expect(sheet.locator('.cd-row[data-fits="false"]')).toHaveCount(0)
      await expect(sheet.locator('.cd-row input:not(:checked)')).toHaveCount(0)
      await expect(sheet.locator('.cd-row input:disabled')).toHaveCount(0)
      await expect(page.getByTestId('cards-save')).toBeEnabled()
      const fits = await page.getByTestId('cards-preview').locator('img').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-fits')))
      expect(fits.every((f) => f === 'true')).toBe(true)
    }
  })
})

test.describe('making the files (add-on 0072-add90 §2)', () => {
  const open = async (page: Page) => {
    const c = salaf.cards[0]
    await page.goto(`/today/salaf/${c.n}/share?lang=ar&theme=light`)
    await expect(page.getByTestId('salaf-share-image')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByTestId('salaf-cards').click()
    return builder(page)
  }

  test('a real bar while the files are made: it only grows, ends at 100 %, and the sheet still takes a touch', async ({ page }) => {
    await open(page)
    // Every value the bar takes, read from the page itself as it changes.
    await page.evaluate(() => {
      const w = window as unknown as { __made: number[] }
      w.__made = []
      new MutationObserver(() => {
        const b = document.querySelector('[data-testid="cards-making"] [role="progressbar"]')
        if (b) w.__made.push(Number(b.getAttribute('aria-valuenow')))
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-valuenow'] })
    })
    const got: Download[] = []
    page.on('download', (d) => void got.push(d))
    await page.getByTestId('cards-save').click()
    await expect(page.getByTestId('cards-making')).toBeVisible()
    await expect(page.getByTestId('cards-making').getByRole('progressbar')).toHaveAttribute('aria-label', /^تُصنع الملفات: /)
    // The sheet stays alive: a touch on a section's row is taken while the bar runs.
    await page.locator('.cd-row').first().hover()
    await expect.poll(() => got.length, { timeout: 30_000 }).toBe(3)
    await expect(page.getByTestId('cards-making')).toHaveCount(0)
    const made = await page.evaluate(() => (window as unknown as { __made: number[] }).__made)
    expect(made.length).toBeGreaterThan(3)
    for (let i = 1; i < made.length; i++) expect(made[i]).toBeGreaterThanOrEqual(made[i - 1])
    expect(made.at(-1)).toBe(100)
  })

  test('«إلغاء» stops it: no file, and the buttons come back', async ({ page }) => {
    await open(page)
    const got: Download[] = []
    page.on('download', (d) => void got.push(d))
    await page.getByTestId('cards-save').click()
    await page.getByTestId('cards-cancel').click()
    await expect(page.getByTestId('cards-making')).toHaveCount(0)
    await expect(page.getByTestId('cards-save')).toBeEnabled()
    await page.waitForTimeout(1500)
    expect(got.length).toBe(0)
  })
})
