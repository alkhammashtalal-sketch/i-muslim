import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { check } from './fit-check'
import { frames } from './helpers/frames'
import { known, load, SCREENS, setup } from './helpers/audit-screens'

// The visual and press audit before 1.2 (add-on 0072-add151 §2, Talal: «ما يكون فيه تشوه بصري، أو زر ما يشتغل»).
// Every screen, in Arabic, English and Urdu:
//   geometry  at 320×568, 360×640, 375×667, 390×844, 412×915, 430×932 and the iPad's 1180×820, every touchable element
//             (e2e/visual-audit-check.ts geometry): whole on the screen once brought to its middle, nothing over its
//             centre (the floating bar, a header, a sheet), an icon-only control's icon in its middle (1.5 px), 44×44 at
//             least, no text running out of it, no <button> that is a grid holding an icon (WebView 74 draws its icon
//             at the start), no two overlapping; the digits of the interface language; and the fit sweep's checks
//             (e2e/fit-check.ts: text wider than its box, cut, out of its card);
//   large     the same at the app's largest text step («كبير», data-font=lg) at 320 and 390 wide;
//   press     at 390×844, each touchable element pressed once: it must change something (the address, a sheet or
//             dialog, an aria state or a checked control, the page itself, a sound, a share or copy), with no console
//             error and no failed request after it. Each control without an effect is listed.
// Findings go to AUDIT_OUT (a folder, default test-results/visual-audit) as JSON, one file per test. The test fails on any
// finding not in KNOWN below (each one there is a decision for Talal, or a measured exception, with its reason).
//   AUDIT_SCREENS=home,sura narrows the screens.
//   AUDIT_LANGS=ar,en,ur AUDIT_PARTS=geometry,large,press,dates BASE_URL=http://localhost:<port> \
//     npx playwright test e2e/v2-0072-visual-audit.spec.ts --project=mobile --workers=2
// About 25 minutes for the whole run on this Mac; each language and part is its own test, so --workers splits them.
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')
test.use({ serviceWorkers: 'block' })
test.describe.configure({ mode: 'parallel' })

const LANGS = (process.env.AUDIT_LANGS ?? 'ar,en,ur').split(',')
const PARTS = (process.env.AUDIT_PARTS ?? 'geometry,large,press,dates').split(',')
const OUT = process.env.AUDIT_OUT ?? path.resolve('test-results/visual-audit')
const SIZES: [number, number][] = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [1180, 820],
]
const save = (name: string, data: unknown) => {
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(data, null, 1))
}

for (const lang of LANGS) {
  if (PARTS.includes('geometry'))
    test(`geometry: ${lang}, every screen at the seven sizes`, async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'one project: the sizes are set here')
      test.setTimeout(1_800_000)
      const failures: string[] = []
      await setup(page, lang, 'md', failures)
      const found: string[] = []
      for (const s of SCREENS.filter((x) => !process.env.AUDIT_SCREENS || process.env.AUDIT_SCREENS.split(',').includes(x.name))) {
        await page.setViewportSize({ width: 390, height: 844 })
        await load(page, s, lang).catch((e) => found.push(`${s.name}: could not open (${String(e).slice(0, 120)})`))
        for (const [w, h] of SIZES) {
          await page.setViewportSize({ width: w, height: h })
          await page.waitForTimeout(250)
          await frames(page)
          const g = await page.evaluate((l) => (window as unknown as { __va_geometry: (l: string) => string[] }).__va_geometry(l), lang)
          const f = await page.evaluate(check)
          for (const x of [...g, ...f]) found.push(`${s.name} ${w}×${h}: ${x}`)
        }
      }
      const all = [...new Set(found)]
      save(`geometry-${lang}`, { found: all, failures })
      const open = all.filter((x) => !known(x))
      expect(open, open.slice(0, 60).join('\n')).toEqual([])
    })

  if (PARTS.includes('large'))
    test(`large text: ${lang}, every screen at «كبير» at 320 and 390 wide`, async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'one project: the sizes are set here')
      test.setTimeout(1_200_000)
      const failures: string[] = []
      await setup(page, lang, 'lg', failures)
      const found: string[] = []
      for (const s of SCREENS.filter((x) => !process.env.AUDIT_SCREENS || process.env.AUDIT_SCREENS.split(',').includes(x.name))) {
        await page.setViewportSize({ width: 390, height: 844 })
        await load(page, s, lang).catch((e) => found.push(`${s.name}: could not open (${String(e).slice(0, 120)})`))
        expect(await page.evaluate(() => document.documentElement.dataset.font)).toBe('lg')
        for (const [w, h] of [SIZES[0], SIZES[3]]) {
          await page.setViewportSize({ width: w, height: h })
          await page.waitForTimeout(250)
          await frames(page)
          const g = await page.evaluate((l) => (window as unknown as { __va_geometry: (l: string) => string[] }).__va_geometry(l), lang)
          const f = await page.evaluate(check)
          for (const x of [...g, ...f]) found.push(`${s.name} ${w}×${h} lg: ${x}`)
        }
      }
      const all = [...new Set(found)]
      save(`large-${lang}`, { found: all, failures })
      const open = all.filter((x) => !known(x))
      expect(open, open.slice(0, 60).join('\n')).toEqual([])
    })

  // The dates in the language's own words and digits (visual-158, add-on 0072-add158 §2.2): this Chrome, as Android's web
  // view, has no Pashto, Hausa, Somali or Bosnian dates, and fell back to the phone's language (an Arabic month in a
  // Hausa calendar, Pashto's numbers in Latin digits) or to the root locale's «2026 M11 9». web/src/i18n/digits.ts
  // gives each such language its stand-in; the calendar's heading and weekdays are checked here.
  if (PARTS.includes('dates'))
    test(`dates: ${lang}, the calendar's heading and weekdays in the language's words and digits`, async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'one project')
      const failures: string[] = []
      await setup(page, lang, 'md', failures)
      await load(page, { name: 'calendar', url: '/today/calendar' }, lang)
      const head = await page.locator('.dt-cal-head').innerText()
      const days = await page.locator('.dt-cal-grid, .dt-cal').first().innerText().catch(() => '')
      const text = `${head}\n${days.split('\n').slice(0, 7).join(' ')}`
      const arabicScript = ['ar', 'ur', 'fa', 'ps', 'ku'].includes(lang)
      expect(text, 'the root locale\'s stub month').not.toMatch(/\bM\d{1,2}\b/)
      if (arabicScript) expect(text, 'Latin digits in an Arabic-script interface').not.toMatch(/[0-9]/)
      else expect(text, 'Arabic letters in a date of a language not written in them').not.toMatch(/[\u0600-\u06FF]/)
    })

  if (PARTS.includes('press'))
    test(`press: ${lang}, every touchable element of every screen at 390×844`, async ({ page }) => {
      test.skip(test.info().project.name !== 'mobile', 'one project: the size is set here')
      test.setTimeout(3_600_000)
      const failures: string[] = []
      await setup(page, lang, 'md', failures)
      await page.setViewportSize({ width: 390, height: 844 })
      const rows: { screen: string; control: string; effect: string; errors: string[] }[] = []
      const SKIP = /tel:|mailto:|sms:/
      // A sample of what repeats: the header's and the bar's controls once in the run, and of a list's items (114 suras,
      // 286 ayah numbers) the first three of each kind on each screen.
      const once = new Set<string>()
      for (const s of SCREENS.filter((x) => !process.env.AUDIT_SCREENS || process.env.AUDIT_SCREENS.split(',').includes(x.name))) {
        let ok = await load(page, s, lang)
          .then(() => true)
          .catch(() => false)
        if (!ok) {
          rows.push({ screen: s.name, control: '(screen)', effect: 'could not open', errors: [] })
          continue
        }
        const base = await page.evaluate(() => (window as unknown as { __va_snapshot: () => { url: string; dialogs: number } }).__va_snapshot())
        const list = await page.evaluate(() => (window as unknown as { __va_touchables: () => { key: string; label: string; shared: boolean }[] }).__va_touchables())
        let dirty = false
        const kinds = new Map<string, number>()
        const sample = list.filter(({ key, shared }) => {
          if (shared) {
            if (once.has(key)) return false
            once.add(key)
            return true
          }
          const kind = key.split('|').slice(0, 2).join('|')
          kinds.set(kind, (kinds.get(kind) ?? 0) + 1)
          return kinds.get(kind)! <= 3
        })
        for (const { key, label } of sample) {
          if (dirty) {
            ok = await load(page, s, lang)
              .then(() => true)
              .catch(() => false)
            dirty = false
            if (!ok) break
          }
          let found = await page.evaluate((k) => (window as unknown as { __va_mark: (k: string) => boolean }).__va_mark(k), key)
          if (!found) {
            // Changed by the press before (a panel that opened in place): the screen afresh, and once more.
            await load(page, s, lang).catch(() => {})
            found = await page.evaluate((k) => (window as unknown as { __va_mark: (k: string) => boolean }).__va_mark(k), key)
          }
          if (!found) {
            rows.push({ screen: s.name, control: label, effect: 'gone (changed by an earlier press)', errors: [] })
            continue
          }
          const target = page.locator('[data-audit-target]')
          const href = await target.getAttribute('href', { timeout: 2000 }).catch(() => null)
          if (href && (SKIP.test(href) || /^https?:/.test(href))) {
            const ext = /^https?:/.test(href) && !href.includes('localhost')
            rows.push({ screen: s.name, control: label, effect: ext ? `link out: ${href.slice(0, 60)}` : `link: ${href.slice(0, 30)}`, errors: [] })
            continue
          }
          await target.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {})
          const before = await page.evaluate(() => (window as unknown as { __va_snapshot: () => unknown }).__va_snapshot())
          // A field takes the focus and the keyboard; the option already chosen (aria-checked, -selected, -pressed or
          // -current) stays chosen: neither is a control without an effect.
          // (a slow page on a loaded machine, the 286 ayat of al-Baqarah, took more than 2 s here and ended the whole
          // language's run: 10 s, and a miss reads as neither, visual-158)
          const chosen = await target
            .evaluate(
              (e) =>
                ['aria-checked', 'aria-selected', 'aria-pressed'].some((a) => e.getAttribute(a) === 'true') ||
                !!(e.getAttribute('aria-current') && e.getAttribute('aria-current') !== 'false') ||
                !!e.querySelector('input:checked'),
              undefined,
              { timeout: 10000 },
            )
            .catch(() => false)
          const field = await target
            .evaluate((e) => e.matches('input:not([type=radio]):not([type=checkbox]):not([type=button]), textarea, select'), undefined, { timeout: 10000 })
            .catch(() => false)
          const errs0 = failures.length
          const popup = page.waitForEvent('popup', { timeout: 900 }).then(() => true, () => false)
          const clicked = await target
            .click({ timeout: 6000 })
            .then(() => '')
            .catch((e: Error) => {
              if (/intercepts pointer events/.test(e.message)) return 'covered: ' + (e.message.match(/<[^>]+>/)?.[0] ?? '')
              // with the last thing it waited for: «Timeout exceeded» alone does not say why
              const log = e.message.split('\n').map((x) => x.trim()).filter(Boolean)
              return `not pressable: ${log[0].slice(0, 100)}${log.length > 1 ? ` (${log[log.length - 1].slice(0, 100)})` : ''}`
            })
          await page.waitForTimeout(600)
          const opened = await popup
          const state = { chosen, field, focused: await target.evaluate((e) => document.activeElement === e, undefined, { timeout: 1000 }).catch(() => false) }
          const after = (await page
            .evaluate(() => (window as unknown as { __va_snapshot: () => unknown }).__va_snapshot())
            .catch(() => null)) as { url: string; dialogs: number; aria: string; counts: string; muts: number; moved: string } | null
          const b = before as { url: string; dialogs: number; aria: string; counts: string; muts: number; moved: string }
          let effect = clicked
          if (!effect) {
            if (!after) effect = 'navigated (page reloaded)'
            else if (after.url !== b.url) effect = `route ${after.url.slice(0, 50)}`
            else if (after.dialogs !== b.dialogs) effect = after.dialogs > b.dialogs ? 'dialog opened' : 'dialog closed'
            else if (opened) effect = 'popup'
            else if (after.counts !== b.counts) effect = `counted ${after.counts}`
            else if (after.aria !== b.aria) effect = 'state changed'
            else if (after.muts > b.muts) effect = 'page changed'
            else if (after.moved && after.moved !== b.moved) effect = 'focus moved'
            else if (state.field && state.focused) effect = 'focus (a field to type in)'
            else if (state.chosen) effect = 'already the chosen one'
            else effect = 'NO EFFECT'
          }
          rows.push({ screen: s.name, control: label, effect, errors: failures.slice(errs0) })
          save(`press-${lang}`, { rows, failures })
          // Each press after one that changed anything starts from the screen afresh.
          if (!after || after.url !== base.url || after.dialogs !== base.dialogs || !/^(NO EFFECT|already|focus|link)/.test(effect)) dirty = true
        }
      }
      save(`press-${lang}`, { rows, failures })
      const bad = rows.filter((r) => (r.effect === 'NO EFFECT' || r.effect === 'could not open' || r.effect.startsWith('covered') || r.effect.startsWith('not pressable') || r.errors.length) && !known(`press ${r.effect} ${r.screen} ${r.control} ${r.errors.join(' ')}`))
      expect(
        bad.map((r) => `${r.screen}: ${r.control} → ${r.effect} ${r.errors.join(' | ')}`),
        `${bad.length} of ${rows.length} presses`,
      ).toEqual([])
    })
}
