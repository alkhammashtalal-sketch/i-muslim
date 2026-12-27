// The app's content policy (style-src 'self', public/_headers) refuses a <style> element a script writes. The 1439 print's palettes were
// written in one: under the policy, which the tests' server does not send, the print stood in the font's first palette, by night too. Here on a
// page with the policy: the old way is refused, and the palettes hold, in a sheet the page adopts and, before iOS 16.4, in the app's own.
//   npx playwright test e2e/csp-styles-1227.spec.ts --project mobile
import fs from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({ bypassCSP: false, serviceWorkers: 'block' })
test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'one engine is enough'))
const POLICY = /Content-Security-Policy: (.*)/.exec(fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'))![1]

for (const adopts of [true, false]) {
  test(`the 1439 print's palettes hold under the app's policy, ${adopts ? 'in a sheet the page adopts' : 'in the app’s own sheet where a browser adopts none'}`, async ({ page }) => {
    expect(POLICY).toContain("style-src 'self'")
    await page.route('**/csp-page', (r) => r.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': POLICY }, body: '<!doctype html><title>x</title><link rel="stylesheet" href="/csp-page.css"><p>x</p>' }))
    await page.route('**/csp-page.css', (r) => r.fulfill({ contentType: 'text/css', body: 'p{color:rgb(1, 2, 3)}' }))
    if (!adopts) await page.addInitScript(() => delete (Document.prototype as { adoptedStyleSheets?: unknown }).adoptedStyleSheets)
    await page.goto('/csp-page')
    const seen = await page.evaluate(async () => {
      const el = document.createElement('style')
      el.textContent = 'p{color:rgb(9, 9, 9)}'
      document.head.append(el)
      const byStyle = getComputedStyle(document.querySelector('p')!).color
      el.remove()
      const { paletteName, hiddenPalette } = (await import('/src/quran/mushaf/palettes.ts' as string)) as typeof import('../src/quran/mushaf/palettes')
      const names = [paletteName('QCF v4 p50', 'off', 'night'), paletteName('QCF v4 p50', 'simple', 'cream'), hiddenPalette('QCF v4 p50'), paletteName('QCF v4 p50', 'off', 'night')]
      const sheets = [...document.styleSheets, ...((document as { adoptedStyleSheets?: CSSStyleSheet[] }).adoptedStyleSheets ?? [])]
      const rules = sheets.flatMap((s) => [...s.cssRules]).filter((r) => r.constructor.name === 'CSSFontPaletteValuesRule') as unknown as { name: string; basePalette: string; fontFamily: string }[]
      return { byStyle, names, rules: rules.map((r) => [r.name, r.basePalette, r.fontFamily.replace(/"/g, '')]) }
    })
    expect(seen.byStyle, 'a <style> of a script is refused').toBe('rgb(1, 2, 3)')
    expect(seen.names).toEqual(['--mp-QCFv4p50-off-night', '--mp-QCFv4p50-simple-cream', '--mp-QCFv4p50-hidden', '--mp-QCFv4p50-off-night'])
    expect(seen.rules).toEqual([
      ['--mp-QCFv4p50-off-night', '4', 'QCF v4 p50'],
      ['--mp-QCFv4p50-simple-cream', '0', 'QCF v4 p50'],
      ['--mp-QCFv4p50-hidden', '0', 'QCF v4 p50'],
    ])
  })
}
