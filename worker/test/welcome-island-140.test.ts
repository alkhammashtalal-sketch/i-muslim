// The flower arch the default welcome, and the island's setting (relay/w1/topics/welcome-island.md; Talal 15 December
// 10:45 «هذا الي عجبني لاكن محتاج تشوف حل لتصميم الايلاند الي فوق» and 10:48 «هذا» on option A,
// welcome-garden/flower-arch/island-options/A-gold-setting.png): the clear sky round the cutout in the painting's own
// lapis, the gold frame of option A round a measured Dynamic Island centred on it, the chain from the frame's foot; a
// notch the sky and the chain, Android's hole the sky, anything unmeasured nothing.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createElement } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { DEFAULT_DESIGN, DESIGNS } from '../../web/src/v2/welcome/design'
import { ISLANDS } from '../../web/src/v2/welcome/island'
import { CAP, CHAIN, CHAIN_SIDE, FRAME, NOTCHES, SKY, SKY_SRC, chainClip, cutoutOf, frameOf, notchSkyOf, skyOf } from '../../web/src/v2/welcome/flower'
import { IslandFrame, SkyPatch } from '../../web/src/v2/welcome/island-frame'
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

describe('item 2: the clear sky round the cutout', () => {
  it('37 pt either side of the cutout, 78 from the screen\'s top, its sides and foot fading over 9', () => {
    expect(SKY).toMatchObject({ side: 37, foot: 78, feather: 9 })
    const i = ISLANDS.find((r) => r.w === 440)!.island
    expect(skyOf(i)).toEqual({ x: i.x - 37, y: 0, w: i.w + 74, h: 78 })
    // never above the painting (Android, a screen taller than the painting): from its top to the same foot
    expect(skyOf({ x: 193, y: 12, w: 26, h: 26 }, 11.6)).toEqual({ x: 156, y: 11.6, w: 100, h: 78 - 11.6 })
    expect(read('web/src/v2/welcome/Welcome.tsx')).toContain('const sky = skyCut ? skyOf(skyCut, box.top) : null')
    // the frame inside it, with room for the fade
    for (const row of ISLANDS) {
      const s = skyOf(row.island)
      const f = frameOf(row.island)
      expect(f.dashes.every((d) => d.x1 >= s.x + SKY.feather && d.x2 <= s.x + s.w - SKY.feather), row.devices).toBe(true)
      expect(f.foot).toBeLessThan(s.h - SKY.feather)
    }
  })
  it('the painting\'s own lapis (make-sky.py), lossless, one piece larger than every patch; faded by two masks', () => {
    const b = fs.readFileSync(path.join(ROOT, 'web/public', SKY_SRC))
    expect(b.subarray(12, 16).toString('latin1')).toBe('VP8L')
    const bits = b.readUInt32LE(21)
    expect([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]).toEqual([SKY.w, SKY.h])
    expect(createHash('sha256').update(b).digest('hex')).toBe('fcd7aca77379ecd059b98b8e0ef4438adbcb4d0fd3efa0c04a648d34ba8832a2')
    expect(read('design/welcome-flower/make-sky.py')).toContain('SKY_BOX = (220, 610, 1120, 890)')
    // every patch fits in the one piece at the painting's scale (no seam): the islands, the notches, a Pixel's hole
    const fits = (cut: { w: number }, screenW: number) => {
      const s = skyOf({ x: 0, y: 0, w: cut.w, h: 1 })
      return s.w * (1320 / screenW) <= SKY.w && s.h * (1320 / screenW) <= SKY.h
    }
    for (const r of ISLANDS) expect(fits(r.island, r.w), r.devices).toBe(true)
    for (const r of NOTCHES) expect(fits(r.notch, r.w), r.devices).toBe(true)
    expect(fits({ w: 26 }, 412)).toBe(true)
    const html = renderToStaticMarkup(createElement(SkyPatch, { sky: { x: 120.28, y: 0, w: 199.44, h: 78 }, box: { left: 0, top: 0, width: 440 } }))
    expect(html.startsWith('<svg class="wl-isle wl-sky"')).toBe(true)
    expect(html.split(`<image href="${SKY_SRC}"`).length - 1).toBe(4)
    expect(html).toContain('scale(-1 1)')
    expect(html).toContain('scale(1 -1)')
    expect(html).toContain('scale(-1 -1)')
    expect(html).toContain('mask="url(#wl-sky-mx)"')
    expect(html).toContain('mask="url(#wl-sky-my)"')
  })
  it('over the painting and under the chain, so the chain and the lantern stay; in the welcome\'s file list', () => {
    const wl = read('web/src/v2/welcome/Welcome.tsx')
    expect(wl.indexOf('{sky && <SkyPatch sky={sky} box={box} />}')).toBeGreaterThan(wl.indexOf('<img className="wl-paint"'))
    expect(wl.indexOf('{sky && <SkyPatch sky={sky} box={box} />}')).toBeLessThan(wl.indexOf("{FLOWER && top === 'chain' && <FlowerChain"))
    // over the sky the chain alone, its links (columns 10–21 of the sprite's 32) whole; without it the sprite whole, as before
    expect(CHAIN.w).toBe(32)
    expect(CHAIN_SIDE).toBeLessThanOrEqual(9)
    expect(CHAIN_SIDE).toBeGreaterThan(6)
    expect(wl).toContain('side={sky ? CHAIN_SIDE : 0} />')
    expect(wl).toContain('clipPath: `inset(${clip.toFixed(2)}px ${(side / CHAIN.w) * 100}% 0)`,')
    // the sky's tile decoded before the page is shown
    expect(wl).toContain('decoded(EDGE_SRC), decoded(SKY_SRC)')
    expect(/^welcome-flower(-[a-z]+)?\.webp$/.test(path.basename(SKY_SRC))).toBe(true)
  })
})

describe('item 4: by the device', () => {
  it('an island the frame and the sky; a notch (shared key or not) the sky and the chain whole; Android\'s hole the sky; unmeasured nothing', () => {
    const wl = read('web/src/v2/welcome/Welcome.tsx')
    expect(wl).toContain("const skyCut = FLOWER && top === 'chain' ? (cut?.rect ?? (isNative() && !isAndroid() ? notchSkyOf(screen.w, screen.h, screen.top) : null)) : null")
    // the measured notches have a sky, never a frame (cutoutOf gives them none: their keys are shared)
    for (const n of NOTCHES) {
      expect(notchSkyOf(n.w, n.h, n.top)).toEqual(n.notch)
      expect(cutoutOf({ ios: true, island: null, notch: null, hole: null })).toBeNull()
    }
    // a hole: its cutout is a hole, so no frame
    expect(cutoutOf({ ios: false, island: null, notch: null, hole: { x: 193, y: 12, w: 26, h: 26 } })?.kind).toBe('hole')
    // an unmeasured screen: nothing
    expect(notchSkyOf(390, 844, 44)).toBeNull()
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
    // the sky from the screen's top there
    expect(skyOf({ x: 193, y: 12, w: 26, h: 26 }, hung.top)).toEqual({ x: 156, y: 0, w: 100, h: 78 })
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
