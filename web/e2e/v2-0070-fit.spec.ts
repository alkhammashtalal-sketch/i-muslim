import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { SUGGESTIONS } from '../src/config/suggestions'
import { HOME } from '../src/v2/home/strings'
import { TODAY } from '../src/v2/daily/strings-today'

// Reply 0070 step 3, item 3 (0069-add4 §1, 0069-add5). On build 16:
//  - the example turning in the home page's question box was cut on its second line («What are the pillars of
//    faith?»): the box was one line tall, and a placeholder does not count in its height;
//  - «Directions» and «Apple Maps» on the mosques page were mirrored in English: the arrow's flip (.dt-dir) also
//    named the buttons' group.
// The box must hold every suggestion of its language, at 390 and 320 px, in the ten languages; the buttons are never
// flipped, the arrow alone is, in left-to-right pages. Screenshots: out/shots/0070/.
// Since add-on 0072-add286 (§3, §4) the default look's box shows «اكتب سؤالك» alone and its examples stand in the strip
// under it: there the box must hold that line and every chip its whole question. The turning suggestions stay in the
// looks of before («sky» here, HOME_LOOKS): there the box is as tall as the suggestion it shows, not as the longest
// (add-on 0072-add271, go.md §3), so each is measured in its own turn.
//   BASE_URL=http://localhost:5173 npx playwright test e2e/v2-0070-fit.spec.ts --project=mobile

test.use({ serviceWorkers: 'block' })
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
const SHOTS = path.resolve(import.meta.dirname, '../../out/shots/0070')

/** The home look before the first drawing; the default one is left to the app. */
const lookOf = (page: Page, look: string) =>
  page.addInitScript((l) => localStorage.setItem('imuslim.settings.v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('imuslim.settings.v1') ?? '{}'), look: l })), look)
/** The box once its fonts are in and it has come to rest: the same height four times running. */
async function atRest(page: Page): Promise<number> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const box = page.locator('.ask-card textarea')
  let same = 0
  let h = -1
  await expect
    .poll(async () => {
      const now = await box.evaluate((el) => el.clientHeight)
      same = now === h ? same + 1 : 0
      h = now
      return same
    }, { intervals: [120] })
    .toBeGreaterThanOrEqual(3)
  return h
}

for (const width of [390, 320]) {
  test(`the default look's box holds its line, and the strip under it every question whole, at ${width} px, in the ten languages`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    for (const lang of LANGS) {
      await page.goto(`/?lang=${lang}`)
      const box = page.locator('.ask-card textarea')
      await expect(box).toHaveAttribute('placeholder', HOME[lang].askShort)
      await page.evaluate(() => document.fonts.ready)
      const r = await page.evaluate(() => {
        const el = document.querySelector<HTMLTextAreaElement>('.ask-card textarea')!
        const probe = el.cloneNode() as HTMLTextAreaElement
        probe.removeAttribute('id')
        probe.style.cssText = `position:absolute;visibility:hidden;height:auto;min-height:0;max-height:none;width:${el.clientWidth}px`
        el.parentElement!.appendChild(probe)
        probe.value = el.placeholder
        const need = probe.scrollHeight
        probe.remove()
        const chips = [...document.querySelectorAll<HTMLElement>('[data-testid=mihrab-ask-chip]')]
        // a question cut by its own chip: its words wider or taller than the chip, or an ellipsis asked for
        const cut = chips.filter((c) => c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1 || getComputedStyle(c).textOverflow === 'ellipsis').map((c) => c.textContent)
        return { height: el.clientHeight, need, chips: chips.map((c) => c.textContent ?? ''), low: chips.filter((c) => c.getBoundingClientRect().height < 44).map((c) => c.textContent), cut, overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 }
      })
      expect(r.overflowX, `${lang}: horizontal scroll`).toBe(false)
      expect(r.height, `${lang} «${HOME[lang].askShort}» needs ${r.need}px`).toBeGreaterThanOrEqual(r.need - 1)
      for (const q of SUGGESTIONS[lang]) expect(r.chips, `${lang}: the box's own examples are in the strip`).toContain(q)
      expect(r.cut, `${lang}: questions cut in their chips`).toEqual([])
      expect(r.low, `${lang}: chips under 44 px`).toEqual([])
      if (lang === 'en' || lang === 'ar') {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.getByTestId('mihrab-ask').screenshot({ path: path.join(SHOTS, `ask-frame-${lang}-${width}.png`) })
      }
    }
  })

  test(`a look whose box turns the suggestions holds each one it shows, at ${width} px, in the ten languages`, async ({ page }) => {
    test.setTimeout(420_000)
    await page.setViewportSize({ width, height: 800 })
    await lookOf(page, 'sky')
    for (const lang of LANGS) {
      await page.goto(`/?lang=${lang}`)
      const box = page.locator('.ask-card textarea')
      // every one of them: the last is the longest in nine of the ten languages
      for (const q of SUGGESTIONS[lang]) {
        await expect(box, `${lang}: its turn`).toHaveAttribute('placeholder', q, { timeout: 9_000 })
        await atRest(page)
        const r = await page.evaluate(() => {
          const el = document.querySelector<HTMLTextAreaElement>('.ask-card textarea')!
          const probe = el.cloneNode() as HTMLTextAreaElement
          probe.removeAttribute('id')
          probe.style.cssText = `position:absolute;visibility:hidden;height:auto;min-height:0;max-height:none;width:${el.clientWidth}px`
          el.parentElement!.appendChild(probe)
          probe.value = el.placeholder
          const need = probe.scrollHeight
          probe.remove()
          return { shown: el.placeholder, height: el.clientHeight, need, overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 }
        })
        expect(r.overflowX, `${lang}: horizontal scroll`).toBe(false)
        expect(r.height, `${lang} «${r.shown}» needs ${r.need}px`).toBeGreaterThanOrEqual(r.need - 1)
      }
      if (lang === 'en' || lang === 'ar') {
        fs.mkdirSync(SHOTS, { recursive: true })
        await page.locator('.ask-card').screenshot({ path: path.join(SHOTS, `ask-card-${lang}-${width}.png`) })
      }
    }
  })
}

test('the box still grows with what is written, and comes back to the examples\' height when emptied', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await lookOf(page, 'sky')
  // «reduce motion»: the first suggestion stays, so the two heights are of the same words
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?lang=en')
  const box = page.locator('.ask-card textarea')
  await expect(box).toHaveAttribute('placeholder', SUGGESTIONS.en[0])
  const empty = await atRest(page)
  await box.fill('What is Islam? '.repeat(8))
  expect(await atRest(page)).toBeGreaterThan(empty)
  await box.fill('')
  expect(await atRest(page)).toBe(empty)
  // A larger text size (the root's --phone-scale, src/text-size.ts) makes the examples taller: the box follows.
  await page.evaluate(() => document.documentElement.style.setProperty('--phone-scale', '1.35'))
  await expect.poll(() => box.evaluate((el) => el.clientHeight)).toBeGreaterThan(empty)
  await atRest(page)
  const r = await box.evaluate((el) => {
    const probe = el.cloneNode() as HTMLTextAreaElement
    probe.style.cssText = `position:absolute;visibility:hidden;height:auto;min-height:0;max-height:none;width:${el.clientWidth}px`
    el.parentElement!.appendChild(probe)
    probe.value = (el as HTMLTextAreaElement).placeholder
    const need = probe.scrollHeight
    probe.remove()
    return { height: el.clientHeight, need }
  })
  expect(r.height).toBeGreaterThanOrEqual(r.need - 1)
})

const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
for (const lang of ['ar', 'en'] as const) {
  test(`mosques (${lang}): «${TODAY[lang].directions}» and «${TODAY[lang].appleMapsLink}» are not mirrored; the arrow turns in left-to-right pages only`, async ({ page }) => {
    await page.addInitScript((place) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(place))
      // The Apple Maps link shows on Apple devices: said to be one here, whatever machine runs the test.
      const ua = navigator.userAgent.replace(/\([^)]*\)/, '(Macintosh; Intel Mac OS X 10_15_7)')
      Object.defineProperty(navigator, 'userAgent', { get: () => ua })
    }, RIYADH)
    await page.route(/\/api\/mosques/, (r) => r.fulfill({ json: { cell: '24.69,46.72', mosques: [{ id: 'node/1', name: 'جامع الحي', lat: 24.69, lng: 46.723 }] } }))
    await page.goto(`/today/mosques?lang=${lang}`)
    const btn = page.locator('.dt-mosque a.dt-dir-btn').first()
    await expect(btn).toHaveText(TODAY[lang].directions)
    await expect(page.locator('.dt-mosque a.dt-dir-apple').first()).toHaveText(TODAY[lang].appleMapsLink)
    // Nothing between the page and the buttons' text is flipped.
    const flipped = await page.evaluate(() => {
      const out: string[] = []
      for (const a of document.querySelectorAll('.dt-mosque a')) {
        for (let e: Element | null = a; e && e !== document.body; e = e.parentElement) {
          const t = getComputedStyle(e).transform
          if (t !== 'none' && t.startsWith('matrix(-1')) out.push(`${e.tagName}.${e.className}`)
        }
      }
      return out
    })
    expect(flipped).toEqual([])
    const arrow = await page.locator('.dt-mosque a.dt-dir-btn svg').first().evaluate((e) => getComputedStyle(e).transform)
    expect(arrow.startsWith('matrix(-1')).toBe(lang === 'en')
    fs.mkdirSync(SHOTS, { recursive: true })
    await page.locator('.dt-mosque').first().screenshot({ path: path.join(SHOTS, `mosque-directions-${lang}.png`) })
  })
}

// The rest of the interface (0069-add5 §2): every flip in the CSS sits on an icon, never on a box with text.
/** A drawing the stylesheet makes itself (::before, ::after) that says nothing: every rule that gives one of these
 *  elements a content gives it an empty one, so only its picture is turned. `sel`: the flip's selector. */
function wordless(css: string, sel: string): boolean {
  const bare = (x: string) => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\[dir=[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
  const own = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((r) => bare(r[1]) === bare(sel) && /(?:^|[;\s])content:/.test(r[2]))
  return own.length > 0 && own.every((r) => [...r[2].matchAll(/(?:^|[;\s])content:\s*([^;]+)/g)].every((c) => /^(?:''|"")$/.test(c[1].trim())))
}
test('no flip anywhere falls on text: every scaleX(-1) in the stylesheets targets an svg', async () => {
  const root = path.resolve(import.meta.dirname, '../src')
  const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.css'))
  const bad: string[] = []
  for (const f of files) {
    const css = fs.readFileSync(path.join(root, f), 'utf8')
    for (const m of css.matchAll(/([^{}]+)\{[^}]*scaleX\(-1\)[^}]*\}/g)) {
      const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim()
      if (/::(?:before|after)$/.test(sel)) {
        if (!wordless(css, sel)) bad.push(`${f}: ${sel}`)
        continue
      }
      // An svg selector, or a class only svgs carry (checked in the components below).
      // (wc-flip and sf-chev are svgs, add220; sv3-chev wraps the viewer's chevron icon alone, add236 §4; cv-chev is the
      // cards viewer's arrow, an svg; rcp-se wraps the downloads' chevron icon alone, and li-back the lesson's in «حبر», held below;
      // sts-look-chev and ik-chev are svgs; ilm-corner is the frame's corner, an img with no words, held below)
      // (the welcome's right lantern is the left one turned: the picture in its hanging, held below)
      if (sel === ".wl-occ .oa-hang[data-side='right'] img") continue
      if (!/\bsvg\b/.test(sel) && !/\.(dt-chev|cd-chev|icon-end|icon-back|wc-flip|sf-chev|sv3-chev|cv-chev|rcp-se|li-back|sts-look-chev|ik-chev|ilm-corner)(?![\w-])/.test(sel)) bad.push(`${f}: ${sel}`)
    }
  }
  expect(bad).toEqual([])
  // the check of a drawing's words is a check: it refuses one that says something, or whose content is not found
  expect([wordless(".a::after { content: '' } [dir='ltr'] .a::after { transform: scaleX(-1) }", "[dir='ltr'] .a::after"), wordless(".a::after { content: '‹' } [dir='ltr'] .a::after { transform: scaleX(-1) }", "[dir='ltr'] .a::after"), wordless("[dir='ltr'] .a::after { transform: scaleX(-1) }", "[dir='ltr'] .a::after")]).toEqual([true, false, false])
  // Those classes are on <svg> (or the Svg component) only.
  const tsx = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith('.tsx'))
  const onOther: string[] = []
  for (const f of tsx) {
    const src = fs.readFileSync(path.join(root, f), 'utf8')
    for (const m of src.matchAll(/<(\w+)[^>]*className="(?:[^"]*\s)?(dt-chev|cd-chev|icon-end|icon-back|dt-dir|wc-flip|sf-chev|cv-chev|sts-look-chev|ik-chev)(?:\s[^"]*)?"/g)) if (!/^(svg|Svg)$/.test(m[1])) onOther.push(`${f}: <${m[1]}> .${m[2]}`)
  }
  expect(onOther).toEqual([])
  // rcp-se holds an icon component and nothing else, wherever it is drawn
  const wraps = tsx.flatMap((f) => [...fs.readFileSync(path.join(root, f), 'utf8').matchAll(/<span className="rcp-se"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => m[1].trim()))
  expect(wraps.length).toBeGreaterThan(0)
  for (const w of wraps) expect(w).toMatch(/^<Ic\w+ [^<>]*\/>$/)
  // li-back holds «حبر»'s chevron and nothing else, and ilm-corner is a picture with no words
  const backs = tsx.flatMap((f) => [...fs.readFileSync(path.join(root, f), 'utf8').matchAll(/<(\w+) className="li-back"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].trim()))
  expect(backs.length).toBeGreaterThan(0)
  for (const w of backs) expect(w).toMatch(/^<InkChevron [^<>]*\/>$/)
  const corners = tsx.flatMap((f) => [...fs.readFileSync(path.join(root, f), 'utf8').matchAll(/<(\w+)[^>]*\bilm-corner\b[^>]*>/g)].map((m) => m[0]))
  expect(corners.length).toBeGreaterThan(0)
  for (const c of corners) expect(c).toMatch(/^<img [\s\S]* alt=""/)
  // the hangings of the occasions: every picture in one is a drawing of its own (occasions-art/art), said to no reader
  const hangings = fs.readFileSync(path.join(root, 'v2/occasions-art/Hangings.tsx'), 'utf8')
  const pictures = [...hangings.matchAll(/<img\b[^>]*>/g)].map((m) => m[0])
  expect(pictures.length).toBeGreaterThan(0)
  for (const c of pictures) expect(c).toMatch(/ alt=""/)
})
