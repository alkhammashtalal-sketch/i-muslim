// «يتوفر إصدار جديد» (build 44, relay/w1/topics/update-prompt.md): its two framed buttons, «حدّث الآن» and «لاحقًا»,
// centred by their ink (CLAUDE.md §8 «التوسيط البصري», Talal 3 Dec 09:43) in WebKit, the iPhone app's engine, whatever
// project runs the file: WebKit's canvas measureText leaves a mark out of the words' box where the font's anchors lift it
// (the tanween over the alef of «لاحقًا»), so before U5 the nudge put «لاحقًا» 2.25 px above its frame's middle; the
// tool now reads every text's ink from its paint (ink-centre.ts paintedInk, QUEUE A3). Chromium's measureText has the
// marks, so a Chromium run of this check would not have seen it.
// Normal and mandatory, day and night, in ar, en, a third right-to-left (ur) and left-to-right (fr) language, at 390 px.
// The measure is e2e/helpers/ink.ts inkCentred (each frame shot with and without its words; the pixels that differ are
// the ink), and the rule as U5 reads it: the ink's middle within 1.5 px of the frame's, up and down and
// across («لاحقًا» was 2.25 px above it). Each line also prints the gaps above and under the ink, which the QA gate
// (qa134-ink.spec.ts) holds to 1.5 px or 4 % of the frame's height apart.
// The screen is drawn by its approval-shot hook (update-shot.tsx), in TEST builds only, so the server must be one:
//   VITE_UPDATE_SHOT=1 npx vite --port 5871 & BASE_URL=http://localhost:5871 npx playwright test e2e/update-prompt-ink-144.spec.ts --project mobile
// (on a build without the hook the test skips, saying so). Playwright's WebKit: npx playwright install webkit.
import fs from 'node:fs'
import { expect, test, webkit } from '@playwright/test'
import { inkCentred } from './helpers/ink'

test.skip(({ isMobile }) => !isMobile, 'phone width: the mobile project')
test.skip(/workers\.dev/.test(process.env.BASE_URL ?? ''), 'previews only, never a deployed link')

const NOTES: Record<string, string[]> = {
  ar: ['مظاهر جديدة لودجت مسار الشمس.', 'إصلاحات صغيرة في المواقيت والقراءة.'],
  en: ['New looks for the Sun Path widget.', 'Small fixes to prayer times and reading.'],
}

for (const lang of ['ar', 'en', 'ur', 'fr'] as const)
  test(`update-prompt ink in WebKit: «حدّث الآن» and «لاحقًا» centred by their ink (${lang}, 390)`, async ({ baseURL }) => {
    test.skip(!fs.existsSync(webkit.executablePath()), 'Playwright WebKit is not installed (npx playwright install webkit)')
    // its own engine, not the project's (the config's `channel: 'chrome'` is the runner's default for every launch)
    const browser = await webkit.launch({ channel: undefined })
    try {
      const ctx = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, bypassCSP: true, serviceWorkers: 'block', locale: lang, timezoneId: 'Asia/Riyadh' })
      await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort())
      await ctx.addInitScript(() => localStorage.setItem('muslim.welcome.v1', '1'))
      const page = await ctx.newPage()
      const bad: string[] = []
      let n = 0
      const kinds = ['normal', 'mandatory'] as const
      for (const kind of kinds)
        for (const light of ['morning', 'night'] as const) {
          if (kind === 'mandatory' && lang !== 'ar' && lang !== 'en') continue
          const shot = { kind, light, lang, version: '1.4.0', notes: NOTES[lang] ?? [] }
          await page.goto(`/?update-shot=${encodeURIComponent(JSON.stringify(shot))}`)
          const shown = await page
            .getByTestId('update-prompt')
            .waitFor({ timeout: 20_000 })
            .then(() => true, () => false)
          test.skip(!shown, 'not a TEST build: the server must be started with VITE_UPDATE_SHOT=1 (update-shot.tsx)')
          await page.evaluate(() => document.fonts.ready)
          // the nudge's passes (use-ink.ts: now, when the fonts come, at most one in 120 ms)
          await page.waitForTimeout(1000)
          const { all: frames } = await inkCentred(page, page.locator('.up-btn, .up-later'), 'both')
          expect(frames.length, `${kind} ${light}: its buttons`).toBe(kind === 'normal' ? 2 : 1)
          for (const x of frames) {
            n++
            // the ink's middle less the frame's (down and to the right are positive)
            const dy = (x.above - x.under) / 2
            const dx = (x.start - x.end) / 2
            const off = Math.abs(dy) > 1.5 + 1e-6 || Math.abs(dx) > 1.5 + 1e-6
            console.log(`INK update ${kind} ${light} ${lang} «${x.label}» dy ${dy.toFixed(2)} dx ${dx.toFixed(2)} y ${x.above.toFixed(2)}/${x.under.toFixed(2)} x ${x.start.toFixed(2)}/${x.end.toFixed(2)} (frame ${x.h} px high)${off ? ' OFF' : ''}`)
            if (off) bad.push(`${kind} ${light} «${x.label}»: dy ${dy.toFixed(2)} dx ${dx.toFixed(2)} (above/under ${x.above.toFixed(2)}/${x.under.toFixed(2)} in ${x.h})`)
          }
        }
      expect(n).toBeGreaterThanOrEqual(lang === 'ar' || lang === 'en' ? 6 : 4)
      expect(bad, `${lang}: off the middle by their ink in WebKit`).toEqual([])
      await ctx.close()
    } finally {
      await browser.close()
    }
  })
