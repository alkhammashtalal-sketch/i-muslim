// «القرآن»'s index at a large text (CLAUDE.md §8 «لا تلاصق ولا قص»; the council's point 6):
//   - the search's hint whole in its field: at the phone's largest text it was cut («اسم السورة أو رقمها أو ٢:٢٥٥» lost
//     its last figures), so it is drawn at the largest size at which it fits, never larger than the field's own letters;
//     what is typed keeps the field's size;
//   - in the premium design (library-premium.css, four tiles in a row): the tiles two by two as soon as a word of one is
//     wider than its tile, as the ordinary design does by the text's size (reading/display.css), so «محفوظاتي» is never
//     «محفوظ» over «اتي».
// Measured before the paint, and again when the page's width or the text's size changes, or the fonts arrive.
import { longestWord } from '../v2/longest-word'

/** The hint is never smaller than this; under it (none of the 32 languages on a phone) its end may go. */
const HINT_MIN = 11
/** Between a tile's word and its edge, each side: the gold frame's 3 px and 2 of air. */
const TILE_AIR = 5

let pen: CanvasRenderingContext2D | null | undefined

function fitHint(field: HTMLInputElement) {
  const st = getComputedStyle(field)
  const own = parseFloat(st.fontSize) || 16
  const room = field.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 2
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen || room <= 0) return
  pen.font = `${st.fontWeight} ${own}px ${st.fontFamily}`
  const m = pen.measureText(field.placeholder)
  const size = m.width > room ? Math.max(HINT_MIN, Math.floor((own * room * 4) / m.width) / 4) : 0
  if (size) {
    field.style.setProperty('--hint', `${size}px`)
    // on the field's own line, so the smaller letters stand in its middle and not at its top
    const line = parseFloat(st.lineHeight) || m.fontBoundingBoxAscent + m.fontBoundingBoxDescent || own * 1.5
    field.style.setProperty('--hint-line', `${Math.round(line * 10) / 10}px`)
  } else {
    field.style.removeProperty('--hint')
    field.style.removeProperty('--hint-line')
  }
}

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
