// Decision 156: six or more words of the Muyassar's Arabic that are an ayah's wording in another sura, with no quote marker,
// are still ayah wording: quoted, never translated (scripts/translate/muyassar-quran-scan.mjs, and check.mjs for a row).
// Made-up Arabic words stand for the ayat (not source texts); one test reads the real data when it is there.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { crossSuraRuns, quranRunIndex, quotedSpans, humanQuoteSpans, rowRuns, scanAll, reportMd, loadQuran, windowEdits, WINDOW_EDITS, EDGE_PARTICLE } from '../../scripts/translate/muyassar-quran-scan.mjs'
// @ts-expect-error a plain .mjs script
import { checkMuyassarRow, humanQuoteArErrors, AR_PENDING_LANGS, muyassarEntries, muyassarGlossaryTerms } from '../../scripts/translate/check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
// Without data/processed (GitHub's runners: gate-web.yml) these tests skip, as the other data tests do (add-on 0072-add260).
const HAVE_QURAN = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
const rows = [
  { sura: 2, aya: 1, text: 'اول ثاني ثالث رابع خامس سادس سابع' },
  { sura: 2, aya: 2, text: 'ثامن تاسع عاشر' },
  { sura: 9, aya: 1, text: 'كلمة اولى كلمة ثانيه كلمة ثالثه كلمة رابعه' },
]
const idx = quranRunIndex(rows)

describe('A1 batch 31 (decision 156): the Muyassar against the whole Quran', () => {
  it('indexes six-word keys that run on across the ayat of a sura, and not across suras', () => {
    expect(idx.get('اول ثاني ثالث رابع خامس سادس')).toEqual(new Set(['2:1']))
    expect(idx.get('ثالث رابع خامس سادس سابع ثامن')).toEqual(new Set(['2:1', '2:2']))
    expect([...idx.keys()].some((k) => k.includes('عاشر') && k.includes('كلمة'))).toBe(false)
  })

  it('finds a run of six words that is an ayah of another sura, however far it runs on', () => {
    const ar = 'وقال لهم اول ثاني ثالث رابع خامس سادس سابع ثم ذهبوا'
    const runs = crossSuraRuns(ar, '9:5', idx)
    expect(runs).toHaveLength(1)
    expect(runs[0].words.join(' ')).toBe('اول ثاني ثالث رابع خامس سادس سابع')
    expect(runs[0].refs).toEqual(['2:1'])
  })

  it('leaves out five words, a run in the row\'s own sura, and a run made only of the ayat the text explains', () => {
    expect(crossSuraRuns('اول ثاني ثالث رابع خامس', '9:5', idx)).toEqual([])
    expect(crossSuraRuns('اول ثاني ثالث رابع خامس سادس', '2:7', idx)).toEqual([])
    const own = new Set('اول ثاني ثالث رابع خامس سادس'.split(' '))
    expect(crossSuraRuns('اول ثاني ثالث رابع خامس سادس', '9:5', idx, { ownWords: own })).toEqual([])
  })

  it('leaves out a run the row quotes: a partial quote, a human quote of that ayah, or the Arabic bytes kept', () => {
    const ayahText = (ref: string) => rows.find((r) => `${r.sura}:${r.aya}` === ref)?.text
    const q = { idx, ayahText, ownWordsOf: () => new Set<string>() }
    const ar = 'قال اول ثاني ثالث رابع خامس سادس سابع'
    const base = { id: 'quran:9:5', ar, text: 'Er sagte: (awwal thani …).' }
    expect(rowRuns(base, q)).toHaveLength(1)
    expect(rowRuns({ ...base, partialQuotes: [{ ref: '2:1', ar: 'اول ثاني ثالث رابع خامس سادس سابع' }] }, q)).toEqual([])
    expect(rowRuns({ ...base, humanQuotes: [{ kind: 'ayah', ref: '2:1' }] }, q)).toEqual([])
    expect(rowRuns({ ...base, text: 'Er sagte: اول ثاني ثالث رابع خامس سادس سابع.' }, q)).toEqual([])
    expect(quotedSpans({ partialQuotes: ['2:1'] }, ayahText)[0].words).toHaveLength(7)
  })

  it.skipIf(!HAVE_QURAN)('the row checker: an error in a new or changed row, a warning in a published one as it is', async () => {
    const AR = 'وقال اول ثاني ثالث رابع خامس سادس سابع لقومه.'
    const DE = ['Und er sagte zu seinem Volk etwas, das sie nicht verstanden und das sie ablehnten.']
    const ayahText = (ref: string) => rows.find((r) => `${r.sura}:${r.aya}` === ref)?.text
    const gl = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/translate/glossary/de.json'), 'utf8'))
    const row = { id: 'quran:1:1', ar: AR, sentences: DE, text: DE[0], backSentences: ['And he said to his people something that they did not understand and that they rejected.'], backTranslation: 'And he said to his people something that they did not understand and that they rejected.', glossaryTerms: muyassarGlossaryTerms(AR, DE[0], muyassarEntries(gl)), mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null }
    const ctx = (published: string | null) => ({ gl, source: () => AR, ayah: () => ({ ar: 'نص', en: null }), scope: new Set(['quran:1:1']), publishedText: () => published, quranScan: async () => ({ idx, ayahText, ownWordsOf: () => new Set<string>() }) })
    const changed = (await checkMuyassarRow(row, 'de', ctx(null))) as { errors: string[]; warnings: string[] }
    expect(changed.errors.join()).toMatch(/also ayah wording of 2:1.*decision 156/)
    const pub = (await checkMuyassarRow(row, 'de', ctx(DE[0]))) as { errors: string[]; warnings: string[] }
    expect(pub.errors.join()).not.toMatch(/decision 156/)
    expect(pub.warnings.join()).toMatch(/decision 156.*\[published\]/)
    const quoted = { ...row, partialQuotes: [{ ref: '2:1', ar: 'اول ثاني ثالث رابع خامس سادس سابع' }] }
    expect(((await checkMuyassarRow(quoted, 'de', ctx(null))) as { errors: string[] }).errors.join()).not.toMatch(/decision 156/)
  })

  it('writes a report per language, and finds the named cases in the real data (43:40 against 2:272)', () => {
    expect(reportMd({ de: { scanned: 2, found: [{ id: 'quran:9:5', where: 'published', runs: [{ run: 'اول ثاني', words: 6, refs: ['2:1'] }] }] } })).toMatch(/## de\n\n- 9:5 \(published\): «اول ثاني» \(6 words\), also 2:1/)
    if (!fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))) return
    const q = loadQuran()
    const muy = q.muyassar.get('quran:43:40') as string
    const runs = crossSuraRuns(muy, '43:40', q.idx)
    expect(runs.some((r: { refs: string[] }) => r.refs.includes('2:272'))).toBe(true)
  })

  it('review 31: the Muyassar restating its own ayah within two word edits is the window\'s, not a quote of another sura', () => {
    expect(WINDOW_EDITS).toBe(2)
    // the explained ayah's own six words and one word of the Muyassar (11:25 «… إلى قومه فقال», 29:16 «… تعلمون ما»)
    const own = 'اول ثاني ثالث رابع خامس'.split(' ')
    expect(windowEdits('اول ثاني ثالث رابع خامس سادس'.split(' '), own)).toBe(1)
    expect(crossSuraRuns('قال اول ثاني ثالث رابع خامس سادس', '9:5', idx, { ownSeq: own })).toEqual([])
    // «و»/«ف» before a word and «في ما» / «فيما» cost no edit
    expect(windowEdits(['وقال', 'فيما', 'كانوا'], ['قال', 'في', 'ما', 'كانوا'])).toBe(0)
    // three edits or more: another ayah's wording, quoted (41:38 against 7:206, which decision 156 names)
    expect(crossSuraRuns('قال اول ثاني ثالث رابع خامس سادس', '9:5', idx, { ownSeq: ['اول', 'ثاني', 'ثالث'] })).toHaveLength(1)
  })

  it('review 31: an interjection between dashes does not cut a run (decision 101: 7:155 «لن نؤمن لك -يا موسى- حتى نرى الله جهرة», 2:55)', () => {
    const runs = crossSuraRuns('قال اول ثاني ثالث -يا قوم- رابع خامس سادس ثم ذهب', '9:5', idx)
    expect(runs).toHaveLength(1)
    expect(runs[0].words.join(' ')).toBe('اول ثاني ثالث رابع خامس سادس')
    if (!fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))) return
    const q = loadQuran()
    const found = crossSuraRuns(q.muyassar.get('quran:7:155') as string, '7:155', q.idx, { ownSeq: q.ownSeqOf('quran:7:155') })
    expect(found.some((r: { refs: string[] }) => r.refs.includes('2:55'))).toBe(true)
    // the restated window passes in the real data: 29:16 quotes its six words, and «ما» after them is the Muyassar's
    expect(crossSuraRuns(q.muyassar.get('quran:29:16') as string, '29:16', q.idx, { ownSeq: q.ownSeqOf('quran:29:16') })).toEqual([])
  })
})

describe('A1 batch 32 (decision 156, triage §1.4): an edge particle that opens the Muyassar\'s next clause is not wording', () => {
  const ar = 'قال اول ثاني ثالث رابع خامس سادس ولا'
  const wideIdx = quranRunIndex([...rows, { sura: 5, aya: 1, text: 'ثاني ثالث رابع خامس سادس ولا اخر' }])
  const ayahText = (ref: string) => ({ '2:1': 'اول ثاني ثالث رابع خامس سادس سابع' })[ref]
  it('a run of seven whose last word is «و…» is quoted by the six', () => {
    const row = { id: 'quran:9:5', ar, text: 'x', humanQuotes: [{ ref: '2:1' }] }
    const runs = crossSuraRuns(ar, '9:5', wideIdx, { quoted: quotedSpans(row, ayahText) })
    expect(runs).toEqual([])
    // no quote: the run is there
    expect(crossSuraRuns(ar, '9:5', wideIdx, {}).length).toBe(1)
    // an edge word that is not a particle is not tolerated
    const idx2 = quranRunIndex([...rows, { sura: 5, aya: 1, text: 'ثاني ثالث رابع خامس سادس جديد' }])
    expect(crossSuraRuns('قال اول ثاني ثالث رابع خامس سادس جديد', '9:5', idx2, { quoted: quotedSpans(row, ayahText) })).toHaveLength(1)
  })
  it('a word that only begins with «و» or «ف» is the other ayah\'s wording, not an edge particle (review 32)', () => {
    const row = { id: 'quran:9:5', ar: 'x', text: 'x', humanQuotes: [{ ref: '2:1' }] }
    for (const edge of ['في', 'فيها', 'والأرض', 'وجوه']) {
      const idx3 = quranRunIndex([...rows, { sura: 5, aya: 1, text: `ثاني ثالث رابع خامس سادس ${edge} اخر` }])
      expect(crossSuraRuns(`قال اول ثاني ثالث رابع خامس سادس ${edge}`, '9:5', idx3, { quoted: quotedSpans(row, ayahText) })).toHaveLength(1)
    }
    for (const edge of ['ولا', 'فما', 'ثم', 'وقد']) {
      const idx4 = quranRunIndex([...rows, { sura: 5, aya: 1, text: `ثاني ثالث رابع خامس سادس ${edge} اخر` }])
      expect(crossSuraRuns(`قال اول ثاني ثالث رابع خامس سادس ${edge}`, '9:5', idx4, { quoted: quotedSpans(row, ayahText) })).toEqual([])
    }
    expect(EDGE_PARTICLE.test('ولا') && !EDGE_PARTICLE.test('في')).toBe(true)
  })
})

/** The published rows in which decision 245 (b) brings out a run (scan-249-findings): 37:22–23, 21:98, 3:5 and 22:7, with or without «و»/«ف». */
const KNOWN_245 = {
  ms: ['10:30', '16:27', '16:28', '20:7', '37:161', '37:162', '37:163', '44:36'],
  pt: ['10:30', '16:27', '16:28', '20:7', '37:162', '37:163'],
  ur: ['37:161', '37:162'],
  de: ['10:30', '16:27', '16:28', '20:7', '37:161', '37:162', '37:163', '44:36'],
}

describe('A1 batch 33 (decision 163): a human quote covers the run by its `ar`, not by the whole ayah', () => {
  // made-up words stand for the ayah and the Muyassar (not source texts)
  const ayah = 'اول ثاني ثالث رابع خامس سادس سابع'
  const ayahText = (ref: string) => ({ '2:1': ayah })[ref]
  const ar = 'قال اول ثاني ثالث رابع خامس سادس ثم ذهبوا'
  const q = { idx, ayahText, ownWordsOf: () => new Set<string>() }
  const hq = (a?: string, edge?: string) => ({ kind: 'ayah', ref: '2:1', ...(a ? { ar: a } : {}), ...(edge ? { edge } : {}) })
  const run = (humanQuotes: unknown[]) => rowRuns({ id: 'quran:9:5', ar, text: 'x', humanQuotes }, q)

  it('an `ar` that covers the six words quotes the run; a shorter one leaves it a run; no `ar` is still the whole ayah', () => {
    expect(run([hq('اول ثاني ثالث رابع خامس سادس')])).toEqual([])
    expect(run([hq('اول ثاني ثالث رابع خامس')])).toHaveLength(1)
    expect(run([hq('ثاني ثالث رابع خامس سادس سابع')])).toHaveLength(1)
    expect(run([hq()])).toEqual([])
  })

  it('the `ar` of entries side by side in the ayah are one span (42:11 says «لكم من أنفسكم أزواجا» and «لتسكنوا إليها وجعل» by two quotes)', () => {
    expect(run([hq('اول ثاني ثالث'), hq('رابع خامس سادس')])).toEqual([])
    expect(run([hq('اول ثاني ثالث'), hq('خامس سادس')])).toHaveLength(1)
    expect(humanQuoteSpans([hq('اول ثاني ثالث'), hq('رابع خامس')], ayahText)).toEqual([{ words: ['اول', 'ثاني', 'ثالث', 'رابع', 'خامس'], edge: [] }])
  })

  it('a declared `edge` word beside `ar` may stay outside (15:86 «شيء», 57:19 «أولئك»), and only that word', () => {
    expect(run([hq('ثاني ثالث رابع خامس سادس', 'اول')])).toEqual([])
    expect(run([hq('ثاني ثالث رابع خامس سادس')])).toHaveLength(1)
    expect(run([hq('ثالث رابع خامس سادس', 'اول')])).toHaveLength(1)
    // the edge particle of review 32 may go at the other end with the declared one
    const wide = quranRunIndex([...rows, { sura: 5, aya: 1, text: 'اول ثاني ثالث رابع خامس سادس ولا اخر' }])
    const p = { id: 'quran:9:5', ar: 'قال اول ثاني ثالث رابع خامس سادس ولا', text: 'x' }
    expect(rowRuns({ ...p, humanQuotes: [hq('ثاني ثالث رابع خامس سادس', 'اول')] }, { ...q, idx: wide })).toEqual([])
  })

  it('review 33: the edge goes on its own side, beside the span, and an `ar` that is not the ayah\'s words covers nothing', () => {
    // two made-up ayat of other suras: the span's words then «اول»; «اول» then the span's words from its middle
    const more = quranRunIndex([...rows, { sura: 7, aya: 1, text: 'ثاني ثالث رابع خامس سادس اول' }, { sura: 8, aya: 1, text: 'اول ثالث رابع خامس سادس سابع' }])
    const at = (a: string, hqs: unknown[]) => rowRuns({ id: 'quran:9:5', ar: a, text: 'x', humanQuotes: hqs }, { ...q, idx: more })
    const left = hq('ثاني ثالث رابع خامس سادس', 'اول')
    // «اول» stands before the span in 2:1: it may not go at the run's other end, where it is 7:1's word, translated
    expect(at('قال ثاني ثالث رابع خامس سادس اول ثم', [left])).toHaveLength(1)
    // nor before words that do not begin the span (8:1)
    expect(at('قال اول ثالث رابع خامس سادس سابع ثم', [hq('ثاني ثالث رابع خامس سادس سابع', 'اول')])).toHaveLength(1)
    // on its own side, before the span's first words, it goes
    expect(at('قال اول ثاني ثالث رابع خامس سادس ثم', [left])).toEqual([])
    expect(humanQuoteSpans([left], ayahText)).toEqual([{ words: ['ثاني', 'ثالث', 'رابع', 'خامس', 'سادس'], edge: ['اول'], lo: 'اول' }])
    // an `ar` that is not consecutive words of the ayah hides no run
    expect(run([hq('اول ثاني ثالث رابع خامس سادس قال')])).toHaveLength(1)
    expect(humanQuoteSpans([hq('قال اول ثاني')], ayahText)).toEqual([])
  })

  it('the row checker reads `ar`: missing is an error (Hausa too, decision 180), whole consecutive words of the ayah, the whole ayah for a whole-ayah quote, the edge beside it', () => {
    const base = { sura: 2, aya: 1, text: 'x' }
    const shownWhole = 'x'
    expect(humanQuoteArErrors(base, 'de', shownWhole, ayah).join()).toMatch(/no `ar`.*decision 163/)
    expect(AR_PENDING_LANGS).toEqual([])
    expect(humanQuoteArErrors(base, 'ha', shownWhole, ayah).join()).toMatch(/no `ar`.*decision 163/)
    expect(humanQuoteArErrors({ ...base, ar: 'ثالث رابع', span: true }, 'de', 'xx', ayah)).toEqual([])
    expect(humanQuoteArErrors({ ...base, ar: 'ثالث خامس', span: true }, 'de', 'xx', ayah).join()).toMatch(/not whole consecutive words/)
    // a quote of the whole ayah as the app shows it says the whole ayah
    expect(humanQuoteArErrors({ ...base, ar: 'ثالث رابع' }, 'de', 'x', ayah).join()).toMatch(/whole ayah/)
    expect(humanQuoteArErrors({ ...base, ar: ayah }, 'de', 'x', ayah)).toEqual([])
    // an edge: one word, a span, beside `ar`
    expect(humanQuoteArErrors({ ...base, ar: 'ثالث رابع', span: true, edge: 'ثاني' }, 'de', 'xx', ayah)).toEqual([])
    expect(humanQuoteArErrors({ ...base, ar: 'ثالث رابع', span: true, edge: 'سادس' }, 'de', 'xx', ayah).join()).toMatch(/not the word beside/)
    expect(humanQuoteArErrors({ ...base, ar: 'ثالث رابع', edge: 'ثاني' }, 'de', 'xx', ayah).join()).toMatch(/edge/)
  })

  it('in the real data: the languages carry `ar` on every quote, and no run is left that `ar` does not cover', () => {
    if (!fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))) return
    const per = scanAll({ langs: ['ms', 'de', 'pt', 'ur'] })
    for (const l of ['ms', 'de', 'pt', 'ur']) {
      expect(per[l].noAr, l).toBe(0)
      // ms 6:90 is the one known run of decision 156 left in a published file; and the runs decision 245 (b) brings out (a «و»/«ف» at the
      // head of the run, scan-249-findings), which the next sweeps fix: they are listed by name, so that any other one still fails here
      const known = new Set(['ms 6:90', ...KNOWN_245[l as keyof typeof KNOWN_245].map((a) => `${l} ${a}`)])
      expect(per[l].found.filter((f: { id: string }) => !known.has(`${l} ${f.id.replace('quran:', '')}`)), l).toEqual([])
    }
  })
})

describe('decision 245 (b): a «و»/«ف» at the head of the run is read without it against the whole Quran (as 201 (b) in the own scan)', () => {
  // the source's text of 3:5 and 20:7 (source أ), and the Muyassar's for 20:7 (the Hausa batch 95 review)
  const A35 = 'إِنَّ اللَّهَ لَا يَخْفَىٰ عَلَيْهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ'
  const A207 = 'وَإِن تَجْهَرْ بِالْقَوْلِ فَإِنَّهُ يَعْلَمُ السِّرَّ وَأَخْفَى'
  const M207 = 'وإن تجهر - أيها الرسول - بالقول، فتعلنه أو تخفه، فإن الله لا يخفى عليه شيء، يعلم السر وما هو أخفى من السر مما تحدِّث به نفسك.'
  const ix = quranRunIndex([{ sura: 3, aya: 5, text: A35 }, { sura: 20, aya: 7, text: A207 }])
  const texts: Record<string, string> = { '3:5': A35, '20:7': A207 }
  const q207 = { idx: ix, ayahText: (ref: string) => texts[ref], ownWordsOf: () => new Set(), ownSeqOf: () => [] }

  it('20:7 «فإن الله لا يخفى عليه شيء» is 3:5 «إن الله لا يخفى عليه شيء»: six words, declared by a quote of 3:5', () => {
    const runs = crossSuraRuns(M207, '20:7', ix)
    expect(runs.map((r: { words: string[] }) => r.words.join(' '))).toEqual(['فإن الله لا يخفى عليه شيء'])
    expect(runs[0].refs).toEqual(['3:5'])
    expect(rowRuns({ id: 'quran:20:7', ar: M207, text: 'x' }, q207)).toHaveLength(1)
    expect(rowRuns({ id: 'quran:20:7', ar: M207, text: 'x', humanQuotes: [{ kind: 'ayah', ref: '3:5', ar: 'إِنَّ اللَّهَ لَا يَخْفَىٰ عَلَيْهِ شَيْءٌ', span: true }] }, q207)).toEqual([])
  })

  it('and the ayah\'s «وإن …» for the Muyassar\'s «إن …»: the index reads the key without its «و»', () => {
    const runs = crossSuraRuns('قال: إن تجهر بالقول فإنه يعلم السر، ثم قال', '3:5', ix)
    expect(runs.map((r: { words: string[] }) => r.words.join(' '))).toEqual(['إن تجهر بالقول فإنه يعلم السر'])
  })
})
