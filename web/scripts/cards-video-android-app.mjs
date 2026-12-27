// «حفظ فيديو» (add-on 0072-add169 §٢) in the Android app itself, on a running emulator or device with the debug app
// installed (its web view can be inspected): the app opened at an ayah, «شارك العلم» opened, «حفظ فيديو» pressed; then
// the progress, the line «حُفظ الفيديو في الصور», the clip in the gallery (MediaStore, Movies) and the clip copied out.
// Heavy work: ~/.lock-sim (.claude/skills/heavy-locks).
//   node web/scripts/cards-video-android-app.mjs <out dir> [ayah, e.g. 112/1]
// Through Chrome's remote debugging of Android web views, driven by Playwright's Android support (experimental):
// https://developer.chrome.com/docs/devtools/remote-debugging/webviews , https://playwright.dev/docs/api/class-android
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { _android as android } from '@playwright/test'

const OUT = process.argv[2]
const AYAH = process.argv[3] ?? '112/1'
if (!OUT) throw new Error('cards-video-android-app.mjs <out dir> [ayah]')
const ADB = process.env.ADB ?? path.join(process.env.HOME, 'Library/Android/sdk/platform-tools/adb')
const PKG = 'com.alkhammashtalal.imuslim'
const adb = (...a) => execFileSync(ADB, a, { encoding: 'latin1', maxBuffer: 1 << 30 })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
fs.mkdirSync(OUT, { recursive: true })
const shot = (name) => fs.writeFileSync(path.join(OUT, name), execFileSync(ADB, ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }))

adb('shell', 'am', 'force-stop', PKG)
const before = adb('shell', 'content', 'query', '--uri', 'content://media/external/video/media', '--projection', '_id:_display_name:relative_path:duration:width:height')
adb('shell', 'am', 'start', '-n', `${PKG}/.MainActivity`)
const [device] = await android.devices()
if (!device) throw new Error('no device')
try {
  const view = await device.webView({ pkg: PKG }, { timeout: 60_000 })
  const page = await view.page()
  await page.waitForLoadState('domcontentloaded')
  await sleep(3000)
  // the welcome page shows at each opening (CLAUDE.md §8): «ابدأ»
  const start = page.getByTestId('welcome-start')
  if (await start.isVisible().catch(() => false)) await start.click()
  // and, at the first opening of 1.4.0, what is newly on (v2/journey): «لاحقًا»
  await page.getByTestId('journey-later').click({ timeout: 5_000 }).catch(() => undefined)
  await page.evaluate((a) => {
    history.pushState({}, '', `/quran/${a}?lang=ar`)
    dispatchEvent(new PopStateEvent('popstate'))
  }, AYAH)
  const panel = page.locator('dialog.sheet[open]')
  await panel.getByTestId('make-cards').click({ timeout: 30_000 })
  const fan = page.getByTestId('cards-preview')
  await fan.locator('[data-ready="true"]').or(page.locator('[data-testid="cards-preview"][data-ready="true"]')).first().waitFor({ timeout: 60_000 })
  const n = Number(await fan.getAttribute('data-count'))
  await page.getByTestId('cards-video').click()
  await page.getByTestId('cards-making').waitFor({ timeout: 10_000 })
  await page.getByTestId('cards-making').scrollIntoViewIfNeeded()
  const t0 = Date.now()
  let shotTaken = false
  for (;;) {
    const v = Number((await page.getByTestId('cards-making').getByRole('progressbar').getAttribute('aria-valuenow').catch(() => null)) ?? 100)
    if (!shotTaken && v >= 25) {
      shot('android-progress-ar.png')
      shotTaken = true
    }
    if (await page.getByTestId('cards-video-done').isVisible().catch(() => false)) break
    if (await page.getByTestId('cards-video-failed').isVisible().catch(() => false)) throw new Error('the video failed: ' + (await page.getByTestId('cards-video-failed').textContent()))
    if (Date.now() - t0 > 15 * 60_000) throw new Error('too long')
    await sleep(1000)
  }
  const ms = Date.now() - t0
  const done = page.getByTestId('cards-video-done')
  const saved = await done.getAttribute('data-saved')
  const text = await done.textContent()
  await done.scrollIntoViewIfNeeded()
  await sleep(500)
  shot('android-done-ar.png')
  const after = adb('shell', 'content', 'query', '--uri', 'content://media/external/video/media', '--projection', '_id:_display_name:relative_path:duration:width:height')
  const added = after.split('\n').filter((l) => l.startsWith('Row') && !before.includes(l.replace(/^Row: \d+ /, '')))
  const file = adb('shell', 'run-as', PKG, 'ls', 'cache/cards-video').trim().split(/\s+/).find((x) => x.endsWith('.mp4'))
  if (file) fs.writeFileSync(path.join(OUT, 'android-app-sample.mp4'), execFileSync(ADB, ['exec-out', 'run-as', PKG, 'cat', `cache/cards-video/${file}`], { maxBuffer: 1 << 30 }))
  const report = { ayah: AYAH, cards: n, saved, text, seconds: ms / 1000, gallery: added, file }
  fs.writeFileSync(path.join(OUT, 'android-app-sample.json'), JSON.stringify(report, null, 1) + '\n')
  console.log(JSON.stringify(report))
  if (saved !== 'saved' || !added.length) process.exitCode = 1
} finally {
  await device.close().catch(() => undefined)
}
