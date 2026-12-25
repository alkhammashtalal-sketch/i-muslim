// A field's hint whole in its field (CLAUDE.md §8 «لا تلاصق ولا قص»; the council's point 6): at the phone's largest text the
// library's was cut («اسم السورة أو رقمها أو ٢:٢٥٥» lost its last figures), as the reciters' search and the question box
// were in German. It is drawn at the largest size at which it fits, never larger than the hint's own letters; what is
// typed keeps the field's size. The field's style sheet reads the two properties set here, --hint and --hint-line
// (quran/quran-ink.css, polish/empty/premium-empty.css).
import { inRem } from '../text-size'

/** The hint is never smaller than this; under it (none of the 32 languages on a phone) its end may go. */
const HINT_MIN = 11

let pen: CanvasRenderingContext2D | null | undefined

/** The size at which a hint `wide` px at `own` px stands in `room`, in quarters; 0 where it fits as it is. */
export const hintSize = (own: number, wide: number, room: number) => (wide > room ? Math.max(HINT_MIN, Math.floor((own * room * 4) / wide) / 4) : 0)

export function fitHint(field: HTMLInputElement | HTMLTextAreaElement) {
  field.style.removeProperty('--hint')
  field.style.removeProperty('--hint-line')
  const st = getComputedStyle(field)
  // the hint's own letters (the question box's are smaller than what is typed in it)
  const typed = parseFloat(st.fontSize) || 16
  const own = Math.min(typed, parseFloat(getComputedStyle(field, '::placeholder').fontSize) || typed)
  const room = field.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 2
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen || room <= 0) return
  pen.font = `${st.fontWeight} ${own}px ${st.fontFamily}`
  const m = pen.measureText(field.placeholder)
  const size = hintSize(own, m.width, room)
  if (!size) return
  field.style.setProperty('--hint', inRem(size))
  // on the field's own line, so the smaller letters stand in its middle and not at its top
  const line = parseFloat(st.lineHeight) || ((m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) * typed) / own || typed * 1.5
  field.style.setProperty('--hint-line', inRem(Math.round(line * 10) / 10))
}
