// The lessons' figure in «حبر» (web/src/lessons/ink-figure.js, ink-scene.js; the approved board all-pages-1224/screens/
// prayer-step.png), what is pure in it:
//   - what was reviewed is untouched: the postures and their angles, the joints solved from them, where each hand goes and its
//     fingers, the feet, and the motion with its durations stand in the two companions byte for byte as on c962c267f, and the
//     steps keep their postures; the figure reads the joints and writes none;
//   - the switch off: the scene is reached from the lessons' page of «حبر» alone, itself behind VITE_THEME_INK, and each
//     companion asks for it by one option;
//   - the scene: standing, he is 28–36% of the picture's height as the board has him; the window stays in the painting, of the
//     stage's shape, and moves with the joints alone; the Hajj's marble lies exactly over the rug's place in the painting;
//   - the surfaces: whole numbers everywhere in every posture, nothing under the ground, the robe one surface from the hem to
//     the collar and each sleeve one to the cuff;
//   - the wiping of the head in the wudu (25 Dec 2026: «وامسحوا برءوسكم», 3444): the head uncovered through the whole lesson in
//     both looks, the hands on the hair itself from its line above the forehead to its end at the nape and back, in the same
//     time, and never through the head; the prayer's cap and the ihram's bare head as they were.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import * as THREE from '../../web/node_modules/three/build/three.module.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const cut = (src: string, from: string, to: string) => {
  const a = src.indexOf(from), b = src.indexOf(to, a)
  expect(a, from).toBeGreaterThan(-1)
  expect(b, to).toBeGreaterThan(a)
  return crypto.createHash('sha256').update(src.slice(a, b)).digest('hex').slice(0, 16)
}

/** The wudu's companion without what wipes the head, which is no longer c962c267f's (the describe at the end). */
const butTheWiping = (src: string) => {
  const out = (s: string, from: string, to: string) => {
    const a = s.indexOf(from)
    expect(a, from).toBeGreaterThan(-1)
    return s.slice(0, a) + s.slice(s.indexOf(to, a))
  }
  const its = out(out(src, '  // wudu, the head: the hand laid over', '  // wudu, the ears (Ibn Baz 8680'), "// the figure's short hair, as the hands pass", 'function wuduTargets(')
  return out(its, "    case 'head': {", "    case 'ears':")
}

const PRAYER = 'web/src/lessons/prayer/companion.js', WUDU = 'web/src/lessons/wudu/companion.js'

describe('what was reviewed is untouched', () => {
  it('the postures, the joints, the hands, the feet and the motion are the companions’ of c962c267f, byte for byte', () => {
    const p = read(PRAYER), w = read(WUDU)
    // the postures and their angles, the joints solved from them, the hands' places, palms and fingers, the elbows
    expect(cut(p, 'const L = { thigh', '// ---- tubes: rings around')).toBe('095c3e16e58f36ae')
    // (the wudu's but for the wiping of the head: c962c267f's own text without its places of it has this same hash)
    expect(cut(butTheWiping(w), 'const L = { thigh', '// ---- tubes: rings around')).toBe('985832533cf860ee')
    // the easing between two postures, and the robe under a hand laid on it
    for (const src of [p, w]) {
      expect(cut(src, '  function poseAt(k) {', '  // the robe over the knees and thighs')).toBe('d7b5304135972e9c')
      // a foot, a hand and its fingers
      expect(cut(src, '  function buildFoot(parts, Fr, side) {', '  // camera: three-quarters from')).toBe('7e134d39c53c7858')
    }
    expect(cut(p, '  const robeInfo = (j) => {', '  let last = null // the last built posture')).toBe('990e8dc858f47485')
    expect(cut(w, '  const robeInfo = (j) => {', '  // an arm: the sleeve from the shoulder')).toBe('990e8dc858f47485')
    // each movement, its order and its length; the washing's own cycles
    expect(cut(p, '  function go(target, ms, hold = 0) {', '  // the measurements')).toBe('e9b97fb4140362f0')
    expect(cut(w, '  function go(target, ms, hold = 0) {', '  // the measurements')).toBe('63cadc6d37da830e')
    expect(cut(w, '  function cycleK(time) {', '  let last = null // the last built posture')).toBe('33a0521ab5013144')
  })

  it('every joint, hand, finger and foot of every posture where it was: the difference is zero', async () => {
    const canvas = stage()
    const { createCompanion: prayer, POSES: PP } = await import('../../web/src/lessons/prayer/companion.js')
    const { createCompanion: wudu, POSES: WP } = await import('../../web/src/lessons/wudu/companion.js')
    const { inkScene } = await import('../../web/src/lessons/ink-scene.js')
    const lessons = [
      ['prayer', prayer, Object.keys(PP), {}],
      ['hajj', prayer, ['ready', 'stand'], { rug: false, ihram: true }],
      ['wudu', wudu, Object.keys(WP).filter((k) => /^w|^ready$/.test(k)), { rug: false }],
    ] as const
    let numbers = 0
    for (const [kind, make, poses, more] of lessons) {
      const was = make(canvas(), { still: true, ...more }), now = make(canvas(), { still: true, ...more, painted: inkScene(kind, () => null) })
      for (const pose of poses) {
        for (const c of [was, now]) (c.setPose(pose, { instant: true }), c.renderNow())
        const a = figures(was.measure()), b = figures(now.measure())
        expect(Object.keys(b).length, `${kind} ${pose}`).toBe(Object.keys(a).length)
        let worst = 0
        // the hands that wipe the head follow each figure's own hair (below)
        for (const k of Object.keys(a)) if (pose !== 'wHead' || !k.startsWith('hands')) (numbers++, (worst = Math.max(worst, Math.abs(a[k] - b[k]))))
        expect(worst, `${kind} ${pose}`).toBe(0)
        // and what is drawn round them: whole numbers, nothing under the ground, every normal a direction
        let low = 9, bad = 0
        now.scene.traverseVisible((o: THREE.Object3D) => {
          const m = o as THREE.Mesh
          if (!m.isMesh || !m.geometry.attributes.aux) return
          const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, v = new THREE.Vector3()
          for (let i = 0; i < P.count; i++) {
            v.fromBufferAttribute(P as THREE.BufferAttribute, i).applyMatrix4(m.matrixWorld)
            if (![v.x, v.y, v.z].every(Number.isFinite) || !(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) > 0.5)) bad++
            low = Math.min(low, v.y)
          }
        })
        expect(bad, `${kind} ${pose}`).toBe(0)
        expect(low, `${kind} ${pose}`).toBeGreaterThan(-0.02)
      }
    }
    expect(numbers).toBeGreaterThan(9000)
  })
})

describe('the switch off: nothing of it is asked for', () => {
  it('the scene is reached from the lessons’ page of «حبر» alone, and the companions take it from their option', () => {
    const hits: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.(tsx?|js)$/.test(e.name) && /(import\(|from )['"][^'"]*ink-(scene|figure)\.js['"]/.test(read(p))) hits.push(p)
      }
    }
    walk('web/src')
    expect(hits.sort()).toEqual(['web/src/lessons/ink-scene.js', 'web/src/theme/lessons/LessonsInk.tsx'])
    expect(read('web/src/lessons/LessonScreen.tsx')).toContain("import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_LESSONS === 'on' ? lazy(() => import('../theme/lessons/LessonsInk')) : null")
    expect(read('web/src/lessons/lesson-host.tsx')).toContain("const ink = import.meta.env.VITE_THEME_INK === 'on' ? (look?.ink ?? null) : null")
    for (const f of [PRAYER, WUDU]) {
      expect(read(f), f).toContain('const P = opts.painted || null')
      expect(read(f), f).toContain('const K = inkFig ? P.figure(inkFig')
    }
    for (const [id, n] of [['prayer', 2], ['wudu', 1], ['hajj', 1]] as const) expect(read(`web/src/lessons/${id}/lesson.js`).match(/if \(PREM\?\.ink\)/g), id).toHaveLength(n)
  })
})

describe('the scene', () => {
  const V = (x: number, y: number, z: number) => ({ x, y, z })
  // the companion's standing joints (metres), and those of the prostration, as measured
  const stand = { head: V(0, 1.572, 0.01), pelvis: V(0, 0.93, -0.185), ballR: V(-0.095, 0.02, -0.05), ballL: V(0.095, 0.02, -0.05), ankleR: V(-0.095, 0.08, -0.185), ankleL: V(0.095, 0.08, -0.185), kneeR: V(-0.095, 0.5, -0.185), kneeL: V(0.095, 0.5, -0.185), shoulderR: V(-0.165, 1.36, -0.185), shoulderL: V(0.165, 1.36, -0.185) }
  const prone = { ...stand, head: V(0, 0.11, 0.86), pelvis: V(0, 0.473, 0.26), ankleR: V(-0.095, 0.168, -0.055), ankleL: V(0.095, 0.168, -0.055), kneeR: V(-0.095, 0.052, 0.349), kneeL: V(0.095, 0.052, 0.349), shoulderR: V(-0.165, 0.25, 0.62), shoulderL: V(0.165, 0.25, 0.62) }
  it('standing he is 28–36% of the picture, as on the board; prostrate the picture comes nearer; always inside the painting', async () => {
    const { inkWindow, onPainting, SCENES } = await import('../../web/src/lessons/ink-scene.js')
    for (const kind of ['prayer', 'hajj', 'wudu'] as const)
      for (const [w, h] of [[358, 300], [343, 300], [408, 300], [288, 300], [736, 300]]) {
        const win = inkWindow(kind, stand, w / h), { image } = SCENES[kind].cam
        const top = onPainting(SCENES[kind].cam, [0, 1.572 + 0.125, 0.01])[1], foot = onPainting(SCENES[kind].cam, [-0.095, 0, -0.05])[1]
        if (w < 500) {
          expect((foot - top) / win.h, `${kind} ${w}`).toBeGreaterThan(0.28)
          expect((foot - top) / win.h, `${kind} ${w}`).toBeLessThan(0.36)
        }
        expect(win.w / win.h).toBeCloseTo(w / h, 6)
        for (const x of [win, inkWindow(kind, prone, w / h)]) {
          expect(x.x0).toBeGreaterThanOrEqual(-1e-9)
          expect(x.y0).toBeGreaterThanOrEqual(-1e-9)
          expect(x.x0 + x.w).toBeLessThanOrEqual(image.w + 1e-6)
          expect(x.y0 + x.h).toBeLessThanOrEqual(image.h + 1e-6)
        }
      }
    expect(inkWindow('prayer', prone, 358 / 300).h).toBeLessThan(inkWindow('prayer', stand, 358 / 300).h * 0.65)
  })
  it('the prayer’s court keeps its calibration and its approved scale: three.js’s camera puts the rug on the painted rug', async () => {
    const { inkWindow, setCamera, SCENES } = await import('../../web/src/lessons/ink-scene.js')
    const { COURT, rugWorld } = await import('../../web/src/lessons/prayer/court.js')
    for (const j of [stand, prone]) {
      const win = inkWindow('prayer', j, 358 / 300), cam = new THREE.PerspectiveCamera()
      setCamera(cam, SCENES.prayer.cam, win)
      cam.updateMatrixWorld(true)
      rugWorld().forEach((P: number[], i: number) => {
        const v = new THREE.Vector3(...(P as [number, number, number])).project(cam)
        const px = [win.x0 + ((v.x + 1) / 2) * win.w, win.y0 + ((1 - v.y) / 2) * win.h]
        expect(Math.hypot(px[0] - COURT.rugPx[i][0], px[1] - COURT.rugPx[i][1])).toBeLessThan(3)
      })
    }
  })
  it('the Hajj’s marble over the rug’s place, on the same window, and registered', async () => {
    const { inkBackground, inkWindow, SCENES } = await import('../../web/src/lessons/ink-scene.js')
    const { COURT } = await import('../../web/src/lessons/prayer/court.js')
    const o = SCENES.hajj.over
    for (const [x, y] of COURT.rugPx) {
      expect(x).toBeGreaterThan(o.x)
      expect(x).toBeLessThan(o.x + o.w)
      expect(y).toBeGreaterThan(o.y)
      expect(y).toBeLessThan(o.y + o.h)
    }
    const win = inkWindow('hajj', stand, 358 / 300), b = inkBackground('hajj', win, 358), k = 358 / win.w
    const [floor, court] = [b.position.split(', '), b.size.split(', ')].map((l) => l.map((x) => x.split(' ').map(parseFloat)))
    expect(floor[0][0] - floor[1][0]).toBeCloseTo(o.x * k, 1)
    expect(floor[0][1] - floor[1][1]).toBeCloseTo(o.y * k, 1)
    expect(court[1][0] / court[1][1]).toBeCloseTo(2336 / 1752, 3)
    const css = read('web/src/theme/lessons/lessons-ink.css')
    expect(css).toContain(".li-hajj #main .lsn .stage[data-court] {\n  background-image: url('./art/court_floor.webp'), url('../../v2/polish/lessons/art/prayer_court_rug.jpg');")
    expect(read('docs/COMPONENTS.csv')).toContain('(court_floor.webp)')
  })
  it('no sacred site, no other person, no feature of a face: the figure’s own words say none is drawn', () => {
    const src = read('web/src/lessons/ink-figure.js')
    expect(src).not.toMatch(/\b(eye|nose|mouth|lip|brow|beard)s?\b/i)
    expect(read('web/src/lessons/hajj/lesson.js')).toContain("h('span', { class: 'noface', text: t.noface })")
  })
})

describe('the wudu’s painted court in the current look', () => {
  it('is seen from the first frame, with reduced motion perhaps the only one: the canvas over it is cleared to nothing, where three.js begins with opaque black', async () => {
    const canvas = stage()
    const { createCompanion } = await import('../../web/src/lessons/wudu/companion.js')
    const c = canvas(), gl = c.getContext('webgl2') as unknown as Record<string, unknown>
    let colour = [0, 0, 0, 0], buffer: unknown = null
    const cleared: number[] = []
    gl.clearColor = (...x: number[]) => void (colour = x)
    gl.bindFramebuffer = (_: number, b: unknown) => void (buffer = b)
    gl.clear = () => void (buffer || cleared.push(colour[3]))
    const w = createCompanion(c, { still: true, rug: false, quality: true, stage: 'painted' })
    w.setPose('ready', { instant: true })
    w.renderNow()
    expect(cleared.length).toBeGreaterThan(0)
    expect(cleared.every((alpha) => alpha === 0), cleared.join()).toBe(true)
  })
})

describe('the wiping of the head (al-Ma’ida 6, hadith 3444), in both looks', () => {
  type Hand = { palmC: THREE.Vector3; d: THREE.Vector3; fingers: THREE.Vector3[][]; thumb: THREE.Vector3[] }
  type Hair = { x: number; y: number; front: number; back: number; nape: number }
  type Built = { j: { head: THREE.Vector3; headQ: THREE.Quaternion }; hands: Record<'R' | 'L', Hand> }
  const R = [[0.0088, 0.0082, 0.0074], [0.0089, 0.0083, 0.0075], [0.0086, 0.008, 0.0072], [0.0078, 0.0072, 0.0066]], T = [0.0115, 0.0102, 0.0092]
  const looks = async () => {
    const canvas = stage()
    const w = await import('../../web/src/lessons/wudu/companion.js')
    const { inkScene } = await import('../../web/src/lessons/ink-scene.js')
    const { inkFigure } = await import('../../web/src/lessons/ink-figure.js')
    const ink = inkFigure(new THREE.Group(), { bare: true }).hair as Hair
    const make = (look: string, still: boolean) => w.createCompanion(canvas(), { still, rug: false, ...(look === 'ink' ? { painted: inkScene('wudu', () => null) } : {}) })
    return { w, make, hair: { ornate: w.HAIR as Hair, ink } as Record<string, Hair> }
  }
  const local = (m: Built, P: THREE.Vector3) => P.clone().sub(m.j.head).applyQuaternion(m.j.headQ.clone().invert())
  /** each part of a hand: how far it is over the hair (metres) */
  const over = (overHair: (h: Hair, p: THREE.Vector3) => number, h: Hair, m: Built, hand: Hand) => {
    const at = (P: THREE.Vector3, r: number) => overHair(h, local(m, P)) - r
    const digits = [...hand.fingers.map((p, i) => [p, R[i]] as const), [hand.thumb, T] as const]
    const bones = digits.flatMap(([p, r]) => p.flatMap((P, k) => (k ? [at(P, r[k - 1]), at(P.clone().lerp(p[k - 1], 0.5), r[k - 1])] : [])))
    return { palm: at(hand.palmC, 0.0135), bones: Math.min(...bones), tips: hand.fingers.map((p, i) => at(p[3], R[i][2])) }
  }

  it('the head is uncovered from the first step to the last, its hair short; the prayer keeps its cap and the ihram its bare head', () => {
    const w = read(WUDU), p = read(PRAYER), ink = read('web/src/lessons/ink-figure.js')
    expect(w).not.toMatch(/const cap\b|\bcap\.(visible|scale)/)
    expect(w).toContain('const hair = hm(shortHair(), hairM)')
    expect(w).toContain('const K = inkFig ? P.figure(inkFig, { bare: true }) : null')
    expect(p).toContain('cap.visible = !opts.ihram')
    expect(p).toContain('const K = inkFig ? P.figure(inkFig, { ihram: opts.ihram }) : null')
    expect(ink).toContain('const ihram = !!opts.ihram, bare = ihram || !!opts.bare')
    // the Hajj's figure is the prayer's in ihram, not the wudu's
    expect(read('web/src/lessons/hajj/lesson.js')).toContain("from '../prayer/companion.js'")
  })

  it('the hair, the head and the hands are turned to whoever looks at them: no part is drawn inside out, which a browser leaves out', async () => {
    const canvas = stage()
    const { createCompanion } = await import('../../web/src/lessons/wudu/companion.js')
    const { inkScene } = await import('../../web/src/lessons/ink-scene.js')
    const [a, b, c, n, q] = Array.from({ length: 5 }, () => new THREE.Vector3())
    for (const [look, more] of [['ornate', {}], ['ornate, the premium design', { quality: true, stage: 'painted' }], ['ink', { painted: inkScene('wudu', () => null) }]] as const) {
      const w = createCompanion(canvas(), { still: true, rug: false, ...more })
      w.setPose('wHead', { instant: true })
      w.renderNow()
      let hair = 0
      w.scene.traverseVisible((o: THREE.Object3D) => {
        const m = o as THREE.Mesh, g = m.geometry, mat = m.material as THREE.MeshStandardMaterial
        if (!m.isMesh || mat.side !== THREE.FrontSide || !g.attributes.normal) return
        const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, ix = g.index, count = ix ? ix.count : P.count
        let out = 0, all = 0
        for (let i = 0; i < count; i += 3) {
          const at = [0, 1, 2].map((t) => (ix ? ix.getX(i + t) : i + t))
          a.fromBufferAttribute(P, at[0]), b.fromBufferAttribute(P, at[1]), c.fromBufferAttribute(P, at[2])
          const face = b.sub(a).cross(c.sub(a))
          if (face.length() < 2e-9) continue
          n.set(0, 0, 0)
          for (const t of at) n.add(q.fromBufferAttribute(N, t))
          all++
          if (face.dot(n) > 0) out++
        }
        const colour = mat.color?.getHexString()
        if (colour === '514440') hair++
        if (all) expect(out / all, `${look}: ${mat.type} ${colour ?? ''}`).toBeGreaterThan(0.95)
      })
      // «حبر» draws the hair on the head's own surface (ink-figure.js); the companion's own look has it as a part
      expect(hair, look).toBe(look === 'ink' ? 0 : 1)
      // and the crown is closed: over the feet he bends his head, and it is seen from above
      const { j } = w.measure() as Built, down = new THREE.Vector3(0, -1, 0).applyQuaternion(j.headQ), ray = new THREE.Raycaster(), parts: THREE.Mesh[] = []
      w.scene.updateMatrixWorld(true)
      w.scene.traverseVisible((o: THREE.Object3D) => ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== undefined && parts.push(o as THREE.Mesh)))
      let open = 0
      for (let x = -4; x <= 4; x++)
        for (let z = -4; z <= 4; z++) {
          ray.set(new THREE.Vector3(x * 0.0011 + 0.0002, 0.15, z * 0.0011 + 0.0003).applyQuaternion(j.headQ).add(j.head), down)
          const hit = ray.intersectObjects(parts, false)[0]
          if (!hit || hit.distance > 0.06) open++
        }
      expect(open, `${look}: the crown`).toBe(0)
    }
  })

  it('from the hair’s line above the forehead to its end at the nape and back, on the hair, in the same time', async () => {
    const { w, make, hair } = await looks()
    expect(w.CYCLE.head).toEqual({ period: 3800, still: 0.5 })
    try {
      for (const look of ['ornate', 'ink'])
        for (let i = 0; i <= 10; i++) {
          w.CYCLE.head.still = i / 10
          const c = make(look, true)
          c.setPose('wHead', { instant: true })
          c.renderNow()
          const m = c.measure() as Built
          for (const s of ['R', 'L'] as const) {
            const h = m.hands[s], o = over(w.overHair, hair[look], m, h), said = `${look} ${s} at ${i / 10}`
            // on it: the palm and every finger within a few millimetres, and no part of the hand within the head
            expect(o.palm, said).toBeGreaterThan(-0.0005)
            expect(o.palm, said).toBeLessThan(0.004)
            expect(o.bones, said).toBeGreaterThan(-0.0005)
            for (const t of o.tips) expect(t, said).toBeLessThan(0.008)
            if (i === 0) {
              const heel = local(m, h.palmC.clone().addScaledVector(h.d, -0.05))
              expect(heel.z, said).toBeGreaterThan(0.05)
              expect(Math.abs(w.hairLine(heel.x, heel.y, heel.z)), said).toBeLessThan(0.012)
            }
            if (i === 10) {
              const tip = local(m, h.fingers[1][3])
              expect(tip.z, said).toBeLessThan(-0.05)
              expect(Math.abs(w.hairLine(tip.x, tip.y, tip.z)), said).toBeLessThan(0.012)
            }
          }
          // neither hand on the other
          const [a, b] = [m.hands.R, m.hands.L].map((h) => [...h.fingers.flat(), ...h.thumb])
          expect(Math.min(...a.flatMap((P) => b.map((Q) => P.distanceTo(Q)))), `${look} at ${i / 10}`).toBeGreaterThan(0.018)
        }
    } finally {
      w.CYCLE.head.still = 0.5
    }
  })

  it('on the way to it and from it the hands go round the head, not through it, and never leap', async () => {
    const { w, make, hair } = await looks()
    const g = globalThis as unknown as { requestAnimationFrame: (f: (t: number) => void) => number }, raf = g.requestAnimationFrame
    let frame: ((t: number) => void) | null = null
    g.requestAnimationFrame = (f) => ((frame = f), 1)
    try {
      for (const look of ['ornate', 'ink'])
        for (const [from, to] of [['wArm', 'wHead'], ['wHead', 'wEars'], ['ready', 'wHead']]) {
          const c = make(look, false)
          c.setPose(from, { instant: true })
          c.renderNow()
          c.setPose(to)
          const step = frame!, t0 = performance.now(), was: Record<string, THREE.Vector3> = {}
          for (let i = 0; i <= 60; i++) {
            step(t0 + Math.min(1499, i * 25))
            const m = c.measure() as Built
            for (const s of ['R', 'L'] as const) {
              const h = m.hands[s], said = `${look} ${from} > ${to} ${s} at ${i} of 60`
              // (the finger's own way into the ear is within the side of the head)
              expect(over(w.overHair, hair[look], m, h).bones, said).toBeGreaterThan(to === 'wEars' ? -0.014 : -0.002)
              const P = h.fingers[1][2]
              if (was[s]) expect(P.distanceTo(was[s]), said).toBeLessThan(0.05)
              was[s] = P.clone()
            }
          }
        }
    } finally {
      g.requestAnimationFrame = raf
    }
  })
})

/** Every number the companion gives of its joints, hands and feet, by its name. */
function figures(m: Record<string, unknown>) {
  const out: Record<string, number> = {}
  const go = (o: unknown, name: string) => {
    if (typeof o === 'number') out[name] = o
    else if (Array.isArray(o)) o.forEach((v, i) => go(v, `${name}[${i}]`))
    else if (o && typeof o === 'object') {
      const q = o as Record<string, unknown>
      if (q.isVector3 || q.isQuaternion) for (const k of ['x', 'y', 'z', 'w']) typeof q[k] === 'number' && (out[`${name}.${k}`] = q[k] as number)
      else for (const [k, v] of Object.entries(q)) if (!['spine', 'arms', 'pole'].includes(k) && typeof v !== 'function') go(v, `${name}.${k}`)
    }
  }
  for (const k of ['j', 'hands', 'feet', 'headLowest', 'headLow']) go(m[k], k)
  return out
}

/** A page with nothing behind it, enough for three.js's renderer to run its course: canvases whose WebGL answers and draws
 *  nothing. Returns the maker of a canvas. */
function stage() {
  const g = globalThis as Record<string, unknown>
  let n = 1
  const gl = (c: { width: number; height: number }) => {
    const t: Record<string, unknown> = {
      canvas: c, VERSION: 7938, SCISSOR_BOX: 3088, VIEWPORT: 2978,
      getContextAttributes: () => ({ alpha: true, antialias: true, stencil: true, depth: true }),
      getParameter: (p: number) => (p === 7938 ? 'WebGL 2.0' : p === 3088 || p === 2978 ? [0, 0, c.width, c.height] : 16),
      getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
      getExtension: () => null, getSupportedExtensions: () => [], isContextLost: () => false, getProgramParameter: () => 0, getShaderParameter: () => 1,
      getProgramInfoLog: () => '', getShaderInfoLog: () => '', checkFramebufferStatus: () => 36053, getError: () => 0,
    }
    return new Proxy(t, { get: (o, k: string) => (k in o ? o[k] : /^[A-Z0-9_]+$/.test(String(k)) ? (o[k] = 100000 + n++) : /^create|^getUniformLocation/.test(String(k)) ? () => ({ id: n++ }) : () => undefined) })
  }
  const flat = () => new Proxy({} as Record<string, unknown>, { get: (t, k: string) => (k in t ? t[k] : /Gradient/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}) })
  const canvas = () => {
    const c: Record<string, unknown> = { width: 358, height: 300, clientWidth: 358, clientHeight: 300, style: {}, dataset: {}, addEventListener() {}, removeEventListener() {}, closest: () => null, setAttribute() {}, getRootNode: () => ({}) }
    let made: unknown
    c.getContext = (kind: string) => (kind === '2d' ? flat() : (made ??= gl(c as never)))
    return c as unknown as HTMLCanvasElement
  }
  g.window ??= g
  g.requestAnimationFrame ??= () => 0
  g.cancelAnimationFrame ??= () => {}
  g.ResizeObserver ??= class { observe() {} disconnect() {} }
  g.document ??= { createElement: canvas, createElementNS: canvas }
  return canvas
}
