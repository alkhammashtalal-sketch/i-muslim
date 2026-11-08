import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script, used here for its letter test and parser
import { buildAll, canon, COLOR_MARK_DIFFERENCES, difference, EQUIVALENCES, letters, parseTagged, RAW, setActive, spansOn, TAJWEED_FIELD, units } from '../../scripts/ingest/qul-tajweed.mjs'
import rulesFile from '../../web/src/quran/tajweed-rules.json'
import { pieces, wordRules, type Span } from '../../web/src/quran/tajweed'
import { alignWords, skeleton } from '../../web/src/quran/align'
import { WORD } from '../../web/src/quran/word-strings'

// Add-ons 0072-add65 §3-§4 and 0072-add66 (Talal 1 November): QUL's tajweed laid on the King Fahd Complex's Uthmanic
// Hafs words, letter for letter: an ayah is coloured only if it has the Complex's number of words and every word's
// letters agree with QUL's (the marks may be encoded differently, the letters may not); the spans are offsets into the
// Complex's own words, which are never changed. The word sheet's meanings ship under the same test on QUL's word split.
// The data files are built from data/sources/qul and data/raw (outside git, CLAUDE.md §7); without them only the rules,
// colours, strings and aligner are checked.
const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = path.join(ROOT, 'web/public/qul')
const HAFS = path.join(ROOT, 'web/public/uthmani/hafs.json')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const RULES = rulesFile.rules as { key: string; color: string; show?: boolean; ar: string; latn: string }[]
const hasData = fs.existsSync(path.join(RAW, 'verses', '114.json')) && fs.existsSync(HAFS)
type Hafs = { suras: { sura: number; ayat: { aya: number; words: string[]; hizb?: boolean }[] }[] }

/** WCAG contrast of two #rrggbb colours. */
function contrast(a: string, b: string) {
  const lum = (h: string) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** `over` mixed into `base` at `pct` (CSS color-mix in srgb), as #rrggbb. */
const mix = (over: string, pct: number, base: string) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(over.slice(i, i + 2), 16) * pct + parseInt(base.slice(i, i + 2), 16) * (1 - pct)).toString(16).padStart(2, '0')).join('')

describe('the tajweed rules and colours', () => {
  it('reach AA (4.5:1) on the paper, the card, the ayah box and the selected and recited tints', () => {
    const paper = '#f6f4ef'
    const grounds = [paper, '#ffffff', '#faf7f0', mix('#c9a24a', 0.16, paper), mix('#c9a24a', 0.22, paper), mix('#c9a24a', 0.12, '#faf7f0')]
    for (const r of RULES.filter((x) => x.show !== false)) for (const g of grounds) expect(contrast(r.color, g), `${r.key} on ${g}`).toBeGreaterThanOrEqual(4.5)
  })
  it('name each rule in a word or two, in Arabic and in its Latin pronunciation', () => {
    for (const r of RULES) {
      expect(r.ar.split(' ').length, r.key).toBeLessThanOrEqual(7)
      expect(r.ar).toMatch(/^[؀-ۿ ٠-٩]+$/)
      expect(r.latn).toMatch(/^[\x20-\x7EÀ-ɏḀ-ỿʾʿ]+$/)
    }
    expect(RULES.find((r) => r.key === 'madda_necessary')!.ar).toBe('مدّ لازم ٦ حركات')
    expect(RULES.find((r) => r.key === 'ikhafa')!.ar).toBe('إخفاء')
    // add-on 0072-add72 §2: «الجائز» alone is also said of the munfasil, so this one names its lengths
    expect(RULES.find((r) => r.key === 'madda_permissible')!.ar).toBe('مدّ ٢ أو ٤ أو ٦ جوازًا')
  })
})

describe('the letter test (add65 §4)', () => {
  it('splits a tagged ayah into words of letters and rules, without its number', () => {
    const w = parseTagged('أَ<r class=slnt>وۡ</r> زِ<r class=qalaqah>دۡ</r> عَلَيۡهِ <r class=ham_wasl>ٱ</r>لۡقُرۡءَانَ ٤')
    expect(w.map((x: [string, string | null][]) => x.map(([c]) => c).join(''))).toEqual(['أَوۡ', 'زِدۡ', 'عَلَيۡهِ', 'ٱلۡقُرۡءَانَ'])
    expect(w[1].filter(([, r]: [string, string | null]) => r === 'qalaqah').map(([c]: [string, string | null]) => c).join('')).toBe('دۡ')
    // «۞» standing as a word of its own goes (the Complex keeps it apart)
    expect(parseTagged('۞ إِنَّ ٱللَّهَ ٢٦').length).toBe(2)
  })
  type Entry = { id: string; status: string; map?: Record<string, string>; finalMap?: Record<string, string> }
  const entries = EQUIVALENCES as Entry[]
  it('keeps the two encodings Talal approved (add-on 0072-add72 §1), each a named entry', () => {
    const byId = (id: string) => entries.find((e) => e.id === id)!
    expect(byId('open-tanween-forms').status).toBe('approved')
    expect(byId('open-tanween-forms').map).toEqual({ '\u065E': '\u08F1', '\u0657': '\u08F0', '\u0656': '\u08F2' })
    expect(byId('final-ya').status).toBe('approved')
    expect(byId('final-ya').finalMap).toEqual({ '\u0649': '\u064A' })
    // every entry approved: add72 §1 the first two, add-on 0072-add77 §1 the rest
    expect(entries.every((e) => e.status === 'approved')).toBe(true)
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length)
    expect(difference('هُدٗى'.replace('\u06D7', '\u0657'), 'هُدࣰى')).toBe('listed')
    expect(difference('فِى', 'فِي')).toBe('listed')
  })
  // Add-on 0072-add75 §2, approved by add77 §1: each entry with the table's example (relay/w1/0072-review-queue/tajweed-diff-pairs.md)
  const proposed: [string, string, string][] = [
    ['unicode-canonical', 'ٱلسَّيِّ\u0626ُ', 'ٱلسَّيِّ\u064A\u0654ُ'],
    ['regular-tanween-as-open', 'هُدًى', 'هُدࣰى'],
    ['tanween-before-final-alef', 'قَوۡلاً', 'قَوۡلًا'],
    ['ya-inside-word', 'شَىۡءٍ', 'شَيۡءٍ'],
    ['dagger-alef-seat', 'فَسَوَّٮٰهُنَّ', 'فَسَوَّىٰهُنَّ'],
    ['fatha-before-dagger-alef', 'ٱلصِّرٰطَ', 'ٱلصِّرَٰطَ'],
    ['zero-signs', 'قَالُواۡ', 'قَالُواْ'],
    ['tatweel', 'لِّجِبۡرِيلَ', 'لِّـجِبۡرِيلَ'],
    ['format-characters', 'رَيۡبَ\u200Cۛ', 'رَيۡبَۛ'],
    ['pause-and-hizb-signs', 'رَبِّهِۖۦ', 'رَبِّهِۦۖ'],
    ['imala-ishmam-signs', 'تَأۡمَ۫نَّا', 'تَأۡمَ۬نَّا'],
  ]
  it.each(proposed)('%s: makes its example one word, and the word differs without it', (id, q, c) => {
    const all = entries.map((e) => e.id)
    try {
      expect(entries.find((e) => e.id === id)?.status).toBe('approved')
      setActive(all)
      expect(difference(q, c)).not.toBe('letters')
      expect(['identical', 'listed']).toContain(difference(q, c))
      setActive(all.filter((x) => x !== id))
      expect(['identical', 'listed']).not.toContain(difference(q, c))
    } finally {
      setActive(all)
    }
  })
  it('keeps real differences plain: a madda sign QUL lacks, a letter, a sukun that marks izhar', () => {
    expect(difference('وَبِٱلۡأَخِرَةِ', 'وَبِٱلۡأٓخِرَةِ')).toBe('marks')
    expect(difference('أَنۡسَـٰنِيهُ', 'أَنسَىٰنِيهُ')).toBe('marks')
    expect(difference('ـَٰٓأَيُّهَا', 'يَٰٓأَيُّهَا')).toBe('letters')
    // a seat with a vowel of its own is a letter, not a seat
    expect(difference('وَلِيَ', 'وَلِـَ')).toBe('letters')
  })
  it('applies the seat before the fatha rule (the order the list gives them)', () => {
    const ids = entries.map((e) => e.id)
    expect(ids.indexOf('dagger-alef-seat')).toBeLessThan(ids.indexOf('fatha-before-dagger-alef'))
  })
  it('lays a madd on a tatweel seat on the Complex\'s «ىٰ» («وَمِيكَـٰلَ» / «وَمِيكَىٰلَ»)', () => {
    const q = [...'وَمِيكَـٰلَ'].map((c) => [c, c === '\u0640' || c === '\u0670' ? 'madda_normal' : null])
    const complex = 'وَمِيكَىٰلَ'
    expect(spansOn(q, complex).map(([s, e]: number[]) => complex.slice(s, e))).toEqual(['ىٰ'])
  })
  it('colours the read dagger alef on a silent waw by its madd, not as silent («ٱلصَّلَوٰةَ»)', () => {
    const q = [...'ٱلصَّلَوٰةَ'].map((c) => [c, c === 'و' ? 'slnt' : c === '\u0670' ? 'madda_normal' : null])
    const complex = 'ٱلصَّلَوٰةَ'
    const sp = spansOn(q, complex)
    expect(sp.map(([s, e, r]: number[]) => [complex.slice(s, e), RULES[r].key])).toEqual([['وٰ', 'madda_normal']])
  })
  it('lays the tanween written on the final alef on the Complex\'s letter before it, and the alef', () => {
    const q = [...'مَثَلاً'].map((c) => [c, c === 'ا' || c === '\u064B' ? 'idgham_ghunnah' : null])
    const complex = 'مَثَلࣰا'
    const sp = spansOn(q, complex)
    expect(sp.map(([s, e]: number[]) => complex.slice(s, e))).toEqual(['لࣰا'])
  })
  it('takes no rule from a pause sign that sits on another letter in QUL (34:12 «بَعۡدِهِۚۦ», the Complex «بَعۡدِهِۦۚ»)', () => {
    const q = [...'بَعۡدِهِۚۦ'].map((c) => [c, c === '\u06DA' || c === '\u06E6' ? 'madda_normal' : null])
    const complex = 'بَعۡدِهِۦۚ'
    const sp = spansOn(q, complex)
    expect(sp).toHaveLength(1)
    expect(complex.slice(sp[0][0], sp[0][1])).toBe('ۦۚ')
  })
  it('compares letters without the marks, so a mark encoded otherwise is no difference, and a letter is', () => {
    // QUL's open tanween U+065E against the Complex's U+08F1: the same letters
    expect(letters('هُدٗى'.replace('ۗ', 'ٞ'))).toBe(letters('هُدࣰى'))
    expect(letters('شَىۡءٍ')).toBe(letters('شَيۡءٍ'))
    expect(letters('فِي')).not.toBe(letters('فِن'))
    expect(units('ٱلۡقُرۡءَانَ').length).toBe(letters('ٱلۡقُرۡءَانَ').length)
  })
  it('lays a rule on the Complex\'s word by letters, never by QUL\'s code points', () => {
    // QUL: tanween U+065E after the dal; the Complex: U+08F1. The rule on the dal covers the Complex's dal and its mark.
    const qul = [...'هُ', 'د', 'ٞ', 'ى'].map((c, i) => [c, i === 2 || i === 3 ? 'idgham_wo_ghunnah' : null])
    const complex = 'هُدࣱى'
    const sp = spansOn(qul, complex)
    expect(sp).toHaveLength(1)
    expect(complex.slice(sp[0][0], sp[0][1])).toBe('دࣱ')
  })
  it('cuts a word into pieces that join back into the word exactly', () => {
    const word = 'ٱلۡقُرۡءَانَ'
    const spans: Span[] = [
      [0, 0, 1, 0],
      [0, 3, 5, RULES.findIndex((r) => r.key === 'qalaqah')],
    ]
    const p = pieces(word, spans, 0)
    expect(p.map((x) => x.text).join('')).toBe(word)
    expect(wordRules(spans, 0).map((r) => r.key)).toEqual(['ham_wasl', 'qalaqah'])
    // a span that does not fit is left out, never forced
    expect(pieces('أَوۡ', [[0, 2, 99, 0]], 0).map((x) => x.text).join('')).toBe('أَوۡ')
  })
})

describe.skipIf(!hasData)('the tajweed and the meanings on all 6,236 ayat (data/sources/qul)', () => {
  // Read only when the data is here: vitest runs a skipped describe's body to collect it, and a deploy's clean worktree
  // runs the worker's tests before the web build writes web/public/uthmani.
  const hafs = (hasData ? JSON.parse(fs.readFileSync(HAFS, 'utf8')) : { suras: [] }) as Hafs
  const built = hasData ? buildAll() : null
  it('ships an ayah only when its letters agree word by word, and every span is a piece of the Complex\'s own word', () => {
    const { stats, tajweed } = built!
    let checked = 0
    // every breach is gathered and the list must be empty: the same checks as one expect() each, which made the
    // test pass its timeout on a loaded machine (some 300,000 calls; add-on 0072-add158 §2.1)
    const bad: string[] = []
    for (const s of hafs.suras) {
      const raw = JSON.parse(fs.readFileSync(path.join(RAW, 'verses', `${s.sura}.json`), 'utf8')) as { verses: { verse_key: string; [k: string]: unknown }[] }
      for (const a of s.ayat) {
        const spans = tajweed[s.sura][a.aya] as Span[] | undefined
        if (!spans) continue
        const at = `${s.sura}:${a.aya}`
        const v = raw.verses.find((x) => x.verse_key === at)!
        const qw = parseTagged(String(v[TAJWEED_FIELD])) as [string, string | null][][]
        if (qw.length !== a.words.length) bad.push(`${at}: ${qw.length} words, the Complex ${a.words.length}`)
        qw.forEach((w, i) => {
          const q = w.map(([c]) => c).join('')
          if (difference(q, a.words[i]) === 'letters') bad.push(`${at} word ${i + 1}: differs in letters`)
          if (letters(q) !== letters(a.words[i])) bad.push(`${at} word ${i + 1}: letters ${letters(q)} ≠ ${letters(a.words[i])}`)
        })
        for (const [w, st, en, r] of spans) {
          const word = a.words[w]
          if (!(st >= 0 && en <= word.length && st < en)) bad.push(`${at}: span ${st}–${en} outside word ${w + 1}`)
          // a span starts on a letter (never inside a letter's marks)
          if (!units(word).some(([u]: [number]) => u === st)) bad.push(`${at} word ${w + 1}: span starts inside a letter's marks`)
          if (RULES[r].show === false) bad.push(`${at}: rule ${r} not shown`)
        }
        a.words.forEach((word, i) => {
          if (pieces(word, spans, i).map((x) => x.text).join('') !== word) bad.push(`${at} word ${i + 1}: pieces do not join back`)
        })
        checked++
      }
    }
    expect(bad).toEqual([])
    expect(checked).toBe(stats.shipped)
    const k = stats.byKind as Record<string, number>
    expect(k.identical + k.listed + k.marks + k.letters + k.count).toBe(6236)
    expect(stats.shipped).toBe(k.identical + k.listed + (COLOR_MARK_DIFFERENCES ? k.marks : 0))
    // what this build ships (relay/w1/0072-review-queue/tajweed-report.md gives the rates per ayah)
    console.log(`tajweed (${TAJWEED_FIELD}): ${stats.shipped}/${stats.ayat} ayat ${JSON.stringify(stats.byKind)}; words exact ${stats.exact}/${stats.words}, letters agree ${stats.agree}/${stats.words}; word by word ${stats.wbwAyat} ayat`)
    expect(stats.ayat).toBe(6236)
  })
  it('displays the Complex\'s letters and pause marks, never QUL\'s: 2:57 and 2:61, where their pause marks differ (add77 §1)', () => {
    const { tajweed } = built!
    for (const aya of [57, 61]) {
      const words = hafs.suras[1].ayat[aya - 1].words
      const raw = JSON.parse(fs.readFileSync(path.join(RAW, 'verses', '2.json'), 'utf8')) as { verses: { verse_key: string; [k: string]: unknown }[] }
      const qul = parseTagged(String(raw.verses.find((x) => x.verse_key === `2:${aya}`)![TAJWEED_FIELD])).map((w: [string, string | null][]) => w.map(([c]) => c).join(''))
      // the two texts differ in a pause mark: QUL «ۗ» or «ۖ» where the Complex has «ۚ»
      expect(qul.join(' ')).not.toBe(words.join(' '))
      expect(qul.some((w: string, i: number) => /[\u06D6-\u06DC]/.test(w) && w.replace(/\u200C/g, '') !== words[i])).toBe(true)
      const spans = tajweed[2][aya] as Span[]
      expect(spans, `2:${aya} coloured`).toBeTruthy()
      // the spans are whole letters of the Complex's words (offsets only, never QUL's text); the page itself is checked
      // to draw the Complex's ayah exactly, marks included, in web/e2e/tajweed-0072.spec.ts
      for (const [w, st, en] of spans) {
        const u = units(words[w]) as [number, number][]
        expect(u.some(([a]) => a === st) && u.some(([, b]) => b === en), `2:${aya} word ${w + 1}`).toBe(true)
      }
    }
  })
  it('never equates the Complex\'s pronounced sukun with a silent zero: QUL writes no U+0652, and U+06E0 only in an ayah left plain', () => {
    const { tajweed } = built!
    for (let s = 1; s <= 114; s++) {
      const raw = JSON.parse(fs.readFileSync(path.join(RAW, 'verses', `${s}.json`), 'utf8')) as { verses: { verse_key: string; [k: string]: unknown }[] }
      for (const v of raw.verses) {
        const text = String(v[TAJWEED_FIELD])
        expect(text, v.verse_key).not.toMatch(/\u0652/)
        if (/\u06E0/.test(text)) expect(tajweed[s][Number(v.verse_key.split(':')[1])], v.verse_key).toBeUndefined()
      }
    }
  })
  it('keeps no QUL text in the output: offsets and rule numbers only; the meanings only for ayat that passed', () => {
    if (!fs.existsSync(path.join(OUT, 'tajweed', '1.json'))) return
    for (const f of fs.readdirSync(path.join(OUT, 'tajweed'))) expect(fs.readFileSync(path.join(OUT, 'tajweed', f), 'utf8')).not.toMatch(/[؀-ۿ]/)
    const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8'))
    expect(idx.tajweed.ayat).toBe(built!.stats.shipped)
    expect(Object.keys(idx.wbw.langs).sort()).toEqual(['bn', 'en', 'fr', 'hi', 'id', 'tr', 'ur'])
    expect(fs.readFileSync(path.join(ROOT, 'web/.gitignore'), 'utf8')).toMatch(/^public\/qul\/\*\n!public\/qul\/index\.json$/m)
  })
})

describe('the reading words laid on the Complex\'s words (align.ts)', () => {
  it('joins «يَا أَيُّهَا» to «يَٰٓأَيُّهَا» and leaves a waqf mark standing alone without a word', () => {
    expect(alignWords(['يَا', 'أَيُّهَا', 'النَّاسُ'], ['يَٰٓأَيُّهَا', 'ٱلنَّاسُ'])).toEqual([0, 0, 1])
    expect(alignWords(['لَا', 'رَيْبَ', 'ۛ', 'فِيهِ'], ['لَا', 'رَيۡبَۛ', 'فِيهِۛ'])).toEqual([0, 1, null, 2])
    expect(skeleton('الْكِتَابُ')).toBe(skeleton('ٱلۡكِتَٰبُ'))
  })
  it.skipIf(!fs.existsSync(QURAN) || !fs.existsSync(HAFS))('ties every word of 6,230 of the 6,236 ayat (95:1 and 97:1 carry a basmala in (أ))', () => {
    const hafs = JSON.parse(fs.readFileSync(HAFS, 'utf8')) as Hafs
    const U = new Map(hafs.suras.flatMap((s) => s.ayat.map((a) => [`${s.sura}:${a.aya}`, a.words] as const)))
    let full = 0
    for (const l of fs.readFileSync(QURAN, 'utf8').trim().split('\n')) {
      const r = JSON.parse(l) as { sura: number; aya: number; text: string }
      const c = U.get(`${r.sura}:${r.aya}`)!
      const rw = r.text.trimEnd().split(/ +/)
      const m = alignWords(rw, c)
      // in order, never backwards
      const seq = m.filter((x): x is number => x !== null)
      expect(seq.every((x, i) => i === 0 || x >= seq[i - 1]), `${r.sura}:${r.aya}`).toBe(true)
      if (new Set(seq).size === c.length && rw.every((w, i) => m[i] !== null || !/[ء-يٱ]/.test(w))) full++
    }
    expect(full).toBeGreaterThanOrEqual(6230)
  })
})

describe('the word sheet\'s strings (add66)', () => {
  it('say Talal\'s lines in Arabic as he wrote them, in the ten languages', () => {
    expect(WORD.ar.hint).toBe('المس أي كلمة لمعناها ونطقها')
    // while the word's audio is hidden the line promises no pronunciation (add72 §3)
    expect(WORD.ar.hintNoAudio).toBe('المس أي كلمة لمعناها')
    expect(WORD.ar.keyRiwaya).toBe('على رواية حفص عن عاصم من طريق الشاطبية')
    expect(WORD.ar.sameReading).toBe('الفرق بين الرسمين في الكتابة فقط، والقراءة واحدة')
    expect(WORD.ar.source).toBe('من مصحف المدينة النبوية، رواية حفص، مجمع الملك فهد')
    expect(WORD.ar.ayahLabel).toBe('آية {n} من سورة {name}، اضغط مرتين للتفسير')
    expect(Object.keys(WORD).sort()).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
    for (const s of Object.values(WORD)) for (const v of Object.values(s)) expect(v.length).toBeGreaterThan(0)
    // no Latin letters inside the Arabic interface's text (CLAUDE.md §8)
    for (const v of Object.values(WORD.ar)) expect(v.replace(/\{\w+\}/g, '')).not.toMatch(/[A-Za-z]/)
  })
})
