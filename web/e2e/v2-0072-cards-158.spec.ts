import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import salaf from '../../data/salaf-daily.json' with { type: 'json' }
import { DATA, namesRoute } from './names-stub'
import { illCheck, type IllResult } from './cards-ill-check'
import { workerRoutes } from './helpers/worker-data'
import { expandCard } from './helpers/yourday-open'

// Add-on 0072-add158 §2.3: the ten designs with every kind of content, in Arabic and in two languages written in other
// scripts (English, Hindi in Devanagari; CARDS_LANGS=ar,en,hi,ru,zh for more), each set as its screen makes it
// («اصنع كروت» in the builder, window.__cardsDeck), every design at the three sizes:
//   the ayah (Ayat al-Kursi, with al-Muyassar, al-Saʿdi and Ibn Kathir), «آية اليوم» on home (the longest of its list,
//   al-Baqarah 235, on 21 October), a hadith (HadeethEnc 10108, its grade and takhrij of three narrations; its rows from
//   data/processed/hadith.jsonl), the name of the day (الحفيظ), and the longest saying of the Salaf.
// For every card of the builder's set (e2e/cards-ill-check.ts with `full`):
//   - it fits, every line inside the design's writing frame (the art designs: the body, the crown, the foot);
//   - no two lines touch: 10 px of ink at the least in the seven (add-on 0072-add107), 4 in the three first (this add-on);
//     the contrast after smoothing 4.5 at the least, and the ayah the largest text on its card, in the seven;
//   - its sources on it: each text's by-line (the grade with the takhrij, «قال فلان»), its source line, an ayah's place
//     and its meaning's translator, the app's note under its own words;
//   - its ayah lines in the Complex's face, none opening with a waqf mark or the number, word for word the ayah's;
// and for every section of the set: laid out whole (the pieces joined, the text), a hadith's first card past its isnad,
// and none left out of the cards but those of LEFT_KNOWN (the lines each card must carry at 27 px at the least taller
// than the design's frame), each named with its reason in relay/w1/0072-review-queue/cards-158/README.md.
// The ayah's panel reads the reader's API: answered from the rows D1 is loaded from (e2e/helpers/worker-data.ts), or, with
// no data/processed, by the server (VITE_API_PROXY=<next> on the vite server).
//   BASE_URL=http://localhost:5231 npx playwright test v2-0072-cards-158 --project=mobile
// CARDS_158=<dir>: each section's first card in each design (post), a board a language and kind, the measures as JSON.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
test.describe.configure({ timeout: 2_400_000 })

const OUT = process.env.CARDS_158 ?? ''
const LANGS = (process.env.CARDS_LANGS ?? 'ar,en,hi').split(',')
const ART = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2', 'kufic']
const CLASSIC = ['manuscript', 'paper', 'geometry']
const SHAPES = ['post', 'story', 'square']
/** The three first designs' text since add-on 0072-add158 §2.3: 4 px of ink at the least (draw.ts CLASSIC_GAP). */
const MIN_GAP_CLASSIC = 4
const HADITH = path.resolve(import.meta.dirname, '../../data/processed/hadith.jsonl')
const HADITH_ID = '10108'
/** The sections no card of a design holds at a size, known and reported (README «ما بقي»): `<kind> <lang> <style>
 *  <shape>` → the section ids.
 *  Since the larger text frame of the seven drawn from the art (add-on 0072-add163 §4), measured 12 November:
 *  - HadeethEnc 10108 (three narrations, its grade and takhrij on each card, add-on 0072-add111 §4) is left out in English
 *    only, of the square of «تشجير», «إزنيق» and «كوفي», with «Text in Arabic» over it; the builder draws it in a design
 *    that holds it, with its line (add-on 0072-add162 §2). Arabic and Hindi: held by every design at every size (it was
 *    left out of «تشجير»'s shamsa and «زليج» and «إزنيق» square before, and in English of «تذهيب» and «النجمة المملوكية»).
 *  - The name's «أثره في قلبك» and al-Saʿdi's and Ibn Kathir's tafsir in English (al-Saʿdi's in Hindi), left out of «زليج»
 *    square before: held now.
 *  Exactly these, so a section newly left out, or one now held, shows here. */
//  Since the rounds of add-ons 0072-add180 to 0072-add190 redrew the ten (each design's saying in three even lines
//  about 1.5 larger, its cover a block of its own, «مسلم» at 44 by add199), the seven drawn from the art hold less at the
//  least sizes, and a set none of their frames holds goes to «المخطوطة» with its line, as add162 §2, add172 §٤ and
//  decision 72 have it; the three first designs still hold every section (checked below, never listed). The list as
//  measured on 27 November (F-reg2), in e2e/cards-158-left-known.json, replaces the one of 12 November.
const KNOWN_FILE = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'cards-158-left-known.json'), 'utf8')) as { left: Record<string, string[]>; linux: { sets: Record<string, string[]> }; classic?: { sets: Record<string, { left?: string[]; whole?: string[] }> } }
// (four sets of its own on Linux, whose letters are not the Mac's to the pixel: said in the file)
const LEFT_KNOWN: Record<string, string[]> = { ...KNOWN_FILE.left, ...(process.platform === 'linux' ? KNOWN_FILE.linux.sets : {}) }
// The new «إزنيق» (iznik2, Talal 1 December) has «إزنيق الكلاسيكي»'s window point for point: it leaves out exactly what «إزنيق» does
for (const [k, v] of Object.entries(KNOWN_FILE.left)) if (/ iznik /.test(k)) LEFT_KNOWN[k.replace(' iznik ', ' iznik2 ')] = v
/** The three last resorts' known faults, each with its reason in the file (add172 §٤ step 3 vs add111, decisions 378 and
 *  385): exactly these, so one newly found, or one gone, shows. */
const CLASSIC_KNOWN = KNOWN_FILE.classic?.sets ?? {}

type Kind = 'ayah' | 'daily' | 'hadith' | 'name' | 'salaf'
const KINDS: Kind[] = ['ayah', 'daily', 'hadith', 'name', 'salaf']
const LONGEST_SALAF = salaf.cards.reduce((a, b) => (b.text.length > a.text.length ? b : a))
/** «آية اليوم» on 21 October 2026: al-Baqarah 235, the longest ayah of data/daily-ayat.json. */
const DAILY_DAY = new Date('2026-10-21T10:00:00+03:00')

type Row = Record<string, unknown> & { id: string; lang: string; hadeeth: string; hints: string[] | null }
const hadithRows = (id: string): Row[] =>
  fs
    .readFileSync(HADITH, 'utf8')
    .split('\n')
    .filter((l) => l.includes(`"${id}"`))
    .map((l) => JSON.parse(l) as Row)
    .filter((r) => String(r.id) === id)
/** A row as GET /api/hadith/:id returns it (worker/src/hadith.ts toHadith). */
const asHadith = (r: Row) => ({
  id: r.id, lang: r.lang, title: r.title, text: r.hadeeth, intro: r.hadeeth_intro, attribution: r.attribution, grade: r.grade, explanation: r.explanation,
  hints: (r.hints ?? []).filter((h) => h.trim()), words: [], reference: r.reference, categories: r.categories ?? [], class: r.class, tier: r.tier, version: r.version,
  mawquf: !!r.mawquf, url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})

async function openPanel(page: Page) {
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.getByTestId('make-cards')).toHaveCount(1, { timeout: 30_000 })
  await panel.getByTestId('make-cards').click()
}

/** The screen of each kind, its builder open. */
async function open(page: Page, kind: Kind, lang: string, id = HADITH_ID) {
  await workerRoutes(page, ['passage', 'sura'])
  if (kind === 'ayah') {
    await page.goto(`/quran/2/255?lang=${lang}&theme=light`)
    await expect(page.locator('dialog.sheet[open]').locator('[data-ayah="quran:2:255"]')).toBeVisible({ timeout: 30_000 })
    await openPanel(page)
  } else if (kind === 'daily') {
    await page.clock.setFixedTime(DAILY_DAY)
    // «آية اليوم» as the article with its zone, the expanded size's since add-on 0072-add220 §3 (helpers/yourday-open.ts)
    await expandCard(page, 'ayah')
    await page.goto(`/?lang=${lang}&theme=light`)
    const card = page.locator('article.dc-ayah-card')
    await expect(card).toBeVisible({ timeout: 30_000 })
    await expect(card.locator('[data-ayah]')).toHaveAttribute('data-ayah', 'quran:2:235')
    await card.locator('a.dc-zone').click()
    await openPanel(page)
  } else if (kind === 'hadith') {
    const rows = hadithRows(id)
    const pair = (l: string) => {
      const tr = l !== 'ar' ? rows.find((r) => r.lang === l) : undefined
      return { ar: asHadith(rows.find((r) => r.lang === 'ar')!), ...(tr ? { tr: asHadith(tr) } : {}) }
    }
    await page.route('**/api/hadith/**', (r) => {
      const u = new URL(r.request().url())
      if (u.pathname.endsWith('/quiz')) return r.fulfill({ json: { id, lang, questions: [] } })
      if (u.pathname.endsWith('/same-topic')) return r.fulfill({ json: { items: [] } })
      return r.fulfill({ json: pair(u.searchParams.get('lang') ?? 'ar') })
    })
    await page.goto(`/hadith/${id}?lang=${lang}&theme=light`)
    await expect(page.locator(`[data-hadith="${id}"]`)).toBeVisible()
    await page.getByTestId('hadith-cards').click()
  } else if (kind === 'name') {
    await namesRoute(page)
    const n = 2
    await page.clock.setFixedTime(new Date(Date.parse(`${DATA.epoch}T09:00:00Z`) + (n - 1) * 86_400_000))
    await page.goto(`/today/name/${n}?lang=${lang}&theme=light`)
    await expect(page.getByTestId('name-page')).toHaveAttribute('data-n', String(n))
    await page.getByTestId('name-cards').click()
  } else {
    const c = LONGEST_SALAF
    await page.goto(`/today/salaf/${c.n}/share?lang=${lang}&theme=light`)
    await expect(page.getByTestId('salaf-share-image')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByTestId('salaf-cards').click()
  }
  await expect(page.getByTestId('cards-sheet')).toBeVisible()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
  // The builder closed once it has made the set (window.__cardsDeck): open, it goes on drawing its own cards (the fan,
  // and each design's swatch measured in turn, add-on 0072-add253 §1.4), which would write into the same development
  // log (draw.ts __cardsLog) while the checks draw the set, and their lines would be read as the checked cards'.
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('cards-sheet')).toBeHidden()
}

/** Every problem of every card and section of the set, in the ten designs at the three sizes. */
function problemsOf(name: string, art: IllResult, classic: IllResult) {
  const problems: string[] = []
  const left: Record<string, string[]> = {}
  for (const [r, isArt] of [
    [art, true],
    [classic, false],
  ] as const)
    for (const f of r.forms) {
      const key = `${name} ${f.style} ${f.shape}`
      if (f.left?.length) left[key] = f.left
      // Add-on 0072-add162: at the least sizes (45, 34, 31 px) the art's frames held fewer texts; what one cannot hold the
      // builder draws in one of the three first designs, which leave nothing out (a part with no stop cut between
      // words, «يتبع»). Since the seven's larger text frame (add-on 0072-add163 §4) they leave out exactly LEFT_KNOWN,
      // checked whole again as before add-on 0072-add162; the three first none.
      if (!isArt && JSON.stringify(f.left ?? []) !== JSON.stringify(CLASSIC_KNOWN[key]?.left ?? [])) problems.push(`${key}: left out ${JSON.stringify(f.left ?? [])} in a design that must hold every text, known ${JSON.stringify(CLASSIC_KNOWN[key]?.left ?? [])}`)
      if (isArt && JSON.stringify(f.left ?? []) !== JSON.stringify(LEFT_KNOWN[key] ?? [])) problems.push(`${key}: left out ${JSON.stringify(f.left)}, known ${JSON.stringify(LEFT_KNOWN[key] ?? [])}`)
      for (const w of f.whole ?? []) if (isArt || !(CLASSIC_KNOWN[key]?.whole ?? []).includes(w)) problems.push(`${key}: ${w}`)
      if (!isArt) for (const w of CLASSIC_KNOWN[key]?.whole ?? []) if (!(f.whole ?? []).includes(w)) problems.push(`${key}: known «${w}» no longer found`)
      for (const c of f.cards) {
        const where = `${key} card ${c.page + 1} (${c.kind})`
        if (c.fits !== 'true') problems.push(`${where}: does not fit`)
        if (c.outside.length) problems.push(`${where}: outside ${c.outside.join('; ')}`)
        if (c.minGap !== -1 && c.minGap < (isArt ? 10 : MIN_GAP_CLASSIC)) problems.push(`${where}: lines ${c.minGap} px apart: ${c.gapAt}`)
        for (const x of c.roles) if (x.minBlur < 4.5) problems.push(`${where}: ${x.role} contrast ${x.minBlur} at ${x.worstAt}`)
        if (c.ayahPx && !(c.ayahPx > c.otherPx)) problems.push(`${where}: the ayah ${c.ayahPx} not over ${c.otherPx}`)
        for (const a of c.amiss ?? []) problems.push(`${where}: ${a}`)
      }
    }
  return { problems, left }
}

const summary: { name: string; forms: { style: string; shape: string; cards: number; lines: number; minGap: number; minContrast: number; left: string[] }[] }[] = []
const boards: { name: string; firsts: { style: string; section: string; url: string }[] }[] = []

for (const lang of LANGS)
  for (const kind of KINDS)
    test(`${kind} ${lang}: the ten designs at the three sizes, every card checked (add-on 0072-add158 §2.3)`, async ({ page }) => {
      test.skip(kind === 'hadith' && !fs.existsSync(HADITH), 'data/processed/hadith.jsonl (source (ب)) is not in this tree')
      await open(page, kind, lang)
      const name = `${kind} ${lang}`
      const art = await page.evaluate(illCheck, { styles: ART, shapes: SHAPES, full: true, firsts: !!OUT })
      const classic = await page.evaluate(illCheck, { styles: CLASSIC, shapes: SHAPES, frameOnly: true, full: true, firsts: !!OUT })
      const { problems, left } = problemsOf(name, art, classic)
      summary.push({
        name,
        forms: [...art.forms, ...classic.forms].map((f) => ({
          style: f.style, shape: f.shape, cards: f.cards.length, lines: f.cards.reduce((n, c) => n + (c.lines ?? 0), 0),
          minGap: Math.min(...f.cards.map((c) => (c.minGap === -1 ? 1e9 : c.minGap))),
          minContrast: Math.min(...f.cards.flatMap((c) => c.roles.map((x) => x.minBlur)), 1e9),
          left: left[`${name} ${f.style} ${f.shape}`] ?? [],
        })),
      })
      if (OUT) boards.push({ name, firsts: [...(art.firsts ?? []), ...(classic.firsts ?? [])] })
      test.info().annotations.push({ type: 'cards', description: String([...art.forms, ...classic.forms].reduce((n, f) => n + f.cards.length, 0)) })
      expect(problems, problems.slice(0, 40).join('\n')).toEqual([])
    })

// «ثم افحص أطول حديث في كل نمط»: the longest HadeethEnc hadith each design lays out on one post (at most 18 cards with
// the cover and the closing card, the builder's default), found by laying out the 3,571 Arabic hadiths of
// data/processed/hadith.jsonl on the post in the ten designs (README); its whole set drawn and checked as above, at the
// three sizes (a size whose set is over 20 cards is laid out and checked whole, not drawn).
const LONGEST: Record<string, string> = { manuscript: '66354', paper: '66354', geometry: '66354', tadhhib: '66167', goldleaf: '8272', tashjir: '66331', mamluk: '8345', zellige: '66350', iznik: '66309', iznik2: '66309', kufic: '66354' }
for (const style of [...CLASSIC, ...ART])
  test(`the longest hadith «${style}» lays out on one post (${LONGEST[style]}): every card checked (add-on 0072-add158 §2.3)`, async ({ page }) => {
    test.skip(!fs.existsSync(HADITH), 'data/processed/hadith.jsonl (source (ب)) is not in this tree')
    await open(page, 'hadith', 'ar', LONGEST[style])
    const classic = CLASSIC.includes(style)
    const r = await page.evaluate(illCheck, { styles: [style], shapes: SHAPES, full: true, frameOnly: classic })
    const empty: IllResult = { deck: r.deck, forms: [], board: [] }
    const { problems } = problemsOf(`longest ${LONGEST[style]}`, classic ? empty : r, classic ? r : empty)
    const post = r.forms.find((f) => f.shape === 'post')!
    // its hadith on the post's cards; in a design drawn from the art whose frame cannot hold it at the least sizes
    // (add-on 0072-add162 §1), drawn by the builder in one of the three first designs (§2)
    if (classic || !(post.left ?? []).includes('hadith')) {
      expect(post.left ?? []).not.toContain('hadith')
      expect(post.cards.filter((c) => c.kind === 'hadith').length).toBeGreaterThan(0)
    }
    expect(problems.filter((p) => !/left out/.test(p)), problems.slice(0, 40).join('\n')).toEqual([])
    test.info().annotations.push({ type: 'longest', description: r.forms.map((f) => `${f.shape}: ${f.cards.length} cards, left ${JSON.stringify(f.left)}`).join('; ') })
  })

test.afterAll(async ({ browser }) => {
  if (!OUT || !summary.length) return
  fs.mkdirSync(OUT, { recursive: true })
  // merged with what is there, by set
  const file = path.join(OUT, 'measures-158.json')
  const old: typeof summary = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : []
  for (const s of summary) {
    const i = old.findIndex((o) => o.name === s.name)
    if (i >= 0) old[i] = s
    else old.push(s)
  }
  fs.writeFileSync(file, JSON.stringify(old, null, 1))
  // A board a set: the first card of each section in the ten designs (post), a design a column.
  const ORDER = [...CLASSIC, ...ART]
  const page = await browser.newPage()
  await page.setContent('<html><body></body></html>')
  for (const b of boards) {
    fs.mkdirSync(path.join(OUT, 'firsts'), { recursive: true })
    const sections = [...new Set(b.firsts.map((f) => f.section))].slice(0, 3)
    const items = sections.flatMap((sec) => ORDER.map((style) => b.firsts.find((f) => f.style === style && f.section === sec)?.url ?? ''))
    for (const f of b.firsts) fs.writeFileSync(path.join(OUT, 'firsts', `${b.name.replace(' ', '-')}-${f.section}-${f.style}.png`), Buffer.from(f.url.split(',')[1], 'base64'))
    const png = await page.evaluate(
      async ({ items, cols, title }) => {
        const w = 180
        const h = 240
        const rows = Math.ceil(items.length / cols)
        const c = document.createElement('canvas')
        c.width = cols * (w + 12) + 12
        c.height = 60 + rows * (h + 12) + 12
        const x = c.getContext('2d')!
        x.fillStyle = '#f2ede2'
        x.fillRect(0, 0, c.width, c.height)
        x.fillStyle = '#1e2a4a'
        x.font = '600 26px "IBM Plex Sans Arabic", sans-serif'
        x.textAlign = 'center'
        x.fillText(title, c.width / 2, 40)
        for (let i = 0; i < items.length; i++) {
          if (!items[i]) continue
          const img = new Image()
          img.src = items[i]
          await img.decode()
          // right to left: the first design at the right
          const col = cols - 1 - (i % cols)
          const X = 12 + col * (w + 12)
          const Y = 60 + Math.floor(i / cols) * (h + 12)
          const f = Math.min(w / img.width, h / img.height)
          x.drawImage(img, X + (w - img.width * f) / 2, Y + (h - img.height * f) / 2, img.width * f, img.height * f)
        }
        return c.toDataURL('image/png').split(',')[1]
      },
      { items, cols: ORDER.length, title: b.name },
    )
    fs.writeFileSync(path.join(OUT, `board-${b.name.replace(' ', '-')}.png`), Buffer.from(png, 'base64'))
  }
  await page.close()
})
