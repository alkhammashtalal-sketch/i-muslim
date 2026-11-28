// iPhone Duo's inner display (add-on 0072-add260 §2.3): the column's side safe areas go to the screen's edges only in an
// iPhone app's scene wider than tall (measured on the iOS 27.1 simulator: 951 × 669 pt open, 466 × 678 closed, the
// status bar on the right, a side inset of 84 px). No other iPhone, no iPad, no Android and no browser gets it.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { wideIPhoneScene } from '../../web/src/components/bleed'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const IPAD = 'Mozilla/5.0 (iPad; CPU OS 27_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'

describe('wideIPhoneScene (add-on 0072-add260 §2.3)', () => {
  it('is the iPhone app open on iPhone Duo, and nothing else', () => {
    expect(wideIPhoneScene(951, 669, IPHONE, 'ios')).toBe(true)
    // closed, and every other iPhone (portrait-only): 466 × 678, 440 × 956 (16 Pro Max), 375 × 667 (SE)
    for (const [w, h] of [[466, 678], [440, 956], [375, 667]]) expect(wideIPhoneScene(w, h, IPHONE, 'ios')).toBe(false)
    // the iPad, Android and a browser, wide or not
    expect(wideIPhoneScene(1194, 834, IPAD, 'ios')).toBe(false)
    expect(wideIPhoneScene(915, 412, ANDROID, 'android')).toBe(false)
    expect(wideIPhoneScene(951, 669, IPHONE, 'web')).toBe(false)
    expect(wideIPhoneScene(951, 669, IPHONE, undefined)).toBe(false)
  })

  it('the CSS acts only under data-wide-scene with data-bleed, on the column’s side padding', () => {
    const css = fs.readFileSync(path.resolve(import.meta.dirname, '../../web/src/styles/app.css'), 'utf8')
    const rules = [...css.matchAll(/([^{}]*data-wide-scene[^{}]*)\{([^}]*)\}/g)]
    expect(rules.length).toBe(1)
    expect(rules[0][1].replace(/\/\*[\s\S]*?\*\//g, '').trim()).toBe(':root[data-wide-scene][data-bleed] .column')
    expect(rules[0][2].match(/^\s*([a-z-]+):/gm)?.map((x) => x.trim())).toEqual(['padding-left:', 'padding-right:'])
  })
})
