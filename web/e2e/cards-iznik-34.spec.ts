import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { DATA, namesRoute } from './names-stub'
import { illCheck, type IllResult } from './cards-ill-check'
import { workerRoutes } from './helpers/worker-data'

// Talal, 1 December 10:28 and 15:32 (relay/w1/go.md): «إزنيق» bettered, its old frame kept as «إزنيق الكلاسيكي». «إزنيق» (iznik2,
// web/src/v2/cards/designs-r7.ts iznikFrame) beside «إزنيق الكلاسيكي» (iznik, as it was):
//   frames  each design's cover and text card grounds at the post, the story and the square, with no text: the text
//           card's window is the old one point for point (the same outline), and inside it, round every text frame
//           (the body, the crown's and the foot's slots) and 20 px past it, nothing but the cobalt field: no ornament
//           touches or lies under a text;
//   sets    an ayah (Ayat al-Kursi), a hadith (HadeethEnc 4560) and a name (the name of the day, 2) in ar, en and ur,
//           each set measured in both designs at the three sizes by e2e/cards-ill-check.ts (contrast after smoothing
//           ≥ 4.5, lines 10 px apart, every line inside its frame, every card fitting); the new design's counts no more
//           than the old one's.
// IZNIK_SHOTS=<dir>: the grounds, the boards' cards (the cover and the first text card) and the measures as JSON.
//   BASE_URL=http://localhost:5230 npx playwright test e2e/cards-iznik-34.spec.ts --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'drawn on the phone project like the builder')
test.describe.configure({ timeout: 900_000 })
const OUT = process.env.IZNIK_SHOTS ?? ''
const STYLES = (process.env.IZNIK_STYLES ? process.env.IZNIK_STYLES.split(',') : ['iznik', 'iznik2']) as ('iznik' | 'iznik2')[]
const SHAPES = ['post', 'story', 'square'] as const
const save = (name: string, url: string) => {
  if (!OUT) return
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(',')[1], 'base64'))
}

test('the grounds: the same window, and only the cobalt field round every text frame', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  const r = await page.evaluate(async (arg) => {
    const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
    const draw = await load('/src/v2/cards/draw.ts')
    const model = await load('/src/v2/cards/model.ts')
    const out: { style: string; shape: string; kind: string; url: string; crop?: string; same?: boolean; stray?: number; field?: number }[] = []
    const COBALT = [0x0b, 0x28, 0x5c]
    for (const style of arg.styles)
      for (const shape of arg.shapes) {
        const { w: W, h: H } = model.SIZES[shape]
        for (const kind of ['cover', 'text']) {
          const c = document.createElement('canvas')
          c.width = W
          c.height = H
          const x = c.getContext('2d', { willReadFrequently: true })!
          const shp = kind === 'cover' ? draw.illShape(style, shape, W, H) : draw.textShape(style, shape, W, H)
          shp.draw(x, W, H, null, null)
          const row: (typeof out)[number] = { style, shape, kind, url: '' }
          if (kind === 'text') {
            const old = draw.textShape('iznik', shape, W, H)
            row.same = JSON.stringify(old.window) === JSON.stringify(shp.window) && JSON.stringify(old.body) === JSON.stringify(shp.body)
            // every text frame and 20 px round it: the cobalt field alone
            const d = x.getImageData(0, 0, W, H).data
            let stray = 0
            let field = 0
            const rects = [shp.body, ...[shp.crown, shp.foot].map((s: { cx: number; y0: number; y1: number; w: number }) => ({ x0: s.cx - s.w / 2, x1: s.cx + s.w / 2, top: s.y0, bottom: s.y1 }))]
            for (const b of rects)
              for (let yy = Math.max(0, Math.floor(b.top - 20)); yy < Math.min(H, Math.ceil(b.bottom + 20)); yy++)
                for (let xx = Math.max(0, Math.floor(b.x0 - 20)); xx < Math.min(W, Math.ceil(b.x1 + 20)); xx++) {
                  const i = (yy * W + xx) * 4
                  field++
                  if (Math.abs(d[i] - COBALT[0]) + Math.abs(d[i + 1] - COBALT[1]) + Math.abs(d[i + 2] - COBALT[2]) > 3) stray++
                }
            row.stray = stray
            row.field = field
          }
          row.url = c.toDataURL('image/png')
          // the top left corner at full size, for a close look
          const k = document.createElement('canvas')
          k.width = 560
          k.height = 520
          k.getContext('2d')!.drawImage(c, 0, 0)
          row.crop = k.toDataURL('image/png')
          out.push(row)
        }
      }
    return out
  }, { styles: [...STYLES], shapes: [...SHAPES] })
  for (const x of r) {
    save(`ground-${x.style}-${x.shape}-${x.kind}.png`, x.url)
    save(`corner-${x.style}-${x.shape}-${x.kind}.png`, x.crop!)
  }
  if (OUT) fs.writeFileSync(path.join(OUT, 'grounds.json'), JSON.stringify(r.map(({ url, crop, ...x }) => x), null, 1))
  for (const x of r.filter((x) => x.kind === 'text')) {
    expect(x.same, `${x.style} ${x.shape}: the window is the old one`).toBe(true)
    expect(x.stray, `${x.style} ${x.shape}: ${x.stray} of ${x.field} px round the text frames not the cobalt field`).toBe(0)
  }
})

type SetDef = { name: string; open: (page: Page, lang: string) => Promise<void> }
const SETS: SetDef[] = [
  {
    name: 'ayah',
    open: async (page, lang) => {
      await page.goto(`/quran/2/255?lang=${lang}&theme=light`)
      const panel = page.locator('dialog.sheet[open]')
      await expect(panel.locator('[data-ayah="quran:2:255"]')).toBeVisible()
      await panel.getByTestId('make-cards').click()
    },
  },
  {
    name: 'hadith',
    open: async (page, lang) => {
      await page.goto(`/hadith/4560?lang=${lang}&theme=light`)
      await expect(page.locator('[data-hadith="4560"]')).toBeVisible()
      await page.getByTestId('hadith-cards').click()
    },
  },
  {
    name: 'name',
    open: async (page, lang) => {
      await namesRoute(page)
      await page.clock.setFixedTime(new Date(Date.parse(`${DATA.epoch}T09:00:00Z`) + 86_400_000))
      await page.goto(`/today/name/2?lang=${lang}&theme=light`)
      await expect(page.getByTestId('name-page')).toHaveAttribute('data-n', '2')
      await page.getByTestId('name-cards').click()
    },
  },
]
const measures: Record<string, unknown>[] = []

for (const lang of ['ar', 'en', 'ur'] as const)
  for (const set of SETS)
    test(`${set.name} in ${lang}: both designs measured at the three sizes, the new one's counts no more than the old one's`, async ({ page }) => {
      await workerRoutes(page, ['passage', 'sura', 'hadith'])
      await set.open(page, lang)
      await expect(page.getByTestId('cards-sheet')).toBeVisible()
      await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('cards-sheet')).toBeHidden()
      const r: IllResult = await page.evaluate(illCheck, { styles: [...STYLES], shapes: [...SHAPES], board: STYLES.flatMap((style) => SHAPES.map((shape) => ({ style, shape, pages: [0, 1] }))) })
      for (const b of r.board) save(`${set.name}-${lang}-${b.shape}-${b.style}-${b.page === 0 ? 'cover' : 'text'}.png`, b.url)
      const count = (style: string) => {
        const n = { cards: 0, unfit: 0, lowContrast: 0, closeLines: 0, outside: 0, minContrast: 1e9 }
        for (const f of r.forms.filter((f) => f.style === style))
          for (const c of f.cards) {
            n.cards++
            if (c.fits !== 'true') n.unfit++
            if (c.roles.some((x) => x.minBlur < 4.5)) n.lowContrast++
            if (c.minGap !== -1 && c.minGap < 10) n.closeLines++
            if (c.outside.length) n.outside++
            for (const x of c.roles) n.minContrast = Math.min(n.minContrast, x.minBlur)
          }
        return n
      }
      const old = count('iznik')
      const neu = count('iznik2')
      measures.push({ set: set.name, lang, iznik: old, iznik2: neu })
      if (OUT) fs.writeFileSync(path.join(OUT, `measure-${set.name}-${lang}.json`), JSON.stringify({ iznik: old, iznik2: neu, forms: r.forms }, null, 1))
      for (const k of ['unfit', 'lowContrast', 'closeLines', 'outside'] as const) expect(neu[k], `${set.name} ${lang} ${k}`).toBeLessThanOrEqual(old[k])
      expect(neu.cards).toBe(old.cards)
    })

// IZNIK_BOARD=<png>: Talal's before/after board, the ayah's set in Arabic (Ayat al-Kursi): each size a row, «إزنيق» as
// it was, now «إزنيق الكلاسيكي» (its cover and first text card), on the right, the new «إزنيق» on the left.
test('the before/after board', async ({ page }) => {
  test.skip(!process.env.IZNIK_BOARD, 'IZNIK_BOARD names the board')
  await workerRoutes(page, ['passage', 'sura', 'hadith'])
  await SETS[0].open(page, 'ar')
  await expect(page.getByTestId('cards-preview')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('cards-sheet')).toBeHidden()
  const r: IllResult = await page.evaluate(illCheck, { styles: ['iznik', 'iznik2'], shapes: [...SHAPES], board: ['iznik', 'iznik2'].flatMap((style) => SHAPES.map((shape) => ({ style, shape, pages: [0, 1] }))) })
  const url = await page.evaluate(async (board) => {
    const img = async (u: string) => {
      const i = new Image()
      i.src = u
      await i.decode()
      return i
    }
    const ROW = 560
    const GAP = 24
    const HEAD = 70
    const rows = ['post', 'story', 'square']
    const widthOf = (shape: string) => (shape === 'post' ? (ROW * 3) / 4 : shape === 'story' ? (ROW * 9) / 16 : ROW)
    const W = Math.max(...rows.map((s) => 4 * widthOf(s) + 5 * GAP + 80)) + 200
    const H = HEAD + rows.length * (ROW + GAP + 50) + GAP
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const x = c.getContext('2d')!
    x.fillStyle = '#f4f1ea'
    x.fillRect(0, 0, W, H)
    x.fillStyle = '#1b1d22'
    x.textAlign = 'center'
    x.direction = 'rtl'
    x.font = '600 34px "IBM Plex Sans Arabic", sans-serif'
    const mid = W / 2
    x.fillText('بعد: «إزنيق» الجديد (إطار كامل)', mid / 2 + 40, 48)
    x.fillText('قبل: «إزنيق الكلاسيكي» (يبقى خيارًا)', mid + mid / 2 - 40, 48)
    let y = HEAD
    const NAMES: Record<string, string> = { post: 'منشور ٣:٤', story: 'قصة', square: 'مربع' }
    for (const shape of rows) {
      const w = widthOf(shape)
      x.font = '500 28px "IBM Plex Sans Arabic", sans-serif'
      x.fillStyle = '#3b3f48'
      x.fillText(NAMES[shape], mid, y + 34)
      y += 50
      const put = async (style: string, page: number, cx: number) => {
        const b = board.find((q) => q.style === style && q.shape === shape && q.page === page)
        if (b) x.drawImage(await img(b.url), cx, y, w, ROW)
      }
      // new on the left, old on the right (read from the right: before, then after)
      const left = mid - 40 - 2 * w - GAP
      await put('iznik2', 0, left)
      await put('iznik2', 1, left + w + GAP)
      await put('iznik', 0, mid + 40)
      await put('iznik', 1, mid + 40 + w + GAP)
      x.fillStyle = '#c9c2b3'
      x.fillRect(mid - 1, y, 2, ROW)
      y += ROW + GAP
    }
    return c.toDataURL('image/png')
  }, r.board)
  fs.mkdirSync(path.dirname(process.env.IZNIK_BOARD!), { recursive: true })
  fs.writeFileSync(process.env.IZNIK_BOARD!, Buffer.from(url.split(',')[1], 'base64'))
})
