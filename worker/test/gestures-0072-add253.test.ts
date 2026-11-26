// Add-on 0072-add253 §1 (Talal 26 November 11:03, cards-glitch-26nov.mp4): the «شارك العلم» fan's gestures, «التالي»'s
// timing and the double-tap zoom, held in the source. The behaviour itself is measured on the phone in
// web/e2e/gestures-0072-add253.spec.ts.
//   - the fan's drag is @use-gesture/react's (MIT; a pinned dependency, in docs/COMPONENTS.csv), not a hand-made
//     pointer loop; it writes the cards' transforms in the frame, with no React state a move;
//   - a move first across takes the touch (a non-passive touchmove that prevents the sheet's scroll);
//   - «التالي», «السابق», the keys and the release: 250–350 ms; transform, opacity and z-index only; none under
//     «تقليل الحركة»; only the cards within 3 of the middle in the page;
//   - no double-tap zoom anywhere (touch-action: manipulation on the page and every control), the pinch kept (the
//     viewport is not locked; the mushaf's pages and the sky keep their own values).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const web = (p: string) => readFileSync(new URL(`../../web/${p}`, import.meta.url), 'utf8')
const sheet = web('src/v2/cards/CardsSheet.tsx')
const fanCss = web('src/v2/cards/cards-fan.css')
const appCss = web('src/styles/app.css')
/** A constant object of the sheet's, read from its source (the sheet itself needs the DOM and its stylesheets). */
const constOf = (name: string): Record<string, number> => {
  const m = sheet.match(new RegExp(`export const ${name} = \\{([^}]*)\\} as const`))
  if (!m) throw new Error(`no ${name}`)
  return Object.fromEntries(m[1].split(',').map((kv) => kv.split(':').map((x) => x.trim())).map(([k, v]) => [k, Number(v)]))
}
const FAN_MOTION = constOf('FAN_MOTION')
const FAN = constOf('FAN')

describe('the fan’s drag (add253 §1.1)', () => {
  it('is @use-gesture/react’s, pinned, recorded with its licence', () => {
    const pkg = JSON.parse(web('package.json'))
    expect(pkg.dependencies['@use-gesture/react']).toMatch(/^\d+\.\d+\.\d+$/)
    expect(sheet).toMatch(/import \{ useDrag \} from '@use-gesture\/react'/)
    expect(sheet).toMatch(/useDrag\(/)
    expect(sheet).toMatch(/axis: 'x'/)
    const csv = readFileSync(new URL('../../docs/COMPONENTS.csv', import.meta.url), 'utf8')
    expect(csv).toMatch(/@use-gesture\/react 10\.3\.1[^\n]*,https:\/\/github\.com\/pmndrs\/use-gesture,[^\n]*MIT/)
  })

  it('has no hand-made window pointer loop and no React state a move', () => {
    expect(sheet).not.toMatch(/addEventListener\('pointermove'/)
    expect(sheet).not.toMatch(/setDrag\(/)
    // the move writes the transforms in an animation frame
    expect(sheet).toMatch(/requestAnimationFrame\(\(\) => \{\s*place\(pos\.current, 'drag'\)/)
  })

  it('follows the finger 1:1: a card’s step for the same pixels of the finger', () => {
    expect(sheet).toMatch(/drag\.current\.from - \(side \* mx\) \/ FAN\.step/)
  })

  it('takes the touch from the sheet once the first move is across (a non-passive touchmove)', () => {
    expect(sheet).toMatch(/addEventListener\('touchmove', move, \{ passive: false \}\)/)
    expect(sheet).toMatch(/if \(lock === 'x' && e\.cancelable\) e\.preventDefault\(\)/)
    expect(fanCss).toMatch(/\.cd-fan \{[^}]*touch-action: pan-y;/)
  })
})

describe('«التالي» and «السابق» (add253 §1.2)', () => {
  it('settle in 250–350 ms by transform, opacity and z-index, at once under «تقليل الحركة»', () => {
    expect(FAN_MOTION.user).toBeGreaterThanOrEqual(250)
    expect(FAN_MOTION.user).toBeLessThanOrEqual(350)
    const tr = sheet.match(/tr = `transform \$\{ms\}ms \$\{EASE\}, opacity \$\{fade\}ms ease, z-index \$\{ms\}ms[^`]*`/)
    expect(tr).not.toBeNull()
    expect(sheet).toMatch(/if \(!still && mode !== 'drag'\)/)
    // the buttons turn as the person’s move
    expect(sheet).toMatch(/onClick=\{\(\) => turnBy\(cur \+ 1\)\}/)
    expect(sheet).toMatch(/onClick=\{\(\) => turnBy\(cur - 1\)\}/)
  })

  it('draws only the cards within 3 of the middle', () => {
    expect(FAN_MOTION.window).toBe(3)
    expect(FAN_MOTION.window).toBeGreaterThan(FAN.gone + 0.5)
    expect(sheet).toMatch(/Math\.abs\(offOf\(k, win, total\)\) <= FAN_MOTION\.window\) near\.push\(k\)/)
    expect(sheet).toMatch(/\{near\.map\(\(k\) =>/)
  })

  it('fades the front card’s shadow across instead of moving it at the first frame', () => {
    expect(fanCss).not.toMatch(/\.cd-card\.is-on \{[^}]*box-shadow/)
    expect(fanCss).toMatch(/\.cd-card\.is-on::after \{\s*opacity: 1;/)
  })
})

describe('the double tap (add253 §1.3)', () => {
  it('zooms nowhere: touch-action manipulation on the page and the controls', () => {
    expect(appCss).toMatch(/html \{\s*touch-action: manipulation;\s*\}/)
    expect(appCss).toMatch(/button,[\s\S]*?\{\s*touch-action: manipulation;\s*\}/)
    expect(fanCss).toMatch(/\.cd-turn \{[^}]*touch-action: manipulation;/)
  })

  it('keeps the pinch: the viewport not locked, the mushaf and the sky keep their own', () => {
    const html = web('index.html')
    const meta = html.match(/<meta name="viewport" content="([^"]*)"/)![1]
    expect(meta).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale/)
    expect(web('src/quran/mushaf/mushaf.css')).toMatch(/\.mr-pages \{[^}]*touch-action: pan-y;/)
    expect(web('src/v2/home/sky/viewer/viewer.css')).toMatch(/touch-action: none;/)
    // the iOS web view adds no zoom setting of its own
    const vc = readFileSync(new URL('../../web/ios/App/App/AppViewController.swift', import.meta.url), 'utf8')
    expect(vc).not.toMatch(/maximumZoomScale|minimumZoomScale|zoomScale\s*=/)
  })
})
