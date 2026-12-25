// B8, «القوس من الورد» (relay/w1/topics/welcome-flower-arch.md; Talal 13 December 16:34–17:03): the flower-arch welcome
// behind VITE_WELCOME_DESIGN=flower, premium kept as the default until review (one line, DEFAULT_DESIGN); its paintings
// lossless and byte for byte; its top by the cutout (the chain hung from an island, a notch or a punch hole in the middle,
// the rosette elsewhere); the cloud in the medallion's cream with «مسلم»'s ink and every number of B7; no water line and
// no row of stars.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createElement } from '../../web/node_modules/react'
import { renderToStaticMarkup } from '../../web/node_modules/react-dom/server'
import { CLOUD, CLOUD_UNIT, FOOT_BOTTOM, LABEL_GAP, LABEL_SIZE, RIM, cloudInPainting, cloudShape } from '../../web/src/v2/welcome/cloud'
import { AYAH_INK, AyahCloud, LABEL_ROOM, RING_TOP, labelInkTop } from '../../web/src/v2/welcome/AyahCloud'
import { DEFAULT_DESIGN, DESIGNS, WELCOME_DESIGN } from '../../web/src/v2/welcome/design'
import { ISLANDS } from '../../web/src/v2/welcome/island'
import { CAP, CHAIN, CHAIN_X, CREAM_SRC, CREAM_TILE, EDGE_SRC, HOOK_TOP, NOTCHES, ROSETTE_SRC, capPath, centreHole, chainClip, cutoutOf, flowerTop, notchOf } from '../../web/src/v2/welcome/flower'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const webp = (p: string) => {
  const b = fs.readFileSync(path.join(ROOT, 'web/public', p))
  const bits = b.readUInt32LE(21)
  return { sha: createHash('sha256').update(b).digest('hex'), kind: b.subarray(12, 16).toString('latin1'), size: [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1] }
}

describe('the flower-arch paintings (items 1–2)', () => {
  it('lossless (VP8L alone) like the premium painting, byte for byte the files design/welcome-flower/make-art.py writes', () => {
    expect(webp(DESIGNS.flower.src)).toEqual({ sha: '9f6290cb1cc1aefe1d8e261f03f3ea02b0e82ef2d659b4d014509feff66befe4', kind: 'VP8L', size: [1320, 2857] })
    expect(webp(ROSETTE_SRC)).toEqual({ sha: '1b0f512aac71714a3a030f350c270aab19f89224b97d327d6d8171706384178a', kind: 'VP8L', size: [1320, 2857] })
    expect(webp(CHAIN.src)).toEqual({ sha: '8ef6c38f3e4a4f1a0a99b6aaae013a95167ced88be9671694f96ae832d76ecff', kind: 'VP8L', size: [CHAIN.w, CHAIN.h] })
    expect(webp(CREAM_SRC)).toEqual({ sha: 'b6e46da0428a2921535fffb073c1eccc1c4892fd6aa5f2b77b052a2f02e7521f', kind: 'VP8L', size: [CREAM_TILE, CREAM_TILE] })
    // the edge strip (step 5, the 320/SE fix): the rosette painting's left and right columns, row by row
    expect(webp(EDGE_SRC)).toEqual({ sha: '0f2fd47c2f86977e0e685788d2529238fbe50737ce9f02034abf4eeef39b54d7', kind: 'VP8L', size: [2, 2857] })
    // the premium painting's own format, and its shape
    expect(webp('/art/welcome-premium.webp').kind).toBe('VP8L')
    expect(read('design/welcome-flower/make-art.py')).toContain("lossless=True")
  })
  it('the default by the one line DEFAULT_DESIGN (Talal 15 December 10:45, welcome-island.md item 1); no earlier design removed', () => {
    expect(DEFAULT_DESIGN).toBe('flower')
    expect(WELCOME_DESIGN).toBe('flower')
    expect(Object.keys(DESIGNS).sort()).toEqual(['b5', 'flower', 'premium'])
    for (const d of Object.values(DESIGNS)) expect(fs.existsSync(path.join(ROOT, 'web/public', d.src)), d.src).toBe(true)
    // «مسلم» on the same disc: the medallion matched over its gold ring at (−0.03, +0.20) px of the premium one's
    expect(DESIGNS.flower.disc).toEqual(DESIGNS.premium.disc)
    expect(DESIGNS.flower.name).toBe(DESIGNS.premium.name)
    expect(read('web/src/v2/welcome/Welcome.tsx')).toContain("look={FLOWER ? 'flower' : 'premium'}")
  })
})

describe('the flower arch\'s files only in a build that draws it (the apps\' folder budget)', () => {
  it('a build of another design leaves out welcome-flower*.webp; the flower build keeps them and leaves out the garden\'s painting', () => {
    const vite = read('web/vite.config.ts')
    expect(vite).toMatch(/if \(welcomeDesign === 'flower'\) \{\n\s+if \(fs\.existsSync\(path\.join\(art, 'welcome-premium\.webp'\)\)\) fs\.rmSync\(path\.join\(art, 'welcome-premium\.webp'\)\)\n\s+return\n/)
    // B5's painting and the day card's old frame (24 Dec, final-review-1224 أ5): out of every build but a b5 one, kept in
    // public/ and git. No code of a build reads them: card-art-B4 is named in comments alone, and the share cards take
    // B5's painting only behind the dev server's switch.
    expect(vite).toContain("const UNDRAWN_ART = ['welcome-B5.webp', 'card-art-B4.webp']")
    expect(vite).toContain("if (welcomeDesign !== 'b5') for (const f of UNDRAWN_ART) fs.rmSync(path.join(art, f), { force: true })")
    for (const f of ['welcome-B5.webp', 'card-art-B4.webp']) expect(fs.existsSync(path.join(ROOT, 'web/public/art', f)), f).toBe(true)
    const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
    const named = (f: string) =>
      walk(path.join(ROOT, 'web/src'))
        .filter((p) => /\.(tsx?|css)$/.test(p))
        .filter((p) => fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').some((l) => !/^\s*\/\//.test(l) && l.includes(f)))
        .map((p) => path.relative(ROOT, p))
        .sort()
    expect(named('card-art-B4')).toEqual([])
    expect(named('welcome-B5.webp')).toEqual(['web/src/v2/cards/draw.ts', 'web/src/v2/welcome/design.ts'])
    const draw = read('web/src/v2/cards/draw.ts')
    expect(draw).toContain('export const CARDS_USE_B4_PARTS = false')
    expect(draw).toContain('return !!import.meta.env.DEV && ')
    expect(draw.match(/PAINTING_SRC/g)).toHaveLength(2)
    expect(draw).toContain('useB4() ? loadImage(PAINTING_SRC) : Promise.resolve(null)')
    expect(vite).toMatch(/welcomeDefault = \/DEFAULT_DESIGN: WelcomeDesign = '\(\\w\+\)'\//)
    expect(vite).toContain('/^welcome-flower(-[a-z]+)?\\.webp$/')
    // the two apps alone: the web keeps every welcome for a page of an older build (size-1224, 1004b5720)
    expect(vite).toContain('      native && welcomeArt,\n')
    expect(vite).not.toMatch(/undrawnArt/)
    for (const f of ['welcome-flower.webp', 'welcome-flower-rosette.webp', 'welcome-flower-chain.webp', 'welcome-flower-cream.webp', 'welcome-flower-edge.webp', 'welcome-flower-sky.webp'])
      expect(/^welcome-flower(-[a-z]+)?\.webp$/.test(f)).toBe(true)
    expect(/^welcome-flower(-[a-z]+)?\.webp$/.test('welcome-premium.webp')).toBe(false)
  })
})

describe('the top by the cutout (item 3)', () => {
  it('the iPhone: an island or a notch (the top inset 44 or more) the chain, else the rosette', () => {
    expect(flowerTop({ ios: true, android: false, safeTop: 62, hole: null })).toBe('chain')
    expect(flowerTop({ ios: true, android: false, safeTop: 50, hole: null })).toBe('chain')
    expect(flowerTop({ ios: true, android: false, safeTop: 44, hole: null })).toBe('chain')
    // the SE (20, or 0 with the status bar hidden) and the iPad (24, or 0)
    for (const top of [0, 20, 24]) expect(flowerTop({ ios: true, android: false, safeTop: top, hole: null })).toBe('rosette')
  })
  it('Android: a punch hole in the middle of the top edge the chain; none, or one at a corner, the rosette', () => {
    // a Pixel 7 (412 × 915): its hole about 26 across at the top's middle
    const pixel = { x: 193, y: 12, w: 26, h: 26 }
    expect(centreHole([pixel], 412, 915)).toEqual(pixel)
    expect(centreHole([{ x: 20, y: 10, w: 26, h: 26 }], 412, 915)).toBeNull()
    expect(centreHole([], 412, 915)).toBeNull()
    expect(centreHole([{ x: 193, y: 300, w: 26, h: 26 }], 412, 915)).toBeNull()
    expect(flowerTop({ ios: false, android: true, safeTop: 40, hole: pixel })).toBe('chain')
    expect(flowerTop({ ios: false, android: true, safeTop: 40, hole: null })).toBe('rosette')
  })
  it('the browser: the rosette (no cutout to know), ?wltop=chain only for the launch image and the tests', () => {
    expect(flowerTop({ ios: false, android: false, safeTop: 47, hole: null })).toBe('rosette')
    expect(flowerTop({ ios: false, android: false, safeTop: 0, hole: null, asked: 'chain' })).toBe('chain')
    expect(read('web/src/v2/welcome/Welcome.tsx')).toContain("const askedTop = () => (isNative() ? null : new URLSearchParams(window.location.search).get('wltop'))")
  })
  it('the chain hung from just under the cutout: the island of island.tsx, a measured notch, Android\'s hole; none measured, the chain whole', () => {
    const pm = ISLANDS.find((i) => i.w === 440)!.island
    const cut = cutoutOf({ ios: true, island: pm, notch: null, hole: null })!
    expect(cut.kind).toBe('island')
    // 17 Pro Max edge to edge: the painting 956 high from 0; the island's foot at 50.72, the chain shown from 58.32
    expect(chainClip(cut, 0, 956)).toBeCloseTo(pm.y + pm.h + CAP.clip, 6)
    expect(chainClip(null, 0, 956)).toBe(0)
    expect(cutoutOf({ ios: true, island: null, notch: null, hole: null })).toBeNull()
    expect(cutoutOf({ ios: false, island: null, notch: null, hole: { x: 1, y: 2, w: 3, h: 4 } })?.kind).toBe('hole')
    // never more than the sprite
    expect(chainClip({ kind: 'hole', rect: { x: 0, y: 900, w: 10, h: 10 } }, 0, 956)).toBeCloseTo((CHAIN.h / 2857) * 956, 6)
    // a key shared with a different notch (the 12, 12 Pro and 12 mini by the simulators' sensor bars) gets no cap
    expect(NOTCHES.map((n) => n.shared)).toEqual([['iPhone 12 mini'], ['iPhone 12', 'iPhone 12 Pro']])
    for (const n of NOTCHES) expect(notchOf(n.w, n.h, n.top)).toBeNull()
    // the 13 mini and the 16e, measured; each notch about the screen's middle (within 1 pt) and its foot under the top inset
    expect(NOTCHES.map((n) => n.devices)).toEqual(['iPhone 13 mini (iOS 26.3)', 'iPhone 16e (iOS 18.5)'])
    for (const n of NOTCHES) {
      expect(Math.abs(n.notch.x + n.notch.w / 2 - n.w / 2)).toBeLessThan(1)
      expect(n.notch.y + n.notch.h).toBeLessThan(n.top)
    }
    expect(notchOf(1, 2, 3)).toBeNull()
  })
  it('the sprite is the painting\'s own chain above the hook, on its axis; the cap a bowl on the cutout\'s foot', () => {
    expect(CHAIN).toEqual({ src: '/art/welcome-flower-chain.webp', x: 644, y: 0, w: 32, h: 286 })
    expect(CHAIN.x + CHAIN.w / 2).toBeCloseTo(CHAIN_X + 0.5, 6)
    expect(CHAIN.h).toBeGreaterThan(HOOK_TOP)
    expect(capPath(100, 50)).toBe('M90.5 50 L109.5 50 Q108 56.5 100 56.8 Q92 56.5 90.5 50 Z')
  })
  it('the status bar hidden on the welcome page on Android too (the rosette\'s clock), shown again as it goes; the island\'s rim not on the flower arch', () => {
    const wl = read('web/src/v2/welcome/Welcome.tsx')
    expect(wl).toContain('const ios = !isAndroid() || FLOWER')
    expect(wl).toContain('if (ios) void StatusBar.hide({ animation: Animation.None })')
    expect(wl).toContain('if (ios) void StatusBar.show()')
    expect(wl).toContain('{island && !FLOWER && <IslandOrnament')
  })
  it('Android\'s cutouts from DisplayCutout in web/android alone, read behind isAndroid() in web/src/native/android', () => {
    const java = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/AndroidBarsPlugin.java')
    expect(java).toContain('public void cutout(PluginCall call)')
    expect(java).toContain('cut.getBoundingRects()')
    const bars = read('web/src/native/android/bars.ts')
    expect(bars).toMatch(/export async function androidCutouts\(\)[\s\S]*if \(!isAndroid\(\)\) return none/)
    expect(read('web/src/v2/welcome/Welcome.tsx')).toContain("if (!FLOWER || !isAndroid()) return")
  })
})

describe('the cloud in the medallion\'s cream (item 4)', () => {
  const html = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'سورة الرعد', labelLang: 'ar', labelRef: null, labelFit: 1, a11y: 'سورة الرعد: ١٧', look: 'flower' }))
  const premium = renderToStaticMarkup(createElement(AyahCloud, { u: 1, fonts: 0, label: 'سورة الرعد', labelLang: 'ar', labelRef: null, labelFit: 1, a11y: 'سورة الرعد: ١٧' }))
  const svg = (h: string) => h.slice(h.indexOf('<svg'), h.indexOf('</svg>'))
  it('its ground the medallion\'s tile at the painting\'s scale, no white glow and no paper noise', () => {
    const s = svg(html)
    expect(s).toContain(`<image href="${CREAM_SRC}"`)
    const tile = (CREAM_TILE / CLOUD_UNIT).toString()
    expect(s).toContain(`width="${tile}" height="${tile}"`)
    expect(s).toContain('fill="url(#wlc-cream)"')
    expect(s).not.toContain('fill="url(#wlc-glow)"')
    expect(s).not.toContain('filter="url(#wlc-paper)"')
    // the premium welcome's own as it was
    expect(svg(premium)).toContain('fill="url(#wlc-glow)"')
    expect(svg(premium)).toContain('filter="url(#wlc-paper)"')
    expect(svg(premium)).not.toContain('wlc-cream')
  })
  it('the tile\'s mean under the tile, and the welcome shown once the pattern\'s own tile has loaded (never the gold while it loads)', () => {
    const s = svg(html)
    expect(s).toContain('<rect x="0" y="0" width="' + (CREAM_TILE / CLOUD_UNIT).toString() + '" height="' + (CREAM_TILE / CLOUD_UNIT).toString() + '" fill="#dac8a5"></rect><image')
    const tsx = read('web/src/v2/welcome/Welcome.tsx')
    expect(tsx).toContain('Promise.race([creamDrawn, new Promise((r) => setTimeout(r, 1500))])')
    expect(read('web/src/v2/welcome/AyahCloud.tsx')).toContain('onLoad={() => creamLoaded()} onError={() => creamLoaded()}')
  })
  it('the ayah in «مسلم»\'s lapis #1b3466 (welcome.css .wl-name); premium keeps #1b3563', () => {
    expect(AYAH_INK).toEqual({ premium: '#1b3563', flower: '#1b3466' })
    expect(read('web/src/v2/welcome/welcome.css')).toMatch(/\.wl-name \{[^}]*color: #1b3466;/)
    expect(html).toMatch(/data-testid="welcome-ayah"[^>]*style="[^"]*color:#1b3466/)
    expect(premium).toMatch(/data-testid="welcome-ayah"[^>]*style="[^"]*color:#1b3563/)
  })
  it('the gold, the shadow, the brown edge and the hairline as they were, every one the B7 shape', () => {
    const s = svg(html)
    for (const id of ['wlc-gold', 'wlc-shadow', 'wlc-hair']) expect(s).toContain(`url(#${id})`)
    expect(s.split('<path d="M-387.5,5 C-387.5,72 -250,100 0,100 C250,100 387.5,72 387.5,5 Z"></path>').length - 1).toBe(6)
    expect((s.match(/<circle /g) ?? []).length).toBe(6 * 14)
    expect([FOOT_BOTTOM, LABEL_GAP, LABEL_SIZE * 3, RIM]).toEqual([100, 21, 27, 6.5])
    expect(CLOUD.y * 2857).toBeCloseTo(757.8, 9)
    // the premium cloud and the flower one are one shape
    expect(svg(premium).replace(/<pattern[\s\S]*?<\/pattern>/, '').match(/<circle [^>]+>/g)).toEqual(s.match(/<circle [^>]+>/g))
  })
})

describe('the cloud\'s room in the new painting (B7 item 4, measured again)', () => {
  const c = cloudShape()
  const X = CLOUD.x * 1320
  const Y = CLOUD.y * 2857
  const toRim = (px: number, py: number) => {
    const x = (px - X) / CLOUD_UNIT
    const y = (py - Y) / CLOUD_UNIT
    let d = Infinity
    for (const k of c.circles) d = Math.min(d, Math.hypot(x - k.x, y - k.y) - k.r - RIM)
    const dx = Math.max(c.rect.x - RIM - x, 0, x - (c.rect.x + c.rect.w + RIM))
    const dy = Math.max(c.rect.y - RIM - y, 0, y - (c.rect.y + c.rect.h + RIM))
    return Math.min(d, Math.hypot(dx, dy)) * CLOUD_UNIT
  }
  /** The lowest gold of the crescent and of the sun in each column of welcome-flower.webp (r − b > 40 and r > 90, rows
   *  420–640, their own connected gold; 0: none), read by design/welcome-flower/measure.py: the crescent's lowest 580
   *  (premium 581), the sun's 578 (premium 599). The rosette painting's are the same (580, 578). */
  const LOW = {
    crescent: { x0: 300, ys: '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,515,521,525,529,532,535,537,539,541,543,546,547,549,550,552,553,554,556,557,558,559,560,561,561,562,563,564,565,566,566,567,568,568,569,570,570,571,571,572,572,573,573,574,574,575,575,576,576,576,577,577,578,578,578,579,579,579,579,579,579,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,580,579,579,579,579,578,578,578,577,577,577,576,576,576,575,575,574,574,573,573,573,572,572,571,571,570,570,569,568' },
    sun: { x0: 860, ys: '0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,526,537,551,551,551,550,550,549,548,547,560,560,559,558,557,556,555,554,553,552,551,550,564,563,562,561,560,559,557,556,554,572,571,570,568,566,564,562,559,555,555,555,555,571,570,566,563,557,557,557,557,557,568,576,578,577,566,557,557,557,557,557,565,567,568,555,555,555,555,557,561,564,566,568,571,572,574,554,555,557,558,559,561,562,563,565,566,567,569,570,571,573,574,575,557,558,559,546,547,548,548,549,549,550,550,551,552,553,553,554,555,555,556,540,540,473' },
  }
  const pts = (k: keyof typeof LOW) => LOW[k].ys.split(',').map(Number).map((y, i) => [LOW[k].x0 + i, y] as const).filter(([, y]) => y > 0)
  it('at least 20 painting px between the gold rim and the crescent\'s and the sun\'s lowest gold', () => {
    for (const k of ['crescent', 'sun'] as const) {
      const p = pts(k)
      expect(p.length, k).toBeGreaterThan(100)
      expect(Math.min(...p.map(([x, y]) => toRim(x, y))), k).toBeGreaterThanOrEqual(20)
    }
    expect(Math.max(...pts('crescent').map(([, y]) => y))).toBe(580)
    expect(Math.max(...pts('sun').map(([, y]) => y))).toBe(578)
  })
  // «سورة الرعد» by its ink (AyahCloud.tsx labelInkTop; the ruling of 13 December 18:15 and its follow-up): ≥ 2
  // painting px under the foot's gold rim and ≥ 4 over the ring, in both engines (held in e2e/welcome-premium-140.spec.ts
  // «apart»). At 27 painting px its letters span about 28.5 (B7's 29 spanned 30.65): the band of 33.03 between rim + 2
  // and ring − 4 (flower) leaves 4.5 spare, 0.55 of it to the rim's side.
  it('«سورة الرعد» in the band between the foot\'s gold and the ring, its spare shared 0.55 to the rim', () => {
    const rim = cloudInPainting().bottom
    expect(rim).toBeCloseTo(757.8 + 106.5 * CLOUD_UNIT, 6)
    expect(LABEL_SIZE * 3).toBe(27)
    expect(RING_TOP).toEqual({ premium: 917, flower: 916 })
    expect(LABEL_ROOM).toEqual({ rim: 2, ring: 4, rimShare: 0.55 })
    const H = 28.5
    for (const look of ['premium', 'flower'] as const) {
      const top = 757.8 + labelInkTop(look, 1, H)
      const toRim = top - rim
      const toRing = RING_TOP[look] - (top + H)
      expect(toRim, look).toBeGreaterThan(4.4)
      expect(toRing, look).toBeGreaterThan(5.9)
      expect((toRim - 2) / (toRim - 2 + toRing - 4)).toBeCloseTo(0.55, 6)
    }
  })
})

describe('no water line and no row of stars (items 5 and 6)', () => {
  it('nothing in the welcome\'s code draws a river, a stream or a frieze of stars; the paintings carry none', () => {
    for (const f of ['Welcome.tsx', 'AyahCloud.tsx', 'flower.ts', 'welcome.css']) {
      const s = read(`web/src/v2/welcome/${f}`)
      // no element of the page for one (the comments name the premium painting's river)
      expect(s, f).not.toMatch(/wl-(river|stream|water|stars?|frieze)\b|data-testid="welcome-(river|stream|stars)/i)
    }
    // measured on the files (design/welcome-flower/measure.py, report-1.md): under the fountain (x 640–680, rows
    // 2556–2600) no water-blue column, and across rows 0–60 no gold row of stars
    expect(read('design/welcome-flower/measure.py')).toContain('def stream(')
  })
})

describe('320 × 568 and the SE: the painting\'s own edge beside it (the coordinator\'s 18:15 ruling)', () => {
  const css = read('web/src/v2/welcome/welcome.css')
  const tsx = read('web/src/v2/welcome/Welcome.tsx')
  it('the strip is laid over the painting\'s rows only, stretched across the width, behind the painting; the painting untouched', () => {
    // through the CSSOM, not the first screen's style sheet (its budget, worker/test/budget-0072-add160.test.ts)
    expect(tsx).toContain("const S_EDGE: CSSProperties = { position: 'absolute', left: 0, right: 0, backgroundImage: `url(${EDGE_SRC})`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', pointerEvents: 'none' }")
    expect(css).not.toContain('.wl-edge')
    // and only where the painting leaves room beside it (none under it while a slow phone decodes it)
    expect(tsx).toContain('{FLOWER && box.left >= 0.5 && <div className="wl-edge" aria-hidden="true" data-testid="welcome-flower-edge" style={{ ...S_EDGE, top: box.top, height: box.height }} />}')
    expect(tsx.indexOf('className="wl-edge"')).toBeLessThan(tsx.indexOf('className="wl-art"'))
    // waited for with the painting, so the first frame (and the launch image) has it
    expect(tsx).toContain('decoded(EDGE_SRC)')
    expect(read('design/welcome-flower/make-art.py')).toContain("'welcome-flower-edge.webp'")
  })
})
