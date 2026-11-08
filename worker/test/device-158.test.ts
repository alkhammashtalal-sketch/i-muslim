// Add-on 0072-add158 §2.2, the device pass (relay/w1/0072-review-queue/device-158/README.md): what the Android 10
// emulator and the iPhone SE simulator showed, fixed at its root.
//   1. «اصنع كروت»: while the set's faces load (seconds on Android 10's WebView 74) the sheet said «اختر قسمًا واحدًا
//      على الأقل.» over an empty list of sections and blank designs, as if the person had to choose something. It now
//      says «تُصنع الكروت…» until the set and its faces are both there, as it did before the set came.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { setReady } from '../../web/src/v2/cards/model'

describe('the cards sheet shows its set only once its faces are loaded (device pass add158 §2.2)', () => {
  const deck = { title: 'البقرة: ١' }
  it('no set yet: not ready', () => {
    expect(setReady(null, null)).toBe(false)
  })
  it('the set came, its faces not loaded yet: not ready (the sheet says «تُصنع الكروت…», not «اختر قسمًا…»)', () => {
    expect(setReady(deck, null)).toBe(false)
  })
  it('the faces loaded for another set (the sheet reopened on a new text): not ready', () => {
    expect(setReady(deck, { title: 'آية اليوم' })).toBe(false)
  })
  it('the set and its faces: ready', () => {
    expect(setReady(deck, deck)).toBe(true)
  })
  it('the sheet takes its body from it: the «making» line until ready', () => {
    const src = readFileSync(new URL('../../web/src/v2/cards/CardsSheet.tsx', import.meta.url), 'utf8')
    expect(src).toMatch(/if \(!setReady\(deck, fontsFor\)\)\s*body = \(\s*<p className="small" role="status">\s*\{s\.making\}/)
  })
})
