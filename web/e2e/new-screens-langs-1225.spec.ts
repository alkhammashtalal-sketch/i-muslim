import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { INTERFACE_LANGS } from '../../shared/langs'
import { check } from './fit-check'
import { asPhone } from './helpers/as-phone'
import { HELPERS, known } from './helpers/audit-screens'
import { frames } from './helpers/frames'
import { openSettings } from './helpers/look'
import { framesInside, tightControls } from './helpers/look-rules'
import { openOptions } from './helpers/reader-options'
import { pastWelcome } from './past-welcome'

// The screens 1.4.0 brings, in every language of the interface at three sizes (CLAUDE.md §1 the first rule, §8 «حتى لا يتكرر»; the row 4.3
// of the delivery's table): each control whole on the screen, 44 points for the finger, with nothing over it; no word cut or past its
// box, no page wider than the phone; and on the new sections one frame at the most, and 8 points between two things that are pressed.
//   ramadan   the page an hour before the iftar («عند الإفطار» open), the month's table whole, the khatma's sheet and its plan, the
//             suhoor's sheet turned on;
//   seasons   the two Eids' pages, announced, and Arafah's, with their hadiths in the reader's language as the server gives them;
//   times     how the times are reckoned, where the sun does not set (the new line), and the city's sheet with what a search finds;
//   others    the settings, and «…» of the reading screen.
// By day, in the look the store has; the night, the other styles and the larger text have their own specs (ramadan-screens-1224,
// occasions-art-1224, reader-1224, ink-screens-1224).
//   cd web && npx vite --port <p> & BASE_URL=http://localhost:<p> [SHOTS=<dir>] npx playwright test e2e/new-screens-langs-1225.spec.ts --project=mobile
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.skip(({ isMobile }) => !isMobile, 'one project: the sizes are set here')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
test.describe.configure({ mode: 'parallel' })

const SIZES = [
  [320, 568],
  [375, 667],
  [390, 844],
] as const
const SHOTS = process.env.SHOTS ?? ''
/** One line of a look's small picture (a hundred points wide, the picture alone): «shrunk to fit, then an ellipsis» is what it is made to do
 *  (v2/home/builder/thumbs.css, thumb-text.tsx). The home itself has the line whole, and is looked at by its own checks. */
const picture = (x: string) => {
  const m = /^text-overflow ([\d.]+)>([\d.]+) span\.bd-word\.is-one «/.exec(x)
  return !!m && Number(m[1]) <= 1.3 * Number(m[2])
}
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const TROMSO = { lat: 69.6496, lng: 18.956, timeZone: 'Europe/Oslo', name: 'Tromsø', source: 'city', country: 'NO' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }

/** The words that stand on two lines, broken in their middle where no hyphen says so (a text written without spaces breaks between its
 *  letters by right; so does a link's address). Read in the page: self-contained. */
function brokenWords(): string[] {
  const WORD = /[\p{L}\p{M}\p{N}\u0640'’ʼ]+/gu
  const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u
  const out: string[] = []
  const range = document.createRange()
  const walk = document.createTreeWalker(document.querySelector('dialog[open]') ?? document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    const text = n.nodeValue ?? ''
    if (!el || !text.trim() || el.closest('svg, select, textarea, script, style, .sr-only, [aria-hidden=true]') || !el.checkVisibility()) continue
    if (getComputedStyle(el).hyphens === 'auto') continue
    range.selectNodeContents(n)
    if (range.getClientRects().length < 2) continue
    for (const m of text.matchAll(WORD)) {
      if (m[0].length < 2 || NO_SPACES.test(m[0]) || /[./@]\S*$/.test(text.slice(0, m.index).split(/\s/).pop() ?? '')) continue
      range.setStart(n, m.index)
      range.setEnd(n, m.index + m[0].length)
      const r = [...range.getClientRects()].filter((x) => x.width > 0.5)
      // what follows a soft hyphen starts, for the browser, at the hyphen it drew at the end of the line before: the hyphen is no letter
      if (text[m.index - 1] === '\u00ad' && r.length > 1 && r[0].width < 0.5 * r[0].height && r[0].bottom <= r[1].top + 0.6 * r[1].height) r.shift()
      const down = r.length > 1 ? Math.max(...r.map((x) => x.top + x.height / 2)) - Math.min(...r.map((x) => x.top + x.height / 2)) : 0
      // (a mark drawn in another font stands a little higher on the same line)
      if (down > 0.6 * Math.min(...r.map((x) => x.height))) out.push(`broken «${m[0]}» in ${el.tagName.toLowerCase()}.${typeof el.className === 'string' ? el.className.split(' ')[0] : ''} «${text.trim().slice(0, 40)}»`)
    }
  }
  return out
}

/** A settings' row holds its words, its value and its arrow inside its own edges (at 320 a value too wide took the arrow towards the card's
 *  edge, and no other check looks for it). Read in the page: self-contained. */
function pastTheRow(): string[] {
  const out: string[] = []
  for (const row of document.querySelectorAll('dialog[open] .v2-set-row')) {
    const cs = getComputedStyle(row)
    const r = row.getBoundingClientRect()
    if (!r.width) continue
    const [l, t] = [r.left + parseFloat(cs.paddingLeft), r.right - parseFloat(cs.paddingRight)]
    for (const e of row.children) {
      const b = e.getBoundingClientRect()
      if (b.width && (b.left < l - 1 || b.right > t + 1)) out.push(`past its row by ${Math.round(Math.max(l - b.left, b.right - t))} px: ${e.className} «${(row.textContent ?? '').trim().slice(0, 40)}»`)
    }
  }
  return out
}

for (const lang of INTERFACE_LANGS)
  test(`${lang}: nothing cut, covered, glued or off the screen on the new screens`, async ({ page }) => {
    test.setTimeout(420_000)
    const found: string[] = []
    await page.addInitScript({ content: HELPERS })
    await asPhone(page)
    await pastWelcome(page)
    await page.addInitScript(
      ([l, place]) => {
        localStorage.setItem('muslim.welcome.v1', '1')
        localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: l, content: l }))
        if (!localStorage.getItem('muslim.place.v1')) localStorage.setItem('muslim.place.v1', JSON.stringify(place))
        // (the adhan's sound is asked once where a bell is on: not here)
        localStorage.setItem('muslim.alertSound.v1', JSON.stringify({ prayer: 'system', asked: true }))
      },
      [lang, RIYADH] as const,
    )
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    // the texts are read of the server the dev server stands before; nothing is asked of a model, nothing is written
    await page.route(
      (u) => u.pathname.startsWith('/api/'),
      (r) => (r.request().method() === 'GET' && !/\/api\/(ask|explain)/.test(r.request().url()) ? r.fallback() : r.fulfill({ status: 404, json: { error: 'not_found' } })),
    )
    await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
    await page.route('**/api/config/hijri', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))

    const open = async (route: string, at: string) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.clock.setFixedTime(new Date(at))
      await page.goto(`${route}${route.includes('?') ? '&' : '?'}lang=${lang}`)
      await page.locator('#root > *').first().waitFor()
      await page.evaluate(() => document.fonts.ready)
    }
    /** Looks at the screen as it stands, at the three sizes. `sections`: what holds the rule of one frame and of the 8 points. */
    const look = async (name: string, sections: string[] = []) => {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height })
        await page.waitForTimeout(200)
        await frames(page)
        const at = `${name} ${width}×${height}`
        const g = await page.evaluate((l) => (window as unknown as { __va_geometry: (l: string) => string[] }).__va_geometry(l), lang)
        const f = await page.evaluate(check)
        const here = [...new Set([...g, ...f])].filter((x) => !known(x) && !picture(x)).map((x) => `${at}: ${x}`)
        for (const x of await page.evaluate(brokenWords)) if (!known(x)) here.push(`${at}: ${x}`)
        for (const x of await page.evaluate(pastTheRow)) here.push(`${at}: ${x}`)
        // The suhoor and the iftar whole on the screen, nothing dragged (daily/ramadan/narrow.ts); from 390 the fast's length too, but
        // where its longest word is wider than the room left («Длительность», «давомийлиги», «നോമ്പിന്റെ»).
        const heads = await page.locator('[data-testid=ramadan-table][data-view=suhoor] thead th').evaluateAll((ths) => ths.map((e) => ({ t: e.textContent, l: e.getBoundingClientRect().left, r: e.getBoundingClientRect().right })))
        for (const [i, h] of heads.entries())
          if ((h.l < -1 || h.r > width + 1) && (i < heads.length - 2 || (width >= 390 && !['ru', 'uz', 'ml'].includes(lang)))) here.push(`${at}: the first view's column past the phone ${Math.round(h.l)}..${Math.round(h.r)} «${h.t}»`)
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        if (wide > 0) here.push(`${at}: the page ${wide} px wider than the phone`)
        for (const q of sections)
          for (const s of await page.locator(q).all()) {
            // (the source's own text in its quotation box: named by the coordinator, 25 December 2026 20:20, 28.2)
            for (const x of (await framesInside(s)).filter((x) => !/^DIV\.tool-text(\s|$)/.test(x))) here.push(`${at}: a frame in a frame ${x}`)
            for (const x of await tightControls(s)) here.push(`${at}: glued ${x}`)
          }
        found.push(...here)
        // (the page's own top again: the geometry brings each control to the middle of the screen)
        if (SHOTS && (width === 390 || here.length || (width === 320 && name === 'settings'))) {
          await page.evaluate(() => (document.querySelector('dialog[open]') ? null : document.querySelectorAll('.dt-screen, .scroll').forEach((e) => (e.scrollTop = 0))))
          fs.mkdirSync(SHOTS, { recursive: true })
          await page.screenshot({ path: path.join(SHOTS, `new-${lang}-${name.replace(/[^a-z]+/gi, '-')}-${width}.png`), animations: 'disabled' })
          // the settings' two rows with the longest words: the reciter's, and the looks'
          for (const q of name === 'settings' ? ['.v2-set-reciter', '.v2-look-name'] : []) {
            const at = page.locator(`dialog[open] ${q}`).first()
            if (!(await at.count())) continue
            await at.evaluate((e) => e.scrollIntoView({ block: 'center' }))
            await page.screenshot({ path: path.join(SHOTS, `new-${lang}-settings${q.replace(/\W+/g, '-')}-${width}.png`), animations: 'disabled' })
          }
        }
      }
    }
    /** A part that cannot be opened is a finding, and the others are looked at all the same. */
    const part = async (name: string, f: () => Promise<void>) => {
      try {
        await f()
      } catch (e) {
        found.push(`${name}: could not be opened (${String((e as Error).message).split('\n')[0].slice(0, 160)})`)
      }
    }
    const sheetGone = async () => {
      await page.keyboard.press('Escape')
      await expect(page.locator('dialog[open]')).toHaveCount(0)
    }

    await part('ramadan', async () => {
      await open('/today/ramadan', '2027-02-20T16:30:00+03:00')
      await page.getByTestId('khatma-open').waitFor()
      await expect(page.getByTestId('ramadan-iftar')).toHaveAttribute('data-open', 'true')
      await look('ramadan', ['[data-testid=ramadan-iftar]', '[data-testid=ramadan-khatma]', 'main'])
      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByTestId('ramadan-view-all').click()
      await look('ramadan table')
    })
    await part('khatma', async () => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByTestId('khatma-open').click()
      await page.getByTestId('khatma-start').waitFor()
      await look('khatma sheet', ['dialog[open]'])
      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByTestId('khatma-start').click()
      await expect(page.getByTestId('ramadan-khatma')).toHaveAttribute('data-kind', 'running')
      // (the sheet, on its way out, stood over the plan)
      await expect(page.locator('dialog[open]')).toHaveCount(0)
      await look('khatma plan', ['[data-testid=ramadan-khatma]'])
    })
    await part('suhoor', async () => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.getByTestId('ramadan-suhoor').click()
      await page.getByTestId('suhoor-switch').click()
      await page.getByTestId('suhoor-min-45').waitFor()
      await look('suhoor sheet', ['dialog[open]'])
      await sheetGone()
    })
    for (const [id, at] of [
      ['eidFitr', '2027-03-09T10:00:00+03:00'],
      ['eidAdha', '2027-05-16T10:00:00+03:00'],
      ['arafah', '2027-05-14T20:30:00+03:00'],
    ] as const)
      await part(id, async () => {
        await open(`/today/reminder/${id}`, at)
        await page.locator('[data-testid^=occasion-hadith-]').first().waitFor()
        await look(id, ['main'])
      })
    await part('settings', async () => {
      await open('/', '2027-02-20T16:30:00+03:00')
      await openSettings(page)
      await page.locator('dialog[open]').waitFor()
      await look('settings')
      await sheetGone()
    })
    await part('reading options', async () => {
      await open('/quran/2', '2027-02-20T16:30:00+03:00')
      await openOptions(page)
      await look('reading options')
      await sheetGone()
    })
    await part('the times’ explanation', async () => {
      await page.evaluate((p) => localStorage.setItem('muslim.place.v1', JSON.stringify(p)), TROMSO)
      await open('/today/times', '2027-06-20T12:00:00+02:00')
      await page.getByTestId('times-explain-open').click()
      await page.getByTestId('times-explain').waitFor()
      await look('times explained')
      await sheetGone()
    })
    await part('the city’s sheet', async () => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.locator('.dt-place-btn').click()
      await page.locator('dialog[open] input[type=search]').fill('San')
      await page.locator('.dt-city-list li').nth(2).waitFor()
      await look('city sheet')
    })
    expect(found, `${found.length} found\n${found.slice(0, 60).join('\n')}`).toEqual([])
  })
