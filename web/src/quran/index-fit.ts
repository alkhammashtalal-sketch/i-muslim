// «القرآن»'s index at a large text (CLAUDE.md §8 «لا تلاصق ولا قص»; the council's point 6):
//   - the search's hint whole in its field (v2/fit-hint.ts);
//   - in the premium design (library-premium.css, four tiles in a row): the tiles two by two as soon as a word of one is
//     wider than its tile, as the ordinary design does by the text's size (reading/display.css), so «محفوظاتي» is never
//     «محفوظ» over «اتي».
// Measured before the paint, and again when the page's width or the text's size changes, or the fonts arrive.
import { fitHint } from '../v2/fit-hint'
import { longestWord } from '../v2/longest-word'

/** Between a tile's word and its edge, each side: the gold frame's 3 px and 2 of air. */
const TILE_AIR = 5

function fitTiles(row: HTMLElement) {
  row.classList.remove('is-two')
  const tight = [...row.children].some((tile) => longestWord(tile) > tile.clientWidth - 2 * TILE_AIR)
  row.classList.toggle('is-two', tight)
}

export function fitIndex(index: HTMLElement): () => void {
  const field = index.querySelector<HTMLInputElement>('.reader-search input')
  const row = index.closest('.lbp') && index.querySelector<HTMLElement>('.rd-shortcuts')
  let alive = true
  const fit = () => {
    if (!alive) return
    if (field) fitHint(field)
    if (row) fitTiles(row)
  }
  fit()
  void document.fonts?.ready.then(fit)
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
  ro?.observe(index)
  return () => {
    alive = false
    ro?.disconnect()
  }
}
