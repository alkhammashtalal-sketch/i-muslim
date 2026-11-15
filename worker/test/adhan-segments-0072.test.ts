// Add-ons 0072-add175 §١ and 0072-add176 §٢: the adhan's wording checked segment by segment (scripts/adhan/wording.ts
// checkSegments), each sentence cut at its pause and read by Whisper twice (temperatures 0 and 0.4). Made-up readings
// for the rules; the saved readings of the app's recordings (worker/test/fixtures/adhan-segments/, copies of
// relay/w1/0072-review-queue/adhan-voices-1.3/segments/) for the verdicts in the report.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkSegments, sentenceGroups, type SegmentKind, type SegmentReading } from '../../scripts/adhan/wording'

const T = 'الله أكبر'
const S1 = 'أشهد أن لا إله إلا الله'
const S2 = 'أشهد أن محمدا رسول الله'
const HS = 'حي على الصلاة'
const HF = 'حي على الفلاح'
const TW = 'الصلاة خير من النوم'
const L = 'لا إله إلا الله'
const seg = (texts: (string | [string, string])[]): SegmentReading[] => texts.map((t, i) => ({ start: i * 10, end: i * 10 + 8, t0: Array.isArray(t) ? t[0] : t, t04: Array.isArray(t) ? t[1] : t }))
const ONE_BY_ONE = [T, T, T, T, S1, S1, S2, S2, HS, HS, HF, HF, T, T, L]
const PAIRED = [`${T} ${T}`, `${T} ${T}`, S1, S1, S2, S2, HS, HS, HF, HF, `${T} ${T}`, L]
const fajr = (xs: string[]) => [...xs.slice(0, xs.indexOf(HF) + 2), TW, TW, ...xs.slice(xs.indexOf(HF) + 2)]

describe('the segment check on made-up readings', () => {
  it('the fifteen sentences one by one pass; the takbir pairs said in one breath pass', () => {
    expect(checkSegments(seg(ONE_BY_ONE), 'other').verdict).toBe('pass')
    expect(checkSegments(seg(PAIRED), 'other').verdict).toBe('pass')
    expect(checkSegments(seg(fajr(PAIRED)), 'fajr').verdict).toBe('pass')
    expect(checkSegments(seg(fajr(ONE_BY_ONE)), 'fajr').verdict).toBe('pass')
  })
  it('the groupings: 12 to 15 segments for the four, 14 to 17 for Fajr; the clips', () => {
    expect(sentenceGroups(15, 'other')).toHaveLength(1)
    expect(sentenceGroups(12, 'other')).toHaveLength(1)
    expect(sentenceGroups(13, 'other')).toHaveLength(3)
    expect(sentenceGroups(11, 'other')).toHaveLength(0)
    expect(sentenceGroups(17, 'fajr')).toHaveLength(1)
    expect(sentenceGroups(2, 'clip2')).toHaveLength(1)
    expect(sentenceGroups(1, 'clip1')).toHaveLength(1)
    expect(checkSegments(seg([`${T} ${T}`, `${T} ${T}`]), 'clip2').verdict).toBe('pass')
    expect(checkSegments(seg([T, T]), 'clip1').verdict).toBe('pass')
  })
  it('two opening takbirs instead of four: rejected', () => {
    const k = checkSegments(seg([`${T} ${T}`, ...PAIRED.slice(2)]), 'other')
    expect(k.verdict).toBe('reject')
    expect(checkSegments(seg([T, T, ...ONE_BY_ONE.slice(4)]), 'other').verdict).toBe('reject')
  })
  it('an addition is rejected, in either reading', () => {
    const add = [...PAIRED.slice(0, 10), 'حي على خير العمل', 'حي على خير العمل', ...PAIRED.slice(10)]
    expect(checkSegments(seg(add), 'other').verdict).toBe('reject')
    const k = checkSegments(seg(PAIRED.map((x, i) => (i === 6 ? [x, `${x} أشهد أن عليا ولي الله`] : x))), 'other')
    expect(k.verdict).toBe('reject')
    expect(k.reasons.join()).toMatch(/عليًا/)
  })
  it('a missing sentence, Fajr without its tathwib, the tathwib outside Fajr: rejected', () => {
    expect(checkSegments(seg(PAIRED.filter((_, i) => i !== 7)), 'other').verdict).toBe('reject')
    expect(checkSegments(seg(PAIRED), 'fajr').verdict).toBe('reject')
    expect(checkSegments(seg(fajr(PAIRED)), 'other').verdict).toBe('reject')
  })
  it('one reading off, or a word unread: borderline, never a pass; wrong in both readings: reject', () => {
    const one = checkSegments(seg(PAIRED.map((x, i) => (i === 6 ? [x, 'حيال الصلاة هيا'] : x))), 'other')
    expect(one.verdict).toBe('borderline')
    expect(one.reasons[0]).toMatch(/^segment 7 /)
    const noisy = checkSegments(seg(PAIRED.map((x, i) => (i === 11 ? `${x} اشتركوا في القناة` : x))), 'other')
    expect(noisy.verdict).toBe('borderline')
    expect(noisy.rows[11].unread[0]).toContain('اشتركوا')
    expect(checkSegments(seg(PAIRED.map((x, i) => (i === 6 ? HF : x))), 'other').verdict).toBe('reject')
  })
})

const DIR = path.resolve(import.meta.dirname, 'fixtures/adhan-segments')
const saved = (f: string) => (JSON.parse(fs.readFileSync(path.join(DIR, `${f}.segments.json`), 'utf8')) as { segments: SegmentReading[] }).segments
const VERDICTS = JSON.parse(fs.readFileSync(path.join(DIR, 'verdicts.json'), 'utf8')) as Record<string, { kind: SegmentKind; verdict: string }>

describe('the app’s recordings, read by Whisper large-v3 (the verdicts in adhan-voices-1.3/report.md)', () => {
  for (const [file, v] of Object.entries(VERDICTS)) {
    it(`${file} (${v.kind}): ${v.verdict}`, () => {
      expect(checkSegments(saved(file), v.kind).verdict).toBe(v.verdict)
    })
  }
})
