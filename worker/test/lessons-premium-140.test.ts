// The lessons in the premium design (relay/w1/topics/lessons-premium.md B14; web/src/v2/polish/lessons and the lessons'
// own files), behind VITE_POLISH_LESSONS: what is pure in it.
//   - the sacred text untouched: the steps, their texts and evidence, the prayers' texts and the tajweed title page's
//     source byte for byte as on ramadan-148 (c144c1f68);
//   - the switch off: every way in reads VITE_POLISH_LESSONS === 'on' where it is written, and the lessons ask nothing new
//     of their figures without it (the same createCompanion options as before);
//   - the prayer scene (add-on 00:40, approved in 00:15; web/src/lessons/prayer/court.js): the calibrated camera puts the
//     hidden rug's corners on the painted rug's within 12 px (the brief's limit), with the arithmetic and with three.js's
//     own camera as the companion places it; the rug's axis on the screen; the window of the painting inside it, never
//     stretched; the background moving with the window.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// three.js is the web's dependency (web/node_modules), loaded here as the companion loads it
import * as THREE from '../../web/node_modules/three/build/three.module.js'
import { backgroundFor, cameraOf, COURT, KEY_DIR, placeCamera, project, rugAxis, rugWorld, SCENE, screenAngle, windowFor } from '../../web/src/lessons/prayer/court.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex')
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1])
const angleDiff = (a: number, b: number) => {
  const d = Math.abs(((a - b) % 180) + 180) % 180
  return Math.min(d, 180 - d)
}

describe('the sacred text untouched (CLAUDE.md §3.4)', () => {
  // sha256 on ramadan-148 (c144c1f68), the branch this work starts from
  const BASE: Record<string, string> = {
    'web/src/lessons/wudu-data.json': 'a2ad94282f2df4b9565208c1f0d344fccc7e9e231e50163bd20742e797884933',
    'web/src/lessons/hajj-data.json': '9112a3f9b68b73b6f1ca5e93a20dc9b6224800e05e743b09fb52775d1c709536',
    'web/src/lessons/prayer-data.json': 'f968854b0d5bb1cfff5b4a99b7e1f6256345d683b1ddf15b0b2e2dd47e98b79c',
    // add-on 16:55 (lessons-seq-140): Ibn Baz 6988's sentence on the resting sit added (prayer-texts.mjs, cut from his
    // live page), and the resting sit's own pose and that note in both batches (template.js); nothing else changed
    'web/src/lessons/prayer/prayers-texts.json': 'b59d6d17b00eda31ba06ae8502f28ee31a51b797f39358c543e26f72a7f4d821',
    'web/src/lessons/prayer/prayers-2-texts.json': 'a4cd0957c490042a978bf42e252dc8548ca006c678a3c297d451fa95b2bf4e22',
    'web/src/lessons/prayer/prayers-batch-1.json': 'e6e6e1ebc2ef236af3a17eccc115028e08aaf6825cf3da1dc35ae0056058e17d',
    'web/src/lessons/prayer/prayers-batch-2.json': '6f26f05f05729447f4fa6c52ee2fd6c7215b9dd95fe5bb01c5c3b50133d144c9',
    'web/src/lessons/texts.js': 'd2a3adae7fcc3e0cbdf3e04192937b6742b9d18722c97ee23d3d2d7ea39efcf4',
    'web/src/lessons/tajweed/page-tajweed.tsx': '30ca434b4c7e6c8762259a9eb473a933325b857396c6d6e0a3115fedad2afcf8',
    'web/src/lessons/tajweed/info.ts': '18e5da68e7e60e7588a52c72eb9863635be5286e23d7f53004411b6b2463e8af',
    'scripts/ingest/tajweed-build.mjs': '72cbc38918b41ff2d4700bd41e80b362c2ac9863301d72a75afbde8c47d3955e',
  }
  for (const [f, h] of Object.entries(BASE)) it(`${f} byte for byte`, () => expect(sha(f)).toBe(h))
  it('the steps keep their order and their poses (item 2: no pose, motion or step changed)', () => {
    const steps = (f: string) => (JSON.parse(read(f)) as { steps: { key: string; pose: string }[] }).steps.map((s) => `${s.key}:${s.pose}`)
    expect(steps('web/src/lessons/wudu-data.json').slice(0, 6)).toEqual(['intro:ready', 'niyya:ready', 'tasmiya:ready', 'hands:wHands', 'mouth:wMouth', 'face:wFace'])
    expect(steps('web/src/lessons/prayer-data.json').slice(5, 10)).toEqual(['ruku:ruku', 'itidal:itidal', 'sujud1:sujud', 'jalsa:sit', 'sujud2:sujud'])
  })
  it('the premium style adds no words: its only generated content is a separator, and no text of its own in the frame', () => {
    const css = read('web/src/v2/polish/lessons/lessons-premium.css')
    const contents = [...css.matchAll(/(?<![-\w])content:\s*([^;]+);/g)].map((m) => m[1].trim())
    for (const c of contents) expect(['""', "''", '" · "', 'none'].includes(c) || /^url\(/.test(c), c).toBe(true)
    // the frame's code, its comments aside
    const code = read('web/src/v2/polish/lessons/LessonsPremium.tsx').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(code).not.toMatch(/[\u0600-\u06ff]/)
  })
})

describe('the switch off: the lessons as they are', () => {
  it('every way in reads VITE_POLISH_LESSONS === "on" where it is written', () => {
    const screen = read('web/src/lessons/LessonScreen.tsx')
    expect(screen).toContain("const Premium = import.meta.env.VITE_POLISH_LESSONS === 'on' ? lazy(() => import('../v2/polish/lessons/LessonsPremium')) : null")
    expect(screen).toContain("if (import.meta.env.VITE_POLISH_LESSONS === 'on' && Premium)")
    const host = read('web/src/lessons/lesson-host.tsx')
    expect(host).toContain("const look = import.meta.env.VITE_POLISH_LESSONS === 'on' ? useContext(LessonLookContext) : null")
    expect(host).toContain("...(import.meta.env.VITE_POLISH_LESSONS === 'on' && night !== null ? { premium: { night, ...(painted ? { painted } : {}) } } : {})")
    // the frame's files reached only from these two (the host: the context alone, a pure createContext)
    const hits: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.(tsx?|jsx?|css)$/.test(e.name) && !p.startsWith('web/src/v2/polish/lessons/') && /(import\(|from )['"][^'"]*polish\/lessons\//.test(read(p))) hits.push(p)
      }
    }
    walk('web/src')
    // and by the lessons' page in «حبر», which reads the look alone (its paintings are the same files)
    expect(hits.sort()).toEqual(['web/src/lessons/LessonScreen.tsx', 'web/src/lessons/lesson-host.tsx', 'web/src/theme/lessons/LessonsInk.tsx'])
    expect(read('web/src/v2/polish/lessons/look.ts')).toContain('/*#__PURE__*/ createContext')
  })
  it('without opts.premium each lesson asks its figure what it asked before, and nothing new happens', () => {
    const calls: Record<string, string> = {
      wudu: "theme: state.theme, still, reducedMotion: () => reducedMQ.matches, onViews: placeTags, rug: false, ...(PREM ? { quality: true, stage: 'painted' } : {})",
      hajj: 'theme: state.theme, still, reducedMotion: () => reducedMQ.matches, rug: false, ihram: true, ...(PREM ? { quality: true } : {})',
      prayer: 'theme: state.theme, still, reducedMotion: () => reducedMQ.matches, onViews: placeTags, ...(PREM?.painted ? { painted: COURT } : PREM ? { quality: true, court: COURT } : {})',
    }
    for (const [id, c] of Object.entries(calls)) {
      const src = read(`web/src/lessons/${id}/lesson.js`)
      expect(src, id).toContain(`return createCompanion(canvas, { ${c} })`)
      expect(src, id).toContain('const PREM = opts.premium ?? null')
      expect(src, id).toContain("theme: PREM?.night ? 'night' : 'day'")
      // the card's slide only with the premium frame
      expect(src, id).toMatch(/if \(PREM\) \{\s+if \(drawnStep !== null && drawnStep !== state\.step\) card\.classList\.add\('lp-in'/)
    }
    const prayer = read('web/src/lessons/prayer/lesson.js')
    expect(prayer).toContain("if (PREM) COURT = makeCourt(() => canvas.closest('.stage'))")
    expect(prayer).toContain("if (PREM && qs.get('probe') === '1')")
    // the figures: each new path behind its option, null without it
    for (const f of ['web/src/lessons/prayer/companion.js', 'web/src/lessons/wudu/companion.js']) {
      const src = read(f)
      expect(src, f).toContain('const Q = opts.quality || null')
      expect(src, f).toContain('const contact = Q ? contactShadow(scene) : null')
      expect(src, f).toMatch(/const mat = \(c, rough = 0\.86\) => \((P \? new THREE\.MeshToonMaterial\(\{ color: c, gradientMap: RAMP \}\) : )?Q \? qualityMat\(c, rough\) : new THREE\.MeshStandardMaterial\(\{ color: c, roughness: rough, metalness: 0 \}\)\)/)
    }
    expect(read('web/src/lessons/prayer/companion.js')).toContain('const CT = opts.court || null')
    expect(read('web/src/lessons/prayer/companion.js')).toContain('if (CT) return CT.place(camera, j)')
    expect(read('web/src/lessons/wudu/companion.js')).toContain("const PAINTED = Q && opts.stage === 'painted'")
  })
  it('the two paintings are the approved files byte for byte (no recompression), and registered', () => {
    const art: Record<string, string> = { 'wudu_bg.jpg': '178bddd0', 'prayer_court_rug.jpg': '8ac21f2e' }
    for (const [f, h] of Object.entries(art)) {
      expect(sha(`web/src/v2/polish/lessons/art/${f}`).slice(0, 8), f).toBe(h)
      const ref = path.join(ROOT, 'relay/w1/0072-review-queue/design-audit/lessons', f)
      if (fs.existsSync(ref)) expect(sha(`web/src/v2/polish/lessons/art/${f}`), f).toBe(crypto.createHash('sha256').update(fs.readFileSync(ref)).digest('hex'))
      expect(read('docs/COMPONENTS.csv'), f).toContain(`(${f})`)
    }
  })
})

describe('the prayer scene: the camera calibrated on the painting (add-on 00:40)', () => {
  it('the hidden rug plane on the painted rug’s corners within 12 px, at the scene’s scale and at any', () => {
    const errs = rugWorld().map((P, i) => dist(project(P), COURT.rugPx[i]))
    for (const e of errs) expect(e).toBeLessThanOrEqual(12)
    // the calibration's own residual (calib.json): about 2.5 px at most
    expect(Math.max(...errs)).toBeLessThan(3)
    // the scale and the move back change the world, not the picture
    for (const [S, DZ] of [[1, 0], [1.44, 0.26], [1.2, -0.3]]) {
      const C = cameraOf(S, DZ)
      rugWorld(S, DZ).forEach((P, i) => expect(dist(project(P, C), COURT.rugPx[i])).toBeLessThanOrEqual(12))
    }
  })
  it('three.js’s camera as the companion places it: the same corners within 12 px through each stage’s window', () => {
    for (const [w, h] of [[400, 318], [355, 318], [600, 318], [1200, 318]]) {
      const win = windowFor(w / h)
      const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 40)
      placeCamera(cam, win)
      cam.updateMatrixWorld(true)
      rugWorld().forEach((P, i) => {
        const v = new THREE.Vector3(...P).project(cam)
        // the stage's pixels back to the painting's: the window's corner plus the place in it
        const px = [win.x0 + ((v.x + 1) / 2) * win.w, win.y0 + ((1 - v.y) / 2) * win.h]
        expect(dist(px, COURT.rugPx[i]), `${w}×${h} corner ${i}`).toBeLessThanOrEqual(12)
      })
    }
  })
  it('the rug’s axis on the screen is the painted rug’s (±3°, here well under 1°)', () => {
    const [a, b] = rugAxis()
    const painted = (() => {
      const p = COURT.rugPx
      const m0 = [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], m1 = [(p[2][0] + p[3][0]) / 2, (p[2][1] + p[3][1]) / 2]
      return (Math.atan2(m1[1] - m0[1], m1[0] - m0[0]) * 180) / Math.PI
    })()
    expect(angleDiff(screenAngle(a, b), painted)).toBeLessThan(1)
    // the figure faces +z: the rug's axis is the world's z, the knot ahead
    expect(a[0]).toBeCloseTo(0, 9)
    expect(b[2]).toBeGreaterThan(a[2])
  })
  it('the figure’s place: inside the rug a quarter of its length from the feet’s end (the feet near the origin)', () => {
    const [a, b] = rugAxis()
    const t = (0 - a[2]) / (b[2] - a[2])
    // the standing feet's middle is about 0.1 m behind the origin (e2e measures it on the figure itself)
    const tFeet = (-0.1 - a[2]) / (b[2] - a[2])
    expect(t).toBeGreaterThan(0.2)
    expect(tFeet).toBeGreaterThan(0.2)
    expect(tFeet).toBeLessThan(0.3)
    expect(SCENE.S).toBeGreaterThan(1.2)
    expect(KEY_DIR[1]).toBeGreaterThan(0.5)
  })
  it('the window: inside the painting, of the stage’s shape, the painting never stretched, the background on the same window', () => {
    for (const ratio of [355 / 318, 400 / 318, 600 / 318, 1200 / 318, 4000 / 318]) {
      const win = windowFor(ratio)
      expect(win.x0).toBeGreaterThanOrEqual(0)
      expect(win.y0).toBeGreaterThanOrEqual(0)
      expect(win.x0 + win.w).toBeLessThanOrEqual(COURT.image.w + 1e-9)
      expect(win.y0 + win.h).toBeLessThanOrEqual(COURT.image.h + 1e-9)
      expect(win.w / win.h).toBeCloseTo(ratio, 6)
      const sw = 400
      const bg = backgroundFor(win, sw)
      const [bw, bh] = bg.size.split(' ').map(parseFloat)
      const [bx, by] = bg.position.split(' ').map(parseFloat)
      expect(bw / bh).toBeCloseTo(COURT.image.w / COURT.image.h, 6)
      // the window's corner at the stage's corner, its width the stage's
      expect(bx).toBeCloseTo((-win.x0 * sw) / win.w, 6)
      expect(by).toBeCloseTo((-win.y0 * sw) / win.w, 6)
      expect((win.w * bw) / COURT.image.w).toBeCloseTo(sw, 6)
    }
  })
})

describe('the painted figure (add-on 00:40ب, awaiting Talal’s approval): its own switch, off by default', () => {
  it('VITE_LESSONS_PAINTED read where it is written; its ink line’s module only in that build', () => {
    const frame = read('web/src/v2/polish/lessons/LessonsPremium.tsx')
    expect(frame).toContain('if (import.meta.env.VITE_LESSONS_PAINTED !== "on") return;')
    expect(frame).toContain('void import("three/addons/effects/OutlineEffect.js")')
    expect(frame).toContain('const waiting = import.meta.env.VITE_LESSONS_PAINTED === "on" && !painted;')
    const host = read('web/src/lessons/lesson-host.tsx')
    expect(host).toContain("const painted = import.meta.env.VITE_LESSONS_PAINTED === 'on' ? (look?.painted ?? null) : null")
    // nothing else imports three's add-ons: the lessons' figures take the class from opts.painted
    for (const f of ['web/src/lessons/prayer/companion.js', 'web/src/lessons/wudu/companion.js', 'web/src/lessons/prayer/lesson.js']) expect(read(f), f).not.toContain('three/addons')
  })
  it('the figure without opts.painted as before: each painted change behind P, the outline cleared each frame', () => {
    const src = read('web/src/lessons/prayer/companion.js')
    expect(src).toContain('const P = opts.painted || null')
    expect(src).toContain('const outline = P ? new P.Outline(renderer, { defaultThickness: P.line ?? 0.007, defaultColor: P.lineColor ?? [0.36, 0.28, 0.21], defaultAlpha: 0.9 }) : null')
    expect(src).toContain('if (outline) outline.autoClear = true')
    expect(src).toContain('const cap = hm(new THREE.SphereGeometry(L.headR * 1.06, 32, 12, 0, Math.PI * 2, 0, Math.PI * (P ? 0.4 : 0.3)), capM)')
    expect(src).toContain('if (P) return P.place(camera, j, canvas)')
    expect(src).toContain('if (P) fig.traverse((o) => { o.receiveShadow = false })')
    expect(src).toContain('    if (P) draw()\n    else renderer.render(scene, camera)')
  })
  it('its camera: the add-on’s scale and move back, its zoom inside the painting, the rug still within 12 px', async () => {
    const { makePainted, paintedWindow, PAINTED_SCENE } = await import('../../web/src/lessons/prayer/court.js')
    expect(PAINTED_SCENE).toEqual({ S: 1.44, DZ: 0.26 })
    const C = cameraOf(1.44, 0.26)
    rugWorld(1.44, 0.26).forEach((P, i) => expect(dist(project(P, C), COURT.rugPx[i])).toBeLessThanOrEqual(12))
    // a standing figure's joints (metres, the companion's frame) and a prostrating one's
    const V = (x: number, y: number, z: number) => ({ x, y, z })
    const stand = { head: V(0, 1.62, 0.02), ballR: V(-0.09, 0, 0.1), ballL: V(0.09, 0, 0.1), kneeR: V(-0.09, 0.5, 0), kneeL: V(0.09, 0.5, 0), pelvis: V(0, 0.95, -0.02), ankleR: V(-0.09, 0.08, -0.06), ankleL: V(0.09, 0.08, -0.06) }
    const sujud = { head: V(0, 0.1, 0.62), ballR: V(-0.09, 0, 0.1), ballL: V(0.09, 0, 0.1), kneeR: V(-0.1, 0.05, 0.36), kneeL: V(0.1, 0.05, 0.36), pelvis: V(0, 0.62, 0.12), ankleR: V(-0.09, 0.08, -0.02), ankleL: V(0.09, 0.08, -0.02) }
    for (const j of [stand, sujud]) {
      const w = paintedWindow(j, 420 / 318)
      expect(w.x0).toBeGreaterThanOrEqual(0)
      expect(w.y0).toBeGreaterThanOrEqual(0)
      expect(w.x0 + w.w).toBeLessThanOrEqual(COURT.image.w + 1e-9)
      expect(w.y0 + w.h).toBeLessThanOrEqual(COURT.image.h + 1e-9)
      expect(w.w / w.h).toBeCloseTo(420 / 318, 6)
    }
    // closer in prostration: a smaller window
    expect(paintedWindow(sujud, 420 / 318).h).toBeLessThan(paintedWindow(stand, 420 / 318).h)
    // the camera and the stage's painting placed together
    const el = { clientWidth: 420, clientHeight: 318, style: {} as Record<string, string>, dataset: {} as Record<string, string> }
    const p = makePainted(() => el, class {})
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 40)
    p.place(cam, stand)
    const bg = backgroundFor(p.window, 420)
    expect(el.style.backgroundSize).toBe(bg.size)
    expect(el.style.backgroundPosition).toBe(bg.position)
    expect(cam.view?.offsetX).toBeCloseTo(p.window.x0, 6)
  })
})
