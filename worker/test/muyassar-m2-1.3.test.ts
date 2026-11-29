// Item A1, batches 1 and 2 (decisions-1.3 #28 (ب)): al-Tafsir al-Muyassar translated by method 2 (CLAUDE.md §1) into Malay,
// German, Portuguese and Urdu, as a draft (data/method2/muyassar/<lang>.json), shown only after an independent review.
//   - the checker (scripts/translate/check.mjs checkMuyassarRow): the Arabic of data/processed byte for byte, the batch's
//     scope, the structural guard (sentences, length, script), the glossary's renderings, the human translation of a
//     quoted ayah, no exclamation mark, the back-translation, the machine label;
//   - a hadith the Muyassar quotes by its words stays in Arabic, the Muyassar's bytes, in quotation marks, with its
//     reference (decisions-1.3 #31);
//   - the publish script (scripts/translate/publish-muyassar-m2.mjs) writes only what passed the review and the checker,
//     with label reviewed-mt, and never deletes or replaces a file, except our own files named in --replace (#32);
//   - against the data: every draft passes the checker and the app's own guard (worker/src/explain.ts alignedCheck);
//     batch 2 is Juz' 29 and Juz' 28 whole, batch 3 Juz' 27 and Juz' 26 (but 55:13 in ms and de), and one Muyassar
//     text has one translation in a language.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { MUYASSAR_BACKLOG_LANGS, MUYASSAR_LANGS, MUYASSAR_RATIO, ayahWordsOf, checkMuyassar, checkMuyassarRow, hadithHumanOf as hadithHumanOfRow, humanHadithText, muyassarEntries, muyassarGlossaryTerms, partOfMarked, partialQuotesOf, shownMeaning, splitSentences, withoutHadith } from '../../scripts/translate/check.mjs'
// @ts-expect-error a plain .mjs script
import { HELD_IDS, passedKeys, publishMuyassar, replaceKeys } from '../../scripts/translate/publish-muyassar-m2.mjs'
// @ts-expect-error a plain .mjs script
// @ts-expect-error a plain .mjs script
import { buildRow } from '../../scripts/translate/muyassar-m2.mjs'
// @ts-expect-error a plain .mjs script
import { BACKLOG_144, SCAN_207, batchSets, scopeOf } from '../../scripts/translate/muyassar-scope.mjs'
import { alignedCheck, languageCheck } from '../src/explain'
import { meaningOf } from '../../web/src/v2/cards/decks'
import { hadithHumanOf } from '../../web/src/quran/reviewed'
import { ALL_LANGS } from '../../shared/langs'
import { registerPack } from '../../web/src/i18n/pack-core'
import { TOOLS, fill } from '../../web/src/v2/daily/strings-tools'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))

// decision 163: each humanQuotes entry names the Arabic it says; these tests quote real ayat of the data by a human text of their own
let realAyah: Map<string, string> | null = null
// Without data/processed (GitHub's runners: gate-web.yml) these tests skip, as the other data tests do (add-on 0072-add260).
const HAVE_QURAN = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
const ayahOf = (ref: string) => {
  if (!HAVE_QURAN) return '' // a describe's body calls it at collection; its tests skip below
  if (!realAyah) {
    realAyah = new Map()
    for (const l of fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l); realAyah.set(`${r.sura}:${r.aya}`, r.text) }
  }
  return realAyah.get(ref) as string
}

type Row = Record<string, unknown> & { id: string; ar: string; sentences: string[] }

// A made-up Muyassar-like text (not a source text): three sentences, four glossary terms.
const AR = 'قال الرسول لأصحابه: أقيموا الصلاة. وأخبرهم أن الجنة حق؛ وأن الله غفور رحيم.'
const AYAH = 'نص آية مصطنع للاختبار وحده'
const DE = ['Der Gesandte sagte zu seinen Gefährten: Verrichtet das Gebet.', 'Und er teilte ihnen mit, dass das Paradies wahr ist;', 'und dass Allah vergebend und barmherzig ist.']
const BACK = ['The Messenger said to his companions: Perform the prayer.', 'And he told them that Paradise is true;', 'and that Allah is forgiving and merciful.']

function ctxFor(lang: string, sources: Record<string, string>, meanings: Record<string, string> = {}) {
  return {
    gl: read(`scripts/translate/glossary/${lang}.json`),
    source: (id: string) => sources[id] ?? null,
    ayah: (id: string) => (sources[id] ? { ar: AYAH, en: null } : null),
    scope: new Set(Object.keys(sources)),
    meaning: (_l: string, q: { sura: number; aya: number }) => meanings[`${q.sura}:${q.aya}`] ?? '',
  }
}
function row(lang: string, id: string, ar: string, sentences: string[], back: string[], extra: Record<string, unknown> = {}): Row {
  const gl = read(`scripts/translate/glossary/${lang}.json`)
  const text = sentences.join(' ')
  return {
    id,
    ar,
    sentences,
    text,
    backSentences: back,
    backTranslation: back.join(' '),
    glossaryTerms: muyassarGlossaryTerms(ar, text, muyassarEntries(gl)),
    mark: 'machine',
    label: 'ترجمة آلية',
    status: 'draft',
    reviewer: null,
    ...extra,
  }
}
const errorsOf = async (r: Row, lang: string, ctx: ReturnType<typeof ctxFor>) => ((await checkMuyassarRow(r, lang, ctx)) as { errors: string[] }).errors
/** Decision 65: the app's guard (alignedCheck) is read without a partial quote the row declares in `partialQuotes` and
 *  keeps as the ayah's Arabic bytes (Urdu, decision 62), as a kept hadith is read without its Arabic (decision 31): those
 *  bytes, and only those (what the checker's partialQuotesOf finds and sets aside), are taken out before the check and
 *  the rest is checked. They become spaces of their own length, so the length guard still reads the row as written. */
async function sentencesForGuard(r: Row, lang: string, ctx: Record<string, unknown> = {}): Promise<string[]> {
  const { exempt } = (await partialQuotesOf(r, lang, ctx)) as { exempt: string[] }
  return exempt.length ? r.sentences.map((s) => exempt.reduce((a, w) => a.split(w).join(' '.repeat(w.length)), s)) : r.sentences
}

describe('A1 batch 1: the checker of the Muyassar drafts', () => {
  const ctx = ctxFor('de', { 'quran:1:1': AR })

  it('splits the Arabic as the app does, and passes a faithful row', async () => {
    expect(splitSentences(AR)).toHaveLength(3)
    const r = row('de', 'quran:1:1', AR, DE, BACK)
    expect(r.glossaryTerms).toEqual(['m.allah', 'm.jannah', 'm.rasul', 'm.salah'])
    expect(await errorsOf(r, 'de', ctx)).toEqual([])
  })

  it('refuses an Arabic that is not the data byte for byte, and an ayah outside the batch', async () => {
    expect((await errorsOf(row('de', 'quran:1:1', AR.replace('حق', 'حقّ'), DE, BACK), 'de', ctx)).join()).toMatch(/byte for byte/)
    expect((await errorsOf(row('de', 'quran:1:2', AR, DE, BACK), 'de', { ...ctx, source: () => AR })).join()).toMatch(/not in the batch/)
  })

  it('refuses a sentence count or a length out of the guard, and an exclamation mark', async () => {
    expect((await errorsOf(row('de', 'quran:1:1', AR, DE.slice(0, 2), BACK.slice(0, 2)), 'de', ctx)).join()).toMatch(/count_mismatch/)
    expect((await errorsOf(row('de', 'quran:1:1', AR, [DE[0], 'Ja;', DE[2]], BACK), 'de', ctx)).join()).toMatch(/length_ratio: sentence 2/)
    expect((await errorsOf(row('de', 'quran:1:1', AR, [DE[0], DE[1], 'und dass Allah vergebend und barmherzig ist!'], BACK), 'de', ctx)).join()).toMatch(/exclamation/)
  })

  it('wants the glossary’s rendering of each term, or the reason it is not one here', async () => {
    const garden = [DE[0], 'Und er teilte ihnen mit, dass der Garten wahr ist;', DE[2]]
    expect((await errorsOf(row('de', 'quran:1:1', AR, garden, BACK), 'de', ctx)).join()).toMatch(/الجنة.*Paradies/)
    expect(await errorsOf(row('de', 'quran:1:1', AR, garden, BACK, { termExceptions: { 'm.jannah': 'a garden of this world here' } }), 'de', ctx)).toEqual([])
    const r = row('de', 'quran:1:1', AR, DE, BACK)
    expect((await errorsOf({ ...r, glossaryTerms: ['m.allah'] }, 'de', ctx)).join()).toMatch(/glossaryTerms should be/)
  })

  it('wants a back-translation per sentence and the machine label', async () => {
    expect((await errorsOf(row('de', 'quran:1:1', AR, DE, BACK.slice(0, 1)), 'de', ctx)).join()).toMatch(/backSentences/)
    expect((await errorsOf({ ...row('de', 'quran:1:1', AR, DE, BACK), label: 'reviewed-mt' }, 'de', ctx)).join()).toMatch(/ترجمة آلية/)
  })

  it('refuses any Latin letter in Urdu', async () => {
    const ar = 'وأن الله غفور رحيم.'
    const c = ctxFor('ur', { 'quran:1:1': ar })
    expect(await errorsOf(row('ur', 'quran:1:1', ar, ['اور اللہ بخشنے والا، رحم والا ہے۔'], ['And Allah is forgiving, merciful.']), 'ur', c)).toEqual([])
    expect((await errorsOf(row('ur', 'quran:1:1', ar, ['اور Allah بخشنے والا، رحم والا ہے۔'], ['And Allah is forgiving, merciful.']), 'ur', c)).join()).toMatch(/Latin letters in Urdu/)
  })

  it('reads Amharic by its Ethiopic script: at least 80% of the letters, no Latin letter (add-on 0072-add178)', async () => {
    const ar = 'وأن الله غفور رحيم.'
    const c0 = ctxFor('am', { 'quran:1:1': ar })
    const c = { ...c0, gl: { ...c0.gl, muyassar: { terms: { 'm.allah': { ar: 'الله', render: 'አላህ' } } } } }
    const am = ['እንዲሁም አላህ መሐሪና አዛኝ ነው።']
    const G = { glossaryTerms: ['m.allah'] }
    const back = ['And Allah is forgiving and merciful.']
    expect(await errorsOf(row('am', 'quran:1:1', ar, am, back, G), 'am', c)).toEqual([])
    expect((await errorsOf(row('am', 'quran:1:1', ar, ['And Allah is forgiving and merciful.'], back, G), 'am', c)).join()).toMatch(/not_target_language: under 80% Ethiopic/)
    expect((await errorsOf(row('am', 'quran:1:1', ar, ['እንዲሁም Allah መሐሪና አዛኝ ነው።'], back, G), 'am', c)).join()).toMatch(/Latin letters in Amharic/)
  })

  it.skipIf(!HAVE_QURAN)('gives an ayah the Muyassar quotes by its human translation from our data, never translated', async () => {
    const ar = 'ثم قال تعالى: {رَبَّنَا ظَلَمْنَا أَنْفُسَنَا (7:23)} فتاب الله عليه.'
    const human = 'Unser Herr, wir haben uns selbst Unrecht zugefügt.'
    const c = ctxFor('de', { 'quran:1:1': ar }, { '7:23': `Sie (beide) sagten: „${human} Und …“` })
    const s = [`Dann sagte Er, erhaben ist Er: „${human}“ [7:23]; und Allah nahm seine Reue an.`]
    const b = ['Then He, exalted is He, said: "Our Lord, we have wronged ourselves." [7:23]; and Allah accepted his repentance.']
    const q = { kind: 'ayah', ref: '7:23', sura: 7, aya: 23, sourceKey: 'german_rwwad', source: 'test', text: human, ar: ayahOf('7:23') }
    expect((await errorsOf(row('de', 'quran:1:1', ar, s, b), 'de', c)).join()).toMatch(/humanQuotes/)
    expect(await errorsOf(row('de', 'quran:1:1', ar, s, b, { humanQuotes: [q] }), 'de', c)).toEqual([])
    expect((await errorsOf(row('de', 'quran:1:1', ar, s, b, { humanQuotes: [{ ...q, text: 'Unser Herr, wir haben gesündigt.' }] }), 'de', c)).join()).toMatch(/not in german_rwwad 7:23|verbatim/)
  })

  it.skipIf(!HAVE_QURAN)('review 34 (ms 3:168): a span cited by its reference in the text with no humanQuotes or partialQuotes entry is refused', async () => {
    // made-up Muyassar-like text with no braces: the Muyassar repeats the ayah's words unmarked, and the translation cites a human span
    const ar = 'ثم دعا الأبوان ربهما معترفين بذنبهما نادمين على ما كان منهما، فتاب الله عليهما وغفر لهما.'
    const human = 'Unser Herr, wir haben uns selbst Unrecht zugefügt.'
    const c = ctxFor('de', { 'quran:1:1': ar }, { '7:23': `Sie (beide) sagten: „${human} Und …“` })
    const s = [`Dann riefen sie ihren Herrn an: „${human}“ [7:23, Bedeutungsübersetzung]; und Allah nahm ihre Reue an.`]
    const b = ['Then they called on their Lord: "Our Lord, we have wronged ourselves." [7:23]; and Allah accepted their repentance.']
    const q = { kind: 'ayah', ref: '7:23', sura: 7, aya: 23, sourceKey: 'german_rwwad', source: 'test', text: human, ar: ayahOf('7:23') }
    expect((await errorsOf(row('de', 'quran:1:1', ar, s, b), 'de', c)).join()).toMatch(/cites 7:23 .* no humanQuotes or partialQuotes entry declares/)
    expect(await errorsOf(row('de', 'quran:1:1', ar, s, b, { humanQuotes: [q] }), 'de', c)).toEqual([])
    // an entry for another ayah does not declare this one
    expect((await errorsOf(row('de', 'quran:1:1', ar, s.map((x) => x.replace('[7:23,', '[7:24,')), b, { humanQuotes: [q] }), 'de', c)).join()).toMatch(/cites 7:24/)
  })

  it('add carries partialQuotes from the chunk into the row (decision 48)', () => {
    const gl = read('scripts/translate/glossary/ms.json')
    const r = buildRow('quran:1:1', AR, { s: ['a'], b: ['a'], partialQuotes: ['7:23'] }, gl)
    expect(r.partialQuotes).toEqual(['7:23'])
    expect('partialQuotes' in buildRow('quran:1:1', AR, { s: ['a'], b: ['a'] }, gl)).toBe(false)
  })

  it('keeps a hadith the Muyassar quotes in Arabic, its bytes in quotation marks, with its reference; never translated', async () => {
    // a made-up Muyassar-like sentence quoting a made-up hadith (not a source text)
    const quote = 'نص حديث مصطنع للاختبار وحده'
    const ar = `وقال رسول الله صلى الله عليه وسلم: "${quote}" رواه البخاري.`
    const url = 'https://hadeethenc.com/ar/browse/hadith/8291'
    const c = ctxFor('de', { 'quran:1:1': ar })
    const hq = [{ kind: 'hadith', ar: quote, source: 'HadeethEnc', hadith: '8291', url }]
    const b = ['And the Messenger of Allah ﷺ said: "[the hadith, kept in Arabic]" — related by al-Bukhari (HadeethEnc 8291).']
    const mk = (sent: string, quotes: typeof hq | undefined) => {
      const gl = read('scripts/translate/glossary/de.json')
      const glossaryTerms = muyassarGlossaryTerms(withoutHadith(ar, quotes ?? []), withoutHadith(sent, quotes ?? []), muyassarEntries(gl))
      return row('de', 'quran:1:1', ar, [sent], b, { glossaryTerms, ...(quotes ? { hadithQuotes: quotes } : {}) })
    }
    const good = `Und der Gesandte Allahs ﷺ sagte: "${quote}" — überliefert von al-Buchari (HadeethEnc 8291: ${url}).`
    expect(await errorsOf(mk(good, hq), 'de', c)).toEqual([])
    expect((await errorsOf(mk(good, undefined), 'de', c)).join()).toMatch(/never translated/)
    expect((await errorsOf(mk(good.replace('مصطنع', 'مصنوع'), hq), 'de', c)).join()).toMatch(/byte for byte, inside quotation marks/)
    expect((await errorsOf(mk(good.replace(`"${quote}"`, quote), hq), 'de', c)).join()).toMatch(/inside quotation marks/)
    expect((await errorsOf(mk(good.replace(` (HadeethEnc 8291: ${url})`, ''), hq), 'de', c)).join()).toMatch(/no reference/)
    const other = 'نص آخر لم يقتبسه الميسر'
    expect((await errorsOf(mk(good.replace(quote, other), [{ ...hq[0], ar: other }]), 'de', c)).join()).toMatch(/not the Muyassar's Arabic/)
  })
})

describe.skipIf(!HAVE_QURAN)('A1 batch 5 (decision 47): a verbatim human translation of a quoted ayah is exempt from the exclamation and length guards', () => {
  // made-up Muyassar-like text with a made-up quoted ayah (not a source text)
  const ar = 'فقال الله تعالى: {نص آية مصطنع قصير (7:23)} فاستجاب له.'
  // the human text: long, with an exclamation mark, as a human translator may write it
  const human = 'Unser Herr, wir haben uns selbst Unrecht zugefügt und wenn Du uns nicht vergibst und Dich unser nicht erbarmst, so werden wir gewiss zu den Verlierern gehören! ' + 'Und so weiter. '.repeat(20).trim()
  const q = { kind: 'ayah', ref: '7:23', sura: 7, aya: 23, sourceKey: 'german_rwwad', source: 'test', text: human, ar: ayahOf('7:23') }
  const c = ctxFor('de', { 'quran:1:1': ar }, { '7:23': human })
  const back = ['And Allah said: "[the human translation of the ayah]" [7:23], and He answered him.']
  const mk = (sent: string, quote: Record<string, unknown> | null = q) => row('de', 'quran:1:1', ar, [sent], back, quote ? { humanQuotes: [quote] } : {})
  const good = `Und Allah, erhaben ist Er, sagte: „${human}“ [7:23]; und Er erhörte ihn.`

  it('passes an exempt quote that is long and has an exclamation mark', async () => {
    expect(human.length).toBeGreaterThan(300)
    expect(await errorsOf(mk(good), 'de', c)).toEqual([])
  })

  it('still refuses the same marks outside a quote', async () => {
    expect((await errorsOf(mk(good.replace('und Er erhörte ihn.', 'und Er erhörte ihn!')), 'de', c)).join()).toMatch(/exclamation/)
    const long = `Und Allah, erhaben ist Er, sagte: „${human}“ [7:23]; und Er erhörte ihn. ${'Dies ist ein sehr langer Satz, den wir selbst geschrieben haben. '.repeat(12)}`
    expect((await errorsOf(mk(long.trim()), 'de', c)).join()).toMatch(/length_ratio: sentence 1/)
    // the same long and exclamatory text with no quote entry: not exempt at all
    expect((await errorsOf(mk(good, null), 'de', c)).join()).toMatch(/exclamation|length_ratio|humanQuotes/)
  })

  it('does not exempt a quote that differs from the data by one character, or one with no reference in the text', async () => {
    const off = human.replace('Unser', 'Unsre')
    const c2 = ctxFor('de', { 'quran:1:1': ar }, { '7:23': off + ' ' })
    const e = (await errorsOf(mk(good), 'de', c2)).join()
    expect(e).toMatch(/exclamation/)
    expect(e).toMatch(/length_ratio/)
    // an excerpt of the data's translation (included in it, but not equal to it) is not exempt either
    const c3 = ctxFor('de', { 'quran:1:1': ar }, { '7:23': human + ' Mehr.' })
    expect((await errorsOf(mk(good), 'de', c3)).join()).toMatch(/exclamation/)
    expect((await errorsOf(mk(good.replace(' [7:23]', '')), 'de', c)).join()).toMatch(/exclamation/)
  })

  it('exempts a verbatim span of the translation only when the entry marks span: true (decision 156)', async () => {
    const span = human.slice(0, human.indexOf('!') + 1)
    const c4 = ctxFor('de', { 'quran:1:1': ar }, { '7:23': human })
    const sent = `Und Allah, erhaben ist Er, sagte: „${span}“ [7:23]; und Er erhörte ihn.`
    expect((await errorsOf(mk(sent, { ...q, text: span }), 'de', c4)).join()).toMatch(/exclamation/)
    expect((await errorsOf(mk(sent, { ...q, text: span, span: true }), 'de', c4)).join()).not.toMatch(/exclamation/)
    // a span that is not in the data's translation is never exempt
    expect((await errorsOf(mk(sent.replace('Unser', 'Unsre'), { ...q, text: span.replace('Unser', 'Unsre'), span: true }), 'de', c4)).join()).toMatch(/exclamation/)
  })

  it('does not let a span of fewer than three words carry our own exclamation mark away (review 32)', async () => {
    const span = human.slice(0, human.indexOf('!') + 1)
    const c4 = ctxFor('de', { 'quran:1:1': ar }, { '7:23': human })
    // our own «!» after the quote: a verbatim one-mark or one-word "span" of the human text would cut every «!» of the sentence
    const own = `Und Allah, erhaben ist Er, sagte: „${span}“ [7:23]; und Er erhörte ihn, sie gehören!`
    expect((await errorsOf(mk(own, { ...q, text: '!', span: true }), 'de', c4)).join()).toMatch(/exclamation/)
    expect((await errorsOf(mk(own, { ...q, text: 'gehören!', span: true }), 'de', c4)).join()).toMatch(/exclamation/)
    expect((await errorsOf(mk(own, { ...q, text: 'Verlierern gehören!', span: true }), 'de', c4)).join()).toMatch(/exclamation/)
    // three words or more, the real span: exempt as before, and our own «!» is still caught
    expect((await errorsOf(mk(own, { ...q, text: span, span: true }), 'de', c4)).join()).toMatch(/exclamation/)
    expect((await errorsOf(mk(own.replace('sie gehören!', 'sie gehören.'), { ...q, text: span, span: true }), 'de', c4)).join()).not.toMatch(/exclamation/)
  })
})

describe.skipIf(!HAVE_QURAN)('A1 batch 8 (decision 65): the Muyassar repeats a whole ayah with no mark', () => {
  // a made-up Muyassar-like sentence repeating the made-up AYAH whole, then explaining it (not source texts)
  const ar = 'نص آية مصطنع للاختبار وحده، أي: كلام كتبناه للتجربة وحدها لا لغيرها من الأغراض.'
  const human = { ms: 'Teks ayat rekaan untuk ujian sahaja', ur: 'صرف آزمائش کے لیے بنائی گئی آیت کا متن' }
  const quote = (lang: 'ms' | 'ur') => ({ kind: 'ayah', ref: '1:1', sura: 1, aya: 1, sourceKey: lang === 'ms' ? 'ms_basmeih' : 'ur_jalandhry', source: 'test', text: human[lang], ar: ayahOf('1:1') })
  const s = {
    ms: [`“${human.ms}” [al-Fatihah 1:1, terjemahan makna Basmeih], iaitu kata-kata yang kami tulis untuk ujian sahaja, bukan untuk tujuan lain.`],
    ur: [`[${human.ur}] (سورہ فاتحہ 1:1)، یعنی وہ بات جو ہم نے صرف تجربے کے لیے لکھی، کسی اور مقصد کے لیے نہیں۔`],
  }
  const b = ['"[the human translation of 1:1]" [1:1], that is, words we wrote for the test alone, not for any other purpose.']
  it('takes the ayah’s human translation from our data, verbatim with its reference, in Malay and in Urdu', async () => {
    for (const lang of ['ms', 'ur'] as const) {
      const c = ctxFor(lang, { 'quran:1:1': ar }, { '1:1': human[lang] })
      expect(await errorsOf(row(lang, 'quran:1:1', ar, s[lang], b, { humanQuotes: [quote(lang)] }), lang, c), lang).toEqual([])
      // a text that is not the data's translation is refused
      expect((await errorsOf(row(lang, 'quran:1:1', ar, s[lang], b, { humanQuotes: [{ ...quote(lang), text: human[lang].slice(1) + 'x' }] }), lang, c)).join(), lang).toMatch(/not in the translation verbatim|is not in/)
    }
  })
  it('refuses the whole ayah kept as its Arabic in Urdu: four of its words', async () => {
    const c = ctxFor('ur', { 'quran:1:1': ar })
    const kept = [`(${AYAH})، یعنی وہ بات جو ہم نے صرف تجربے کے لیے لکھی، کسی اور مقصد کے لیے نہیں۔`]
    expect((await errorsOf(row('ur', 'quran:1:1', ar, kept, b), 'ur', c)).join()).toMatch(/copies_protected_text/)
  })
})

describe('A1 batch 9 (decision 74): a human translation with a footnote mark is quoted as the app shows it, the mark off', () => {
  // a made-up Muyassar-like sentence repeating the made-up AYAH whole, and a made-up human translation of it with a
  // footnote mark, a translator's parenthesis after it and an exclamation mark (not source texts)
  const ar = 'نص آية مصطنع للاختبار وحده، أي: كلام كتبناه للتجربة وحدها لا لغيرها من الأغراض.'
  const raw = 'Texto de prova;[1](comentário do tradutor) Ó leitor![2]'
  const shown = 'Texto de prova;(comentário do tradutor) Ó leitor!'
  const c = ctxFor('pt', { 'quran:1:1': ar }, { '1:1': raw })
  const q = (text: string) => ({ kind: 'ayah', ref: '1:1', sura: 1, aya: 1, sourceKey: 'portuguese_nasr', source: 'test', text, ar: ayahOf('1:1') })
  const sent = (text: string) => [`"${text}" [1:1, Nasr], isto é, palavras que escrevemos só para a prova, não para outro fim.`]
  const b = ['"[the human translation of 1:1]" [1:1, in the Sahih International translation], that is, words we wrote for the test alone, not for any other end.']
  const mk = (text: string) => row('pt', 'quran:1:1', ar, sent(text), b, { humanQuotes: [q(text)] })

  it('takes the marks off by the app’s own rule (the cards’ meaningOf), the parenthesis kept', () => {
    expect(shownMeaning(raw)).toBe(shown)
    for (const t of [raw, 'Mas os[1] que renegam.', 'Não lhe[1] fizemos?', 'چاہے[1] ، اور', 'Sem marca alguma.', 'a [12] b [3], c[4].'])
      expect(shownMeaning(t), t).toBe(meaningOf({ meaning: { lang: 'pt', text: t, translator: 'x', footnotes: null }, text_en: null }, 'pt')!.text)
  })

  it.skipIf(!HAVE_QURAN)('passes the quote equal to the shown form, its exclamation mark exempt (decision 47)', async () => {
    expect(await errorsOf(mk(shown), 'pt', c)).toEqual([])
  })

  it.skipIf(!HAVE_QURAN)('refuses the quote cut before the mark (a prefix), and the quote with the mark left in', async () => {
    const cut = (await errorsOf(mk('Texto de prova;'), 'pt', c)).join()
    expect(cut).toMatch(/not the whole of portuguese_nasr 1:1 as the app shows it/)
    const kept = (await errorsOf(mk(raw), 'pt', c)).join()
    expect(kept).toMatch(/keeps a footnote mark/)
    // neither is exempt: the exclamation mark is read as ours
    expect(kept).toMatch(/exclamation/)
  })
})

describe('decision 160: a part of a human translation with a footnote mark is accepted when it neither holds the mark nor stops at it', () => {
  const ar = 'نص آية مصطنع للاختبار وحده، أي: كلام كتبناه للتجربة وحدها لا لغيرها من الأغراض.'
  const raw = 'Primeira parte do texto de prova, segunda parte[1] e terceira parte do texto[2] fim de prova.'
  const c = ctxFor('pt', { 'quran:1:1': ar }, { '1:1': raw })
  const q = (text: string) => ({ kind: 'ayah', ref: '1:1', sura: 1, aya: 1, sourceKey: 'portuguese_nasr', source: 'test', text, ar: ayahOf('1:1') })
  const b = ['"[a part of the human translation of 1:1]" [1:1, in the Sahih International translation], that is, words we wrote for the test alone, not for any other end.']
  const mk = (text: string) => row('pt', 'quran:1:1', ar, [`"${text}" [1:1, Nasr], isto é, palavras que escrevemos só para a prova, não para outro fim.`], b, { humanQuotes: [q(text)] })

  it('partOfMarked: a span clear of the marks, not followed by one', () => {
    expect(partOfMarked(raw, 'Primeira parte do texto de prova, segunda parte')).toBe(false) // stops at [1]
    expect(partOfMarked(raw, 'Primeira parte do texto de prova,')).toBe(true)
    expect(partOfMarked(raw, 'e terceira parte do texto')).toBe(false) // stops at [2]
    expect(partOfMarked(raw, 'terceira parte do')).toBe(true)
    expect(partOfMarked(raw, 'fim de prova.')).toBe(true)
    expect(partOfMarked(raw, 'segunda parte[1] e terceira')).toBe(false) // holds a mark
    expect(partOfMarked(raw, 'nada disto')).toBe(false)
  })

  it('review 20–21: a span stops at a mark across punctuation or quote marks, starts at one written against its word, or cuts a word', () => {
    // made-up text in the shapes of Gummi's marks («laushi,[1]», «zãmani.[1]», «jinkiri."[1]», «gani [1]daga», «daidaita[1]»)
    const t = 'Uma frase de prova,[1] outra frase. Diz: "fim da fala."[2] Depois vem [3]isto aqui e palavra[4] final do texto.'
    expect(partOfMarked(t, 'Uma frase de prova')).toBe(false) // only «,» between it and [1]
    expect(partOfMarked(t, 'Diz: "fim da fala.')).toBe(false) // only «"» between it and [2]
    expect(partOfMarked(t, 'fim da fala')).toBe(false) // «."» between it and [2]
    expect(partOfMarked(t, 'isto aqui')).toBe(false) // [3] is written against «isto»
    expect(partOfMarked(t, 'e palavr')).toBe(false) // cut inside «palavra»
    expect(partOfMarked(t, 'rase de prova,')).toBe(false) // cut inside «frase» (and stops at [1])
    expect(partOfMarked(t, 'outra frase.')).toBe(true) // after «[1] », the space between
    expect(partOfMarked(t, 'final do texto.')).toBe(true)
    expect(partOfMarked(t, 'Depois vem')).toBe(false) // a mark with a space before and none after: refused on both sides
  })

  it.skipIf(!HAVE_QURAN)('the checker passes such a part, and still refuses a span that holds a mark or stops at one', async () => {
    expect(await errorsOf(mk('Primeira parte do texto de prova,'), 'pt', c)).toEqual([])
    expect(await errorsOf(mk('terceira parte do'), 'pt', c)).toEqual([])
    expect((await errorsOf(mk('segunda parte'), 'pt', c)).join()).toMatch(/not the whole of portuguese_nasr 1:1/)
    expect((await errorsOf(mk('segunda parte[1] e terceira'), 'pt', c)).join()).toMatch(/keeps a footnote mark/)
  })
})

describe('A1 batch 7 (decisions 48 and 62): part of an ayah the Muyassar quotes in «…» or "…" with no reference, or names with no mark', () => {
  // a made-up ayah and a made-up Muyassar-like text quoting four of its words (not source texts)
  const AYAH_D = 'قَالَ إِنَّهُ نَصُّ آيَةٍ مُصْطَنَعٍ لِلِاخْتِبَارِ وَحْدَهُ'
  const WORDS = 'نَصُّ آيَةٍ مُصْطَنَعٍ لِلِاخْتِبَارِ'
  const ar = 'فقالت: إنه مبدوء بـ "نص آية مصطنع للاختبار" فاعلموا.'
  const plain = 'وقال لهم: نص آية مصطنع للاختبار، فسمعوا.'
  const ctxD = (lang: string, src: string) => ({ ...ctxFor(lang, { 'quran:1:1': src }), ayah: () => ({ ar: AYAH_D, en: null }), ayahText: (ref: string) => (ref === '9:9' ? AYAH_D : null) })
  const urBack = ['Then she said: it begins with "[the ayah\'s Arabic words, kept as they are]", so know it.']
  const ur = (words: string) => [`تو اس نے کہا: یہ "${words}" سے شروع ہوتا ہے، تو جان لو۔`]
  const msBack = ['Then she said: it begins with (nassu ayatin mustana\'in lil-ikhtibar), so know it.']
  const ms = ['Lalu dia berkata: Ia dimulakan dengan (nassu ayatin mustana\'in lil-ikhtibar), maka ketahuilah.']

  it('passes such a quote when partialQuotes names the ayah: the ayah’s Arabic bytes in Urdu, a transliteration in parentheses in Malay', async () => {
    expect(await errorsOf(row('ur', 'quran:1:1', ar, ur(WORDS), urBack, { partialQuotes: ['9:9'] }), 'ur', ctxD('ur', ar))).toEqual([])
    expect(await errorsOf(row('ms', 'quran:1:1', ar, ms, msBack, { partialQuotes: ['9:9'] }), 'ms', ctxD('ms', ar))).toEqual([])
  })

  it('decision 70: a transliteration may open with an apostrophe for an ayn or a hamza right after the parenthesis', async () => {
    const msA = ['Lalu dia berkata: Ia dimulakan dengan (\'nassu ayatin mustana\'in lil-ikhtibar), maka ketahuilah.']
    const backA = ['Then she said: it begins with (\'nassu ayatin mustana\'in lil-ikhtibar), so know it.']
    expect(await errorsOf(row('ms', 'quran:1:1', ar, msA, backA, { partialQuotes: ['9:9'] }), 'ms', ctxD('ms', ar))).toEqual([])
    const bare = ['Lalu dia berkata: Ia dimulakan dengan (\'), maka ketahuilah.']
    expect((await errorsOf(row('ms', 'quran:1:1', ar, bare, backA, { partialQuotes: ['9:9'] }), 'ms', ctxD('ms', ar))).join()).toMatch(/in parentheses, in transliteration/)
  })

  it('refuses the same span without the declaration: the four-word rule stands, a quotation mark does not hide the words', async () => {
    expect((await errorsOf(row('ur', 'quran:1:1', ar, ur(WORDS), urBack), 'ur', ctxD('ur', ar))).join()).toMatch(/copies_protected_text/)
  })

  it('refuses Urdu that spells the words in its own letters, not the ayah’s bytes; and Malay without the transliteration in parentheses', async () => {
    expect((await errorsOf(row('ur', 'quran:1:1', ar, ur('نص آیت مصطنع للاختبار'), urBack, { partialQuotes: ['9:9'] }), 'ur', ctxD('ur', ar))).join()).toMatch(/byte for byte/)
    expect((await errorsOf(row('ur', 'quran:1:1', ar, ur(WORDS.replace('نَصُّ', 'نَصِّ')), urBack, { partialQuotes: ['9:9'] }), 'ur', ctxD('ur', ar))).join()).toMatch(/byte for byte/)
    const noParens = ['Lalu dia berkata: Ia dimulakan dengan teks ayat yang direka untuk ujian, maka ketahuilah.']
    expect((await errorsOf(row('ms', 'quran:1:1', ar, noParens, ['Then she said: it begins with a text of an ayah made up for a test, so know it.'], { partialQuotes: ['9:9'] }), 'ms', ctxD('ms', ar))).join()).toMatch(/in parentheses, in transliteration/)
  })

  it('refuses a declaration whose span is not whole words of the named ayah, or names another ayah', async () => {
    const other = 'فقالت: إنه مبدوء بـ "نص آخر مصطنع" فاعلموا.'
    expect((await errorsOf(row('ms', 'quran:1:1', other, ms, msBack, { partialQuotes: ['9:9'] }), 'ms', ctxD('ms', other))).join()).toMatch(/strict part of that ayah/)
    expect((await errorsOf(row('ms', 'quran:1:1', ar, ms, msBack, { partialQuotes: ['9:8'] }), 'ms', ctxD('ms', ar))).join()).toMatch(/names no ayah/)
  })

  it('takes { ref, ar } for the ayah’s words the Muyassar gives with no mark: ar must be its own words byte for byte, whole words', async () => {
    const msPlain = ['Dan dia berkata kepada mereka: (nassu ayatin mustana\'in lil-ikhtibar), lalu mereka mendengar.']
    const back = ['And he said to them: (nassu ayatin mustana\'in lil-ikhtibar), and they heard.']
    const c = ctxD('ms', plain)
    expect(await errorsOf(row('ms', 'quran:1:1', plain, msPlain, back, { partialQuotes: [{ ref: '9:9', ar: 'نص آية مصطنع للاختبار' }] }), 'ms', c)).toEqual([])
    // "S:A" alone finds no marked span here
    expect((await errorsOf(row('ms', 'quran:1:1', plain, msPlain, back, { partialQuotes: ['9:9'] }), 'ms', c)).join()).toMatch(/strict part of that ayah/)
    expect((await errorsOf(row('ms', 'quran:1:1', plain, msPlain, back, { partialQuotes: [{ ref: '9:9', ar: 'نص آية مصطنع للتجربة' }] }), 'ms', c)).join()).toMatch(/not the Muyassar's own words/)
    expect((await errorsOf(row('ms', 'quran:1:1', plain, msPlain, back, { partialQuotes: [{ ref: '9:9', ar: 'وقال لهم' }] }), 'ms', c)).join()).toMatch(/strict part of that ayah/)
  })

  it('decision 71: «ة» and «ه» are one letter when the Muyassar’s words are matched to the ayah (ur 9:20 «درجه» for «درجة»); the quote stays the ayah’s bytes', async () => {
    const AYAH_T = 'قَالَ إِنَّ لَهُ دَرَجَةً عَظِيمَةً عِندَ اللَّهِ'
    const arT = 'فقال: له درجه عظيمه عند الله، فاعلموا.'
    const c = { ...ctxFor('ur', { 'quran:1:1': arT }), ayah: () => ({ ar: AYAH_T, en: null }), ayahText: (ref: string) => (ref === '9:9' ? AYAH_T : null) }
    const quoted = ['تو اس نے کہا: (لَهُ دَرَجَةً عَظِيمَةً عِندَ اللَّهِ)، تو جان لو۔']
    const r = row('ur', 'quran:1:1', arT, quoted, ['Then he said: (the ayah\'s Arabic words, kept as they are), so know it.'], { partialQuotes: [{ ref: '9:9', ar: 'له درجه عظيمه عند الله' }] })
    const found = (await partialQuotesOf(r, 'ur', c)) as { errors: string[]; exempt: string[] }
    expect(found.errors).toEqual([])
    expect(found.exempt).toEqual(['لَهُ دَرَجَةً عَظِيمَةً عِندَ اللَّهِ'])
    // the quote written in the translation must still be the ayah's own bytes, not the Muyassar's «ه»
    const bad = ['تو اس نے کہا: (لَهُ دَرَجَهً عَظِيمَهً عِندَ اللَّهِ)، تو جان لو۔']
    expect(((await partialQuotesOf({ ...r, sentences: bad }, 'ur', c)) as { errors: string[] }).errors.join()).toMatch(/byte for byte/)
  })

  it('decisions 76 and 77: «سموات»/«سماوات», the dropped final «ي» (the word without it ends in a kasra), and the tanween alif (the ayah’s word carries tanween) are one word at matching; the bytes returned are the ayah’s; «بارك»/«بورك» stay two words', async () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    // 76: the Muyassar's «السموات» for the ayah's «السماوات»
    const A1 = 'لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ وَهُوَ الْعَزِيزُ الْحَكِيمُ'
    expect(fold('له ما في السموات وما في الأرض', A1)).toBe('لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ')
    // 77: a final «ي» dropped by the ayah (يهديني/يهدين, عبادي/عباد)
    const A2 = 'وَاتَّقُونِ فَهُوَ يَهْدِينِ وَهُوَ رَبُّ الْعَالَمِينَ'
    expect(fold('فهو يهديني وهو', A2)).toBe('فَهُوَ يَهْدِينِ وَهُوَ')
    // 77: and the other way, the Muyassar without the «ي» the ayah has: only when the Muyassar's word ends in a kasra
    const A2b = 'فَبَشِّرْ عِبَادِي الَّذِينَ يَسْتَمِعُونَ الْقَوْلَ'
    expect(fold('فبشر عبادِ الذين يستمعون', A2b)).toBe('فَبَشِّرْ عِبَادِي الَّذِينَ يَسْتَمِعُونَ')
    expect(fold('فبشر عباد الذين يستمعون', A2b)).toBeNull()
    // 77: the tanween alif («فوج» for «فوجًا»)
    const A3 = 'كُلَّمَا أُلْقِيَ فِيهَا فَوْجٌ سَأَلَهُمْ خَزَنَتُهَا فَوْجًا وَاحِدًا'
    expect(fold('سألهم خزنتها فوج واحد', A3)).toBe('سَأَلَهُمْ خَزَنَتُهَا فَوْجًا وَاحِدًا')
    // 77: and the Muyassar's tanween alif on a word the ayah gives with another tanween (39:71 «رسلا» for «رُسُلٌ», 7:24 «عدوًا» for «عَدُوٌّ»)
    expect(fold('رسلا منكم يتلون عليكم', 'وَسِيقَ الَّذِينَ كَفَرُوا إِلَىٰ جَهَنَّمَ زُمَرًا ۖ حَتَّىٰ إِذَا جَاءُوهَا فُتِحَتْ أَبْوَابُهَا وَقَالَ لَهُمْ خَزَنَتُهَا أَلَمْ يَأْتِكُمْ رُسُلٌ مِّنكُمْ يَتْلُونَ عَلَيْكُمْ آيَاتِ رَبِّكُمْ وَيُنذِرُونَكُمْ لِقَاءَ يَوْمِكُمْ هَٰذَا ۚ قَالُوا بَلَىٰ وَلَٰكِنْ حَقَّتْ كَلِمَةُ الْعَذَابِ عَلَى الْكَافِرِينَ')).toBe('رُسُلٌ مِّنكُمْ يَتْلُونَ عَلَيْكُمْ')
    expect(fold('بعضكم لبعض عدوًا،', 'قَالَ اهْبِطُوا بَعْضُكُمْ لِبَعْضٍ عَدُوٌّ ۖ وَلَكُمْ فِي الْأَرْضِ مُسْتَقَرٌّ وَمَتَاعٌ إِلَىٰ حِينٍ')).toBe('بَعْضُكُمْ لِبَعْضٍ عَدُوٌّ')
    // review 12: a final «ا» or «ي» that is a word of its own is not folded: the dual «قالا» (7:23) is not the Muyassar's «قال»,
    // «إني» (12:4) not «إن», «إنا» (15:9) not «إن», «ولهم» (2:7) not «ولهما», «إذ» (8:9) not «إذا»
    expect(fold('قال ربنا ظلمنا', 'قَالَا رَبَّنَا ظَلَمْنَا أَنفُسَنَا وَإِن لَّمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ')).toBeNull()
    expect(fold('قالا ربنا ظلمنا', 'قَالَا رَبَّنَا ظَلَمْنَا أَنفُسَنَا وَإِن لَّمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ')).toBe('قَالَا رَبَّنَا ظَلَمْنَا')
    expect(fold('إن رأيت أحد عشر كوكبا', 'إِذْ قَالَ يُوسُفُ لِأَبِيهِ يَا أَبَتِ إِنِّي رَأَيْتُ أَحَدَ عَشَرَ كَوْكَبًا وَالشَّمْسَ وَالْقَمَرَ رَأَيْتُهُمْ لِي سَاجِدِينَ')).toBeNull()
    expect(fold('إن نحن نزلنا الذكر', 'إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ')).toBeNull()
    expect(fold('ولهما عذاب عظيم', 'خَتَمَ اللَّهُ عَلَىٰ قُلُوبِهِمْ وَعَلَىٰ سَمْعِهِمْ ۖ وَعَلَىٰ أَبْصَارِهِمْ غِشَاوَةٌ ۖ وَلَهُمْ عَذَابٌ عَظِيمٌ')).toBeNull()
    expect(fold('إذا تستغيثون ربكم', 'إِذْ تَسْتَغِيثُونَ رَبَّكُمْ فَاسْتَجَابَ لَكُمْ أَنِّي مُمِدُّكُم بِأَلْفٍ مِّنَ الْمَلَائِكَةِ مُرْدِفِينَ')).toBeNull()
    // still two words
    const A4 = 'فَلَمَّا جَاءَهَا نُودِيَ أَن بُورِكَ مَن فِي النَّارِ وَمَنْ حَوْلَهَا'
    expect(fold('نودي أن بارك من في النار', A4)).toBeNull()
    expect(fold('نودي أن بورك من في النار', A4)).toBe('نُودِيَ أَن بُورِكَ مَن فِي النَّارِ')
    // a whole ayah is not a part of it
    expect(fold('فلما جاءها نودي أن بورك من في النار ومن حولها', A4)).toBeNull()
  })

  it('decision 89: the hamza seat «ؤ» (Muyassar) and «ء» on the line (ayah) are one word at matching; the bytes returned are the ayah’s; a different word stays different', () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    const A = 'فَإِن كُنتَ فِي شَكٍّ مِّمَّا أَنزَلْنَا إِلَيْكَ فَاسْأَلِ الَّذِينَ يَقْرَءُونَ الْكِتَابَ مِن قَبْلِكَ ۚ لَقَدْ جَاءَكَ الْحَقُّ مِن رَّبِّكَ فَلَا تَكُونَنَّ مِنَ الْمُمْتَرِينَ'
    expect(fold('فاسأل الذين يقرؤون الكتاب من قبلك', A)).toBe('فَاسْأَلِ الَّذِينَ يَقْرَءُونَ الْكِتَابَ مِن قَبْلِكَ')
    // a different word: «يقرون» (they read, no hamza) is not «يقرءون»
    expect(fold('فاسأل الذين يقرون الكتاب من قبلك', A)).toBeNull()
    // and another word with the same shape but other letters stays different
    expect(fold('فاسأل الذين يقرؤوا الكتاب من قبلك', A)).toBeNull()
    // review 14: the fold is the seat before the long «و» only; before another letter the seat is the case ending
    const B = 'اللَّهُ وَلِيُّ الَّذِينَ آمَنُوا يُخْرِجُهُم مِّنَ الظُّلُمَاتِ إِلَى النُّورِ ۖ وَالَّذِينَ كَفَرُوا أَوْلِيَاؤُهُمُ الطَّاغُوتُ يُخْرِجُونَهُم مِّنَ النُّورِ إِلَى الظُّلُمَاتِ ۗ أُولَٰئِكَ أَصْحَابُ النَّارِ ۖ هُمْ فِيهَا خَالِدُونَ'
    expect(fold('والذين كفروا أولياؤهم الطاغوت', B)).toBe('وَالَّذِينَ كَفَرُوا أَوْلِيَاؤُهُمُ الطَّاغُوتُ')
    expect(fold('والذين كفروا أولياءهم الطاغوت', B)).toBeNull()
    const C = 'إِنَّ الَّذِينَ جَاءُوا بِالْإِفْكِ عُصْبَةٌ مِّنكُمْ ۚ لَا تَحْسَبُوهُ شَرًّا لَّكُم ۖ بَلْ هُوَ خَيْرٌ لَّكُمْ ۚ لِكُلِّ امْرِئٍ مِّنْهُم مَّا اكْتَسَبَ مِنَ الْإِثْمِ ۚ وَالَّذِي تَوَلَّىٰ كِبْرَهُ مِنْهُمْ لَهُ عَذَابٌ عَظِيمٌ'
    expect(fold('إن الذين جاؤوا بالإفك عصبة منكم', C)).toBe('إِنَّ الَّذِينَ جَاءُوا بِالْإِفْكِ عُصْبَةٌ مِّنكُمْ')
    // and no other seat: «امرؤ» is not the ayah's «امْرِئٍ»
    expect(fold('لكل امرؤ منهم ما اكتسب', C)).toBeNull()
  })

  it('decision 99: the open taa («كَلِمَتُ», «رَحْمَتَ» in the ayah) and the Muyassar’s «كلمة», «رحمة» are one word at matching; the bytes returned are the ayah’s; a pair that differs in anything else stays two words', () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    // 7:137: the Muyassar's «وتمت كلمة ربك الحسنى» for the ayah's «وَتَمَّتْ كَلِمَتُ رَبِّكَ الْحُسْنَىٰ»
    const A = 'وَأَوْرَثْنَا الْقَوْمَ الَّذِينَ كَانُوا يُسْتَضْعَفُونَ مَشَارِقَ الْأَرْضِ وَمَغَارِبَهَا الَّتِي بَارَكْنَا فِيهَا ۖ وَتَمَّتْ كَلِمَتُ رَبِّكَ الْحُسْنَىٰ عَلَىٰ بَنِي إِسْرَائِيلَ بِمَا صَبَرُوا ۖ وَدَمَّرْنَا مَا كَانَ يَصْنَعُ فِرْعَوْنُ وَقَوْمُهُ وَمَا كَانُوا يَعْرِشُونَ'
    expect(fold('وتمت كلمة ربك الحسنى على بني إسرائيل', A)).toBe('وَتَمَّتْ كَلِمَتُ رَبِّكَ الْحُسْنَىٰ عَلَىٰ بَنِي إِسْرَائِيلَ')
    // the ayah's own spelling still matches
    expect(fold('وتمت كلمت ربك الحسنى', A)).toBe('وَتَمَّتْ كَلِمَتُ رَبِّكَ الْحُسْنَىٰ')
    // 7:56: «رحمة» for the ayah's «رَحْمَتَ»
    const B = 'وَلَا تُفْسِدُوا فِي الْأَرْضِ بَعْدَ إِصْلَاحِهَا وَادْعُوهُ خَوْفًا وَطَمَعًا ۚ إِنَّ رَحْمَتَ اللَّهِ قَرِيبٌ مِّنَ الْمُحْسِنِينَ'
    expect(fold('إن رحمة الله قريب من المحسنين', B)).toBe('إِنَّ رَحْمَتَ اللَّهِ قَرِيبٌ مِّنَ الْمُحْسِنِينَ')
    // a pair that differs in anything else stays two words: the plural «كلمات», the pronoun «كلمه» (a final «ه», not «ة»),
    // «رحمته» (a suffix), and «رحمات»
    expect(fold('وتمت كلمات ربك الحسنى', A)).toBeNull()
    expect(fold('وتمت كلمه ربك الحسنى', A)).toBeNull()
    expect(fold('إن رحمته الله قريب من المحسنين', B)).toBeNull()
    expect(fold('إن رحمات الله قريب من المحسنين', B)).toBeNull()
  })

  it('review 18: the name «داود» (Muyassar) and the ayah’s «دَاوُودَ» are one word at matching; the bytes returned are the ayah’s; another word stays different', () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    // 6:84: the Muyassar's «داود وسليمان وأيوب ويوسف وموسى وهارون» for the ayah's six names
    const A = 'وَوَهَبْنَا لَهُ إِسْحَاقَ وَيَعْقُوبَ ۚ كُلًّا هَدَيْنَا ۚ وَنُوحًا هَدَيْنَا مِن قَبْلُ ۖ وَمِن ذُرِّيَّتِهِ دَاوُودَ وَسُلَيْمَانَ وَأَيُّوبَ وَيُوسُفَ وَمُوسَىٰ وَهَارُونَ ۚ وَكَذَٰلِكَ نَجْزِي الْمُحْسِنِينَ'
    expect(fold('داود وسليمان وأيوب ويوسف وموسى وهارون', A)).toBe('دَاوُودَ وَسُلَيْمَانَ وَأَيُّوبَ وَيُوسُفَ وَمُوسَىٰ وَهَارُونَ')
    // the ayah's own spelling still matches
    expect(fold('داوود وسليمان', A)).toBe('دَاوُودَ وَسُلَيْمَانَ')
    // 4:163: with a word before it
    const B = '۞ إِنَّا أَوْحَيْنَا إِلَيْكَ كَمَا أَوْحَيْنَا إِلَىٰ نُوحٍ وَالنَّبِيِّينَ مِن بَعْدِهِ ۚ وَأَوْحَيْنَا إِلَىٰ إِبْرَاهِيمَ وَإِسْمَاعِيلَ وَإِسْحَاقَ وَيَعْقُوبَ وَالْأَسْبَاطِ وَعِيسَىٰ وَأَيُّوبَ وَيُونُسَ وَهَارُونَ وَسُلَيْمَانَ ۚ وَآتَيْنَا دَاوُودَ زَبُورًا'
    expect(fold('وآتينا داود', B)).toBe('وَآتَيْنَا دَاوُودَ')
    // no general waw fold: «دود», «داوم» and «داودي» are other words
    expect(fold('دود وسليمان', A)).toBeNull()
    expect(fold('داوم وسليمان', A)).toBeNull()
    expect(fold('داودي وسليمان', A)).toBeNull()
  })

  it('decision 141: the name «اسرائيل» (Muyassar, no hamza, 5:32) and the ayah’s «إِسْرَائِيلَ» are one word at matching; the bytes returned are the ayah’s; other words stay different', () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    const A = 'مِنْ أَجْلِ ذَٰلِكَ كَتَبْنَا عَلَىٰ بَنِي إِسْرَائِيلَ أَنَّهُ مَن قَتَلَ نَفْسًا بِغَيْرِ نَفْسٍ أَوْ فَسَادٍ فِي الْأَرْضِ'
    expect(fold('اسرائيل أنه من قتل نفسا بغير', A)).toBe('إِسْرَائِيلَ أَنَّهُ مَن قَتَلَ نَفْسًا بِغَيْرِ')
    expect(fold('إسرائيل أنه من قتل', A)).toBe('إِسْرَائِيلَ أَنَّهُ مَن قَتَلَ')
    expect(fold('اسرائيلي أنه من قتل', A)).toBeNull()
    expect(fold('سرائيل أنه من قتل', A)).toBeNull()
  })

  it('decision 107: «أن لا» (two words) and «ألّا» (one word) are one word at matching, either way round; the bytes returned are the ayah’s; «إلا» and the opening «ألا» are not folded', () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    // 11:26: the Muyassar's «ألا تعبدوا» for the ayah's «أَن لَّا تَعْبُدُوا»
    const A = 'أَن لَّا تَعْبُدُوا إِلَّا اللَّهَ ۖ إِنِّي أَخَافُ عَلَيْكُمْ عَذَابَ يَوْمٍ أَلِيمٍ'
    expect(fold('ألا تعبدوا إلا الله، إني أخاف عليكم', A)).toBe('أَن لَّا تَعْبُدُوا إِلَّا اللَّهَ ۖ إِنِّي أَخَافُ عَلَيْكُمْ')
    expect(fold('ألّا تعبدوا إلا الله', A)).toBe('أَن لَّا تَعْبُدُوا إِلَّا اللَّهَ')
    // 19:24: the Muyassar's «أن لا تحزني» for the ayah's «أَلَّا تَحْزَنِي»
    const B = 'فَنَادَاهَا مِن تَحْتِهَا أَلَّا تَحْزَنِي قَدْ جَعَلَ رَبُّكِ تَحْتَكِ سَرِيًّا'
    expect(fold('أن لا تَحزني، قد جعل ربك تحتك', B)).toBe('أَلَّا تَحْزَنِي قَدْ جَعَلَ رَبُّكِ تَحْتَكِ')
    // the same «و» before both: the ayah's «وَأَن لَّا» (11:14) for the Muyassar's «وألا»
    const C = 'فَإِلَّمْ يَسْتَجِيبُوا لَكُمْ فَاعْلَمُوا أَنَّمَا أُنزِلَ بِعِلْمِ اللَّهِ وَأَن لَّا إِلَٰهَ إِلَّا هُوَ ۖ فَهَلْ أَنتُم مُّسْلِمُونَ'
    expect(fold('بعلم الله وألا إله إلا هو', C)).toBe('بِعِلْمِ اللَّهِ وَأَن لَّا إِلَٰهَ إِلَّا هُوَ')
    expect(fold('بعلم الله ألا إله إلا هو', C)).toBeNull()
    // «إلا» is another word
    expect(fold('إلا تعبدوا إلا الله', A)).toBeNull()
    expect(fold('إن لا تحزني قد جعل ربك', B)).toBeNull()
    // the opening «أَلَا» (a fatha on its lam, no shadda: 10:62) is not «أن لا», either way round; it matches only itself
    const D = 'أَلَا إِنَّ أَوْلِيَاءَ اللَّهِ لَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ'
    expect(fold('أن لا إن أولياء الله', D)).toBeNull()
    expect(fold('ألا إن أولياء الله', D)).toBe('أَلَا إِنَّ أَوْلِيَاءَ اللَّهِ')
    expect(fold('أَلَا تعبدوا إلا الله', A)).toBeNull()
    // and an opening «ألا» of the Muyassar where the ayah has no «أن لا» finds nothing
    expect(fold('ألا إن أولياء الله لا خوف', 'إِنَّ أَوْلِيَاءَ اللَّهِ لَا خَوْفٌ عَلَيْهِمْ وَلَا هُمْ يَحْزَنُونَ')).toBeNull()
    // the whole ayah through the fold is still not a strict part
    expect(fold('ألا تعبدوا إلا الله إني أخاف عليكم عذاب يوم أليم', A)).toBeNull()
  })

  it('review 44–46 (33:50, as decision 92): the «و»/«ف» at the head of the span’s first word only, either side, is folded at matching; the bytes returned are the ayah’s; inside the span, and «و» against «ف», stay differences', () => {
    const fold = (span: string, ayah: string) => ayahWordsOf(span, ayah) as string | null
    // 33:50: the Muyassar's «وأبحنا لك الزواج من بنات عمك …» for the ayah's «وَبَنَاتِ عَمِّكَ …»
    const A = 'عَلَيْكَ وَبَنَاتِ عَمِّكَ وَبَنَاتِ عَمَّاتِكَ وَبَنَاتِ خَالِكَ وَبَنَاتِ خَالَاتِكَ اللَّاتِي هَاجَرْنَ مَعَكَ وَامْرَأَةً مُّؤْمِنَةً'
    expect(fold('بنات عمك وبنات عماتك وبنات خالك وبنات خالاتك اللاتي هاجرن معك', A)).toBe('وَبَنَاتِ عَمِّكَ وَبَنَاتِ عَمَّاتِكَ وَبَنَاتِ خَالِكَ وَبَنَاتِ خَالَاتِكَ اللَّاتِي هَاجَرْنَ مَعَكَ')
    // 35:39: the Muyassar's own «و» before the ayah's «كُفْرُهُ»
    const B = 'فَمَن كَفَرَ فَعَلَيْهِ كُفْرُهُ ۖ وَلَا يَزِيدُ الْكَافِرِينَ كُفْرُهُمْ عِندَ رَبِّهِمْ إِلَّا مَقْتًا'
    expect(fold('وكفره ولا يزيد الكافرين', B)).toBe('كُفْرُهُ ۖ وَلَا يَزِيدُ الْكَافِرِينَ')
    // not inside the span: the second word must be the ayah's as it stands
    expect(fold('عمك بنات عماتك', A)).toBeNull()
    expect(fold('كفره لا يزيد الكافرين', B)).toBeNull()
    // «ف» is not «و»
    expect(fold('فبنات عمك', A)).toBeNull()
    // and what is left after the letter must be a word of two letters or more («ول» is not «ل»)
    expect(fold('وك عمك', 'ك عَمِّكَ وَبَنَاتِ')).toBeNull()
  })

  it('decision 107: a one-word partialQuote is found where it stands as a word, not inside another (ms 67:3 «من» after «الرحمن»)', async () => {
    const AYAH_M = 'الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ ۖ فَارْجِعِ الْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍ'
    const arM = 'ما ترى في خلق الرحمن- أيها الناظر- من اختلاف. فأعد النظر.'
    const c = { ...ctxFor('ms', { 'quran:1:1': arM }), ayah: () => ({ ar: AYAH_M, en: null }), ayahText: (ref: string) => (ref === '67:3' ? AYAH_M : null) }
    const ms = ["(Ma tara fi khalqi r-rahmani) – wahai orang yang melihat – (min) perbezaan.", 'Maka ulangilah pandangan.']
    const back = ['(Ma tara fi khalqi r-rahmani) – O you who look – (min) difference.', 'So repeat the look.']
    const r = row('ms', 'quran:1:1', arM, ms, back, { partialQuotes: [{ ref: '67:3', ar: 'ما ترى في خلق الرحمن' }, { ref: '67:3', ar: 'من' }] })
    expect(((await partialQuotesOf(r, 'ms', c)) as { errors: string[] }).errors).toEqual([])
    // a run of letters found only inside a word is still refused
    const r2 = row('ms', 'quran:1:1', arM, ms, back, { partialQuotes: [{ ref: '67:3', ar: 'رحمن' }] })
    expect(((await partialQuotesOf(r2, 'ms', c)) as { errors: string[] }).errors.join()).toMatch(/not the Muyassar's own words/)
    // the sentence read is the one that holds the word: «من» in the second sentence only, and the second has no transliteration
    const arN = 'خلق الرحمن خلقا. ثم قال من شاء.'
    const cN = { ...c, ...ctxFor('ms', { 'quran:1:1': arN }), ayah: () => ({ ar: AYAH_M, en: null }), ayahText: (ref: string) => (ref === '67:3' ? AYAH_M : null) }
    const r3 = row('ms', 'quran:1:1', arN, ['(Khalqi r-rahmani) ciptaan.', 'Kemudian dia berkata sesiapa yang mahu.'], ['(Khalqi r-rahmani) creation.', 'Then he said whoever wills.'], { partialQuotes: [{ ref: '67:3', ar: 'من' }] })
    expect(((await partialQuotesOf(r3, 'ms', cN)) as { errors: string[] }).errors.join()).toMatch(/in parentheses, in transliteration/)
  })

  it('review 16: `at` names the n-th whole-word occurrence of a repeated span (12:66 «قال» twice), and the sentence read is the one that holds it', async () => {
    const AYAH_M = 'الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ ۖ فَارْجِعِ الْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍ'
    // «ترى» first in the first sentence (not the quote), then in the second, where the quote is
    const arT = 'لا ترى شيئا. ثم قال: هل ترى من فطور.'
    const c = { ...ctxFor('ms', { 'quran:1:1': arT }), ayah: () => ({ ar: AYAH_M, en: null }), ayahText: (ref: string) => (ref === '67:3' ? AYAH_M : null) }
    const ms = ['Engkau tidak melihat sesuatu.', 'Kemudian dia berkata: (hal tara min futurin).']
    const back = ['You do not see anything.', 'Then he said: (hal tara min futurin).']
    const pq = (extra: Record<string, unknown>) => row('ms', 'quran:1:1', arT, ms, back, { partialQuotes: [{ ref: '67:3', ar: 'ترى', ...extra }, { ref: '67:3', ar: 'هل ترى من فطور' }] })
    const errs = async (r: Row) => ((await partialQuotesOf(r, 'ms', c)) as { errors: string[] }).errors.join()
    // the first occurrence stands in the first sentence, which has no transliteration
    expect(await errs(pq({}))).toMatch(/in parentheses, in transliteration/)
    expect(await errs(pq({ at: 1 }))).toMatch(/in parentheses, in transliteration/)
    // the second is the quote
    expect(await errs(pq({ at: 2 }))).toBe('')
    // no third occurrence, and a bad index
    expect(await errs(pq({ at: 3 }))).toMatch(/does not stand 3 times/)
    expect(await errs(pq({ at: 0 }))).toMatch(/at must be a whole number/)
    expect(await errs(pq({ at: 1.5 }))).toMatch(/at must be a whole number/)
    // an occurrence inside another word is not counted (decision 107): «ترى» inside «تراه» is skipped
    const arU = 'لا تراه. ولا ترى شيئا. ثم قال: هل ترى من فطور.'
    const cU = { ...c, ...ctxFor('ms', { 'quran:1:1': arU }), ayah: () => ({ ar: AYAH_M, en: null }), ayahText: (ref: string) => (ref === '67:3' ? AYAH_M : null) }
    const msU = ['Engkau tidak melihatnya.', 'Dan engkau tidak melihat sesuatu.', 'Kemudian dia berkata: (hal tara min futurin).']
    const backU = ['You do not see it.', 'And you do not see anything.', 'Then he said: (hal tara min futurin).']
    const rU = row('ms', 'quran:1:1', arU, msU, backU, { partialQuotes: [{ ref: '67:3', ar: 'ترى', at: 2 }] })
    expect(((await partialQuotesOf(rU, 'ms', cU)) as { errors: string[] }).errors).toEqual([])
  })

  it('decision 89: the «الله» term of the muyassar glossary sees «لله» in all four languages', () => {
    for (const lang of ['ms', 'ur', 'de', 'pt']) {
      const g = JSON.parse(fs.readFileSync(path.join(ROOT, `scripts/translate/glossary/${lang}.json`), 'utf8'))
      const e = muyassarEntries(g).find((x: { key: string }) => x.key === 'm.allah')
      expect(e.forms).toContain('لله')
      const found = muyassarGlossaryTerms('شكرا لله على نعمه', `x ${g.muyassar.terms['m.allah'].render} x`, muyassarEntries(g))
      expect(found).toContain('m.allah')
      // and the term is called for when «لله» stands alone and the translation drops the name
      expect(muyassarGlossaryTerms('شكرا لله على نعمه', 'xx', muyassarEntries(g))).not.toContain('m.allah')
    }
  })

  it('decision 65: the app’s guard is read without the declared quote, and an undeclared copy still fails', async () => {
    // six of the made-up ayah's seven words: the guard sees four of them between the quotation marks
    const six = 'إِنَّهُ نَصُّ آيَةٍ مُصْطَنَعٍ لِلِاخْتِبَارِ وَحْدَهُ'
    const ar6 = 'فقالت: "إنه نص آية مصطنع للاختبار وحده" فاعلموا.'
    const c = ctxD('ur', ar6)
    const guard = async (r: Row) => alignedCheck({ sentences: await sentencesForGuard(r, 'ur', c) }, splitSentences(r.ar), 'ur', [AYAH_D]).rejected
    const declared = row('ur', 'quran:1:1', ar6, ur(six), urBack, { partialQuotes: ['9:9'] })
    expect(await errorsOf(declared, 'ur', c)).toEqual([])
    // the guard on the row as written refuses the ayah's words; read without the declared span, it passes
    expect(alignedCheck({ sentences: declared.sentences }, splitSentences(ar6), 'ur', [AYAH_D]).rejected).toBe('copies_protected_text')
    expect(await guard(declared)).toBeNull()
    // the same words with no declaration: nothing is taken out
    expect(await guard(row('ur', 'quran:1:1', ar6, ur(six), urBack))).toBe('copies_protected_text')
    // a declared quote does not cover four words of the ayah copied elsewhere in the row
    const extra = [`تو اس نے کہا: یہ "${six}" سے شروع ہوتا ہے اور آية مصطنع للاختبار وحده تو جان لو۔`]
    expect(await guard(row('ur', 'quran:1:1', ar6, extra, urBack, { partialQuotes: ['9:9'] }))).toBe('copies_protected_text')
  })
})

describe('A1 batch 1: the publish script', () => {
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'muyassar-m2-'))
  const sources = { 'quran:1:1': AR, 'quran:1:2': AR, 'quran:1:3': AR }
  const setup = () => {
    const dataDir = tmp()
    const outDir = tmp()
    const rows = [
      row('de', 'quran:1:1', AR, DE, BACK),
      row('de', 'quran:1:2', AR, [DE[0], DE[1], 'und dass Allah vergebend und barmherzig ist!'], BACK),
      row('de', 'quran:1:3', AR, DE, BACK),
    ]
    fs.writeFileSync(path.join(dataDir, 'de.json'), JSON.stringify({ lang: 'de', set: 'muyassar', rows }))
    fs.mkdirSync(path.join(outDir, 'de'))
    fs.writeFileSync(path.join(outDir, 'de/1_3.json'), 'OLD')
    fs.writeFileSync(path.join(outDir, 'de/9_9.json'), 'KEEP')
    return { dataDir, outDir }
  }
  const verdicts = [
    { id: 'quran:1:1', lang: 'de', verdict: 'pass', reason: 'faithful' },
    { id: 'quran:1:2', lang: 'de', verdict: 'pass', reason: 'ok' },
    { id: 'quran:1:3', lang: 'de', verdict: 'pass', reason: 'ok' },
    { id: 'quran:1:4', lang: 'de', verdict: 'fail', reason: 'adds a ruling' },
    { id: 'quran:1:5', lang: 'de', verdict: 'pass', reason: 'ok' },
  ]
    .map((v) => JSON.stringify(v))
    .join('\n')

  it('reads the verdicts in their forms', () => {
    expect([...passedKeys(verdicts)].sort()).toEqual(['quran:1:1|de', 'quran:1:2|de', 'quran:1:3|de', 'quran:1:5|de'])
    expect([...passedKeys(JSON.stringify({ pass: ['quran:1:1|de'] }))]).toEqual(['quran:1:1|de'])
    expect([...passedKeys(JSON.stringify([{ id: 'quran:1:1', lang: 'de', verdict: 'ناجح' }, { id: 'quran:1:2', lang: 'de', verdict: 'fail' }]))]).toEqual(['quran:1:1|de'])
  })

  it('writes only what passed the review and the checker, labelled reviewed-mt, and never deletes or replaces a file', async () => {
    const { dataDir, outDir } = setup()
    const r = await publishMuyassar({ verdicts, dataDir, outDir, reviewedAt: '2026-11-20', ctxOf: async () => ctxFor('de', sources) })
    expect(r.written).toEqual([path.join('de', '1_1.json')])
    expect(r.refused.map((x: { key: string }) => x.key)).toEqual(['quran:1:2|de'])
    expect(r.exists).toEqual([path.join('de', '1_3.json')])
    expect(r.notInData).toEqual(['quran:1:5|de'])
    const out = JSON.parse(fs.readFileSync(path.join(outDir, 'de/1_1.json'), 'utf8'))
    expect(out).toEqual({ id: 'quran:1:1', lang: 'de', text: DE.join(' '), sentences: DE, label: 'reviewed-mt', reviewed_at: '2026-11-20', reviewer: 'independent model review' })
    expect(fs.readFileSync(path.join(outDir, 'de/1_3.json'), 'utf8')).toBe('OLD')
    expect(fs.readFileSync(path.join(outDir, 'de/9_9.json'), 'utf8')).toBe('KEEP')
    expect(fs.existsSync(path.join(outDir, 'de/1_2.json'))).toBe(false)
    expect(fs.existsSync(path.join(outDir, 'de/1_4.json'))).toBe(false)
  })

  it('writes nothing on a dry run, and wants a date', async () => {
    const { dataDir, outDir } = setup()
    const r = await publishMuyassar({ verdicts, dataDir, outDir, reviewedAt: '2026-11-20', dryRun: true, ctxOf: async () => ctxFor('de', sources) })
    expect(r.written).toHaveLength(1)
    expect(fs.readdirSync(path.join(outDir, 'de')).sort()).toEqual(['1_3.json', '9_9.json'])
    await expect(publishMuyassar({ verdicts, dataDir, outDir, reviewedAt: 'today' })).rejects.toThrow(/YYYY-MM-DD/)
  })

  it('--replace overwrites only our own published files it names, and only when their rows passed the review and the checker', async () => {
    const { dataDir, outDir } = setup()
    const ours = (id: string) => JSON.stringify({ id, lang: 'de', text: 'alt', sentences: ['alt'], label: 'reviewed-mt', reviewed_at: '2026-11-01', reviewer: 'independent model review' })
    fs.writeFileSync(path.join(outDir, 'de/1_1.json'), ours('quran:1:1'))
    fs.writeFileSync(path.join(outDir, 'de/1_2.json'), ours('quran:1:2'))
    expect([...replaceKeys('quran:1:1|de\n# a note\nquran:1:3|de\n')]).toEqual(['quran:1:1|de', 'quran:1:3|de'])
    expect(() => replaceKeys('1:1|de')).toThrow(/quran:S:A\|lang/)
    // 1:1 ours and passed: replaced; 1:2 ours but the checker refuses it: kept; 1:3 not ours: kept; 1:4 failed review
    const replace = replaceKeys(JSON.stringify(['quran:1:1|de', 'quran:1:2|de', 'quran:1:3|de', 'quran:1:4|de']))
    const dry = await publishMuyassar({ verdicts, dataDir, outDir, reviewedAt: '2026-11-20', dryRun: true, replace, ctxOf: async () => ctxFor('de', sources) })
    expect(dry.replaced).toEqual([path.join('de', '1_1.json')])
    expect(fs.readFileSync(path.join(outDir, 'de/1_1.json'), 'utf8')).toBe(ours('quran:1:1'))
    const r = await publishMuyassar({ verdicts, dataDir, outDir, reviewedAt: '2026-11-20', replace, ctxOf: async () => ctxFor('de', sources) })
    expect(r.replaced).toEqual([path.join('de', '1_1.json')])
    expect(r.refused.map((x: { key: string }) => x.key)).toEqual(['quran:1:2|de'])
    expect(r.replaceNotOurs).toEqual([path.join('de', '1_3.json')])
    expect(r.replaceNotPassed).toEqual(['quran:1:4|de'])
    expect(JSON.parse(fs.readFileSync(path.join(outDir, 'de/1_1.json'), 'utf8')).sentences).toEqual(DE)
    expect(fs.readFileSync(path.join(outDir, 'de/1_2.json'), 'utf8')).toBe(ours('quran:1:2'))
    expect(fs.readFileSync(path.join(outDir, 'de/1_3.json'), 'utf8')).toBe('OLD')
    expect(fs.readFileSync(path.join(outDir, 'de/9_9.json'), 'utf8')).toBe('KEEP')
    // without --replace nothing existing is touched
    fs.writeFileSync(path.join(outDir, 'de/1_1.json'), ours('quran:1:1'))
    const n = await publishMuyassar({ verdicts, dataDir, outDir, reviewedAt: '2026-11-20', ctxOf: async () => ctxFor('de', sources) })
    expect(n.replaced).toEqual([])
    expect(fs.readFileSync(path.join(outDir, 'de/1_1.json'), 'utf8')).toBe(ours('quran:1:1'))
  })
})

describe.runIf(DATA)('A1 batch 1: the drafts against the data', () => {
  it('every draft passes the checker (the Arabic of data/processed, the batch, the guard, the glossary)', async () => {
    // language by language, with a breath for vitest's worker between them (the whole check is minutes of work with no
    // turn of the event loop, which timed its reports out); the scan's common errors once
    type Check = { errors: string[]; stats: Record<string, { rows: number; planned: number }> }
    const r: Check = { errors: [], stats: {} }
    for (const lang of MUYASSAR_LANGS as string[]) {
      const one = (await checkMuyassar({ quiet: true, only: [lang] })) as Check
      for (const e of one.errors) if (!r.errors.includes(e)) r.errors.push(e)
      Object.assign(r.stats, one.stats)
      await new Promise((ok) => setTimeout(ok, 0))
    }
    expect(r.errors.slice(0, 20)).toEqual([])
    expect(Object.keys(r.stats).length).toBeGreaterThan(0)
    for (const [lang, s] of Object.entries(r.stats)) expect(s.rows, lang).toBeGreaterThan(0)
  }, 300_000)

  it('every draft passes the app’s own structural guard (alignedCheck), and is marked machine with no reviewer yet', async () => {
    const ayah = new Map<string, string>()
    for (const l of fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').split('\n')) {
      if (!l.trim()) continue
      const q = JSON.parse(l) as { id: string; text: string }
      ayah.set(q.id, q.text)
    }
    let n = 0
    for (const lang of ['ms', 'de', 'pt', 'ur']) {
      const f = path.join(ROOT, `data/method2/muyassar/${lang}.json`)
      if (!fs.existsSync(f)) continue
      const d = JSON.parse(fs.readFileSync(f, 'utf8')) as { rows: (Row & { status: string; reviewer: null; label: string; hadithQuotes?: { ar: string }[]; humanQuotes?: { text: string }[] })[] }
      for (const r of d.rows) {
        n++
        // decision 65: a declared partial quote kept as the ayah's Arabic bytes is set aside; the rest is checked
        const g = alignedCheck({ sentences: await sentencesForGuard(r, lang) }, splitSentences(r.ar), lang, [ayah.get(r.id) ?? ''])
        // a hadith kept in Arabic (decisions-1.3 #31) is the Muyassar's own bytes: the script is read without it
        const hq = r.hadithQuotes ?? []
        if (hq.length) {
          // review 30 / batch 31: a kept hadith's reference («(HadeethEnc N: url)») is Latin in Urdu, bn and hi: read without it too
          const noRef = (x: string) => x.replace(/\(HadeethEnc \d+: https?:\/\/[^\s)]+\)/g, ' ')
          const g2 = alignedCheck({ sentences: (await sentencesForGuard(r, lang)).map(noRef) }, splitSentences(r.ar), lang, [ayah.get(r.id) ?? ''])
          expect([null, 'not_target_language'], `${lang} ${r.id}`).toContain(g2.rejected)
          expect(languageCheck(noRef(withoutHadith(r.sentences.join(' '), hq)), lang), `${lang} ${r.id}`).toBeNull()
        } else if ((r.humanQuotes ?? []).length) {
          // decision 47: the sentence-length guard is read without an exempt human quote (the checker does that); the rest of the guard stands
          const cut = r.sentences.map((x) => (r.humanQuotes ?? []).reduce((a, q) => a.split(q.text).join(' '), x))
          expect([null, ...(g.rejected?.startsWith('length_ratio') ? [g.rejected] : [])], `${lang} ${r.id}`).toContain(g.rejected)
          if (g.rejected) expect(languageCheck(cut.join(' '), lang), `${lang} ${r.id}`).toBeNull()
        } else expect(g.rejected, `${lang} ${r.id}`).toBeNull()
        expect([r.status, r.reviewer, r.label], `${lang} ${r.id}`).toEqual(['draft', null, 'ترجمة آلية'])
      }
    }
    expect(n).toBeGreaterThan(0)
  })

  it("batch 2 is Juz' 29 (67:1–77:50) and Juz' 28 (58:1–66:12) whole, and each Muyassar text has one translation", () => {
    const sets = batchSets() as Record<string, { ids: string[] }>
    expect(sets.juz29.ids.length).toBe(431)
    expect([sets.juz29.ids[0], sets.juz29.ids.at(-1)]).toEqual(['quran:67:1', 'quran:77:50'])
    expect(sets.juz28.ids.length).toBe(137)
    expect([sets.juz28.ids[0], sets.juz28.ids.at(-1)]).toEqual(['quran:58:1', 'quran:66:12'])
    for (const lang of ['ms', 'de', 'pt', 'ur']) {
      const f = path.join(ROOT, `data/method2/muyassar/${lang}.json`)
      if (!fs.existsSync(f)) continue
      const byAr = new Map<string, string>()
      for (const r of (JSON.parse(fs.readFileSync(f, 'utf8')) as { rows: Row[] }).rows) {
        const t = r.sentences.join(' ')
        expect(byAr.get(r.ar) ?? t, `${lang} ${r.id}`).toBe(t)
        byAr.set(r.ar, t)
      }
    }
  })

  it("batch 3 is Juz' 27 (51:31–57:29) and Juz' 26 (46:1–51:30); 55:13 and 2:237 are held ids: a draft row may exist but is never published (decision 37)", async () => {
    const sets = batchSets() as Record<string, { ids: string[] }>
    expect([sets.juz27.ids.length, sets.juz27.ids[0], sets.juz27.ids.at(-1)]).toEqual([399, 'quran:51:31', 'quran:57:29'])
    expect([sets.juz26.ids.length, sets.juz26.ids[0], sets.juz26.ids.at(-1)]).toEqual([195, 'quran:46:1', 'quran:51:30'])
    expect([...HELD_IDS].sort()).toEqual(['quran:2:237', 'quran:55:13'])
    const batch3 = new Set([...sets.juz27.ids, ...sets.juz26.ids])
    for (const lang of ['ms', 'de', 'pt', 'ur']) {
      const done = new Set((read(`data/method2/muyassar/${lang}.json`) as { rows: Row[] }).rows.map((r) => r.id))
      const missing = ((await scopeOf(lang)) as { ids: string[] }).ids.filter((id) => batch3.has(id) && !done.has(id) && !HELD_IDS.has(id))
      expect(missing, lang).toEqual([])
    }
    // no language has a published file for a held id, and the publisher refuses one even with a passing verdict
    for (const lang of fs.readdirSync(path.join(ROOT, 'web/public/explain'))) for (const id of HELD_IDS) expect(fs.existsSync(path.join(ROOT, 'web/public/explain', lang, `${id.split(':')[1]}_${id.split(':')[2]}.json`)), `${lang} ${id}`).toBe(false)
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'held-'))
    const r = await publishMuyassar({ verdicts: JSON.stringify({ pass: ['quran:55:13|de', 'quran:2:237|ms'] }), reviewedAt: '2026-11-21', outDir: out })
    expect(r.held.sort()).toEqual(['quran:2:237|ms', 'quran:55:13|de'])
    expect(r.written).toEqual([])
    expect(fs.readdirSync(out)).toEqual([])
  })
  it('decision 144 (ب) and 147: the named 1.2-era ayat are in the scope though a reviewed file or a shown tafsir stands; the seven languages hold only those', async () => {
    expect(Object.keys(BACKLOG_144)).toEqual(['ms', 'ur', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'tr'])
    expect([BACKLOG_144.ms.length, BACKLOG_144.ur.length]).toEqual([5, 6])
    // decision 147: 41 files, each language only where it has a published file (bn 7, en 7, es 6, fr 2, hi 7, id 6, tr 6)
    expect(MUYASSAR_BACKLOG_LANGS.map((l: string) => BACKLOG_144[l].length)).toEqual([7, 7, 6, 2, 7, 6, 6])
    expect(MUYASSAR_BACKLOG_LANGS.reduce((n: number, l: string) => n + BACKLOG_144[l].length, 0)).toBe(41)
    for (const lang of Object.keys(BACKLOG_144)) {
      const s = (await scopeOf(lang)) as { ids: string[]; tafsirShown: string[]; alreadyReviewed: string[] }
      for (const id of BACKLOG_144[lang]) {
        expect(s.ids, `${lang} ${id}`).toContain(id)
        expect(s.tafsirShown).not.toContain(id)
        expect(s.alreadyReviewed).not.toContain(id)
      }
      if (MUYASSAR_BACKLOG_LANGS.includes(lang)) expect([...s.ids].sort(), `${lang} holds only the named ayat`).toEqual([...BACKLOG_144[lang]].sort())
    }
    if (DATA)
      for (const lang of MUYASSAR_BACKLOG_LANGS)
        for (const id of BACKLOG_144[lang]) {
          const [, s, a] = id.split(':')
          expect(fs.existsSync(path.join(ROOT, `web/public/explain/${lang}/${s}_${a}.json`)), `${lang} ${id} has its 1.2 file`).toBe(true)
        }
  })
  it('decision 207 (ب): SCAN_207 names the published ur files of the scan 204 that a shown tafsir kept out of the scope; each has its row, and its file is that row', async () => {
    expect(SCAN_207).toEqual({ ur: ['quran:33:40', 'quran:24:56'] })
    expect(BACKLOG_144.ur).toHaveLength(6)
    const s = (await scopeOf('ur')) as { ids: string[]; tafsirShown: string[]; alreadyReviewed: string[] }
    for (const id of SCAN_207.ur) {
      expect(BACKLOG_144.ur).not.toContain(id)
      expect(s.ids, id).toContain(id)
      expect(s.tafsirShown).not.toContain(id)
    }
    if (!DATA) return
    const rows = new Map((read('data/method2/muyassar/ur.json') as { rows: Row[] }).rows.map((r) => [r.id, r]))
    for (const id of SCAN_207.ur) {
      const row = rows.get(id) as Row & { humanQuotes?: { sourceKey: string; ar?: string }[] }
      expect(row, `${id} has its row`).toBeTruthy()
      // the run is quoted from Jalandhry (decision 69), each span naming its Arabic (decision 163)
      expect(row.humanQuotes?.length, id).toBeGreaterThan(0)
      for (const q of row.humanQuotes ?? []) {
        expect(q.sourceKey).toBe('ur_jalandhry')
        expect(q.ar).toBeTruthy()
      }
      const [, su, a] = id.split(':')
      const file = read(`web/public/explain/ur/${su}_${a}.json`) as { id: string; lang: string; text: string; sentences: string[]; label: string }
      const sentences = row.sentences.map((x: string) => x.trim())
      expect([file.id, file.lang, file.label], id).toEqual([id, 'ur', 'reviewed-mt'])
      expect(file.sentences, `${id}: the published file is its row`).toEqual(sentences)
      expect(file.text).toBe(sentences.join(' '))
    }
  })
  it('decision 147: the seven languages are in MUYASSAR_LANGS by a named list, bn and hi read as Urdu does (Arabic bytes, no Latin letter, the hadith reference aside)', async () => {
    for (const l of MUYASSAR_BACKLOG_LANGS) {
      expect(MUYASSAR_LANGS).toContain(l)
      expect(MUYASSAR_RATIO[l]).toHaveLength(2)
    }
    expect(MUYASSAR_BACKLOG_LANGS).toEqual(['bn', 'en', 'es', 'fr', 'hi', 'id', 'tr'])
    // the 18 terms of the seven ayat, in each language's muyassar glossary, each with a form read from a source
    const TERMS = ['m.allah', 'm.dunya', 'm.ibadah', 'm.ibrahim', 'm.iman', 'm.isa', 'm.islam', 'm.muminun', 'm.musa', 'm.mushrikun', 'm.nabi', 'm.quran', 'm.rabb', 'm.rasul', 'm.saw', 'm.subhanahu', 'm.taqwa', 'm.tawhid']
    for (const l of MUYASSAR_BACKLOG_LANGS) {
      const gl = read(`scripts/translate/glossary/${l}.json`)
      expect(Object.keys(gl.muyassar.terms).sort(), l).toEqual([...TERMS].sort())
      for (const k of TERMS) expect(gl.muyassar.terms[k].render && gl.muyassar.terms[k].evidence, `${l} ${k}`).toBeTruthy()
    }
    // a made-up Bengali / Hindi row: the ayah's words as Arabic bytes in parentheses pass; a Latin letter outside the reference does not
    const AYAH_AR = 'أولئك المؤمنون حقا لهم درجات عند ربهم ومغفرة'
    const MU = 'قال الله: أولئك المؤمنون حقا لهم درجات عند ربهم. وكان الله غفورا رحيما.'
    for (const [lang, a, b] of [
      ['bn', 'আল্লাহ বললেন: ', 'এবং আল্লাহ ক্ষমাশীল, দয়ালু ছিলেন।'],
      ['hi', 'अल्लाह ने कहा: ', 'और अल्लाह क्षमा करने वाला, दयालु था।'],
    ] as const) {
      const c = { ...ctxFor(lang, { 'quran:9:9': MU }), ayah: () => ({ ar: AYAH_AR, en: null }), ayahText: () => AYAH_AR }
      const ok = row(lang, 'quran:9:9', MU, [`${a}(أولئك المؤمنون حقا لهم درجات عند ربهم) - यह उनका है।`.replace('यह उनका है।', lang === 'bn' ? 'এটাই তাদের।' : 'यही उनका है।'), b], ['Allah said: (the ayah words) - this is theirs.', 'And Allah was forgiving, merciful.'], { partialQuotes: [{ ref: '9:9', ar: 'أولئك المؤمنون حقا لهم درجات عند ربهم' }] })
      const errs = await errorsOf(ok, lang, c)
      expect(errs.join(), lang).not.toMatch(/Latin letters|not_target_language|byte for byte/)
      const bad = row(lang, 'quran:9:9', MU, [`${a}Allah - x.`, b], ['Allah said: x.', 'And Allah was forgiving, merciful.'])
      expect((await errorsOf(bad, lang, c)).join(), lang).toMatch(new RegExp(`Latin letters in ${lang}`))
    }
  })
})

describe('A1 batch 31 (decision 155 (ب)): HadeethEnc\'s human translation of a kept hadith, beside the Arabic', () => {
  // made-up hadith and made-up human text (not source texts)
  const quote = 'نص حديث مصطنع للاختبار وحده'
  const ar = `وقال رسول الله صلى الله عليه وسلم: "${quote}" رواه البخاري.`
  const url = 'https://hadeethenc.com/ar/browse/hadith/8291'
  const humanText = 'Dies ist ein erfundener Test-Hadith, der nirgends vorkommt. Und noch ein Satz.'
  const span = 'erfundener Test-Hadith'
  const hq = [{ kind: 'hadith', ar: quote, source: 'HadeethEnc', hadith: '8291', url }]
  const hh = { kind: 'hadith-human', hadith: '8291', lang: 'de', ar: quote, text: span, source: 'HadeethEnc', url: 'https://hadeethenc.com/de/browse/hadith/8291' }
  const c0 = ctxFor('de', { 'quran:1:1': ar })
  const ctx = { ...c0, humanHadith: (id: string, lang: string) => (id === '8291' && lang === 'de' ? humanText : null) }
  const sent = `Und der Gesandte Allahs ﷺ sagte: "${quote}" (HadeethEnc 8291: ${url}).`
  const b = ['And the Messenger of Allah ﷺ said: "[the hadith, kept in Arabic]" (HadeethEnc 8291).']
  const mk = (extra: Record<string, unknown> = {}, s: string = sent) => {
    const gl = read('scripts/translate/glossary/de.json')
    const glossaryTerms = muyassarGlossaryTerms(withoutHadith(ar, hq), withoutHadith(s, hq), muyassarEntries(gl))
    return row('de', 'quran:1:1', ar, [s], b, { glossaryTerms, hadithQuotes: hq, ...extra })
  }
  const run = async (r: Row, c: typeof ctx = ctx) => (await checkMuyassarRow(r, 'de', c)) as { errors: string[]; warnings: string[] }

  it('passes a span that is verbatim in the human text of that hadith in that language, with its page in the language', async () => {
    const r = await run(mk({ hadithHuman: [hh] }))
    expect(r.errors).toEqual([])
    expect(r.warnings.join()).not.toMatch(/human translation/)
  })

  it('warns, never errors, where the language has the human translation and the row gives none', async () => {
    const r = await run(mk())
    expect(r.errors).toEqual([])
    expect(r.warnings.join()).toMatch(/HadeethEnc 8291 has a human translation in de/)
    // no human translation in the language: nothing to say
    expect((await run(mk(), { ...ctx, humanHadith: () => null })).warnings.join()).not.toMatch(/human translation/)
  })

  it('refuses a span that is not verbatim, a language with no translation, a wrong language, page or hadith', async () => {
    const e = async (h: Record<string, unknown>) => (await run(mk({ hadithHuman: [{ ...hh, ...h }] }))).errors.join()
    expect(await e({ text: 'ein erfundenes Test-Hadith' })).toMatch(/not in HadeethEnc 8291's de text, verbatim/)
    expect(await e({ text: 'erfundener  Test-Hadith' })).toMatch(/verbatim/)
    expect(await e({ lang: 'pt', url: 'https://hadeethenc.com/pt/browse/hadith/8291' })).toMatch(/the language is pt/)
    expect((await run(mk({ hadithHuman: [hh] }), { ...ctx, humanHadith: () => null })).errors.join()).toMatch(/has no human translation of this hadith in de/)
    expect(await e({ url })).toMatch(/the reference is https:\/\/hadeethenc.com\/de\/browse\/hadith\/8291/)
    expect(await e({ hadith: '8292', url: 'https://hadeethenc.com/de/browse/hadith/8292' })).toMatch(/not a kept hadith of this row/)
    expect(await e({ ar: 'نص آخر' })).toMatch(/not a kept hadith of this row/)
    expect(await e({ source: 'elsewhere' })).toMatch(/a hadithHuman entry is/)
    expect(await e({ text: 'erfundener' })).toMatch(/at least two words/)
    expect((await run(mk({ hadithHuman: 'x' }))).errors.join()).toMatch(/hadithHuman: \[/)
  })

  it('keeps the human translation out of the sentences: it is shown beside the Arabic', async () => {
    const inside = `Und der Gesandte Allahs ﷺ sagte: "${quote}" (HadeethEnc 8291: ${url}), ${span}.`
    expect((await run(mk({ hadithHuman: [hh] }, inside))).errors.join()).toMatch(/shown beside the Arabic, not inside the sentences/)
  })

  it('add carries `hh` of the chunk into the row as hadithHuman, and only when given', () => {
    const gl = read('scripts/translate/glossary/ms.json')
    expect(buildRow('quran:1:1', AR, { s: ['a'], b: ['a'], hh: [hh] }, gl).hadithHuman).toEqual([hh])
    expect('hadithHuman' in buildRow('quran:1:1', AR, { s: ['a'], b: ['a'] }, gl)).toBe(false)
  })

  it('the publish script writes hadithHuman into the published file, and nothing else new', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'muyassar-m2-'))
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'muyassar-m2-'))
    const withH = mk({ hadithHuman: [hh] })
    fs.writeFileSync(path.join(dataDir, 'de.json'), JSON.stringify({ lang: 'de', set: 'muyassar', rows: [withH] }))
    const v = JSON.stringify([{ id: 'quran:1:1', lang: 'de', verdict: 'pass' }])
    const r = await publishMuyassar({ verdicts: v, dataDir, outDir, reviewedAt: '2026-11-20', ctxOf: async () => ctx })
    expect(r.refused).toEqual([])
    const out = JSON.parse(fs.readFileSync(path.join(outDir, 'de/1_1.json'), 'utf8'))
    expect(out.hadithHuman).toEqual([{ hadith: '8291', lang: 'de', ar: quote, text: span, source: 'HadeethEnc', url: hh.url }])
    expect(Object.keys(out)).toEqual(['id', 'lang', 'text', 'sentences', 'hadithHuman', 'label', 'reviewed_at', 'reviewer'])
  })

  it('the checker reads the real HadeethEnc text of a hadith, per language, when the data is there', () => {
    if (!DATA || !fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl'))) return
    expect(humanHadithText('8918', 'de')).toMatch(/mehr als hundert Lügen/)
    expect(humanHadithText('8918', 'ms')).toBeNull()
    expect(humanHadithText('65268', 'de')).toBeNull()
  })

  it('the app reads only well-formed human hadith translations of a published file', () => {
    const good = { hadith: '8291', lang: 'de', ar: quote, text: span, source: 'HadeethEnc' as const, url: hh.url }
    expect(hadithHumanOf({ hadithHuman: [good] })).toEqual([good])
    expect(hadithHumanOf(null)).toEqual([])
    expect(hadithHumanOf({})).toEqual([])
    expect(hadithHumanOf({ hadithHuman: [good, { ...good, url: 'https://example.com/x' }, { ...good, text: ' ' }, { ...good, source: 'x' as 'HadeethEnc' }, { ...good, ar: '' }, null as never] })).toEqual([good])
    expect(hadithHumanOfRow({ hadithHuman: [good, { text: '' }] })).toEqual([good])
  })

  it('review 31: the link under a human hadith translation is the encyclopedia and the number in the interface language, never «HadeethEnc N» (no Latin in the Arabic interface, CLAUDE.md §8), in all 32 languages', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/trust/ReviewedBox.tsx'), 'utf8')
    const box = src.slice(src.indexOf('hadithHumanOf(r).map'), src.indexOf('{sourceUrl &&'))
    expect(box).toContain('{TOOLS[lang].hadithSource} · {fill(TOOLS[lang].hadithNo, { n: numFmt(lang)(Number(h.hadith)) })}')
    expect(box).toContain('{t.humanTranslationTag}')
    expect(box).not.toMatch(/HadeethEnc/)
    const inline = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
    for (const code of ALL_LANGS) if (!inline.includes(code)) registerPack(code, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`), 'utf8')))
    expect(ALL_LANGS.length).toBe(32)
    for (const code of ALL_LANGS) {
      const s = TOOLS[code as keyof typeof TOOLS]
      expect(s.hadithSource?.trim(), `${code}.hadithSource`).toBeTruthy()
      expect(s.hadithNo, `${code}.hadithNo`).toContain('{n}')
      const tag = inline.includes(code)
        ? fs.readFileSync(path.join(ROOT, `web/src/i18n/${code}.ts`), 'utf8').match(/humanTranslationTag: "([^"]+)"/)?.[1]
        : JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`), 'utf8'))['web/src/i18n#STRINGS']?.humanTranslationTag
      expect(tag?.trim(), `${code}.humanTranslationTag`).toBeTruthy()
    }
    expect(fill(TOOLS.ar.hadithNo, { n: '٣٤٢١' })).toBe('الحديث ٣٤٢١')
  })
})
