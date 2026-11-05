// Can this device draw the 1439 print? (Talal, 5 Nov 2026, relay/w1/0072-talal-final-1.2.md, decision 8: «show only
// prints the device can draw correctly … where colour fonts (COLRv1 / font-palette) are not supported, hide 1439 …
// feature detection, not OS version … do not change the mushaf design».) Its page fonts (QF's «v4/colrv1»
// files) are colour fonts with a COLR table of version 0 and six CPAL palettes (read with fontTools, 5 Nov 2026), and
// the reader chooses the palette with CSS `font-palette`; both are needed:
// 1. `font-palette`: CSS.supports (Android 10's WebView 74 has none: its glyphs would keep palette 0's tajweed colours,
//    with no way to turn them off or to suit the night paper).
// 2. COLR layers drawn: a tiny font of our own (scripts/qf/colr-probe.py: one glyph, empty outline, one red layer; no
//    glyph of any mushaf) drawn on a canvas; red pixels only where the engine paints COLR layers. Loaded from its bytes,
//    so the CSP's font-src is not involved. Nothing is sent anywhere.
// Measured 5 Nov: Chrome 156 and WebKit 26.6 (Playwright) draw it, 1,024 red pixels of 1,024.
// Until the answer is known (a few milliseconds after start) the print is not offered; a device with neither keeps the
// 1422 and 1405 prints and «نص المصحف بلا صفحات».

const PROBE = 'AAEAAAAMAIAAAwBAQ09MUgADACUAAAK4AAAAGENQQUwAAAAQAAAC0AAAABJPUy8yJN83FAAAAUgAAABgY21hcAAM4FMAAAGwAAAANGdseWYo4zT8AAAB7AAAABhoZWFkMSHyOgAAAMwAAAA2aGhlYQfRA+oAAAEEAAAAJGhtdHgD6AAAAAABqAAAAAhsb2NhAAAADAAAAeQAAAAIbWF4cAAFAAYAAAEoAAAAIG5hbWUhFV4tAAACBAAAAH5wb3N02dx15QAAAoQAAAAxAAEAAAABAAATrtomXw889QADA+gAAAAA5xHWuQAAAADnEda5AAAAAAPoA+gAAAADAAIAAAAAAAAAAQAAA+gAAAAAA+gAAAAAA+gAAQAAAAAAAAAAAAAAAAAAAAEAAQAAAAMABAABAAAAAAACAAAAAAAAAAAAAAAAAAAAAAADA+gBkAAFAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAA/Pz8/AADgAOAAA+gAAAAAA+gAAAAAAAAAAAAAAAAAAAAAACAAAAPoAAAAAAAAAAAAAgAAAAMAAAAUAAMAAQAAABQABAAgAAAABAAEAAEAAOAA//8AAOAA//8gAQABAAAAAAAAAAAAAAAMAAEAAAAAA+gD6AADAAAxESERA+gD6PwYAAAABAA2AAEAAAAAAAEAEQAAAAEAAAAAAAIABwARAAMAAQQJAAEAIgAYAAMAAQQJAAIADgA6TXVzbGltIENPTFIgcHJvYmVSZWd1bGFyAE0AdQBzAGwAaQBtACAAQwBPAEwAUgAgAHAAcgBvAGIAZQBSAGUAZwB1AGwAYQByAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAABAgEDBXByb2JlAnNxAAAAAAAAAQAAAA4AAAAUAAEAAQAAAAEAAgAAAAAAAQABAAEAAAAOAAAAAP//AAA='
const FAMILY = 'Muslim COLR probe'

const palettes = () => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('font-palette', 'dark')

function bytes(b64: string): ArrayBuffer {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out.buffer
}

/** True when a COLR glyph draws in colour here: red pixels on the canvas from the probe's one glyph. */
export async function colrDraws(): Promise<boolean> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') return false
  try {
    const face = new FontFace(FAMILY, bytes(PROBE))
    await face.load()
    document.fonts.add(face)
    const c = document.createElement('canvas')
    c.width = 40
    c.height = 40
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) return false
    g.clearRect(0, 0, 40, 40)
    g.font = `32px '${FAMILY}'`
    g.textBaseline = 'top'
    g.fillStyle = '#000'
    g.fillText('\uE000', 4, 4)
    const d = g.getImageData(0, 0, 40, 40).data
    let red = 0
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 200 && d[i + 1] < 60 && d[i + 2] < 60) red++
    document.fonts.delete(face)
    return red > 100
  } catch {
    return false
  }
}

let known: boolean | undefined
let asked: Promise<boolean> | null = null
/** Both checks; asked once. */
export function colourFontsHere(): Promise<boolean> {
  asked ??= (palettes() ? colrDraws() : Promise.resolve(false)).then((ok) => (known = ok))
  return asked
}
/** As last known (undefined before the first answer). */
export const knownColourFonts = () => known
/** For tests. */
export const setColourFontsForTest = (v: boolean | undefined) => {
  known = v
  asked = v === undefined ? null : Promise.resolve(v)
}
