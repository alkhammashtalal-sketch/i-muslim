// Add-on 0072-add158 §2.2, the device pass (relay/w1/0072-review-queue/device-158/README.md): what the Android 10
// emulator and the iPhone SE simulator showed, fixed at its root.
//   1. «اصنع كروت»: while the set's faces load (seconds on Android 10's WebView 74) the sheet said «اختر قسمًا واحدًا
//      على الأقل.» over an empty list of sections and blank designs, as if the person had to choose something. It now
//      says «تُصنع البطاقات…» until the set and its faces are both there, as it did before the set came.
//   2. «الشرح» under a hadith in an answer (HadithBox): a text button as wide as its one word, 28 px in Arabic and 34 px
//      in Hindi on the devices; touch needs 44.
//   3. The iPhone's web view gives every button 1em of padding on each side unless the page sets one. The round icon
//      buttons of fixed size (44–46 px) set none, so their icons were squeezed: 12–14 px instead of 20 at the default
//      text size, and 0 px (gone) at the largest («اسأل» card and conversation: the microphone, «محادثة صوتية», send;
//      the prayer times' bell and adhan; the reciters' star). Android's 6 px left room. They now set padding 0; the
//      chips' icons keep their size beside a long label.
//   4. The floating bar's scroll bookkeeping (add152) lived in React state, a new state on every scroll event, so the
//      whole app rendered on each one: on the SE 98% of the frames were late while scrolling al-Baqara (1.1.1: 2%).
//      It is kept outside React now (bar-hide.ts barTracker): the app renders when the bar hides or comes back only.
//   5. Android 10's WebView 74 has no Intl.DisplayNames: the ayah sheet said «ثبّت صوت ar من الإعدادات», a Latin code
//      inside the Arabic line (CLAUDE.md §8). The interface's own language is now named by its own name there.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { setReady } from '../../web/src/v2/cards/model'
import { BAR_START, barStep, barTracker, type BarEvent } from '../../web/src/v2/nav/bar-hide'

describe('the cards sheet shows its set only once its faces are loaded (device pass add158 §2.2)', () => {
  const deck = { title: 'البقرة: ١' }
  it('no set yet: not ready', () => {
    expect(setReady(null, null)).toBe(false)
  })
  it('the set came, its faces not loaded yet: not ready (the sheet says «تُصنع البطاقات…», not «اختر قسمًا…»)', () => {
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

describe('«الشرح» under a hadith in an answer is 44 px wide to touch (device pass add158 §2.2)', () => {
  it('hadith-box.css gives the button a 44 px minimum width', () => {
    const css = readFileSync(new URL('../../web/src/v2/answer/hadith-box.css', import.meta.url), 'utf8')
    expect(css).toMatch(/\.hd-ans-ex \.text-link \{\s*min-width: 44px;\s*\}/)
  })
})

describe('round icon buttons set their own padding, so the iPhone does not squeeze their icons (device pass add158 §2.2)', () => {
  const css = (f: string) => readFileSync(new URL(`../../web/src/${f}`, import.meta.url), 'utf8')
  const rule = (src: string, sel: string) => {
    const i = src.indexOf(`${sel} {`)
    expect(i, sel).toBeGreaterThanOrEqual(0)
    return src.slice(i, src.indexOf('}', i))
  }
  it.each([
    ['voice/voice.css', '.mic-btn'],
    ['voice/voice.css', '.voice-toggle'],
    ['v2/answer/answer.css', '.composer:not(.is-home) .send'],
    ['v2/daily/today.css', '.dt-bell'],
    ['v2/daily/today.css', '.dt-adhan'],
    ['v2/reading/reading.css', '.rd-star'],
  ])('%s %s: padding 0', (f, sel) => {
    expect(rule(css(f), sel)).toMatch(/\n  padding: 0;/)
  })
  it('the chips keep their icon at its size', () => {
    expect(rule(css('v2/daily/today.css'), '.dt-chip > svg')).toMatch(/flex: none;/)
  })
  it('«اسأل الآن» keeps its own 18 px sides: the .send rule of the first version is not touched (app.css loads last)', () => {
    expect(rule(css('styles/app.css'), '.send')).not.toMatch(/padding/)
  })
})

describe('the floating bar renders the app only when it hides or comes back (device pass add158 §2.2)', () => {
  const scroll = (y: number, max = 4000): BarEvent => ({ kind: 'scroll', y, max })
  it('a long scroll down, then up: two changes, not one per scroll event', () => {
    const calls: boolean[] = []
    const t = barTracker((h) => calls.push(h))
    for (let y = 0; y <= 2000; y += 4) t.step(scroll(y))
    for (let y = 2000; y >= 1000; y -= 4) t.step(scroll(y))
    expect(calls).toEqual([true, false])
  })
  it('the same steps as barStep, event for event', () => {
    const t = barTracker(() => {})
    let s = BAR_START
    const evs: BarEvent[] = [scroll(0), scroll(50), scroll(300), { kind: 'idle' }, scroll(320), scroll(200), { kind: 'top-tap' }, scroll(900), { kind: 'reset' }, scroll(40)]
    for (const e of evs) {
      t.step(e)
      s = barStep(s, e)
      expect(t.state).toEqual(s)
    }
  })
  it('the hook keeps it out of React state: no useReducer over barStep', () => {
    const hook = readFileSync(new URL('../../web/src/v2/nav/useBarAutoHide.ts', import.meta.url), 'utf8')
    expect(hook).not.toMatch(/useReducer/)
    expect(hook).toMatch(/useState\(\(\) => barTracker\(setHidden\)\)/)
  })
})

describe('the missing-voice line names the language without Intl.DisplayNames (device pass add158 §2.2)', () => {
  it('with DisplayNames: as before', async () => {
    const { langName } = await import('../../web/src/listen/Listen')
    expect(langName('ar-SA', 'ar')).toBe(new Intl.DisplayNames(['ar'], { type: 'language' }).of('ar'))
  })
  it('without it (WebView 74): the interface language by its own name, never «ar»', async () => {
    const { langName } = await import('../../web/src/listen/Listen')
    const real = Intl.DisplayNames
    ;(Intl as { DisplayNames?: unknown }).DisplayNames = undefined
    try {
      expect(langName('ar-SA', 'ar')).toBe('العربية')
      expect(langName('ar', 'ar')).not.toMatch(/[a-z]/)
      expect(langName('en-US', 'ar')).toBe('en-US')
    } finally {
      ;(Intl as { DisplayNames?: unknown }).DisplayNames = real
    }
  })
})
