import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { known, load, SCREENS, setup } from './helpers/audit-screens'

// Each language's own digits (add-on 0072-add152 §1, Talal: «تكون نفس أرقام اللغة»). For each of the ten interface
// languages, every screen of the visual audit (e2e/helpers/audit-screens.ts) at 390×844: no digit of another numbering
// system in the interface's text (e2e/visual-audit-check.ts digits: Arabic ٠١٢, Urdu ۰۱۲, Bengali ০১২, the others
// Latin), and the language's own digits are seen (the day card's dates, the reader's numbers …). Quoted source texts
// keep their digits (the known list, e2e/visual-audit-known.json, each with its reason).
//   DIGITS_LANGS=ur,bn AUDIT_SCREENS=home,sura BASE_URL=http://localhost:<port> \
//     npx playwright test e2e/v2-0072-digits.spec.ts --project=mobile --workers=3
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })
test.describe.configure({ mode: 'parallel' })

const LANGS = (process.env.DIGITS_LANGS ?? 'ar,en,ur,id,ms,tr,fr,es,bn,hi').split(',')
const OUT = process.env.AUDIT_OUT ?? path.resolve('test-results/visual-audit')
const OWN: Record<string, RegExp> = { ar: /[٠-٩]/g, ur: /[۰-۹]/g, bn: /[০-৯]/g }

for (const lang of LANGS)
  test(`digits: ${lang}, every screen in its own digits`, async ({ page }) => {
    test.skip(test.info().project.name !== 'mobile', 'one project: the size is set here')
    test.setTimeout(900_000)
    const failures: string[] = []
    await setup(page, lang, 'md', failures)
    await page.setViewportSize({ width: 390, height: 844 })
    const found: string[] = []
    let own = 0
    for (const s of SCREENS.filter((x) => !process.env.AUDIT_SCREENS || process.env.AUDIT_SCREENS.split(',').includes(x.name))) {
      const ok = await load(page, s, lang)
        .then(() => true)
        .catch((e) => (found.push(`${s.name}: could not open (${String(e).slice(0, 120)})`), false))
      if (!ok) continue
      for (const x of await page.evaluate((l) => (window as unknown as { __va_digits: (l: string) => string[] }).__va_digits(l), lang)) found.push(`${s.name}: ${x}`)
      const text = await page.evaluate(() => document.body.innerText)
      own += (text.match(OWN[lang] ?? /[0-9]/g) ?? []).length
    }
    const all = [...new Set(found)]
    fs.mkdirSync(OUT, { recursive: true })
    fs.writeFileSync(path.join(OUT, `digits-${lang}.json`), JSON.stringify({ found: all, own, failures }, null, 1))
    expect(own, 'the language’s own digits are seen').toBeGreaterThan(20)
    const open = all.filter((x) => !known(x))
    expect(open, open.slice(0, 60).join('\n')).toEqual([])
  })
