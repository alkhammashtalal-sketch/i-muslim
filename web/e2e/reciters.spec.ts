import { expect, test } from '@playwright/test'
import create from './fixtures/answer-create.json' with { type: 'json' }
import config from '../src/config/recitation.json' with { type: 'json' }
import { ALL_RECITERS } from './helpers/all-reciters'
import { fakeRecitation } from './helpers/fake-recitation'
import { noTip } from './helpers/no-tip'
import { textView } from './helpers/text-view'
import { openSettings } from './helpers/look'
import { closeSheet, openCredit, openRow } from './helpers/reader-options'
// The options of the text reader are the rows of «…» since its new screen (approved by Talal 24 December, reader-1224):
// what was pressed before the first ayah is opened from there; what each sheet holds is checked as before.

// Several reciters by name (command 20). Nothing real is fetched from mp3quran: fake-recitation.ts answers every
// request with a local silent file, so the reciter's server in each request shows whose recording was asked for.
//   BASE_URL=http://localhost:8787 npx playwright test e2e/reciters.spec.ts --project=mobile

test.use({ serviceWorkers: 'block' })
// The answer's first-time tip (V2 c20) is not what these tests are about.
// The sura view's own listen bar (the new reader's pages: reader-build-0072.spec.ts).
test.beforeEach(async ({ page }) => {
  await noTip(page)
  await textView(page)
})
const [first, second] = config.reciters
const folder = (server: string) => new URL(server).pathname

test('the Mushaf: «القارئ» in «…» (reader-1224; under «استمع» since reply 0047 §4), changed while reciting from the same ayah, kept on the device', async ({ page }) => {
  const mp3 = await fakeRecitation(page, { timing: () => Array.from({ length: 7 }, (_, i): [number, number, number] => [i + 1, 300 + i * 900, 1200 + i * 900]) })
  await page.goto('/quran/1?lang=ar')
  await expect(await openCredit(page)).toHaveText(`التلاوة بصوت ${first.name.ar} · موقع إم بي ثري قرآن`)
  await closeSheet(page)
  await page.locator('.listen-bar .listen-main').click()
  await expect(page.locator('#a-2.is-reciting')).toBeVisible({ timeout: 10_000 })
  expect(mp3.some((u) => u.includes(folder(first.server)))).toBe(true)

  await openRow(page, 'reciter')
  const picker = page.locator('dialog.sheet[open]', { has: page.locator('.np-picker') })
  await expect(picker.locator('.np-pick')).toHaveCount(ALL_RECITERS.length)
  await expect(picker.locator('.np-pick[aria-pressed="true"]')).toContainText(first.name.ar)
  await picker.locator('.np-pick', { hasText: second.name.ar }).click()
  await expect(picker).toHaveCount(0)
  await expect(page.locator('.listen-bar .rdr-who b')).toHaveText(second.name.ar)
  await expect(await openCredit(page)).toHaveText(`التلاوة بصوت ${second.name.ar} · موقع إم بي ثري قرآن`)
  await closeSheet(page)
  await expect.poll(() => mp3.some((u) => u.includes(`${folder(second.server)}001.mp3`))).toBe(true)
  // It goes on (from the ayah that was being recited, not from the start of the sura).
  await expect(page.locator('.listen-bar .listen-main')).toHaveAccessibleName('إيقاف مؤقت')
  await expect(page.locator('#a-1.is-reciting')).toHaveCount(0)
  await page.locator('.listen-bar .listen-stop').click()

  await page.reload()
  await openRow(page, 'reciter')
  await expect(page.locator('dialog.sheet[open] .np-pick[aria-pressed="true"]')).toContainText(second.name.ar)
})

test('the name in the ayah sheet, the answer card and the settings; English names in English', async ({ page }) => {
  // Each ayah 7 s of the 8 s silent file: the default half second could end before «إيقاف» was pressed on a loaded
  // Mac, and the button (shown only while reciting) went with it (item gatefix-0072-3, desktop, 60 s).
  await fakeRecitation(page, { timing: () => Array.from({ length: 300 }, (_, i): [number, number, number] => [i + 1, 500, 7500]) })
  await page.route('**/api/ask', (r) => r.fulfill({ json: create }))
  await page.route('**/api/explain', (r) => r.fulfill({ status: 404, json: { error: 'not_found' } }))
  await page.goto('/quran/51/56?lang=ar')
  const sheet = page.locator('dialog.sheet[open]')
  await sheet.locator('.rd-listen .listen-main').click()
  await expect(sheet.locator('.listen-credit a')).toHaveText(`التلاوة بصوت ${first.name.ar} · موقع إم بي ثري قرآن`)
  await sheet.locator('.listen-stop').click()
  await page.keyboard.press('Escape')

  await page.goto('/?lang=ar')
  await page.locator('#q').fill('لماذا خلق الله الإنسان؟')
  await page.locator('button.send').click()
  const card = page.locator('.turn').last().locator('article.card')
  // The one listen button under the ayah (add-on 0072-add14): pressed again, it stops.
  const listen = card.locator('.frame-listen-row .hear-btn').first()
  await listen.click()
  await expect(card.locator('.listen-credit a').first()).toBeVisible()
  await expect(page.locator('.turn').last().locator('.listen-credit a')).toHaveText(`التلاوة بصوت ${first.name.ar} · موقع إم بي ثري قرآن`)
  await listen.click()

  await page.goto('/quran/1?lang=en')
  await expect(await openCredit(page)).toHaveText(`Recited by ${first.name.en} · mp3quran.net`)
  await closeSheet(page)
  await openRow(page, 'reciter')
  await expect(page.locator('dialog.sheet[open] .np-pick').first()).toContainText(first.name.en!)
  await page.keyboard.press('Escape')

  await page.goto('/?lang=ar')
  await openSettings(page)
  const settings = page.locator('dialog.sheet[open]')
  // A row with his photo and name that opens «القرّاء» (reply 0047 §1), no longer a select.
  await expect(settings.getByTestId('set-reciter')).toContainText(first.name.ar)
})
