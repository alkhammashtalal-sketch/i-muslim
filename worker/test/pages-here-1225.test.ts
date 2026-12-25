// Whether the mushaf the reader chose can be drawn page by page here (web/src/quran/mushaf/pages-here.ts). A word found by the search
// opens on its page then, and «صفحة» in a sura goes there; else both stay with the text, at the ayah itself: a page's address
// where no print is drawn leads to the page's first ayah, whatever word had been found.
import { expect, it, vi } from 'vitest'

const here = vi.hoisted(() => ({ edition: 'text', indopak: 'none', known: {} as Record<string, boolean> }))
vi.mock('../../web/src/quran/mushaf/editions', () => ({ getMushafPrefs: () => ({ edition: here.edition }) }))
vi.mock('../../web/src/quran/mushaf/indopak', () => ({ indopak: () => ({ view: () => ({ status: here.indopak }) }) }))
vi.mock('../../web/src/quran/mushaf/pages', () => ({ knownReady: (k: string) => here.known[k] }))
const { pagesHere } = await import('../../web/src/quran/mushaf/pages-here')

it('only where its own pages are ready: never for the text, nor for a print whose fonts or pages are not had, or not yet known', () => {
  const says = (edition: string, indopak: string, known: Record<string, boolean>) => (Object.assign(here, { edition, indopak, known }), pagesHere())
  expect(says('text', 'ready', { text: true, v2: true })).toBe(false)
  expect(says('v2', 'ready', { v1: true })).toBe(false) // not asked yet
  expect(says('v2', 'ready', { v2: false, v1: true })).toBe(false)
  expect(says('v2', 'none', { v2: true })).toBe(true)
  expect(says('indopak', 'none', { indopak: true, v2: true })).toBe(false)
  expect(says('indopak', 'partial', { indopak: true })).toBe(false)
  expect(says('indopak', 'ready', {})).toBe(true)
})
