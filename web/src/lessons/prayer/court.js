// The prayer lesson's scene in the premium design (relay/w1/topics/lessons-premium.md add-on 00:40, approved by Talal
// in add-on 00:15; B14), used only when the app gives opts.premium (VITE_POLISH_LESSONS=on): the painted open courtyard
// with its prayer rug (prayer_court_rug.jpg, 2336×1752, Gemini; shown at its own resolution, never stretched), and the
// lesson's own 3D figure standing on the painted rug through a fixed camera calibrated on the painting.
// The calibration (relay/w1/0072-review-queue/design-audit/lessons/painted/calib.json, calib.py): the painted rug's four
// corners solved with OpenCV's IPPE for a rug plane 0.8 × 1.62 (units of the painting's own scale), with the focal length
// 1350 px and the principal point (1168, 1009); R is the camera's rotation (its rows the camera's right, down and forward
// axes in the world), C0 its centre. In the figure's world (metres; it faces +z, the ground y = 0, the ball of its right
// foot near the origin) the painting is scaled by S and moved back by DZ, so the figure stands inside the rug a quarter
// of its length from the feet's end, facing the knot (+z, the rug's head), and stands a little taller on the screen than
// the rug is long (add-on 00:40 §4-5). The camera never turns (§3): the figure moves, the painting stays.
// Pure arithmetic, no three.js: placeCamera is given the companion's camera.

export const COURT = {
  image: { w: 2336, h: 1752 },
  f: 1350,
  cx: 1168,
  cy: 1009,
  R: [
    [0.721525755005145, -0.03194521943651809, 0.6916502640926327],
    [-0.02294634366119601, -0.9994896074988513, -0.022225881633234405],
    [0.6920072616503661, 0.00016570137284791127, -0.7218905196539271],
  ],
  C0: [-2.166175174565458, 0.7986908029199972, 2.7347895073197903],
  /** the painted rug's corners in the painting (px): the feet's end, then the knot's end; each figure-right, then left */
  rugPx: [
    [828, 1329],
    [1070, 1279],
    [1313, 1469],
    [1552, 1372],
  ],
  /** the same corners on the calibration's plane (x across, z along toward the knot), in the painting's units */
  rugPlane: [
    [-0.4, 0, -0.41],
    [0.4, 0, -0.41],
    [-0.4, 0, 1.21],
    [0.4, 0, 1.21],
  ],
}

/** The approved scene's placing (item 3): the scale and the move back. */
export const SCENE = { S: 1.26, DZ: 0.1 }

/** The light of the painting (add-on 00:40ب §2): from the qibla's side and the praying man's left, so the shadow falls
 *  behind him to the left of the screen as the reference's does. */
export const KEY_DIR = [0.195, 0.656, 0.729]

/** The camera's centre in the figure's world. */
export const cameraOf = (S = SCENE.S, DZ = SCENE.DZ) => [COURT.C0[0] * S, COURT.C0[1] * S, COURT.C0[2] * S - DZ]

const xyz = (P) => (Array.isArray(P) ? P : [P.x, P.y, P.z])

/** A point of the figure's world on the painting, in its pixels. */
export function project(P, C = cameraOf()) {
  const [px, py, pz] = xyz(P)
  const d = [px - C[0], py - C[1], pz - C[2]]
  const R = COURT.R
  const x = R[0][0] * d[0] + R[0][1] * d[1] + R[0][2] * d[2]
  const y = R[1][0] * d[0] + R[1][1] * d[1] + R[1][2] * d[2]
  const z = R[2][0] * d[0] + R[2][1] * d[1] + R[2][2] * d[2]
  return [(COURT.f * x) / z + COURT.cx, (COURT.f * y) / z + COURT.cy]
}

/** The painted rug's corners in the figure's world (metres). */
export const rugWorld = (S = SCENE.S, DZ = SCENE.DZ) => COURT.rugPlane.map(([x, y, z]) => [x * S, y * S, z * S - DZ])

/** The rug's axis from the feet's end to the knot, in the figure's world. */
export function rugAxis(S = SCENE.S, DZ = SCENE.DZ) {
  const c = rugWorld(S, DZ)
  return [0, 2].map((i) => [(c[i][0] + c[i + 1][0]) / 2, 0, (c[i][2] + c[i + 1][2]) / 2])
}

/** A line's angle on the screen, in degrees (0 along the painting's x, growing downward). */
export function screenAngle(A, B, C = cameraOf()) {
  const a = project(A, C), b = project(B, C)
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
}

/** The window of the painting the stage shows, for its width-to-height ratio: fixed for each stage size (the camera
 *  never moves), wide enough for the figure standing and for the prostration along the rug, inside the painting. */
export function windowFor(aspect) {
  const { w: IW, h: IH } = COURT.image
  let h = 1000
  let w = h * aspect
  if (w > IW) (w = IW), (h = w / aspect)
  const cx = 1180, top = 610
  const x0 = Math.max(0, Math.min(IW - w, cx - w / 2))
  const y0 = Math.max(0, Math.min(IH - h, top))
  return { x0, y0, w, h }
}

/** The companion's camera on the painting: at the calibrated centre, turned by R, its full frame the painting's
 *  (principal point in the middle of a 2336 × 2018 frame), cut to the stage's window by setViewOffset. */
export function placeCamera(camera, win, C = cameraOf()) {
  const R = COURT.R
  camera.position.set(C[0], C[1], C[2])
  camera.up.set(-R[1][0], -R[1][1], -R[1][2])
  camera.lookAt(C[0] + R[2][0], C[1] + R[2][1], C[2] + R[2][2])
  const fullH = 2 * COURT.cy
  camera.fov = (2 * Math.atan(COURT.cy / COURT.f) * 180) / Math.PI
  camera.aspect = COURT.image.w / fullH
  camera.near = 0.05
  camera.far = 40
  camera.setViewOffset(COURT.image.w, fullH, win.x0, win.y0, win.w, win.h)
}

/** The painting behind the canvas, cut to the same window: its size and place in CSS pixels for a stage this wide. */
export function backgroundFor(win, stageWidth) {
  const k = stageWidth / win.w
  return { size: `${COURT.image.w * k}px ${COURT.image.h * k}px`, position: `${-win.x0 * k}px ${-win.y0 * k}px` }
}

/** The scene for a lesson: the companion's camera placed on each frame, and the stage's painting kept on the same
 *  window. `stageOf()` gives the stage element now on the page (the lesson draws a new one on each step). */
export function makeCourt(stageOf) {
  let win = null, key = ''
  const paint = (el) => {
    if (!el || !win) return
    const b = backgroundFor(win, el.clientWidth || 1)
    el.style.backgroundSize = b.size
    el.style.backgroundPosition = b.position
  }
  return {
    keyDir: KEY_DIR,
    /** called by the companion before each frame */
    place(camera) {
      const el = stageOf()
      const w = el?.clientWidth || 390, h = el?.clientHeight || 318
      const k = `${w}x${h}`
      if (k !== key || !win) {
        key = k
        win = windowFor(w / h)
      }
      placeCamera(camera, win)
      if (el && el.dataset.court !== k) {
        paint(el)
        el.dataset.court = k
      }
    },
    /** a new stage on the page: the painting on the window at once, before the next frame */
    paint(el) {
      if (win) {
        paint(el)
        el.dataset.court = key
      }
    },
    get window() {
      return win
    },
  }
}

// ── the painted look (add-on 00:40ب, awaiting Talal's approval; behind VITE_LESSONS_PAINTED) ───────────────────────────
// The same calibration at the add-on's scale (1.44) and move back (0.26 m, §3), and its zoom: in sitting and prostration
// the stage comes closer by a window of the painting (setViewOffset) that follows the figure, the painting behind moving
// with the same window so the painted rug never parts from the figure; smoothed with a 260 ms time constant (§3). The
// look's colours and the light from the qibla's side and the man's left (§2), as painted/demo.html has them.
export const PAINTED_SCENE = { S: 1.44, DZ: 0.26 }
export const PAINTED_LOOK = {
  robe: 0xf7f3ea, skin: 0xeac6aa, ear: 0xdcae94, hair: 0x4a3a30, cap: 0xfffefa, sky: 0xe8ebf1, ground: 0xc9b597, hemi: 0.62, key: 0xfff4e4, keyI: 2.3,
  keyDir: KEY_DIR, fill: 0xe6ecf5, fillI: 0.2, rimI: 0, shadow: 0.36,
}

/** The window the painted look aims at for these joints and this stage shape (painted/demo.html place, unchanged). */
export function paintedWindow(j, aspect, C = cameraOf(PAINTED_SCENE.S, PAINTED_SCENE.DZ)) {
  const { w: IW, h: IH } = COURT.image
  const up = { x: j.head.x, y: j.head.y + 0.15, z: j.head.z }
  const pts = [up, j.head, j.ballR, j.ballL, j.kneeR, j.kneeL, j.pelvis, j.ankleR, j.ankleL].map((p) => project(p, C))
  const us = pts.map((p) => p[0]), vs = pts.map((p) => p[1])
  const umin = Math.min(...us), umax = Math.max(...us), vmin = Math.min(...vs), vmax = Math.max(...vs) + 18
  let h = Math.max((vmax - vmin) / 0.64, (umax - umin) / (0.72 * aspect), 600)
  h = Math.min(h, IH)
  const w = h * aspect
  const x0 = Math.max(0, Math.min(IW - w, (umin + umax) / 2 - w / 2))
  const y0 = Math.max(0, Math.min(IH - h, vmax - 0.87 * h))
  return { x0, y0, w, h }
}

/** opts.painted for the prayer companion: the Outline class the app loaded, the look, and the camera placed on the
 *  painting each frame through the smoothed window, the stage's painting moved with it. `stageOf()` as makeCourt's. */
export function makePainted(stageOf, Outline) {
  const C = cameraOf(PAINTED_SCENE.S, PAINTED_SCENE.DZ)
  let win = null, lastT = 0, drawn = ''
  const paint = (el) => {
    if (!el || !win) return
    const b = backgroundFor(win, el.clientWidth || 1)
    const k = `${b.size}|${b.position}`
    if (el.dataset.court === k) return
    el.style.backgroundSize = b.size
    el.style.backgroundPosition = b.position
    el.dataset.court = k
  }
  return {
    Outline,
    look: PAINTED_LOOK,
    keyDir: KEY_DIR,
    place(camera, j) {
      const el = stageOf()
      const w = el?.clientWidth || 390, h = el?.clientHeight || 318
      const target = paintedWindow(j, w / h, C)
      const now = performance.now(), dt = Math.min(100, now - lastT || 16)
      lastT = now
      const shape = `${w}x${h}`
      if (!win || drawn !== shape || (typeof window !== 'undefined' && window.__snap)) win = target
      else {
        const k = 1 - Math.exp(-dt / 260)
        for (const n of ['x0', 'y0', 'w', 'h']) win[n] += (target[n] - win[n]) * k
      }
      drawn = shape
      placeCamera(camera, win, C)
      paint(el)
    },
    paint,
    get window() {
      return win
    },
  }
}
