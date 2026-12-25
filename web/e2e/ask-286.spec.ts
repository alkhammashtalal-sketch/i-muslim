// Add-on 0072-add286 §2–§4 (Talal on build 40, 5 December 09:42; his pictures r286/talal-0938-ask-box.jpg and
// talal-0939-home-island.jpg): «لازم تنحل مع الإصدار هذا، ما أبغى أعيد أتكلم فيه». Held here on the pixels drawn:
// - §2: «اسأل» in the bottom bar puts the caret in the question box, from the home page, the library and «عن التطبيق»;
// - §3: the box's placeholder is the short «اكتب سؤالك» in the reader's language; empty, and with one, two and three lines
//   typed, in ar, en, ur and fr, the text's ink sits in the field's middle (|top − foot| ≤ 1.5 px, CLAUDE.md §8), the box
//   grows with the lines and the buttons stay on its middle; the send's circle is concentric with the capsule's round end
//   (as far from its edge as from its top and foot), and its arrow is centred in it by its ink;
// - §4: the strip under the box holds the examples (the four that turned in the box among them); it drifts by itself,
//   stops for good at a touch, then turns by hand a chip at a time; with «reduce motion» it never moves by itself; a tap
//   asks the question.
//   BASE_URL=http://localhost:<port> [ASK286_SHOTS=<dir>] npx playwright test e2e/ask-286.spec.ts --project mobile
import fs from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { INTERFACE_LANGS } from '../../shared/langs'
import { SUGGESTIONS } from '../src/config/suggestions'
import { HOME } from '../src/v2/home/strings'
import { pastWelcome } from './past-welcome'

test.skip(({ isMobile }) => !isMobile, 'phone-sized only')
test.use({ serviceWorkers: 'block' })

const SHOTS = process.env.ASK286_SHOTS ?? ''
type L = 'ar' | 'en' | 'ur' | 'fr'

/** One, two and three lines in the field at 390 (the lines are counted on the pixels too). A question that does not
 *  stand on one line beside the three buttons takes the capsule's width with the buttons under it (decision 448). */
const TYPED: Record<L, [string, string, string]> = {
  ar: ['ما هو الإسلام؟', 'ما الفرق بين الفرض والسنة والواجب في الصلاة عند أهل العلم؟', 'ما الحكمة من خلق الله الإنسان في هذه الحياة الدنيا، وما الغاية من وجوده فيها، وكيف يحقق ذلك؟'],
  en: ['What is Islam?', 'What breaks the fast during the month of Ramadan?', 'What is the wisdom behind the creation of man in this life, and what is his purpose?'],
  ur: ['اسلام کیا ہے؟', 'نماز میں فرض، واجب اور سنت میں کیا فرق ہے اہل علم کے نزدیک؟', 'اس دنیا کی زندگی میں انسان کی تخلیق کی حکمت کیا ہے، اور اس کے وجود کا مقصد کیا ہے؟'],
  fr: ['La zakat ?', 'Comment faire les ablutions avant la prière ?', 'Quelle est la sagesse de la création de l’homme dans cette vie, et quel est son but ?'],
}

async function open(page: Page, lang: L, opts: { width?: number; clock?: boolean; path?: string } = {}) {
  await page.setViewportSize({ width: opts.width ?? 390, height: 844 })
  if (opts.clock !== false) await page.clock.install({ time: new Date('2026-12-05T09:00:00+03:00') })
  await page.addInitScript((l) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l, fontSize: 'md', simple: false })), lang)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
  await pastWelcome(page)
  await page.goto(opts.path ?? '/')
}

async function boxOf(page: Page) {
  const box = page.locator('.mh-ask textarea#q')
  await box.waitFor()
  await page.evaluate(() => document.fonts.ready)
  await box.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }))
  return box
}

/** The element's pixels at the page's scale, decoded by the page's own canvas (no image library here), from a picture cut
 *  on the screen's own pixel grid round the element's box: `cut` is how far that grid's edges stand outside the box (CSS
 *  px), so rows are read against the box itself, not a picture a fraction of a pixel taller at its foot or top (at 320
 *  the box at y = 395.08 gave a foot 0.5 px too deep, add-on 0072-add286). */
async function shotOf(el: Locator) {
  const r = await el.evaluate((e) => {
    const b = e.getBoundingClientRect()
    // the field's own place in its frame: the home's box moves the field by a translate to centre its ink (AskCard.tsx)
    const t = getComputedStyle(e).translate
    const ty = t && t !== 'none' ? parseFloat(t.split(' ')[1] ?? '0') || 0 : 0
    return { x: b.x, y: b.y - ty, w: b.width, h: b.height, k: window.devicePixelRatio || 1 }
  })
  const x0 = Math.floor(r.x * r.k) / r.k
  const y0 = Math.floor(r.y * r.k) / r.k
  const x1 = Math.ceil((r.x + r.w) * r.k) / r.k
  const y1 = Math.ceil((r.y + r.h) * r.k) / r.k
  const b64 = (await el.page().screenshot({ clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, animations: 'disabled', caret: 'hide' })).toString('base64')
  const png = await el.page().evaluate(async (src) => {
    const img = new Image()
    img.src = `data:image/png;base64,${src}`
    await img.decode()
    const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    return { width: c.width, height: c.height, data: Array.from(g.getImageData(0, 0, c.width, c.height).data) }
  }, b64)
  return { png, scale: png.width / (x1 - x0), box: { x: r.x, y: r.y, width: r.w, height: r.h }, cut: { top: r.y - y0, bottom: y1 - r.y - r.h, left: r.x - x0, right: x1 - r.x - r.w } }
}
const lum = (d: number[], i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]

/** The rows of the text's ink in the field (dark on its cream, never the gold ring), in CSS px from its top. */
async function textInk(box: Locator) {
  const { png, scale, cut } = await shotOf(box)
  const pad = await box.evaluate((e) => {
    const cs = getComputedStyle(e)
    return Math.min(parseFloat(cs.paddingInlineStart), parseFloat(cs.paddingInlineEnd))
  })
  const x0 = Math.ceil(pad * scale)
  const x1 = png.width - x0
  const d = png.data
  const all: number[] = []
  for (let k = 0; k < d.length; k += 16) all.push(lum(d, k))
  const ground = all.sort((a, b) => a - b)[Math.floor(all.length / 2)]
  const ink = (k: number) => lum(d, k) < ground - 40 && d[k] - d[k + 2] < 60
  let top = -1
  let bottom = -1
  for (let y = 0; y < png.height; y++)
    for (let x = x0; x < x1; x++)
      if (ink((y * png.width + x) * 4)) {
        if (top < 0) top = y
        bottom = y
        break
      }
  return { top: top / scale - cut.top, foot: (png.height - bottom - 1) / scale - cut.bottom, height: png.height / scale - cut.top - cut.bottom, mid: (top + bottom + 1) / 2 / scale - cut.top }
}

/** The send's circle against the capsule, and its arrow's ink against the circle (the painted lapis off, so its stars are
 *  not taken for the arrow), in CSS px. */
async function sendOf(page: Page) {
  const send = page.locator('.mh-ask .ask-now.send')
  const g = await send.evaluate((b) => {
    const form = b.closest('form')!
    const field = form.querySelector('textarea')!
    const tr = getComputedStyle(field).translate
    const ty = tr && tr !== 'none' ? parseFloat(tr.split(' ')[1] ?? '0') || 0 : 0
    const r0 = field.getBoundingClientRect()
    const ta = { top: r0.top - ty, bottom: r0.bottom - ty }
    const acts = form.querySelector('.ask-actions')!.getBoundingClientRect()
    const f = form.getBoundingClientRect()
    const r = b.getBoundingClientRect()
    const rtl = getComputedStyle(form).direction === 'rtl'
    // the capsule's ring: the field's row, and the buttons' row under it when they stand under the text
    const bottom = Math.max(ta.bottom, acts.bottom)
    return { side: rtl ? r.left - f.left : f.right - r.right, top: r.top - ta.top, foot: bottom - r.bottom, under: r.top >= ta.bottom - 0.5, gap: acts.top - ta.bottom }
  })
  const was = await send.evaluate((e) => {
    const v = (e as HTMLElement).style.backgroundImage
    ;(e as HTMLElement).style.backgroundImage = 'none'
    return v
  })
  const { png, scale, cut } = await shotOf(send)
  await send.evaluate((e, v) => ((e as HTMLElement).style.backgroundImage = v), was)
  const w = png.width
  const h = png.height
  const r = Math.min(w, h) / 2
  const inner = (x: number, y: number) => (x - w / 2) ** 2 + (y - h / 2) ** 2 <= (r * 0.62) ** 2
  const ls: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inner(x, y)) ls.push(lum(png.data, (y * w + x) * 4))
  const ground = [...ls].sort((a, b) => a - b)[Math.floor(ls.length / 2)]
  let x0 = w
  let x1 = -1
  let y0 = h
  let y1 = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (inner(x, y) && Math.abs(lum(png.data, (y * w + x) * 4) - ground) > 70) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
  // from the picture's middle to the box's: the grid's cut on each side
  return { ...g, dx: ((x0 + x1 + 1) / 2 - w / 2) / scale + (cut.right - cut.left) / 2, dy: ((y0 + y1 + 1) / 2 - h / 2) / scale + (cut.bottom - cut.top) / 2 }
}

/** Each case's numbers, kept in one file across the run's workers (a failed test starts a new one). */
function keep(tag: string, v: unknown) {
  if (!SHOTS) return
  const f = `${SHOTS}/ask-286-numbers.json`
  const all = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as Record<string, unknown>) : {}
  all[tag] = v
  fs.writeFileSync(f, JSON.stringify(all, null, 1))
}

for (const width of [390, 320])
for (const lang of ['ar', 'en', 'ur', 'fr'] as L[])
  for (const n of width === 390 ? [0, 1, 2, 3] : [0, 2])
    test(`§3 the box by its ink, ${lang}, ${n ? `${n} line${n > 1 ? 's' : ''}` : 'empty'}${width === 390 ? '' : `, ${width}`}`, async ({ page }) => {
      await open(page, lang, { width })
      const box = await boxOf(page)
      expect(await box.getAttribute('placeholder')).toBe(HOME[lang].askShort)
      if (n) await box.fill(TYPED[lang][n - 1])
      await page.waitForTimeout(250)
      await box.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }))
      await page.waitForTimeout(150)
      const tag = `${lang}-${n}${width === 390 ? '' : `-${width}`}`
      if (SHOTS) await page.locator('.mh-ask .ask-card form').screenshot({ path: `${SHOTS}/ask-after-${tag}.png`, caret: 'hide' })
      const ink = await textInk(box)
      const lh = await box.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight))
      const lines = Math.round((ink.height - parseFloat(await box.evaluate((e) => getComputedStyle(e).paddingTop)) - parseFloat(await box.evaluate((e) => getComputedStyle(e).paddingBottom))) / lh)
      const stacked = await page.locator('.mh-ask form').evaluate((f) => f.classList.contains('is-stacked'))
      const centres = await page.locator('.mh-ask form').evaluate((f) => {
        const field = f.querySelector('textarea')!
        const tr = getComputedStyle(field).translate
        const top = field.getBoundingClientRect().top - (tr && tr !== 'none' ? parseFloat(tr.split(' ')[1] ?? '0') || 0 : 0)
        return [...f.querySelectorAll('.voice-toggle, .mic-btn, .ask-now.send')].filter((b) => b.getClientRects().length).map((b) => {
          const r = b.getBoundingClientRect()
          return r.top + r.height / 2 - top
        })
      })
      const send = await sendOf(page)
      const dir = await box.evaluate((e) => getComputedStyle(e).direction)
      keep(tag, { ink, lines, stacked, centres, send, dir })
      expect(ink.top, 'text ink found').toBeGreaterThan(0)
      if (width === 390) expect(lines, 'lines in the field').toBe(Math.max(1, n))
      // a question or placeholder that stands on one line beside the buttons keeps one row (coordinator, 5 Dec)
      if (width === 390 && n <= 1) expect(stacked, 'one row').toBe(false)
      // the ink in the field's middle, the box grown with the lines, the text whole (no scrolling)
      // CLAUDE.md §8: at most 1.5 px apart, or 4 % of the frame's height (the simulator's pictures are the ship's measure);
      // with the Mac's font engine, as rules8-1224: Linux draws the letters 1.5–2 px off (run 51661980127: 2.4 px for one
      // Arabic line), so there the rest of this test runs and the gate names it for the Mac (scripts/gate-specs.mjs)
      if (process.platform !== 'linux') expect(Math.abs(ink.top - ink.foot), `ink top ${ink.top} foot ${ink.foot}`).toBeLessThanOrEqual(Math.max(1.5, 0.04 * ink.height))
      expect(Math.min(ink.top, ink.foot)).toBeGreaterThanOrEqual(8)
      expect(await box.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true)
      if (!stacked) {
        // beside the text: the buttons on the box's middle, the send's circle concentric with the capsule's round end
        for (const c of centres) expect(Math.abs(c - ink.height / 2), `button centre ${c} / ${ink.height / 2}`).toBeLessThanOrEqual(1)
        expect(Math.abs(send.top - send.foot)).toBeLessThanOrEqual(1)
        expect(Math.abs(send.side - send.top), `send side ${send.side} top ${send.top}`).toBeLessThanOrEqual(1)
      } else {
        // under the text, never over it: the send as far from the capsule's side as from its foot (its round corner)
        expect(send.under).toBe(true)
        // the buttons' row right under the field: the text in the middle of the space above them, no gap below it
        expect(Math.abs(send.gap), `gap above the buttons ${send.gap}`).toBeLessThanOrEqual(0.5)
        expect(Math.abs(send.side - send.foot), `send side ${send.side} foot ${send.foot}`).toBeLessThanOrEqual(1)
      }
      expect(Math.abs(send.dx), `arrow dx ${send.dx}`).toBeLessThanOrEqual(1)
      expect(Math.abs(send.dy), `arrow dy ${send.dy}`).toBeLessThanOrEqual(1)
      // a typed question runs in its own direction; the empty box keeps the page's
      if (n) expect(dir).toBe(lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr')
    })

/** The box as it was before 25 December: 4 points between the buttons, the frame's sides, the field's start and the row's gap wider. */
const BEFORE = `
  .mh-ask .ask-card form { column-gap: 10px !important }
  .mh-ask { padding-inline: clamp(14px, 5vw, 22px) !important }
  .mh-ask .ask-card .ask-actions, .mh-ask .ask-card .voice { gap: 4px !important }
  .mh-ask .ask-card textarea#q { padding-inline-start: 16px !important }
  .mh-ask .ask-card form.is-stacked textarea#q { padding-inline-end: 16px !important }`

// The coordinator, 25 December, item 27: 8 points between the three buttons (CLAUDE.md §8), «كلمات السؤال لا تُقص في أي لغة على 360،
// ولا يزيد ارتفاع الصندوق سطرًا على 390». What the gaps take comes from the frame's sides, the field's start and the row's own gap,
// not from the words. So the short question stands on one line in every language and on every phone, beside the buttons, or over them
// where it is longer than the row leaves it; and at 390 beside them in all the 32, the box one line high.
for (const width of [320, 360, 390])
  test(`§3 the buttons 8 points apart, the words on one line and the box no taller for it, ${width}, in the 32 languages`, async ({ page, browserName }) => {
    test.setTimeout(420_000)
    await page.setViewportSize({ width, height: 844 })
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)|^https?:\/\/[^/]+\/api\//, (r) => r.abort())
    await pastWelcome(page)
    const read = () =>
      page.locator('.mh-ask form').evaluate((f) => {
        const el = f.querySelector('textarea')!
        const cs = getComputedStyle(el)
        const g = document.createElement('canvas').getContext('2d')!
        g.font = cs.font
        const words = el.placeholder.split(/\s+/).map((w) => g.measureText(w).width)
        const line = g.measureText(el.placeholder).width
        // the placeholder as the box holds it: as a value for a moment (a placeholder does not count in scrollHeight)
        const [was, h] = [el.value, el.clientHeight]
        el.value = el.placeholder
        const need = el.scrollHeight
        el.value = was
        const b = [...f.querySelectorAll('.voice-toggle, .mic-btn, .ask-now.send')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect()).sort((x, y) => x.left - y.left)
        return {
          words: Math.max(...words),
          line,
          room: el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
          cut: need - h,
          high: h,
          stacked: f.classList.contains('is-stacked'),
          tall: f.getBoundingClientRect().height,
          gaps: b.slice(1).map((x, i) => +(x.left - b[i].right).toFixed(2)),
        }
      })
    const out: string[] = []
    const seen: string[] = []
    for (const lang of INTERFACE_LANGS) {
      await page.goto(`/?lang=${lang}`)
      await boxOf(page)
      await page.waitForTimeout(200)
      const now = await read()
      const style = await page.addStyleTag({ content: BEFORE })
      await page.waitForTimeout(200)
      const then = await read()
      await style.evaluate((e) => (e as HTMLElement).remove())
      seen.push(`${lang} ${now.line.toFixed(1)}/${now.room.toFixed(1)}${now.stacked ? ' stacked' : ''}`)
      const at = `${lang} ${JSON.stringify({ now, then })}`
      // (the three of them, where the browser can record)
      if (browserName === 'chromium') expect(now.gaps.length, at).toBe(2)
      if (now.gaps.some((x) => x < 7.99)) out.push(`${lang}: the buttons ${now.gaps.join(' and ')} apart`)
      if (now.words > now.room + 0.5) out.push(`${lang}: a word of ${now.words.toFixed(1)} in ${now.room.toFixed(1)}`)
      if (now.line > now.room + 0.5 || now.high > 54.5) out.push(`${lang}: a line of ${now.line.toFixed(1)} in ${now.room.toFixed(1)}, the field ${now.high} high`)
      if (now.cut > 1) out.push(`${lang}: ${now.cut} points of the words out of the box`)
      if (width === 390 && now.stacked) out.push(`${lang}: the buttons under the words`)
      if ((now.stacked && !then.stacked) || now.tall > then.tall + 0.5) out.push(`${lang}: the box ${then.tall} → ${now.tall}${now.stacked && !then.stacked ? ', the buttons under the words' : ''}`)
      // (the comparison is with the box as it was, not with itself)
      expect(then.gaps[0], at).toBeCloseTo(4, 1)
    }
    console.log('ROOM', width, seen.join(', '))
    expect(out).toEqual([])
  })

test('§3 an English question in the Arabic box runs from the left', async ({ page }) => {
  await open(page, 'ar')
  const box = await boxOf(page)
  expect(await box.evaluate((e) => getComputedStyle(e).direction)).toBe('rtl')
  await box.fill('What is Islam?')
  expect(await box.evaluate((e) => getComputedStyle(e).direction)).toBe('ltr')
})

test('§3 an empty box sends nothing: the caret goes into it', async ({ page }) => {
  await open(page, 'ar')
  await boxOf(page)
  await page.locator('.mh-ask .ask-now.send').click()
  await expect(page.locator('textarea#q')).toBeFocused()
  await expect(page.getByRole('log')).toHaveCount(0)
})

for (const from of ['/', '/quran', '#about'] as const)
  test(`§2 «اسأل» in the bar puts the caret in the question box, from ${from}`, async ({ page }) => {
    await open(page, 'ar', { path: from === '#about' ? '/#about' : from })
    const nav = page.getByTestId('nav-ask')
    await nav.waitFor()
    if (from === '/') await page.locator('.mh-ask textarea#q').waitFor()
    await nav.tap()
    const box = page.locator('textarea#q')
    await expect(box).toBeFocused()
    await expect(box).toBeInViewport()
    expect(new URL(page.url()).pathname).toBe('/')
    // no stand-in field left behind
    expect(await page.evaluate(() => document.querySelectorAll('body > input[aria-hidden="true"]').length)).toBe(0)
  })

test('§4 the strip: the examples, the four of the box among them', async ({ page }) => {
  await open(page, 'ar')
  await boxOf(page)
  const texts = await page.getByTestId('mihrab-ask-chip').allTextContents()
  for (const q of SUGGESTIONS.ar) expect(texts).toContain(q)
  expect(texts.length).toBeGreaterThanOrEqual(16)
})

test('§4 the strip drifts by itself, stops for good at a touch, then turns by hand', async ({ page }) => {
  await open(page, 'ar')
  await boxOf(page)
  const strip = page.getByTestId('mihrab-ask-strip')
  const at = () => strip.evaluate((s) => s.scrollLeft)
  const a = await at()
  expect(await strip.evaluate((s) => getComputedStyle(s).scrollSnapType)).toContain('none')
  await page.clock.runFor(8000)
  const b = await at()
  expect(Math.abs(b - a), `drifted ${a} → ${b}`).toBeGreaterThan(40)
  // RTL: toward the line's end, the left
  expect(b).toBeLessThan(a)
  await strip.dispatchEvent('pointerdown')
  await page.clock.runFor(300)
  const c = await at()
  await page.clock.runFor(6000)
  expect(Math.abs((await at()) - c)).toBeLessThan(1)
  expect(await strip.evaluate((s) => getComputedStyle(s).scrollSnapType)).toContain('x')
  await expect(strip).toHaveAttribute('data-held', 'true')
  // by hand, either way
  const d = await strip.evaluate(async (s) => {
    const before = s.scrollLeft
    s.scrollBy({ left: 160, behavior: 'instant' as ScrollBehavior })
    await new Promise((r) => requestAnimationFrame(r))
    return { before, after: s.scrollLeft }
  })
  expect(d.after).not.toBe(d.before)
})

test('§4 with «reduce motion» the strip never moves by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, 'ar')
  await boxOf(page)
  const strip = page.getByTestId('mihrab-ask-strip')
  const a = await strip.evaluate((s) => s.scrollLeft)
  await page.clock.runFor(10000)
  expect(await strip.evaluate((s) => s.scrollLeft)).toBe(a)
  expect(await strip.evaluate((s) => getComputedStyle(s).scrollSnapType)).toContain('x')
})

test('§4 a tap on a question asks it', async ({ page }) => {
  await open(page, 'ar')
  await boxOf(page)
  const chip = page.getByTestId('mihrab-ask-chip').first()
  const q = (await chip.textContent())!
  await chip.tap()
  await expect(page.getByRole('log').getByText(q)).toBeVisible()
})
