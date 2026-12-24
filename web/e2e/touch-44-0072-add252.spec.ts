import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { load, setup, type Screen } from './helpers/audit-screens'
import { hadithOut } from './helpers/worker-data'
import { narratorLine } from '../../worker/src/qudsi-text'

// The 44 px touch target (add-on 0072-add252 §3.3, «the contrast and 44 px audit»; Apple's Human Interface Guidelines:
// 44×44 pt). axe's target-size rule checks WCAG 2.5.8's 24 px; this spec checks 44. On the main screens (home, «يومك»
// with a card open, the Names, the reader and its ayah sheet, the settings and «مظهر يومك», «اسأل» and its answer, and
// the sheets «رتّب يومك» and the source sheet), in Arabic and English, at 390 px: every interactive element is brought to
// the middle of the screen and its hit box measured. The hit box is what answers a touch: the element's own box, or
// more where an invisible extension (padding with a negative margin, a pseudo-element) reaches past it, found by asking
// what is under the points 22 px either side of its centre (the method of e2e/visual-audit-check.ts `geometry`). Chrome
// answers for a point with the pixel to its right and below it, so the first and the last pixel of the 44 are asked at −22
// and at +21; at ±21.5 the second reached half a pixel past them, into the next button's own 44 (the question's three in a
// left-to-right language, each whole).
// Exempt, as WCAG 2.5.8: an inline control among the words of its sentence (a link in a paragraph).
//   BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/touch-44-0072-add252.spec.ts --project=mobile
//   TOUCH44_OUT=<folder> writes each screen's findings as JSON.
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })

const settings = (p: Page) => p.locator('[data-testid=mihrab-settings], header .v2-actions button[aria-haspopup="dialog"]').filter({ visible: true }).last().click()
const SCREENS: Screen[] = [
  { name: 'home', url: '/' },
  {
    name: 'yourday-card-open',
    url: '/',
    open: async (p) => {
      const head = p.locator('.yd-frame > .yd-kc[aria-expanded="false"]').first()
      await head.scrollIntoViewIfNeeded()
      await head.click()
    },
  },
  {
    name: 'arrange-sheet',
    url: '/',
    open: async (p) => {
      // «رتّب يومك» from «أضف كرتًا» (as e2e/qudsi-0072-add218.spec.ts opens it)
      const add = p.getByTestId('yd-add')
      await add.scrollIntoViewIfNeeded()
      await add.click()
      await p.getByTestId('yd-open-arrange').click()
      await p.getByTestId('yd-arrange').waitFor()
    },
  },
  {
    // «الحديث القدسي لليوم» open: its header stays the card's control above its text
    name: 'qudsi-open',
    url: '/',
    open: async (p) => {
      const head = p.locator('.yd-frame[data-card="qudsi"] > .yd-kc[aria-expanded="false"]').first()
      await head.scrollIntoViewIfNeeded()
      await head.click()
      await p.locator('.yd-frame[data-card="qudsi"] .yd-body').waitFor()
    },
  },
  { name: 'names', url: '/today/names' },
  { name: 'reader-library', url: '/quran' },
  { name: 'reader-sura', url: '/quran/2' },
  {
    name: 'ayah-sheet',
    url: '/quran/2',
    open: async (p) => {
      await p.locator('.ayah-num').nth(4).click()
      await p.locator('dialog.sheet[open]').waitFor()
    },
  },
  { name: 'settings', url: '/', open: async (p) => (await settings(p), await p.locator('dialog[open]').last().waitFor()) },
  {
    name: 'look-settings',
    url: '/',
    open: async (p) => (await settings(p), await p.getByTestId('home-look-settings').scrollIntoViewIfNeeded()),
  },
  { name: 'ask', url: '/', open: async (p) => p.locator('#q:visible').first().scrollIntoViewIfNeeded() },
  {
    name: 'answer',
    url: '/',
    open: async (p) => {
      await p.locator('#q:visible').fill('لماذا يعبد المسلمون الكعبة؟')
      await p.locator('button.send:visible').click()
      await p.locator('.turn article.card .v2-tbox').first().waitFor({ timeout: 15000 })
    },
  },
]

/** In the page: every touchable under 44×44 in its hit box (see above). */
function small(): string[] {
  const SEL =
    'button, a[href], [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="link"], [role="slider"], summary, input:not([type="hidden"]), select, textarea'
  const shown = (e: Element) => {
    const r = e.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return false
    for (let a: Element | null = e; a; a = a.parentElement) {
      const cs = getComputedStyle(a)
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false
      if (a.getAttribute('aria-hidden') === 'true' && a !== document.body) return false
      if ((a as HTMLElement).inert) return false
      if (a.tagName === 'DIALOG' && !(a as HTMLDialogElement).open) return false
      if (a.classList.contains('sr-only')) return false
      if (a.parentElement?.tagName === 'DETAILS' && !(a.parentElement as HTMLDetailsElement).open && a.tagName !== 'SUMMARY') return false
    }
    return true
  }
  const name = (e: Element) =>
    (e.getAttribute('aria-label') || (e as HTMLElement).innerText || e.getAttribute('title') || (e as HTMLInputElement).value || '').trim().replace(/\s+/g, ' ').slice(0, 40)
  const label = (e: Element) => {
    const cls = typeof e.className === 'string' ? e.className.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : ''
    return `${e.tagName.toLowerCase()}${cls ? '.' + cls : ''} «${name(e)}»`
  }
  const dialogs = [...document.querySelectorAll('dialog[open]')]
  const root = dialogs.length ? dialogs[dialogs.length - 1] : document.body
  const els: Element[] = []
  for (const e of root.querySelectorAll(SEL)) {
    let t: Element = e
    if (e.matches('input[type="radio"], input[type="checkbox"]')) t = e.closest('label') ?? e
    if (!els.includes(t) && shown(t) && !(t as HTMLButtonElement).disabled) els.push(t)
  }
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  const out: string[] = []
  for (const e of els) {
    e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' as ScrollBehavior })
    const r = e.getBoundingClientRect()
    const cs = getComputedStyle(e)
    const inline = cs.display.startsWith('inline') && !!e.parentElement && (e.parentElement.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 2
    if (inline) continue
    const rects = e.getClientRects()
    const c0 = cs.display === 'inline' && rects.length > 1 ? rects[0] : r
    const cx = Math.min(Math.max(c0.left + c0.width / 2, 0), vw - 1)
    const cy = Math.min(Math.max(c0.top + Math.min(c0.height, vh) / 2, 0), vh - 1)
    // what answers in its place, on each side it does not reach, is said beside it
    const lost: string[] = []
    const answers = (side: string, x: number, y: number) => {
      const h = x < 0 || y < 0 || x >= vw || y >= vh ? null : document.elementFromPoint(x, y)
      const ok = !!h && (h === e || e.contains(h) || (h.tagName === 'LABEL' && h.contains(e)))
      if (!ok) lost.push(`${side} at ${x.toFixed(1)},${y.toFixed(1)}: ${h ? label(h) : 'off the screen'}`)
      return ok
    }
    const tall = r.height >= 43.5 || [answers('above', cx, cy - 22), answers('below', cx, cy + 21)].every(Boolean)
    const wide = r.width >= 43.5 || [answers('left', cx - 22, cy), answers('right', cx + 21, cy)].every(Boolean)
    if (!tall || !wide) out.push(`${Math.round(r.width)}×${Math.round(r.height)} ${label(e)} (${lost.join('; ')})`)
  }
  return [...new Set(out)]
}

/** «الحديث القدسي لليوم» where the app has no file of the days (web/public/qudsi, written from data/processed, outside git)
 *  and the server under test no route for it: a hadith of the repository's samples with HadeethEnc's own translation
 *  stands in its place, as stored, in the Worker's shape, so the card is there to open. With the files it is never asked. */
async function qudsiRoute(page: Page) {
  const rows = fs.readFileSync(path.resolve(import.meta.dirname, '../../data/samples/hadith.sample.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>)
  await page.route(/\/api\/qudsi\/today/, (r) => {
    const lang = new URL(r.request().url()).searchParams.get('lang') ?? 'ar'
    const of = (l: string) => hadithOut(rows.find((x) => x.id === '4196' && x.lang === l)!)
    const ar = of('ar')
    const item = { n: 1, text: ar.text, grade: ar.grade, takhrij: ar.attribution, narrator: narratorLine(String(ar.text)), more: [] }
    return r.fulfill({ json: { day: new Date().toISOString().slice(0, 10), m: 1, n: 1, item, he: { ar, ...(lang === 'ar' ? {} : { tr: of(lang) }) } } })
  })
}

for (const lang of ['ar', 'en'])
  test.describe(`touch 44 ${lang}`, () => {
    test.skip(({ isMobile }) => !isMobile, 'the phone at 390 px')
    for (const s of SCREENS)
      test(`${s.name}: every control's hit box is 44×44 at least`, async ({ page }) => {
        const failures: string[] = []
        await setup(page, lang, 'md', failures)
        await qudsiRoute(page)
        await load(page, s, lang)
        const found = await page.evaluate(small)
        if (process.env.TOUCH44_OUT) {
          fs.mkdirSync(process.env.TOUCH44_OUT, { recursive: true })
          fs.writeFileSync(path.join(process.env.TOUCH44_OUT, `${lang}-${s.name}.json`), JSON.stringify(found, null, 1) + '\n')
        }
        expect(found, `${lang} ${s.name}: under 44×44`).toEqual([])
      })
  })
