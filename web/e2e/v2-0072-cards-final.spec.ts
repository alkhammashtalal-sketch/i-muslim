import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import names from '../../data/names-daily.json' with { type: 'json' }
import { illCheck } from './cards-ill-check'

// Add-on 0072-add112, the checks before launch of the ten designs, drawn by the app's own modules on the development
// server:
//   §3 the longest texts (the longest hadith of «حديث اليوم», HadeethEnc 66342; the longest «قراءة أعمق», the name
//      القابض الباسط; Ayat al-Dayn, al-Baqarah 282) in two designs with the smaller frames, «النجمة المملوكية» and
//      «تشجير», at the three sizes: every text on its cards whole (the pieces joined are the text), the isnad never
//      alone (add-on 0072-add111 §1), every line inside the frame, contrast, gaps and the ayah's size measured;
//   with CARDS_FINAL=<dir>, the boards: §1 one a size (a short and a long ayah in each of the ten designs), §2 one a
//   design in English and Urdu (the meaning under the ayah), §3 the longest texts in the two designs.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-final --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'drawn on the phone project like the builder')
test.describe.configure({ timeout: 1_800_000 })
const OUT = process.env.CARDS_FINAL ?? ''
const SHAPES = ['post', 'story', 'square'] as const
const STYLES = ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'] as const
const NAME_AR: Record<(typeof STYLES)[number], string> = { manuscript: 'المخطوطة', paper: 'الورق', geometry: 'الهندسة', tadhhib: 'تذهيب', goldleaf: 'ورق الذهب', tashjir: 'تشجير', mamluk: 'النجمة المملوكية', zellige: 'زليج', iznik: 'إزنيق', kufic: 'كوفي' }
const SHAPE_AR = { post: 'منشور ٣:٤', story: 'قصة إنستغرام', square: 'مربع' } as const

/** The deep reading of the name with the longest one, its parts as the name's card joins them (decks.ts nameDeck). */
const deepest = (() => {
  const e = (names as { entries: { n: number; name: string; readings: { meaning: string; easy: string; deep: string[] } }[] }).entries
  return e.reduce((a, b) => (b.readings.deep.join('').length > a.readings.deep.join('').length ? b : a))
})()

/** In the page: the long set (the hadith, the reading, Ayat al-Dayn) as window.__cardsDeck, for illCheck; and the
 *  checks of the text itself: every section on cards, its pieces joined its text, the hadith's first card past its isnad. */
async function longSet(page: Page) {
  return page.evaluate(
    async ({ deep }) => {
      const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
      const draw = await load('/src/v2/cards/draw.ts')
      const model = await load('/src/v2/cards/model.ts')
      const decks = await load('/src/v2/cards/decks.ts')
      const nameApi = await load('/src/v2/daily/names/name-day-api.ts')
      const get = async (u: string) => (await fetch(u)).json()
      const h = (await get('/api/hadith/66342?lang=ar')).ar
      const p282 = await get('/api/passage/quran%3A2%3A282')
      const flat = (t: string) => nameApi.readingPieces(t).map((x: { text: string }) => x.text).join('')
      // as decks.ts nameDeck joins a name's readings under «أثره في قلبك»
      const ar = (await load('/src/v2/daily/names/strings-name-day.ts')).NAME_DAY.ar
      const deepText = [`${ar.meaningLabel} ${flat(deep.meaning)}`, `${ar.easyLabel} ${flat(deep.easy)}`, ar.deepLabel, ...deep.deep.map(flat)].join('\n')
      const ayah = decks.ayahDeck(p282, 'ar').sections[0]
      const deck = {
        title: 'نصوص طويلة',
        lang: 'ar',
        dir: 'rtl',
        quoteNote: null,
        tone: 'hadith',
        fileBase: 'muslim-cards-long',
        sections: [
          { id: 'hadith', label: 'حديث اليوم', heading: 'حديث اليوم', tone: 'hadith', blocks: [{ kind: 'quote', big: true, text: h.text, lang: 'ar', dir: 'rtl', by: [h.grade, h.attribution].filter(Boolean).join(' ✦ '), source: 'موسوعة الأحاديث النبوية' }] },
          { id: 'deep', label: 'أثره في قلبك', heading: 'أثره في قلبك', tone: 'name', blocks: [{ kind: 'explain', title: 'أثره في قلبك', text: deepText, lang: 'ar', dir: 'rtl', note: 'كتبه التطبيق من النصوص أعلاه' }] },
          { ...ayah, id: 'dayn' },
        ],
      }
      ;(globalThis as { __cardsDeck?: unknown }).__cardsDeck = deck
      await draw.loadFonts(deck)
      const problems: string[] = []
      const counts: Record<string, number> = {}
      const left: string[] = []
      // «المخطوطة» too (add-on 0072-add162 §2): the design the builder draws a set in when the art's frame cannot hold
      // it at the least sizes; there nothing is ever left out
      for (const style of ['mamluk', 'tashjir', 'manuscript'])
        for (const shape of ['post', 'story', 'square']) {
          const pages = draw.layoutFor(deck, shape, deck.sections, style)
          for (const sec of deck.sections) {
            const pcs = pages.flatMap((pg: any) => (pg.kind === 'body' && pg.section.id === sec.id ? pg.pieces.map((x: any) => x.text) : []))
            counts[`${style} ${shape} ${sec.id}`] = pages.filter((pg: any) => pg.kind === 'body' && pg.section.id === sec.id).length
            if (!pcs.length) (style === 'manuscript' ? problems : left).push(`${style} ${shape} ${sec.id}: left out`)
            else if (pcs.join('') !== sec.blocks[0].text) problems.push(`${style} ${shape} ${sec.id}: not whole`)
          }
          const first = pages.find((pg: any) => pg.kind === 'body' && pg.section.id === 'hadith')
          if (first && first.pieces[0].text.length <= model.isnadEnd(h.text)) problems.push(`${style} ${shape}: the isnad alone on its first card`)
        }
      return { problems, left, counts, hadithLength: h.text.length, isnad: h.text.slice(0, model.isnadEnd(h.text)) }
    },
    { deep: deepest.readings },
  )
}

test('the longest texts in «النجمة المملوكية» and «تشجير»: whole, the isnad never alone, inside the frame (add-on 0072-add112 §3)', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  const r = await longSet(page)
  expect(r.hadithLength).toBeGreaterThan(10_000)
  expect(r.problems).toEqual([])
  // what the art's frames cannot hold at the least sizes (add-on 0072-add162 §1), drawn in «المخطوطة» by the builder
  test.info().annotations.push({ type: 'cards', description: JSON.stringify(r.counts) }, { type: 'left out', description: r.left.join('; ') || '-' })
  const m = await page.evaluate(illCheck, { styles: ['mamluk', 'tashjir'], shapes: [...SHAPES], all: true })
  const problems: string[] = []
  for (const f of m.forms)
    for (const c of f.cards) {
      const where = `${c.style} ${c.shape} card ${c.page + 1} (${c.kind})`
      if (c.fits !== 'true') problems.push(`${where}: does not fit`)
      for (const x of c.roles) if (x.minBlur < 4.5) problems.push(`${where}: ${x.role} ${x.minBlur}`)
      if (c.minGap !== -1 && c.minGap < 10) problems.push(`${where}: lines ${c.minGap} px apart`)
      if (c.ayahPx && !(c.ayahPx > c.otherPx)) problems.push(`${where}: the ayah ${c.ayahPx} not over ${c.otherPx}`)
      if (c.outside.length) problems.push(`${where}: outside ${c.outside.join('; ')}`)
    }
  expect(problems).toEqual([])
  if (OUT) fs.writeFileSync(path.join(mkdir(OUT), 'long-measures.json'), JSON.stringify({ counts: r.counts, forms: m.forms }, null, 1))
})

function mkdir(d: string) {
  fs.mkdirSync(d, { recursive: true })
  return d
}

/** A board: the cards each whole in its cell (a story narrower, a square shorter), labelled, right to left. */
async function board(page: Page, file: string, title: string, items: { label: string; url: string }[], cols: number) {
  const png = await page.evaluate(
    async ({ items, title, cols }) => {
      const w = 300
      const h = 400
      const rows = Math.ceil(items.length / cols)
      const c = document.createElement('canvas')
      c.width = cols * (w + 20) + 20
      c.height = 80 + rows * (h + 64)
      const x = c.getContext('2d')!
      x.fillStyle = '#f2ede2'
      x.fillRect(0, 0, c.width, c.height)
      x.fillStyle = '#1e2a4a'
      x.direction = 'rtl'
      x.textAlign = 'center'
      x.font = '700 30px "IBM Plex Sans Arabic", sans-serif'
      x.fillText(title, c.width / 2, 50)
      for (let i = 0; i < items.length; i++) {
        const img = new Image()
        img.src = items[i].url
        await img.decode()
        const col = cols - 1 - (i % cols)
        const X = 20 + col * (w + 20)
        const Y = 80 + Math.floor(i / cols) * (h + 64)
        const f = Math.min(w / img.width, h / img.height)
        x.drawImage(img, X + (w - img.width * f) / 2, Y + (h - img.height * f) / 2, img.width * f, img.height * f)
        x.font = '600 20px "IBM Plex Sans Arabic", sans-serif'
        x.fillText(items[i].label, X + w / 2, Y + h + 30)
      }
      const out = c.toDataURL('image/png').split(',')[1]
      c.width = 0
      return out
    },
    { items, title, cols },
  )
  fs.writeFileSync(path.join(mkdir(OUT), file), Buffer.from(png, 'base64'))
}

/** In the page: some cards of a set drawn at full size, as data URLs. */
async function cardsOf(page: Page, a: { passage?: string; lang: string; style: string; shape: string; pick: (string | number)[]; long?: boolean }) {
  return page.evaluate(async (a) => {
    const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
    const draw = await load('/src/v2/cards/draw.ts')
    const decks = await load('/src/v2/cards/decks.ts')
    const deck0 = a.long ? (globalThis as { __cardsDeck?: any }).__cardsDeck : decks.ayahDeck(await (await fetch(a.passage!)).json(), a.lang)
    // the ayah, and its meaning's footnotes when it has them (add-on 0072-add115 §3)
    const deck = a.long ? deck0 : { ...deck0, sections: deck0.sections.filter((x: { id: string }) => x.id === 'ayah' || x.id === 'footnotes') }
    await draw.loadFonts(deck)
    const pages = draw.layoutFor(deck, a.shape, deck.sections, a.style)
    const want = new Set<number>()
    for (const p of a.pick)
      if (typeof p === 'number') want.add(p < 0 ? pages.length + p : p)
      else {
        const [id, k] = p.split('#')
        const at = pages.map((pg: any, i: number) => (pg.kind === 'body' && pg.section.id === id ? i : -1)).filter((i: number) => i >= 0)
        for (const i of k === '*' ? at : k === 'last' ? at.slice(-1) : at.slice(0, Number(k ?? 1))) want.add(i)
      }
    const opts = { deck, shape: a.shape, style: a.style, pages, corner: '{i} من {n}', appName: a.lang === 'ar' ? '«مسلم»' : a.lang === 'ur' ? '«مسلم»' : 'Muslim', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }
    const cs: HTMLCanvasElement[] = await draw.drawCards(opts, 1)
    // each card at twice its cell on the board (300 × 400), not at full size: a set of art cards at full size passed
    // to the page again runs the tab out of memory
    const thumb = (c: HTMLCanvasElement) => {
      const f = Math.min(1, 600 / c.width, 800 / c.height)
      const t = document.createElement('canvas')
      t.width = Math.round(c.width * f)
      t.height = Math.round(c.height * f)
      const x = t.getContext('2d')!
      x.imageSmoothingQuality = 'high'
      x.drawImage(c, 0, 0, t.width, t.height)
      const u = t.toDataURL('image/png')
      t.width = 0
      return u
    }
    const out = [...want].sort((x, y) => x - y).map((i) => ({ i, n: pages.length, url: thumb(cs[i]) }))
    for (const c of cs) c.width = 0
    return out
  }, a)
}

test('the boards: the three sizes, English and Urdu, the longest texts (add-on 0072-add112 §1–§3)', async ({ page }) => {
  test.skip(!OUT, 'CARDS_FINAL=<dir> draws the boards')
  await page.goto('/?lang=ar&theme=light')
  const p112 = '/api/passage/quran%3A112%3A1'
  const p255 = '/api/passage/quran%3A2%3A255'
  // §1: a board a size, the ten designs, the short ayah and the long one's first card
  // A fresh page for each board: the full-size cards' data URLs otherwise pile up until the tab runs out of memory.
  const fresh = () => page.goto('/?lang=ar&theme=light')
  for (const shape of SHAPES) {
    await fresh()
    const items: { label: string; url: string }[] = []
    for (const style of STYLES) {
      const [s] = await cardsOf(page, { passage: p112, lang: 'ar', style, shape, pick: ['ayah'] })
      const [l] = await cardsOf(page, { passage: p255, lang: 'ar', style, shape, pick: ['ayah'] })
      items.push({ label: `${NAME_AR[style]}: آية قصيرة`, url: s.url }, { label: `${NAME_AR[style]}: آية طويلة ١`, url: l.url })
    }
    await board(page, `shapes-${shape}.png`, `الأنماط العشرة: ${SHAPE_AR[shape]} (آية قصيرة، وأول كرت آية طويلة)`, items, 4)
  }
  // §2: a board a design: the ayah with its meaning under it in English and in Urdu
  for (const style of STYLES) {
    await fresh()
    const items: { label: string; url: string }[] = []
    for (const [lang, word] of [['en', 'English'], ['ur', 'اردو']] as const) {
      const q = lang === 'en' ? '' : `?ml=${lang}`
      for (const c of await cardsOf(page, { passage: `${p112}${q}`, lang, style, shape: 'post', pick: ['ayah#*'] })) items.push({ label: `${word}: الإخلاص ١ (${c.i})`, url: c.url })
      for (const c of await cardsOf(page, { passage: `${p255}${q}`, lang, style, shape: 'post', pick: ['ayah#*', 'footnotes#*'] })) items.push({ label: `${word}: الكرسي (${c.i})`, url: c.url })
    }
    await board(page, `lang-${style}.png`, `«${NAME_AR[style]}» بالإنجليزية والأردية: المعنى تحت الآية`, items, 6)
  }
  // §3: the longest texts in the two designs
  for (const style of ['mamluk', 'tashjir']) {
    await fresh()
    await longSet(page)
    const items: { label: string; url: string }[] = []
    for (const c of await cardsOf(page, { long: true, lang: 'ar', style, shape: 'post', pick: ['hadith#2', 'hadith#last', 'deep#*', 'dayn#*'] })) items.push({ label: `الكرت ${c.i} من ${c.n - 1}`, url: c.url })
    await board(page, `long-${style}.png`, `«${NAME_AR[style]}»: أطول حديث لليوم (أوله وآخره)، وأطول «قراءة أعمق»، وآية الدين`, items, 5)
  }
})
