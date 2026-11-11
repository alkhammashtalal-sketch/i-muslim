import { expect, test, type Page } from '@playwright/test'

// Add-on 0072-add115 in the cards' builder and drawing:
//   §1 at most 20 cards a set: a section that alone takes more than one post is not chosen, its checkbox off, its line
//      with its count; a choice over 20 shows the alert with a button back to the sections one post holds; nothing of
//      a text is cut to fit (the matn stays whole: v2-0072-cards-final.spec.ts);
//   §2 one size for every card of a section, the smallest any of them needs; a text drawn larger than its base only in
//      a section of one card;
//   §3 Urdu: a translation's «[1]» marks with its footnotes in a section of their own right after the ayah's; the Urdu text drawn larger, its
//      letters' body at least the English x-height.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-add115 --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the builder is checked on the phone')
test.describe.configure({ timeout: 600_000 })

const KURSI_PANEL = '/quran/2/255'

async function openBuilder(page: Page, path: string) {
  await page.goto(path)
  const panel = page.locator('dialog.sheet[open]')
  await expect(panel.getByTestId('make-cards')).toBeVisible()
  await panel.getByTestId('make-cards').click()
  const sheet = page.getByTestId('cards-sheet')
  await expect(sheet).toBeVisible()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  return sheet
}

// Add-on 0072-add162 §2 replaced §1 (a section over one post not chosen; a choice over 20 back to one post): no limit,
// every section kept, the set made as posts of 20 at most, each its cover and closing card, and the buttons never wait.
test('§1 (add-on 0072-add162 §2) al-Saʿdi on Ayat al-Dayn kept with the rest: posts of 20, «احفظ الكل» ready', async ({ page }) => {
  const sheet = await openBuilder(page, '/quran/2/282?lang=ar&theme=light')
  const saadi = sheet.locator('.cd-row[data-section="saadi"]')
  await expect(saadi.locator('input')).toBeEnabled()
  await expect(saadi.locator('input')).toBeChecked()
  const n = Number(await page.getByTestId('cards-preview').getAttribute('data-count'))
  expect(n).toBeGreaterThan(20)
  const posts = page.getByTestId('cards-post')
  expect(await posts.count()).toBeGreaterThan(1)
  await expect(posts.nth(1)).toHaveText(/^المنشور ٢ \(٢١–/)
  await expect(page.getByTestId('cards-save')).toBeEnabled()
  await expect(page.getByTestId('cards-share')).toBeEnabled()
  // the story: one run, no posts
  await sheet.getByRole('tab', { name: 'قصة إنستغرام', exact: true }).click()
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-shape', 'story')
  await expect(page.getByTestId('cards-posts')).toHaveCount(0)
})

test('§2 one size a section: Ayat al-Kursi’s cards and al-Saʿdi’s at one size in the ten designs; al-Ikhlas alone grows', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  const r = await page.evaluate(async () => {
    const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
    const draw = await load('/src/v2/cards/draw.ts')
    const decks = await load('/src/v2/cards/decks.ts')
    const model = await load('/src/v2/cards/model.ts')
    const g = globalThis as unknown as { __cardsLog?: { role: string; font: string; px: number }[][] }
    const kursi = decks.ayahDeck(await (await fetch('/api/passage/quran%3A2%3A255')).json(), 'ar')
    const ikhlas = decks.ayahDeck(await (await fetch('/api/passage/quran%3A112%3A1')).json(), 'ar')
    await draw.loadFonts(kursi)
    await draw.loadFonts(ikhlas)
    const out: { form: string; sizes: Record<string, string[]>; scales: Record<string, string[]>; ikhlas: number }[] = []
    for (const style of model.STYLES) {
      const sections = kursi.sections.filter((s: { id: string }) => s.id === 'ayah' || s.id === 'saadi')
      const pages = draw.layoutFor(kursi, 'post', sections, style)
      g.__cardsLog = []
      const cs: HTMLCanvasElement[] = await draw.drawCards({ deck: kursi, shape: 'post', style, pages, corner: '{i} من {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 1)
      const sizes: Record<string, string[]> = {}
      const scales: Record<string, string[]> = {}
      pages.forEach((p: { kind: string; section?: { id: string } }, k: number) => {
        if (p.kind !== 'body') return
        const id = p.section!.id
        // the size of the section's own text on the card: the Hafs lines (the ayah), the Amiri lines (the tafsir)
        const px = g.__cardsLog![k].filter((e) => (id === 'ayah' ? /Cards Hafs/ : /Amiri/).test(e.font)).map((e) => e.px)
        ;(sizes[id] ??= []).push([...new Set(px)].join('/'))
        ;(scales[id] ??= []).push(cs[k].dataset.scale ?? '')
      })
      // al-Ikhlas 1, a section of one card: as large as the frame holds in the designs drawn from the art
      const ip = draw.layoutFor(ikhlas, 'post', ikhlas.sections.filter((s: { id: string }) => s.id === 'ayah'), style)
      g.__cardsLog = []
      await draw.drawCards({ deck: ikhlas, shape: 'post', style, pages: ip, corner: '{i} من {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 1)
      const i = ip.findIndex((p: { kind: string }) => p.kind === 'body')
      const ikhlasPx = Math.max(...g.__cardsLog[i].filter((e) => /Cards Hafs/.test(e.font)).map((e) => e.px))
      g.__cardsLog = undefined
      out.push({ form: style, sizes, scales, ikhlas: ikhlasPx })
    }
    return out
  })
  for (const f of r) {
    for (const [id, list] of Object.entries(f.sizes)) {
      expect(new Set(list).size, `${f.form} ${id}: ${list.join(' ')}`).toBe(1)
      expect(new Set(f.scales[id]).size, `${f.form} ${id} scales: ${f.scales[id].join(' ')}`).toBe(1)
    }
    // the cut Kursi's cards at one size; in a design drawn from the art the short ayah alone is larger than they are
    // (the seven drawn from the art grow a short ayah alone; the ten of ./styles draw it at its size, add-on 0072-add163 §٤)
    if (['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'].includes(f.form)) expect(f.ikhlas, f.form).toBeGreaterThan(Number(f.sizes.ayah[0].split('/')[0]))
  }
  test.info().annotations.push({ type: 'sizes', description: JSON.stringify(r) })
})

test('§3 Urdu: the footnotes of the translation on a card after the ayah, and its letters as large as English', async ({ page }) => {
  await page.goto(`${KURSI_PANEL}?lang=ur&theme=light`)
  const r = await page.evaluate(async () => {
    const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
    const draw = await load('/src/v2/cards/draw.ts')
    const decks = await load('/src/v2/cards/decks.ts')
    const g = globalThis as unknown as { __cardsLog?: { role: string; text: string; font: string; px: number }[][] }
    const p = await (await fetch('/api/passage/quran%3A2%3A255?ml=ur')).json()
    const ur = decks.ayahDeck(p, 'ur')
    const en = decks.ayahDeck(await (await fetch('/api/passage/quran%3A2%3A255?ml=en')).json(), 'en')
    await draw.loadFonts(ur)
    await draw.loadFonts(en)
    const ids = ur.sections.map((s: { id: string }) => s.id)
    const blocks = [...ur.sections[0].blocks, ...(ur.sections.find((s: { id: string }) => s.id === 'footnotes')?.blocks ?? [])]
    const out: { style: string; notes: boolean; urPx: number; enPx: number; body: number; xh: number }[] = []
    // a design drawn from the art: «كوفي» (add-on 0072-add162 §1: at the least sizes «إزنيق»'s frame no longer holds
    // the Urdu footnotes, and the builder draws them in «المخطوطة»)
    for (const style of ['manuscript', 'kufic']) {
      const pick = (deck: any) => deck.sections.filter((s: { id: string }) => s.id === 'ayah' || s.id === 'footnotes')
      const run = async (deck: any) => {
        const pages = draw.layoutFor(deck, 'post', pick(deck), style)
        g.__cardsLog = []
        await draw.drawCards({ deck, shape: 'post', style, pages, corner: '{i} / {n}', appName: 'Muslim', storeLine: 'x', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 1)
        const log = g.__cardsLog.flat()
        g.__cardsLog = undefined
        return log
      }
      const lu = await run(ur)
      const le = await run(en)
      // the meaning's lines: the Urdu letters (U+0600–U+06FF) not in the Hafs face; the English Latin lines
      const urPx = Math.min(...lu.filter((e) => !/Cards Hafs/.test(e.font) && /[؀-ۿ]/.test(e.text) && e.text.length > 30).map((e) => e.px))
      const enPx = Math.min(...le.filter((e) => /^[\x20-\x7e’‘“”—–]+$/.test(e.text) && e.text.length > 30).map((e) => e.px))
      const c = document.createElement('canvas').getContext('2d')!
      const UI = '"Noto Sans Bengali", "Noto Sans Devanagari", "IBM Plex Sans Arabic", system-ui, sans-serif'
      c.font = `400 ${urPx}px ${UI}`
      const body = c.measureText('سسس ممم').actualBoundingBoxAscent
      c.font = `400 ${enPx}px ${UI}`
      const xh = c.measureText('xxxx').actualBoundingBoxAscent
      out.push({ style, notes: lu.some((e) => e.text.startsWith('[1]')), urPx, enPx, body, xh })
    }
    return { ids, kinds: blocks.map((b: { kind: string }) => b.kind), notes: blocks[1]?.text?.slice(0, 3), markKept: /\[1\]/.test(blocks[0].meaning.text), out }
  })
  expect(r.ids.slice(0, 2)).toEqual(['ayah', 'footnotes'])
  expect(r.kinds).toEqual(['ayah', 'quote'])
  expect(r.notes).toBe('[1]')
  expect(r.markKept).toBe(true)
  for (const x of r.out) {
    expect(x.notes, x.style).toBe(true)
    expect(x.urPx, x.style).toBeGreaterThan(x.enPx)
    expect(x.body, `${x.style}: the Urdu body ${x.body} against the English x-height ${x.xh}`).toBeGreaterThanOrEqual(x.xh - 0.5)
  }
})
