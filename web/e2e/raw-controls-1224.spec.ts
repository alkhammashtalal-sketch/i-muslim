// The visible errors of the screen atlas (relay/w1/topics/final-review-1224.md أ4), so that none comes back:
//   · no button, field, list box, tick or round choice in the browser's own look, on every screen and the sheets that
//     hold fields (helpers/raw-controls.ts); «البحث في القرآن» and the Hajj lesson's «استمع» were two;
//   · the Hajj lesson's listen and cards buttons drawn as the wudu lesson's;
//   · 8 px between «آياتها ٢٨٦» and the ink of the ayah's first line, where a waqf mark stands above it (2:5, 2:255);
//   · /today/words (its source is off) and a saying whose number is not in the list: never a page with nothing on it.
//   BASE_URL=http://localhost:<port> RAW_SHOTS=<dir> npx playwright test e2e/raw-controls-1224.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { load, SCREENS, setup, type Screen } from './helpers/audit-screens'
import { inkGaps } from './helpers/ink-gaps'
import { rawControls } from './helpers/raw-controls'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })
const mobileOnly = () => test.skip(test.info().project.name !== 'mobile', 'one project: the size is the phone’s')
const SHOTS = process.env.RAW_SHOTS ?? ''
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}
const open = async (page: Page, s: Screen, lang = 'ar') => {
  await setup(page, lang, 'md', [])
  if (HAVE_ROWS) await workerRoutes(page)
  await load(page, s, lang)
}

/** The screens the audit's list does not hold, and the sheets with fields in them. */
const MORE: Screen[] = [
  { name: 'lesson-hajj', url: '/today/lesson/hajj' },
  { name: 'month', url: '/today/month' },
  { name: 'mosques', url: '/today/mosques' },
  { name: 'name', url: '/today/name' },
  { name: 'salaf', url: '/today/salaf/6' },
  { name: 'riyad', url: '/today/riyad/1' },
  { name: 'newmuslim', url: '/today/newmuslim' },
  { name: 'translations', url: '/today/translations' },
  { name: 'ramadan', url: '/today/ramadan' },
  { name: 'wird', url: '/today/wird' },
  { name: 'book-usul', url: '/book/usul' },
  { name: 'note', url: '/quran/2/255', open: (p) => p.locator('button.rd-act', { hasText: 'ملاحظة' }).first().click() },
  { name: 'repeat', url: '/quran/2/255', open: (p) => p.locator('button.rd-act', { hasText: 'كرّر' }).first().click() },
  { name: 'city', url: '/today/times', open: (p) => p.locator('button.dt-place-btn').first().click() },
  { name: 'method', url: '/today/times', open: (p) => p.locator('button.dt-linkrow').first().click() },
  { name: 'goal-add', url: '/today/goals', open: (p) => p.locator('button.dt-btn.dt-btn-wide').first().click() },
  { name: 'report', url: '/sources', open: (p) => p.locator('button.sr-btn.sr-btn-primary').first().click() },
]
/** Sheets of an ayah need its text: without data/processed they are skipped, as this tree has no row to draw. */
const NEEDS_ROWS = ['note', 'repeat', 'ayah', 'ayah-sheet', 'book-usul']

test('the check itself: a raw control of each kind is named, a styled one is not', async ({ page }) => {
  mobileOnly()
  await page.setContent(`<button>ا</button><input type="text"><input type="search"><input type="time"><select><option>١</option></select>
    <textarea></textarea><input type="checkbox"><input type="radio"><input type="range"><button style="font:inherit;color:inherit">خط فقط</button>
    <main><button style="border:1px solid #c9a24a;background:#fff">أ</button><input style="border:1px solid #c9a24a;border-radius:9px">
    <select style="border:1px solid #c9a24a;background:#fff"></select><input type="checkbox" style="accent-color:#1e3a6b">
    <button style="border:0;background:transparent">ب</button><input type="radio" style="opacity:0"></main>`)
  const raw = await page.evaluate(rawControls)
  expect(raw.map((x) => x.split(' ')[0]).sort()).toEqual(
    ['button', 'button', 'input[checkbox]', 'input[radio]', 'input[range]', 'input[search]', 'input[text]', 'input[time]', 'select', 'textarea'].sort(),
  )
})

for (const s of [...SCREENS, ...MORE])
  test(`${s.name}: nothing in the browser's own look`, async ({ page }) => {
    mobileOnly()
    test.skip(!HAVE_ROWS && NEEDS_ROWS.includes(s.name), 'data/processed is not in this tree')
    await open(page, s)
    await shot(page, s.name)
    // Something to check: every screen has a way out at least.
    expect(await page.locator('button:visible, a:visible').count(), 'nothing drawn').toBeGreaterThan(0)
    const raw = await page.evaluate(rawControls)
    expect(raw, raw.join('\n')).toEqual([])
  })

test('the Hajj lesson: «استمع» and «شارك العلم» as the wudu lesson’s', async ({ page }) => {
  mobileOnly()
  const LOOK = ['display', 'minHeight', 'borderTopWidth', 'borderTopStyle', 'borderTopLeftRadius', 'backgroundColor', 'color', 'fontSize', 'paddingInlineStart', 'gap']
  const look = async (lesson: string) => {
    await load(page, { name: lesson, url: `/today/lesson/${lesson}` }, 'ar')
    const root = page.locator(`#lsn-${lesson}`)
    await expect(root.locator('.hear-btn').first()).toBeVisible()
    const out: Record<string, unknown> = {}
    for (const sel of ['.hear-btn', '.hear-in', '.cd-make']) {
      const el = root.locator(sel).first()
      if (await el.count()) out[sel] = await el.evaluate((e, keys) => Object.fromEntries(keys.map((k) => [k, (getComputedStyle(e) as unknown as Record<string, string>)[k]])), LOOK)
    }
    return out
  }
  await setup(page, 'ar', 'md', [])
  if (HAVE_ROWS) await workerRoutes(page)
  const wudu = await look('wudu')
  expect(Object.keys(wudu)).toContain('.hear-in')
  expect(await look('hajj')).toEqual(wudu)
})

for (const aya of [5, 255])
  test(`2:${aya}: 8 px between the sura's two fields and the first line's marks`, async ({ page }) => {
    mobileOnly()
    test.skip(!HAVE_ROWS, 'data/processed is not in this tree')
    await open(page, { name: 'ayah', url: `/quran/2/${aya}` })
    const box = page.locator('.rd-ayah-box').first()
    // the ayah's own line, by words (the Complex's layer) or whole (a tree without that layer)
    await expect(box.locator('p.sacred[data-ayah]')).toBeVisible()
    await shot(page, `frame-2-${aya}`)
    const { gaps } = await inkGaps(page, box)
    // a block is named «<its class>: <its text>» (ink-gaps.ts), these two with no class
    const under = gaps.filter((g) => /^[^:]*: *(ترتيبها|آياتها)/.test(g.upper))
    expect(new Set(under.map((g) => g.upper)).size, JSON.stringify(gaps)).toBe(2)
    for (const g of under) expect(g.gap, `«${g.upper}» over «${g.lower.slice(0, 30)}»`).toBeGreaterThanOrEqual(8)
  })

test('no page with nothing on it: the words’ address goes home, a saying out of the list shows the day’s', async ({ page }) => {
  mobileOnly()
  await setup(page, 'ar', 'md', [])
  if (HAVE_ROWS) await workerRoutes(page)
  await page.goto('/today/words?lang=ar')
  await expect(page).toHaveURL(/\/\?lang=ar$/)
  await expect(page.locator('#q:visible, [data-testid=mihrab-settings]:visible').first()).toBeVisible()
  for (const u of ['/today/salaf/1', '/today/salaf/999/share']) {
    await page.goto(`${u}?lang=ar`)
    await expect(page.getByTestId('salaf-page')).toBeVisible()
    expect((await page.getByTestId('salaf-page').innerText()).length, u).toBeGreaterThan(60)
    await expect(page.locator('dialog.sheet[open]')).toHaveCount(0)
  }
})
