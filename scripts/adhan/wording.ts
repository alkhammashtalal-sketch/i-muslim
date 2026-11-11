// The adhan's wording, checked by machine instead of a person (add-on 0072-add163 §٣.5): a Whisper transcript of a
// recording (scripts/adhan/transcribe.py, saved in relay/w1/0072-review-queue/adhan-1.3/transcripts/) is read phrase
// by phrase and compared with the adhan of Bilal, the phrases and their counts:
//   الله أكبر ×4، أشهد أن لا إله إلا الله ×2، أشهد أن محمدًا رسول الله ×2، حي على الصلاة ×2، حي على الفلاح ×2،
//   [الفجر: الصلاة خير من النوم ×2]، الله أكبر ×2، لا إله إلا الله ×1.
// A file with an addition («حي على خير العمل», a third testimony) or a missing phrase is rejected; every Fajr file must
// carry «الصلاة خير من النوم». Whisper mis-hears: a long-drawn phrase may be written twice or one of a pair dropped, so
// a file whose phrases come in the right order with only a pair's count off is «borderline» (listed for the
// coordinator), never passed silently. Pure: worker/test/adhan-wording-0072.test.ts.

export type Label = 'T' | 'S1' | 'S2' | 'HS' | 'HF' | 'TW' | 'L' | 'X_KHAYR' | 'X_ALI'
export const LABEL_TEXT: Record<Label, string> = {
  T: 'الله أكبر',
  S1: 'أشهد أن لا إله إلا الله',
  S2: 'أشهد أن محمدًا رسول الله',
  HS: 'حي على الصلاة',
  HF: 'حي على الفلاح',
  TW: 'الصلاة خير من النوم',
  L: 'لا إله إلا الله',
  X_KHAYR: 'حي على خير العمل',
  X_ALI: 'أشهد أن عليًا ولي الله',
}
/** Additions that reject a file outright. */
export const FORBIDDEN: readonly Label[] = ['X_KHAYR', 'X_ALI']

const run = (l: Label, n: number): Label[] => Array(n).fill(l)
/** Bilal's adhan, phrase by phrase; Fajr with the tathwib after «حي على الفلاح». */
export const expected = (fajr: boolean): Label[] => [...run('T', 4), ...run('S1', 2), ...run('S2', 2), ...run('HS', 2), ...run('HF', 2), ...(fajr ? run('TW', 2) : []), ...run('T', 2), 'L']

/** Arabic as Whisper writes it, made comparable: no vowel marks, one alef, ة→ه, ى→ي, hamza seats dropped, no
 *  punctuation, and a letter drawn out («أكبااار») written once. */
export function normalize(s: string): string {
  return s
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/[^ء-ي\s]/g, ' ')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

const TEMPLATES: { label: Label; words: string[] }[] = (Object.keys(LABEL_TEXT) as Label[]).map((label) => ({ label, words: normalize(LABEL_TEXT[label]).split(' ') }))
// Spellings Whisper is known to give for the same words (not new phrases): «وأكبر», «محمد» without the alef.
TEMPLATES.push({ label: 'T', words: normalize('الله وأكبر').split(' ') })
TEMPLATES.push({ label: 'X_ALI', words: normalize('أشهد أن علي ولي الله').split(' ') })
TEMPLATES.push({ label: 'X_ALI', words: normalize('أشهد أن عليا حجة الله').split(' ') })

function lev(a: string, b: string): number {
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
const similarity = (a: string, b: string) => 1 - lev(a, b) / Math.max(a.length, b.length, 1)

/** The lowest similarity a run of words must reach to count as a phrase. */
export const THRESHOLD = 0.75

export type Word = { w: string; start?: number; end?: number }
/** `tie`: another phrase was as like the words (e.g. «حي على الفلاة»: one letter from «الفلاح» and one from «الصلاة»);
 *  the phrase the adhan's order expects there was taken, and the tie is reported. */
export type Phrase = { label: Label; text: string; score: number; start?: number; end?: number; tie?: Label[] }
export type Reading = { phrases: Phrase[]; noise: string[]; leading: string[]; trailing: string[] }

// The order the adhan's phrases come in, each with its count (Fajr's tathwib included; the four simply skip it).
const ORDER: Label[] = ['T', 'S1', 'S2', 'HS', 'HF', 'TW', 'T', 'L']
const COUNT = [4, 2, 2, 2, 2, 2, 2, 1]

/** The transcript's words read as phrases, left to right: at each word, the template (and window of its length ±1)
 *  most like the words there, if like enough; otherwise the word is noise. Between equally like phrases, the one the
 *  adhan's order expects next is taken (and the tie kept on the phrase); then the longer template. */
export function readPhrases(words: Word[]): Reading {
  const toks: Word[] = []
  for (const w of words) for (const t of normalize(w.w).split(' ').filter(Boolean)) toks.push({ w: t, start: w.start, end: w.end })
  const items: (Phrase | string)[] = []
  let i = 0
  let k = -1
  let r = 0
  const nextExpected = (): Label[] => {
    if (k < 0) return ['T']
    const out: Label[] = r < COUNT[k] ? [ORDER[k]] : []
    if (r >= COUNT[k] || k === 0) out.push(...ORDER.slice(k + 1, ORDER[k + 1] === 'TW' ? k + 3 : k + 2))
    return out
  }
  while (i < toks.length) {
    let best: { label: Label; n: number; score: number; len: number } | null = null
    const cands: { label: Label; n: number; score: number; len: number }[] = []
    for (const t of TEMPLATES) {
      const target = t.words.join(' ')
      for (const n of [t.words.length - 1, t.words.length, t.words.length + 1]) {
        if (n < 1 || i + n > toks.length) continue
        const s = similarity(
          toks
            .slice(i, i + n)
            .map((x) => x.w)
            .join(' '),
          target,
        )
        if (s >= THRESHOLD) cands.push({ label: t.label, n, score: s, len: t.words.length })
      }
    }
    const top = cands.length ? Math.max(...cands.map((c) => c.score)) : 0
    const tied = cands.filter((c) => c.score >= top - 1e-9)
    const want = nextExpected()
    tied.sort((a, b) => Number(want.includes(b.label)) - Number(want.includes(a.label)) || b.len - a.len)
    best = tied[0] ?? null
    if (best) {
      const span = toks.slice(i, i + best.n)
      const others = [...new Set(tied.map((c) => c.label).filter((l) => l !== best!.label))]
      items.push({ label: best.label, text: span.map((x) => x.w).join(' '), score: Math.round(best.score * 1000) / 1000, start: span[0].start, end: span[span.length - 1].end, ...(others.length ? { tie: others } : {}) })
      if (k >= 0 && ORDER[k] === best.label && r < 8) r++
      else {
        const at = ORDER.indexOf(best.label, k + 1)
        if (at >= 0) {
          k = at
          r = 1
        }
      }
      i += best.n
    } else {
      items.push(toks[i].w)
      i++
    }
  }
  // Words before the first phrase and after the last (an announcer, a du'a) are said apart, as they are cut, not judged.
  const first = items.findIndex((x) => typeof x !== 'string')
  const last = items.length - 1 - [...items].reverse().findIndex((x) => typeof x !== 'string')
  const words_ = (xs: (Phrase | string)[]) => xs.filter((x): x is string => typeof x === 'string')
  if (first < 0) return { phrases: [], noise: [], leading: words_(items), trailing: [] }
  const phrases = items.filter((x): x is Phrase => typeof x !== 'string')
  const leading = words_(items.slice(0, first))
  const noise = words_(items.slice(first, last + 1))
  const trailing = words_(items.slice(last + 1))
  return { phrases, noise, leading, trailing }
}

/** The labels with consecutive repeats folded: the order of the phrases, whatever their counts. */
export const fold = (ls: Label[]): Label[] => ls.filter((l, i) => i === 0 || ls[i - 1] !== l)

export type Diff = { op: 'missing' | 'extra' | 'changed'; at: number; expected?: Label; got?: Label }
/** The edits that make `got` the expected sequence (Levenshtein alignment over the labels). */
export function diffLabels(exp: Label[], got: Label[]): Diff[] {
  const m = exp.length
  const n = got.length
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (exp[i - 1] === got[j - 1] ? 0 : 1))
  const out: Diff[] = []
  let i = m
  let j = n
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (exp[i - 1] === got[j - 1] ? 0 : 1)) {
      if (exp[i - 1] !== got[j - 1]) out.unshift({ op: 'changed', at: i - 1, expected: exp[i - 1], got: got[j - 1] })
      i--
      j--
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      out.unshift({ op: 'missing', at: i - 1, expected: exp[i - 1] })
      i--
    } else {
      out.unshift({ op: 'extra', at: i, got: got[j - 1] })
      j--
    }
  }
  return out
}

export type Verdict = 'pass' | 'borderline' | 'reject'
/** `noise`: what was read past as Whisper's mishearing, each with its evidence (a file passes only with these listed). */
export type Check = { verdict: Verdict; fajr: boolean; reasons: string[]; noise: string[]; got: Label[]; diffs: Diff[]; reading: Reading }
/** The voiced stretches between the muezzin's breaths (scripts/adhan/pauses.py). */
export type Stretch = { start: number; end: number }

/**
 * The verdict on one transcript. `prayer`: 'fajr' when the file is said to be a Fajr adhan (it must carry the
 * tathwib), 'other' for the four (it must not), or 'unknown' (a file whose page does not say: the tathwib, if heard,
 * makes it a Fajr adhan).
 *   reject      an addition; a phrase missing or out of order; Fajr without the tathwib; the tathwib outside Fajr.
 *   pass        the phrases and their counts exactly as Bilal's adhan.
 *   borderline  the right phrases in the right order, a count off (Whisper merging or doubling a drawn-out phrase):
 *               for the coordinator to hear.
 * With the recording's breath stretches, the opening is counted a second way: Bilal's four «الله أكبر» are said as two
 * breaths of two (all five Doha recordings), so fewer than four written in two breath groups before the first testimony
 * is Whisper folding a pair (noise, counted as four, and listed); one breath group before it is an opening of two, a
 * missing pair: reject.
 */
export function checkAdhan(words: Word[], prayer: 'fajr' | 'other' | 'unknown', stretches?: Stretch[]): Check {
  const reading = readPhrases(words)
  const noise: string[] = []
  let got = reading.phrases.map((p) => p.label)
  const openT = got.findIndex((l) => l !== 'T')
  const s1 = reading.phrases.find((p) => p.label === 'S1')
  if (stretches && s1?.start !== undefined && openT >= 1 && openT < 4) {
    const groups = stretches.filter((x) => x.end <= s1.start! + 0.2).length
    if (groups === 1) {
      return { verdict: 'reject', fajr: prayer === 'fajr' || got.includes('TW'), reasons: [`opening: ${openT} «الله أكبر» in one breath group before the first testimony (Bilal's four are two groups of two): two missing`], noise, got, diffs: diffLabels(expected(prayer === 'fajr' || got.includes('TW')), got), reading }
    }
    if (groups >= 2) {
      noise.push(`opening: ${openT} «الله أكبر» written in ${groups} breath groups before the first testimony; counted as four`)
      got = [...Array(4).fill('T'), ...got.slice(openT)] as Label[]
    }
  }
  for (const p of reading.phrases) if (p.tie) noise.push(`${p.start ?? ''}s «${p.text}»: as like «${LABEL_TEXT[p.label]}» as «${p.tie.map((l) => LABEL_TEXT[l]).join('», «')}»; the order's phrase taken`)
  const fajr = prayer === 'fajr' || (prayer === 'unknown' && got.includes('TW'))
  const exp = expected(fajr)
  const diffs = diffLabels(exp, got)
  const reasons: string[] = []
  for (const f of FORBIDDEN) if (got.includes(f)) reasons.push(`addition: «${LABEL_TEXT[f]}»`)
  if (prayer === 'fajr' && !got.includes('TW')) reasons.push('Fajr without «الصلاة خير من النوم»')
  if (prayer === 'other' && got.includes('TW')) reasons.push('«الصلاة خير من النوم» outside Fajr')
  const fe = fold(exp)
  const fg = fold(got.filter((l) => !FORBIDDEN.includes(l)))
  if (fe.join() !== fg.join()) reasons.push(`phrase order: expected ${fe.join(' ')}, got ${fg.join(' ') || '(none)'}`)
  if (reasons.length) return { verdict: 'reject', fajr, reasons, noise, got, diffs, reading }
  if (!diffs.length) return { verdict: 'pass', fajr, reasons, noise, got, diffs, reading }
  for (const x of diffs) reasons.push(x.op === 'missing' ? `count: one «${LABEL_TEXT[x.expected!]}» fewer` : x.op === 'extra' ? `count: one «${LABEL_TEXT[x.got!]}» more` : `«${LABEL_TEXT[x.expected!]}» heard as «${LABEL_TEXT[x.got!]}»`)
  return { verdict: 'borderline', fajr, reasons, noise, got, diffs, reading }
}

/** A clip of the adhan's opening (the short adhan of a notification, under 30 s): «الله أكبر» and nothing else, the
 *  four, or the first breath's two where the four take longer than 30 seconds (`pairs`: 1); fewer heard is borderline
 *  (Whisper folds a drawn-out pair), anything other is a reject. */
export function checkClip(words: Word[], pairs: 1 | 2 = 2): Check {
  const reading = readPhrases(words)
  const got = reading.phrases.map((p) => p.label)
  const exp: Label[] = Array(pairs * 2).fill('T')
  const diffs = diffLabels(exp, got)
  if (got.some((l) => l !== 'T')) return { verdict: 'reject', fajr: false, reasons: [`a clip of the opening holds ${got.filter((l) => l !== 'T').join(' ')}`], noise: [], got, diffs, reading }
  if (!diffs.length) return { verdict: 'pass', fajr: false, reasons: [], noise: [], got, diffs, reading }
  return { verdict: got.length && got.length < exp.length ? 'borderline' : 'reject', fajr: false, reasons: [`${got.length} «الله أكبر» heard of ${exp.length}`], noise: [], got, diffs, reading }
}
