// Item A2 of 1.3 (add-on 0072-add160 §أ2; decisions-1.3 #49 (ب)): the tools of «معناه», HadeethEnc's Arabic explanation
// and benefits translated by method 2 (CLAUDE.md §1) for the hadiths the app shows by itself, in the 23 reviewed
// languages. No translation here: the scope, the row, the checker and the glossary.
//   - the scope (scripts/translate/sharh-scope.mjs): each set read from the app's own file; the 23 languages, never the
//     eight drafts nor Arabic; a hadith with a human explanation in a language is never in its scope; no weak hadith;
//   - the checker (scripts/translate/sharh-check.mjs checkSharhRow), every rule with a case that must fail: the Arabic
//     byte for byte and in scope; sentences, breaks and length; the script; the glossary; the hadith's own words kept in
//     Arabic in quotation marks (quoted, and an unquoted run); a quoted ayah by its human translation (whole) or its
//     transliteration (part); another hadith kept with its HadeethEnc number; any other long quote declared; the
//     exclamation mark (a verbatim human quote exempt, decisions-1.3 #47); the back-translation; the machine label;
//   - the file (checkSharh): order, duplicates, a row left out only with a reason (decision 37);
//   - the glossaries: a sharh section in the 23, every term a draft, every witness true of HadeethEnc's rows.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { withoutHumanQuotes } from '../../scripts/translate/check.mjs'
// @ts-expect-error a plain .mjs script
import { analyse, applyKeptMore, conjunctionForms, declaredProblems, DECLARED_MAX, DECLARED_MIN, glossaryWords, holdsRun, checkSharh, checkSharhRow, keptShare, KEPT_SHARE_MAX, NEAR_STRICT, OTHER_MIN, QUOTED_RUN, rebuildText, sentencesOf, sharhEntries, sharhGlossaryTerms, skeleton, UNQUOTED_RUN } from '../../scripts/translate/sharh-check.mjs'
// @ts-expect-error a plain .mjs script
import { arabicOf, hadithRows, scopeOf, scopeSets, sharhLangs } from '../../scripts/translate/sharh-scope.mjs'
// @ts-expect-error a plain .mjs script
import { buildRow } from '../../scripts/translate/sharh-m2.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl')) && fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
type Any = Record<string, any>
const T = 900_000

// A made-up hadith and explanation (not source texts), with a real ayah (112:1) and the real words of HadeethEnc 3018.
const ID = '999999'
const HADITH = 'عن رجل قال: قال النبي صلى الله عليه وسلم: «من صلى الصبح في جماعة كان في حفظ الله حتى يمسي».'
const SHARH = [
  'يخبر النبي صلى الله عليه وسلم أن من صلى الصبح في جماعة كان في حفظ الله حتى يمسي.',
  'وقوله: «في حفظ الله» أي: في رعايته وعنايته.',
  'والصلاة في الجماعة لها أجر عظيم، قال تعالى: {قُلْ هُوَ اللَّهُ أَحَدٌ}.',
].join(' ')
const KEPT1 = 'من صلى الصبح في جماعة كان في حفظ الله حتى يمسي'
const KEPT2 = 'في حفظ الله'
const HUMAN = 'Say, He is Allah, One.'
const EN = [`The Prophet ﷺ tells that «${KEPT1}».`, `His words «${KEPT2}» mean: in His care and protection.`, `Prayer in congregation has a great reward; the Almighty said: “${HUMAN}” [112:1].`]
const BACK = [`The Prophet ﷺ tells that «${KEPT1}» (kept in Arabic).`, `His words «${KEPT2}» (kept in Arabic) mean: in His care and protection.`, `Prayer in congregation has a great reward; the Almighty said: "${HUMAN}" [112:1].`]
const AYAH_WHOLE = { ar: 'قُلْ هُوَ اللَّهُ أَحَدٌ', sura: 112, aya: 1, whole: true, sourceKey: 'sahih_international', source: 'test', text: HUMAN }

function ctxFor(lang: string, ar: Any = { explanation: SHARH, hints: ['فضل صلاة الصبح في جماعة.'] }, meanings: Record<string, string> = { '112:1': `${HUMAN} And …` }) {
  const row = { id: ID, lang: 'ar', version: 'v1.7.0', hadeeth: HADITH, ...ar }
  return {
    gl: read(`scripts/translate/glossary/${lang}.json`),
    ar: (id: string) => (id === ID ? row : null),
    scope: new Map([[ID, ['sharh', 'benefits']]]),
    items: [{ id: ID, fields: ['sharh', 'benefits'], textShown: false }],
    meaning: (_l: string, q: { sura: number; aya: number }) => meanings[`${q.sura}:${q.aya}`] ?? '',
  }
}
async function rowFor(lang: string, field: 'sharh' | 'benefits', s: string[], b: string[], extra: Any = {}, ctx = ctxFor(lang)) {
  const a = ctx.ar(ID)!
  const A = await analyse(field === 'sharh' ? a.explanation : a.hints, ID, HADITH)
  return { ...buildRow(ID, field, a, { s, b, ...extra }, A, ctx.gl), ...(extra.raw ?? {}) } as Any
}
const errorsOf = async (r: Any, lang: string, ctx = ctxFor(lang)) => ((await checkSharhRow(r, lang, ctx)) as { errors: string[] }).errors
const joined = async (r: Any, lang: string, ctx = ctxFor(lang)) => (await errorsOf(r, lang, ctx)).join('\n')

describe.skipIf(!DATA)('A2: the scope, read from the app’s own files', () => {
  it('a hadith whose benefits the app hides (shared/incomplete-hadiths.json) has none to translate; its explanation stays', { timeout: T }, async () => {
    const { ar } = await hadithRows()
    const hidden = read('shared/incomplete-hadiths.json').benefits_hidden.map((x: Any) => x.id)
    expect(hidden).toEqual(['65405'])
    for (const id of hidden) {
      expect(arabicOf(ar.get(id), 'benefits'), id).toBeNull()
      expect(arabicOf(ar.get(id), 'sharh'), id).toBeTruthy()
    }
    expect(arabicOf(ar.get('66320'), 'benefits').length).toBeGreaterThan(0)
  })
  it('reads each set from its file, never typed', { timeout: T }, async () => {
    const sets = await scopeSets()
    expect(sets.wird.ids).toEqual(expect.arrayContaining(read('web/src/v2/wird/forty.json').forty.map((x: Any) => x.id)))
    for (const n of ['wudu', 'prayer', 'hajj']) expect(sets.lessons.ids).toEqual(expect.arrayContaining(Object.keys(read(`web/src/lessons/${n}-data.json`).hadith)))
    expect(sets.newMuslim.ids.sort()).toEqual([...new Set([...fs.readFileSync(path.join(ROOT, 'web/src/starter/new-muslim/path.json'), 'utf8').matchAll(/hadith:(\d+)/g)].map((m) => m[1]))].sort())
    expect(sets.starter.ids.length).toBe(new Set(Object.values(read('data/starter-stories.json').steps).flatMap((s: any) => s.stories)).size)
    expect(sets.mawaqif.ids.length).toBe(new Set(read('data/mawaqif.json').situations.flatMap((s: Any) => s.stages.flatMap((st: Any) => st.items.map((i: Any) => i.hadith)))).size)
    expect(sets.fasting.ids).toEqual(expect.arrayContaining(Object.values(read('data/fasting-days.json').reasons).map((r: any) => r.id)))
    expect(sets.reminders.ids).toEqual(expect.arrayContaining(Object.values(read('data/reminders.json').hadiths).map((r: any) => r.id)))
    expect(sets.seasons.ids).toEqual(expect.arrayContaining(read('data/calendar-events.json').events.map((e: Any) => e.hadith_id)))
    // the day's pool: the Worker's own count, less the excluded and the long ones
    const day = read('worker/src/config/hadith-day.json')
    expect(sets.daily.ids.length).toBeGreaterThan(day.tier1_ar - day.exclude_seq.length - day.long_seq.length - 1)
    expect(sets.daily.ids.length).toBeLessThanOrEqual(day.tier1_ar)
    for (const x of read('worker/src/config/hadith-day-exclude.json').ids) expect(sets.daily.ids).not.toContain(x.id)
  })

  it('is the 23 reviewed languages: never Arabic nor the eight drafts of decision 8', { timeout: T }, async () => {
    const langs = await sharhLangs()
    expect(langs).toHaveLength(23)
    for (const l of ['ar', 'am', 'yo', 'so', 'ta', 'ml', 'ha', 'ps', 'ku']) expect(langs).not.toContain(l)
  })

  it('never takes a hadith with a human explanation in the language, nor a weak one', { timeout: T }, async () => {
    const { ar, tr } = await hadithRows()
    for (const lang of ['en', 'fr', 'ms', 'ja']) {
      const s = await scopeOf(lang)
      expect(s.items.length).toBeGreaterThan(0)
      for (const it of s.items) {
        const t = tr.get(lang)?.get(it.id)
        expect(Boolean(t?.text && t?.explanation), `${lang} ${it.id}`).toBe(false)
        expect(['sahih', 'hasan', 'accepted']).toContain(ar.get(it.id).class)
      }
      for (const id of s.human) expect(tr.get(lang).get(id).explanation).toBe(true)
    }
  })
})

describe.skipIf(!DATA)('A2: the checker of the sharh rows', () => {
  it('finds the hadith’s own words (an unquoted run, a quoted span) and a whole ayah, and passes a faithful row', { timeout: T }, async () => {
    const A = await analyse(SHARH, ID, HADITH)
    expect(A.map((x: Any) => x.kept)).toEqual([[KEPT1], [KEPT2], []])
    expect(A[2].ayah).toEqual([{ ar: 'قُلْ هُوَ اللَّهُ أَحَدٌ', located: true, sura: 112, aya: 1, whole: true }])
    const r = await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] })
    expect(r.keptArabic).toEqual([KEPT1, KEPT2])
    expect(r.glossaryTerms).toEqual(['s.nabi', 's.salah', 's.saw', 's.taala'])
    expect(await errorsOf(r, 'en')).toEqual([])
  })

  it('folds a leading ف or و on the first word of a quoted span or a run at matching only, and rejects any other difference (decision 92)', { timeout: T }, async () => {
    const H = 'فأي بلد هذا قالوا الله ورسوله أعلم فقال أليس ذا الحجة قالوا بلى'
    expect(conjunctionForms('اي')).toEqual(['اي', 'فاي', 'واي'])
    expect(conjunctionForms('فاي')).toEqual(['فاي', 'اي', 'واي'])
    expect(holdsRun(' فاي بلد هذا ', ['اي', 'بلد', 'هذا'])).toBe(true)
    expect(holdsRun(' اي بلد هذا ', ['واي', 'بلد', 'هذا'])).toBe(true)
    expect(holdsRun(' فاي بلد هذا ', ['اي', 'بلد', 'ذاك'])).toBe(false)
    // only the first word folds: a conjunction inside the run is a difference
    expect(holdsRun(' اي بلد وهذا ', ['اي', 'بلد', 'هذا'])).toBe(false)
    // the quoted span «أي بلد هذا؟» (the hadith has «فأي») and «وأي بلد هذا؟», and the Companions' answer
    const A = await analyse('فسأل: «أي بلد هذا؟» ثم قال: «وأي بلد هذا؟» وأجابوا: «الله ورسوله أعلم».', ID, H)
    expect(A.flatMap((x: Any) => x.kept)).toEqual(['أي بلد هذا؟', 'وأي بلد هذا؟', 'الله ورسوله أعلم'])
    // any other difference is not the hadith's words
    const B = await analyse('فسأل: «أي بلد ذاك؟» وقال: «أي مدينة هذه؟» وقال: «أين بلد هذا؟».', ID, H)
    expect(B.flatMap((x: Any) => x.kept)).toEqual([])
    // an unquoted run of six words starting with a conjunction in the explanation
    const C = await analyse('ثم قال: وأليس ذا الحجة قالوا بلى نعم فسكتوا.', ID, 'أليس ذا الحجة قالوا بلى نعم فقال')
    expect(C.flatMap((x: Any) => x.kept)).toEqual(['وأليس ذا الحجة قالوا بلى نعم'])
    // the same words with a different second word are not a run
    const D = await analyse('ثم قال: وأليس هذا الحجة قالوا بلى نعم فسكتوا.', ID, 'أليس ذا الحجة قالوا بلى نعم فقال')
    expect(D.flatMap((x: Any) => x.kept)).toEqual([])
  })

  it('folds the conjunction on the first word of a quoted span only, not at a run inside it: another narration is not the hadith (review 5)', { timeout: T }, async () => {
    // 8394: «وفي رواية» brings another narration; its last three words differ from the hadith's «ثم يصلون ولا يتوضئون» by the ف alone
    const H = 'كان أصحاب رسول الله ينتظرون العشاء حتى تخفق رءوسهم ثم يصلون ولا يتوضئون'
    const A = await analyse('وفي رواية: «حتى إني لأسمع لأحدهم غطيطًا، ثم يقومون فيصلون ولا يتوضئون».', ID, H)
    expect(A.flatMap((x: Any) => x.kept)).toEqual([])
    expect(A.flatMap((x: Any) => x.other.map((o: Any) => o.ar))).toEqual(['حتى إني لأسمع لأحدهم غطيطًا، ثم يقومون فيصلون ولا يتوضئون'])
    // 4192: «فمن رآني في» inside the quote against the hadith's «من رآني في المنام»
    const B = await analyse('وفي لفظ: «إن الشيطان لا يستطيع أن يتشبه بي، فمن رآني في النوم فقد رآني».', ID, 'من رآني في المنام فسيراني في اليقظة لا يتمثل الشيطان بي')
    expect(B.flatMap((x: Any) => x.kept)).toEqual([])
    // the same three words opening the quote still fold
    const C = await analyse('وقوله: «فيصلون ولا يتوضئون» أي: بلا وضوء جديد.', ID, H)
    expect(C.flatMap((x: Any) => x.kept)).toEqual(['فيصلون ولا يتوضئون'])
  })

  it('refuses an Arabic that is not the data byte for byte, and a hadith out of scope', { timeout: T }, async () => {
    const r = await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] })
    expect(await joined({ ...r, ar: r.ar.replace('عظيم', 'عظيمٌ') }, 'en')).toMatch(/byte for byte/)
    expect(await joined(r, 'en', { ...ctxFor('en'), scope: new Map() })).toMatch(/not in the scope/)
  })

  it('wants one sentence per Arabic sentence, the breaks and the text rebuilt, and a length in the guard', { timeout: T }, async () => {
    expect(await joined(await rowFor('en', 'sharh', EN.slice(0, 2), BACK.slice(0, 2), { q: [AYAH_WHOLE] }), 'en')).toMatch(/count_mismatch/)
    expect(await joined(await rowFor('en', 'sharh', [EN[0], `«${KEPT2}».`, EN[2]], BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/length_ratio: sentence 2/)
    const r = await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] })
    expect(await joined({ ...r, breaks: [0, 1] }, 'en')).toMatch(/breaks should be/)
    expect(await joined({ ...r, text: EN.join(' ') + ' More.' }, 'en')).toMatch(/text is not/)
    // the benefits: one paragraph per benefit, the text a list
    const ctx = ctxFor('en', { explanation: SHARH, hints: ['فضل صلاة الصبح في جماعة.', 'الحرص على الصلاة.'] })
    expect(sentencesOf(['فضل صلاة الصبح في جماعة.', 'الحرص على الصلاة.'])).toEqual({ sentences: ['فضل صلاة الصبح في جماعة.', 'الحرص على الصلاة.'], breaks: [0, 1] })
    const b = await rowFor('en', 'benefits', ['The merit of the dawn prayer in congregation.', 'Keenness on the prayer.'], ['The merit of the dawn prayer in congregation.', 'Keenness on the prayer.'], {}, ctx)
    expect(b.text).toEqual(rebuildText('benefits', b.sentences, [0, 1]))
    expect(await errorsOf(b, 'en', ctx)).toEqual([])
  })

  it('keeps the hadith’s own words in Arabic, byte for byte, inside quotation marks: never translated', { timeout: T }, async () => {
    // the unquoted run translated
    const tr1 = ['The Prophet ﷺ tells that whoever prays the dawn prayer in congregation is under the protection of Allah until evening.', EN[1], EN[2]]
    expect(await joined(await rowFor('en', 'sharh', tr1, BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/sentence 1: the hadith's own words/)
    // kept, but with no quotation marks
    const tr2 = [`The Prophet ﷺ tells that ${KEPT1}.`, EN[1], EN[2]]
    expect(await joined(await rowFor('en', 'sharh', tr2, BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/sentence 1: the hadith's own words/)
    // in brackets, not quotation marks
    const tr2b = [`The Prophet ﷺ tells that (${KEPT1}).`, EN[1], EN[2]]
    expect(await joined(await rowFor('en', 'sharh', tr2b, BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/sentence 1: the hadith's own words/)
    // the quoted span translated
    const tr3 = [EN[0], 'His words “under the protection of Allah” mean: in His care and protection.', EN[2]]
    expect(await joined(await rowFor('en', 'sharh', tr3, BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/sentence 2: the hadith's own words «في حفظ الله»/)
    // the row's list must be the checker's
    const r = await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] })
    expect(await joined({ ...r, keptArabic: [KEPT1] }, 'en')).toMatch(/keptArabic should be/)
    expect(QUOTED_RUN).toBe(3)
    expect(UNQUOTED_RUN).toBe(6)
  })

  it('wants a kept span that stands twice in the Arabic sentence twice in the translation (decision 116: 65255 «ما لا يعنيه»)', { timeout: T }, async () => {
    const ar = 'وقال النبي صلى الله عليه وسلم: «في حفظ الله» أي: في رعايته، وأعاد قوله: «في حفظ الله» أي: في عنايته.'
    const c = ctxFor('en', { explanation: ar })
    const one = 'The Prophet ﷺ said: «في حفظ الله» that is, in His care, and he repeated: that is, in His protection.'
    const two = 'The Prophet ﷺ said: «في حفظ الله» that is, in His care, and he repeated: «في حفظ الله» that is, in His protection.'
    // once in the translation, twice in the Arabic: refused
    const short = await joined(await rowFor('en', 'sharh', [one], [one], {}, c), 'en', c)
    expect(short).toMatch(/«في حفظ الله» stand 2 times in the Arabic and 1 time\(s\) in Arabic inside quotation marks/)
    // twice, each in quotation marks: accepted
    expect(await errorsOf(await rowFor('en', 'sharh', [two], [two], {}, c), 'en', c)).toEqual([])
    // twice, the second without quotation marks: refused
    const bare = 'The Prophet ﷺ said: «في حفظ الله» that is, in His care, and he repeated: في حفظ الله that is, in His protection.'
    expect(await joined(await rowFor('en', 'sharh', [bare], [bare], {}, c), 'en', c)).toMatch(/stand 2 times/)
    // a span declared by keptMore (decision 114: 65255) counts the same: both occurrences, written twice
    const ar2 = 'بين النبي ﷺ أن من الكمال ابتعاده عن في حفظ الله أو عن غيره مما في حفظ الله من أمور الدين.'
    const c2 = ctxFor('en', { explanation: ar2 })
    const k = [{ ar: 'في حفظ الله', why: 'sentence' }]
    const t1 = 'The Prophet ﷺ made clear that part of perfection is to keep away from «في حفظ الله» or from others of what is in His care, of matters of the religion.'
    expect(await joined(await rowFor('en', 'sharh', [t1], [t1], { k }, c2), 'en', c2)).toMatch(/stand 2 times/)
    const t2 = 'The Prophet ﷺ made clear that part of perfection is to keep away from «في حفظ الله» or from others of what is «في حفظ الله», of matters of the religion.'
    expect(await joined(await rowFor('en', 'sharh', [t2], [t2], { k }, c2), 'en', c2)).not.toMatch(/stand 2 times/)
    // a word or two quoted and used again by the commentator in his own words is not a repeated kept span
    const ar3 = 'وقوله: «شحناء» أي عداوة، فإذا زالت الشحناء بينهما، فإن الشحناء تفسد القلوب، قوله: «شحناء» تكرر.'
    const c3 = ctxFor('en', { explanation: ar3 })
    const t3 = 'His words «شحناء» means enmity, so when the grudge between them is gone, since grudge corrupts hearts, his words «شحناء» are repeated.'
    expect(await joined(await rowFor('en', 'sharh', [t3], [t3], {}, c3), 'en', c3)).not.toMatch(/stand \d+ times/)
  })

  it('counts a short kept span the commentator quotes again, and an occurrence spelled with other marks (review 13)', { timeout: T }, async () => {
    // a word or two the commentator himself quotes twice: both stay in Arabic (rule (a)); bare, it stays his speech
    const ar = 'وقوله: «حفظ الله» أي رعايته، ثم أعاد: «حفظ الله» أي عنايته.'
    const c = ctxFor('en', { explanation: ar })
    const once = 'His words «حفظ الله» mean His care, then he repeated: Allah\'s keeping, that is, His protection.'
    const both = 'His words «حفظ الله» mean His care, then he repeated: «حفظ الله», that is, His protection.'
    expect(await joined(await rowFor('en', 'sharh', [once], [once], {}, c), 'en', c)).toMatch(/«حفظ الله» stand 2 times in the Arabic and 1 time\(s\)/)
    expect(await errorsOf(await rowFor('en', 'sharh', [both], [both], {}, c), 'en', c)).toEqual([])
    // a second occurrence of a three-word span spelled with other marks is the same words: kept as it is spelled there
    const ar2 = 'وقوله: «في حِفْظِ الله» أي رعايته، فمن كان في حفظ الله لم يضره شيء.'
    const c2 = ctxFor('en', { explanation: ar2 })
    const t1 = 'His words «في حِفْظِ الله» mean His care, so whoever is in Allah\'s keeping, nothing harms him.'
    expect(await joined(await rowFor('en', 'sharh', [t1], [t1], {}, c2), 'en', c2)).toMatch(/«في حِفْظِ الله» stand 2 times in the Arabic and 1 time\(s\)/)
    // the second spelling kept byte for byte (declared by keptMore, as the checker finds only the first): accepted
    const t2 = 'His words «في حِفْظِ الله» mean His care, so whoever is «في حفظ الله», nothing harms him.'
    const k2 = [{ ar: 'في حفظ الله', why: 'sentence' }]
    expect(await errorsOf(await rowFor('en', 'sharh', [t2], [t2], { k: k2 }, c2), 'en', c2)).toEqual([])
  })

  it('gives a whole ayah by its human translation from our data with its reference; a part by its transliteration (decision 48)', { timeout: T }, async () => {
    expect(await joined(await rowFor('en', 'sharh', EN, BACK), 'en')).toMatch(/has no ayahQuotes entry/)
    expect(await joined(await rowFor('en', 'sharh', EN, BACK, { q: [{ ...AYAH_WHOLE, text: 'Say, He is God, One.' }] }), 'en')).toMatch(/not in the sentence verbatim|not in sahih_international/)
    expect(await joined(await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] }), 'en', ctxFor('en', undefined, {}))).toMatch(/is not in sahih_international 112:1 in our data/)
    expect(await joined(await rowFor('en', 'sharh', [EN[0], EN[1], `Prayer in congregation has a great reward; the Almighty said: “${HUMAN}”.`], BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/no reference 112:1/)
    expect(await joined(await rowFor('en', 'sharh', [EN[0], EN[1], 'Prayer in congregation has a great reward; the Almighty said (qul huwa Allāhu aḥad) [112:1].'], BACK, { q: [{ ar: AYAH_WHOLE.ar, sura: 112, aya: 1, whole: false, translit: 'qul huwa Allāhu aḥad' }] }), 'en')).toMatch(/quoted whole: give its human translation/)
    // a part of 1:2: its transliteration in brackets, with its reference
    const ar = 'وفيه الثناء على الله، كما في قوله: {الْحَمْدُ لِلَّهِ رَبِّ}.'
    const ctx = ctxFor('en', { explanation: ar })
    const part = { ar: 'الْحَمْدُ لِلَّهِ رَبِّ', sura: 1, aya: 2, whole: false, translit: 'al-ḥamdu lillāhi rabbi' }
    const s = ['It holds praise of Allah, as in His words (al-ḥamdu lillāhi rabbi) [1:2].']
    expect(await errorsOf(await rowFor('en', 'sharh', s, s, { q: [part] }, ctx), 'en', ctx)).toEqual([])
    expect(await joined(await rowFor('en', 'sharh', ['It holds praise of Allah, as in His words: all praise is due to Allah, Lord [1:2].'], s, { q: [part] }, ctx), 'en', ctx)).toMatch(/transliteration/)
  })

  it('keeps another hadith quoted by its words in Arabic with its HadeethEnc number and link (decision 31)', { timeout: T }, async () => {
    const quote = 'يعجبه التيمن في تنعله وترجله وطهوره'
    const ar = `وكان من هديه التيامن، وفي حديث آخر: «${quote}».`
    const ctx = ctxFor('en', { explanation: ar })
    const A = await analyse(ar, ID, HADITH)
    expect(A[0].hadith[0].ids).toContain('3018')
    const ok = [`Starting with the right was his way; and in another hadith: «${quote}» (HadeethEnc 3018, https://hadeethenc.com/ar/browse/hadith/3018).`]
    const h = { kind: 'hadith', ar: quote, source: 'HadeethEnc', hadith: '3018', url: 'https://hadeethenc.com/ar/browse/hadith/3018' }
    expect(await errorsOf(await rowFor('en', 'sharh', ok, ok, { h: [h] }, ctx), 'en', ctx)).toEqual([])
    expect(await joined(await rowFor('en', 'sharh', ok, ok, {}, ctx), 'en', ctx)).toMatch(/is the text of HadeethEnc/)
    const tr = ['Starting with the right was his way; and in another hadith: “he liked to start with the right in putting on his sandals, combing and purifying” (HadeethEnc 3018, https://hadeethenc.com/ar/browse/hadith/3018).']
    expect(await joined(await rowFor('en', 'sharh', tr, tr, { h: [h] }, ctx), 'en', ctx)).toMatch(/not kept in Arabic/)
    expect(await joined(await rowFor('en', 'sharh', [`Starting with the right was his way; and in another hadith: «${quote}».`], ok, { h: [h] }, ctx), 'en', ctx)).toMatch(/carries no «HadeethEnc 3018»/)
  })

  it('keeps an unquoted, unabridged run of another hadith (WARN_RUN words) in Arabic with its number when the row names it unquoted (review 13: 66530)', { timeout: T }, async () => {
    const run = 'كان النبي صلى الله عليه وسلم يعجبه التيمن في تنعله وترجله وطهوره وفي شأنه كله'
    const lead = 'وكان من هديه التيامن في الأمور الشريفة كلها، وهو أدب حسن ينبغي للمسلم أن يحرص عليه في يومه وليلته، قالت عائشة:'
    const ar = `${lead} ${run}.`
    const ctx = ctxFor('en', { explanation: ar })
    const A = await analyse(ar, ID, HADITH)
    expect(A[0].hadith).toEqual([])
    expect(A[0].unquoted.map((y: Any) => y.ar)).toEqual([run])
    expect(A[0].unquoted[0].ids).toContain('3018')
    const url = 'https://hadeethenc.com/ar/browse/hadith/3018'
    const say = 'Starting with the right was his way in all noble matters, a good manner a Muslim should keep to in his day and night; Aisha said:'
    const ok = [`${say} «${run}» (HadeethEnc 3018, ${url}).`]
    const h = { kind: 'hadith', ar: run, source: 'HadeethEnc', hadith: '3018', url, unquoted: true }
    const r = await rowFor('en', 'sharh', ok, ok, { h: [h] }, ctx)
    const res = (await checkSharhRow(r, 'en', ctx)) as { errors: string[]; warnings: string[] }
    expect(res.errors).toEqual([])
    expect(res.warnings.join('\n')).not.toMatch(/unquoted/)
    // not named unquoted: the checker does not take it for another hadith quoted here
    expect(await joined(await rowFor('en', 'sharh', ok, ok, { h: [{ ...h, unquoted: undefined }] }, ctx), 'en', ctx)).toMatch(/not another hadith quoted here/)
    // named, but with no number and link in the sentence; or the wrong hadith
    const bare = [`${say} «${run}».`]
    expect(await joined(await rowFor('en', 'sharh', bare, bare, { h: [h] }, ctx), 'en', ctx)).toMatch(/carries no «HadeethEnc 3018»/)
    expect(await joined(await rowFor('en', 'sharh', ok, ok, { h: [{ ...h, hadith: '3014' }] }, ctx), 'en', ctx)).toMatch(/hadithQuotes for/)
    // abridged (a clause dropped, as 66511): not one run of the hadith, so it cannot be named (decision 116)
    const cut = 'كان النبي صلى الله عليه وسلم يعجبه التيمن وترجله وطهوره وفي شأنه كله'
    const ctx2 = ctxFor('en', { explanation: `${lead} ${cut}.` })
    const cutT = [`${say} «${cut}» (HadeethEnc 3018, ${url}).`]
    expect(await joined(await rowFor('en', 'sharh', cutT, cutT, { h: [{ ...h, ar: cut }] }, ctx2), 'en', ctx2)).toMatch(/not another hadith quoted here/)
  })

  it('wants any other long quote declared for what it is; a hadith with no number in our data leaves the row out (decision 37)', { timeout: T }, async () => {
    const q = 'العلم قبل القول والعمل في كل الأمور'
    const ar = `قال بعض أهل العلم: «${q}».`
    const ctx = ctxFor('en', { explanation: ar })
    const A = await analyse(ar, ID, HADITH)
    expect(A[0].other.map((x: Any) => x.ar)).toEqual([q])
    expect(q.split(' ').length).toBeGreaterThanOrEqual(OTHER_MIN)
    const s = ['Some scholars said: “Knowledge comes before speech and deed in all matters.”']
    expect(await joined(await rowFor('en', 'sharh', s, s, {}, ctx), 'en', ctx)).toMatch(/name what it is in otherQuotes/)
    expect(await joined(await rowFor('en', 'sharh', s, s, { o: [{ ar: q, kind: 'hadith', why: 'a narration' }] }, ctx), 'en', ctx)).toMatch(/name what it is in otherQuotes/)
    expect(await errorsOf(await rowFor('en', 'sharh', s, s, { o: [{ ar: q, kind: 'scholar', why: 'a saying of the scholars the explanation reports, not a hadith' }] }, ctx), 'en', ctx)).toEqual([])
  })

  it('holds each language to its script: no Latin in Urdu or Russian, no Arabic left untranslated, no four Arabic words carried over', { timeout: T }, async () => {
    const ar = 'والصلاة في الجماعة لها أجر عظيم.'
    const ctxU = ctxFor('ur', { explanation: ar })
    const ur = ['اور جماعت کے ساتھ نماز کا بڑا اجر ہے۔']
    const back = ['And prayer in congregation has a great reward.']
    expect(await errorsOf(await rowFor('ur', 'sharh', ur, back, {}, ctxU), 'ur', ctxU)).toEqual([])
    expect(await joined(await rowFor('ur', 'sharh', ['اور جماعت کے ساتھ نماز کا بڑا reward ہے۔'], back, {}, ctxU), 'ur', ctxU)).toMatch(/Latin letters in ur/)
    expect(await joined(await rowFor('ur', 'sharh', ['والصلاة في الجماعة لها اجر ہے۔'], back, {}, ctxU), 'ur', ctxU)).toMatch(/four words of the Arabic carried over/)
    const ctxR = ctxFor('ru', { explanation: ar })
    expect(await errorsOf(await rowFor('ru', 'sharh', ['Молитва в общине имеет великую награду.'], back, {}, ctxR), 'ru', ctxR)).toEqual([])
    expect(await joined(await rowFor('ru', 'sharh', ['Молитва в общине имеет великую reward награду.'], back, {}, ctxR), 'ru', ctxR)).toMatch(/Latin letters in ru/)
    const ctxE = ctxFor('en', { explanation: ar })
    expect(await joined(await rowFor('en', 'sharh', ['Prayer in congregation has a great reward (أجر عظيم).'], back, {}, ctxE), 'en', ctxE)).toMatch(/Arabic letters outside the kept Arabic/)
  })

  it('wants each glossary term in the glossary’s form, or its reason; glossaryTerms exactly the terms rendered', { timeout: T }, async () => {
    const ar = 'والصلاة في الجماعة لها أجر عظيم.'
    const ctx = ctxFor('en', { explanation: ar })
    const back = ['And prayer in congregation has a great reward.']
    expect(await joined(await rowFor('en', 'sharh', ['Worship in congregation has a great reward.'], back, {}, ctx), 'en', ctx)).toMatch(/«الصلاة» is not rendered by the glossary's «prayer»/)
    expect(await errorsOf(await rowFor('en', 'sharh', ['Worship in congregation has a great reward.'], back, { x: { 's.salah': 'test: the word is meant generally here' } }, ctx), 'en', ctx)).toEqual([])
    expect(await joined(await rowFor('en', 'sharh', ['Prayer in congregation has a great reward.'], back, { x: { 's.zakah': 'not here' } }, ctx), 'en', ctx)).toMatch(/termExceptions names s.zakah/)
    const r = await rowFor('en', 'sharh', ['Prayer in congregation has a great reward.'], back, {}, ctx)
    expect(await joined({ ...r, glossaryTerms: [] }, 'en', ctx)).toMatch(/glossaryTerms should be \["s.salah"\]/)
    expect(sharhGlossaryTerms('الصلاة', 'prayer', sharhEntries(ctx.gl))).toEqual(['s.salah'])
  })

  it('refuses an exclamation mark in our words, never in a verbatim human quote (decisions-1.3 #47)', { timeout: T }, async () => {
    expect(withoutHumanQuotes('He said: “Be patient!” and left.', [{ text: '“Be patient!”' }])).toBe('He said:   and left.')
    const loud = [EN[0], EN[1], `Prayer in congregation has a great reward! The Almighty said: “${HUMAN}” [112:1].`]
    expect(await joined(await rowFor('en', 'sharh', loud, BACK, { q: [AYAH_WHOLE] }), 'en')).toMatch(/an exclamation mark/)
    const human = 'Say, He is Allah, One!'
    const ctx = ctxFor('en', undefined, { '112:1': human })
    const ok = [EN[0], EN[1], `Prayer in congregation has a great reward; the Almighty said: “${human}” [112:1].`]
    expect(await errorsOf(await rowFor('en', 'sharh', ok, BACK, { q: [{ ...AYAH_WHOLE, text: human }] }, ctx), 'en', ctx)).toEqual([])
  })

  it('wants an English back-translation per sentence, the machine mark, and a draft with no reviewer', { timeout: T }, async () => {
    expect(await joined(await rowFor('en', 'sharh', EN, BACK.slice(0, 2), { q: [AYAH_WHOLE] }), 'en')).toMatch(/backSentences/)
    expect(await joined(await rowFor('en', 'sharh', EN, [BACK[0], 'His words mean: في رعايته.', BACK[2]], { q: [AYAH_WHOLE] }), 'en')).toMatch(/back-translation has Arabic/)
    const r = await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] })
    expect(await joined({ ...r, label: 'reviewed-mt' }, 'en')).toMatch(/ترجمة آلية/)
    expect(await joined({ ...r, reviewer: 'someone' }, 'en')).toMatch(/status draft with reviewer/)
  })
})

describe.skipIf(!DATA)('A2: rule 5c, the hadith’s words with the tense changed or a name between (review 14)', () => {
  // made-up hadiths and explanations in the three shapes review 14 found translated (8383, 65634, 66110)
  const H1 = 'عن رجل قال: كان النبي صلى الله عليه وسلم إذا قام من الليل أطال القيام في صلاته.'
  const E1 = 'يبين الحديث فضل قيام الليل، وأن النبي صلى الله عليه وسلم كان يطيل القيام في صلاته.'
  const H2 = 'عن رجل قال: صام رسول الله صلى الله عليه وسلم وهو مسافر.'
  const E2 = 'أخبر الرجل أن النبي صلى الله عليه وسلم صام وهو مسافر، وفيه جواز الصوم للمسافر.'
  const H3 = 'أن النبي صلى الله عليه وسلم لم يكن يرد هدية فيها طيب إلا قبلها.'
  const E3 = 'لم يكن النبي صلى الله عليه وسلم يرد هدية فيها عطر إلا قبلها وأثاب عليها.'
  const near = async (e: string, h: string) => (await analyse(e, ID, h)).flatMap((x: Any) => x.near.map((y: Any) => y.ar))
  it('finds the three shapes, which rule 5 (six words, or quoted) does not', { timeout: T }, async () => {
    expect(skeleton('يدير')).toBe(skeleton('ادار'))
    expect(await near(E1, H1)).toEqual(['يطيل القيام في صلاته']) // tense: أطال → يطيل
    expect(await near(E2, H2)).toEqual(['صام وهو مسافر']) // the name between, another name in the hadith
    expect(await near(E3, H3)).toEqual(['يرد هدية']) // five words with the name between
    for (const [e, h] of [[E1, H1], [E2, H2], [E3, H3]]) expect((await analyse(e, ID, h)).flatMap((x: Any) => x.kept)).toEqual([])
    // the explainer's own noun phrase is not a near run
    expect(await near('وفي الحديث استحباب إطالة القيام في صلاة الليل.', H1)).toEqual([])
  })
  it('does not ask for a copula with a place and a name, a compound name, or a list of the prayers’ names (the 117 review, 1.3.1)', { timeout: T }, async () => {
    // 65509: «كنا عند عمار» → «أنهم كانوا عند عمار بن ياسر»: a form of كان, a preposition and a name
    expect(await near('روى الراوي أنهم كانوا عند عمار بن ياسر رضي الله عنه في ذلك اليوم.', 'عن رجل قال: كنا عند عمار بن ياسر في يوم الشك.')).toEqual([])
    // 4505: «وما فينا صائم إلا رسول الله وعبد الله بن رواحة»: «عبد» belongs to the name
    expect(await near('وما فيهم صائم إلا النبي صلى الله عليه وسلم وعبد الله بن رواحة رضي الله عنه.', 'عن رجل قال: وما فينا صائم إلا رسول الله صلى الله عليه وسلم وعبد الله بن رواحة.')).toEqual([])
    // 10622: صلى بها الظهر والعصر والمغرب والعشاء والفجر → a list of names, the explainer's own ruling
    expect(await near('ويستحب صلاة الظهر، والعصر، والمغرب، والعشاء، وفجر يوم التاسع فيها.', 'عن رجل قال: فصلى بها الظهر والعصر والمغرب والعشاء والفجر ثم مكث.')).toEqual([])
    // the shapes of review 14 are still found
    expect(await near(E2, H2)).toEqual(['صام وهو مسافر'])
  })
  it('is an error in the languages Opus translates now, a warning elsewhere; keptMore or notOwn answers it', { timeout: T }, async () => {
    expect(NEAR_STRICT.has('so') && NEAR_STRICT.has('ha') && !NEAR_STRICT.has('en')).toBe(true)
    const c = (lang: string) => ctxFor(lang, { hadeeth: H2, explanation: E2 })
    const bare = 'Ninkii ayaa sheegay in Nabigu ﷺ soomay isagoo safar ku jira, waxaana ku jira bannaanaanta soonka musaafirka.'
    const kept = 'Ninkii ayaa sheegay in Nabigu ﷺ «صام وهو مسافر», waxaana ku jira bannaanaanta soonka musaafirka.'
    const rowOf = async (lang: string, t: string, extra: Any = {}) => {
      const A = await analyse(E2, ID, H2)
      return buildRow(ID, 'sharh', c(lang).ar(ID), { s: [t], b: [t], ...extra }, A, c(lang).gl) as Any
    }
    expect(await joined(await rowOf('so', bare), 'so', c('so'))).toMatch(/«صام وهو مسافر» is the hadith's own words with the tense changed or a name between/)
    const res = await checkSharhRow(await rowOf('en', 'The man told that the Prophet ﷺ fasted while travelling, and in it is the permission to fast for the traveller.'), 'en', c('en'))
    expect(res.errors.join('\n')).not.toMatch(/review 14/)
    expect(res.warnings.join('\n')).toMatch(/review 14/)
    const k = await rowOf('so', kept, { k: [{ ar: 'صام وهو مسافر', why: 'sentence' }] })
    expect(k.keptArabic).toEqual(['صام وهو مسافر'])
    expect(await joined(k, 'so', c('so'))).not.toMatch(/review 14/)
    // notOwn: named with why, it answers; without why, or a span the checker does not ask for, it is refused
    expect(await joined(await rowOf('so', bare, { n: [{ ar: 'صام وهو مسافر', why: 'test' }] }), 'so', c('so'))).not.toMatch(/review 14|notOwn/)
    expect(await joined(await rowOf('so', bare, { n: [{ ar: 'صام وهو مسافر', why: '' }] }), 'so', c('so'))).toMatch(/notOwn «صام وهو مسافر»: an Arabic span/)
    expect(await joined(await rowOf('so', bare, { n: [{ ar: 'جواز الصوم', why: 'test' }] }), 'so', c('so'))).toMatch(/notOwn «جواز الصوم»: the checker does not ask for it/)
  })
})

describe.skipIf(!DATA)('A2: what the row declares it keeps, ayah letters, and the leave threshold (decisions-1.3 #78, #79)', () => {
  const back1 = (t: string) => [t]
  it('accepts keptMore for each why (speech, citation, sentence) and counts it as kept Arabic in quotation marks', { timeout: T }, async () => {
    // speech: a speaker's words in the hadith, three words that the unquoted rule (six) would not see
    const ar1 = 'وقال النبي صلى الله عليه وسلم لأصحابه: الصبح نور للمؤمن في جماعة.'
    const c1 = ctxFor('en', { explanation: ar1 })
    const t1 = 'The Prophet ﷺ said to his companions: «الصبح نور للمؤمن» in congregation.'
    const k1 = [{ ar: 'الصبح نور للمؤمن', why: 'speech' }]
    expect((await analyse(ar1, ID, HADITH))[0].kept).toEqual([])
    const r1 = await rowFor('en', 'sharh', [t1], back1(t1), { k: k1 }, c1)
    expect(r1.keptArabic).toEqual(['الصبح نور للمؤمن'])
    expect(r1.keptMore).toEqual(k1)
    expect(await errorsOf(r1, 'en', c1)).toEqual([])
    // not translated: the same span without quotation marks, or translated, is refused as the found spans are
    const bad = 'The Prophet ﷺ said to his companions: dawn is light for the believer in congregation.'
    expect(await joined(await rowFor('en', 'sharh', [bad], back1(bad), { k: k1 }, c1), 'en', c1)).toMatch(/sentence 1: the hadith's own words «الصبح نور للمؤمن»/)
    // citation: no word of the hadith, but it follows «قوله»
    const ar2 = 'ومعنى قوله بركة وفضل أي زيادة الخير.'
    const c2 = ctxFor('en', { explanation: ar2 })
    const t2 = 'The meaning of His words «بركة وفضل» is an increase of good.'
    const r2 = await rowFor('en', 'sharh', [t2], back1(t2), { k: [{ ar: 'بركة وفضل', why: 'citation' }] }, c2)
    expect(await errorsOf(r2, 'en', c2)).toEqual([])
    // sentence: the hadith's own predicate restated, with a word of the hadith
    const ar3 = 'ويكون المصلي الذي أدى فريضة الصبح مع إخوانه في حفظ من الله وفي جماعة المسلمين إلى المساء بإذن ربه.'
    const c3 = ctxFor('en', { explanation: ar3 })
    const t3 = 'The one who prayed the dawn obligation together with his brothers is «في حفظ من الله وفي جماعة المسلمين» until the evening, by the leave of his Lord.'
    const r3 = await rowFor('en', 'sharh', [t3], back1(t3), { k: [{ ar: 'في حفظ من الله وفي جماعة المسلمين', why: 'sentence' }] }, c3)
    expect(await errorsOf(r3, 'en', c3)).toEqual([])
    // a keptMore that extends a span the checker found keeps one, longer span
    const A = await analyse(SHARH, ID, HADITH)
    const longer = 'يخبر النبي صلى الله عليه وسلم أن من صلى الصبح في جماعة كان في حفظ الله حتى يمسي'
    const m = applyKeptMore(A, [{ ar: longer, why: 'sentence' }], HADITH)
    expect(m.errors).toEqual([])
    expect(m.A[0].kept).toEqual([longer])
    expect(A[0].kept).toEqual([KEPT1])
    // a quote of the hadith's words with one word changed («ربه» for «الله»), found as «other» by the checker, is asked
    // for no otherQuotes once declared kept
    const ar4 = 'وقال له مبشرًا بما يناله المصلي من خير عظيم في يومه كله: «في حفظ ربه حتى يمسي» أي في رعايته إلى المساء.'
    const c4 = ctxFor('en', { explanation: ar4 })
    expect((await analyse(ar4, ID, HADITH))[0].other.map((o: Any) => o.ar)).toEqual(['في حفظ ربه حتى يمسي'])
    const t4 = 'And he said to him, giving him the good news of the great good the one who prays gains all his day: «في حفظ ربه حتى يمسي» meaning in His care until the evening.'
    expect(await joined(await rowFor('en', 'sharh', [t4], back1(t4), {}, c4), 'en', c4)).toMatch(/name what it is in otherQuotes/)
    const r4 = await rowFor('en', 'sharh', [t4], back1(t4), { k: [{ ar: 'في حفظ ربه حتى يمسي', why: 'speech' }] }, c4)
    expect(await errorsOf(r4, 'en', c4)).toEqual([])
  })

  it('still asks otherQuotes for a quote inside keptMore that is not the hadith’s words, and takes no «كقوله» as a citation', { timeout: T }, async () => {
    // one word of six is the hadith's («الصبح»): another text, maybe a report with no number in our data (decision 37)
    const ar = 'وقال له معلمًا إياه ما ينفعه في دينه ودنياه: «أد يا ابن آدم الصبح مع الناس» أي أدِّ صلاتك كاملة في وقتها.'
    const c = ctxFor('en', { explanation: ar })
    const t = 'And he said to him, teaching him what benefits him in his religion and his worldly life: «أد يا ابن آدم الصبح مع الناس» meaning perform your prayer in full at its time.'
    const r = await rowFor('en', 'sharh', [t], back1(t), { k: [{ ar: 'أد يا ابن آدم الصبح مع الناس', why: 'speech' }] }, c)
    expect(await joined(r, 'en', c)).toMatch(/name what it is in otherQuotes/)
    // «كقوله» brings in another text to compare: a span after it with no word of the hadith is not kept
    const ar2 = 'وهذا كقوله في الحديث الآخر: «بركة وفضل» أي زيادة الخير.'
    const c2 = ctxFor('en', { explanation: ar2 })
    const t2 = 'This is like his saying in the other hadith: «بركة وفضل», meaning an increase of good.'
    const r2 = await rowFor('en', 'sharh', [t2], back1(t2), { k: [{ ar: 'بركة وفضل', why: 'citation' }] }, c2)
    expect(await joined(r2, 'en', c2)).toMatch(/shares no word with the hadith's text and does not follow «قوله\/لقوله»/)
  })

  it('refuses a keptMore that is not in the sentence, shares no word with the hadith, or has no known why', { timeout: T }, async () => {
    const ar = 'وقال النبي صلى الله عليه وسلم لأصحابه: الصبح نور للمؤمن في جماعة.'
    const c = ctxFor('en', { explanation: ar })
    const t = 'The Prophet ﷺ said to his companions: «الصبح نور للمؤمن» in congregation.'
    const ok = await rowFor('en', 'sharh', [t], back1(t), { k: [{ ar: 'الصبح نور للمؤمن', why: 'speech' }] }, c)
    expect(await joined({ ...ok, keptMore: [{ ar: 'الصبح نور للمؤمنين', why: 'speech' }] }, 'en', c)).toMatch(/not in the Arabic sentences byte for byte/)
    expect(await joined({ ...ok, keptMore: [{ ar: 'الصبح نور للمؤمن', why: 'because' }] }, 'en', c)).toMatch(/why is one of speech \| citation \| sentence/)
    // shares no word with the hadith and does not follow «قوله»
    const ar2 = 'ومعنى هذا بركة وفضل أي زيادة الخير.'
    const c2 = ctxFor('en', { explanation: ar2 })
    const t2 = 'The meaning of this is «بركة وفضل», an increase of good.'
    const r2 = await rowFor('en', 'sharh', [t2], back1(t2), { k: [{ ar: 'بركة وفضل', why: 'citation' }] }, c2)
    expect(await joined(r2, 'en', c2)).toMatch(/shares no word with the hadith's text and does not follow «قوله\/لقوله»/)
    // a row that does not declare it still fails on the same Arabic letters
    expect(await joined({ ...ok, keptMore: undefined, keptArabic: [] }, 'en', c)).toMatch(/Arabic letters outside the kept Arabic/)
  })

  it('exempts the declared ayah letters from the four-word rule only when they are the ayah’s own bytes in our data (decisions 62, 78)', { timeout: T }, async () => {
    // six words of 2:158: the four-word rule would refuse them, the exemption takes them as the ayah's own letters
    const q158 = fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((r: Any) => r.sura === 2 && r.aya === 158).text
    const own = q158.split(' ').slice(1, 7).join(' ') // «إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ», the ayah's bytes
    const marks = own.replace('مِن ', 'مِنْ ') // the same words with the explanation's marks
    expect(marks).not.toBe(own)
    const arS = `وفيه أن السعي من الشعائر، كما في قوله: {${marks}}.`
    const cS = ctxFor('ur', { explanation: arS })
    const pS = { ar: marks, sura: 2, aya: 158, whole: false, translit: own }
    const tS = (x: string) => `اس میں ہے کہ سعی شعائر میں سے ہے، جیسے اس کے فرمان «${x}» [2:158] میں۔`
    const bS = ["It holds that the sa'y is among the rites, as in His words \"inna as-safa wal-marwata min sha'a'iri Allah\" [2:158]."]
    expect(await errorsOf(await rowFor('ur', 'sharh', [tS(own)], bS, { q: [pS] }, cS), 'ur', cS)).toEqual([])
    // the same words with the explanation's marks («مِنْ»), not the ayah's bytes («مِن»): not exempt
    expect(await joined(await rowFor('ur', 'sharh', [tS(marks)], bS, { q: [{ ...pS, translit: marks }] }, cS), 'ur', cS)).toMatch(/four words of the Arabic carried over/)
    const ar = 'وفيه الثناء على الله، كما في قوله: {الْحَمْدُ لِلَّهِ رَبِّ}.'
    const c = ctxFor('ur', { explanation: ar })
    const part = { ar: 'الْحَمْدُ لِلَّهِ رَبِّ', sura: 1, aya: 2, whole: false, translit: 'الْحَمْدُ لِلَّهِ رَبِّ' }
    const t = 'اس میں اللہ کی ثنا ہے، جیسے اس کے فرمان «الْحَمْدُ لِلَّهِ رَبِّ» [1:2] میں۔'
    const back = ['It holds praise of Allah, as in His words "al-hamdu lillahi rabbi" [1:2].']
    const r = await rowFor('ur', 'sharh', [t], back, { q: [part] }, c)
    expect(await errorsOf(r, 'ur', c)).toEqual([])
    // four Arabic words that are not the ayah's: still refused
    const wrong = { ...part, translit: 'قوله الْحَمْدُ لِلَّهِ رَبِّ' }
    const t2 = 'اس میں اللہ کی ثنا ہے، جیسے اس کے فرمان «قوله الْحَمْدُ لِلَّهِ رَبِّ» [1:2] میں۔'
    expect(await joined(await rowFor('ur', 'sharh', [t2], back, { q: [wrong] }, c), 'ur', c)).toMatch(/four words of the Arabic carried over/)
  })

  it('measures the share of kept Arabic words and refuses a row above half (decision 79)', { timeout: T }, async () => {
    expect(KEPT_SHARE_MAX).toBe(0.5)
    const A = await analyse(SHARH, ID, HADITH)
    const share = keptShare(A)
    expect(share).toBeGreaterThan(0.2)
    expect(share).toBeLessThan(0.5)
    // a sentence that is the hadith itself
    const ar = `قال: ${KEPT1}. وفي هذا فضل.`
    const c = ctxFor('en', { explanation: ar })
    expect(keptShare(await analyse(ar, ID, HADITH))).toBeGreaterThan(0.5)
    const t = [`He said: «${KEPT1}».`, 'In this is a merit.']
    expect(await joined(await rowFor('en', 'sharh', t, t, {}, c), 'en', c)).toMatch(/kept_share 0\.\d+: more than half of the Arabic words stay in Arabic: leave the row out/)
    expect(await errorsOf(await rowFor('en', 'sharh', EN, BACK, { q: [AYAH_WHOLE] }), 'en')).toEqual([])
  })
})

describe.skipIf(!DATA)('A2: an ayah kept as the hadith’s words, and a declared part of an ayah, beside their human translation (the Sonnet crossCheck, 1.3.1)', () => {
  const H2 = 'عن رجل قال: قرأ النبي صلى الله عليه وسلم: {قُلْ هُوَ اللَّهُ أَحَدٌ} ثم سكت.'
  // the human translations of 65:3 and 39:10 in our data (Sahih International; hausa_gummi, QuranEnc)
  const S65_3 = 'And will provide for him from where he does not expect. And whoever relies upon Allah - then He is sufficient for him. Indeed, Allah will accomplish His purpose. Allah has already set for everything a [decreed] extent.'
  const S39_10 = 'Say, "O My servants who have believed, fear your Lord. For those who do good in this world is good, and the earth of Allah is spacious. Indeed, the patient will be given their reward without account."'
  const HA65_3 = "Kuma Ya arzũta shi daga inda bã ya zato. Kuma wanda ya dõgara ga Allah, to, Allah ne Ma'ishinsa. Lalle Allah Mai iyar da umurninSa ne. Haƙĩƙa Allah Ya sanyama'auni ga dukan kõme."
  const build = async (ar: string, s: string[], extra: Any, ctx: Any) => buildRow(ID, 'sharh', ctx.ar(ID), { s, b: s, ...extra }, await analyse(ar, ID, ctx.ar(ID).hadeeth), ctx.gl) as Any
  it('6b: lets an ayah the hadith itself quotes, kept in Arabic, carry its human translation and reference', { timeout: T }, async () => {
    const ar = 'ثم قرأ في ذلك المجلس سورة قصيرة، فقال: (قُلْ هُوَ اللَّهُ أَحَدٌ).'
    const ctx = ctxFor('en', { explanation: ar, hadeeth: H2 }, { '112:1': HUMAN })
    expect((await analyse(ar, ID, H2))[0].kept).toEqual(['قُلْ هُوَ اللَّهُ أَحَدٌ'])
    const q = { ar: 'قُلْ هُوَ اللَّهُ أَحَدٌ', sura: 112, aya: 1, whole: true, kept: true, sourceKey: 'sahih_international', text: HUMAN }
    const s = [`Then he recited a short surah in that gathering, and said: «قُلْ هُوَ اللَّهُ أَحَدٌ» (“${HUMAN}” [112:1]).`]
    expect(await errorsOf(await build(ar, s, { q: [q] }, ctx), 'en', ctx)).toEqual([])
    expect(await joined(await build(ar, ['Then he recited a short surah in that gathering, and said: «قُلْ هُوَ اللَّهُ أَحَدٌ» [112:1].'], { q: [q] }, ctx), 'en', ctx)).toMatch(/not in the sentence verbatim/)
    expect(await joined(await build(ar, s, { q: [{ ...q, kept: undefined }] }, ctx), 'en', ctx)).toMatch(/which the Arabic does not quote/)
    expect(await joined(await build(ar, s, { q: [{ ...q, sura: 113 }] }, ctx), 'en', ctx)).toMatch(/is not 113:1 whole/)
    // the review of 710d237d2: the text is the WHOLE human translation of the ayah, not a piece of a longer one
    const longer = ctxFor('en', { explanation: ar, hadeeth: H2 }, { '112:1': `${HUMAN} And …` })
    expect(await joined(await build(ar, s, { q: [q] }, longer), 'en', longer)).toMatch(/is not the whole of sahih_international 112:1 in our data/)
  })
  it('6c: lets a part of an ayah the checker does not find be declared, kept in Arabic beside the part of its human translation', { timeout: T }, async () => {
    const ar = 'والأمر بيد الله، وقد جعل لكل شيء قدراً.'
    const TX = 'Allah has already set for everything a [decreed] extent'
    const ctx = ctxFor('en', { explanation: ar }, { '65:3': S65_3 })
    const q = { ar: 'قد جعل لكل شيء قدراً', sura: 65, aya: 3, whole: false, declared: true, sourceKey: 'sahih_international', text: TX }
    const s = [`The matter is in the hand of Allah, and «قد جعل لكل شيء قدراً» (${TX}) [65:3].`]
    expect(await errorsOf(await build(ar, s, { q: [q] }, ctx), 'en', ctx)).toEqual([])
    expect(await joined(await build(ar, ['The matter is in the hand of Allah, and قد جعل لكل شيء قدراً (' + TX + ') [65:3].'], { q: [q] }, ctx), 'en', ctx)).toMatch(/not kept in Arabic, byte for byte/)
    expect(await joined(await build(ar, s, { q: [{ ...q, text: 'Allah has set a measure' }] }, ctx), 'en', ctx)).toMatch(/not in the sentence verbatim|not in sahih_international/)
    expect(await joined(await build(ar, s, { q: [{ ...q, sura: 1, aya: 2 }] }, ctx), 'en', ctx)).toMatch(/is not the words of 1:2 in order/)
  })
  // the independent review of 710d237d2: 6c let any phrase that also stands in some ayah go untranslated by citing it
  it('6c, tightened: refuses a two-word part with a one-word gloss (the review’s first row)', { timeout: T }, async () => {
    const ar = 'والصبر عظيم الأجر، فهو بغير حساب.'
    const ctx = ctxFor('en', { explanation: ar }, { '39:10': S39_10 })
    const q = { ar: 'بغير حساب', sura: 39, aya: 10, whole: false, declared: true, sourceKey: 'sahih_international', text: 'account' }
    const s = ['Patience has a great reward, and it is «بغير حساب» (account) [39:10].']
    expect(await joined(await build(ar, s, { q: [q] }, ctx), 'en', ctx)).toMatch(/has 2 words: a declared part is 3 words or more/)
  })
  it('6c, tightened: refuses a gloss that does not answer the part, «Haƙĩƙa» for «جعل لكل شيء» (the review’s second row)', { timeout: T }, async () => {
    const ar = 'والأمر بيد الله، وقد جعل لكل شيء قدراً.'
    const ctx = ctxFor('ha', { explanation: ar }, { '65:3': HA65_3 })
    const q = { ar: 'جعل لكل شيء', sura: 65, aya: 3, whole: false, declared: true, sourceKey: 'hausa_gummi', text: 'Haƙĩƙa' }
    const s = ["Al'amari gaba ɗaya yana hannun Allah, kuma «جعل لكل شيء» (Haƙĩƙa) qadari [65:3]."]
    expect(await joined(await build(ar, s, { q: [q] }, ctx), 'ha', ctx)).toMatch(/its gloss «Haƙĩƙa» is \d+% of the translation for \d+% of the ayah/)
    // the gloss the published row gives (ha 3232:benefits) answers the part
    const good = { ...q, ar: 'قد جعل لكل شيء قدراً', text: "Haƙĩƙa Allah Ya sanyama'auni ga dukan kõme" }
    expect(declaredProblems(good, HA65_3, glossaryWords(ctx.gl))).toEqual([])
  })
  it('6c, tightened: refuses a long part, even with a fitting gloss (the review’s third row)', { timeout: T }, async () => {
    const span = 'يا عباد الذين آمنوا اتقوا للذين أحسنوا في هذه الدنيا'
    const ar = `وقد قال تعالى: ${span}.`
    const ctx = ctxFor('en', { explanation: ar }, { '39:10': S39_10 })
    const tx = 'O My servants who have believed, fear your Lord. For those who do good in this world is good'
    const q = { ar: span, sura: 39, aya: 10, whole: false, declared: true, sourceKey: 'sahih_international', text: tx }
    const s = [`The Almighty said: «${span}» (${tx}) [39:10].`]
    const e = await joined(await build(ar, s, { q: [q] }, ctx), 'en', ctx)
    expect(e).toMatch(/has 10 words: a declared part is 8 words at most/)
    expect(e).toMatch(/leaves out «ربكم», which is neither الله nor a glossary word/)
  })
  it('6c, tightened: the word left out, the gloss’s place, and one declared part a sentence', { timeout: T }, async () => {
    const gw = glossaryWords(read('scripts/translate/glossary/en.json'))
    const q65 = { ar: 'قد جعل لكل شيء قدراً', sura: 65, aya: 3, whole: false, declared: true, sourceKey: 'sahih_international', text: 'Allah has already set for everything a [decreed] extent' }
    expect(declaredProblems(q65, S65_3, gw)).toEqual([])
    // a gloss from another place of the ayah, near the part's length
    expect(declaredProblems({ ...q65, text: 'And will provide for him from where he does not expect' }, S65_3, gw).join('\n')).toMatch(/does not stand in the translation where the part stands/)
    // a gloss cut inside a word
    expect(declaredProblems({ ...q65, text: 'already set for everything a [decreed] exten' }, S65_3, gw).join('\n')).toMatch(/is not whole words of the translation/)
    // a word left out that is neither الله nor a glossary word
    const q39 = { ar: 'إنما يوفى أجرهم بغير حساب', sura: 39, aya: 10, whole: false, declared: true, sourceKey: 'sahih_international', text: 'Indeed, the patient will be given their reward without account' }
    expect(declaredProblems(q39, S39_10, gw).join('\n')).toMatch(/leaves out «الصابرون»/)
    expect(DECLARED_MIN).toBe(3)
    expect(DECLARED_MAX).toBe(8)
    // two declared parts in one sentence: shown to the reviewer
    const ar = 'وقد جعل لكل شيء قدراً، ويوفى الصابرون أجرهم بغير حساب.'
    const ctx = ctxFor('en', { explanation: ar }, { '65:3': S65_3, '39:10': S39_10 })
    const q39b = { ar: 'يوفى الصابرون أجرهم بغير حساب', sura: 39, aya: 10, whole: false, declared: true, sourceKey: 'sahih_international', text: 'the patient will be given their reward without account' }
    const s = [`And «قد جعل لكل شيء قدراً» (${q65.text}) [65:3], and «يوفى الصابرون أجرهم بغير حساب» (${q39b.text}) [39:10].`]
    const r = (await checkSharhRow(await build(ar, s, { q: [q65, q39b] }, ctx), 'en', ctx)) as { errors: string[]; warnings: string[] }
    expect(r.errors.join('\n')).not.toMatch(/declared part/)
    expect(r.warnings.join('\n')).toMatch(/2 declared parts of ayat in one sentence/)
  })
})

describe.skipIf(!DATA)('A2: the file and the real data', () => {
  it('checks a file: order, duplicates, and a row left out only with a reason', { timeout: T }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sharh-'))
    const s = await scopeOf('en')
    const id = s.items[0].id
    fs.writeFileSync(path.join(dir, 'en.json'), JSON.stringify({ lang: 'en', set: 'sharh', rows: [], left: [{ id: `${id}:sharh`, reason: '' }, { id: '1:sharh', reason: 'x' }] }))
    const r = (await checkSharh({ quiet: true, only: ['en'], dir })) as { errors: string[] }
    expect(r.errors.join('\n')).toMatch(/left out with no reason/)
    expect(r.errors.join('\n')).toMatch(/1:sharh: left out but not in scope/)
    fs.writeFileSync(path.join(dir, 'en.json'), JSON.stringify({ lang: 'en', set: 'sharh', rows: [], left: [{ id: `${id}:sharh`, reason: 'it quotes a hadith our data does not hold (decision 37)' }] }))
    expect(((await checkSharh({ quiet: true, only: ['en'], dir })) as { errors: string[] }).errors).toEqual([])
    fs.rmSync(dir, { recursive: true })
  })

  it('keeps the hadith’s words in a real explanation that retells it (HadeethEnc 3024)', { timeout: T }, async () => {
    const { ar } = await hadithRows()
    const A = await analyse(ar.get('3024').explanation, '3024')
    expect(A[0].kept[0]).toMatch(/^فقبله، فقال: إني أعلم أنك حجر/)
  })

  it('has a sharh section in the 23 glossaries, every term a draft, every witness true of HadeethEnc’s rows', { timeout: T }, async () => {
    const rows = new Map<string, string>()
    for (const l of fs.readFileSync(path.join(ROOT, 'data/processed/hadith.jsonl'), 'utf8').split('\n')) {
      if (!l.includes('"lang":"fr"') && !l.includes('"lang":"ur"')) continue
      const r = JSON.parse(l)
      if (r.explanation) rows.set(`${r.lang}|${r.id}`, [r.explanation, ...(r.hints ?? [])].join('\n').toLocaleLowerCase())
    }
    for (const lang of await sharhLangs()) {
      const gl = read(`scripts/translate/glossary/${lang}.json`)
      expect(gl.sharh?.status, lang).toBe('draft')
      const terms = Object.entries(gl.sharh.terms) as [string, Any][]
      expect(terms.length, lang).toBe(42)
      for (const [k, t] of terms) {
        expect(t.status, `${lang} ${k}`).toBe('draft')
        expect(typeof t.render === 'string' && t.render.length > 0).toBe(true)
        if (t.hadeethenc && (lang === 'fr' || lang === 'ur'))
          for (const id of t.hadeethenc.ids) expect(rows.get(`${lang}|${id}`), `${lang} ${k} ${id}`).toContain(t.hadeethenc.usage.toLocaleLowerCase())
      }
    }
  })
})
