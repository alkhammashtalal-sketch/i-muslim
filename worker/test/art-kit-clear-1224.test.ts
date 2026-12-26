// Clear pictures, the numbers written in the source (relay/w1/topics/all-pages-1224.md §2, Talal 24 Dec 2026 12:03: «حتى لو
// مثلا يحتاج التحسين ممكن بس زيادة بيكسلز يكون أكثر وضوحا»): the illumination's pictures and the app's two grounds are
// written with 2.5 of their own pixels or more for each point, on a page 440 wide (the largest iPhone, 3 pixels a point),
// read where they are written: the files themselves, ornament/geometry.ts, ornament.css, and every rule that lays a ground.
// THIS TEST SEES NO PAGE: a rule elsewhere, a transform, a wider parent or another file sent in a picture's place passes
// here. What a page really draws is measured in the browser by web/e2e/art-kit-1224.spec.ts (fails under 2, logs under
// 2.5), with the pieces' file and pictures cut and delayed.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { ART, headBox, heightAt, IN_RING, RING_HOLE, ringRoom, starPath } from '../../web/src/v2/ornament/geometry'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SRC = path.join(ROOT, 'web/src')
const LEAST = 2.5
const PAGE = 440
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
const FILES = walk(SRC)

/** A WebP's size, from its first chunk (VP8X, VP8 or VP8L). */
function webpSize(p: string): [number, number] {
  const b = fs.readFileSync(path.join(ROOT, p))
  expect(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), p).toBe('RIFFWEBP')
  const kind = b.toString('ascii', 12, 16)
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
  const v = b.readUInt32LE(21)
  return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]
}

/** The two grounds and the widest tile each may be laid at. */
const GROUNDS = { '/art/lapis3x.webp': 384, '/art/paper3x.webp': 320 } as const

describe('the illumination’s pictures, as written (web/src/v2/ornament)', () => {
  it('each file has the pixels written for it, and every raster in the folder is written', () => {
    for (const a of Object.values(ART)) expect(webpSize(a.file), a.file).toEqual([...a.px])
    const inFolder = fs.readdirSync(path.join(SRC, 'v2/ornament/art')).map((f) => `web/src/v2/ornament/art/${f}`)
    expect(inFolder.sort()).toEqual(Object.values(ART).map((a) => a.file).sort())
  })
  it(`each has ${LEAST} pixels a point or more at its widest, across and down`, () => {
    for (const [k, a] of Object.entries(ART)) {
      const pt = Math.min(a.pt, PAGE)
      expect(a.px[0] / pt, `${k} across`).toBeGreaterThanOrEqual(LEAST)
      expect(a.px[1] / heightAt(k as keyof typeof ART, pt), `${k} down`).toBeGreaterThanOrEqual(LEAST)
    }
  })
  it('the style sheet draws none of them wider than the width written', () => {
    const css = read('web/src/v2/ornament/ornament.css')
    const corners = [...css.matchAll(/--ilm-c: (\d+)px;\s+--ilm-ch: (\d+)px;/g)].map((m) => [+m[1], +m[2]])
    expect(corners.length).toBe(2)
    for (const [w, h] of corners) {
      expect(w).toBeLessThanOrEqual(ART.corner.pt)
      // the picture's own ratio, within a point
      expect(Math.abs(h - heightAt('corner', w))).toBeLessThanOrEqual(1)
    }
    expect(headBox().maxWidth).toBe(ART.headpiece.pt)
    expect(ringRoom(ART.ring.pt)).toMatchObject({ width: ART.ring.pt, maxWidth: '100%' })
    // no ground or picture of its own beside the five pieces'
    expect(css).not.toMatch(/url\(/)
  })
  it('a ring is never asked for wider than its picture’s own size', () => {
    for (const f of FILES.filter((x) => x.endsWith('.tsx')))
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/<ArtRing size=\{(\d+)\}/g)) expect(+m[1], path.relative(ROOT, f)).toBeLessThanOrEqual(ART.ring.pt)
    // the tasbih's count sits inside the ring's hole
    expect(RING_HOLE).toBeGreaterThan(parseFloat(String(IN_RING.width)) / 100)
  })
  it('the star is sixteen points of one closed line, inside its box', () => {
    const n = (starPath(47, 0.79).match(/-?\d+\.\d+/g) ?? []).map(Number)
    expect(n).toHaveLength(32)
    for (const v of n) expect(v > 0 && v < 100).toBe(true)
  })
})

describe('the app’s two grounds (lapis3x, paper3x)', () => {
  it('their tiles are square and seamless in size: 1152 and 960 px', () => {
    expect(webpSize('web/public/art/lapis3x.webp')).toEqual([1152, 1152])
    expect(webpSize('web/public/art/paper3x.webp')).toEqual([960, 960])
  })
  it(`every style sheet lays them as a repeated tile with ${LEAST} pixels a point or more`, () => {
    let laid = 0
    for (const f of FILES.filter((x) => x.endsWith('.css') || x.endsWith('TimeLayers.tsx'))) {
      const s = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
      for (const m of s.matchAll(/url\('(\/art\/(?:lapis3x|paper3x)\.webp)'\)([^;,"]*)/g)) {
        laid++
        const where = `${path.relative(ROOT, f)}: ${m[0]}`
        const tile = m[2].match(/\/ (\d+)px/)
        expect(tile, `${where} (a size in px, never cover)`).not.toBeNull()
        expect(m[2], where).not.toMatch(/no-repeat/)
        const [w] = webpSize(`web/public${m[1]}`)
        expect(+tile![1], where).toBeLessThanOrEqual(GROUNDS[m[1] as keyof typeof GROUNDS])
        expect(w / +tile![1], where).toBeGreaterThanOrEqual(LEAST)
      }
    }
    expect(laid).toBeGreaterThanOrEqual(35)
  })
  it('the old two are used nowhere, stay in the repository and leave every build', () => {
    for (const f of FILES.filter((x) => /\.(tsx?|css)$/.test(x))) expect(fs.readFileSync(f, 'utf8'), path.relative(ROOT, f)).not.toMatch(/art\/(?:sky-lapis|paper)\.png/)
    for (const f of ['sky-lapis.png', 'paper.png']) expect(fs.existsSync(path.join(ROOT, 'web/public/art', f)), f).toBe(true)
    const vite = read('web/vite.config.ts')
    expect(vite).toContain("const OLD_GROUNDS = ['art/sky-lapis.png', 'art/paper.png']")
    expect(vite).toMatch(/for \(const f of OLD_GROUNDS\) fs\.rmSync\(path\.resolve\(outDir, f\), \{ force: true \}\)/)
    // offline as they were: the two new ones in the first visit's copy
    expect(vite).toContain("const GROUNDS = ['art/lapis3x.webp', 'art/paper3x.webp']")
    expect(vite).toMatch(/includeAssets: \[[^\]]*\.\.\.GROUNDS\]/)
  })
})

describe('the switch (VITE_ART_KIT)', () => {
  const kit = read('web/src/v2/ornament/ArtKit.tsx')
  const css = read('web/src/v2/ornament/ornament.css').replace(/\/\*[\s\S]*?\*\//g, '')
  it('off unless on: only ArtKit.tsx reads the pieces, on demand, and every page asks the switch where it draws one', () => {
    const gate = "import.meta.env.VITE_ART_KIT === 'on'"
    for (const f of FILES.filter((x) => /\.tsx?$/.test(x) && !x.includes(`${path.sep}ornament${path.sep}`))) {
      const s = fs.readFileSync(f, 'utf8')
      const where = path.relative(ROOT, f)
      // (picture.ts is no piece: the state of a picture as it comes, which the occasions' hangings go by too)
      expect(s, where).not.toMatch(/from '[^']*ornament\/(?!ArtKit'|picture')/)
      for (const m of s.matchAll(/<Art(?:Divider|Headpiece|Frame|Ring|Star)\b/g)) expect(s.slice(Math.max(0, m.index - 160), m.index), `${where} at ${m.index}`).toContain(gate)
      // what a page sets on its own boxes for a piece, the same
      for (const m of s.matchAll(/(?<!import [^\n]*)\b(?:UNBOXED|IN_RING)\b/g)) expect(s.slice(Math.max(0, m.index - 80), m.index), `${where} at ${m.index}`).toContain(gate)
    }
    expect([...kit.matchAll(/=> import\('\.\/index'\)/g)]).toHaveLength(1)
    expect(kit).toContain(`const load = ${gate} ? () => import('./index') : null`)
  })
  it('the page never waits for the pieces and never falls with them', () => {
    // no Suspense, no lazy(): a file that cannot come would hold the page, or take it down to an empty app
    for (const f of fs.readdirSync(path.join(SRC, 'v2/ornament')).filter((x) => /\.tsx?$/.test(x))) {
      const code = read(`web/src/v2/ornament/${f}`).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
      expect(code, f).not.toMatch(/\bSuspense\b|\blazy\b|\bthrow\b/)
    }
    // one read for the whole app, answered where it fails, and the pieces hold none of the page's words
    expect(kit).toContain('const read = () => (asked ??= load ? load().then((m) => (pieces = m), () => null) : Promise.resolve(null))')
    expect([...kit.matchAll(/\bload\(\)/g)]).toHaveLength(1)
    for (const f of ['Divider', 'Headpiece', 'TextFrame', 'Ring', 'Star']) expect(read(`web/src/v2/ornament/${f}.tsx`), f).not.toMatch(/children/)
    // every picture answers for its own absence
    for (const f of ['Divider', 'Headpiece', 'TextFrame', 'Ring']) {
      const s = read(`web/src/v2/ornament/${f}.tsx`)
      expect(s, f).toContain('if (pic.gone) return null')
      for (const m of s.matchAll(/<img [^>]*>/g)) expect(m[0], f).toContain('{...pic.on}')
    }
  })
  it('the room is the page’s own: the style sheet that comes with the pieces names no word’s box', () => {
    const selectors = [...css.matchAll(/(?:^|[};])\s*([^{};@]+?)\s*\{/g)].map((m) => m[1])
    expect(selectors.length).toBeGreaterThan(15)
    for (const sel of selectors) for (const c of sel.matchAll(/\.([\w-]+)/g)) expect(c[1], sel).toMatch(/^(?:ilm|ilm-(?:divider|head-art|frame-art|rule|corner|ring-art|star-art|star-mini)|is-[a-z]+)$/)
  })
  it('offline with the switch on: the four pictures are in the first visit’s copy, and in no build with it off', () => {
    const vite = read('web/vite.config.ts')
    const names = Object.values(ART).map((a) => path.basename(a.file, '.webp'))
    const list = vite.match(/^const ART_KIT = \[([^\]]*)\]$/m)?.[1] ?? ''
    expect([...list.matchAll(/'assets\/([a-z]+)-\*\.webp'/g)].map((m) => m[1]).sort()).toEqual(names.sort())
    // added to the default build's list, which keeps no webp but the looks' (crash-talal1216.test.ts)
    expect(vite).toContain("'looks/*.webp'].concat(env.VITE_ART_KIT === 'on' ? ART_KIT : [])")
    // the rule that leaves the pages' heavy pictures out lets these four through, by their weight here, and nothing else
    const rule = vite.match(/^ +manifestTransforms: \[(\(entries\) => .+)\],$/m)![1]
    const file = vite.match(/^const ART_KIT_FILE = (\/.+\/)$/m)![1]
    const most = vite.match(/^const PRECACHE_PICTURE_MAX = ([\d *]+)$/m)![1]
    const kept = (on?: string) => {
      const entries = [...Object.values(ART).map((a) => ({ url: `assets/${path.basename(a.file, '.webp')}-CLNxGNih.webp`, size: fs.statSync(path.join(ROOT, a.file)).size })), { url: 'assets/mihrab-door-A1b2C3d4.webp', size: 90_000 }, { url: 'assets/small-A1b2C3d4.webp', size: 9_000 }]
      const f = new Function('env', 'PRECACHE_PICTURE_MAX', 'ART_KIT_FILE', `return ${rule}`)({ VITE_ART_KIT: on }, eval(most), eval(file)) as (e: { url: string; size: number }[]) => { manifest: { url: string }[] }
      return f(entries).manifest.map((e) => e.url.replace(/^assets\/|-\w+\.webp$/g, '')).sort()
    }
    expect(kept('on')).toEqual(['corner', 'divider', 'headpiece', 'ring', 'small'])
    expect(kept()).toEqual(['corner', 'divider', 'small'])
  })
  it('the pieces are decoration: hidden from readers, no touch, gone in forced colours', () => {
    for (const f of ['Divider', 'Headpiece', 'TextFrame', 'Ring', 'Star']) {
      const s = read(`web/src/v2/ornament/${f}.tsx`)
      expect(s, f).toMatch(/aria-hidden="true"/)
      for (const m of s.matchAll(/<img [^>]*>/g)) expect(m[0], f).toMatch(/alt="".*decoding="async"/)
      for (const m of s.matchAll(/<img [^>]*>/g)) expect(m[0], f).toMatch(/width=\{.*height=\{/)
    }
    expect(css).toMatch(/\.ilm \{\s+pointer-events: none;/)
    expect(css).toMatch(/@media \(forced-colors: active\) \{\s+\.ilm \{\s+display: none;/)
    expect(css).not.toMatch(/letter-spacing/)
  })
})
