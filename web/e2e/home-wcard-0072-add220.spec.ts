import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { namesRoute } from './names-stub'
import { narratorLine, takhrijSaid } from '../../worker/src/qudsi-text'
import { pinLook } from './helpers/look'

// «السماء», the default this spec was written for (add-on 0072-add220 §4): under «السماء في المحراب» (add255 §2) the cards
// stand in the mihrab's frames with their own headers, held by e2e/home-mihrab-0072-add255.spec.ts (text in frame),
// e2e/touch-44-0072-add252.spec.ts (44 pt hit areas) and e2e/a11y-1.3.spec.ts
test.beforeEach(({ page }) => pinLook(page, 'sky'))

// «يومك»'s cards from the widget's pieces (add-on 0072-add220 §3, add-on 0072-add223, add-on 0072-add225) and the
// bottom bar's one-line labels (add-on 0072-add226 §2), on a preview at the phone's width:
//   each card folded and open (اسم الله لليوم، الحديث القدسي لليوم، آية اليوم، حديث اليوم، من أقوال السلف), the four
//   circles, «مسار البداية» and the prayer card, in Arabic, English and Urdu (an RTL language), at the default text size
//   and the largest (200 %);
//   the gates: no text clipped (a text box wider than its own box, or running past its card), every button 44 × 44 at
//   least, the contrast of every text of the cards on its own ground (the board's tools/audit2.py measure: the text
//   made transparent, the ground under its box read pixel by pixel, the worst tenth against the text's colour; 4.5 for
//   small text, 3 for large), and the bar's labels on one line.
// The day's texts are the Worker's answers built from the real rows (outside git), as e2e/qudsi-0072-add218.spec.ts.
// SHOTS=dir saves every picture; the measurements go to the run's annotations and to SHOTS/gates.json.
//   npx vite preview --port 5241 && BASE_URL=http://localhost:5241 SHOTS=… npx playwright test e2e/home-wcard-0072-add220.spec.ts --project=mobile
const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const BOOK = path.join(PROCESSED, 'qudsi-1.3.json')
const HADITHS = path.join(PROCESSED, 'hadith.jsonl')
test.skip(!fs.existsSync(BOOK) || !fs.existsSync(HADITHS), 'needs data/processed/qudsi-1.3.json and hadith.jsonl (outside git)')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })

const SHOTS = process.env.SHOTS ?? ''
const LANGS = (process.env.WC_LANGS ?? 'ar,en,ur').split(',')
const SCALES = (process.env.WC_SCALES ?? '100%,200%').split(',')
const START = Date.parse('2026-11-25T16:10:00+03:00')
type BookRow = { n: number; text: string; grade: string; takhrij: string; more?: { text: string; takhrij?: string; grade?: string }[]; page_num: number; url: string; hadeethenc: { id: string } | null }
const book = fs.existsSync(BOOK) ? (JSON.parse(fs.readFileSync(BOOK, 'utf8')) as { m: number; rows: BookRow[] }) : { m: 0, rows: [] }
type HRow = { id: string; lang: string; title: string | null; hadeeth: string; attribution: string | null; grade: string | null; explanation: string | null; version?: string }
const ids = new Set(book.rows.map((r) => r.hadeethenc?.id).filter(Boolean) as string[])
const he = new Map<string, HRow>()
if (fs.existsSync(HADITHS))
  for (const line of fs.readFileSync(HADITHS, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line) as HRow
    if (ids.has(r.id)) he.set(`${r.id}:${r.lang}`, r)
  }
const toHadith = (r: HRow) => ({
  id: r.id, lang: r.lang, title: r.title, text: r.hadeeth, intro: null, attribution: r.attribution, grade: r.grade, explanation: r.explanation, hints: [], words: [], reference: null,
  categories: [], class: 'sahih', tier: '1', version: r.version ?? null, url: `https://hadeethenc.com/${r.lang}/browse/hadith/${r.id}`,
})
// the first row HadeethEnc has in the three languages, so every language shows its own card
const QROW = book.rows.find((r) => r.hadeethenc && ['ar', 'en', 'ur'].every((l) => he.has(`${r.hadeethenc!.id}:${l}`))) ?? book.rows[0]
const POS = { n: 310, m: 1056 }

async function stub(page: Page) {
  const lines = fs.readFileSync(path.join(ROOT, 'data/samples/quran.sample.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  const q = lines[0]
  const passage = {
    id: q.id, kind: 'ayah', text: q.text, text_en: q.text_en, ref: q.ref, url: q.url, verified: true,
    ayah: { sura: Number(q.sura), aya: Number(q.aya), page: Number(q.page), suraName: q.sura_name, suraAyat: 7 },
    tafsir: q.muyassar ? [{ key: 'muyassar', name: 'التفسير الميسر', text: q.muyassar, ref: '', url: q.url }] : [],
  }
  const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/samples/hadith.sample.jsonl'), 'utf8').split('\n')[0])
  const dayHadith = { ...toHadith({ ...h, lang: 'ar' }), url: `https://hadeethenc.com/ar/browse/hadith/${h.id}` }
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await page.route(/^https?:\/\/[^/]+\/api\//, (r) => {
    const u = new URL(r.request().url())
    const lang = u.searchParams.get('lang') ?? 'ar'
    if (u.pathname.startsWith('/api/passage/quran:')) return r.fulfill({ json: passage })
    if (u.pathname === '/api/today')
      return r.fulfill({ json: { day: '2026-11-25', hadith: lang === 'ar' ? { ar: dayHadith } : { ar: dayHadith, tr: { ...dayHadith, lang, text: dayHadith.title ?? dayHadith.text } }, pos: POS } })
    if (u.pathname === '/api/qudsi/today') {
      const row = QROW
      const id = row.hadeethenc?.id
      const ar = id ? he.get(`${id}:ar`) : null
      const tr = id && lang !== 'ar' ? he.get(`${id}:${lang}`) : null
      // what the Worker sends (worker/src/qudsi.ts): no Shamela link nor page, the takhrij in words, the narrator line
      const more = (row.more ?? []).map((x) => (x.takhrij ? { ...x, takhrij: takhrijSaid(x.takhrij) } : x))
      const item = { n: row.n, text: row.text, grade: row.grade, takhrij: takhrijSaid(row.takhrij), narrator: narratorLine(row.text), more }
      return r.fulfill({ json: { day: '2026-11-25', m: book.m, n: row.n, item, he: ar ? { ar: toHadith(ar), ...(tr ? { tr: toHadith(tr) } : {}) } : null } })
    }
    return r.fallback()
  })
  await namesRoute(page)
  await page.route(/^https?:\/\/[^/]+\/api\//, (r, req) => (/\/api\/(passage|today|names|qudsi)/.test(req.url()) ? r.fallback() : r.fulfill({ status: 404, json: { ok: false } })))
}

async function setup(page: Page, scale: string) {
  await page.clock.install({ time: new Date(START) })
  await stub(page)
  await page.addInitScript((x) => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('muslim.place.v1', JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }))
    // the reader's text size, as the fit sweep sets it (e2e/v2-fit-sweep.spec.ts)
    if (x !== '100%') {
      const apply = () => document.documentElement && (document.documentElement.style.setProperty('font-size', x, 'important'), true)
      if (!apply()) new MutationObserver((_, mo) => apply() && mo.disconnect()).observe(document, { childList: true, subtree: true })
    }
  }, scale)
}

type Gate = { lang: string; scale: string; where: string; clipped: string[]; small: string[]; contrast: { t: string; fs: number; cr: number; need: number }[] }
const gates: Gate[] = []
/** The tallest screen a picture is taken of (Chrome's capture stops near 16 384 device pixels; the phone's scale is 2). */
const VIEW_MAX = 7000

/** The gates inside one box: clipped text, small buttons, and every text's contrast on its own ground. */
async function measure(page: Page, box: Locator, where: string, lang: string, scale: string) {
  // as much of the box on the screen as a picture can hold (a long hadith at 200 % in Malayalam is 16 000 px tall:
  // its ground is then read in slices)
  const vp = page.viewportSize()!
  const tall = (await box.boundingBox())?.height ?? 0
  if (tall + 400 > vp.height) await page.setViewportSize({ width: vp.width, height: Math.min(VIEW_MAX, Math.ceil(tall + 800)) })
  await box.scrollIntoViewIfNeeded()
  await page.clock.runFor(400)
  // the box settled (its texts loaded, its fonts drawn): the same size twice
  for (let i = 0, last = ''; i < 20; i++) {
    await page.waitForTimeout(250)
    const b = JSON.stringify(await box.boundingBox())
    if (b === last) break
    last = b
  }
  const found = await box.evaluate((root) => {
    root.setAttribute('data-measure', '')
    const r0 = root.getBoundingClientRect()
    const clipped: string[] = []
    const small: string[] = []
    const texts: { t: string; x: number; y: number; w: number; h: number; fs: number; fw: number; color: string }[] = []
    const leaf = (e: Element) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())
    for (const e of root.querySelectorAll<HTMLElement>('*')) {
      const cs = getComputedStyle(e)
      if (cs.visibility === 'hidden' || cs.display === 'none' || e.closest('.sr-only, details:not([open]) > :not(summary)')) continue
      const r = e.getBoundingClientRect()
      // visually hidden (a card's own title kept for screen readers inside the open body)
      if (r.width <= 1 || r.height <= 1) continue
      if (!leaf(e)) continue
      if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible') clipped.push(`${e.className}: ${e.textContent!.trim().slice(0, 24)} scroll ${e.scrollWidth} > ${e.clientWidth}`)
      // the text's own ink box: its text nodes' lines, relative to the measured box
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !n.textContent!.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(n)
        for (const q of range.getClientRects()) {
          if (q.width < 1) continue
          if (q.left < r0.left - 1 || q.right > r0.right + 1) clipped.push(`${e.className}: ${n.textContent!.trim().slice(0, 24)} past the card (${Math.round(q.left)}–${Math.round(q.right)} of ${Math.round(r0.left)}–${Math.round(r0.right)})`)
          texts.push({ t: n.textContent!.trim().slice(0, 28), x: q.left - r0.left, y: q.top - r0.top, w: q.width, h: q.height, fs: parseFloat(cs.fontSize), fw: parseInt(cs.fontWeight), color: cs.color })
        }
      }
    }
    // the name in the shamsa's disc is never cut (NameInDisc)
    for (const n of root.querySelectorAll<HTMLElement>('.wc-name')) {
      const d = n.parentElement!.getBoundingClientRect()
      if (n.scrollWidth > d.width + 1) clipped.push(`the name ${n.textContent} ${n.scrollWidth} > its disc ${Math.round(d.width)}`)
    }
    const controls = root.matches('button, a') ? [root, ...root.querySelectorAll('button, a')] : [...root.querySelectorAll('button, a')]
    for (const b of controls) {
      if (b.matches('.wc-link, .qd-he')) continue
      const r = b.getBoundingClientRect()
      if (r.width && (r.width < 44 - 0.5 || r.height < 44 - 0.5)) small.push(`${b.textContent!.trim().slice(0, 16) || b.getAttribute('aria-label')} ${Math.round(r.width)}×${Math.round(r.height)}`)
    }
    return { clipped, small, texts, height: r0.height }
  })
  // the ground under each text: the texts made transparent, the box's picture read pixel by pixel
  await page.addStyleTag({ content: 'nav.v2-nav, header.topbar, .topbar { visibility: hidden !important } [data-measure], [data-measure] * { color: transparent !important; text-shadow: none !important; -webkit-text-fill-color: transparent !important } [data-measure] *::selection { background: none }' })
  // the box's picture in slices of the screen's height, each with where the box's top stood in it
  const VH = page.viewportSize()!.height
  const slices: { top: number; src: string }[] = []
  for (let y0 = 0; ; y0 += VH - 400) {
    let top = 0
    let shot = Buffer.alloc(0)
    // «اسأل» above turns a suggestion every four seconds and takes its height, so the box may move while its picture is taken (ur at
    // 200 %: a dark word was read 100 px from its place): the picture is kept only where the box stood still
    for (let again = 0; ; again++) {
      top = await box.evaluate((root, y) => {
        const sc = (root.closest('.scroll') as HTMLElement | null) ?? (document.scrollingElement as HTMLElement)
        // the box's slice a little under the screen's top, clear of the app's header (sticky over the page)
        sc.scrollTop += root.getBoundingClientRect().top + y - 160
        return root.getBoundingClientRect().top
      }, y0)
      await page.waitForTimeout(120)
      const bb = (await box.boundingBox())!
      shot = await page.screenshot({ clip: { x: bb.x, y: 0, width: bb.width, height: VH }, animations: 'disabled', scale: 'css' })
      const now = await box.evaluate((root) => root.getBoundingClientRect().top)
      if (Math.abs(bb.y - top) < 0.5 && Math.abs(now - top) < 0.5) break
      if (again === 9) throw new Error(`${where} ${lang} ${scale}: the box did not stand still for its picture`)
    }
    slices.push({ top, src: `data:image/png;base64,${shot.toString('base64')}` })
    if (process.env.WC_SLICES) fs.writeFileSync(path.join(process.env.WC_SLICES, `${where.replace(/\s/g, '-')}-${lang}-${scale.replace('%', '')}-${y0}.png`), shot)
    if (y0 + VH - 400 >= found.height || top + found.height <= VH) break
  }
  const contrast = await page.evaluate(
    async ([slices, texts]) => {
      const pics = await Promise.all(
        slices.map(async (sl) => {
          const im = await new Promise<HTMLImageElement>((ok) => Object.assign(new Image(), { onload() { ok(this as HTMLImageElement) }, src: sl.src }))
          const c = Object.assign(document.createElement('canvas'), { width: im.naturalWidth, height: im.naturalHeight })
          const g = c.getContext('2d')!
          g.drawImage(im, 0, 0)
          return { top: sl.top, c, g }
        }),
      )
      const lum = (r: number, gg: number, b: number) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
        return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b)
      }
      return texts.flatMap((o) => {
        const [r, gg, b] = o.color.match(/[\d.]+/g)!.map(Number)
        const lt = lum(r, gg, b)
        // the slice that holds the whole line
        const p = pics.find((q) => q.top + o.y >= 120 && q.top + o.y + o.h <= q.c.height)
        if (!p) return []
        const { c, g } = p
        const x0 = Math.max(0, Math.floor(o.x)), y0 = Math.max(0, Math.floor(p.top + o.y))
        const w = Math.max(1, Math.min(c.width - x0, Math.ceil(o.w))), h = Math.max(1, Math.min(c.height - y0, Math.ceil(o.h)))
        const d = g.getImageData(x0, y0, w, h).data
        const ls: number[] = []
        for (let i = 0; i < d.length; i += 4) ls.push(lum(d[i], d[i + 1], d[i + 2]))
        ls.sort((a, z) => a - z)
        // the worst tenth of the ground: the lightest under a light text, the darkest under a dark one
        const bg = lt > 0.4 ? ls[Math.floor(ls.length * 0.9)] : ls[Math.floor(ls.length * 0.1)]
        const cr = (Math.max(lt, bg) + 0.05) / (Math.min(lt, bg) + 0.05)
        const large = o.fs >= 24 || (o.fs >= 18.66 && o.fw >= 700)
        return [{ t: o.t, fs: o.fs, cr: Math.round(cr * 100) / 100, need: large ? 3 : 4.5 }]
      })
    },
    [slices, found.texts] as const,
  )
  await page.evaluate(() => {
    document.querySelectorAll('style').forEach((s) => s.textContent?.startsWith('nav.v2-nav, header.topbar') && s.remove())
    document.querySelectorAll('[data-measure]').forEach((e) => e.removeAttribute('data-measure'))
  })
  const gate = { lang, scale, where, clipped: found.clipped, small: found.small, contrast }
  gates.push(gate)
  return gate
}

const shoot = async (box: Locator, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await box.screenshot({ path: path.join(SHOTS, `${name}.png`), animations: 'disabled' })
}

const CARDS = ['name', 'qudsi', 'ayah', 'hadith', 'salaf'] as const

for (const lang of LANGS)
  for (const scale of SCALES)
    test(`the cards from the widget's pieces, folded and open: ${lang} at ${scale}`, async ({ page }) => {
      await setup(page, scale)
      // tall, so an open card is whole on the screen when its ground is read (the page scrolls inside .scroll)
      await page.setViewportSize({ width: 390, height: 9000 })
      await page.goto(`/?lang=${lang}&theme=light`)
      // the home drawn (the date card is the sky's under «السماء», add-on 0072-add220 §4)
      await expect(page.locator('.v2-home')).toBeVisible({ timeout: 15000 })
      const tag = `${lang}-${scale.replace('%', '')}`
      const bad: string[] = []
      const check = (g: Gate) => {
        for (const x of g.clipped) bad.push(`${g.where} clipped: ${x}`)
        for (const x of g.small) bad.push(`${g.where} small: ${x}`)
        for (const x of g.contrast) if (x.cr < x.need) bad.push(`${g.where} contrast ${x.cr} < ${x.need}: ${x.t}`)
      }
      // the name card always (on-device rotation); the others when their texts are in the language (a language the
      // sources have nothing in shows no card, add-on 0072-add177 §2), so in the 32 they are measured where shown
      await expect(page.locator('.yd-frame[data-card="name"] > [data-yd-head]')).toBeVisible({ timeout: 15000 })
      await page.waitForTimeout(2500)
      // under «السماء» the dates are the sky's: the blue date card is not repeated
      const look = await page.evaluate(() => document.documentElement.dataset.look ?? '')
      test.info().annotations.push({ type: 'look', description: look || 'default' })
      if (look === 'sky') await expect(page.locator('.day-date')).toBeHidden()
      const shown: string[] = []
      for (const id of CARDS) {
        const frame = page.locator(`.yd-frame[data-card="${id}"]`)
        const head = frame.locator('> [data-yd-head]')
        if (!(await head.count()) && !['ar', 'en', 'ur'].includes(lang)) continue
        shown.push(id)
        await expect(head, `${id}: its folded card`).toBeVisible({ timeout: 15000 })
        await expect(head).toHaveAttribute('aria-expanded', 'false')
        await expect(head).toHaveClass(/\bwc\b/)
        check(await measure(page, head, `${id} folded`, lang, scale))
        await shoot(head, `${id}-folded-${tag}`)
        await head.click()
        await expect(head).toHaveAttribute('aria-expanded', 'true')
        await expect(frame.locator('.yd-body')).toBeVisible()
        await page.clock.runFor(600)
        check(await measure(page, frame, `${id} open`, lang, scale))
        await shoot(frame, `${id}-open-${tag}`)
        // the qudsi share image (add223, add225): 1080 × 1350, signed with the app's name alone
        if (id === 'qudsi' && scale === '100%') {
          await frame.getByTestId('qudsi-share').click()
          const img = page.getByTestId('qudsi-share-image')
          await expect(img).toBeVisible({ timeout: 15000 })
          const got = await img.evaluate((i: HTMLImageElement) => ({ w: i.naturalWidth, h: i.naturalHeight, src: i.src }))
          expect([got.w, got.h]).toEqual([1080, 1350])
          if (SHOTS) fs.writeFileSync(path.join(SHOTS, `qudsi-share-${lang}.png`), Buffer.from(got.src.split(',')[1], 'base64'))
          await page.keyboard.press('Escape')
          await expect(img).toHaveCount(0)
        }
        await head.click()
        await expect(head).toHaveAttribute('aria-expanded', 'false')
      }
      // the four circles, «مسار البداية»
      const grid = page.locator('.sc-shortcuts.is-ringed')
      if (await grid.count()) {
        await expect(grid.locator('.wc-ring').first()).toBeVisible()
        check(await measure(page, grid, 'circles', lang, scale))
        await shoot(grid, `circles-${tag}`)
      }
      const starter = page.getByTestId('home-starter')
      check(await measure(page, starter, 'starter', lang, scale))
      await shoot(starter, `starter-${tag}`)
      // the shamsa and the text of «مسار البداية» never over each other
      const [tx, sh] = await Promise.all([starter.locator('.wc-starter-tx').boundingBox(), starter.locator('.wc-starter-shamsa').boundingBox()])
      const overlap = tx && sh && !(tx.x + tx.width <= sh.x + 0.5 || sh.x + sh.width <= tx.x + 0.5 || tx.y + tx.height <= sh.y + 0.5 || sh.y + sh.height <= tx.y + 0.5)
      if (overlap) bad.push('starter: the text over the shamsa')
      // the prayer card, added from «أضف بطاقة»
      await page.getByTestId('yd-add').click()
      await page.locator('.yd-addrow[data-id="nextPrayer"] button').click()
      await page.keyboard.press('Escape')
      const prayer = page.locator('.yd-frame[data-card="nextPrayer"] .wc-prayer')
      await expect(prayer).toBeVisible()
      check(await measure(page, prayer, 'prayer', lang, scale))
      await shoot(prayer, `prayer-${tag}`)
      // the bar: each label on one line
      const lines = await page.locator('nav.v2-nav a').evaluateAll((as) => as.map((a) => {
        const r = a.getBoundingClientRect()
        const lh = parseFloat(getComputedStyle(a).lineHeight) || parseFloat(getComputedStyle(a).fontSize) * 1.2
        const rows = new Set<number>()
        for (const n of a.childNodes) {
          if (n.nodeType !== 3 || !n.textContent!.trim()) continue
          const range = document.createRange()
          range.selectNodeContents(n)
          for (const x of range.getClientRects()) if (x.width > 1) rows.add(Math.round(x.top))
        }
        return { t: a.textContent!.trim(), rows: rows.size, w: r.width, lh, past: r.left < 0 || r.right > innerWidth }
      }))
      for (const l of lines) if (l.rows > 1 || l.past) bad.push(`bar: «${l.t}» ${l.rows} lines${l.past ? ', past the screen' : ''}`)
      test.info().annotations.push({ type: 'cards shown', description: shown.join(',') })
      test.info().annotations.push({ type: 'gates', description: JSON.stringify(gates.filter((g) => g.lang === lang && g.scale === scale).map((g) => ({ where: g.where, minContrast: Math.min(...g.contrast.map((c) => c.cr / c.need)), clipped: g.clipped.length, small: g.small.length }))) })
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'gates.json'), JSON.stringify(gates, null, 1))
      const uniq = [...new Set(bad)]
      expect(uniq, uniq.join('\n')).toEqual([])
    })
