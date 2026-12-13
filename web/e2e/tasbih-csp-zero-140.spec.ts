// The current screen's large «٠» (item 4, fixed without the switch) under the app's own Content-Security-Policy, NOT
// bypassed (review of B11): the policy is public/_headers' line, set on the page as the Worker serves it; React sets
// the size through the CSSOM (style-src 'self' allows it, unlike a style attribute in the HTML). No violation, and
// the zero drawn at more than 100 px. A preview of a build (vite's dev server writes inline scripts of its own).
//   npx vite build && npx vite preview --port <port>
//   BASE_URL=http://127.0.0.1:<port> npx playwright test e2e/tasbih-csp-zero-140.spec.ts --project=mobile
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import { HAVE_ROWS, workerRoutes } from './helpers/worker-data'

test.skip(!process.env.BASE_URL || /workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never the live link')
test.skip(!HAVE_ROWS, 'the hadith rows (data/processed) are not on this machine')
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'phone widths: the mobile project'))
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh' })
test.setTimeout(180_000)

const here = path.dirname(fileURLToPath(import.meta.url))
const CSP = fs
  .readFileSync(path.join(here, '../public/_headers'), 'utf8')
  .split('\n')
  .find((l) => l.trim().startsWith('Content-Security-Policy:'))!
  .split('Content-Security-Policy:')[1]
  .trim()

test('«٠» large under the app’s own policy (style-src self), no violation', async ({ page }) => {
  expect(CSP).toMatch(/style-src 'self'(;|$)/)
  await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
  await workerRoutes(page, ['adhkar', 'hadith'])
  await page.route(
    (u) => u.pathname === '/today/tasbih',
    async (r) => {
      const res = await r.fetch()
      await r.fulfill({ response: res, headers: { ...res.headers(), 'content-security-policy': CSP } })
    },
  )
  await page.addInitScript(() => {
    localStorage.setItem('muslim.welcome.v1', '1')
    localStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar', fontSize: 'md', simple: false }))
    const w = window as unknown as { __v: string[] }
    w.__v = []
    document.addEventListener('securitypolicyviolation', (e) => w.__v.push(`${e.violatedDirective} ${e.blockedURI} ${e.sample}`))
  })
  await page.goto('/today/tasbih')
  const n = page.locator('.tasbih-ring .n')
  await expect(n).toHaveText('٠', { timeout: 90_000 })
  await expect(n).toHaveClass(/is-zero/)
  expect(parseFloat(await n.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThan(100)
  const v = await page.evaluate(() => (window as unknown as { __v: string[] }).__v)
  expect(v.filter((x) => /style-src/.test(x))).toEqual([])
})
