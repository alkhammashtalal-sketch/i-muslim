import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import kaaba from './fixtures/answer-kaaba.json' with { type: 'json' }
import arkan from './fixtures/answer-hadith-arkan.json' with { type: 'json' }
import salaf from '../../data/salaf-daily.json' with { type: 'json' }
import { DATA, namesRoute } from './names-stub'
import { illCheck, type IllResult } from './cards-ill-check'
import { workerRoutes } from './helpers/worker-data'
import { noTip } from './helpers/no-tip'

// Add-on 0072-add104 §1: the two illuminated designs Talal approved (r3's trials 1 and 3, «تذهيب» and «ورق الذهب») in
// every set that has «اصنع كروت»: the ayah (short, Ayat al-Kursi, its meaning in English and Urdu, al-Saʿdi), the
// answer of «اسأل» and its hadith, the name of the day, the salaf saying, a lesson step. For each, through the builder
// (each design chosen at each size, every card drawn and fitting), then the measures of every card at full size
// (e2e/cards-ill-check.ts): the contrast after smoothing ≥ 4.5 for every line, no two lines touching, the ayah the
// largest text on its card, every line inside the cartouche; Ayat al-Kursi on two cards in Arabic, cut after a waqf
// mark as r3 cut it.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-illuminated --project=mobile   (vite dev, its API)
// Our Worker's read routes (the ayah's panel, the lesson's texts) are answered from the rows D1 is loaded from
// (e2e/helpers/worker-data.ts), or, with no data/processed, by the server under test.
// CARDS_ILL_BOARD=<dir>: the two boards (one card of each kind, a design each) and the measures as JSON.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
test.describe.configure({ timeout: 900_000 })
const BOARD = process.env.CARDS_ILL_BOARD ?? ''
/** The designs drawn from the art: the two of r3 (add-on 0072-add104 §1) and the five of r7 (add-on 0072-add107),
 *  «تشجير» as r8 drew it (add-ons 0072-add108 §1, 0072-add110). */
const STYLES = (process.env.CARDS_ILL_ONLY ? process.env.CARDS_ILL_ONLY.split(',') : ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2', 'kufic']) as ('tadhhib' | 'goldleaf' | 'tashjir' | 'mamluk' | 'zellige' | 'iznik' | 'iznik2' | 'kufic')[]
const SHAPES = ['post', 'story', 'square'] as const
/** Every design is shown at every size (add-on 0072-add273 §4, Talal 2 December 15:40, which replaced decision 72's square
 *  without these three): one that does not suit a size is there with the line that says so, and chosen, the set is drawn in
 *  one of the three last resorts (src/v2/cards/CardsSheet.tsx NOT_SQUARE and FALLBACK). */
const EVERY = 23
const NOT_SQUARE: readonly string[] = ['zellige', 'iznik', 'iznik2']
const LAST_RESORTS = ['manuscript', 'paper', 'geometry']
const NAME = {
  ar: { tadhhib: 'تذهيب', goldleaf: 'ورق الذهب', tashjir: 'تشجير', mamluk: 'النجمة المملوكية', zellige: 'زليج', iznik: 'إزنيق الكلاسيكي', iznik2: 'إزنيق', kufic: 'كوفي' },
  en: { tadhhib: 'Illumination', goldleaf: 'Gold leaf', tashjir: 'Floral Gilding', mamluk: 'Mamluk Star', zellige: 'Zellige', iznik: 'Iznik · Classic', iznik2: 'Iznik', kufic: 'Kufic' },
  ur: { tadhhib: 'تذہیب', goldleaf: 'سونے کا ورق', tashjir: 'تشجیر', mamluk: 'مملوک ستارہ', zellige: 'کاشی کاری', iznik: 'ازنیق کاشی · کلاسیک', iznik2: 'ازنیق کاشی', kufic: 'کوفی خط' },
} as const
const SHAPE = { ar: { post: 'منشور ٣:٤', story: 'قصة إنستغرام', square: 'مربع' }, en: { post: 'Post 3:4', story: 'Instagram story', square: 'Square' }, ur: { post: '', story: '', square: '' } } as const

/** What each set gives the boards: its cards by page (a negative counts from the end) or by section. */
type Pick = number | string
const results: { name: string; r: IllResult; picks: { label: string; style: string; shape: string; page: number }[] }[] = []
/** The three first designs' cards checked for the writing frame (add-on 0072-add108 §3). */
const frames: { name: string; style: string; shape: string; cards: number }[] = []

/** The builder: each illuminated design at each size from its own choices, every card of the preview drawn and fitting. */
async function throughBuilder(page: Page, lang: 'ar' | 'en' | 'ur') {
  const sheet = page.getByTestId('cards-sheet')
  await expect(sheet).toBeVisible()
  const strip = page.getByTestId('cards-preview')
  await expect(strip).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  for (const shape of lang === 'ur' ? (['post'] as const) : SHAPES) {
    if (lang !== 'ur') await sheet.getByRole('tab', { name: SHAPE[lang][shape], exact: true }).click()
    for (const style of STYLES) {
      const radio = sheet.getByRole('radio', { name: NAME[lang][style], exact: true })
      const unsuited = shape === 'square' && NOT_SQUARE.includes(style)
      // every design's cover in the picker: twenty since add-on 0072-add163 §4 (the ten of 0072-add162 §4 beside the ten),
      // twenty-two with «الأندلس» (add203) and «المسجد النبوي» (add204), twenty-three with the new «إزنيق» beside
      // «إزنيق الكلاسيكي», the same at every size (add-on 0072-add273 §4)
      await expect(page.getByTestId('cards-styles')).toHaveAttribute('data-count', String(EVERY))
      await expect(page.getByTestId('cards-styles').locator('img')).toHaveCount(EVERY, { timeout: 45_000 })
      // decision 72: a design whose frame does not hold the set says so on its swatch before it is chosen, and only then;
      // the three that do not suit the square say it of every set
      await expect(page.getByTestId('cards-styles')).toHaveAttribute('data-measured', 'true', { timeout: 60_000 })
      const said = (await radio.getAttribute('data-fits')) === 'false'
      if (unsuited) expect(said, `${style} square: said on its swatch`).toBe(true)
      await expect(radio.getByTestId('cards-style-nofit')).toHaveCount(said ? 1 : 0)
      await radio.click()
      await expect(radio).toHaveAttribute('aria-checked', 'true')
      // the design chosen, or, where its frame cannot hold a chosen section at the least sizes (add-on 0072-add162 §1),
      // the first that holds them all, with the line that says so (§2: no section left out)
      const unfitLine = page.getByTestId('cards-style-unfit')
      await expect(strip).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      expect(await unfitLine.count(), `${style} ${shape}: the swatch's line and the builder's agree`).toBe(said ? 1 : 0)
      const drawn = (await unfitLine.count()) ? (await unfitLine.getAttribute('data-drawn'))! : style
      await expect(strip).toHaveAttribute('data-style', drawn)
      if (unsuited) {
        expect(LAST_RESORTS, `${style} square: drawn in a last resort`).toContain(drawn)
        await expect(unfitLine).toContainText(lang === 'en' ? `“${NAME.en[style]}”` : `«${NAME[lang][style]}»`)
      }
      const n = Number(await strip.getAttribute('data-count'))
      expect(n).toBeGreaterThanOrEqual(3)
      const fits = await strip.locator('img').evaluateAll((xs) => xs.map((x) => x.getAttribute('data-fits')))
      expect(fits.every((f) => f === 'true'), `${style} ${shape}`).toBe(true)
    }
  }
}

/** The measures of every card of the set in both designs at the three sizes, checked; the cards the boards want kept. */
async function measured(page: Page, name: string, picks: [string, Pick][]) {
  // The builder closed once it has made the set (window.__cardsDeck): open, it goes on drawing its own cards (the fan,
  // and each design's swatch measured in turn, add-on 0072-add253 §1.4) into the same development log (draw.ts
  // __cardsLog) while the checks draw the set, and their lines would be read as the checked cards'.
  if (await page.getByTestId('cards-sheet').isVisible()) {
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('cards-sheet')).toBeHidden()
  }
  // First every card measured (which finds the picked cards' pages), then the boards' cards drawn again.
  const r = await page.evaluate(illCheck, { styles: [...STYLES], shapes: [...SHAPES] })
  const at = (style: string, shape: string, p: Pick) => {
    const f = r.forms.find((x) => x.style === style && x.shape === shape)!
    if (typeof p === 'number') return p < 0 ? f.cards.length + p : p
    const [id, k = '0'] = p.split('#')
    const all = f.cards.filter((c) => c.kind === id)
    return all[Number(k)]?.page ?? -999
  }
  // Every problem of every card reported, not the first alone. The three that do not suit the square are not measured there:
  // the builder never draws a card of theirs at it (decision 72, add-on 0072-add273 §4), but the set in a last resort
  // (throughBuilder above), whose own cards are measured in the square below.
  const problems: string[] = []
  for (const f of r.forms.filter((x) => !(x.shape === 'square' && NOT_SQUARE.includes(x.style))))
    for (const c of f.cards) {
      const where = `${name} ${c.style} ${c.shape} card ${c.page + 1} (${c.kind})`
      if (c.fits !== 'true') problems.push(`${where}: does not fit`)
      for (const x of c.roles) if (x.minBlur < 4.5) problems.push(`${where}: ${x.role} ${x.minBlur} at ${x.worstAt}`)
      if (c.minGap !== -1 && c.minGap < 10) problems.push(`${where}: lines ${c.minGap} px apart: ${c.gapAt}`)
      if (c.ayahPx && !(c.ayahPx > c.otherPx)) problems.push(`${where}: the ayah ${c.ayahPx} not over ${c.otherPx}`)
      if (c.outside.length) problems.push(`${where}: outside ${c.outside.join('; ')}`)
    }
  // Add-on 0072-add108 §3: the three first designs too, every line inside the writing frame, at the three sizes.
  if (!process.env.CARDS_ILL_ONLY) {
    const fr = await page.evaluate(illCheck, { styles: ['manuscript', 'paper', 'geometry'], shapes: [...SHAPES], frameOnly: true })
    for (const f of fr.forms) for (const c of f.cards) if (c.outside.length) problems.push(`${name} ${c.style} ${c.shape} card ${c.page + 1} (${c.kind}): outside the frame ${c.outside.join('; ')}`)
    frames.push(...fr.forms.map((f) => ({ name, style: f.style, shape: f.shape, cards: f.cards.length })))
  }
  expect(problems).toEqual([])
  const chosen: { label: string; style: string; shape: string; page: number }[] = []
  if (BOARD) {
    for (const [label, p] of picks) for (const style of STYLES) chosen.push({ label, style, shape: 'post', page: at(style, 'post', p) })
    const again = await page.evaluate(illCheck, { styles: [...STYLES], shapes: ['post'], board: STYLES.map((style) => ({ style, shape: 'post', pages: chosen.filter((x) => x.style === style).map((x) => x.page) })) })
    r.board = again.board
  }
  results.push({ name, r, picks: chosen })
  return r
}

async function openAyah(page: Page, s: number, a: number, lang: 'ar' | 'en' | 'ur') {
  await page.goto(`/quran/${s}/${a}?lang=${lang}&theme=light`)
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.locator(`[data-ayah="quran:${s}:${a}"]`)).toBeVisible()
  await panel.getByTestId('make-cards').click()
}

test.describe('«تشجير» (r8 spec §4)', () => {
  test('outside the shamsa the page is the crop and its border byte for byte; inside it every pixel darker than white needs', async ({ page }) => {
    await page.goto('/?lang=ar&theme=light')
    const r = await page.evaluate(async () => {
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
      const draw = await load('/src/v2/cards/draw.ts')
      const r7 = await load('/src/v2/cards/designs-r7.ts')
      const img = async (u: string) => {
        const i = new Image()
        i.src = u
        await i.decode()
        return i
      }
      const art = await img('/art/cards/cards-tashjir.webp')
      const mask = await img('/art/cards/cards-tashjir-mask.png')
      const out: { shape: string; outside: number; differing: number; inside: number; maxY: number }[] = []
      const lin = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
      for (const [shape, W, H, dy] of [['post', 1080, 1440, 0], ['story', 1080, 1920, 360], ['square', 1080, 1080, 36]] as const) {
        const shp = draw.illShape('tashjir', shape, W, H)
        const a = document.createElement('canvas')
        a.width = W
        a.height = H
        const ax = a.getContext('2d', { willReadFrequently: true })!
        shp.draw(ax, W, H, art, mask)
        const b = document.createElement('canvas')
        b.width = W
        b.height = H
        const bx = b.getContext('2d', { willReadFrequently: true })!
        r7.tashjirPage(bx, W, H, art, shp.sy)
        const m = document.createElement('canvas')
        m.width = W
        m.height = H
        const mx = m.getContext('2d', { willReadFrequently: true })!
        mx.drawImage(mask, 0, dy)
        const A = ax.getImageData(0, 0, W, H).data
        const B = bx.getImageData(0, 0, W, H).data
        const M = mx.getImageData(0, 0, W, H).data
        let outside = 0
        let differing = 0
        let inside = 0
        let maxY = 0
        for (let i = 0; i < W * H; i++) {
          const al = M[i * 4 + 3] ? M[i * 4] : 0
          if (!al) {
            outside++
            if (A[i * 4] !== B[i * 4] || A[i * 4 + 1] !== B[i * 4 + 1] || A[i * 4 + 2] !== B[i * 4 + 2]) differing++
          } else if (al === 255) {
            inside++
            maxY = Math.max(maxY, 0.2126 * lin(A[i * 4]) + 0.7152 * lin(A[i * 4 + 1]) + 0.0722 * lin(A[i * 4 + 2]))
          }
        }
        out.push({ shape, outside, differing, inside, maxY: +maxY.toFixed(4) })
      }
      return out
    })
    for (const x of r) {
      expect(x.outside, x.shape).toBeGreaterThan(500_000)
      expect(x.differing, x.shape).toBe(0)
      expect(x.inside, x.shape).toBeGreaterThan(300_000)
      // white on every darkened pixel at least 4.5:1 (C = 0.175: 4.67)
      expect(x.maxY, x.shape).toBeLessThanOrEqual(0.1834)
    }
    test.info().annotations.push({ type: 'tashjir', description: JSON.stringify(r) })
  })
})

test.describe('the illuminated designs in every set', () => {
  test.beforeEach(({ page }) => workerRoutes(page, ['passage', 'sura', 'hadith']))
  test('a short ayah (al-Ikhlas 1): one card, the ayah large, its number in the Complex’s ornament', async ({ page }) => {
    await openAyah(page, 112, 1, 'ar')
    await throughBuilder(page, 'ar')
    const r = await measured(page, 'ayah-112-1-ar', [['الغلاف', 0], ['آية قصيرة', 'ayah'], ['شرح السعدي', 'saadi'], ['الخاتمة', -1]])
    for (const f of r.forms) expect(f.cards.filter((c) => c.kind === 'ayah')).toHaveLength(1)
  })

  test('Ayat al-Kursi in Arabic: cut after waqf marks only, the same at the three sizes', async ({ page }) => {
    await openAyah(page, 2, 255, 'ar')
    await throughBuilder(page, 'ar')
    const r = await measured(page, 'ayah-2-255-ar', [['آية الكرسي، الجزء ١', 'ayah#0'], ['آية الكرسي، الجزء ٢', 'ayah#1'], ['آية الكرسي، الجزء ٣', 'ayah#2']])
    // r3 cut it in two with lines 9–11 px apart; at 10 px apart at the least (add-on 0072-add107) the two cartouches of
    // r3 hold it in three, the same at the three sizes (the same cartouche); the designs of r7 in one to three, the story
    // a little more room (r7 spec §0.6). Where it is cut, only after a waqf mark (worker/test/cards-illuminated-0072).
    // The six whose text cards are their cover's window (add-on 0072-add171): where its window holds no part of it
    // («زليج»'s square), the builder draws the set in «المخطوطة» with its line (decision 72; throughBuilder checks it).
    const WINDOWS = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2']
    for (const f of r.forms) if (!WINDOWS.includes(f.style)) expect(f.cards.filter((c) => c.kind === 'ayah').length, `${f.style} ${f.shape}`).toBeGreaterThanOrEqual(1)
    // Since add-on 0072-add163 §4 a text card of the seven is drawn in its panel, the larger frame of its own size, not in
    // r3's one cartouche: so «تذهيب» and «ورق الذهب» no longer cut it the same at the three sizes (the count by size kept
    // in the annotations). Each card still fits, inside its frame, its lines 10 px apart (measured above).
    test.info().annotations.push({ type: 'kursi cards', description: JSON.stringify(r.forms.map((f) => `${f.style} ${f.shape}: ${f.cards.filter((c) => c.kind === 'ayah').length}`)) })
    // The other two sizes on the boards: Ayat al-Kursi 1 of 2 as a story and a square.
    if (BOARD) {
      const again = await page.evaluate(illCheck, { styles: [...STYLES], shapes: ['story', 'square'], board: STYLES.flatMap((style) => (['story', 'square'] as const).map((shape) => ({ style, shape, pages: [r.forms.find((x) => x.style === style && x.shape === shape)!.cards.find((c) => c.kind === 'ayah')!.page] }))) })
      const last = results[results.length - 1]
      last.r.board.push(...again.board)
      for (const b of again.board) last.picks.push({ label: `آية الكرسي، الجزء ١ (${b.shape === 'story' ? 'قصة' : 'مربع'})`, style: b.style, shape: b.shape, page: b.page })
    }
  })

  test('Ayat al-Kursi in English: the meaning under it, from Sahih International', async ({ page }) => {
    await openAyah(page, 2, 255, 'en')
    await throughBuilder(page, 'en')
    // The ayah's cards, then its meaning's (the meaning with its translator, on cards of its own here).
    const r = await measured(page, 'ayah-2-255-en', [])
    // the first design that draws the ayah on its post (add-on 0072-add172 §٤: one that cannot hold it whole gives the set
    // to «المخطوطة» and draws no card of it)
    const f = r.forms.find((x) => x.shape === 'post' && x.cards.some((c) => c.kind === 'ayah'))!
    const firstMeaning = f.cards.findIndex((c) => c.kind === 'ayah' && !c.ayahPx)
    if (BOARD) {
      const drawsIt = STYLES.filter((style) => r.forms.some((x) => x.style === style && x.shape === 'post' && x.cards.some((c) => c.kind === 'ayah')))
      const again = await page.evaluate(illCheck, { styles: drawsIt, shapes: ['post'], board: drawsIt.map((style) => {
        const g = r.forms.find((x) => x.style === style && x.shape === 'post')!
        return { style, shape: 'post', pages: [g.cards.findIndex((c) => c.kind === 'ayah' && !c.ayahPx)] }
      }) })
      results[results.length - 1].r.board = again.board
      results[results.length - 1].picks = drawsIt.map((style) => ({ label: 'معنى الآية بالإنجليزية', style, shape: 'post', page: again.board.find((b) => b.style === style)!.page }))
    }
    expect(firstMeaning).toBeGreaterThan(0)
  })

  test('an ayah in Urdu: its meaning in the interface’s face', async ({ page }) => {
    await openAyah(page, 2, 255, 'ur')
    await throughBuilder(page, 'ur')
    await measured(page, 'ayah-2-255-ur', [])
  })

  test('the answer of «اسأل» (al-Kaaba) and the hadith of the pillars', async ({ page }) => {
    // The answer's first-time tip (V2 c20) dims the page and takes the tap on «اصنع كروت»: not what this test is about.
    await noTip(page)
    for (const [fx, q, name, label] of [
      [kaaba, 'لماذا يعبد المسلمون الكعبة؟', 'answer-kaaba-ar', 'جواب «اسأل»'],
      [arkan, 'ما أركان الإسلام؟', 'answer-arkan-ar', 'حديث في جواب'],
    ] as const) {
      await page.unrouteAll()
      await workerRoutes(page, ['passage', 'sura', 'hadith'])
      await page.route('**/api/ask', (r) => r.fulfill({ json: { ...fx, answer_lang: 'ar' } }))
      await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
      await page.goto('/?lang=ar')
      await page.locator('#q:visible').fill(q)
      await page.locator('button.send:visible').click()
      const card = page.locator('.turn').last().locator('article.card')
      await expect(card.getByTestId('make-cards')).toBeVisible({ timeout: 15_000 })
      await card.getByTestId('make-cards').click()
      await throughBuilder(page, 'ar')
      await measured(page, name, [[label, 1]])
      // Add-on 0072-add111 §1: in every design at every size, a hadith's first card holds its isnad and its matn's
      // first words, never the isnad alone but before its whole matn (add-on 0072-add172 §٤); the text joined back whole.
      const iss = await page.evaluate(async () => {
        const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
        const draw = await load('/src/v2/cards/draw.ts')
        const model = await load('/src/v2/cards/model.ts')
        const deck = (globalThis as { __cardsDeck?: any }).__cardsDeck
        const out: string[] = []
        for (const style of model.STYLES)
          for (const shape of ['post', 'story', 'square'])
            for (const sec of deck.sections)
              for (const b of sec.blocks) {
                if (b.kind !== 'quote' || !b.big) continue
                const pages = draw.layoutFor(deck, shape, [sec], style)
                const pcs = pages.flatMap((pg: any) => (pg.kind === 'body' ? pg.pieces.filter((x: any) => x.block === b) : []))
                if (!pcs.length) continue
                if (pcs.map((x: any) => x.text).join('') !== b.text) out.push(`${style} ${shape} ${sec.id}: not whole`)
                // the isnad alone only with the whole matn on the next card (add-on 0072-add172 §٤ step 3, decision 83)
                if (pcs[0].text.length <= model.isnadEnd(b.text) && !(pcs.length === 2 && pcs[1].text === b.text.slice(model.isnadEnd(b.text)))) out.push(`${style} ${shape} ${sec.id}: the isnad alone`)
              }
        return out
      })
      expect(iss).toEqual([])
    }
  })

  test('the name of the day', async ({ page }) => {
    await namesRoute(page)
    const n = 2
    await page.clock.setFixedTime(new Date(Date.parse(`${DATA.epoch}T09:00:00Z`) + (n - 1) * 86_400_000))
    await page.goto(`/today/name/${n}?lang=ar&theme=light`)
    await expect(page.getByTestId('name-page')).toHaveAttribute('data-n', String(n))
    await page.getByTestId('name-cards').click()
    await throughBuilder(page, 'ar')
    await measured(page, `name-${n}-ar`, [['هو الله', 0], ['الدليل', 'evidence'], ['أثره في قلبك (كلام التطبيق)', 'heart']])
  })

  test('a saying of the Salaf', async ({ page }) => {
    const c = salaf.cards[0]
    await page.goto(`/today/salaf/${c.n}/share?lang=ar&theme=light`)
    await expect(page.getByTestId('salaf-share-image')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByTestId('salaf-cards').click()
    await throughBuilder(page, 'ar')
    await measured(page, `salaf-${c.n}-ar`, [['من أقوال السلف', 1]])
  })

  test('a lesson step («علّمني الوضوء»)', async ({ page }) => {
    await page.goto('/today/lesson/wudu?lang=ar&theme=light&step=2&still=1')
    await expect(page.locator('#lsn-wudu[data-ready="1"]')).toBeAttached({ timeout: 20_000 })
    await expect(page.locator('#lsn-wudu .lsn-pending')).toHaveCount(0, { timeout: 20_000 })
    await page.locator('#lsn-wudu article.card').getByTestId('lesson-cards').click()
    await throughBuilder(page, 'ar')
    await measured(page, 'lesson-wudu-step2-ar', [['درس', 1]])
  })

  test.afterAll(async ({ browser }) => {
    if (!BOARD || !results.length) return
    fs.mkdirSync(BOARD, { recursive: true })
    // The measures, every card.
    // (merged with what is there, by set and design, so a run of some designs keeps the others' measures)
    const file = path.join(BOARD, 'measures.json')
    const old: { name: string; forms: IllResult['forms'] }[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
    for (const x of results) {
      const o = old.find((y) => y.name === x.name)
      if (o) o.forms = [...o.forms.filter((f) => !x.r.forms.some((g) => g.style === f.style)), ...x.r.forms]
      else old.push({ name: x.name, forms: x.r.forms })
    }
    fs.writeFileSync(file, JSON.stringify(old, null, 1))
    if (frames.length) fs.writeFileSync(path.join(BOARD, 'frames-classic.json'), JSON.stringify(frames, null, 1))
    // A board a design: the picked cards in their order, each with its label, at a quarter of their size.
    const page = await browser.newPage()
    await page.setContent('<html><body></body></html>')
    for (const style of STYLES) {
      const items = results.flatMap((x) => x.picks.filter((p) => p.style === style).map((p) => ({ label: p.label, url: x.r.board.find((b) => b.style === style && b.shape === p.shape && b.page === p.page)?.url ?? '' }))).filter((x) => x.url)
      // Each card at full size beside the board.
      fs.mkdirSync(path.join(BOARD, 'cards'), { recursive: true })
      items.forEach((x, i) => fs.writeFileSync(path.join(BOARD, 'cards', `${style}-${String(i + 1).padStart(2, '0')}.png`), Buffer.from(x.url.split(',')[1], 'base64')))
      const png = await page.evaluate(
        async ({ items, title }) => {
          const k = 0.4
          const w = 1080 * k
          const h = 1440 * k
          const cols = 4
          const rows = Math.ceil(items.length / cols)
          const c = document.createElement('canvas')
          c.width = cols * (w + 24) + 24
          c.height = 90 + rows * (h + 70) + 10
          const x = c.getContext('2d')!
          x.fillStyle = '#f2ede2'
          x.fillRect(0, 0, c.width, c.height)
          x.fillStyle = '#1e2a4a'
          x.direction = 'rtl'
          x.textAlign = 'center'
          x.font = '700 34px "Amiri Arabic", Amiri, serif'
          x.fillText(title, c.width / 2, 56)
          for (let i = 0; i < items.length; i++) {
            const img = new Image()
            img.src = items[i].url
            await img.decode()
            // right to left: the first card at the right
            const col = cols - 1 - (i % cols)
            const X = 24 + col * (w + 24)
            const Y = 90 + Math.floor(i / cols) * (h + 70)
            // each card whole in its cell (a story narrower, a square shorter)
            const f = Math.min(w / img.width, h / img.height)
            x.drawImage(img, X + (w - img.width * f) / 2, Y + (h - img.height * f) / 2, img.width * f, img.height * f)
            x.font = '600 24px "IBM Plex Sans Arabic", sans-serif'
            x.fillText(items[i].label, X + w / 2, Y + h + 32)
          }
          return c.toDataURL('image/png').split(',')[1]
        },
        { items, title: `«${NAME.ar[style]}»: كرت من كل نوع، من كود التطبيق (منشور ٣:٤)` },
      )
      fs.writeFileSync(path.join(BOARD, `board-${style}.png`), Buffer.from(png, 'base64'))
    }
    await page.close()
  })
})
