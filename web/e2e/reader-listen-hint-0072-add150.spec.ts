import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { WORD } from '../src/quran/word-strings'
import { fontsHere, installPrints, routeCdn, routeSync } from './helpers/packages'

// The screen reader in the reader (add-on 0072-add150 §3). No machine voice reads the Quran (CLAUDE.md §11): the words
// stay hidden from it in every view; each ayah's end says its number and its sura; and a line only screen readers read
// points to «استمع», the human recitation, with no change on the screen. Runs on the vite dev server with the API
// proxied to next (the suras' text; the pages' words are helpers/packages.ts's), web lock 2:
//   VITE_API_PROXY=https://i-muslim-next.alkhammashtalal.workers.dev npx vite --port 5241 --strictPort
//   BASE_URL=http://localhost:5241 npx playwright test e2e/reader-listen-hint-0072-add150.spec.ts --project mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'phone widths: the mobile project')

const prefs = (page: Page, p: Record<string, unknown>) => page.addInitScript((v) => {
  if (sessionStorage.getItem('reader-seeded')) return
  sessionStorage.setItem('reader-seeded', '1')
  localStorage.setItem('muslim.welcome.v1', '1')
  localStorage.setItem('imuslim.reader.v1', JSON.stringify(v))
}, p)

/** What a screen reader can read inside `sel`: the text of the nodes not hidden from it, and the names given. */
const spoken = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const root = document.querySelector(sel)!
    const out: string[] = []
    const walk = (n: Node) => {
      if (n.nodeType === Node.TEXT_NODE) {
        const t = n.textContent!.trim()
        if (t) out.push(t)
        return
      }
      const el = n as Element
      if (el.getAttribute('aria-hidden') === 'true') return
      // a named image or control is read by its name, not its contents
      const role = el.getAttribute('role')
      if (el.hasAttribute('aria-label') && (role === 'img' || role === 'button' || el.tagName === 'BUTTON')) return void out.push(`[${el.getAttribute('aria-label')}]`)
      n.childNodes.forEach(walk)
    }
    walk(root)
    return out
  }, sel)

/** The hint: read by screen readers (in the tree, not hidden), drawn nowhere (the 1 px clipped box of .sr-only). */
async function hintIsHidden(page: Page) {
  const hint = page.getByTestId('listen-hint')
  await expect(hint).toHaveCount(1)
  const look = await hint.evaluate((e) => {
    const s = getComputedStyle(e)
    const r = e.getBoundingClientRect()
    let hidden = false
    for (let n: Element | null = e; n; n = n.parentElement) if (n.getAttribute('aria-hidden') === 'true') hidden = true
    return { w: r.width, h: r.height, clip: s.clip, position: s.position, hidden }
  })
  expect(look.w).toBeLessThanOrEqual(1)
  expect(look.h).toBeLessThanOrEqual(1)
  expect(look.position).toBe('absolute')
  expect(look.clip).toMatch(/rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/)
  expect(look.hidden).toBe(false)
  return hint
}

test('«نص المصحف بلا صفحات» (Arabic): the hint before «استمع» names it; each ayah end says its number and sura; no word of the Quran is read', async ({ page }) => {
  await prefs(page, { mode: 'mushaf', edition: 'text' })
  await page.goto('/quran/2?lang=ar')
  await expect(page.locator('.mushaf .ayah-num').first()).toBeVisible({ timeout: 30_000 })
  const hint = await hintIsHidden(page)
  await expect(hint).toHaveText('لسماع التلاوة بصوت قارئ، استعمل زر «استمع».')
  expect(WORD.ar.listenHint.replace('{listen}', 'استمع')).toBe('لسماع التلاوة بصوت قارئ، استعمل زر «استمع».')
  // the button it names is there, by that very name, and comes right after it
  const listen = page.locator('.listen-bar .listen-main')
  await expect(listen).toHaveAccessibleName('استمع')
  expect(await hint.evaluate((h, b) => !!(h.compareDocumentPosition(b!) & Node.DOCUMENT_POSITION_FOLLOWING), await listen.elementHandle())).toBe(true)
  // every ayah end: «آية N من سورة البقرة، اضغط مرتين للتفسير»
  const labels = await page.locator('.mushaf .ayah-num').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(labels.length).toBe(286)
  for (const l of labels) expect(l).toMatch(/^آية [٠-٩]+ من سورة البقرة، اضغط مرتين للتفسير$/)
  // what a screen reader reads of the page: the page names and the ayah ends, never the words
  const read = await spoken(page, '.mushaf')
  expect(read.filter((x) => !x.startsWith('['))).toEqual([])
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/text-view-ar-390.png` })
})

test('«بلا صفحات» in English: the hint in English names «Listen»', async ({ page }) => {
  await prefs(page, { mode: 'mushaf', edition: 'text' })
  await page.goto('/quran/2?lang=en')
  await expect(page.locator('.mushaf .ayah-num').first()).toBeVisible({ timeout: 30_000 })
  const hint = await hintIsHidden(page)
  await expect(hint).toHaveText('To hear the recitation in a reciter’s voice, use the «Listen» button.')
  await expect(page.locator('.listen-bar .listen-main')).toHaveAccessibleName('Listen')
  await expect(page.locator('.mushaf .ayah-num').first()).toHaveAttribute('aria-label', /^Ayah 1 of .+, double-tap for the tafsir$/)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/text-view-en-390.png` })
})

test('«بلا صفحات» ayah by ayah: the same hint, and each ayah end with its sura', async ({ page }) => {
  await prefs(page, { mode: 'ayah', edition: 'text' })
  await page.goto('/quran/1?lang=ar')
  await expect(page.locator('.ayah-list .ayah-num').first()).toBeVisible({ timeout: 30_000 })
  await expect(await hintIsHidden(page)).toHaveText('لسماع التلاوة بصوت قارئ، استعمل زر «استمع».')
  const labels = await page.locator('.ayah-list .ayah-num').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))
  expect(labels).toHaveLength(7)
  for (const l of labels) expect(l).toMatch(/^آية [٠-٩]+ من سورة الفاتحة، اضغط مرتين للتفسير$/)
})

test('another riwaya (Warsh), with no recitation over it: its words hidden from the machine voice, each ayah end says its number and sura; no hint where there is no «استمع»', async ({ page }) => {
  const HAVE_WARSH = fs.existsSync(path.resolve(import.meta.dirname, '../public/uthmani/warsh.json'))
  test.skip(!HAVE_WARSH, 'the Complex\'s Warsh (public/uthmani, built from files outside git) is not here: checked on the Mac')
  await prefs(page, { mode: 'mushaf', edition: 'text', mushaf: 'warsh' })
  await page.goto('/quran/1?lang=ar')
  const ends = page.getByTestId('ayah-own-num')
  await expect(ends.first()).toBeVisible({ timeout: 30_000 })
  const labels = await ends.evaluateAll((els) => els.map((e) => [e.getAttribute('role'), e.getAttribute('aria-label')]))
  expect(labels.length).toBeGreaterThanOrEqual(7)
  labels.forEach(([role, l], i) => {
    expect(role).toBe('img')
    expect(l).toBe(`آية ${new Intl.NumberFormat('ar-SA').format(i + 1)} من سورة الفاتحة`)
  })
  expect((await spoken(page, '.mushaf')).filter((x) => !x.startsWith('['))).toEqual([])
  await expect(page.getByTestId('listen-hint')).toHaveCount(0)
  await expect(page.locator('.listen-bar')).toHaveCount(0)
})

test('the pages of a print (1439): the hint names the tools\' «استمع»; «أظهر أدوات المصحف» for the screen reader opens them, the focus on «استمع»; nothing seen changes', async ({ page }) => {
  test.skip(!fontsHere, 'needs the page fonts (node scripts/qf/mushaf-assets.mjs)')
  test.setTimeout(180_000)
  await routeCdn(page)
  await routeSync(page, 'off')
  await prefs(page, {})
  await page.goto('/quran?lang=ar')
  const views = await installPrints(page, ['v4'])
  expect(views.map((v) => v.status)).toEqual(['ready'])
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('imuslim.reader.v1') ?? '{}')
    localStorage.setItem('imuslim.reader.v1', JSON.stringify({ ...p, edition: 'v4' }))
  })
  await page.goto('/quran/page/50')
  await expect(page.locator('.mp .mw').first()).toBeVisible({ timeout: 30_000 })
  const shot = process.env.SHOTS ? await page.screenshot() : null
  const hint = await hintIsHidden(page)
  await expect(hint).toHaveText('لسماع التلاوة بصوت قارئ، استعمل زر «استمع».')
  // every ayah end of the page says its number and its sura; the words are hidden
  for (const l of await page.locator('.mw-end').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))) expect(l).toMatch(/^آية [٠-٩]+ من سورة آل عمران، اضغط مرتين للتفسير$/)
  expect(await page.locator('.mw[aria-hidden="true"]').count()).toBe(await page.locator('.mw').count())
  // the tools are hidden as the page opens: a button for screen readers, drawn nowhere
  const show = page.getByTestId('mr-show-tools')
  await expect(show).toHaveAccessibleName('أظهر أدوات المصحف')
  expect((await show.boundingBox())!.width).toBeLessThanOrEqual(1)
  await expect(page.locator('.mr-tools')).toHaveCount(0)
  // a screen reader's activation is a click on it; with the keyboard it shows itself in place while focused
  await show.focus()
  const seen = (await show.boundingBox())!
  expect(seen.width).toBeGreaterThan(40)
  expect(seen.height).toBeGreaterThanOrEqual(44)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/print-1439-show-tools-focused-ar-390.png` })
  await show.evaluate((b) => (b as HTMLButtonElement).click())
  await expect(page.locator('.mr-tools')).toBeVisible()
  await expect(page.locator('.mr-tools .mr-tool').first()).toHaveText('استمع')
  await expect(page.locator('.mr-tools .mr-tool').first()).toBeFocused()
  await expect(show).toHaveCount(0)
  if (shot) {
    const fs = await import('node:fs')
    fs.writeFileSync(`${process.env.SHOTS}/print-1439-p50-ar-390.png`, shot)
  }
})
