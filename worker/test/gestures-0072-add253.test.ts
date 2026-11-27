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
const drag = web('src/paging/drag.ts')
const turnHook = web('src/paging/usePageTurn.ts')
/** A constant object of the sheet's, read from its source (the sheet itself needs the DOM and its stylesheets). */
const constOf = (name: string): Record<string, number> => {
  const m = sheet.match(new RegExp(`export const ${name} = \\{([^}]*)\\} as const`))
  if (!m) throw new Error(`no ${name}`)
  return Object.fromEntries(m[1].split(',').map((kv) => kv.split(':').map((x) => x.trim())).map(([k, v]) => [k, Number(v)]))
}
const FAN_MOTION = constOf('FAN_MOTION')
const FAN = constOf('FAN')
const TURN_MOTION = (() => {
  const m = drag.match(/export const TURN_MOTION = \{([^}]*)\} as const/)
  if (!m) throw new Error('no TURN_MOTION')
  return Object.fromEntries(m[1].split(',').map((kv) => kv.split(':').map((x) => x.trim())).map(([k, v]) => [k, Number(v)])) as Record<string, number>
})()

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

  it('takes the touch from the sheet once the first move is across (a non-passive touchmove, paging/drag.ts)', () => {
    expect(drag).toMatch(/addEventListener\('touchmove', move, \{ passive: false \}\)/)
    expect(drag).toMatch(/if \(lock === 'x' && e\.cancelable\) e\.preventDefault\(\)/)
    expect(sheet).toMatch(/import \{ lockAcross, releaseTo \} from '\.\.\/\.\.\/paging\/drag'/)
    expect(sheet).toMatch(/lockAcross\(el, \{/)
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

// Talal's decision of 26 November 23:03: «تقليب صفحات الأسماء والآية والمصحف يتبع الإصبع مثل بطاقات add253».
describe('the page turns follow the finger by the fan’s gesture system (Talal 26 Nov 23:03)', () => {
  const names = web('src/v2/daily/names/NamePage.tsx')
  const ayah = web('src/quran/AyahSheet.tsx')
  const mushaf = web('src/quran/mushaf/MushafReader.tsx')

  it('is one system: the same library, the same release rule and the same motion as the fan', () => {
    expect(turnHook).toMatch(/import \{ useDrag \} from '@use-gesture\/react'/)
    expect(turnHook).toMatch(/import \{ lockAcross, releaseTo, TURN_EASE, TURN_MOTION \} from '\.\/drag'/)
    expect(turnHook).toMatch(/axis: 'x', filterTaps: true/)
    expect(sheet).toMatch(/releaseTo\(p, drag\.current\.from, v, Math\.abs\(vx\)\)/)
    for (const k of ['user', 'fling', 'flick', 'rubber']) expect(FAN_MOTION[k]).toBe(TURN_MOTION[k])
    expect(TURN_MOTION.user).toBeGreaterThanOrEqual(250)
    expect(TURN_MOTION.user).toBeLessThanOrEqual(350)
    // no hand-made pointer loop and no React state a move
    expect(turnHook).not.toMatch(/addEventListener\('pointermove'/)
    expect(turnHook).toMatch(/frame\.current = requestAnimationFrame\(\(\) => \{\s*if \(st\.current\.phase === 'drag'\) put\(el, st\.current\.x\)/)
  })

  it('follows the finger 1:1 (the finger’s own distance, from where the page is drawn)', () => {
    expect(turnHook).toMatch(/let off = s\.base \+ \(x - x0\)/)
    expect(turnHook).toMatch(/translate3d\(\$\{x\.toFixed\(1\)\}px, 0, 0\)/)
  })

  it('settles by transform alone in the person’s 300 ms, and is a plain switch under «تقليل الحركة»', () => {
    expect(turnHook).toMatch(/`transform \$\{Math\.round\(ms\)\}ms \$\{ease\}`/)
    expect(turnHook).toMatch(/if \(stillNow\(\)\) \{\s*\/\/ a plain switch, at once\s*rest\(el\)/)
  })

  it('turns the Names pages, the ayah sheet and the mushaf’s pages, with their reading directions', () => {
    expect(names).toMatch(/usePageTurn\(pageRef, \{/)
    expect(names).not.toMatch(/useSwipe/)
    expect(names).toMatch(/nextSide: \(\) => \(document\.documentElement\.dir === 'rtl' \? 1 : -1\)/)
    expect(ayah).toMatch(/usePageTurn\(bodyRef, \{/)
    expect(ayah).not.toMatch(/onTouchEnd=/)
    expect(ayah).toMatch(/nextSide: \(\) => \(document\.documentElement\.dir === 'rtl' \? 1 : -1\)/)
    expect(mushaf).toMatch(/usePageTurn\(box, \{/)
    expect(mushaf).not.toMatch(/onPointerUp=\{onUp\}/)
    // the mushaf turns from the right in every language, as a printed mushaf
    expect(mushaf).toMatch(/nextSide: \(\) => 1,/)
  })

  it('keeps the scroll down and the pinch where they were, and never the double tap', () => {
    // on the still view, never on the page that moves (WebKit held the first frame of each drag about a second when the
    // moving element had its own touch-action: the iOS simulator soak of 27 November)
    expect(appCss).toMatch(/\.pg-view \{\s*overflow-x: clip;\s*touch-action: pan-y pinch-zoom;\s*\}/)
    expect(appCss).not.toMatch(/\.pg-turn \{/)
    const mcss = web('src/quran/mushaf/mushaf.css')
    expect(mcss).toMatch(/\.mr-pages \{[^}]*touch-action: pan-y;/)
    expect(mcss).not.toMatch(/\.mr-turn \{[^}]*touch-action/)
  })
})
