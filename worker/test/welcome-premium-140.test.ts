// The premium welcome (relay/w1/topics/welcome-premium.md; Talal 11 December 17:01, approved 17:49): the garden painting
// lossless and byte for byte, the gilded cloud as the coordinator's reference draws it (welcome-garden/build/ov_P.html,
// kept as design/welcome-premium/cloud-reference.html),
// and the ayah in it drawn live from ring-ayah.ts letter for letter. B5 is kept, chosen by VITE_WELCOME_DESIGN=b5.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createElement } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { RING_AYAH } from '../../web/src/v2/welcome/ring-ayah'
import { AYAH_END, CARVE, CLOUD, CLOUD_UNIT, FOOT, FOOT_BOTTOM, LABEL_GAP, PAD_MIN, RIM, ROOM_W, ayahLines, ayahScale, cloudInPainting, cloudShape, creamCentre, footY, lineParts } from '../../web/src/v2/welcome/cloud'
import { AyahCloud } from '../../web/src/v2/welcome/AyahCloud'
import { AYAH_FOR_SCREEN_READER, DESIGNS, WELCOME_DESIGN } from '../../web/src/v2/welcome/design'
import { cloudA11y, cloudLabel } from '../../web/src/v2/welcome/Welcome'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

describe('the premium painting', () => {
  it('welcome-premium.webp: lossless (VP8L alone), 1320 × 2857, byte for byte the file made from painting-premium.png', () => {
    const b = fs.readFileSync(path.join(ROOT, 'web/public/art/welcome-premium.webp'))
    expect(createHash('sha256').update(b).digest('hex')).toBe('7f2210cd8116c2f0b34b5a0aa90105f3d64accecfa824d5a0390e2557cb0e05f')
    expect(b.subarray(12, 16).toString('latin1')).toBe('VP8L')
    const bits = b.readUInt32LE(21)
    expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]).toEqual([1320, 2857])
  })
  it('the design: premium kept whole (VITE_WELCOME_DESIGN=premium), B5 kept whole and chosen by VITE_WELCOME_DESIGN=b5', () => {
    // the flower arch the default since Talal's word of 15 December 10:45 and 10:48 (relay/w1/topics/welcome-island.md)
    expect(WELCOME_DESIGN).toBe('flower')
    expect(DESIGNS.b5).toEqual({ src: '/art/welcome-B5.webp', disc: { x: 0.4992, y: 0.3592 }, name: 50 })
    expect(fs.existsSync(path.join(ROOT, 'web/public/art/welcome-B5.webp'))).toBe(true)
    // B8: the flower arch beside them, the default by the one line DEFAULT_DESIGN; premium chosen by its name
    expect(read('web/src/v2/welcome/design.ts')).toContain("import.meta.env.VITE_WELCOME_DESIGN === 'b5' ? 'b5' : ASKED === 'flower' || ASKED === 'premium' ? ASKED : DEFAULT_DESIGN")
    expect(read('web/src/v2/welcome/design.ts')).toContain("export const DEFAULT_DESIGN: WelcomeDesign = 'flower'")
    // «مسلم» on the premium disc, 0.86 of B5's
    expect(DESIGNS.premium.name).toBe(43)
    expect(DESIGNS.premium.disc.x * 1320).toBeCloseTo(660.5, 3)
    expect(DESIGNS.premium.disc.y * 2857).toBeCloseTo(1145.4, 3)
    const css = read('web/src/v2/welcome/welcome.css')
    expect(css).toMatch(/\.wl-premium \.wl-name \{\n  left: 50\.038%;\n  top: 40\.091%;\n  font-size: calc\(var\(--u\) \* 43\);/)
  })
})

describe('the cloud, as the reference draws it (ov_P.html)', () => {
  // The reference's shapes, at its centre (589, 670) on the iPhone 16's 1179 × 2556.
  const ov = read('design/welcome-premium/cloud-reference.html')
  const clip = ov.slice(ov.indexOf('<clipPath id="cl">'), ov.indexOf('</clipPath>'))
  const circles = [...clip.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"\/>/g)].map((m) => m.slice(1).map(Number))
  // B7 (relay/w1/topics/welcome-cloud-fix.md, Talal 13 December 11:32 and 11:43): of the reference's 23 circles the
  // twelve top lobes stay in their places, those under the crescent and the sun smaller (item 2); the nine lower lobes
  // are gone (item 9), the smooth foot in their place; the two side lobes and the rect as they were.
  it('its lobes and rect: the reference\'s, the top ones carved under the crescent and the sun, the lower nine gone (B7)', () => {
    const c = cloudShape()
    expect(circles).toHaveLength(23)
    expect(c.circles).toHaveLength(14)
    const carve = (x: number) => CARVE.at.reduce((f, xc) => f * (1 - 0.32 * Math.exp(-(((x - xc) / 110) ** 2))), 1)
    expect(CARVE).toEqual({ k: 0.32, at: [-239, 293], width: 110 })
    const kept = [...circles.slice(0, 12), ...circles.slice(21)]
    c.circles.forEach((k, i) => {
      expect(Math.abs(k.x + 589 - kept[i][0]), `circle ${i} x`).toBeLessThan(0.06)
      expect(Math.abs(k.y + 670 - kept[i][1]), `circle ${i} y`).toBeLessThan(0.06)
      const r = i < 12 ? kept[i][2] * carve(k.x) : kept[i][2]
      expect(Math.abs(k.r - r), `circle ${i} r`).toBeLessThan(0.06 * (i < 12 ? carve(k.x) : 1) + 1e-9)
    })
    // the lobes nearest the crescent (x ≈ −239) and the sun (x ≈ +293) lose about a third, the middle ones next to nothing
    expect(c.circles[2].r / kept[2][2]).toBeCloseTo(0.7, 1)
    expect(c.circles[10].r / kept[10][2]).toBeCloseTo(0.69, 1)
    expect(c.circles[6].r / kept[6][2]).toBeGreaterThan(0.99)
    expect(clip).toContain(`<rect x="${c.rect.x + 589}" y="${c.rect.y + 670}" width="${c.rect.w.toFixed(1)}" height="${c.rect.h.toFixed(1)}"/>`)
    // the lobes' box: the top a little lower (lobe 8 under the sun's reach is 3.5% smaller), the foot's 100 below (the coordinator's ruling, 13 December 18:15)
    expect(c.top).toBeCloseTo(-144.92, 1)
    expect(c.bottom).toBe(FOOT_BOTTOM)
    expect(c.left).toBeCloseTo(-396.18, 1)
    expect(c.right).toBeCloseTo(388.5, 0)
  })
  it('its colours and filters, as in the reference; its tails gone (B7 item 1)', () => {
    const tsx = read('web/src/v2/welcome/AyahCloud.tsx')
    for (const c of ['#fffbf1', '#f5ead0', '#e7d3a7', '#fffdf6', '#f7e3a3', '#c99a3e', '#f3d78e', '#b0832e', '#ecca7a', '#7a5a1e', '#b88d38']) {
      expect(ov.toLowerCase(), c).toContain(c)
      expect(tsx.toLowerCase(), c).toContain(c)
    }
    // the scroll tails (premium.py's scroll(), their gold and their light #fff4cf) are no longer drawn, nor in cloud.ts
    expect(tsx.toLowerCase()).not.toContain('#fff4cf')
    expect(tsx).not.toMatch(/scrollPath|tailStarts/)
    expect(read('web/src/v2/welcome/cloud.ts')).not.toMatch(/scrollPath|tailStarts/)
    expect(tsx).toContain('<feGaussianBlur in="SourceAlpha" stdDeviation="11" />')
    expect(tsx).toContain('<feMorphology in="SourceAlpha" operator="erode" radius="9" result="a" />')
    expect(tsx).toContain('<feMorphology in="SourceAlpha" operator="erode" radius="10.6" result="b" />')
    expect(tsx).toContain('<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={3} seed={4} />')
    expect(tsx).toContain('<feFuncA type="table" tableValues="0 0.09" />')
    // one gradient for the whole cloud, in the page's units (never one per circle)
    expect(tsx).toMatch(/<linearGradient id="wlc-fill" gradientUnits="userSpaceOnUse"/)
  })
  it('its place in the painting: the centre (659.6, 757.8), 12 px under the spec\'s 745.8 (B7 item 3), 862 × 293; «سورة الرعد» at 893.2', () => {
    expect(CLOUD.x * 1320).toBeCloseTo(659.6, 6)
    expect(CLOUD.y * 2857).toBeCloseTo(745.8 + 12, 6)
    expect(LABEL_GAP).toBe(21)
    expect(CLOUD.w * CLOUD_UNIT).toBeCloseTo(862, -0.5)
    expect(CLOUD.h * CLOUD_UNIT).toBeCloseTo(293, -0.5)
    const p = cloudInPainting()
    expect(p.label).toBeCloseTo(757.8 + (100 + 21) * CLOUD_UNIT, 6)
    expect(Math.abs(p.label - 893.2)).toBeLessThan(0.1)
    // under the pill (its foot at 16.49% + 17/440 of the width: 522.1) and over the medallion's gold (917)
    expect(p.top).toBeGreaterThan(0.1649 * 2857 + 51)
    expect(p.label + 20).toBeLessThan(917)
    // the cloud and its rim within the painting's inner frame (x 88 … 1232)
    expect(p.left).toBeGreaterThan(88)
    expect(p.right).toBeLessThan(1232)
    // its place inline (the first screen's style sheet within its budget): 757.8 / 2857 = 26.524%
    expect(read('web/src/v2/welcome/AyahCloud.tsx')).toContain("const S_CLOUD: CSSProperties = { position: 'absolute', left: '49.97%', top: '26.524%',")
    expect(Math.abs(0.26524 * 2857 - 757.8)).toBeLessThan(0.02)
    expect(read('web/src/v2/welcome/welcome.css')).not.toMatch(/\.wl-(cloud|ayah|pm|end|rem)\b/)
  })
  // The coordinator, 11 December 2026: the cloud grows only into free space, and there is none (the crescent, the sun
  // and the pill above, the arch on each side, «سورة الرعد» and the medallion below). The ayah follows the phone's text
  // size as far as the cream holds it (PAD_MIN round its ink), never under the design size.
  it('never grows; the ayah follows the text size within the cream, never under the design size', () => {
    const base = cloudShape()
    const roomH = base.bottom - base.top - 2 * PAD_MIN
    expect(ayahScale(1, 480, 160)).toBe(1)
    expect(ayahScale(1.1, 480, 160)).toBeCloseTo(1.1, 6)
    // height binds: the ink's height grows to the room and no further
    expect(ayahScale(2, 480, 160)).toBeCloseTo(roomH / 160, 6)
    // width binds
    expect(ayahScale(2, ROOM_W / 1.05, 10)).toBeCloseTo(1.05, 6)
    // never under the design size, whatever the room
    expect(ayahScale(2, ROOM_W * 2, 1000)).toBe(1)
    expect(ayahScale(0.8, 480, 160)).toBe(1)
    // the cream's centre (the lobes' box), the text centred on it
    expect(creamCentre(base).y).toBeCloseTo((base.top + FOOT_BOTTOM) / 2, 6)
    expect(creamCentre(base).x).toBeCloseTo((base.left + base.right) / 2, 6)
    const src = read('web/src/v2/welcome/AyahCloud.tsx')
    expect(src).toContain('<CloudSvg c={SHAPE} cu={cu} look={look} />')
    expect(src).not.toMatch(/translateY|cloudGrowth|wl-ayah-wrap/)
  })
  // The app's CSP (style-src 'self') refuses a style="" attribute set by script, so the block measured in place is put
  // back through the CSSOM: as an attribute it stayed where it was measured, 3–6.5 pt low on the iPhone (13 Dec 2026).
  it('puts its measured style back through the CSSOM, never as a style attribute the CSP refuses', () => {
    const src = read('web/src/v2/welcome/AyahCloud.tsx')
    expect(src).not.toMatch(/(set|remove|get)Attribute\(\s*['"]style['"]/)
    expect(src).toMatch(/el\.style\.transform = transform\n\s*el\.style\.fontSize = fontSize/)
  })
})

// B7's criteria (relay/w1/topics/welcome-cloud-fix.md item 4, and item 9's smooth foot), in painting px (1320 × 2857).
describe('B7: the cloud mended (welcome-cloud-fix.md item 4)', () => {
  const c = cloudShape()
  const X = CLOUD.x * 1320
  const Y = CLOUD.y * 2857
  /** The gold rim's least distance to a painting point above the cloud, in painting px: the rim is the shape grown by
   *  RIM (the 13-unit gold stroke), and the shape grown is its lobes and rect grown (the foot is under them). */
  const toRim = (px: number, py: number) => {
    const x = (px - X) / CLOUD_UNIT
    const y = (py - Y) / CLOUD_UNIT
    let d = Infinity
    for (const k of c.circles) d = Math.min(d, Math.hypot(x - k.x, y - k.y) - k.r - RIM)
    const dx = Math.max(c.rect.x - RIM - x, 0, x - (c.rect.x + c.rect.w + RIM))
    const dy = Math.max(c.rect.y - RIM - y, 0, y - (c.rect.y + c.rect.h + RIM))
    return Math.min(d, Math.hypot(dx, dy)) * CLOUD_UNIT
  }
  /** The lowest gold of the crescent and of the sun in each column, read from web/public/art/welcome-premium.webp
   *  (r − b > 40 and r > 90, rows 420–640; 0: no gold in that column): the crescent's lowest at (381–392, 581), the
   *  sun's ray tip at (986, 599), the coordinator's 581 and 600 (his 600 a fainter edge pixel of the same tip). */
  const LOW = {
    crescent: { x0: 300, ys: '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,510,521,526,528,532,534,537,538,542,543,545,546,548,550,551,552,553,554,556,557,559,560,560,561,563,564,564,565,565,566,567,567,568,569,570,570,571,571,572,572,573,573,574,574,575,575,575,576,576,576,577,577,578,578,578,578,579,579,579,579,579,579,579,580,580,580,580,580,580,580,580,580,581,580,580,580,580,580,580,580,579,579,579,579,579,579,578,578,578,578,577,577,576,576,575,575,574,574,574,574,573,573,573,572,572,571,570,570,569,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0' },
    sun: { x0: 830, ys: '0,0,0,0,515,515,516,516,516,515,515,0,0,0,0,0,0,0,515,515,515,515,516,516,516,516,516,516,516,516,516,531,531,530,516,543,543,543,543,542,542,541,541,527,527,527,538,554,554,553,552,552,551,551,550,549,548,547,561,560,559,558,557,556,555,554,552,552,566,565,564,563,562,561,559,559,557,576,575,574,573,571,569,567,563,561,558,555,555,555,555,575,572,569,557,557,556,556,556,556,557,581,584,582,557,557,556,556,557,556,565,568,575,578,578,555,555,557,559,561,565,568,570,573,575,576,577,556,558,559,561,562,564,565,567,568,569,571,573,573,575,576,577,559,560,581,561,548,548,549,566,567,568,552,596,598,599,599,555,556,557,557,558,559,559,560,560,517,517,517,517,517,517,516,516,516,516,515,0,0,0,0,0,0,0,0,0,0,0,0,0,515,515,515,515,515,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,420,421,422,423,424,425,425,427,427,428,429,430,431,431,432,434,582,584,585,586,586,586,586,586,586,585,582,582,446,447,448,449,450,451,452,454,455,455,456,458,459,460,461,462,463,465' },
  }
  const pts = (k: keyof typeof LOW) =>
    LOW[k].ys
      .split(',')
      .map(Number)
      .map((y, i) => [LOW[k].x0 + i, y] as const)
      .filter(([, y]) => y > 0)
  it('at least 20 painting px between the gold rim and the crescent\'s and the sun\'s lowest gold (item 4)', () => {
    for (const k of ['crescent', 'sun'] as const) {
      const p = pts(k)
      expect(p.length, k).toBeGreaterThan(100)
      const least = Math.min(...p.map(([x, y]) => toRim(x, y)))
      expect(least, k).toBeGreaterThanOrEqual(20)
      // and straight down: the rim's top under the lowest gold point
      const [lx, ly] = p.reduce((a, b) => (b[1] > a[1] ? b : a))
      expect(toRim(lx, ly), `${k} at its lowest (${lx}, ${ly})`).toBeGreaterThanOrEqual(20)
    }
    expect(Math.max(...pts('crescent').map(([, y]) => y))).toBe(581)
    expect(Math.max(...pts('sun').map(([, y]) => y))).toBe(599)
  })
  // «سورة الرعد» (Amiri 400, 29 painting px) centred LABEL_GAP under the foot: its letters' ink 15.83 painting px over
  // and 15.05 under its centre (WebKit under the app's CSP, the native build, 440 × 956 at 3×: ink box 879.61–910.49
  // about the centre 895.44); the medallion's ring at 917 under it (its top gold, welcome-premium.webp at x 643–660);
  // the foot's gold rim RIM under the foot's bottom. The e2e reads both gaps column by column in Chromium and WebKit.
  it('«سورة الرعد» clear of the foot\'s gold and at least 6 painting px from the «مسلم» ring (item 4, the ruling of 13 December 18:15)', () => {
    const LETTERS_ABOVE_CENTRE = 895.44 - 879.61
    const LETTERS_BELOW_CENTRE = 910.49 - 895.44
    const RING_TOP = 917
    const p = cloudInPainting()
    expect(RING_TOP - (p.label + LETTERS_BELOW_CENTRE)).toBeGreaterThanOrEqual(6)
    const rimBottom = CLOUD.y * 2857 + (FOOT_BOTTOM + RIM) * CLOUD_UNIT
    expect(p.label - LETTERS_ABOVE_CENTRE - rimBottom).toBeGreaterThanOrEqual(0)
    // the label's centre where the ruling puts it: 21 cloud units under the foot's 100
    expect(FOOT_BOTTOM + LABEL_GAP).toBe(121)
    expect(p.label).toBeCloseTo(CLOUD.y * 2857 + (FOOT_BOTTOM + LABEL_GAP) * CLOUD_UNIT, 6)
  })
  // The ayah's ink, as AyahCloud measures it (WebKit under the CSP, 440, 393 and 375 wide alike): its widest line 484.71
  // cloud units across, the block's ink 177.99 high (from data-scale 1.17377 at 200% with the foot at 104, where the
  // height binds; 1.1513 with the foot at 100). PAD_MIN is the room ayahScale keeps between that ink and the cream's
  // lobes' box (cloud.ts), across within ROOM_W.
  it('the ink inside the cream with PAD_MIN round it, at the design size and at the largest size ayahScale allows (item 4)', () => {
    const INK_W = 484.71
    const INK_H = 177.99
    const cream = creamCentre(c)
    for (const s of [1, ayahScale(2, INK_W, INK_H)]) {
      const top = cream.y - (INK_H * s) / 2
      const bottom = cream.y + (INK_H * s) / 2
      expect(top - c.top, `top at ${s}`).toBeGreaterThanOrEqual(PAD_MIN - 1e-6)
      expect(c.bottom - bottom, `bottom at ${s}`).toBeGreaterThanOrEqual(PAD_MIN - 1e-6)
      expect(INK_W * s, `across at ${s}`).toBeLessThanOrEqual(ROOM_W + 1e-6)
    }
    expect(ayahScale(2, INK_W, INK_H)).toBeCloseTo(1.1513, 3)
  })
  it('the foot is the one smooth path of item 9 (its bottom 100 by the ruling of 13 December 18:15), under the lobes, and every layer of the cloud draws it', () => {
    expect(FOOT).toBe('M-387.5,5 C-387.5,72 -250,100 0,100 C250,100 387.5,72 387.5,5 Z')
    expect(c.foot).toBe(FOOT)
    expect(FOOT_BOTTOM).toBe(100)
    // no lobe reaches under the side lobes: the foot alone makes the bottom
    for (const k of c.circles) expect(k.y + k.r).toBeLessThan(74)
    expect(footY(0)).toBeCloseTo(100, 6)
    expect(footY(387.5)).toBeCloseTo(5, 6)
    expect(footY(-200)).toBeCloseTo(footY(200)!, 9)
    expect(footY(400)).toBeNull()
    // smooth: its lower edge falls monotonically from the middle to each end, with no tooth
    let prev = footY(0)!
    for (let x = 1; x <= 387; x++) {
      const y = footY(x)!
      expect(y).toBeLessThanOrEqual(prev + 1e-9)
      prev = y
    }
    const html = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'سورة الرعد', labelLang: 'ar', labelRef: null, labelFit: 1, a11y: 'سورة الرعد: ١٧' }))
    const svg = html.slice(html.indexOf('<svg'), html.indexOf('</svg>'))
    // the clip, the shadow, the gold, the brown edge, the cream and the hairline: six, each one path, the foot
    expect(svg.split(`<path d="${FOOT}"></path>`).length - 1).toBe(6)
    expect((svg.match(/<path /g) ?? []).length).toBe(6)
    expect((svg.match(/<circle /g) ?? []).length).toBe(6 * 14)
  })
})

describe('the ayah in the cloud: ring-ayah.ts, letter for letter', () => {
  it('three lines split at its two pause marks, which joined are the ayah itself', () => {
    const lines = ayahLines()
    expect(lines).toHaveLength(3)
    expect(lines.join(' ')).toBe(RING_AYAH.text)
    // at the marks: «… جُفَاءً ۖ», «… الْأَرْضِ ۚ», «كَذَٰلِكَ … الْأَمْثَالَ» (the ayah's own words, 5 + 8 + 4)
    const w = RING_AYAH.text.split(' ')
    expect(lines).toEqual([w.slice(0, 5).join(' '), w.slice(5, 13).join(' '), w.slice(13).join(' ')])
    expect([w[4], w[12]]).toEqual(['ۖ', 'ۚ'])
    expect(lines.map((l) => lineParts(l).mark)).toEqual(['ۖ', 'ۚ', null])
    expect(AYAH_END).toBe('۝١٧')
  })
  it('the cloud as drawn holds the ayah letter for letter: the pause marks after a no-break space, then the end ۝١٧', () => {
    const html = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'سورة الرعد', labelLang: 'ar', labelRef: null, labelFit: 1, a11y: 'سورة الرعد: ١٧' }))
    const ayah = html.slice(html.indexOf('data-testid="welcome-ayah"'), html.indexOf('<p class="wl-ref'))
    const text = ayah
      .slice(ayah.indexOf('>') + 1)
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
    // the two pause marks and the end each after a no-break space; nothing else between the words
    expect(text.match(/ /g)).toHaveLength(3)
    expect(text.endsWith(` ${AYAH_END}`)).toBe(true)
    // the lines (each its own block) joined by a space, the no-break spaces before the marks as the ayah's spaces:
    // RING_AYAH.text, every letter, mark and haraka
    const lines = [...ayah.matchAll(/<div class="wl-ayah-line">([\s\S]*?)<\/div>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' '))
    expect(lines).toHaveLength(3)
    const shown = lines.join(' ').slice(0, -(1 + AYAH_END.length)).replace(/ /g, ' ')
    expect(shown).toBe(RING_AYAH.text)
    // ring-ayah.txt's own sha256 (relay/w1/0072-review-queue/welcome-lamp/ring-ayah.txt, as welcome-0048.test.ts)
    expect(createHash('sha256').update(shown, 'utf8').digest('hex')).toBe('5f3d2576c0e166ef53bfd81b57443e51fa01cddca89cde84bd96bf3d79dae167')
    // lowered pause marks and the end in their gold
    expect(ayah).toMatch(/<span class="wl-pm"[^>]*> ۖ<\/span>/)
    expect(ayah).toMatch(/<span class="wl-pm"[^>]*> ۚ<\/span>/)
    expect(ayah).toMatch(new RegExp(`<span class="wl-end"[^>]*>${AYAH_END}</span>`))
    expect(ayah).toContain('<span class="wl-pm" style="position:relative;top:0.8em;font-size:0.9em;color:#8a6a2a">')
    expect(ayah).toContain('<span class="wl-end" style="color:#9a7428;font-weight:400">')
    // Amiri 700, 14.2 of 440 at the design size, lines 1.5 apart, lapis
    expect(ayah).toMatch(/font-family:var\(--font-text\);font-weight:700;line-height:1\.5;color:#1b3563;[^"]*font-size:14\.2\d*px/)
  })
  // CLAUDE.md §11 («ممنوع أي تلاوة آلية لنص القرآن أبدًا»): VoiceOver hears the reference, never the ayah's words, as
  // for the ring (add257 §2.4, decision 379), until Talal decides.
  it('hidden from the screen reader (CLAUDE.md §11); the reference read instead', () => {
    expect(AYAH_FOR_SCREEN_READER).toBe(false)
    const html = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'x', labelLang: 'ar', labelRef: null, labelFit: 1, a11y: 'سورة الرعد: ١٧' }))
    expect(html).toMatch(/<div class="wl-ayah" lang="ar" dir="rtl" aria-hidden="true" data-testid="welcome-ayah"/)
    // the cloud is named by its reference alone (an image, its parts hidden)
    expect(html).toMatch(/^<div class="wl-cloud" data-testid="welcome-cloud" style="[^"]*" role="img" lang="ar" aria-label="سورة الرعد: ١٧">/)
    expect(html).toMatch(/<svg class="wl-cloud-svg"[^>]* aria-hidden="true"/)
    expect(html).toMatch(/<p class="wl-ref wl-ref-cloud" lang="ar" aria-hidden="true" data-testid="welcome-ref"/)
  })
  it('the label: «سورة الرعد» in Arabic, the reference in the ayah panel\'s words elsewhere', () => {
    expect(cloudLabel('ar', { ayahSheetTitle: '{name}: {a}' })).toBe('سورة الرعد')
    expect(cloudLabel('en', { ayahSheetTitle: 'Surah {s}, ayah {a}' })).toBe('Surah 13, ayah 17')
  })
  it('the cloud\'s name for the screen reader: the ayah panel\'s own title, in every language (no new string)', () => {
    expect(cloudA11y('ar', { ayahSheetTitle: '{name}: {a}' })).toBe('سورة الرعد: ١٧')
    expect(cloudA11y('en', { ayahSheetTitle: 'Surah {s}, ayah {a}' })).toBe('Surah 13, ayah 17')
    const dir = path.join(ROOT, 'web/src/i18n')
    for (const f of fs.readdirSync(dir).filter((x) => /^[a-z]{2,3}\.ts$/.test(x))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(/ayahSheetTitle: "([^"]+)"/)
      if (m) expect(m[1], f).toMatch(/\{a\}/)
    }
  })
})
