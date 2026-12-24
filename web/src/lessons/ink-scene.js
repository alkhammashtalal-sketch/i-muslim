// The three lessons' scene in «حبر» (all-pages-1224/screens/prayer-step.png): the man drawn by ./ink-figure.js standing in
// the approved paintings at the size the board gives him, a third of the picture's height, through a camera set on each
// painting. Given to the companions as opts.painted by the lessons' page of that style alone (../theme/lessons/LessonsInk.tsx).
//   - the prayer's court (./prayer/court.js: its painting, its calibration and its approved scale, unchanged), wider than
//     the ornate stage shows it: the whole court round him;
//   - the wudu's court (wudu_bg.jpg), a camera level with its horizon where its cornices meet, he on its marble;
//   - the Hajj's: the prayer's court without its rug (../theme/lessons/art/court_floor.webp over the painting: the same
//     marble, the painting's own tiles moved along their joints), for no rug is under a pilgrim. No sacred site is drawn.
// The window on the painting follows the joints alone, so it moves with the figure's own motion and rests with it: standing,
// he is about 34% of the picture's height; bowing, kneeling and prostrate, and where the hands are the step (the wudu), it
// comes nearer so the hands, the forehead and the feet are read. The painting behind moves in the same window.
import { cameraOf, COURT, KEY_DIR, PAINTED_LOOK, SCENE } from './prayer/court.js'
import { inkFigure } from './ink-figure.js'

const D = Math.PI / 180
const lerp = (a, b, t) => a + (b - a) * t
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

/** The wudu painting's camera: level, its horizon at 681 px (where the two side cornices meet, on the middle column), its
 *  height 1.5 m (the taps of the painted fountain then about a metre high); the man at (420, 852), turned a third toward us
 *  as he was. */
const WUDU = (() => {
  const f = 1000, cx = 438, cy = 681, up = 1.5, at = [420, 852]
  const n = Math.hypot(0.5, 0.86), fw = [0.5 / n, 0, -0.86 / n], right = [-fw[2], 0, fw[0]]
  const Z = (f * up) / (at[1] - cy), X = ((at[0] - cx) * Z) / f
  return { image: { w: 876, h: 1168 }, f, cx, cy, R: [right, [0, -1, 0], fw], C: [0, 1, 2].map((i) => [0, up, -0.08][i] - fw[i] * Z - right[i] * X) }
})()

/** The scenes: the painting and its camera; the figure's share of the picture's height standing (tall), his widest share of
 *  its width (wide), the nearest window (px of the painting), where he stands in it, and how near each step of the hands is. */
export const SCENES = {
  prayer: { cam: { ...COURT, C: cameraOf(SCENE.S, SCENE.DZ) }, tall: 0.345, wide: 0.5, least: 800, x: [0.43, 0.5], y: [0.775, 0.74], key: KEY_DIR, near: { raise: 1.12, chest: 1.12 } },
  hajj: { cam: { ...COURT, C: cameraOf(SCENE.S, SCENE.DZ) }, tall: 0.345, wide: 0.5, least: 800, x: [0.45, 0.5], y: [0.775, 0.74], key: KEY_DIR, near: { chest: 1.12 },
    over: { x: 776, y: 1264, w: 832, h: 232 } },
  wudu: { cam: WUDU, tall: 0.345, wide: 0.5, least: 330, x: [0.48, 0.5], y: [0.78, 0.8], key: [0.62, 0.68, 0.38], lit: [0.55, 0.5, 0.67], inside: [62, 0, 814, 1168],
    near: { wash: 1.55, mouth: 1.6, face: 1.6, armR: 1.55, head: 1.6, ears: 1.6, heel: 1.25 } },
}

const xyz = (P) => (Array.isArray(P) ? P : [P.x, P.y, P.z])
/** A point of the figure's world on a painting, in its pixels. */
export function onPainting(cam, P) {
  const [x, y, z] = xyz(P), { R, C, f, cx, cy } = cam
  const d = [x - C[0], y - C[1], z - C[2]]
  const [a, b, c] = R.map((r) => r[0] * d[0] + r[1] * d[1] + r[2] * d[2])
  return [(f * a) / c + cx, (f * b) / c + cy]
}

/** The window of the painting for these joints: their size and place in it, never past the painting. */
export function inkWindow(kind, j, aspect) {
  const S = SCENES[kind], cam = S.cam
  const top = { x: j.head.x, y: j.head.y, z: j.head.z }
  const crown = j.headQ ? turn(j.headQ, 0, 0.125, 0) : [0, 0.125, 0]
  const feet = [j.ballR, j.ballL, j.ankleR, j.ankleL].map((P) => [P.x, 0, P.z])
  const pts = [[top.x + crown[0], top.y + crown[1], top.z + crown[2]], j.head, j.kneeR, j.kneeL, j.pelvis, j.shoulderR, j.shoulderL, ...feet].filter(Boolean).map((P) => onPainting(cam, P))
  const us = pts.map((p) => p[0]), vs = pts.map((p) => p[1])
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs)
  const arms = j.arms, at = (k) => S.near[k] ?? 1
  const near = arms ? lerp(at(arms.armsFrom), at(arms.armsTo), arms.e) : 1
  const [bx, by, ex, ey] = S.inside ?? [0, 0, cam.image.w, cam.image.h]
  let h = Math.max((v1 - v0) / (S.tall * near), (u1 - u0) / (S.wide * aspect), S.least)
  h = Math.min(h, ey - by, (ex - bx) / aspect)
  const w = h * aspect
  // how low he is: in the middle of the picture as he comes down
  const low = clamp((0.93 - j.pelvis.y) / 0.45, 0, 1), k = low * low * (3 - 2 * low)
  const x0 = clamp((u0 + u1) / 2 - lerp(S.x[0], S.x[1], k) * w, bx, ex - w)
  const y0 = clamp(v1 - lerp(S.y[0], S.y[1], k) * h, by, ey - h)
  return { x0, y0, w, h }
}
/** A vector turned by a quaternion. */
function turn(q, x, y, z) {
  const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x)
  return [x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx]
}

/** three.js's camera on a painting, cut to a window of it. */
export function setCamera(camera, cam, win) {
  const { R, C, f, cx, cy, image } = cam
  camera.position.set(C[0], C[1], C[2])
  camera.up.set(-R[1][0], -R[1][1], -R[1][2])
  camera.lookAt(C[0] + R[2][0], C[1] + R[2][1], C[2] + R[2][2])
  const W = Math.max(image.w, 2 * cx), H = 2 * cy
  camera.fov = (2 * Math.atan(cy / f)) / D
  camera.aspect = W / H
  camera.near = 0.05
  camera.far = 40
  camera.setViewOffset(W, H, win.x0, win.y0, win.w, win.h)
}

/** The painting behind the canvas on the same window: its size and place in CSS, the marble over the rug's place with it. */
export function inkBackground(kind, win, stageWidth) {
  const { cam, over } = SCENES[kind], k = stageWidth / win.w, px = (n) => `${Math.round(n * 1000) / 1000}px`
  const one = (x, y, w, h) => [`${px(w * k)} ${px(h * k)}`, `${px((x - win.x0) * k)} ${px((y - win.y0) * k)}`]
  const all = [...(over ? [one(over.x, over.y, over.w, over.h)] : []), one(0, 0, cam.image.w, cam.image.h)]
  return { size: all.map((a) => a[0]).join(', '), position: all.map((a) => a[1]).join(', ') }
}

/** The companion's own renderer, with nothing round it: the figure draws its line itself. */
class Plain {
  constructor(renderer) {
    this.renderer = renderer
  }
  render(scene, camera) {
    this.renderer.render(scene, camera)
  }
}

/** opts.painted for a lesson's companion: `stageOf()` gives the stage now on the page (a lesson draws a new one each step). */
export function inkScene(kind, stageOf) {
  const S = SCENES[kind]
  let win = null
  const paint = (el) => {
    if (!el || !win) return
    const b = inkBackground(kind, win, el.clientWidth || 1), k = `${b.size}|${b.position}`
    if (el.dataset.court === k) return
    el.style.backgroundSize = b.size
    el.style.backgroundPosition = b.position
    el.dataset.court = k
  }
  return {
    Outline: Plain,
    figure: inkFigure,
    look: { ...PAINTED_LOOK, keyDir: S.key, lit: S.lit },
    place(camera, j) {
      const el = stageOf()
      win = inkWindow(kind, j, (el?.clientWidth || 358) / (el?.clientHeight || 300))
      setCamera(camera, S.cam, win)
      paint(el)
    },
    paint,
    get window() {
      return win
    },
  }
}
