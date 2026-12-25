import { defineConfig } from '@playwright/test'

// End-to-end tests against BASE_URL, which must be given. Uses the installed Google Chrome: no browser download.
//   BASE_URL=http://localhost:8787 npx playwright test
// Never the live link (CLAUDE.md §13: no request to the live worker, no smoke tests on it): it used to be the default,
// and on 13 October a run without BASE_URL opened its pages (reply 0043 ج; STATUS 21:15). Refused here.
const BASE_URL = process.env.BASE_URL ?? ''
if (!/^https?:\/\//.test(BASE_URL) || /\/\/i-muslim\.alkhammashtalal\.workers\.dev/.test(BASE_URL)) {
  throw new Error('BASE_URL: give a local or next address; the live link is refused (CLAUDE.md §13)')
}
// The welcome page shows on the first run only (0048-add2): the tests start as a reader who has pressed «ابدأ»;
// e2e/v2-0048-welcome.spec.ts starts from nothing instead.
export const WELCOMED = { cookies: [], origins: [{ origin: new URL(BASE_URL).origin, localStorage: [{ name: 'muslim.welcome.v1', value: '1' }] }] }
// For the painted pages' own specs (`test.use({ storageState: ORNATE })`): «مزخرف» chosen on the phone. In a build with «حبر» it is «حبر»
// that opens where nothing was chosen (theme/ink-prefs.ts STYLE_DEFAULT), and its page stands in the painted one's place.
export const ORNATE = { cookies: [], origins: [{ origin: new URL(BASE_URL).origin, localStorage: [{ name: 'muslim.welcome.v1', value: '1' }, { name: 'muslim.style.v1', value: '{"style":"ornate","appearance":"auto"}' }] }] }
//   ADMIN_TOKEN=… npx playwright test   # skips the daily limit only while the admin routes are open
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    channel: 'chrome',
    // GitHub's headless Linux browser fits its glyphs to whole points («full» hinting, its default); a phone's never does.
    ...(process.platform === 'linux' ? { launchOptions: { args: ['--font-render-hinting=none'] } } : {}),
    locale: 'ar',
    colorScheme: 'light',
    serviceWorkers: 'allow',
    storageState: WELCOMED,
    // Optional: with ADMIN_TOKEN set, questions skip the daily limit, but only while the Worker runs with
    // ADMIN_ENABLED=true (worker/src/ask.ts; unit-tested). Against the normal production build it changes nothing.
    ...(process.env.ADMIN_TOKEN ? { extraHTTPHeaders: { authorization: `Bearer ${process.env.ADMIN_TOKEN}` } } : {}),
  },
  projects: [
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
})
