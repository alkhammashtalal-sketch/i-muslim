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
import { AYAH_END, CLOUD, CLOUD_UNIT, PAD_MIN, ROOM_W, ayahLines, ayahScale, cloudInPainting, cloudShape, creamCentre, lineParts } from '../../web/src/v2/welcome/cloud'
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
  it('the design: premium by default, B5 kept whole and chosen by VITE_WELCOME_DESIGN=b5', () => {
    expect(WELCOME_DESIGN).toBe('premium')
    expect(DESIGNS.b5).toEqual({ src: '/art/welcome-B5.webp', disc: { x: 0.4992, y: 0.3592 }, name: 50 })
    expect(fs.existsSync(path.join(ROOT, 'web/public/art/welcome-B5.webp'))).toBe(true)
    expect(read('web/src/v2/welcome/design.ts')).toContain("import.meta.env.VITE_WELCOME_DESIGN === 'b5' ? 'b5' : 'premium'")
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
  it('its 23 circles and its rect, to 0.06 of a unit', () => {
    const c = cloudShape()
    expect(circles).toHaveLength(23)
    expect(c.circles).toHaveLength(23)
    c.circles.forEach((k, i) => {
      expect(Math.abs(k.x + 589 - circles[i][0]), `circle ${i} x`).toBeLessThan(0.06)
      expect(Math.abs(k.y + 670 - circles[i][1]), `circle ${i} y`).toBeLessThan(0.06)
      expect(Math.abs(k.r - circles[i][2]), `circle ${i} r`).toBeLessThan(0.06)
    })
    expect(clip).toContain(`<rect x="${c.rect.x + 589}" y="${c.rect.y + 670}" width="${c.rect.w.toFixed(1)}" height="${c.rect.h.toFixed(1)}"/>`)
    // the lobes' box: the reference's gradient from 521.54 to 773.42
    expect(c.top + 670).toBeCloseTo(521.5388, 1)
    expect(c.bottom + 670).toBeCloseTo(773.4237, 1)
  })
  it('its colours, filters and tails, as in the reference', () => {
    const tsx = read('web/src/v2/welcome/AyahCloud.tsx')
    for (const c of ['#fffbf1', '#f5ead0', '#e7d3a7', '#fffdf6', '#f7e3a3', '#c99a3e', '#f3d78e', '#b0832e', '#ecca7a', '#7a5a1e', '#b88d38', '#fff4cf']) {
      expect(ov.toLowerCase(), c).toContain(c)
      expect(tsx.toLowerCase(), c).toContain(c)
    }
    expect(tsx).toContain('<feGaussianBlur in="SourceAlpha" stdDeviation="11" />')
    expect(tsx).toContain('<feMorphology in="SourceAlpha" operator="erode" radius="9" result="a" />')
    expect(tsx).toContain('<feMorphology in="SourceAlpha" operator="erode" radius="10.6" result="b" />')
    expect(tsx).toContain('<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={3} seed={4} />')
    expect(tsx).toContain('<feFuncA type="table" tableValues="0 0.09" />')
    // one gradient for the whole cloud, in the page's units (never one per circle)
    expect(tsx).toMatch(/<linearGradient id="wlc-fill" gradientUnits="userSpaceOnUse"/)
    expect(ov).toContain('d="M202.0,696.2 c-22,4 -44,-6 -48,-24 c-4,-18 12,-32 30,-26 c14,5 14,22 2,26 c-9,3 -15,-5 -12,-11"')
  })
  it('its place in the painting: the centre (659.6, 745.8), 862 × 293; «سورة الرعد» at 890.7', () => {
    expect(CLOUD.x * 1320).toBeCloseTo(659.6, 6)
    expect(CLOUD.y * 2857).toBeCloseTo(745.8, 6)
    expect(CLOUD.w * CLOUD_UNIT).toBeCloseTo(862, -0.5)
    expect(CLOUD.h * CLOUD_UNIT).toBeCloseTo(293, -0.5)
    const p = cloudInPainting()
    expect(Math.abs(p.label - 890.7)).toBeLessThan(1)
    // under the pill (its foot at 16.49% + 17/440 of the width: 522.1) and over the medallion's gold (917)
    expect(p.top).toBeGreaterThan(0.1649 * 2857 + 51)
    expect(p.label + 20).toBeLessThan(917)
    // the tails within the painting's inner frame (x 88 … 1232)
    expect(p.left).toBeGreaterThan(88)
    expect(p.right).toBeLessThan(1232)
    // its place inline (the first screen's style sheet within its budget)
    expect(read('web/src/v2/welcome/AyahCloud.tsx')).toContain("const S_CLOUD: CSSProperties = { position: 'absolute', left: '49.97%', top: '26.104%',")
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
    // the cream's centre, the text centred on it
    expect(creamCentre(base).y).toBeCloseTo((521.5388 + 773.4237) / 2 - 670, 1)
    const src = read('web/src/v2/welcome/AyahCloud.tsx')
    expect(src).toContain('<CloudSvg c={SHAPE} cu={cu} />')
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
