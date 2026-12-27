// The flower arch the default welcome, and the island's setting (relay/w1/topics/welcome-island.md; Talal 15 December
// 10:45 «هذا الي عجبني لاكن محتاج تشوف حل لتصميم الايلاند الي فوق» and 10:48 «هذا» on option A,
// welcome-garden/flower-arch/island-options/A-gold-setting.png): the clear sky round the cutout in the painting's own
// lapis, the gold frame of option A round a measured Dynamic Island centred on it, the chain from the frame's foot. Since
// 27 December the sky takes the painting's elements whole or not at all: on the notch iPhones and on Android its first
// rectangle cut the gold filigree in straight lines.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createElement } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { DEFAULT_DESIGN, DESIGNS } from '../../web/src/v2/welcome/design'
import { ISLANDS } from '../../web/src/v2/welcome/island'
import { CAP, CHAIN, CLEAR, CLEAR_GAP, FRAME, NOTCHES, SKY_SRC, chainClip, clearOf, cutoutOf, frameOf, keepOf, skyCutOf } from '../../web/src/v2/welcome/flower'
import { ClearSky, IslandFrame } from '../../web/src/v2/welcome/island-frame'
import { ART_RATIO, artBox, barUnder } from '../../web/src/v2/welcome/Welcome'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const centre = (c: { x: number; y: number; w: number; h: number }) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 })

describe('item 1: the flower arch is the default, the garden and B5 kept', () => {
  it('DEFAULT_DESIGN is flower; premium and b5 still in DESIGNS with their paintings', () => {
    expect(DEFAULT_DESIGN).toBe('flower')
    expect(Object.keys(DESIGNS).sort()).toEqual(['b5', 'flower', 'premium'])
    for (const d of Object.values(DESIGNS)) expect(fs.existsSync(path.join(ROOT, 'web/public', d.src)), d.src).toBe(true)
  })
})

describe('item 3: the frame of option A, centred on every measured island', () => {
  it('the frame\'s centre is the island\'s centre within 0.5 pt, for every row of ISLANDS (every part of it)', () => {
    expect(ISLANDS.length).toBeGreaterThanOrEqual(5)
    for (const row of ISLANDS) {
      const i = row.island
      const c = centre(i)
      const f = frameOf(i)
      const parts = [{ x: f.cx, y: f.cy }, centre(f.inner), centre(f.outer), { x: (f.dots[0].x + f.dots[1].x) / 2, y: (f.dots[0].y + f.dots[1].y) / 2 }]
      for (const p of parts) {
        expect(Math.abs(p.x - c.x), row.devices).toBeLessThanOrEqual(0.5)
        expect(Math.abs(p.y - c.y), row.devices).toBeLessThanOrEqual(0.5)
      }
      // the dashes mirror each other about the island's middle
      const mid = f.dashes.map((d) => (d.x1 + d.x2) / 2).sort((a, b) => a - b)
      expect(Math.abs(mid[0] + mid[3] - 2 * c.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(mid[1] + mid[2] - 2 * c.x)).toBeLessThanOrEqual(0.5)
      // and the frame is on the screen, clear of its edges
      expect(f.outer.y).toBeGreaterThan(0)
      expect(f.dashes.every((d) => d.x1 > 0 && d.x2 < row.w)).toBe(true)
    }
  })
  it('the geometry of welcome-island.md item 3: 4.3 out, 1 wide, #D6B262, corners half the height and the gap; a hairline 3.3 further at 45%; dots of 4, 13 out', () => {
    expect(FRAME).toMatchObject({ gap: 4.3, stroke: 1, gold: '#D6B262', outer: 3.3, hairOpacity: 0.45, dot: 4, dotOut: 13 })
    const i = ISLANDS.find((r) => r.w === 440)!.island
    const f = frameOf(i)
    expect(i.x - f.inner.x).toBeCloseTo(4.3, 9)
    expect(f.inner.y + f.inner.h - (i.y + i.h)).toBeCloseTo(4.3, 9)
    expect(f.inner.r).toBeCloseTo(i.h / 2 + 4.3, 9)
    expect(f.inner.x - f.outer.x).toBeCloseTo(3.3, 9)
    expect(f.outer.r).toBeCloseTo(i.h / 2 + 7.6, 9)
    expect(f.inner.x - f.dots[0].x).toBeCloseTo(13, 9)
    expect(f.dots[1].x - (f.inner.x + f.inner.w)).toBeCloseTo(13, 9)
    // each dot with a short line either side, 2.3 clear of it: the inner one reaching the hairline, the outer one 6 long
    const left = f.dashes.filter((d) => d.x2 <= f.dots[0].x + 10).sort((a, b) => a.x1 - b.x1)
    expect(left[1].x2).toBeCloseTo(f.outer.x, 9)
    expect(left[1].x1).toBeCloseTo(f.dots[0].x + 2 + 2.3, 9)
    expect(left[0].x2).toBeCloseTo(f.dots[0].x - 2 - 2.3, 9)
    expect(left[0].x2 - left[0].x1).toBeCloseTo(6, 9)
  })
  it('drawn in SVG, no picture: the bezel, the hairline at 45%, the line, two dots and four short lines', () => {
    const f = frameOf(ISLANDS[0].island)
    const html = renderToStaticMarkup(createElement(IslandFrame, { frame: f, w: 393, h: 852 }))
    expect(html.startsWith('<svg class="wl-isle wl-frame"')).toBe(true)
    expect(html).not.toMatch(/<image|<img|url\(/)
    expect(html.split('<rect').length - 1).toBe(3)
    expect(html.split('<circle').length - 1).toBe(2)
    expect(html.split('<line').length - 1).toBe(4)
    expect(html).toContain('stroke="#D6B262" stroke-width="1"')
    expect(html).toContain('stroke-opacity="0.45"')
    expect(html).toContain(`rx="${+(f.inner.r).toFixed(3)}"`)
  })
  it('the chain leaves the frame\'s foot on its middle: shown from the hairline down, its axis on the island\'s centre', () => {
    for (const row of ISLANDS) {
      const i = row.island
      const f = frameOf(i)
      // the painting edge to edge on these screens (Welcome.tsx artBox within 2% of its shape): its box the screen
      expect(Math.abs(row.w / row.h / (1320 / 2857) - 1)).toBeLessThanOrEqual(0.02)
      const cut = cutoutOf({ ios: true, island: i, notch: null, hole: null })
      expect(chainClip(cut, 0, row.h)).toBeCloseTo(f.foot, 9)
      expect(f.foot - (i.y + i.h)).toBeCloseTo(CAP.clip, 9)
      // the sprite's links (x 652–667 of the painting's 1320) centred on 660: the island's middle within 0.25 pt
      const axis = ((CHAIN.x + CHAIN.w / 2) / 1320) * row.w
      expect(Math.abs(axis - f.cx), row.devices).toBeLessThanOrEqual(0.25)
    }
    const wl = read('web/src/v2/welcome/Welcome.tsx')
    // the frame in place of the cap and the darkening round an island; the cap kept for Android's hole
    expect(wl).toContain("const frame = cut?.kind === 'island' && cut.rect ? frameOf(cut.rect) : null")
    expect(wl).toContain('{frame ? <IslandFrame frame={frame} w={screen.w} h={screen.h} /> : cut?.rect && <FlowerCap')
  })
})

describe('item 2: the clear sky round the cutout, no element of the painting ever cut', () => {
  const ios = (w: number, h: number, top: number, island: { x: number; y: number; w: number; h: number } | null = null) => {
    const box = artBox(w, h, { top: 0, right: 0, bottom: 0, left: 0 }, true)
    const cut = skyCutOf(w, h, top, island)
    return { box, cut, pieces: cut ? clearOf(keepOf(cut), box) : [] }
  }
  const names = (l: readonly { of: string }[]) => [...new Set(l.map((p) => p.of))]
  it('the sheet is make-clear.py\'s, lossless with its alpha, the table its own print; every element with its pair', () => {
    const b = fs.readFileSync(path.join(ROOT, 'web/public', SKY_SRC))
    expect(b.subarray(12, 16).toString('latin1')).toBe('VP8L')
    const bits = b.readUInt32LE(21)
    expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]).toEqual([CLEAR.w, CLEAR.h])
    expect((bits >>> 28) & 1).toBe(1)
    expect(createHash('sha256').update(b).digest('hex')).toBe('d255c6540bb20f01faae1426460dc8f506a9059384bc00c1612435e4d4bb31d2')
    for (const of of ['sprigs', 'stars', 'flowers1', 'flowers2']) expect(CLEAR.pieces.filter((p) => p.of === of).length, of).toBe(2)
    for (const p of CLEAR.pieces) {
      expect(p.sx + p.w <= CLEAR.w && p.sy + p.h <= CLEAR.h, p.of).toBe(true)
      for (const q of CLEAR.pieces) if (p !== q) expect(p.sx + p.w <= q.sx || q.sx + q.w <= p.sx || p.sy + p.h <= q.sy || q.sy + q.h <= p.sy, `${p.of} ${q.of}`).toBe(true)
    }
    expect(read('design/welcome-flower/make-clear.py')).toContain("'sprigs': [")
  })
  it('on every measured island nothing drawn is left under the frame or its dashes, and nothing far from it is taken', () => {
    for (const row of ISLANDS) {
      const { box, cut, pieces } = ios(row.w, row.h, row.top, row.island)
      expect(cut).toEqual({ kind: 'island', rect: row.island })
      expect(names(pieces), row.devices).toEqual(['sprigs', 'stars', 'flowers1', 'flowers2'])
      const s = box.width / 1320
      const f = frameOf(row.island)
      // the gold flower the sprig grows from stays: its petals end at x 356 of the painting, clear of the dash
      expect(box.left + 356 * s, row.devices).toBeLessThan(Math.min(...f.dashes.map((d) => d.x1)) + 1)
    }
  })
  it('a notch, measured or not, takes the sprigs whole; a hole at the top takes only what it comes to', () => {
    for (const n of NOTCHES) {
      expect(skyCutOf(n.w, n.h, n.top, null)).toEqual({ kind: 'notch', rect: n.notch })
      expect(names(ios(n.w, n.h, n.top).pieces), n.devices).toContain('sprigs')
    }
    // the 14: the stars and the white flowers under the notch, clear of it, stay
    expect(names(ios(390, 844, 47).pieces)).toEqual(['sprigs'])
    // iPhones in neither table: the X, the 11, the 14 Plus (a notch), and an island not measured yet
    for (const [w, h, top] of [[375, 812, 44], [414, 896, 48], [428, 926, 47]] as const) expect(names(ios(w, h, top).pieces), `${w}x${h}`).toContain('sprigs')
    expect(names(ios(410, 890, 62).pieces)).toContain('sprigs')
    // a status bar with no cutout: nothing
    expect(skyCutOf(375, 667, 20, null)).toBeNull()
    // a Pixel's hole comes to no element: the painting whole; a deep one takes the two flowers beside its cap
    const box = artBox(412, 915, { top: 0, right: 0, bottom: 0, left: 0 }, true)
    expect(clearOf(keepOf({ kind: 'hole', rect: { x: 194, y: 9, w: 24, h: 24 } }), box).filter((p) => p.of === 'sprigs' || p.of === 'stars')).toEqual([])
    expect(names(clearOf(keepOf({ kind: 'hole', rect: { x: 190, y: 12, w: 32, h: 40 } }), box))).toContain('flowers1')
    expect(keepOf({ kind: 'notch', rect: null })).toEqual([])
    expect(CLEAR_GAP).toBe(1)
  })
  it('each piece lies on its own element, from the one sheet; no mask, no straight side', () => {
    const { pieces } = ios(390, 844, 47)
    const html = renderToStaticMarkup(createElement(ClearSky, { pieces, width: 1320 }))
    expect(html.startsWith('<div class="wl-isle wl-sky"')).toBe(true)
    expect(html.split(`<image href="${SKY_SRC}"`).length - 1).toBe(2)
    expect(html).toContain('viewBox="0 0 260 146" style="position:absolute;left:355px;top:46px;overflow:hidden"')
    expect(html).not.toMatch(/mask|gradient/i)
  })
  it('over the painting and under the chain, so the chain and the lantern stay; the sheet decoded before the page is shown', () => {
    const wl = read('web/src/v2/welcome/Welcome.tsx')
    const at = '{sky.length > 0 && <ClearSky pieces={sky} width={box.width} />}'
    expect(wl.indexOf(at)).toBeGreaterThan(wl.indexOf('<img className="wl-paint"'))
    expect(wl.indexOf(at)).toBeLessThan(wl.indexOf("{FLOWER && top === 'chain' && <FlowerChain"))
    expect(wl).toContain('decoded(EDGE_SRC), decoded(SKY_SRC)')
    expect(/^welcome-flower(-[a-z]+)?\.webp$/.test(path.basename(SKY_SRC))).toBe(true)
  })
})

describe('item 4: by the device', () => {
  it('an island the frame and the sky; a notch the sky and the chain whole; Android\'s hole the sky; a browser nothing', () => {
    const wl = read('web/src/v2/welcome/Welcome.tsx')
    expect(wl).toContain("const skyCut = FLOWER && top === 'chain' ? (isNative() && !isAndroid() ? skyCutOf(screen.w, screen.h, screen.top, island) : cut) : null")
    // the measured notches have a sky, never a frame (cutoutOf gives them none: their keys are shared)
    expect(cutoutOf({ ios: true, island: null, notch: null, hole: null })).toBeNull()
    // a hole: its cutout is a hole, so no frame
    expect(cutoutOf({ ios: false, island: null, notch: null, hole: { x: 193, y: 12, w: 26, h: 26 } })?.kind).toBe('hole')
  })
})

describe('items 5 and 6: the frame stays; the rest unchanged', () => {
  it('no reliable signal of the island growing in a web view: the frame stays, written where it is drawn', () => {
    const fl = read('web/src/v2/welcome/flower.ts')
    expect(fl).toContain('iOS gives a web view no word of the island growing')
    expect(read('web/src/v2/welcome/island-frame.tsx')).toContain('stays while the page is shown (item 5: no signal)')
  })
  it('the frame and the sky come in with the pill and «ابدأ», never in the launch screen (.wl-isle)', () => {
    const css = read('web/src/v2/welcome/welcome.css')
    expect(css).toMatch(/\.wl-start,\n\.wl-isle \{\n  opacity: 0;\n  transition: opacity 200ms ease-out;/)
  })
  // CLAUDE.md §8 «حتى لا يتكرر» 4 (the coordinator, 21 Dec): on a screen taller than the painting (a Pixel 7's 412 × 915)
  // the flower arch hangs from the top, so no band with an edge under the status area; the rest goes below it.
  it('the flower arch hangs from the top of a taller screen: no band above it', () => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 }
    const centred = artBox(412, 915, none)
    expect(centred.top).toBeCloseTo(11.6, 1)
    const hung = artBox(412, 915, none, true)
    expect(hung).toEqual({ left: 0, top: 0, width: 412, height: centred.height })
    expect(artBox(412, 915, { top: 0, right: 0, bottom: 24, left: 0 }, true).top).toBe(0)
    // screens of the painting's shape, and wider ones, as before
    expect(artBox(440, 956, none, true)).toEqual(artBox(440, 956, none))
    expect(artBox(375, 667, none, true)).toEqual(artBox(375, 667, none))
    const src = fs.readFileSync(path.join(__dirname, '../../web/src/v2/welcome/Welcome.tsx'), 'utf8')
    expect(src).toContain('artBox(window.innerWidth, window.innerHeight, NO_INSETS, FLOWER)')
    expect(src).toContain("artBox(vw, vh, NO_INSETS, FLOWER) : android ? artBox(vw, vh, { ...insets, top: 0, bottom: barUnder(vh, insets.bottom) }, FLOWER) : artBox(vw, vh, insets, FLOWER)")
    // the meadow goes on under a bar of three buttons: the painting as wide as the screen there (the river to both edges), the two
    // marks' foot (95.4% of it) three points and more above the bar
    const phones = [[412, 915], [360, 800], [384, 854], [393, 873], [411, 914], [360, 780], [384, 832], [393, 851], [412, 892], [320, 640]] as const
    for (const [w, h] of phones)
      for (const bar of [0, 16, 24, 48]) {
        const b = artBox(w, h, { top: 0, right: 0, left: 0, bottom: barUnder(h, bar) }, true)
        expect(b.top, `${w} × ${h}, ${bar}`).toBe(0)
        expect(h - bar - 0.954 * b.height, `${w} × ${h}, ${bar}`).toBeGreaterThanOrEqual(2.99)
        if (h >= (w / ART_RATIO) * 0.999) expect(b.width, `${w} × ${h}, ${bar}`).toBe(w)
        // and never stretched past the 2% it is allowed
        expect(Math.abs(b.width / b.height / ART_RATIO - 1), `${w} × ${h}, ${bar}`).toBeLessThanOrEqual(0.0201)
      }
    expect(barUnder(915, 0)).toBe(0)
    // Android whatever its cutout: a hole at a corner is counted in the top inset too, with the status bar hidden
    expect(src).toContain('        android = isAndroid()\n')
  })
})
