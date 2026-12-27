// A question asked on the home, answered in «حبر» at the home's own address (27 December 2026): the page is «اسأل», a page of the style,
// so the style's shared rules stand on it as they do at «/ask». Until then the root kept the home's mark there, and the texts' names
// stood in the other look's white pill, tighter than their words, and the commentaries in frames. Red before its repair.
//   the mark is off with the reply, and off after the settings opened and closed over it; it is back with the home by each way back, in the
//   same run of the app (Android's button; a new conversation and back); and the bars say the night or the day of what shows;
//   the texts' names and the commentaries with no ground, no edge and no shadow but the chosen one's gold line, the same as at «/ask».
//   cd web && RELEASE_FLAGS=premium npx vite --port <p>
//   BASE_URL=http://127.0.0.1:<p> npx playwright test e2e/ask-ink-home-1227.spec.ts --project=mobile
import { expect, test, type Page } from '@playwright/test'
import { load, SCREENS, setup } from './helpers/audit-screens'

// the switches of its screens, for the gate: VITE_THEME_INK=on VITE_POLISH_ASK=on
test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block' })

/** The page's word to the phone's bars: «dark» or «light» (index.html's own on the home). */
const scheme = (page: Page) => page.evaluate(() => document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!.content)
const homeMark = (page: Page) => page.evaluate(() => document.documentElement.hasAttribute('data-ink-home'))
/** What is drawn round each of the texts' names and the commentaries of the reply. */
const dress = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.aq-reply [role="tab"], .aq-reply .v2-chip')].map((e) => {
      const s = getComputedStyle(e)
      return { on: e.getAttribute('aria-selected') === 'true', tab: e.matches('[role="tab"]'), ground: s.backgroundColor, edge: s.borderTopWidth, shadow: s.boxShadow }
    }),
  )

for (const at of ['light', 'dark'] as const) {
  test(`an answer asked on the home wears the whole of «حبر» (${at})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: at, reducedMotion: 'reduce' })
    await setup(page, 'ar', 'md', [])
    await page.addInitScript((dark) => localStorage.setItem('muslim.style.v1', JSON.stringify({ style: 'ink', appearance: dark ? 'dark' : 'light' })), at === 'dark')
    const answer = SCREENS.find((s) => s.name === 'answer')!
    await load(page, { ...answer, open: undefined }, 'ar')
    expect(await homeMark(page), 'the home has its mark').toBe(true)
    await answer.open!(page)
    expect(new URL(page.url()).pathname).toBe('/')
    await expect(page.getByTestId('ask-ink')).toBeVisible()
    expect(await homeMark(page), 'the reply is a page of the style').toBe(false)
    expect(await scheme(page)).toBe(at)
    const own = await dress(page)
    expect(own.filter((x) => x.tab).length).toBeGreaterThan(1)
    for (const x of own) {
      expect(x.ground, JSON.stringify(x)).toBe('rgba(0, 0, 0, 0)')
      expect(x.edge, JSON.stringify(x)).toBe('0px')
      if (!x.on) expect(x.shadow, JSON.stringify(x)).toBe('none')
      else expect(x.shadow, JSON.stringify(x)).toMatch(/inset$/)
    }
    // the settings over it, and closed: still a page of the style
    await page.getByTestId('aq-settings').click()
    await expect(page.locator('dialog[open]')).toBeVisible()
    expect(await homeMark(page)).toBe(false)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(await homeMark(page), 'after the settings closed').toBe(false)
    // a new conversation is the page itself (`/ask`); back from it, the home with its mark
    await page.getByTestId('aq-new').click()
    await expect(page).toHaveURL(/\/ask/)
    await expect(page.getByTestId('ask-ink')).toBeVisible()
    expect(await homeMark(page), 'a new conversation').toBe(false)
    await page.goBack()
    await expect(page.getByTestId('ask-ink')).toHaveCount(0)
    await expect(page.locator('#q:visible')).toBeVisible()
    expect(await homeMark(page), 'back from it').toBe(true)
    expect(await scheme(page)).toBe('light')
    // asked again, and Android's button on the reply (native/android/back.ts): the home with its mark, and no reload in any of it
    await answer.open!(page)
    await expect(page.getByTestId('ask-ink')).toBeVisible()
    expect(await homeMark(page)).toBe(false)
    await page.evaluate(() => window.dispatchEvent(new Event('muslim:answer-back')))
    await expect(page.getByTestId('ask-ink')).toHaveCount(0)
    expect(await homeMark(page), 'after the phone’s back').toBe(true)
  })
}
