// A word-level difference between two texts (add-on 0072-add160 §ب2): where a riwaya's words differ from Hafs's, both
// from the King Fahd Complex's own files, computed and never written by hand. Myers's O((N+M)·D) shortest edit script
// (E. W. Myers, «An O(ND) Difference Algorithm and Its Variations», 1986), keeping only the d-paths' frontiers, so the
// memory is O(D²). Words are compared exactly, code point for code point.
//
//   import { diffWords } from './word-diff.mjs'
//   diffWords(['a', 'b', 'c'], ['a', 'x', 'c'])   // [[1, 2, 1, 2]]: a's words 1…2 (end excluded) became b's 1…2

/** The changed spans, in order: [aFrom, aTo, bFrom, bTo] (ends excluded); a span with aFrom = aTo is an insertion in
 *  b, one with bFrom = bTo a deletion from a. Between two spans the words are equal. */
export function diffWords(a, b) {
  const n = a.length
  const m = b.length
  const max = n + m
  const off = max + 1
  const v = new Int32Array(2 * max + 3)
  const trace = []
  let found = -1
  for (let d = 0; d <= max && found < 0; d++) {
    trace.push(v.slice(off - d - 1, off + d + 2))
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1
      let y = x - k
      while (x < n && y < m && a[x] === b[y]) {
        x++
        y++
      }
      v[off + k] = x
      if (x >= n && y >= m) {
        found = d
        break
      }
    }
  }
  // Walk back from (n, m): each step of d is one deletion or insertion, the diagonal before it equal words.
  const edits = [] // [x, y, 'del' | 'ins'] from the end
  let x = n
  let y = m
  for (let d = found; d > 0; d--) {
    const t = trace[d] // v before step d, indices k = -d-1 … d+1 at t[k + d + 1]
    const at = (k) => t[k + d + 1]
    const k = x - y
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1))
    const pk = down ? k + 1 : k - 1
    const px = at(pk)
    const py = px - pk
    // the snake from the end of the edit back to (x, y)
    const sx = down ? px : px + 1
    const sy = sx - k
    x = sx
    y = sy
    edits.push(down ? [px, py, 'ins'] : [px, py, 'del'])
    x = px
    y = py
  }
  edits.reverse()
  // Group adjacent edits into spans.
  const spans = []
  for (const [ex, ey, op] of edits) {
    const last = spans.at(-1)
    if (last && last[1] === ex && last[3] === ey) {
      if (op === 'del') last[1]++
      else last[3]++
    } else spans.push(op === 'del' ? [ex, ex + 1, ey, ey] : [ex, ex, ey, ey + 1])
  }
  return spans
}

/** b, rebuilt from a and the spans (a check: it must equal b). */
export function applySpans(a, b, spans) {
  const out = []
  let i = 0
  for (const [af, at, bf, bt] of spans) {
    out.push(...a.slice(i, af), ...b.slice(bf, bt))
    i = at
  }
  out.push(...a.slice(i))
  return out
}

// The two levels of the comparison (add-on 0072-add160 §ب2). The Complex's riwaya files mark their vowels and signs in
// different conventions (Warsh and Qalun write the sukun as U+0652 where Hafs writes U+06E1, the hamzat al-wasl as an
// alef with its own mark, the final ya as U+06D2, the 2.0 files the open tanween with other code points), so a word
// compared code point for code point differs in most words of some riwayat although its reading does not.
//  - 'letters' (the default): what is spoken as a letter: the Arabic letters, the hamza (ء, أ, إ, ؤ, ئ and the hamza
//    marks above and below), and the small letters the Complex writes over a word as letters (the dagger alif and
//    every alef form as ا; the small waw as و; the small ya as ي; the small high nun as ن; the small high sin kept as
//    itself); the final ya forms as ي. Not compared: the short vowels, the tanween, the shadda, the sukun, the madd sign,
//    the pause signs and the other marks of ḍabṭ, whose conventions differ between the files.
//  - 'exact': every code point as it is in the two files.
const AS = {
  'ٱ': 'ا', 'آ': 'ا', 'ٰ': 'ا', 'ى': 'ي', 'ۑ': 'ي', 'ے': 'ي', 'ۥ': 'و', 'ۦ': 'ي', 'ۧ': 'ي', 'ۨ': 'ن',
}
for (let c = 0x0870; c <= 0x0882; c++) AS[String.fromCodePoint(c)] = 'ا' // the alef forms with attached marks (Arabic Extended-B)
/** A letter kept by 'letters' as it is: the letters, the hamza marks, the dotless ba and the small high sin. */
const KEEP = /[ء-غف-ئٕٮۜ]/
/** A word at the 'letters' level; then in Unicode's composed form (ي with the hamza mark above is ئ). */
export const lettersOf = (w) => [...w].map((c) => AS[c] ?? c).filter((c) => KEEP.test(c)).join('').normalize('NFC')
export const LEVELS = ['letters', 'exact']
const at = (level) => (level === 'exact' ? (w) => w : lettersOf)

/** A sura's words, in order: its ayat's words (the quarter mark «۞» is a flag, not a word). */
export const suraWords = (s) => s.ayat.flatMap((a) => a.words)

/** The changed spans of each sura of a riwaya against Hafs at a level, as one flat array per sura (four numbers a
 *  span, word indices in each sura's words). */
export function diffMushaf(hafs, riwaya, level) {
  const f = at(level)
  return hafs.suras.map((h, i) => {
    const a = suraWords(h).map(f)
    const b = suraWords(riwaya.suras[i]).map(f)
    // At 'letters', a span whose letters are the same on both sides is not a difference: a word split in two, or a
    // sign standing as a word (a quarter mark «۞» inside an ayah).
    const spans = diffWords(a, b).filter(([af, at, bf, bt]) => level !== 'letters' || a.slice(af, at).join('') !== b.slice(bf, bt).join(''))
    return spans.flat()
  })
}
