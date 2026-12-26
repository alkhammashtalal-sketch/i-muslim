import { expect, test } from '@playwright/test'
// A probe, never merged: why the counting line stands under the prayers' table in Russian on Linux (390 by 844), and in which face
// each language's next prayer is drawn there.
test.skip(({ isMobile }) => !isMobile, 'one project')
test.use({ serviceWorkers: 'block', timezoneId: 'Asia/Riyadh', bypassCSP: true })
const RIYADH = { lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city', country: 'SA' }
const EIDS = { eidFitr: { on: true, date: '2027-03-09' }, eidAdha: { on: true, date: '2027-05-16' } }
for (const lang of ['ar', 'en', 'ru', 'uz', 'de', 'tr', 'ta'])
  test(`the counting line, ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { top: 47, topMax: 47, bottom: 34, bottomMax: 34 } } as never)
    await page.clock.install({ time: new Date('2027-01-20T10:00:00+03:00') })
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
    await page.route('**/config/hijri.json', (r) => r.fulfill({ json: { offset: 0, occasions: EIDS } }))
    await page.addInitScript((p) => {
      localStorage.setItem('muslim.place.v1', JSON.stringify(p))
      localStorage.setItem('muslim.welcome.v1', '1')
    }, RIYADH)
    await page.goto(`/?lang=${lang}`)
    await page.waitForSelector('[data-testid=mihrab-occasion]')
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(600)
    const r = await page.evaluate(() => {
      const b = (q: string) => {
        const e = document.querySelector(q)
        const r = e?.getBoundingClientRect()
        return r ? [r.left, r.top, r.right, r.bottom].map((x) => +x.toFixed(2)) : null
      }
      const pg = document.querySelector<HTMLElement>('.mh-page')!
      const cs = getComputedStyle(pg)
      return { low: !!document.querySelector('.mh-occ-low > .mh-occ'), line: b('[data-testid=mihrab-occasion]'), hint: b('[data-testid=mihrab-kaaba-label]'), band: b('.mh-next .mh-band-svg > rect'), name: b('.mh-next-name'), when: b('.mh-next-in'), main: b('.mh-next-main'), bar: b('.v2-nav'), vars: ['--mh-when', '--mh-main', '--mh-under', '--mh-name', '--mh-cut'].map((v) => `${v} ${cs.getPropertyValue(v)}`), day: document.querySelector<HTMLElement>('.mh-next-in')?.dataset.day }
    })
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument')
    const faces: Record<string, string> = {}
    for (const q of ['.mh-next-name', '.mh-next-in', '[data-testid=mihrab-occasion]', '.mh-next .mh-band-title']) {
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: q })
      if (nodeId) faces[q] = (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.map((f) => `${f.familyName} ${f.glyphCount}`).join(', ')
    }
    console.log('FOUND ' + JSON.stringify({ page: 'line', lang, r, faces }))
    expect(true).toBe(true)
  })
