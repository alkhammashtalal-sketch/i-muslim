// Android 10's own web view (Chrome 74) does not say where a font's line stands in the canvas (fontBoundingBox*, Chrome 87), so no
// words can be measured there. Nothing is moved then: moved by its icon alone, the bar's language button had its word against
// its edge on every page (the walk of 25 Dec 2026).
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})
/** A page of one button, as far as the measuring asks: whatever is read of it once the words cannot be measured is a fault. */
function page(measure: object) {
  const asked: string[] = []
  const g = { font: '', direction: '', textAlign: '', textBaseline: '', measureText: () => measure }
  vi.stubGlobal('window', { devicePixelRatio: 2 })
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => g }), fonts: { status: 'loaded' } })
  const root = {
    querySelectorAll: (sel: string) => {
      asked.push(sel)
      return []
    },
  }
  return { asked, root: root as unknown as HTMLElement }
}

describe('where the letters cannot be measured nothing is moved', () => {
  it('Chrome 74: no frame is even looked for, and an ink box is none', async () => {
    const { asked, root } = page({ width: 40, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 3 })
    const { nudgeAll } = await import('../../web/src/v2/ink-nudge')
    const { inkBox } = await import('../../web/src/v2/ink-centre')
    nudgeAll(root, { '.v2-lang-pill': 'both' })
    expect(asked).toEqual([])
    expect(inkBox({} as HTMLElement)).toBeNull()
  })
  it('a web view that says it: the frames are looked for as before', async () => {
    const { asked, root } = page({ width: 40, fontBoundingBoxAscent: 14, fontBoundingBoxDescent: 5, actualBoundingBoxAscent: 9, actualBoundingBoxDescent: 3 })
    const { nudgeAll } = await import('../../web/src/v2/ink-nudge')
    nudgeAll(root, { '.v2-lang-pill': 'both' })
    expect(asked).toContain('.v2-lang-pill')
  })
})
