import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'

// The Beautiful Names' full explanation outside Arabic (add-on 0072-add178 §3.4; decisions 145 and 148 of 1.3) at 390 px,
// on the name's page, in English, Turkish and French (left to right) and Urdu (right to left, no reviewed file: the
// Arabic alone, as before):
//   - under each Arabic item of the quoted readings (a scholar's words, a plain sentence, its basis), its translation from
//     data/names-sharh/<lang>.json, in the language's tag and direction;
//   - «ترجمة آلية» on each, at AA contrast (4.5) on its pixels;
//   - each quote between « »: a human one with its translator, a kept Arabic one with lang="ar" and, beside a kept hadith
//     run, HadeethEnc's English labelled (decision 135 (ب));
//   - the line of the scholar's and the book's names in the language;
//   - nothing overlaps, no two lines touch, no sideways scroll, no page error.
// The quoted readings are this branch's data/names-quoted.json (the item positions the sharh file keys by), the rest of the
// card from the server under test:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5231 --strictPort --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:5231 npx playwright test e2e/names-sharh-1.3.spec.ts --project=mobile
// SHOTS=<dir> writes each screen checked.
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'the mobile project: 390 px')
test.skip(!process.env.BASE_URL || /\/\/i-muslim\.alkhammashtalal/.test(process.env.BASE_URL ?? ''), 'previews and next only, never the live link')

const ROOT = path.resolve(import.meta.dirname, '../..')
type Q = { kind: 'human' | 'arabic'; text: string; source: string; translator?: string; en?: { text: string; source: string } }
type Unit = { tr: string; quotes?: Q[] }
type Item = Unit & { basis?: Unit }
type Sharh = { lang: string; tag: string; sources: Record<string, string>; names: Record<string, { items: Record<string, Item> }> }
type QItem = { kind: string; quotes?: { author?: string; by?: string; book?: string }[] }
const QUOTED = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-quoted.json'), 'utf8')).entries as Record<string, Record<'meaning' | 'easy' | 'deep', QItem[]>>
const SHARH = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/names-sharh/${l}.json`), 'utf8')) as Sharh
const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false })
}

const luminance = ([r, g, b]: number[]) => {
  const c = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b)
}
/** The mark's text against the ground under it, on the screen's pixels (as e2e/names-i18n-1.3.spec.ts measures it). */
async function markContrast(page: Page, mark: Locator) {
  await mark.scrollIntoViewIfNeeded()
  const ink = await mark.evaluate((el) => getComputedStyle(el).color)
  const rgb = ink.match(/[\d.]+/g)!.slice(0, 3).map(Number)
  const box = (await mark.boundingBox())!
  await mark.evaluate((el) => {
    ;(el as HTMLElement).style.setProperty('color', 'transparent', 'important')
    ;(el as HTMLElement).style.setProperty('border-color', 'transparent', 'important')
  })
  const png = await page.screenshot({ clip: box, animations: 'disabled' })
  await mark.evaluate((el) => {
    ;(el as HTMLElement).style.removeProperty('color')
    ;(el as HTMLElement).style.removeProperty('border-color')
  })
  const px = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const x = c.getContext('2d')!
    x.drawImage(img, 0, 0)
    const d = x.getImageData(0, 0, c.width, c.height).data
    const out: number[][] = []
    for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]])
    return out
  }, png.toString('base64'))
  const L = px.map(luminance).sort((a, b) => a - b)
  const inkL = luminance(rgb)
  const ground = inkL > L[Math.floor(L.length / 2)] ? L[Math.floor(L.length * 0.95)] : L[Math.floor(L.length * 0.05)]
  return (Math.max(inkL, ground) + 0.05) / (Math.min(inkL, ground) + 0.05)
}

/** Each element: inside the viewport's width, no two of its text lines touching, and under the element before it. */
async function layout(page: Page, sel: string) {
  return page.evaluate((sel) => {
    const lines = (el: Element) => {
      const rg = document.createRange()
      rg.selectNodeContents(el)
      const out: { top: number; bottom: number }[] = []
      for (const q of [...rg.getClientRects()].filter((x) => x.width > 0.5 && x.height > 0.5).sort((a, b) => a.top - b.top)) {
        const last = out[out.length - 1]
        if (last && q.top < last.bottom - Math.min(q.height, last.bottom - last.top) / 2) last.bottom = Math.max(last.bottom, q.bottom)
        else out.push({ top: q.top, bottom: q.bottom })
      }
      return out.slice(1).filter((l, i) => l.top < out[i].bottom - 0.5).length
    }
    return [...document.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect()
      const prev = el.previousElementSibling
      const p = prev?.getBoundingClientRect()
      return { cls: (el as HTMLElement).className, prevCls: prev ? (prev as HTMLElement).className : '', top: r.top, left: r.left, right: r.right, vw: innerWidth, prevBottom: p?.bottom ?? -Infinity, touch: lines(el), prevTouch: prev ? lines(prev) : 0 }
    })
  }, sel)
}

/** The sharh blocks the screen should show for card n, in order: [part.i, which unit]. */
function expected(f: Sharh, n: number) {
  const out: { key: string; unit: Unit; q?: { author?: string; by?: string; book?: string } }[] = []
  const q = QUOTED[String(n)]
  for (const part of ['meaning', 'easy', 'deep'] as const)
    for (const [i, it] of (q[part] ?? []).entries()) {
      const s = f.names[String(n)]?.items[`${part}.${i}`]
      if (!s || !s.tr.trim()) continue
      if (it.kind === 'quote') out.push({ key: `${part}.${i}`, unit: s, q: it.quotes?.[0] })
      else if (it.kind === 'simple') {
        out.push({ key: `${part}.${i}`, unit: s })
        if (s.basis && it.quotes?.length) out.push({ key: `${part}.${i}.basis`, unit: s.basis, q: it.quotes[0] })
      }
    }
  return out
}

async function openName(page: Page, n: number, lang: string, errors: string[]) {
  page.on('pageerror', (e) => errors.push(String(e)))
  await namesRoute(page)
  // this branch's quoted readings, so the positions are the ones the sharh file keys by
  await page.route(`**/api/names/entry/${n}`, async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    const { name: _name, ...q } = QUOTED[String(n)] as unknown as Record<string, unknown>
    body.quoted = q
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  })
  await page.goto(`/today/name/${n}?lang=${lang}&theme=light`)
  const p = page.getByTestId('name-page')
  await expect(p).toHaveAttribute('data-n', String(n))
  await expect(p.getByTestId('name-quoted-meaning').first()).toBeVisible()
  return p
}

// en: card 99 (human ayah and hadith quotes, four bases); tr: card 86 and fr: card 85 (kept Arabic runs with
// HadeethEnc's English beside them, and human quotes).
// fr 33: deep.3 quotes QuranEnc's French of 36:82, which has « Sois ! » inside its own « » (the quote found by its words).
for (const [lang, n] of [['en', 99], ['tr', 86], ['fr', 85], ['fr', 33]] as const)
  test(`${lang} at 390: the explanation under each Arabic item of card ${n}, marked, its quotes and sources`, async ({ page }) => {
    const errors: string[] = []
    const f = SHARH(lang)
    const p = await openName(page, n, lang, errors)
    const want = expected(f, n)
    const blocks = p.getByTestId('name-sharh')
    await expect(blocks).toHaveCount(want.length)
    expect(want.length).toBeGreaterThan(3)
    let human = 0
    let arabic = 0
    let english = 0
    for (const [k, w] of want.entries()) {
      const b = blocks.nth(k)
      await expect(b, w.key).toHaveAttribute('lang', f.tag)
      await expect(b).toHaveAttribute('dir', 'ltr')
      // a unit carried from a human translation (IslamHouse's «القواعد المثلى», add-on 0072-add232 §3) is marked human, not
      // machine; every other unit «ترجمة آلية»
      const isHuman = !!(w.unit as { human?: boolean }).human
      if (isHuman) await expect(b).toHaveAttribute('data-human', 'true')
      else await expect(b).toHaveAttribute('data-machine', 'true')
      // the words around the quotes are the file's, and each quote stands between « »
      const around = (w.unit.quotes ?? []).reduce((t, x) => t.split(`«${x.text}»`).join('\u0000'), w.unit.tr)
      for (const piece of around.split('\u0000').map((s) => s.trim()).filter((s) => s.length > 3)) await expect(b.locator('.nc-tr-text')).toContainText(piece)
      await expect(b.getByTestId('m2-mark')).toHaveCount(isHuman ? 0 : 1)
      const hs = b.getByTestId('name-sharh-human')
      const as = b.locator('.nc-tr-ar')
      const quotes = w.unit.quotes ?? []
      const inText = quotes.filter((x) => w.unit.tr.includes(`«${x.text}»`))
      await expect(hs).toHaveCount(inText.filter((x) => x.kind === 'human').length)
      await expect(as).toHaveCount(inText.filter((x) => x.kind === 'arabic').length)
      for (const [j, x] of inText.filter((x) => x.kind === 'human').entries()) {
        const h = hs.nth(j)
        expect(await h.evaluate((el) => el.firstChild?.textContent)).toBe('«')
        await expect(h).toContainText(`«${x.text}»`)
        if (x.translator) await expect(h.locator('.nc-tr-by')).toContainText(x.translator)
        human++
      }
      for (const [j, x] of inText.filter((x) => x.kind === 'arabic').entries()) {
        const a = as.nth(j)
        await expect(a).toHaveAttribute('lang', 'ar')
        await expect(a).toHaveAttribute('dir', 'rtl')
        await expect(a).toHaveText(`«${x.text}»`)
        // HadeethEnc's English right after the Arabic run, outside it (inside, it was laid out right to left)
        const e = a.locator('xpath=following-sibling::span[1][@data-testid="name-sharh-en"]')
        await expect(e).toHaveCount(x.en ? 1 : 0)
        if (x.en) {
          await expect(e).toHaveAttribute('lang', 'en')
          await expect(e).toHaveAttribute('dir', 'ltr')
          await expect(e).toContainText(`«${x.en.text}»`)
          await expect(e.locator('small')).toContainText('HadeethEnc')
          // its first word is drawn after the Arabic in the left-to-right line, not before it
          const order = await e.evaluate((el) => {
            // the Arabic run's last line (it may wrap), and the English's first letter
            const rs = [...el.previousElementSibling!.getClientRects()]
            const ar = rs[rs.length - 1]
            const rg = document.createRange()
            // «, then the English words: the first word's first letter
            const t = el.childNodes[1]
            rg.setStart(t, 0)
            rg.setEnd(t, 1)
            const first = rg.getClientRects()[0]
            return { firstLeft: first.left, firstTop: first.top, arRight: ar.right, arBottom: ar.bottom }
          })
          expect(order.firstTop >= order.arBottom - 2 || order.firstLeft >= order.arRight - 1, `the English after the Arabic ${JSON.stringify(order)}`).toBe(true)
          english++
        }
        arabic++
      }
      // the scholar's and the book's names in the language
      const src = [f.sources[w.q?.author ?? ''] ?? f.sources[w.q?.by ?? ''], f.sources[w.q?.book ?? '']].filter(Boolean).join(' · ')
      if (src) await expect(b.getByTestId('name-sharh-src')).toHaveText(src)
      else await expect(b.getByTestId('name-sharh-src')).toHaveCount(0)
    }
    expect(human).toBeGreaterThan(0)
    // the cards chosen for their kept Arabic runs
    if (n === 86 || n === 85) expect(english).toBeGreaterThan(0)
    if (n === 86 || n === 85) expect(arabic).toBeGreaterThan(0)
    // the mark at AA: the first, one in the middle and the last
    for (const k of [0, Math.floor(want.length / 2), want.length - 1]) {
      const c = await markContrast(page, blocks.nth(k).getByTestId('m2-mark'))
      expect(c, `«ترجمة آلية» in ${lang}, block ${k}`).toBeGreaterThanOrEqual(4.5)
    }
    // each block right under its Arabic (a scholar's words or the plain sentence), apart, no lines touching
    const got = await layout(page, '[data-testid="name-sharh"]')
    for (const g of got) {
      expect(g.prevCls, 'under its Arabic').toMatch(/nc-quote|nc-simple-text/)
      expect(g.touch, `lines touching in ${g.cls}`).toBe(0)
      expect(g.prevTouch, `lines touching in ${g.prevCls}`).toBe(0)
      expect(g.top, `${g.cls} under ${g.prevCls}`).toBeGreaterThanOrEqual(g.prevBottom - 0.5)
      expect(g.left).toBeGreaterThanOrEqual(-0.5)
      expect(g.right).toBeLessThanOrEqual(g.vw + 0.5)
    }
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
    expect(sw).toBeLessThanOrEqual(iw)
    expect(errors).toEqual([])
    await blocks.first().scrollIntoViewIfNeeded()
    await shot(page, `name-${n}-${lang}-first`)
    const firstAr = p.locator('.nc-tr-ar').first()
    if (await firstAr.count()) {
      await firstAr.scrollIntoViewIfNeeded()
      await shot(page, `name-${n}-${lang}-arabic-quote`)
    }
    await blocks.nth(want.length - 1).scrollIntoViewIfNeeded()
    await shot(page, `name-${n}-${lang}-last`)
  })

// Urdu has its reviewed file since d1b0aeeff (the names sharh review), and every served language has one now: the
// right-to-left page with no file of its own is Arabic's, where the scholars' words stand alone.
test('ar at 390 (right to left, no reviewed file): the Arabic alone as before, nothing broken', async ({ page }) => {
  const errors: string[] = []
  expect(fs.existsSync(path.join(ROOT, 'data/names-sharh/ar.json'))).toBe(false)
  const p = await openName(page, 99, 'ar', errors)
  await expect(p.getByTestId('name-sharh')).toHaveCount(0)
  await expect(p.locator('.nc-quote').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl')
  const got = await layout(page, '.nc-quote, .nc-simple-text')
  expect(got.length).toBeGreaterThan(3)
  for (const g of got) {
    expect(g.touch, `lines touching in ${g.cls}`).toBe(0)
    expect(g.left).toBeGreaterThanOrEqual(-0.5)
    expect(g.right).toBeLessThanOrEqual(g.vw + 0.5)
  }
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  expect(sw).toBeLessThanOrEqual(iw)
  expect(errors).toEqual([])
  await p.getByTestId('name-quoted-meaning').first().scrollIntoViewIfNeeded()
  await shot(page, 'name-99-ar')
})
