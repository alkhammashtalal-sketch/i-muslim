// The lessons' figure drawn as the approved boards draw him (all-pages-1224/screens/prayer-step.png): a man in one white
// thobe with its collar and placket, a whole cap, bare feet and hands, no facial features, in watercolour washes with one
// thin ink line round him. Given to the two companions (prayer/companion.js, wudu/companion.js) as opts.painted.figure by
// the lessons' page in «حبر» alone (../theme/lessons/LessonsInk.tsx), so it is not in a build without VITE_THEME_INK.
//
// What it draws changes; what was reviewed does not: every joint, hand, finger and foot comes from the companion as it
// solved it (update(j, p, hands, feet) reads them and writes none), so the postures, their order and their motion are the
// companion's own. Here is only what is seen round those joints:
//   - the robe is one surface from the hem to the collar and each sleeve one surface from the collar to the cuff, their
//     rings carried along the joints' line rounded with a smooth kernel (Path), so no knee, hip, elbow or shoulder has an
//     edge, a ball or a seam; inside a bend the rings are held from crossing, on the ground the cloth lies on it;
//   - where a sleeve leaves the body the two share one normal, so no shade marks the place;
//   - the washes (light, folds, what an arm shades on the body) and the drawn lines (placket, collar, cuffs, hem, the
//     cap's band, a part's own edge before another) are in the material; the line round him is the same surfaces once more,
//     a little larger, seen only outside him; his shadow is the same surfaces laid on the ground along the light;
//   - in ihram (opts.ihram) two cloths: a wrap from the waist down and a sheet over the shoulders, the forearms bare and
//     the head uncovered, as the companion's own figure in ihram;
//   - in the wudu (opts.bare) his thobe and no cap: the head itself is wiped, over its hair (../wudu/companion.js).
// Everything is a few merged meshes with their points written each frame: fewer draws than the figure it stands for.
import * as THREE from 'three'

const TAU = Math.PI * 2
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x)
const lerp = (a, b, t) => a + (b - a) * t
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
/** A table [[x, v…], …] read at x, smooth between its rows. */
const read = (T, x, c) => {
  if (x <= T[0][0]) return T[0][c]
  for (let i = 1; i < T.length; i++)
    if (x <= T[i][0]) {
      const k = (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0])
      return lerp(T[i - 1][c], T[i][c], k * k * (3 - 2 * k))
    }
  return T[T.length - 1][c]
}

/** A broken line through points, read rounded: at(s, H) is its average round s under a triangle of half-width H, with its
 *  first and second derivatives, all exact (the line's own integrals). Straight where the line is straight. */
class Path {
  constructor(max, dim = 3) {
    this.dim = dim
    this.P = new Float64Array(max * dim)
    this.D = new Float64Array(max * dim)
    this.I = new Float64Array(max * dim)
    this.J = new Float64Array(max * dim)
    this.s = new Float64Array(max)
    this.n = 0
    this.o = new Float64Array(dim * 3)
  }
  start() {
    this.n = 0
    return this
  }
  add(...v) {
    const { P, D, I, J, s, dim } = this, k = this.n++, i = k * dim, o = i - dim
    for (let c = 0; c < dim; c++) P[i + c] = v[c]
    if (!k) {
      s[0] = 0
      for (let c = 0; c < dim; c++) I[c] = J[c] = 0
      return this
    }
    const L = Math.hypot(P[i] - P[o], P[i + 1] - P[o + 1], P[i + 2] - P[o + 2]) || 1e-6
    s[k] = s[k - 1] + L
    for (let c = 0; c < dim; c++) {
      const p = P[o + c], d = (P[i + c] - p) / L
      D[o + c] = d
      I[i + c] = I[o + c] + L * (p + (L * d) / 2)
      J[i + c] = J[o + c] + L * (I[o + c] + L * (p / 2 + (L * d) / 6))
    }
    return this
  }
  acc(x, w) {
    const { P, D, I, J, s, o, dim } = this
    let k = 0
    while (k < this.n - 2 && x > s[k + 1]) k++
    const i = k * dim, t = x - s[k]
    for (let c = 0; c < dim; c++) {
      const p = P[i + c], d = D[i + c], a = I[i + c]
      o[c] += w * (J[i + c] + t * (a + t * (p / 2 + (t * d) / 6)))
      o[dim + c] += w * (a + t * (p + (t * d) / 2))
      o[2 * dim + c] += w * (p + t * d)
    }
  }
  /** → o: the point, its first derivative, its second */
  at(x, H) {
    const q = 1 / (H * H)
    this.o.fill(0)
    this.acc(x + H, q)
    this.acc(x, -2 * q)
    this.acc(x - H, q)
    return this.o
  }
}

/** Grids of points (rows of rings) merged in one mesh. aux: the turn round the ring, the place along, the kind, a number. */
class Sheets {
  constructor() {
    this.list = []
    this.n = 0
  }
  /** turned: its rows run downward, so its outside is on the other hand */
  grid(rows, cols, kind, turned = false) {
    const g = { off: this.n, rows, cols, kind, w: cols + 1, turned }
    this.n += rows * g.w
    this.list.push(g)
    return g
  }
  build() {
    this.pos = new Float32Array(this.n * 3)
    this.nor = new Float32Array(this.n * 3)
    this.aux = new Float32Array(this.n * 4)
    const idx = [], few = []
    // every cloth and limb is closed (its openings run in and are shut inside), so only the side toward the view is drawn
    const cell = (to, g, r, k, dr, dk) => {
      const at = (x, y) => g.off + Math.min(g.rows - 1, x) * g.w + y
      const v = at(r, k), u = at(r + dr, k), v1 = at(r, k + dk), u1 = at(r + dr, k + dk)
      if (g.turned) to.push(v, v1, u, v1, u1, u)
      else to.push(v, u, v1, v1, u, u1)
    }
    for (const g of this.list) {
      for (let r = 0; r < g.rows; r++)
        for (let k = 0; k <= g.cols; k++) {
          const v = g.off + r * g.w + k
          this.aux[v * 4] = k / g.cols
          this.aux[v * 4 + 1] = r / (g.rows - 1)
          this.aux[v * 4 + 2] = g.kind
          if (r < g.rows - 1 && k < g.cols) cell(idx, g, r, k, 1, 1)
        }
      const dk = g.cols % 2 ? 3 : 2
      for (let r = 0; r < g.rows - 1; r += 2) for (let k = 0; k < g.cols; k += dk) cell(few, g, r, k, 2, dk)
    }
    const G = new THREE.BufferGeometry()
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)
    this.aNor = new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)
    this.aAux = new THREE.BufferAttribute(this.aux, 4).setUsage(THREE.DynamicDrawUsage)
    G.setAttribute('position', this.aPos)
    G.setAttribute('normal', this.aNor)
    G.setAttribute('aux', this.aAux)
    G.setIndex(idx)
    this.geometry = G
    // the same points, a quarter of the triangles: enough for his shadow on the ground
    this.shadow = new THREE.BufferGeometry().setAttribute('position', this.aPos).setAttribute('normal', this.aNor).setIndex(few)
    return this
  }
  /** the normals of a grid from its own points (rings closed on themselves) */
  normals(g) {
    const { pos, nor } = this, w = g.w * 3, out = g.turned ? -1 : 1
    for (let r = 0; r < g.rows; r++) {
      const base = (g.off + r * g.w) * 3
      const up = r < g.rows - 1 ? w : 0, dn = r > 0 ? w : 0
      for (let k = 0; k < g.cols; k++) {
        const i = base + k * 3
        const nx = base + (k + 1) * 3, pv = base + (k ? k - 1 : g.cols - 1) * 3
        const ux = pos[i + up] - pos[i - dn], uy = pos[i + up + 1] - pos[i - dn + 1], uz = pos[i + up + 2] - pos[i - dn + 2]
        const vx = pos[nx] - pos[pv], vy = pos[nx + 1] - pos[pv + 1], vz = pos[nx + 2] - pos[pv + 2]
        let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
        const l = Math.sqrt(x * x + y * y + z * z) * out
        if (l > 1e-12 || l < -1e-12) (x /= l), (y /= l), (z /= l)
        nor[i] = x
        nor[i + 1] = y
        nor[i + 2] = z
      }
      const e = base + g.cols * 3
      nor[e] = nor[base]
      nor[e + 1] = nor[base + 1]
      nor[e + 2] = nor[base + 2]
    }
  }
  done() {
    this.aPos.needsUpdate = true
    this.aNor.needsUpdate = true
  }
}

// ---- measures ----------------------------------------------------------------------------------------------------
// the thobe by its place along the body: 0 the hem, 1 the knees, 2 the hips, 3 the neck; half its width, its front, its back
const THOBE = [
  [0, 0.226, 0.155, 0.152],
  [0.5, 0.211, 0.132, 0.142],
  [1, 0.199, 0.109, 0.134],
  [1.5, 0.189, 0.113, 0.136],
  [2, 0.181, 0.119, 0.139],
  [2.3, 0.167, 0.119, 0.12],
  [2.55, 0.162, 0.119, 0.114],
  [2.7, 0.156, 0.11, 0.111],
  [2.82, 0.124, 0.093, 0.1],
  [2.91, 0.086, 0.075, 0.083],
  [2.975, 0.064, 0.0625, 0.067],
  [3, 0.062, 0.061, 0.065],
]
// a sleeve by its place from the shoulder (0) to the wrist (1), and inside the body (below 0)
const SLEEVE = [[-0.24, 0.03], [-0.12, 0.047], [0, 0.059], [0.25, 0.0595], [0.5, 0.0565], [0.75, 0.053], [1, 0.051]]
// the arm itself, from the middle of the upper arm (0) to the wrist (1)
const ARM = [[0, 0.043], [0.28, 0.0402], [0.36, 0.0395], [0.5, 0.0405], [0.76, 0.0305], [0.9, 0.0262], [1, 0.0258]]
// a foot from the heel to the ball: half its width, half its height, how much its middle is raised
const FOOT = [[0, 0.029, 0.03, 0], [0.22, 0.033, 0.037, 0.004], [0.45, 0.036, 0.035, 0.004], [0.72, 0.042, 0.026, 0], [1, 0.0465, 0.0185, 0]]
// a hand from before the wrist to the knuckles: metres along, half its width, half its thickness
const PALM = [[-0.02, 0.005, 0.005], [-0.011, 0.0225, 0.0185], [0.002, 0.0262, 0.0188], [0.016, 0.0312, 0.0174], [0.04, 0.0385, 0.016], [0.07, 0.0415, 0.0142], [0.092, 0.0385, 0.0118], [0.102, 0.028, 0.008], [0.108, 0.003, 0.002]]
// the head: its height and its forehead the companion's own (it rests on them in the prostration), its sides and its back a
// man's, its jaw narrower; the ears where the companion has them (the wudu's fingers are at them)
const HEAD = { x: 0.0815, y: 0.105 * 1.04, z: 0.105, back: 0.089, ear: 0.0905, chin: 0.011 }
const KIND = { robe: 0, sleeveR: 1, sleeveL: 2, cap: 3, skin: 4, armR: 5, armL: 6, head: 7, stone: 8, sheet: 9, wrap: 10 }

/** The boards' own colours, read from the painted man (sRGB as they stand on the screen). */
export const INK_LOOK = {
  cloth: 0xfbf6ec, clothShade: 0xbdb2ab, clothFold: 0xd3c9bd, skin: 0xf0cfb0, skinShade: 0xc09070, hair: 0x4a3a30, ink: 0x514237, shadow: 0x4a3524, stone: 0xefe2cb, stoneShade: 0xb59f86,
}

// ---- the material: washes and drawn lines ------------------------------------------------------------------------
// (centroid: what turns a part's edge into its line is read inside the part, never past it, where a pixel is cut by its edge)
const VERT = /* glsl */ `
attribute vec4 aux;
centroid varying vec3 vN; centroid varying vec3 vP; centroid varying float vW;
varying vec3 vL; varying vec3 vM; varying vec4 vA; varying float vO; varying float vD;
uniform vec4 uA[8]; uniform vec4 uB[8]; uniform float uG[8];
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 N = normalize(mat3(modelMatrix) * normal);
  vN = N; vP = w.xyz; vA = aux; vW = aux.w; vM = N; vL = position;
  float own = aux.z == 1.0 || aux.z == 5.0 ? 1.0 : aux.z == 2.0 || aux.z == 6.0 ? 2.0 : aux.z == 3.0 || aux.z == 7.0 ? 3.0 : 0.0;
  float open = 1.0;
  vD = 1.0;
  for (int i = 0; i < 8; i++) {
    if (uG[i] == own) continue;
    vec3 a = uA[i].xyz, ab = uB[i].xyz - a;
    float t = clamp(dot(w.xyz - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    vec3 d = a + ab * t - w.xyz;
    float l = max(length(d), 1e-4);
    float gap = l - mix(uA[i].w, uB[i].w, t);
    if (uG[i] == 1.0 || uG[i] == 2.0) vD = min(vD, gap); // how near an arm is
    float f = clamp(1.0 - gap / 0.12, 0.0, 1.0);
    open *= 1.0 - 0.8 * f * f * clamp(dot(N, d) / l * 0.9 + 0.1, 0.0, 1.0);
  }
  vO = 1.0 - open;
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const FRAG = /* glsl */ `
precision highp float;
centroid varying vec3 vN; centroid varying vec3 vP; centroid varying float vW;
varying vec3 vL; varying vec3 vM; varying vec4 vA; varying float vO; varying float vD;
uniform vec3 uLit, uCloth, uShade, uFold, uSkin, uSkinShade, uHair, uInk, uStone, uStoneShade;
uniform sampler2D uNoise; uniform float opacity, uIn, uPer, uBare;
// a fold: soft on one side, closed on the other, between two places along the cloth
float fold(float a, float q, float at, float w, float lean, float q0, float q1) {
  float x = a - at - lean * (1.0 - q);
  x -= floor(x + 0.5);
  float s = smoothstep(-w, 0.0, x) * (1.0 - smoothstep(0.0, w * 0.32, x));
  return s * (1.0 - smoothstep(q1 - 0.55, q1, q)) * smoothstep(q0 - 0.02, q0 + 0.35, q);
}
// a drawn line: how much of the pixel it covers, d and half its width in the same measure
float drawn(float d, float half_) { float p = max(fwidth(d), 1e-6); return clamp((half_ - abs(d)) / p + 0.5, 0.0, 1.0); }
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
  float kind = vA.z, a = vA.x, q = vA.y;
  vec2 grain = texture2D(uNoise, gl_FragCoord.xy / 256.0).rg;
  vec2 wash = texture2D(uNoise, vec2(a * 1.3 + kind * 0.31, q * 0.35)).rg;
  float nl = dot(N, uLit) + (wash.r - 0.5) * 0.34;
  float dark = 1.0 - smoothstep(-0.4, 0.56, nl);
  float edge = clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), rim = edge * edge * edge;
  vec3 col; float line = 0.0;
  bool cloth = kind < 3.5 || kind > 8.5;
  if (cloth) {
    float f = 0.0;
    if (kind < 0.5 && q < 2.4) {
      f = max(f, fold(a, q, 0.305, 0.062, 0.012, 0.0, 2.35));
      f = max(f, fold(a, q, 0.385, 0.040, 0.006, 0.0, 1.75) * 0.7);
      f = max(f, fold(a, q, 0.465, 0.058, -0.008, 0.0, 2.2) * 0.9);
      f = max(f, fold(a, q, 0.55, 0.040, -0.004, 0.0, 1.8) * 0.75);
      f = max(f, fold(a, q, 0.64, 0.058, 0.006, 0.0, 2.3));
      f = max(f, fold(a, q, 0.75, 0.050, 0.004, 0.0, 2.0) * 0.8);
      f = max(f, fold(a, q, 0.86, 0.055, 0.006, 0.0, 2.3));
      f = max(f, fold(a, q, 0.965, 0.045, 0.004, 0.0, 1.8) * 0.8);
      f = max(f, fold(a, q, 0.09, 0.052, -0.006, 0.0, 2.25));
      f = max(f, fold(a, q, 0.205, 0.045, 0.008, 0.0, 1.9) * 0.8);
    }
    else if (kind > 0.5 && kind < 2.5) {
      // the sleeve's creases, about the elbow
      float e = smoothstep(0.34, 0.5, q) * (1.0 - smoothstep(0.62, 0.86, q));
      f = max(f, fold(a, q, 0.30, 0.055, 0.22, -1.0, 9.0) * e * 0.7);
      f = max(f, fold(a, q, 0.58, 0.05, -0.18, -1.0, 9.0) * e * 0.6);
      f = max(f, fold(a, q, 0.80, 0.055, 0.2, -1.0, 9.0) * e * 0.7);
    }
    else if (kind > 9.5) {
      // the wrap round the waist: a few long folds
      f = max(f, fold(a, q, 0.33, 0.040, 0.016, 0.0, 2.6));
      f = max(f, fold(a, q, 0.415, 0.032, 0.004, 0.0, 2.0) * 0.8);
      f = max(f, fold(a, q, 0.50, 0.042, -0.01, 0.0, 2.5));
      f = max(f, fold(a, q, 0.60, 0.038, -0.004, 0.0, 2.1) * 0.8);
      f = max(f, fold(a, q, 0.74, 0.045, 0.006, 0.0, 2.4));
      f = max(f, fold(a, q, 0.90, 0.045, 0.004, 0.0, 2.2));
      f = max(f, fold(a, q, 0.07, 0.040, -0.006, 0.0, 2.3));
      f = max(f, fold(a, q, 0.18, 0.036, 0.01, 0.0, 2.2) * 0.85);
    } else if (kind > 8.5 && vA.w < 1.5) {
      // the sheet over the shoulders, its end laid over the left one: its folds fall from there across the chest
      float h = (3.0 - q) * 0.5, side = a < 0.5 ? 1.0 : -1.0, d = vA.w * side + h * 0.62;
      f = max(f, smoothstep(0.085, 0.118, d) * (1.0 - smoothstep(0.118, 0.124, d)) * step(0.0, side));
      f = max(f, smoothstep(0.0, 0.034, d) * (1.0 - smoothstep(0.034, 0.05, d)) * 0.8 * smoothstep(0.03, 0.2, h));
      f = max(f, smoothstep(-0.075, -0.05, d) * (1.0 - smoothstep(-0.05, -0.036, d)) * 0.65 * smoothstep(0.05, 0.25, h));
      f = max(f, smoothstep(0.17, 0.205, d) * (1.0 - smoothstep(0.205, 0.22, d)) * 0.7 * smoothstep(0.05, 0.25, h));
      f = max(f, smoothstep(0.255, 0.29, d) * (1.0 - smoothstep(0.29, 0.305, d)) * 0.7 * smoothstep(0.1, 0.3, h));
      f = max(f, smoothstep(-0.16, -0.13, d) * (1.0 - smoothstep(-0.13, -0.115, d)) * 0.6 * smoothstep(0.08, 0.28, h));
    }
    float crease = vW < 1.5 && kind < 8.5 ? clamp(vW, 0.0, 1.0) : 0.0;
    float shade = clamp(dark * 0.78 + vO * 0.62 + rim * 0.2 + f * 0.24 + crease * 0.4 + (kind > 0.5 && kind < 1.5 ? 0.13 : 0.0) + smoothstep(0.4, 0.78, vO) * 0.3, 0.0, 1.0);
    col = mix(uCloth, uFold, clamp(f * 0.85 + smoothstep(0.0, 0.5, shade) * 0.55, 0.0, 1.0));
    col = mix(col, uShade, smoothstep(0.18, 1.0, shade));
  } else if (kind > 7.5) {
    col = mix(uStone, uStoneShade, clamp(dark * 0.9 + rim * 0.2 + (wash.g - 0.5) * 0.3, 0.0, 1.0));
    line = max(line, drawn(q - 0.8, 0.012) * 0.45);
  } else {
    float shade = kind > 6.5 ? clamp(dark * 0.42 + vO * 0.3 + rim * 0.55, 0.0, 1.0) : clamp(dark * 0.66 + vO * 0.6 + edge * edge * 0.3, 0.0, 1.0);
    col = mix(uSkin, uSkinShade, shade);
    if (kind < 4.5) col *= mix(vec3(1.0), vec3(0.95, 0.85, 0.79), vA.w); // the ears a shade warmer, so a hand at them reads
  }
  if (kind > 8.5 && kind < 9.5 && vA.w < 1.5 && a < 0.5) {
    // the sheet's opening at the neck, and the edge of its end
    float h = (3.0 - q) * 0.5, x = vA.w;
    float v = 0.088 - abs(x) * 1.25 - h, w = max(fwidth(v), 1e-5);
    float bare = smoothstep(-w, w, v), shade = clamp(dark * 0.8 + vO * 0.75, 0.0, 1.0);
    col = mix(col, mix(uSkin, uSkinShade, shade), bare);
    line = max(line, drawn(v, 0.0022) * 0.75);
    line = max(line, drawn(x + h * 0.62 - 0.121, 0.0019) * step(v, 0.0) * 0.62);
  }
  // inside the cloth's openings
  col *= mix(1.0, 0.62, step(1.5, vW));
  #ifdef HEADMAP
  if (kind > 6.5 && kind < 7.5) {
    // the hair under the cap and beside the ear, on the head's own shape; no feature of the face is drawn
    float back = vL.y + 0.014 + clamp(-vL.z - 0.012, 0.0, 0.07) * 0.72;
    float side = 0.021 - vL.z - clamp(0.03 - vL.y, 0.0, 0.05) * 0.35;
    float h = min(back, side);
    if (uBare > 0.5) h = max(h, vL.y - 0.066 + abs(vL.x) * 0.22 - max(-vL.z, 0.0) * 0.6);
    float hw = max(fwidth(h), 0.0006);
    float hair = smoothstep(-hw, hw, h);
    col = mix(col, uHair * (1.0 + 0.2 * (1.0 - dark)) , hair * 0.94);
  }
  #endif
  if (kind < 0.5) {
    // the placket down the chest and its buttons' line, and the collar's seam
    float x = vA.w < 1.0 ? (a - 0.25) * 1.04 : 9.0;
    float down = smoothstep(2.47, 2.5, q) * (1.0 - smoothstep(2.965, 2.975, q));
    line = max(line, drawn(x + 0.011, 0.0021) * down * 0.62);
    line = max(line, drawn(x - 0.011, 0.0017) * down * 0.42);
    line = max(line, drawn(q - 2.485, 0.0045) * step(abs(x), 0.0115) * 0.45);
    line = max(line, drawn(q - 2.978, 0.0032) * 0.55);
    line = max(line, drawn(x, 0.0016) * step(2.978, q) * 0.6);
    line = max(line, drawn(q - 0.055, 0.004) * 0.16);
    line = max(line, (1.0 - smoothstep(0.01, 0.024, q)) * 0.55 * step(vA.w, 1.0));
  } else if (kind < 2.5) {
    line = max(line, drawn(q - 0.95, 0.0045) * 0.2);
    line = max(line, smoothstep(0.982, 0.994, q) * 0.5 * step(vA.w, 1.5));
  } else if (kind < 3.5) {
    line = max(line, drawn(q - 0.3, 0.008) * 0.3);
  } else if (kind > 9.5) {
    line = max(line, (1.0 - smoothstep(0.01, 0.024, q)) * 0.55 * step(vA.w, 1.0));
  } else if (kind > 8.5) {
    line = max(line, smoothstep(9.3, 9.37, kind) * 0.7 * step(vA.w, 1.5)); // the sheet's lower edge
  }
  // where a part turns away from us, its edge: as wide a line on the screen whatever the part's own roundness (metres);
  // on the robe, where a broad fold lies nearly flat to the view, none
  float c = dot(N, V), m = dot(normalize(vM), V), turn = length(vec2(dFdx(m), dFdy(m)));
  float round_ = kind < 0.5 || kind > 8.5 ? 0.15 : kind < 2.5 ? 0.056 : kind < 3.5 ? 0.1 : kind < 6.5 ? 0.03 : 0.09;
  float e = 1.0 - clamp(uIn / (round_ * uPer), 0.0, 0.14), c0 = sqrt(1.0 - e * e);
  float inner = (1.0 - smoothstep(c0 * 0.72, c0 * 1.25, c)) * step(vW, 1.5) * step(-0.35, c);
  // and no wider than a line where a whole side is seen aslant (an instep, an arm held toward us): so many points from the edge
  float far = 0.5 * max(c, 0.0) / max(turn, 1e-4);
  inner *= round_ > 0.12 || kind > 7.5 ? 1.0 - smoothstep(uIn * 1.6, uIn * 4.0, far) : 1.0 - smoothstep(uIn * 2.2, uIn * 5.0, far);
  if (kind < 2.5) inner *= 1.0 - smoothstep(0.06, 0.3, vW); // deep in a bend the cloth lies on itself: its shade alone
  // and where an arm lies against the body, from under the shoulder down
  if (kind < 0.5) inner = max(inner, (1.0 - smoothstep(0.0, max(uIn * 1.3 * fwidth(vD), 0.001), abs(vD - 0.001))) * 0.8);
  // none where a sleeve grows from the shoulder
  if (kind < 0.5) inner *= 1.0 - smoothstep(2.46, 2.62, q);
  else if (kind < 2.5) inner *= smoothstep(0.1, 0.3, q);
  line = max(line, inner * (cloth ? 0.7 : kind < 4.5 ? 0.42 : 0.55));
  col = mix(col, uInk, line);
  col *= 1.0 + (grain.g - 0.5) * 0.045;
  gl_FragColor = vec4(col, opacity);
}`
// the ink line round him: the same points once more, pushed out by the line's width on the screen, and seen only where nothing
// of him is (the stencil), so it is his outline and never a mark within it; the lines within, an arm before the body, a hand
// on the robe, a knee before the other, are drawn by the part in front at its own edge (inner, above)
const LINE_VERT = /* glsl */ `
attribute vec4 aux;
uniform vec2 uRes; uniform float uW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 v = viewMatrix * w;
  vec3 n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normal);
  vec4 p = projectionMatrix * v;
  bool cloth = aux.z < 3.5 || aux.z > 7.5;
  float along = 0.88 + 0.2 * sin(w.y * 23.0 + w.x * 17.0 + w.z * 11.0);
  p.xy += normalize(n.xy + vec2(1e-5, 0.0)) * uW * along * (cloth ? 1.0 : 0.8) * 2.0 / uRes * p.w;
  gl_Position = p;
}`
const LINE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uInk; uniform float opacity;
void main() { gl_FragColor = vec4(uInk, opacity); }`
// his shadow, washed on the ground: every point laid down along the light, once for each point of the screen (the stencil),
// a little wider and paler at its edge, and paler the higher the part that casts it; no shadow map is drawn
const SHADE_VERT = /* glsl */ `
uniform vec3 uKey; uniform float uWide; varying float vH; varying vec2 vG;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 n = mat3(modelMatrix) * normal;
  float h = max(w.y, 0.0);
  vec2 lie = uKey.xz / uKey.y;
  vec2 g = w.xz - lie * h;
  vec2 o = n.xz - lie * n.y;
  g += o / max(length(o), 1e-4) * uWide * (0.35 + h);
  vH = h; vG = g;
  gl_Position = projectionMatrix * viewMatrix * vec4(g.x, 0.0018, g.y, 1.0);
}`
const SHADE_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uShadow; uniform float uDark, opacity; uniform sampler2D uNoise; varying float vH; varying vec2 vG;
void main() {
  float wash = texture2D(uNoise, vG * 0.55).r;
  gl_FragColor = vec4(uShadow, opacity * uDark * (1.0 - 0.6 * smoothstep(0.1, 1.75, vH)) * (0.86 + 0.28 * wash));
}`

/** Soft noise in two grains, the washes' uneven edge (r) and the paper's tooth (g); made once, from a fixed seed. */
let NOISE = null
function noise() {
  if (NOISE) return NOISE
  const S = 128, d = new Uint8Array(S * S * 4)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const field = (cells) => {
    const g = Array.from({ length: cells * cells }, rnd)
    return (x, y) => {
      const u = (x / S) * cells, v = (y / S) * cells, i = Math.floor(u), k = Math.floor(v), fu = sstep(0, 1, u - i), fv = sstep(0, 1, v - k)
      const at = (p, r) => g[(r % cells) * cells + (p % cells)]
      return lerp(lerp(at(i, k), at(i + 1, k), fu), lerp(at(i, k + 1), at(i + 1, k + 1), fu), fv)
    }
  }
  const a = field(6), b = field(14), c = field(64), e = field(128)
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const o = (y * S + x) * 4
      d[o] = 255 * (a(x, y) * 0.68 + b(x, y) * 0.32)
      d[o + 1] = 255 * (c(x, y) * 0.5 + e(x, y) * 0.5)
      d[o + 3] = 255
    }
  NOISE = new THREE.DataTexture(d, S, S, THREE.RGBAFormat)
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping
  NOISE.minFilter = NOISE.magFilter = THREE.LinearFilter
  NOISE.needsUpdate = true
  return NOISE
}

const hex = (h) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)

/** The rows of the thobe: its place along (q), how much the ring draws in (its closing at the hem and the collar), how far
 *  along the body it is moved (metres), and whether it is seen from inside. Closer together where the knees and hips bend. */
function thobeRows() {
  const out = [[0, 0.02, 0.07, 2], [0, 0.93, 0.03, 2], [0, 0.965, 0.002, 0.99], [0, 1, 0, 0]]
  const span = (a, b, n) => { for (let i = 1; i <= n; i++) out.push([lerp(a, b, i / n), 1, 0, 0]) }
  span(0, 0.8, 13)
  span(0.8, 1.2, 30)
  span(1.2, 1.75, 9)
  span(1.75, 2.25, 13)
  span(2.25, 2.75, 10)
  span(2.75, 2.975, 9)
  // the collar: standing round the neck, its rim, its inside
  out.push([2.98, 0.985, 0.002, 0], [3, 0.96, 0.0, 0], [3.02, 0.95, 0.0095, 0], [3.03, 0.915, 0.0115, 0], [3.03, 0.885, 0.006, 2], [3.03, 0.82, -0.012, 2], [3.03, 0.05, -0.02, 2])
  return out
}
/** The wrap of the ihram: the same rows to the waist, closed under the sheet. */
function wrapRows() {
  return [...thobeRows().filter(([q]) => q <= 2.2), [2.24, 1, 0, 0], [2.26, 0.86, 0, 0], [2.26, 0.4, 0, 2]]
}
const SLEEVE_ROWS = (() => {
  const out = [0]
  const span = (a, b, n) => { for (let i = 1; i <= n; i++) out.push(lerp(a, b, i / n)) }
  span(0, 0.22, 8)
  span(0.22, 0.52, 7)
  span(0.52, 0.76, 22)
  span(0.76, 1, 6)
  return out
})()

/** The figure: `fig` the companion's group, its own meshes no longer drawn. */
export function inkFigure(fig, opts = {}) {
  const ihram = !!opts.ihram, bare = ihram || !!opts.bare // the head uncovered
  const wipes = bare && !ihram // the wudu: his hands on his head, bent back from the arms
  const look = { ...INK_LOOK, ...(opts.look ?? {}) }
  const cloth = new Sheets(), skin = new Sheets()

  // ---- the surfaces ----
  const ROUND = 56 // points round the robe
  const ROWS = ihram ? wrapRows() : thobeRows()
  const robe = cloth.grid(ROWS.length, ROUND, ihram ? KIND.wrap : KIND.robe)
  const sleeves = ihram ? [] : [KIND.sleeveR, KIND.sleeveL].map((k) => cloth.grid(SLEEVE_ROWS.length + 5, 32, k))
  const sheet = ihram ? cloth.grid(35, 60, KIND.sheet, true) : null
  const neck = skin.grid(9, 20, KIND.skin)
  const arms = [KIND.armR, KIND.armL].map((k) => skin.grid(24, 16, k))
  const palms = [KIND.armR, KIND.armL].map((k) => skin.grid(wipes ? 18 : 13, 16, k))
  const digits = [KIND.armR, KIND.armL].map((k) => Array.from({ length: 5 }, () => skin.grid(12, 9, k)))
  const feetG = ['R', 'L'].map(() => ({ body: skin.grid(19, 16, KIND.skin), shin: skin.grid(9, 14, KIND.skin), toes: Array.from({ length: 5 }, () => skin.grid(9, 9, KIND.skin)) }))
  cloth.build()
  skin.build()
  for (let r = 0; r < ROWS.length; r++)
    for (let k = 0; k <= ROUND; k++) {
      const v = (robe.off + r * robe.w + k) * 4
      cloth.aux[v + 1] = ROWS[r][0]
      cloth.aux[v + 3] = ROWS[r][3]
    }

  // ---- the head and its cap: one shape, moved whole ----
  const headG = new THREE.Group()
  fig.add(headG)
  const headS = new Sheets()
  const skull = headS.grid(26, 32, KIND.head)
  const ears = [-1, 1].map(() => headS.grid(9, 12, KIND.skin))
  headS.build()
  const put = (S, g, r, k, x, y, z) => {
    const i = (g.off + r * g.w + k) * 3
    S.pos[i] = x
    S.pos[i + 1] = y
    S.pos[i + 2] = z
  }
  // under the cap no more of the head than its rim needs, as inside the robe no more of the legs than its hem: a surface that
  // is hidden, where it stands edge on to the view, can show through in a point
  for (let r = 0; r < skull.rows; r++) {
    const f = lerp(-88, wipes ? 90 : bare ? 88 : 38, r / (skull.rows - 1)) * (Math.PI / 180), sy = Math.sin(f), cr = Math.cos(f), dn = Math.max(0, -sy)
    const X = HEAD.x * (1 - 0.26 * dn ** 1.3), ZF = HEAD.z * (1 - 0.15 * dn ** 1.3), ZB = HEAD.back * (1 - 0.24 * dn), chin = HEAD.chin * dn * dn
    for (let k = 0; k <= skull.cols; k++) {
      const a = (k / skull.cols) * TAU, sa = Math.sin(a)
      // the hair a little fuller than the head under it, where the head is uncovered
      const full = bare ? 1 + 0.035 * sstep(0.02, 0.07, sy * HEAD.y - Math.max(0, sa) * 0.03) + 0.03 * Math.max(0, -sa) * sstep(-0.5, 0, sy) * (wipes ? cr : 1) : 1
      put(headS, skull, r, k, X * cr * Math.cos(a) * full, HEAD.y * sy * full - chin, (sa > 0 ? ZF : ZB) * cr * sa * full)
    }
  }
  headS.normals(skull)
  if (wipes) for (let k = 0; k <= skull.cols; k++) headS.nor.set([0, 1, 0], (skull.off + (skull.rows - 1) * skull.w + k) * 3) // the crown closed: he bends over his feet, and it is seen from above
  ears.forEach((g, n) => {
    const s = n ? 1 : -1
    const Q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-10 * (Math.PI / 180), -s * 20 * (Math.PI / 180), 0, 'YXZ'))
    const v = new THREE.Vector3()
    for (let r = 0; r < g.rows; r++) {
      const f = lerp(-86, 86, r / (g.rows - 1)) * (Math.PI / 180)
      for (let k = 0; k <= g.cols; k++) {
        const a = (k / g.cols) * TAU
        const low = 1 - 0.25 * Math.max(0, -Math.sin(f)) // the lobe narrower than the top
        v.set(0.0165 * Math.cos(f) * Math.cos(a), 0.0295 * Math.sin(f), 0.0145 * low * Math.cos(f) * Math.sin(a)).applyMatrix4(Q)
        put(headS, g, r, k, s * HEAD.ear + v.x, 0.001 + v.y, -0.0105 + v.z)
        headS.aux[(g.off + r * g.w + k) * 4 + 3] = 1
      }
    }
    headS.normals(g)
  })
  const capS = new Sheets()
  let capG = null
  if (!bare) {
    const rows = 20
    capG = capS.grid(rows, 36, KIND.cap)
    capS.build()
    const tilt = -0.155, ct = Math.cos(tilt), st = Math.sin(tilt)
    const X = HEAD.x * 0.972 + 0.0052, Z = (HEAD.z * 0.972 + 0.005 + HEAD.back * 0.972 + 0.005) / 2, Zc = (HEAD.z - HEAD.back) * 0.486, H = 0.0945
    for (let r = 0; r < rows; r++) {
      // inside the rim, the rim, then up to the crown: straight sides and a round top
      const v = (r - 2) / (rows - 3)
      let q = 1, h = 0
      if (r === 0) (q = 0.93), (h = 0.012)
      else if (r === 1) (q = 0.965), (h = -0.0005)
      else {
        const f = v * (Math.PI / 2)
        q = r === rows - 1 ? 0 : Math.max(0, Math.cos(f)) ** 0.74 // closed at the crown
        h = H * Math.sin(f) ** 0.94
      }
      for (let k = 0; k <= capG.cols; k++) {
        const a = (k / capG.cols) * TAU
        const x = X * q * Math.cos(a), z = Z * q * Math.sin(a)
        put(capS, capG, r, k, x, 0.0285 + h * ct - z * st, Zc * (1 - h * 3) + h * st + z * ct)
        const o = (capG.off + r * capG.w + k) * 4
        capS.aux[o + 1] = Math.max(0, v)
        capS.aux[o + 3] = r < 2 ? 2 : 0
      }
    }
    capS.normals(capG)
    for (let k = 0, i = (capG.off + (rows - 1) * capG.w) * 3; k <= capG.cols; k++, i += 3) (capS.nor[i] = 0), (capS.nor[i + 1] = ct), (capS.nor[i + 2] = st)
  }

  // ---- the materials ----
  const U = {
    uKey: { value: new THREE.Vector3(0.195, 0.656, 0.729).normalize() }, // where the light is, for his shadow
    uLit: { value: new THREE.Vector3(0.4, 0.5, 0.74).normalize() }, // and as it is washed on him: a third of him in shade
    uCloth: { value: hex(look.cloth) }, uShade: { value: hex(look.clothShade) }, uFold: { value: hex(look.clothFold) },
    uSkin: { value: hex(look.skin) }, uSkinShade: { value: hex(look.skinShade) }, uHair: { value: hex(look.hair) }, uInk: { value: hex(look.ink) },
    uStone: { value: hex(look.stone) }, uStoneShade: { value: hex(look.stoneShade) },
    uNoise: { value: noise() }, uBare: { value: bare ? 1 : 0 }, uIn: { value: 1 }, uPer: { value: 100 },
    uA: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0.01)) },
    uB: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -9, 0, 0.01)) },
    uG: { value: [0, 0, 1, 1, 2, 2, 3, 0] },
  }
  const wash = (defines = {}) => {
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines, toneMapped: false, uniforms: { ...U, opacity: { value: 1 } },
      stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp })
    return m
  }
  const clothM = wash(), headM = wash({ HEADMAP: '' })
  // the line round him in two: itself, then a paler edge outside it, as ink in paper
  const lineM = [0.85, 0.3].map((opacity) => {
    const m = new THREE.ShaderMaterial({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, toneMapped: false, transparent: true, depthTest: false, depthWrite: false,
      stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp,
      uniforms: { uInk: U.uInk, uRes: { value: new THREE.Vector2(1, 1) }, uW: { value: 1 }, opacity: { value: opacity } } })
    m.opacity = opacity
    return m
  })
  const res = new THREE.Vector2()
  const at = new THREE.Vector3(0, 0.8, 0) // the figure's middle: how large it is drawn sets the line
  const lineFor = (m, more) => (renderer, _s, camera) => {
    renderer.getDrawingBufferSize(res)
    const d = Math.max(0.05, -tmp.copy(at).applyMatrix4(camera.matrixWorldInverse).z)
    const perM = (camera.projectionMatrix.elements[5] * res.y) / 2 / d // the screen's own points for a metre
    const dpr = renderer.getPixelRatio()
    m.uniforms.uRes.value.copy(res)
    m.uniforms.uW.value = (clamp(0.17 + 0.0036 * (perM / dpr), 0.38, 0.95) + more) * dpr
    m.uniforms.opacity.value = m.opacity
    m.uniformsNeedUpdate = true
  }
  // the shadow in two washes: the figure's own shape, then a paler edge round it
  const shadeM = [[0, 1], [0.022, 0.42]].map(([wide, part]) => new THREE.ShaderMaterial({ vertexShader: SHADE_VERT, fragmentShader: SHADE_FRAG, toneMapped: false, transparent: true, depthWrite: false,
    stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp,
    uniforms: { uKey: U.uKey, uNoise: U.uNoise, uShadow: { value: hex(look.shadow) }, uWide: { value: wide }, uDark: { value: (opts.shadow ?? 0.26) * part }, opacity: { value: 1 } } }))
  const washFor = (m) => (renderer, _s, camera) => {
    if (m.uniforms.uIn) {
      renderer.getDrawingBufferSize(res)
      const d = Math.max(0.05, -tmp.copy(at).applyMatrix4(camera.matrixWorldInverse).z), dpr = renderer.getPixelRatio()
      U.uPer.value = (camera.projectionMatrix.elements[5] * res.y) / 2 / d
      U.uIn.value = clamp(0.3 + 0.0026 * (U.uPer.value / dpr), 0.42, 0.9) * dpr
    }
    m.uniforms.opacity.value = m.opacity
    m.uniformsNeedUpdate = true
  }
  const tmp = new THREE.Vector3()
  // after every part of him (renderOrder), each only where none of him nor of the line before it is (the stencil)
  const outline = (G, parent) => lineM.forEach((m, i) => {
    const line = new THREE.Mesh(G, m)
    line.frustumCulled = false
    line.renderOrder = 1.2 + i / 10
    line.onBeforeRender = lineFor(m, i * 0.42)
    parent.add(line)
  })
  const show = (S, m, parent) => {
    const fill = new THREE.Mesh(S.geometry, m)
    outline(S.geometry, parent)
    shadeM.forEach((sm, i) => {
      const m2 = new THREE.Mesh(S.shadow, sm)
      m2.frustumCulled = false
      m2.renderOrder = 2 + i
      m2.onBeforeRender = washFor(sm)
      parent.add(m2)
    })
    fill.frustumCulled = false
    fill.onBeforeRender = washFor(m)
    parent.add(fill)
  }
  show(cloth, clothM, fig)
  show(skin, clothM, fig)
  show(headS, headM, headG)
  if (capG) show(capS, clothM, headG)

  // ---- the rings ----
  const body = new Path(8, 8), arm = new Path(5), small = new Path(6)
  // one ring: centre c, frame n (its first turn) and b, half sizes W, F (toward b) and B, the line's bend k, how far the
  // rounding moved the line (kept on the bend's outside), and what is done to a point afterwards
  const T = { cx: 0, cy: 0, cz: 0, nx: 1, ny: 0, nz: 0, bx: 0, by: 0, bz: 1, kx: 0, ky: 0, kz: 0, shift: 0, px: 0, py: 0, pz: 0 }
  function frame(o, dim, nx, ny, nz) {
    let tx = o[dim], ty = o[dim + 1], tz = o[dim + 2]
    const v = Math.hypot(tx, ty, tz) || 1e-6
    ;(tx /= v), (ty /= v), (tz /= v)
    const d = nx * tx + ny * ty + nz * tz
    ;(nx -= tx * d), (ny -= ty * d), (nz -= tz * d)
    const l = Math.hypot(nx, ny, nz) || 1e-6
    ;(nx /= l), (ny /= l), (nz /= l)
    T.cx = o[0]; T.cy = o[1]; T.cz = o[2]
    T.tx = tx; T.ty = ty; T.tz = tz
    T.nx = nx; T.ny = ny; T.nz = nz
    T.bx = ny * tz - nz * ty; T.by = nz * tx - nx * tz; T.bz = nx * ty - ny * tx
    const e = 2 * dim, kt = o[e] * tx + o[e + 1] * ty + o[e + 2] * tz, vv = v * v
    T.kx = (o[e] - kt * tx) / vv; T.ky = (o[e + 1] - kt * ty) / vv; T.kz = (o[e + 2] - kt * tz) / vv
  }
  function ring(S, g, r, W, Fd, Bd, wave = null, floor = -9, creases = false) {
    const { pos, aux } = S, km = Math.hypot(T.kx, T.ky, T.kz)
    let i = (g.off + r * g.w) * 3, a4 = (g.off + r * g.w) * 4
    for (let k = 0; k <= g.cols; k++, i += 3, a4 += 4) {
      const a = (k / g.cols) * TAU, ca = Math.cos(a), sa = Math.sin(a)
      const m = wave ? 1 + wave(k / g.cols) : 1
      const u = ca * W * m, v = sa * (sa > 0 ? Fd : Bd) * m
      let x = T.nx * u + T.bx * v, y = T.ny * u + T.by * v, z = T.nz * u + T.bz * v
      let c = 0
      if (km > 0.05) {
        const q = x * T.kx + y * T.ky + z * T.kz // 1: the rings meet here
        let f = 0
        if (q > 0) {
          const e = q / 0.9
          f = (1 + e ** 6) ** (-1 / 6) - 1
          c = sstep(0.35, 1.5, q)
        } else f = Math.min(0.6, (T.shift * km) / Math.max(1e-3, -q)) * sstep(0, 0.5, -q / (km * Math.max(W, Fd)))
        const back = (q * f) / (km * km)
        x += T.kx * back
        y += T.ky * back
        z += T.kz * back
      }
      x += T.px * ca
      y += T.cy + T.py * ca
      z += T.pz * ca
      if (y < floor) {
        // the cloth lies on the ground: flat, and a little spread
        const s = 1 + Math.min(0.12, (floor - y) * 0.9)
        x *= s
        z *= s
        y = floor + (y - floor) * 0.02
      }
      pos[i] = T.cx + x
      pos[i + 1] = y
      pos[i + 2] = T.cz + z
      if (creases && aux[a4 + 3] < 1.5) aux[a4 + 3] = c * 0.95 // how deep in a bend
    }
  }

  // ---- each frame ----
  const RND = [[0, 0.05], [0.6, 0.11], [1, 0.14], [1.5, 0.17], [2, 0.21], [2.4, 0.17], [2.8, 0.09], [3, 0.05]] // how round the body's line is, by place
  const shoulder = [0, 1].map(() => ({ I: new THREE.Vector3(), S: new THREE.Vector3(), M: new THREE.Vector3() }))
  const nk = { N: new THREE.Vector3(), T: new THREE.Vector3(0, 1, 0), B: new THREE.Vector3(0, 0, 1) }
  const off = (P) => { const { s, P: A, D, dim } = body; let k = 0; while (k < body.n - 2 && P > s[k + 1]) k++; const i = k * dim, t = P - s[k]; return Math.hypot(A[i + 1] + D[i + 1] * t - T.cy, A[i + 2] + D[i + 2] * t - T.cz) }

  function drawRobe(j, p) {
    const ha = p.hemAt
    const mid = (a, b, c) => (a[c] + b[c]) / 2, dif = (a, b, c) => (b[c] - a[c]) / 2
    body.start()
    const lift = 0.016
    const hR = tmpA.copy(j.ankleR).addScaledVector(j.feet.R.shin, lift).lerp(j.kneeR, 1 - ha), hL = tmpB.copy(j.ankleL).addScaledVector(j.feet.L.shin, lift).lerp(j.kneeL, 1 - ha)
    // the body's line in the plane it bends in, how far each leg is from it, and how far aside the two of them go: a ring is
    // always across the body, whichever way the shins lie (the tawarruk)
    const push = (a, b, up = 0) => body.add(0, mid(a, b, 'y') - up, mid(a, b, 'z'), dif(a, b, 'x'), dif(a, b, 'y'), dif(a, b, 'z'), mid(a, b, 'x'), up)
    // a shin along the ground: its line is taken from a little below, so the bend at the knee always turns upward and is round
    const ky = mid(j.kneeR, j.kneeL, 'y'), hy = mid(hR, hL, 'y'), hz = mid(hR, hL, 'z') - mid(j.kneeR, j.kneeL, 'z')
    push(hR, hL, (hy - ky + 0.1) * sstep(0.35, 0.9, Math.abs(hz) / Math.hypot(hz, hy - ky)))
    push(j.kneeR, j.kneeL)
    push(j.hipR, j.hipL)
    const sx = dif(j.hipR, j.hipL, 'x'), sy = dif(j.hipR, j.hipL, 'y'), sz = dif(j.hipR, j.hipL, 'z')
    for (const t of [0.25, 0.5, 0.75, 1]) {
      const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t
      body.add(0, a * j.pelvis.y + b * j.mid.y + c * j.neck.y, a * j.pelvis.z + b * j.mid.z + c * j.neck.z, sx, sy, sz, a * j.pelvis.x + b * j.mid.x + c * j.neck.x, 0)
    }
    const sk = body.s[1], sh = body.s[2], sn = body.s[body.n - 1]
    const sOf = (q) => (q <= 1 ? q * sk : q <= 2 ? sk + (q - 1) * (sh - sk) : sh + (q - 2) * (sn - sh))
    // how far the knees are folded: a tighter cloth over them
    const fold = clamp((1 - (body.D[1] * body.D[9] + body.D[2] * body.D[10])) / 1.8, 0, 1)
    const seat = p.stool ?? 0, split = p.split ?? 0
    const br = j.breathe || 0
    ROWS.forEach(([q, inset, along], r) => {
      const s = sOf(q)
      const o = body.at(s, read(RND, q, 1))
      frame(o, 8, 1, 0, 0)
      const sepX = o[3], sepY = o[4], sepZ = o[5]
      T.shift = off(s)
      T.cx = o[6]
      T.cy += o[7]
      if (along) (T.cx += T.tx * along), (T.cy += T.ty * along), (T.cz += T.tz * along)
      const flat = 1 - Math.abs(T.ty), legs = 1 - sstep(1.7, 2.2, q), shin = 1 - sstep(0.85, 1.2, q)
      let W = read(THOBE, q, 1), Fd = read(THOBE, q, 2), Bd = read(THOBE, q, 3)
      const near = 1 - 0.22 * fold * (1 - sstep(0.12, 0.5, Math.abs(q - 1)))
      // round the two legs: each side of the ring goes with its own leg
      T.px = sepX * legs * inset; T.py = sepY * legs * inset; T.pz = sepZ * legs * inset
      W = (W - 0.095 * legs) * (1 - 0.1 * flat * legs)
      // seated to wash the feet, the cloth is gathered in between the arm and the shin; in the tawarruk, close round the shins
      W -= legs * (0.056 * seat * (1 - sstep(1, 1.6, q)) + 0.02 * seat + 0.05 * split * (1 - sstep(0.2, 0.9, q)))
      Fd = Fd * (1 - lerp(0.06, 0.2, shin) * flat * legs) * near
      Bd = Bd * (1 - lerp(0.12, 0.36, shin) * flat * legs) * (1 - 0.42 * flat * (1 - sstep(0.05, 0.5, q)) * (1 - seat)) // its end lies on the shin
      // leaning forward, the cloth hangs a little from the chest and the belly
      Fd += 0.03 * sstep(0.35, 1, flat) * sstep(2, 2.2, q) * (1 - sstep(2.55, 2.85, q)) * (T.by < 0 ? 1 : 0)
      const k = 1 + br * (q > 2.5 ? 1 : 0.3)
      if (ihram) (W *= 0.955), (Fd *= 0.95), (Bd *= 0.95)
      const deep = 0.034 * (1 - sstep(0, 1.9, q)) * (1 - 0.65 * flat) * (1 - 0.85 * fold)
      const wave = deep > 0.001 ? (a) => deep * (0.62 * Math.sin(TAU * (5 * a + 0.12)) + 0.45 * Math.sin(TAU * (8 * a + 0.37))) : null
      ring(cloth, robe, r, W * inset * k, Fd * inset * k, Bd * inset * k, wave, 0.004, true)
      if (r === ROWS.length - 1) {
        // the neck's root, where the sleeves and the neck begin
        const o2 = body.at(sn, 0.05)
        frame(o2, 8, 1, 0, 0)
        T.cx = o2[6]
        nk.N.set(T.cx, T.cy, T.cz)
        nk.T.set(T.tx, T.ty, T.tz)
        nk.B.set(T.bx, T.by, T.bz)
      }
    })
    T.px = T.py = T.pz = 0
    cloth.normals(robe)
  }

  const oRows = Array.from({ length: SLEEVE_ROWS.length }, () => new Float64Array(9))
  function drawSleeve(n, h, roll) {
    const g = sleeves[n], side = n ? 1 : -1, { S, E, W } = h, sh = shoulder[n]
    sh.I.copy(nk.N).addScaledVector(nk.T, -0.056)
    sh.I.x += side * 0.042
    sh.S.copy(S).addScaledVector(nk.T, -0.027)
    sh.S.x -= side * 0.009
    sh.M.copy(sh.S).lerp(E, 0.5)
    arm.start().add(sh.I.x, sh.I.y, sh.I.z).add(sh.S.x, sh.S.y, sh.S.z).add(E.x, E.y, E.z).add(W.x, W.y, W.z)
    const s1 = arm.s[1], s3 = arm.s[3]
    const upTo = lerp(1 - 0.02, ihram ? 0.5 : 0.33, ihram ? 1 : roll) // where the sleeve ends, as a part of the arm
    const end = s1 + (s3 - s1) * upTo
    const bendAt = arm.s[2]
    // the bend's own plane, from the elbow outward both ways
    tmpA.copy(W).sub(S).normalize()
    tmpB.copy(h.pole).cross(tmpA)
    if (tmpB.lengthSq() < 1e-6) tmpB.set(1, 0, 0)
    tmpB.normalize()
    let near = 0, best = 9
    const N = SLEEVE_ROWS.length
    for (let r = 0; r < N; r++) {
      const s = lerp(0, end, SLEEVE_ROWS[r])
      const v = (s - s1) / (s3 - s1)
      const H = v < 0.3 ? lerp(0.1, 0.115, clamp(v / 0.3, 0, 1)) : v > 0.78 ? lerp(0.115, 0.04, clamp((v - 0.78) / 0.2, 0, 1)) : 0.115
      oRows[r].set(arm.at(s, H))
      if (Math.abs(s - bendAt) < best) (best = Math.abs(s - bendAt)), (near = r)
    }
    const write = (r, inset, along, row) => {
      const o = oRows[r]
      frame(o, 3, f0.x, f0.y, f0.z)
      f0.set(T.nx, T.ny, T.nz)
      const s = lerp(0, end, SLEEVE_ROWS[r]), v = (s - s1) / (s3 - s1)
      T.shift = 0
      const flat = 1 - Math.abs(T.ty)
      let R = read(SLEEVE, v, 1)
      // rolled up, the cloth gathered in a turn at its end
      if (roll > 0.001) R += roll * (-0.007 * sstep(upTo - 0.25, upTo, v) + 0.0062 * Math.exp(-(((v - upTo + 0.026) / 0.02) ** 2)))
      if (ihram) R += 0.02 * sstep(0.05, upTo, v)
      if (along) (T.cx += T.tx * along), (T.cy += T.ty * along), (T.cz += T.tz * along)
      T.cy -= 0.006 * flat * sstep(0.1, 0.5, v)
      ring(cloth, g, row, R * inset, R * inset, R * inset, null, 0.004, true)
      // what hangs under a level arm
      if (flat > 0.02) {
        const { pos } = cloth, sag = 1 + 0.26 * flat * sstep(0.05, 0.4, v)
        for (let k = 0, i = (g.off + row * g.w) * 3 + 1; k <= g.cols; k++, i += 3) if (pos[i] < T.cy) pos[i] = Math.max(0.004, T.cy + (pos[i] - T.cy) * sag)
      }
      for (let k = 0, i = (g.off + row * g.w) * 4; k <= g.cols; k++, i += 4) cloth.aux[i + 1] = clamp(v / upTo, -0.4, 1)
    }
    f0.copy(tmpB)
    for (let r = near; r < N; r++) write(r, 1, 0, r)
    const last = f1.copy(f0)
    f0.copy(tmpB)
    for (let r = near - 1; r >= 0; r--) write(r, 1, 0, r)
    // the cuff's rim and its inside
    ;[[0.95, 0.0025, 0], [0.88, -0.004, 2], [0.8, -0.022, 2], [0.4, -0.03, 2], [0.05, -0.03, 2]].forEach(([inset, along, inside], i) => {
      f0.copy(last)
      write(N - 1, inset, along, N + i)
      for (let k = 0, a = (g.off + (N + i) * g.w) * 4; k <= g.cols; k++, a += 4) cloth.aux[a + 3] = inside
    })
    cloth.normals(g)
  }

  // in ihram: the sheet over both shoulders and what is under them, its lower edge at the elbows on the sides and over the
  // waist before and behind; the forearms come out under it
  function drawSheet(hands) {
    const { N, T: t, B: b } = nk, { pos, aux } = cloth, g = sheet, last = g.rows - 5 // then its edge, turned in and shut
    const side = [hands.R, hands.L].map(({ S, E }, n) => {
      const down = (P) => (N.x - P.x) * t.x + (N.y - P.y) * t.y + (N.z - P.z) * t.z
      const fwd = (P) => (P.x - N.x) * b.x + (P.y - N.y) * b.y + (P.z - N.z) * b.z
      shoulder[n].S.copy(S)
      return { h0: down(S), h1: down(E), x0: Math.abs(S.x - N.x), x1: Math.abs(E.x - N.x), z0: fwd(S), z1: fwd(E) }
    })
    for (let r = 0; r < g.rows; r++) {
      const w = Math.min(1, r / last), over = r - last
      for (let k = 0; k <= g.cols; k++) {
        const a = (k / g.cols) * TAU, ca = Math.cos(a), sa = Math.sin(a), s = side[ca < 0 ? 0 : 1]
        const front = Math.abs(sa) ** 1.5
        const low = lerp(0.335, sa > 0 ? 0.6 : 0.57, front) + 0.03 * ca * sa
        const h = low * w ** 1.15, q = 3 - h / 0.5
        const m = sstep(-0.15, 1.15, (h - s.h0) / Math.max(0.02, s.h1 - s.h0))
        const slope = 0.062 + h * 2.05, armW = lerp(s.x0, s.x1, m) + 0.06
        const under = sstep(-0.05, 0.19, h - s.h1)
        const W = lerp(-Math.log(Math.exp(-46 * slope) + Math.exp(-46 * armW)) / 46, 0.196, under)
        const D = read(THOBE, q, sa > 0 ? 2 : 3) + 0.016 * sstep(0, 0.08, h)
        const wave = 1 + 0.03 * w * w * Math.sin(TAU * ((7 * k) / g.cols + 0.2)) + 0.02 * w * w * Math.sin(TAU * ((11 * k) / g.cols + 0.6))
        const inset = over === 1 ? 0.965 : over === 2 ? 0.94 : over === 3 ? 0.9 : over === 4 ? 0.05 : 1
        const x = W * Math.sign(ca) * Math.abs(ca) ** 0.92 * wave * inset
        const z = D * Math.sign(sa) * Math.abs(sa) ** 0.9 * wave * inset + lerp(s.z0, s.z1, m) * (1 - under) * ca * ca * sstep(0.02, 0.12, h)
        const y = -h + (over === 2 ? 0.006 : over === 3 ? 0.05 : over === 4 ? 0.09 : 0)
        const i = (g.off + r * g.w + k) * 3, e = (g.off + r * g.w + k) * 4
        pos[i] = N.x + x + b.x * z + t.x * y
        pos[i + 1] = N.y + b.y * z + t.y * y
        pos[i + 2] = N.z + b.z * z + t.z * y
        aux[e + 1] = q
        aux[e + 2] = KIND.sheet + 0.4 * sstep(0.965, 1, w) // up to its edge
        aux[e + 3] = over >= 2 ? 2 : x
      }
    }
    cloth.normals(g)
  }

  // where a sleeve leaves the body: one normal for the two, so no shade marks it
  const YOKE = 0.05
  function joinShoulders() {
    const { pos, nor } = cloth
    const armN = (n, x, y, z) => {
      const { I, S, M } = shoulder[n]
      let bd = 9
      for (const [a, b] of [[I, S], [S, M]]) {
        const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z
        const t = clamp(((x - a.x) * ux + (y - a.y) * uy + (z - a.z) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1)
        const dx = x - a.x - ux * t, dy = y - a.y - uy * t, dz = z - a.z - uz * t, d = Math.hypot(dx, dy, dz)
        if (d < bd) (bd = d), (O.x = dx / d), (O.y = dy / d), (O.z = dz / d)
      }
      return bd - 0.061
    }
    const bodyN = (x, y, z) => {
      const { N, T: t, B: b } = nk
      const dx = x - N.x, dy = y - N.y, dz = z - N.z, h = dx * t.x + dy * t.y + dz * t.z
      const q = 3 + h / 0.5, v = dx * b.x + dy * b.y + dz * b.z, c = v > 0 ? 2 : 3
      const w = read(THOBE, q, 1), d = read(THOBE, q, c), w1 = (read(THOBE, q + 0.02, 1) - w) / 0.01, d1 = (read(THOBE, q + 0.02, c) - d) / 0.01
      const gx = dx / (w * w), gb = v / (d * d), gt = -((dx * dx * w1) / w ** 3 + (v * v * d1) / d ** 3)
      const l = Math.hypot(gx, gb, gt) || 1
      O.x = (gx + b.x * gb + t.x * gt) / l
      O.y = (b.y * gb + t.y * gt) / l
      O.z = (b.z * gb + t.z * gt) / l
      return (Math.hypot(dx / w, v / d) - 1) * Math.min(w, d)
    }
    const blend = (i, d) => {
      const e = 1 - clamp(d, 0, YOKE) / YOKE, m = 0.5 * e * e * (3 - 2 * e)
      if (m <= 0) return
      const x = lerp(nor[i], O.x, m), y = lerp(nor[i + 1], O.y, m), z = lerp(nor[i + 2], O.z, m), l = Math.hypot(x, y, z) || 1
      nor[i] = x / l
      nor[i + 1] = y / l
      nor[i + 2] = z / l
    }
    for (let r = 0; r < ROWS.length; r++) {
      const q = ROWS[r][0]
      if (q < 2.4 || q > 2.99) continue
      for (let k = 0, i = (robe.off + r * robe.w) * 3; k <= robe.cols; k++, i += 3) blend(i, armN(pos[i] > nk.N.x ? 1 : 0, pos[i], pos[i + 1], pos[i + 2]))
    }
    for (const g of sleeves)
      for (let r = 0; r < SLEEVE_ROWS.length; r++) {
        if (cloth.aux[(g.off + r * g.w) * 4 + 1] > 0.34) break
        for (let k = 0, i = (g.off + r * g.w) * 3; k <= g.cols; k++, i += 3) blend(i, bodyN(pos[i], pos[i + 1], pos[i + 2]))
      }
  }

  // ---- what is bare: the neck, the forearms, the hands, the feet ----
  const O = { x: 0, y: 0, z: 0 }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), f0 = new THREE.Vector3(), f1 = new THREE.Vector3()
  const straight = () => (T.kx = T.ky = T.kz = T.shift = 0) // the next ring is of a line that does not bend
  /** a round-ended tube along `small`: rows from s0 to s1, radius(t), its last rows closing over the end */
  function tubeOf(g, s0, s1, H, nx, ny, nz, size, tip = 0, floor = -9, shut = false) {
    const N = g.rows, C = tip ? 4 : 0
    f0.set(nx, ny, nz)
    for (let r = 0; r < N; r++) {
      const c = r - (N - 1 - C), over = c > 0 ? c / C : 0
      const t = c > 0 ? 1 : r / (N - 1 - C)
      const o = small.at(lerp(s0, s1, t), H)
      frame(o, 3, f0.x, f0.y, f0.z)
      f0.set(T.nx, T.ny, T.nz)
      T.shift = 0
      const e = shut && !r ? 0.05 : Math.sqrt(Math.max(0.0004, 1 - over * over))
      if (over) (T.cx += T.tx * tip * over), (T.cy += T.ty * tip * over), (T.cz += T.tz * tip * over), straight()
      const [W, F, B] = size(t)
      ring(skin, g, r, W * e, F * e, B * e, null, floor)
    }
    skin.normals(g)
  }
  function drawHand(n, h, bare) {
    const g = arms[n], { S, E, W, d, sTh } = h
    // the arm, bare from under the sleeve, bent round into the hand; under a whole sleeve its last part alone
    const top = ihram ? S : shoulder[n].S // from where its sleeve comes, so it stays inside it
    small.start().add(top.x, top.y, top.z).add(E.x, E.y, E.z).add(W.x, W.y, W.z).add(W.x + d.x * 0.05, W.y + d.y * 0.05, W.z + d.z * 0.05)
    tmpA.copy(W).sub(S).normalize()
    tmpB.copy(h.pole).cross(tmpA).normalize()
    const s1 = small.s[1], s2 = small.s[2], from = s1 * 0.42
    const on = bare ? 0 : (s2 - 0.06 - from) / (s2 + 0.022 - from)
    tubeOf(g, bare ? from : s2 - 0.06, s2 + 0.022, bare ? 0.07 : 0.05, tmpB.x, tmpB.y, tmpB.z, (t) => { const r = read(ARM, lerp(on, 1, t), 1); return [r, r, r] })
    // the palm, from before the wrist to the knuckles
    const along = (m) => small.add(W.x + d.x * m - h.n.x * 0.002, W.y + d.y * m - h.n.y * 0.002, W.z + d.z * m - h.n.z * 0.002)
    const palm = (m) => [read(PALM, m, 1), read(PALM, m, 2), read(PALM, m, 2)]
    small.start()
    if (wipes) {
      // from the knuckles back, its end round at the wrist, where a hand so bent is seen from behind
      along(0.112)
      along(-0.02)
      tubeOf(palms[n], 0.004, 0.112, 0.004, sTh.x, sTh.y, sTh.z, (t) => palm(lerp(0.108, 0, t)), 0.022)
    } else {
      along(-0.02)
      along(0.112)
      tubeOf(palms[n], 0, 0.128, 0.004, sTh.x, sTh.y, sTh.z, (t) => palm(lerp(-0.02, 0.108, t)))
    }
    const R = [[0.0091, 0.0066], [0.0092, 0.0067], [0.0089, 0.0064], [0.0081, 0.0058], [0.0122, 0.0084]]
    h.fingers.concat([h.thumb]).forEach((pts, i) => {
      small.start()
      const thumb = i === 4
      if (thumb) small.add(lerp(W.x, pts[0].x, 0.4), lerp(W.y, pts[0].y, 0.4), lerp(W.z, pts[0].z, 0.4))
      else small.add(pts[0].x - d.x * 0.02, pts[0].y - d.y * 0.02, pts[0].z - d.z * 0.02)
      for (const P of pts) small.add(P.x, P.y, P.z)
      tubeOf(digits[n][i], 0, small.s[small.n - 1] - 0.002, 0.013, h.n.x, h.n.y, h.n.z, (t) => { const r = lerp(R[i][0], R[i][1], t); return [r, r, r] }, R[i][1], -9, true)
    })
  }
  function drawFoot(n, fr, bare) {
    const g = feetG[n], { A, B, f, s, u, heel } = fr
    const mx = A.x + f.x * 0.085 - u.x * 0.03, my = A.y + f.y * 0.085 - u.y * 0.03, mz = A.z + f.z * 0.085 - u.z * 0.03
    const N = g.body.rows
    for (let r = 0; r < N; r++) {
      const c = r < 5 ? 1 - r / 5 : 0, over = r > N - 4 ? (r - N + 4) / 3 : 0, t = r < 5 ? 0 : Math.min(1, (r - 5) / (N - 9)), e = Math.sqrt(Math.max(0.001, 1 - c * c - over * over))
      const a = (1 - t) * (1 - t), b = 2 * t * (1 - t), k = t * t, up = read(FOOT, t, 3)
      const o = O9
      o[0] = a * heel.x + b * mx + k * B.x + u.x * up; o[1] = a * heel.y + b * my + k * B.y + u.y * up; o[2] = a * heel.z + b * mz + k * B.z + u.z * up
      o[3] = (1 - t) * (mx - heel.x) + t * (B.x - mx); o[4] = (1 - t) * (my - heel.y) + t * (B.y - my); o[5] = (1 - t) * (mz - heel.z) + t * (B.z - mz)
      frame(o, 3, s.x, s.y, s.z)
      straight()
      if (over) (T.cx += T.tx * 0.014 * over), (T.cy += T.ty * 0.014 * over), (T.cz += T.tz * 0.014 * over)
      if (c) (T.cx -= T.tx * 0.03 * c), (T.cy -= T.ty * 0.03 * c), (T.cz -= T.tz * 0.03 * c)
      const W = read(FOOT, t, 1) * e, H = read(FOOT, t, 2) * e
      ring(skin, g.body, r, W, H, H, null, 0.0015)
    }
    skin.normals(g.body)
    const sh = fr.shin ?? u
    small.start().add(A.x + sh.x * bare, A.y + sh.y * bare, A.z + sh.z * bare).add(A.x, A.y, A.z).add(A.x - u.x * 0.045 - f.x * 0.004, A.y - u.y * 0.045 - f.y * 0.004, A.z - u.z * 0.045 - f.z * 0.004)
    tubeOf(g.shin, 0, small.s[2], 0.03, s.x, s.y, s.z, (t) => { const r = lerp(0.052, 0.0335, 1 - sstep(0.06, 0.27, bare * (1 - t))); return [r * 0.95, r * 1.06, r * 1.06] }, 0, 0.0015)
    fr.tips.forEach((P, i) => {
      const b = fr.bases[i], r = fr.radii[i] / 0.86
      small.start().add(b.x - f.x * 0.014, b.y - f.y * 0.014, b.z - f.z * 0.014).add(b.x, b.y, b.z).add(P.x, P.y, P.z)
      tubeOf(g.toes[i], 0, small.s[2] - r * 0.25, 0.01, s.x, s.y, s.z, (t) => { const w = r * (1.02 - 0.1 * Math.sin(Math.PI * clamp((t - 0.25) / 0.6, 0, 1))); return [w, w * 0.92, w * 0.92] }, r * 0.8, 0.0012, true)
    })
  }
  const O9 = new Float64Array(9)

  const seg = (i, a, b, ra, rb = ra) => { U.uA.value[i].set(a.x, a.y, a.z, ra); U.uB.value[i].set(b.x, b.y, b.z, rb) }
  /** the companion's frame, as it solved it: its joints, its hands { S, E, W, pole, d, n, sTh, fingers, thumb } and its feet */
  function update(j, p, hands, feet) {
    drawRobe(j, p)
    const roll = clamp(p.roll ?? 0, 0, 1)
    ;[hands.R, hands.L].forEach((h, n) => {
      if (!ihram) drawSleeve(n, h, roll)
      drawHand(n, h, ihram || roll > 0.001)
    })
    if (ihram) drawSheet(hands)
    else joinShoulders()
    ;[['R', 0], ['L', 1]].forEach(([k, n]) => drawFoot(n, { ...feet[k], shin: j.feet[k].shin }, lerp(clamp((1 - p.hemAt) * 0.42 + 0.07, 0.07, 0.27), 0.27, clamp(p.split ?? 0, 0, 1))))
    // the neck, from inside the collar into the head
    const N = nk.N, t = nk.T
    small.start().add(N.x - t.x * 0.07, N.y - t.y * 0.07, N.z - t.z * 0.07).add(N.x + t.x * 0.012, N.y + t.y * 0.012, N.z + t.z * 0.012)
    tmpA.set(0, -0.035, -0.012).applyQuaternion(j.headQ).add(j.head)
    small.add(tmpA.x, tmpA.y, tmpA.z)
    // narrower at its root, clear of the collar however the head is bent
    tubeOf(neck, 0, small.s[2], 0.05, 1, 0, 0, (k) => { const r = lerp(0.052, 0.0545, k); return [r, r, r] })
    headG.position.copy(j.head)
    headG.quaternion.copy(j.headQ)
    // what stands before what: a soft shade where one part is close over another
    const Rh = hands.R, Lh = hands.L
    seg(0, j.pelvis, tmpA.copy(j.pelvis).lerp(j.sh, 0.5), 0.115)
    seg(1, tmpA, j.sh, 0.115, 0.1)
    const rolled = ihram ? 1 : roll, elbow = lerp(0.0565, 0.04, rolled), wrist = lerp(0.051, 0.027, rolled) // the sleeve, or the arm itself
    seg(2, shoulder[0].S, Rh.E, 0.0595, elbow)
    seg(3, Rh.E, Rh.W, elbow, wrist)
    seg(4, shoulder[1].S, Lh.E, 0.0595, elbow)
    seg(5, Lh.E, Lh.W, elbow, wrist)
    seg(6, tmpA.set(0, -0.05, 0).applyQuaternion(j.headQ).add(j.head), j.head, 0.075, 0.09)
    seg(7, tmpA.copy(j.kneeR).add(j.kneeL).multiplyScalar(0.5), j.pelvis, 0.11)
    at.set((j.pelvis.x + j.head.x) / 2, (j.head.y + j.ballR.y) / 2, (j.pelvis.z + j.head.z) / 2)
    cloth.done()
    cloth.aAux.needsUpdate = true
    skin.done()
  }

  /** the low seat of the wudu in the same hand, a block of the court's marble with its slab, in place of the companion's box:
   *  its height and its place stay the companion's */
  function seat(mesh) {
    const S = new Sheets(), R = [[0.001, -0.5, 0], [0.86, -0.5, 0], [0.86, -0.46, 0.05], [0.86, 0, 0.5], [0.86, 0.27, 0.78], [0.985, 0.29, 0.82], [1, 0.32, 0.84], [1, 0.46, 0.97], [0.985, 0.49, 1], [0.93, 0.5, 1], [0.6, 0.5, 1], [0.001, 0.5, 1]]
    const g = S.grid(R.length, 40, KIND.stone)
    S.build()
    R.forEach(([m, y, q], r) => {
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * TAU, c = Math.cos(a), n = Math.sin(a)
        put(S, g, r, k, 0.18 * m * Math.sign(c) * Math.abs(c) ** 0.3, y, 0.15 * m * Math.sign(n) * Math.abs(n) ** 0.3)
        S.aux[(g.off + r * g.w + k) * 4 + 1] = q
      }
    })
    S.normals(g)
    mesh.geometry.dispose()
    mesh.geometry = S.geometry
    mesh.material = clothM
    mesh.onBeforeRender = washFor(clothM)
    outline(S.geometry, mesh)
    shadeM.forEach((sm, i) => {
      const m2 = new THREE.Mesh(S.shadow, sm)
      m2.renderOrder = 2 + i
      m2.onBeforeRender = washFor(sm)
      mesh.add(m2)
    })
  }

  /** what is drawn over him in a close-up (its dots, its arrow) keeps his line and his shadow off itself */
  function mark(materials) {
    for (const m of materials) Object.assign(m, { stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp })
  }

  return {
    update,
    mark,
    seat,
    /** the uncovered head's hair as a hand passes over it: half its size across, up, forward and back from the head's centre,
     *  and how much narrower the head is down to its nape */
    hair: { x: HEAD.x * 1.025, y: HEAD.y * 1.043, front: HEAD.z * 1.013, back: HEAD.back * 1.056, nape: 0.24 },
    look: U,
    /** the light, from the painting it stands in */
    light(dir, lit) {
      U.uKey.value.set(dir[0], dir[1], dir[2]).normalize()
      if (lit) U.uLit.value.set(lit[0], lit[1], lit[2]).normalize()
    },
    /** some of the robe's points: what the see-through view is framed to */
    points() {
      const out = []
      for (let i = robe.off * 3; i < (robe.off + robe.rows * robe.w) * 3; i += 9) out.push(new THREE.Vector3(cloth.pos[i], cloth.pos[i + 1], cloth.pos[i + 2]))
      return out
    },
    dispose() {
      for (const S of [cloth, skin, headS, capS]) (S.geometry?.dispose(), S.shadow?.dispose())
      for (const m of [clothM, headM, ...lineM, ...shadeM]) m.dispose()
    },
  }
}
