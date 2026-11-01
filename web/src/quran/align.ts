// The reading text's words (أ) laid on the King Fahd Complex's Uthmanic words of the same ayah (add66: a word touched in
// the ayah sheet, or held in the reading, opens that word's sheet, which shows the Complex's word). The two scripts
// split some words differently («يَا أَيُّهَا» in (أ) is «يَٰٓأَيُّهَا» in the Complex) and spell many differently
// («الْكِتَابُ» / «ٱلۡكِتَٰبُ»), so the words are matched by their letters with the vowels, the alifs and the hamzas
// left out, in order, one to one, two to one or one to two. Nothing is changed in either text: this only says which
// Complex word a reading word is. A reading word with no fitting partner gets none (its touch opens nothing).

const MARKS = /[\p{M}\p{Cf}ـ۞ۥۦ]/gu
const HAS_LETTER = /[ء-يٱ-ۓۺ-ۿ]/

/** A word's skeleton for matching: no marks, no alif or hamza in any form, and the letters that differ only in
 *  spelling convention made one. */
export function skeleton(w: string): string {
  return w
    .replace(MARKS, '')
    .replace(/[اآأإٱٲٳء]/g, '')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
}
export const hasLetter = (w: string) => HAS_LETTER.test(w)

function distance(a: string, b: string): number {
  if (a === b) return 0
  const m = a.length
  const n = b.length
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[n]
}
/** 0 for the same skeleton, up to 1 for nothing in common. */
const cost = (a: string, b: string) => distance(a, b) / Math.max(1, a.length, b.length)

/** For each token of the reading text (split at spaces), the index of its Complex word, or null (a waqf mark standing
 *  alone, «۞», or a word with no fitting partner). */
export function alignWords(reading: string[], complex: string[]): (number | null)[] {
  const ri = reading.map((w, i) => (hasLetter(w) ? i : -1)).filter((i) => i >= 0)
  const A = ri.map((i) => skeleton(reading[i]))
  const C = complex.map(skeleton)
  const n = A.length
  const m = C.length
  const INF = 1e9
  const best: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(INF))
  const from: [number, number][][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill([0, 0]))
  best[0][0] = 0
  // steps: one to one, two reading words to one Complex word, one reading word to two Complex words; a skipped word
  // costs most, so it is taken only when nothing fits
  const steps: [number, number, number][] = [
    [1, 1, 0],
    [2, 1, 0.15],
    [1, 2, 0.15],
    [1, 0, 1.5],
    [0, 1, 1.5],
  ]
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      if (best[i][j] >= INF) continue
      for (const [di, dj, extra] of steps) {
        const a = i + di
        const b = j + dj
        if (a > n || b > m) continue
        const c = di && dj ? cost(A.slice(i, a).join(''), C.slice(j, b).join('')) + extra : extra
        if (best[i][j] + c < best[a][b]) {
          best[a][b] = best[i][j] + c
          from[a][b] = [i, j]
        }
      }
    }
  const out: (number | null)[] = reading.map(() => null)
  for (let i = n, j = m; i > 0 || j > 0; ) {
    const [pi, pj] = from[i][j]
    const di = i - pi
    const dj = j - pj
    // a pair that is too far apart is no match: those words open nothing rather than the wrong word
    if (di && dj && cost(A.slice(pi, i).join(''), C.slice(pj, j).join('')) <= 0.5) for (let k = pi; k < i; k++) out[ri[k]] = pj
    i = pi
    j = pj
  }
  return out
}
