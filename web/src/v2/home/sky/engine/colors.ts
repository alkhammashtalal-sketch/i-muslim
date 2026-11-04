// «سماء» improvement 10: a star's true colour from its B−V index. B−V → effective temperature by Ballesteros (2012,
// EPL 97 34008: T = 4600 (1/(0.92 B−V + 1.7) + 1/(0.92 B−V + 0.62)), the mapping NASA SVS's «Deep Star Maps» use), then
// the black body of that temperature (Planck) seen through the CIE 1931 2° observer (Wyman, Sloan and Shirley's
// multi-lobe fit, JCGT 2013) → XYZ → linear sRGB (D65), scaled so the brightest channel is 1, then sRGB's gamma.

export const teffOf = (bv: number) => 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))

const g = (x: number, mu: number, s1: number, s2: number) => {
  const t = (x - mu) / (x < mu ? s1 : s2)
  return Math.exp(-0.5 * t * t)
}
const cieX = (l: number) => 1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2)
const cieY = (l: number) => 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1)
const cieZ = (l: number) => 1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8)
const planck = (lnm: number, T: number) => {
  const l = lnm * 1e-9
  return 1 / (l ** 5 * (Math.exp(1.4387769e-2 / (l * T)) - 1))
}
const gamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

/** The black body's colour at temperature T (kelvin), sRGB 0–255, its brightest channel at 255. */
export function blackbodyRgb(T: number): [number, number, number] {
  let X = 0, Y = 0, Z = 0
  for (let l = 380; l <= 780; l += 5) {
    const p = planck(l, T)
    X += p * cieX(l); Y += p * cieY(l); Z += p * cieZ(l)
  }
  let r = 3.2406 * X - 1.5372 * Y - 0.4986 * Z
  let gg = -0.9689 * X + 1.8758 * Y + 0.0415 * Z
  let b = 0.0557 * X - 0.204 * Y + 1.057 * Z
  const m = Math.max(r, gg, b)
  r = Math.max(0, r / m); gg = Math.max(0, gg / m); b = Math.max(0, b / m)
  return [Math.round(255 * gamma(r)), Math.round(255 * gamma(gg)), Math.round(255 * gamma(b))]
}

const LUT: [number, number, number][] = []
const BV0 = -0.4, BV1 = 2.0, N = 97
for (let k = 0; k < N; k++) LUT.push(blackbodyRgb(teffOf(BV0 + ((BV1 - BV0) * k) / (N - 1))))
/** A star's colour by its B−V (a star with no B−V takes 0.6, the Sun's neighbourhood). */
export function starRgb(bv: number | null): [number, number, number] {
  const x = Math.max(BV0, Math.min(BV1, bv ?? 0.6))
  return LUT[Math.round(((x - BV0) / (BV1 - BV0)) * (N - 1))]
}
