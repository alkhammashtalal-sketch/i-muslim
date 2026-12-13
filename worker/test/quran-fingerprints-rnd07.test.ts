import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: a plain .mjs script, used here for its parser of the Complex's Word file
import { build, RAW } from '../../scripts/ingest/qurancomplex-uthmani.mjs'
// @ts-expect-error: a plain .mjs script, the one definition of the fingerprint
import { ayahText, fileSha, fingerprint, fingerprints, HAFS } from '../../scripts/ingest/hafs-fingerprints.mjs'

// RND-07 (relay/w1/rnd/TASKS.md, Talal's order relay/w1/rnd/DIRECTIVE-RND.md): a fingerprint for each ayah of our
// Uthmanic text, the King Fahd Complex's Hafs 3.0 Word file (source أ٢), and a comparison, ayah by ayah, with a second,
// independent text: Tanzil's Uthmani (https://tanzil.net/download/, CC BY 3.0, verbatim). Tanzil is for this test only:
// never shown, never in web/public, never bundled, never committed. It lives in data/raw/tanzil (outside git) with a
// sidecar (URL, options, time, version, SHA-256), and every check of it skips cleanly where it is absent (CI, clones).
//   1. data/hafs-fingerprints.json (committed, hashes only): 6,236, in order, one per ayah.
//   2. where data/raw/qurancomplex is here: the Complex's file read again gives each ayah its fingerprint; and the
//      built web/public/uthmani/hafs.json, where present, too.
//   3. where data/raw/tanzil is here: the two texts compared after the conventions of the table below, each with its
//      count. Our text is never changed: every mapping works on an in-memory copy, for the comparison only.
// RND-07 stopped at step 3 (TASKS.md: «أي اختلاف غير مفسَّر يوقف البند ويُرفع للمنسّق، ولا يُصحَّح النص آليًا»): 328
// ayat still differ, 326 in their pause marks alone and two in letters or marks. The coordinator's decision
// (relay/w1/QUEUE.md, section E): the reference is the Complex's text, and not one letter of ours changes for Tanzil;
// 15:7 is a source difference (one word in ours, as in the Complex's own file), and 17:7 and the pause marks are
// «فرق مصدر، لم يُفسَّر بعد». Each is listed, by code points, in data/hafs-tanzil-allowlist.json: the test passes with
// exactly that list and fails on any difference that is new, moved or changed. Nothing here corrects either text.
const ROOT = path.resolve(import.meta.dirname, '../..')
type Fixture = { algorithm: string; source: { zip: string; zipSha256: string; doc: string }; count: number; ayat: string[] }
type Ayah = { aya: number; words: string[]; hizb?: boolean }
type Mushaf = { suras: { sura: number; basmala?: string; ayat: Ayah[] }[] }
const FX = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hafs-fingerprints.json'), 'utf8')) as Fixture
const SURA_AYAT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/v2/reading/quran-meta.json'), 'utf8')).suraAyat as Record<string, number>
const KEYS: string[] = []
for (let s = 1; s <= 114; s++) for (let a = 1; a <= SURA_AYAT[s]; a++) KEYS.push(`${s}:${a}`)

const ZIP = path.join(RAW as string, HAFS.zip as string)
const HAS_RAW = fs.existsSync(ZIP)
const BUILT = path.join(ROOT, 'web/public/uthmani/hafs.json')
// Beside the Complex's files: data/raw here, or the main checkout's in a git worktree (qurancomplex-uthmani.mjs RAW).
const TANZIL_DIR = path.join(path.dirname(RAW as string), 'tanzil')
const TANZIL = path.join(TANZIL_DIR, 'quran-uthmani.txt')
const SIDECAR = path.join(TANZIL_DIR, 'quran-uthmani.json')
const HAS_TANZIL = HAS_RAW && fs.existsSync(TANZIL) && fs.existsSync(SIDECAR)
const mushaf = HAS_RAW ? (build(HAFS) as Mushaf) : null

/** Any Arabic letter or mark: the Arabic block, Arabic Extended-A/B, and the presentation forms A and B. */
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u0870-\u089F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/

describe('the fingerprints of our Hafs text (data/hafs-fingerprints.json)', () => {
  it('6,236, one per ayah, sura by sura as the Quran\'s count, each a full SHA-256 of the NFC text', () => {
    expect(FX.algorithm).toBe('sha256(utf8(NFC(text)))')
    expect(FX.count).toBe(6236)
    expect(FX.ayat.map((x) => x.split(' ')[0])).toEqual(KEYS)
    expect(FX.ayat.every((x) => /^\d+:\d+ [0-9a-f]{64}$/.test(x))).toBe(true)
    expect(FX.source).toMatchObject({ zip: 'KFGQPC-Hafs-V30.zip', doc: 'KFGQPC Hafs V30.docx' })
    // The definition: NFC first (two encodings of one mark order hash the same), UTF-8, hex.
    expect(fingerprint('لَّ')).toBe(fingerprint('لَّ'))
    expect(ayahText({ aya: 1, words: ['a', 'b'], hizb: true })).toBe('۞ a b')
  })
  it('no Quranic text in the fixture: hashes and the source\'s name only', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'data/hafs-fingerprints.json'), 'utf8')
    expect(JSON.parse(raw).ayat.join('')).not.toMatch(ARABIC)
  })
})

describe.skipIf(!HAS_RAW)('the Complex\'s Hafs file read again (data/raw/qurancomplex, outside git)', () => {
  it('is the zip the fixture was made from, and gives each of the 6,236 ayat its fingerprint', () => {
    expect(fileSha(ZIP)).toBe(FX.source.zipSha256)
    expect(fingerprints(mushaf)).toEqual(FX.ayat)
  })
})

// The built text is checked wherever it is, with or without data/raw (a build carries it; the fixture is in git).
describe.skipIf(!fs.existsSync(BUILT))('the built web/public/uthmani/hafs.json (outside git)', () => {
  it('holds each ayah exactly as its fingerprint', () => {
    expect(fingerprints(JSON.parse(fs.readFileSync(BUILT, 'utf8')))).toEqual(FX.ayat)
  })
})

// ---- The comparison with Tanzil ----------------------------------------------------------------------------------
// Each entry maps one convention of the Complex's encoding to Tanzil's, or drops a layout difference, on a copy, then
// NFC again. `basis`: «documented» when a page of Tanzil's or Unicode's NamesList says it (saved in
// relay/w1/rnd/evidence/RND-07/); «observed» when the two files show it at the same places but no document says so.
// The first pass applies the documented entries alone; the observed ones only explain what is left, and wait for the
// coordinator's approval (relay/w1/rnd/reports/RND-07.md). `ours`/`tanzil`: how many times it applies in each text.
type Rule = { id: string; basis: 'documented' | 'observed'; side: 'ours' | 'tanzil' | 'both'; from: RegExp; to: string | ((...m: string[]) => string); ours: number; tanzil: number }
/** A combining mark of the Quranic text (harakat, tanween, superscript alef, the Quranic annotation signs). */
const MARK = '[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u08F0-\\u08F2]'
const RULES: Rule[] = [
  // U+0652 in the Complex's file is the circular sign over a letter written but not read (NamesList 0652: «used in
  // some Qurans to mark a long vowel as ignored»); Tanzil writes that sign U+06DF SMALL HIGH ROUNDED ZERO («smaller
  // than the typical circular shape used for 0652»). Before the next entry, which writes U+0652.
  { id: 'round-zero', basis: 'documented', side: 'ours', from: /ْ/g, to: '۟', ours: 3988, tanzil: 0 },
  // The sukun of a vowelless letter: the Complex writes U+06E1 (NamesList: «= Arabic jazm», «presentation form of
  // 0652», «used in some Qurans to mark absence of a vowel»); Tanzil writes U+0652 ARABIC SUKUN.
  { id: 'sukun', basis: 'documented', side: 'ours', from: /ۡ/g, to: 'ْ', ours: 37148, tanzil: 0 },
  // Sequential (open) tanween of idgham and ikhfa: the Complex writes U+08F0/08F1/08F2 (NamesList «= successive
  // fathatan/dammatan/kasratan»); Tanzil, with «Include sequential tanweens», a normal tanween followed by a small meem
  // (https://tanzil.net/docs/me_quran_font): U+06ED after fathatan and dammatan, U+06E2 after kasratan.
  { id: 'open-fathatan', basis: 'documented', side: 'ours', from: /ࣰ/g, to: 'ًۭ', ours: 2901, tanzil: 0 },
  { id: 'open-dammatan', basis: 'documented', side: 'ours', from: /ࣱ/g, to: 'ٌۭ', ours: 1807, tanzil: 0 },
  { id: 'open-kasratan', basis: 'documented', side: 'ours', from: /ࣲ/g, to: 'ٍۢ', ours: 1935, tanzil: 0 },
  // A hamza between lam and alef (as in «ٱلۡأٓخِرَةِ»): the Complex writes lam, alef with hamza above U+0623 and maddah
  // U+0653; Tanzil «lam+tatweel+superscript_hamza+alef (i.e., لـَٔا)» (https://tanzil.net/docs/me_quran_font and
  // https://tanzil.net/docs/version_1.1_updates: «All occurrences of لءا are replaced by لـَٔا»). The lam keeps its own
  // marks (fatha, kasra, shadda, sukun). Tanzil's encoding has no maddah sign there: noted in the report.
  { id: 'lam-hamza-alef', basis: 'documented', side: 'ours', from: /ل([َِّْ]*)أٓ/g, to: 'ل$1ـَٔا', ours: 277, tanzil: 0 },
  // A tatweel that carries no mark is a stretch only (NamesList 0640 «= kashida», «inserted to stretch characters or
  // to carry tashkil with no base letter»): one in the Complex's file, in 2:97. A tatweel carrying a mark stays.
  { id: 'kashida', basis: 'documented', side: 'both', from: new RegExp(`\\u0640(?!${MARK})`, 'g'), to: '', ours: 1, tanzil: 0 },
  // Tanzil writes each of the six pause marks after a space (https://tanzil.net/docs/Pause_marks, its examples); the
  // Complex's file joins it to the word before.
  { id: 'mark-space-pause', basis: 'documented', side: 'tanzil', from: / ([ۖ-ۛ])/g, to: '$1', ours: 0, tanzil: 4359 },
  // (The basmala, documented, is applied in `apply` below: Tanzil puts the basmala of suras 2–114 but at-Tawba on the
  //  line of ayah 1, https://tanzil.net/docs/a_note_on_bismillah; it is removed there when it is our basmala of that
  //  sura, letter for letter after these same entries; 112 times.)
  //
  // Observed only: same places in both files, no document found. Not applied in the first pass.
  // A ya in final form (end of a word, or before a hamza on the line): the Complex writes U+064A (how its font draws
  // it was not checked here); Tanzil writes U+0649 (its Version 1.1 notes replace «Capital Yeh's before Hamza … by
  // dotless Yeh (ى) to remain compatible with Medina Mushaf», for Uthmani Minimal; NamesList 0649 «no dots in any
  // positional form»).
  { id: 'final-ya', basis: 'observed', side: 'ours', from: new RegExp(`\\u064A(?=${MARK}*(?: |$|\\u0621))`, 'g'), to: 'ى', ours: 3703, tanzil: 0 },
  // Iqlab on a tanween: the Complex writes the one vowel and the small meem (fatha or damma + U+06E2, kasra + U+06ED),
  // Tanzil the tanween and the meem; a shadda or hamza between them stays.
  { id: 'iqlab-fathatan', basis: 'observed', side: 'ours', from: /َ([ّٓٔ]*)ۢ/g, to: 'ً$1ۢ', ours: 106, tanzil: 0 },
  { id: 'iqlab-dammatan', basis: 'observed', side: 'ours', from: /ُ([ّٓٔ]*)ۢ/g, to: 'ٌ$1ۢ', ours: 134, tanzil: 0 },
  { id: 'iqlab-kasratan', basis: 'observed', side: 'ours', from: /ِ([ّٕٓٔ]*)ۭ/g, to: 'ٍ$1ۭ', ours: 99, tanzil: 0 },
  // A hamza with kasra on a ya or waw seat: the Complex writes the seat (U+0649, U+0648), the kasra and U+0655 HAMZA
  // BELOW; Tanzil the precomposed seat with hamza above (U+0626, U+0624) and the kasra. 14 places.
  { id: 'hamza-below', basis: 'observed', side: 'ours', from: /([وى])([ً-ْ]*)ٕ/g, to: (_m, seat, v) => (seat === 'و' ? 'ؤ' : 'ئ') + v, ours: 14, tanzil: 0 },
  // U+06E4 on each word of a prostration passage, in the Complex's file only: all 26 in the 15 sajdah passages
  // (likely the line the Mushaf draws over those words; its glyph in the Complex's font was not checked here). Tanzil
  // marks the place with U+06E9 alone.
  { id: 'sajdah-overline', basis: 'observed', side: 'ours', from: /ۤ/g, to: '', ours: 26, tanzil: 0 },
  // Tanzil writes the sajdah sign U+06E9 and the saktah U+06DC after a space too (15 + 5).
  { id: 'mark-space-saktah-sajdah', basis: 'observed', side: 'tanzil', from: / ([ۜ۩])/g, to: '$1', ours: 0, tanzil: 20 },
  // The imala sign of 11:41 «مَجۡرٜىٰهَا»: U+065C in the Complex's file, U+06EA in Tanzil's.
  { id: 'imala-sign', basis: 'observed', side: 'ours', from: /ٜ/g, to: '۪', ours: 1, tanzil: 0 },
  // The ishmam sign of 12:11 «تَأۡمَ۬نَّا» (after meem with fatha, before noon): U+06EC in the Complex's file, U+06EB in
  // Tanzil's. U+06EC elsewhere (41:44, the same in both) is not touched.
  { id: 'ishmam-sign', basis: 'observed', side: 'ours', from: /(?<=مَ)۬(?=ن)/g, to: '۫', ours: 1, tanzil: 0 },
  // 2:72 «فَٱدَّٰرَٰٔتُمۡ»: the hamza after the superscript alef is U+0621 on the line in the Complex's file, U+0654 above
  // in Tanzil's; its sukun in both.
  { id: 'hamza-on-line', basis: 'observed', side: 'ours', from: /ٰءْ/g, to: 'ْٰٔ', ours: 1, tanzil: 0 },
]
type Basis = Rule['basis']
type Counts = Map<string, { ours: number; tanzil: number }>

/** A text in the comparison form: NFC, then each rule of the bases given, in order, for that side, then NFC. */
function apply(side: 'ours' | 'tanzil', text: string, key: string, bases: Basis[], basmala: Map<number, string>, counts?: Counts): string {
  let t = text.normalize('NFC')
  const tally = (id: string, n: number) => {
    if (!counts || !n) return
    const c = counts.get(id) ?? { ours: 0, tanzil: 0 }
    c[side] += n
    counts.set(id, c)
  }
  for (const r of RULES) {
    if (!bases.includes(r.basis) || (r.side !== side && r.side !== 'both')) continue
    let n = 0
    t = t.replace(r.from, (...m: string[]) => {
      n++
      return typeof r.to === 'function' ? r.to(...m) : r.to.replace(/\$(\d)/g, (_x, i) => m[Number(i)] ?? '')
    }).normalize('NFC')
    tally(r.id, n)
  }
  const [s, a] = key.split(':').map(Number)
  if (side === 'tanzil' && a === 1 && s !== 1 && s !== 9) {
    const ours = `${apply('ours', basmala.get(s) ?? '￿', `${s}:0`, bases, basmala)} `
    if (t.startsWith(ours)) {
      t = t.slice(ours.length)
      tally('basmala', 1)
    }
  }
  return t
}

// What is left after the table: data/hafs-tanzil-allowlist.json (committed, code points only), the coordinator's
// decision (relay/w1/QUEUE.md, section E). `word` is 1-based in the comparison form. pause-mark: the two words are the
// same once the pause marks U+06D6–U+06DC are removed, and the entry holds only those marks (empty: none). word-split
// and letters-marks: the whole differing span, ours against Tanzil's, U+0020 between words.
type Entry = { ayah: string; word: number; kind: 'pause-mark' | 'word-split' | 'letters-marks'; status: 'source-difference' | 'source-difference-unexplained'; ours: string; tanzil: string }
const ALLOW_FILE = path.join(ROOT, 'data/hafs-tanzil-allowlist.json')
const ALLOW = JSON.parse(fs.readFileSync(ALLOW_FILE, 'utf8')) as { counts: Record<string, number>; entries: Entry[] }
const PAUSE = /[ۖ-ۜ]/g
const hex = (s: string) => [...s].map((c) => c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ')
const pauseOf = (w: string) => hex((w.match(PAUSE) ?? []).join(''))

/** The differences of one ayah in the comparison form, as allowlist entries (without their status). */
function hunks(key: string, o: string, t: string): Omit<Entry, 'status'>[] {
  const ow = o.split(' ')
  const tw = t.split(' ')
  const out: Omit<Entry, 'status'>[] = []
  if (ow.length === tw.length) {
    ow.forEach((w, i) => {
      if (w === tw[i]) return
      if (w.replace(PAUSE, '') === tw[i].replace(PAUSE, '')) out.push({ ayah: key, word: i + 1, kind: 'pause-mark', ours: pauseOf(w), tanzil: pauseOf(tw[i]) })
      else out.push({ ayah: key, word: i + 1, kind: 'letters-marks', ours: hex(w), tanzil: hex(tw[i]) })
    })
    return out
  }
  // A different word count: one span, between the longest common start and end.
  let p = 0
  while (p < ow.length && p < tw.length && ow[p] === tw[p]) p++
  let e = 0
  while (e < ow.length - p && e < tw.length - p && ow[ow.length - 1 - e] === tw[tw.length - 1 - e]) e++
  const os = ow.slice(p, ow.length - e).join(' ')
  const ts = tw.slice(p, tw.length - e).join(' ')
  out.push({ ayah: key, word: p + 1, kind: os.replace(/ /g, '') === ts.replace(/ /g, '') ? 'word-split' : 'letters-marks', ours: hex(os), tanzil: hex(ts) })
  return out
}

describe('the allowlist of source differences (data/hafs-tanzil-allowlist.json)', () => {
  it('354 entries in 328 ayat: 352 pause marks, 15:7 a source difference, 17:7 unexplained; code points only', () => {
    const by = (k: string) => ALLOW.entries.filter((e) => e.kind === k).length
    expect([ALLOW.entries.length, by('pause-mark'), by('word-split'), by('letters-marks')]).toEqual([354, 352, 1, 1])
    expect(new Set(ALLOW.entries.map((e) => e.ayah)).size).toBe(328)
    expect(ALLOW.counts).toEqual({ 'pause-mark': 352, 'word-split': 1, 'letters-marks': 1, ayat: 328 })
    // 15:7 is a source difference (our text is the Complex's own); every other entry «فرق مصدر، لم يُفسَّر بعد».
    for (const e of ALLOW.entries) expect(e.status, `${e.ayah} ${e.word}`).toBe(e.ayah === '15:7' ? 'source-difference' : 'source-difference-unexplained')
    expect(ALLOW.entries.filter((e) => e.kind !== 'pause-mark').map((e) => `${e.ayah} ${e.word} ${e.kind}`)).toEqual(['15:7 1 word-split', '17:7 12 letters-marks'])
    for (const e of ALLOW.entries) {
      expect(`${e.ours}|${e.tanzil}`, e.ayah).toMatch(/^(?:[0-9A-F]{4}(?: [0-9A-F]{4})*)?\|(?:[0-9A-F]{4}(?: [0-9A-F]{4})*)?$/)
      if (e.kind === 'pause-mark') expect(`${e.ours} ${e.tanzil}`.trim().split(' ').every((c) => /^06D[6-9A-C]$/.test(c)), e.ayah).toBe(true)
    }
    // No Quranic text in the entries: code points only.
    expect(JSON.stringify(ALLOW.entries)).not.toMatch(ARABIC)
    // The check itself sees Arabic Extended-A and the presentation forms, not only the Arabic block.
    for (const c of ['\u08F0', '\uFB51', '\uFDF2', '\uFE8D']) expect(c).toMatch(ARABIC)
  })
})

describe.skipIf(!HAS_TANZIL)('against Tanzil\'s Uthmani (data/raw/tanzil, test-only, outside git)', () => {
  const raw = HAS_TANZIL ? fs.readFileSync(TANZIL) : Buffer.alloc(0)
  const lines = raw.toString('utf8').split('\n')
  const tanzil = new Map<string, string>()
  for (const l of lines) {
    const m = /^(\d+)\|(\d+)\|(.*)$/.exec(l)
    if (m) tanzil.set(`${m[1]}:${m[2]}`, m[3])
  }
  const ours = new Map<string, string>()
  const basmala = new Map<number, string>()
  for (const s of mushaf?.suras ?? []) {
    if (s.basmala) basmala.set(s.sura, s.basmala)
    for (const a of s.ayat) ours.set(`${s.sura}:${a.aya}`, ayahText(a))
  }

  it('is the file of its sidecar, verbatim: Version 1.1, its copyright block, 6,236 ayat in the Quran\'s order', () => {
    const side = JSON.parse(fs.readFileSync(SIDECAR, 'utf8'))
    expect(fileSha(TANZIL)).toBe(side.sha256)
    expect(side.bytes).toBe(raw.length)
    expect(side.source_url).toMatch(/^https:\/\/tanzil\.net\/pub\/download\/index\.php\?.*quranType=uthmani&outType=txt-2/)
    expect(lines).toContain('#  Tanzil Quran Text (Uthmani, Version 1.1)')
    expect(lines).toContain('#  License: Creative Commons Attribution 3.0')
    expect([...tanzil.keys()]).toEqual(KEYS)
  })

  // The comparison, computed once: every rule's count over the 6,236, and each ayah's class.
  const counts: Counts = new Map()
  const matched: string[] = []
  const observed: string[] = []
  const unexplained: string[] = []
  if (HAS_TANZIL)
    for (const k of KEYS) {
      const o = ours.get(k)!
      const t = tanzil.get(k)!
      apply('ours', o, k, ['documented', 'observed'], basmala, counts)
      apply('tanzil', t, k, ['documented', 'observed'], basmala, counts)
      if (apply('ours', o, k, ['documented'], basmala) === apply('tanzil', t, k, ['documented'], basmala)) matched.push(k)
      else if (apply('ours', o, k, ['documented', 'observed'], basmala) === apply('tanzil', t, k, ['documented', 'observed'], basmala)) observed.push(k)
      else unexplained.push(k)
    }
  const both = (k: string) => [apply('ours', ours.get(k)!, k, ['documented', 'observed'], basmala), apply('tanzil', tanzil.get(k)!, k, ['documented', 'observed'], basmala)]

  it('each convention applies exactly as many times as the table says, in each text', () => {
    for (const r of RULES) expect(counts.get(r.id) ?? { ours: 0, tanzil: 0 }, r.id).toEqual({ ours: r.ours, tanzil: r.tanzil })
    // The basmala of 112 suras is Tanzil's on the line of ayah 1, our basmala letter for letter (95 and 97 with the
    // shadda on the ba, in both).
    expect(counts.get('basmala')).toEqual({ ours: 0, tanzil: 112 })
  })

  it('3,530 ayat the same after the documented conventions; 2,378 more after the observed ones; 328 left', () => {
    expect(matched.length).toBe(3530)
    expect(observed.length).toBe(2378)
    expect(unexplained.length).toBe(328)
    expect(matched.length + observed.length + unexplained.length).toBe(6236)
  })

  it('every difference left is in the allowlist, by code points, and every entry of it is still a difference', () => {
    const found = unexplained.flatMap((k) => hunks(k, ...(both(k) as [string, string])))
    const listed = ALLOW.entries.map(({ status: _s, ...e }) => e)
    // Exactly the list: a new difference (another ayah, another word, another mark) fails, and so does a fixed one.
    expect(found).toEqual(listed)
  })

  it('15:7 one word in ours, two in Tanzil\'s; 17:7 a small waw and maddah in Tanzil\'s; the rest of each the same', () => {
    // 15:7: the Complex's first word «لَّوۡمَا» is one word; Tanzil writes it as two, «لَّوْ مَا». The rest the same.
    const [o15, t15] = both('15:7')
    expect(t15.replace(' ', '')).toBe(o15)
    expect(hex(t15.split(' ').slice(0, 2).join(' '))).toBe('0644 064E 0651 0648 0652 0020 0645 064E 0627')
    // 17:7: in «لِيَسُـُٔواْ» Tanzil has, after the sin with damma, a tatweel, a small waw U+06E5 and a maddah U+0653
    // that the Complex's file does not have («لِيَسُـۥٓـُٔوا۟»). The rest the same.
    const [o17, t17] = both('17:7')
    const extra = 'ـۥٓ'
    expect(t17.split(extra).length).toBe(2)
    expect(t17.replace(extra, '')).toBe(o17)
  })
})
