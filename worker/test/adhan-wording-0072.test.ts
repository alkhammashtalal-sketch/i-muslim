// Add-on 0072-add163 §٣.5: the adhan's wording checked by machine instead of a person (scripts/adhan/wording.ts), on the
// Whisper transcripts saved from every recording (worker/test/fixtures/adhan-transcripts/, copies of
// relay/w1/0072-review-queue/adhan-1.3/transcripts/ with the words and their times) and on made-up transcripts for
// what no recording here has: an addition, a missing phrase, Fajr without its tathwib.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkAdhan, checkClip, expected, fold, normalize, readPhrases, type Stretch, type Word } from '../../scripts/adhan/wording'

const DIR = path.resolve(import.meta.dirname, 'fixtures/adhan-transcripts')
const load = (f: string) => JSON.parse(fs.readFileSync(path.join(DIR, `${f}.json`), 'utf8')) as { file: string; words: Word[] }
const PAUSES = JSON.parse(fs.readFileSync(path.join(DIR, 'pauses.json'), 'utf8')) as Record<string, { stretches: Stretch[] }>
const words = (s: string): Word[] => s.split(/\s+/).map((w, i) => ({ w, start: i, end: i + 0.9 }))

const ADHAN = 'الله أكبر الله أكبر الله أكبر الله أكبر أشهد أن لا إله إلا الله أشهد أن لا إله إلا الله أشهد أن محمدا رسول الله أشهد أن محمدا رسول الله حي على الصلاة حي على الصلاة حي على الفلاح حي على الفلاح'
const END = 'الله أكبر الله أكبر لا إله إلا الله'
const TW = 'الصلاة خير من النوم الصلاة خير من النوم'

describe('the matcher on made-up transcripts', () => {
  it('Bilal’s adhan passes; Fajr with its tathwib passes', () => {
    expect(checkAdhan(words(`${ADHAN} ${END}`), 'other').verdict).toBe('pass')
    expect(checkAdhan(words(`${ADHAN} ${TW} ${END}`), 'fajr').verdict).toBe('pass')
    expect(checkAdhan(words(`${ADHAN} ${TW} ${END}`), 'unknown').fajr).toBe(true)
    expect(expected(true)).toHaveLength(17)
    expect(expected(false)).toHaveLength(15)
  })
  it('an addition is rejected: «حي على خير العمل», a third testimony', () => {
    const k = checkAdhan(words(`${ADHAN} حي على خير العمل حي على خير العمل ${END}`), 'other')
    expect(k.verdict).toBe('reject')
    expect(k.reasons.join()).toMatch(/حي على خير العمل/)
    const a = checkAdhan(words(`${ADHAN.replace('حي على الصلاة', 'أشهد أن عليا ولي الله حي على الصلاة')} ${END}`), 'other')
    expect(a.verdict).toBe('reject')
    expect(a.reasons.join()).toMatch(/عليًا/)
  })
  it('a missing phrase is rejected; Fajr without the tathwib is rejected; the tathwib outside Fajr is rejected', () => {
    expect(checkAdhan(words(`${ADHAN.replace(/حي على الفلاح/g, '')} ${END}`), 'other').verdict).toBe('reject')
    expect(checkAdhan(words(`${ADHAN} الله أكبر الله أكبر`), 'other').verdict).toBe('reject')
    expect(checkAdhan(words(`${ADHAN} ${END}`), 'fajr').reasons).toContain('Fajr without «الصلاة خير من النوم»')
    expect(checkAdhan(words(`${ADHAN} ${TW} ${END}`), 'other').reasons).toContain('«الصلاة خير من النوم» outside Fajr')
  })
  it('a count off with the order right is borderline, never a pass', () => {
    const k = checkAdhan(words(`${ADHAN.replace('حي على الصلاة حي على الصلاة', 'حي على الصلاة')} ${END}`), 'other')
    expect(k.verdict).toBe('borderline')
    expect(k.reasons).toEqual(['count: one «حي على الصلاة» fewer'])
  })
  it('Whisper’s spellings: vowel marks, drawn-out letters, ة for ح; a tie goes to the phrase the order expects, and is listed', () => {
    expect(normalize('اللّٰهُ أَكْبَرُ')).toBe(normalize('الله اكبر'))
    expect(normalize('أكبرررر')).toBe(normalize('أكبر'))
    const r = readPhrases(words('حي على الصلاة حي على الصلاة حي على الفلاة حي على الفلاة'))
    expect(r.phrases.map((p) => p.label)).toEqual(['HS', 'HS', 'HF', 'HF'])
    expect(r.phrases[2].tie).toEqual(['HS'])
  })
  it('the opening by breath groups: two groups, fewer written → four (listed); one group → two missing', () => {
    const w = words(`الله أكبر الله أكبر ${ADHAN.slice(ADHAN.indexOf('أشهد'))} ${END}`)
    const s1 = w.findIndex((x) => x.w === 'أشهد')
    const two: Stretch[] = [{ start: 0, end: 1.9 }, { start: 2, end: 3.5 }]
    const k2 = checkAdhan(w, 'other', two)
    expect(k2.verdict).toBe('pass')
    expect(k2.noise[0]).toMatch(/counted as four/)
    const k1 = checkAdhan(w, 'other', [{ start: 0, end: s1 - 0.5 }])
    expect(k1.verdict).toBe('reject')
    expect(k1.reasons[0]).toMatch(/two missing/)
  })
  it('a clip of the opening: four «الله أكبر» and nothing else', () => {
    expect(checkClip(words('الله أكبر الله أكبر الله أكبر الله أكبر')).verdict).toBe('pass')
    expect(checkClip(words('الله أكبر الله أكبر أشهد أن لا إله إلا الله')).verdict).toBe('reject')
  })
})

describe('the saved transcripts of every recording', () => {
  const check = (f: string, prayer: 'fajr' | 'other' | 'unknown') => checkAdhan(load(f).words, prayer, PAUSES[f.replace('.breaths', '')]?.stretches)
  it('Doha (the base, in the app since 1.1): the five pass exactly, Fajr with its tathwib; the clip is the four takbirs', () => {
    for (const p of ['dhuhr', 'asr', 'maghrib', 'isha']) {
      const k = check(`doha-${p}`, 'other')
      expect(k.verdict, p).toBe('pass')
      expect(k.noise, p).toEqual([])
    }
    const f = check('doha-fajr', 'fajr')
    expect(f.verdict).toBe('pass')
    expect(f.got.filter((l) => l === 'TW')).toHaveLength(2)
    expect(checkClip(load('doha-short').words).verdict).toBe('pass')
  })
  it('the muezzin of «Adhan Fouad Adan»: an opening of two «الله أكبر» in one breath group, in each file with pauses: rejected', () => {
    for (const f of ['fouad-fajr', 'fouad-fajr.breaths', 'fouad-2']) {
      const k = check(f, f.startsWith('fouad-fajr') ? 'fajr' : 'unknown')
      expect(k.verdict, f).toBe('reject')
      expect(k.reasons[0], f).toMatch(/one breath group/)
    }
    // Its third file has no pauses to count under its background: the opening Whisper wrote is two, never a pass.
    expect(check('fouad-1', 'unknown').verdict).not.toBe('pass')
  })
  it('Egypt («Adhan From Egypt Abdulnasser Harak»): one breath at a time, Bilal’s fifteen phrases exactly; its clip the first breath’s two takbirs', () => {
    const k = check('harak.breaths', 'unknown')
    expect(k.verdict).toBe('pass')
    expect(k.fajr).toBe(false)
    // Over the whole file Whisper ran «حي على الصلاة» and «حي على الفلاح» together («هيا لصلاه حياه الفلاح»): borderline.
    expect(check('harak', 'unknown').verdict).toBe('borderline')
    expect(checkClip(load('egypt-short').words, 1).verdict).toBe('pass')
  })
  it('the two Wikimedia recordings: «Athan in Ramadan» holds no phrase Whisper can hear; «Athan during Ramadan 2» an opening of two', () => {
    expect(check('wm-ramadan-1', 'unknown').verdict).toBe('reject')
    expect(check('wm-ramadan-2', 'unknown').verdict).toBe('reject')
    expect(check('wm-ramadan-2.breaths', 'unknown').verdict).toBe('reject')
    expect(check('wm-azan', 'unknown').verdict).toBe('reject')
  })
  it('fold: the phrases’ order whatever their counts', () => {
    expect(fold(expected(true))).toEqual(['T', 'S1', 'S2', 'HS', 'HF', 'TW', 'T', 'L'])
  })
})
