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
import { AYAH_END, CLOUD, CLOUD_UNIT, GROW_W_MAX, ROOM_W, ayahLines, cloudGrowth, cloudInPainting, cloudShape, creamCentre, lineParts } from '../../web/src/v2/welcome/cloud'
import { AyahCloud } from '../../web/src/v2/welcome/AyahCloud'
import { AYAH_FOR_SCREEN_READER, DESIGNS, WELCOME_DESIGN } from '../../web/src/v2/welcome/design'
import { cloudLabel } from '../../web/src/v2/welcome/Welcome'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

describe('the premium painting', () => {
  it('welcome-premium.webp: lossless (VP8L alone), 1320 × 2857, byte for byte the file made from painting-premium.png', () => {
    const b = fs.readFileSync(path.join(ROOT, 'web/public/art/welcome-premium.webp'))
    expect(createHash('sha256').update(b).digest('hex')).toBe('68ceb12041da9bf71eabe404231969f4fa6b180c2ee2c9d00dee31c47352645c')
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
    const css = read('web/src/v2/welcome/welcome.css')
    expect(css).toMatch(/\.wl-cloud \{\n  position: absolute;\n  left: 49\.97%;\n  top: 26\.104%;/)
  })
  it('grows with the text: across to 1.16 at most, then down; never smaller', () => {
    const base = cloudShape()
    expect(cloudGrowth(500, 150)).toEqual({ w: CLOUD.w, h: CLOUD.h, roomW: ROOM_W })
    const g = cloudGrowth(ROOM_W * 1.1, 100)
    expect(g.w / CLOUD.w).toBeCloseTo(1.1, 6)
    expect(g.h / CLOUD.h).toBeCloseTo(1.1, 6)
    const big = cloudGrowth(ROOM_W * 3, 700)
    expect(big.w / CLOUD.w).toBeCloseTo(GROW_W_MAX, 6)
    const c = cloudShape(big.w, big.h)
    expect(c.bottom - c.top - 40).toBeGreaterThanOrEqual(700 - 1e-6)
    expect(base.bottom - base.top).toBeLessThan(c.bottom - c.top)
    // the cream's centre moves with the shape, and the text is centred on it
    expect(creamCentre(base).y).toBeCloseTo((521.5388 + 773.4237) / 2 - 670, 1)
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
    const html = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'سورة الرعد', labelLang: 'ar', labelRef: null, labelFit: 1 }))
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
    expect(ayah).toContain('<span class="wl-pm"> ۖ</span>')
    expect(ayah).toContain('<span class="wl-pm"> ۚ</span>')
    expect(ayah).toContain(`<span class="wl-end">${AYAH_END}</span>`)
    const css = read('web/src/v2/welcome/welcome.css')
    expect(css).toMatch(/\.wl-pm \{\n  position: relative;\n  top: 0\.8em;\n  font-size: 0\.9em;\n  color: #8a6a2a;\n\}/)
    expect(css).toMatch(/\.wl-end \{\n  color: #9a7428;\n  font-weight: 400;\n\}/)
    expect(css).toMatch(/font-size: calc\(var\(--u\) \* 14\.2 \* var\(--ts, 1\)\);\n  line-height: 1\.5;\n  color: #1b3563;/)
  })
  // CLAUDE.md §11 («ممنوع أي تلاوة آلية لنص القرآن أبدًا»): VoiceOver hears the reference, never the ayah's words, as
  // for the ring (add257 §2.4, decision 379), until Talal decides.
  it('hidden from the screen reader (CLAUDE.md §11); the reference read instead', () => {
    expect(AYAH_FOR_SCREEN_READER).toBe(false)
    const html = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'x', labelLang: 'ar', labelRef: null, labelFit: 1 }))
    expect(html).toMatch(/<div class="wl-ayah" lang="ar" dir="rtl" aria-hidden="true" data-testid="welcome-ayah"/)
    expect(html).toMatch(/<svg class="wl-cloud-svg"[^>]* aria-hidden="true"/)
    expect(html).toMatch(/<p class="wl-ref wl-ref-cloud" lang="ar" aria-hidden="true" data-testid="welcome-ref"/)
  })
  it('the label: «سورة الرعد» in Arabic, the reference in the ayah panel\'s words elsewhere', () => {
    expect(cloudLabel('ar', { ayahSheetTitle: '{name}: {a}' })).toBe('سورة الرعد')
    expect(cloudLabel('en', { ayahSheetTitle: 'Surah {s}, ayah {a}' })).toBe('Surah 13, ayah 17')
  })
})
