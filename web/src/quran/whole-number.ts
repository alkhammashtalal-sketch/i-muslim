// An ayah's number in the King Fahd Complex's faces is one drawing: the ring with its digits in it, up to three (their GSUB joins the
// digits). Web views before about Chrome 99 turn a run of Arabic digits round before the font reads it (HarfBuzz before 3.3), and
// 249 of the 286 numbers were drawn wrong in them: 12 as «٢١», 255 as two rings, «٥٥» and «٢» (Android 10's built-in web view, 27
// December 2026). Written as a run from right to left the font reads the digits as they are written, in the old engine and the new
// (HarfBuzz 2.8 and 7: the same drawing for all the 286, and for the IndoPak print's 1,129 different ends of an ayah). That run is right in these faces alone: in a face of
// separate digits it would turn the number round itself, so it is asked for only once the face is there and is seen to cut a number.

const seen = new Map<string, boolean>()
/** The ring's own width in the Complex's faces, for one digit or three (1595 of 2048 units), at 100 px. */
const RING = 77.88

/** How many times larger than it is told the phone writes: Android's own font size (0.85 to 1.3 and beyond), which its old web views put on
 *  a canvas outside the page as well, so that a ring of 77.88 measured 89.6 at 1.15 and was not known for one. 1 everywhere else. */
function phoneSize(): number {
  const e = document.createElement('span')
  // (a page that cannot say, as the cards' drawing without a browser: as large as it is told)
  if (!e.style) return 1
  e.style.cssText = 'position:absolute;visibility:hidden;font-size:100px'
  document.documentElement.appendChild(e)
  const px = parseFloat(getComputedStyle(e).fontSize)
  e.remove()
  return px > 0 ? px / 100 : 1
}
/** Whether a drawing `w` wide is the one `known` wide at 100 px, at the size asked for or at the phone's. */
const isRing = (w: number, known: number) => Math.abs(w - known) <= 1 || Math.abs(w / phoneSize() - known) <= 1

/** The widths of `texts` in the first face of `family`; null until that face is there. (Measuring in a face that has not come asks for
 *  it: the Complex's Hafs, 230 KB, would be fetched at every opening, and the welcome waits for the fonts asked for.) */
function widths(family: string, ...texts: string[]): number[] | null {
  if (typeof document === 'undefined') return null
  const fonts = document.fonts as FontFaceSet | undefined
  if (fonts && !fonts.check(`400 100px ${family.split(',')[0]}`, texts[0])) return null
  const c = document.createElement('canvas').getContext('2d')
  if (!c) return null
  c.font = `400 100px ${family}`
  return texts.map((t) => c.measureText(t).width)
}

/** Whether this engine draws «٢٥٥» in `family` (a CSS font-family whose first face is the Complex's) as more than one ring;
 *  false while the face is not there yet, and asked again the next time. */
export function cutsNumbers(family: string): boolean {
  const known = seen.get(family)
  if (known !== undefined) return known
  const w = widths(family, '٧', '٢٥٥')
  if (!w || !isRing(w[0], RING)) return false
  // a number that is cut is two rings; three separate digits (another face in this one's place) are wider still
  const cut = w[1] > w[0] * 1.5 && w[1] < w[0] * 2.5
  seen.set(family, cut)
  return cut
}

/** The number as such an engine must be given it, in a canvas or a line of text: between the marks of a run from right to left
 *  (U+202E, closed by U+202C). As it is everywhere else. */
export const wholeNumber = (num: string, family: string) => (cutsNumbers(family) ? `\u202E${num}\u202C` : num)

/** Marks the page (data-number-rtl, read by theme/reader/read-ink.css) once `family` has come and cuts its numbers. */
export function markNumbers(family: string): void {
  const fonts = typeof document === 'undefined' ? undefined : (document.fonts as FontFaceSet | undefined)
  if (!fonts) return
  const look = () => {
    if (cutsNumbers(family)) document.documentElement.setAttribute('data-number-rtl', '')
    if (seen.has(family)) fonts.removeEventListener('loadingdone', look)
  }
  fonts.addEventListener('loadingdone', look)
  look()
}

/** Amiri's end of an ayah, U+06DD with its number after it: whether this engine leaves the digits beside an empty ring (the same
 *  turn; in Amiri the digits keep their own places in the ring, so no direction of the run brings them into it). */
export function ringEmpty(family: string, end: string): boolean {
  const w = widths(family, end[0], end)
  // (its ring is 1.279 em wide; another width is another face's, drawn while Amiri comes)
  return !!w && isRing(w[0], 127.9) && w[1] > w[0] * 1.3
}
