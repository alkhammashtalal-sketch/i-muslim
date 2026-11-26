// The ornament bands edge to edge on whole motifs, add-on 0072-add254 §2 (Talal 26 November: «الخط التصميمي … ماني حابب
// أنه يكون مقصوص … أبغاه من أول الصفحة لين آخرها يكون خط مكتمل»). The bands: the band over «يومك» (band.webp, the
// board's file, sky-full.css) and the sheets' gilded band (Tashjir, components/Ornaments.tsx). Their repeat is fitted to
// the width by a uniform scale, so both ends fall on a seam of the pattern. The page test is
// web/e2e/bands-0072-add254.spec.ts.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BAND_FILE, BAND_H, VINE_SCALE, VINE_TILE, bandHeight, vineScale } from '../../web/src/components/band-fit'

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const WIDTHS = [320, 360, 375, 390, 393, 402, 414, 428, 430, 440, 480, 744, 820, 1024]

describe('the band over «يومك»', () => {
  it('a whole number of half tiles fills the width, at every width', () => {
    for (const w of WIDTHS) {
      const h = bandHeight(w)
      const half = ((h * BAND_FILE.w) / BAND_FILE.h) / 2
      const n = w / half
      expect(Math.abs(n - Math.round(n)), `${w}`).toBeLessThan(1e-9)
      // the nearest whole count: the height moves by at most half a step from 16 px
      expect(Math.abs(h - BAND_H) / BAND_H, `${w}`).toBeLessThanOrEqual(0.5 / Math.round(n) + 1e-9)
    }
  })
  it('the heights at the phone widths and the iPad column', () => {
    expect(bandHeight(375)).toBeCloseTo(14.67, 2)
    expect(bandHeight(390)).toBeCloseTo(15.25, 2)
    expect(bandHeight(430)).toBeCloseTo(16.82, 2)
    expect(bandHeight(480)).toBeCloseTo(15.64, 2)
    expect(bandHeight(0)).toBe(16)
    expect(bandHeight(NaN)).toBe(16)
  })
  it('the CSS draws it from the left edge at --band-h, a uniform scale (auto 100%), its middle where the 16 px band was', () => {
    const css = read('web/src/v2/home/sky/full/sky-full.css')
    expect(css).toContain("inset: calc(20px - var(--band-h, 16px) / 2) calc(-1 * var(--sf-bleed, 24px)) auto;")
    expect(css).toContain('height: var(--band-h, 16px);')
    expect(css).toContain("background: url('/art/band.webp') 0 0 / auto 100% repeat-x;")
    const tsx = read('web/src/v2/daily/shortcuts/Shortcuts.tsx')
    // (on the iPad also the gaps beside the column, Talal's decision 4: bands-ipad-0072-add254.test.ts)
    expect(tsx).toMatch(/setProperty\('--band-h', `\$\{bandHeight\(head\.getBoundingClientRect\(\)\.width \+ 2 \* bleed \+ \(page \? page\.l \+ page\.r : 0\)\)/)
  })
  it('the approved file is used as it is: 1800 × 176, its bytes unchanged', () => {
    const buf = fs.readFileSync(path.join(ROOT, 'web/public/art/band.webp'))
    expect(crypto.createHash('sha256').update(buf).digest('hex')).toBe('4456afbae0809796cfcf271f1415caabf2acff762354d18ba847416dd9d14048')
    // VP8 (lossy) or VP8L: the canvas size is in the RIFF header
    const fourcc = buf.toString('ascii', 12, 16)
    const size = fourcc === 'VP8X' ? [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)] : fourcc === 'VP8 ' ? [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff] : [1 + (buf.readUInt32LE(21) & 0x3fff), 1 + ((buf.readUInt32LE(21) >> 14) & 0x3fff)]
    expect(size).toEqual([BAND_FILE.w, BAND_FILE.h])
  })
})

describe("the sheets' gilded band (Tashjir)", () => {
  it('a whole number of vine tiles fills the width, the scale within half a tile of 0.64', () => {
    for (const w of WIDTHS) {
      const s = vineScale(w)
      const n = w / (VINE_TILE * s)
      expect(Math.abs(n - Math.round(n)), `${w}`).toBeLessThan(1e-9)
      expect(Math.abs(s - VINE_SCALE) / VINE_SCALE, `${w}`).toBeLessThanOrEqual(0.5 / Math.round(n) + 1e-9)
    }
    expect(vineScale(0)).toBe(VINE_SCALE)
  })
  it("Ornaments.tsx draws the vine at that scale from the tile's middle, centred on its 9 px row", () => {
    const tsx = read('web/src/components/Ornaments.tsx')
    expect(tsx).toContain('const vs = vineScale(w)')
    expect(tsx).toContain('patternTransform={`translate(${f(-21 * vs)} ${f(4.5 + (9 - 14 * vs) / 2)}) scale(${f4(vs)})`}')
  })
})
