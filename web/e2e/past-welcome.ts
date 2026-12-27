import { expect, type Page } from '@playwright/test'

// The app shows the welcome page on every launch on its home (Talal, 1 November 12:31, add-on 0072-add62 §1). The specs
// that run the build as the iOS/Android app (a faked Capacitor platform) are about what lies behind it: whenever the
// page is up, «ابدأ» is pressed, as the reader does, before the test's next action or assertion.
export async function pastWelcome(page: Page) {
  await page.addLocatorHandler(page.getByTestId('welcome-start'), (start) => start.click())
  await pastJourney(page)
}

// After «ابدأ» the first opening of 1.4.0 tells what is newly on (v2/journey/Journey.tsx; e2e/first-open-1227.spec.ts is about it). The
// other specs are about the app of a person who keeps what they had: each new thing turned off, then «لاحقًا», as such a person does.
export async function keepWhatWas(page: Page) {
  const on = page.getByTestId('journey').getByRole('switch', { checked: true })
  for (let n = await on.count(); n > 0; n--) await on.first().click()
  await page.getByTestId('journey-later').click()
}
/** The same whenever that page is up, before the test's next action or assertion. */
export const pastJourney = (page: Page) => page.addLocatorHandler(page.getByTestId('journey-later'), () => keepWhatWas(page))
/** After «ابدأ», with `pastJourney` on: the app is closed to the finger and the keys from that moment, and the page over it comes a
 *  little later (it is read then). What a test does in between goes nowhere (a question filled in was dropped: 27 December 2026); no
 *  person can, the page being over the whole screen. */
export const appOpen = (page: Page) => expect(page.locator('.shell[inert]')).toHaveCount(0, { timeout: 20_000 })
