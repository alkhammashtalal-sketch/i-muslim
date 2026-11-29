// Add-on 0072-add178 §3.4 (tier 3 of the Beautiful Names, decision 39): the full explanation of each name in the reader's
// language by method 2, checked by scripts/names/sharh-check.mjs and read by the app through scripts/names/sharh-build.mjs.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { persons, checkAll, expand, failed, footnoteText, footnoteWarnings, humanOf, itemFaults, marksOfSpan, readFile, runsFor, scope, shownOf, stats, textId, unitFaults, COMMON_PERSON, LANGS } from '../../scripts/names/sharh-check.mjs'
import { runsOf, contentWords, ALSO, FORCE, NOT_QUOTE, norm } from '../../scripts/names/sharh-runs.mjs'
import { buildAll, showable, webOf } from '../../scripts/names/sharh-build.mjs'

// Without data/processed (GitHub's runners: gate-web.yml) these tests skip, as the other data tests do (add-on 0072-add260).
const DATA_ROOT = path.resolve(import.meta.dirname, '../..')
const HAVE_DATA = ['data/processed/quran.jsonl', 'data/processed/hadith.jsonl', 'data/processed/ayah_translations.jsonl', 'data/raw/quranenc/MANIFEST.json'].every((f) => fs.existsSync(path.join(DATA_ROOT, f)))

type Card = { n: number; name: string; items: any[] }
const sc = scope()
const card = (n: number): Card => sc.names.find((c: Card) => c.n === n)!

describe('the names’ full explanation outside Arabic (add-on 0072-add178 §3.4)', () => {
  it('the person check reads a glossary entry’s arForms too (decision 181): «أبي وائل» is the person «أبو وائل»', () => {
    const en = persons('en')
    const forms = en.filter(([ar]: [string, string]) => ar === 'أبي هريرة')
    expect(forms).toEqual([['أبي هريرة', 'Abu Hurayrah']])
    expect(en.some(([ar, r]: [string, string]) => ar === 'أبو هريرة' && r === 'Abu Hurayrah')).toBe(true)
  })

  it('the scope is every quote and plain sentence of the 99 cards, with its basis; ayah and hadith items are not ours to translate', () => {
    expect(sc.names).toHaveLength(99)
    const items = sc.names.flatMap((c: Card) => c.items)
    expect(items.length).toBe(1038)
    expect(items.every((i: any) => i.kind === 'quote' || i.kind === 'simple')).toBe(true)
    expect(items.filter((i: any) => i.kind === 'simple').every((i: any) => i.basis)).toBe(true)
    expect(items.every((i: any) => i.ar && textId(i.ar) === i.tid)).toBe(true)
  })

  it.skipIf(!HAVE_DATA)('every language file passes the checker (the Arabic now, the runs, the name as pronounced, the scripts, the marks)', async () => {
    // language by language, with a breath for vitest's worker between them (minutes of work with no turn of the event
    // loop timed its reports out)
    const faults: string[] = []
    for (const lang of LANGS as string[]) {
      faults.push(...(await checkAll([lang])))
      await new Promise((ok) => setTimeout(ok, 0))
    }
    expect(faults).toEqual([])
  }, 300000)

  it('batch 1 is complete in en, id and tr, and the Opus review has judged items: reviewed with their reviewer and back, or failed with a reason', () => {
    for (const lang of ['en', 'id', 'tr']) {
      const s = stats(lang)
      expect(s, lang).toMatchObject({ names: 99, items: 1038 })
      expect(s.reviewed, lang).toBeGreaterThan(0)
      for (const r of readFile(lang).rows) for (const it of r.items) {
        if (it.status === 'reviewed' && !it.human) expect(it.reviewer, it.id).toMatch(/opus/) // a human text (1.3.1) is the source's own, not reviewed by a model
        if (failed(it)) expect(it.review.reason.length, it.id).toBeGreaterThan(20)
      }
    }
    expect(LANGS).toContain('en')
  })

  it.skipIf(!HAVE_DATA)('the review of batch 1 tightened rule A: a hadith said again in the third person, a three-word hadith, a lemma before «أي:», no run over a full stop, a whole ayah before a part, «ف» before the first word', async () => {
    // decisions-1.3 #114: a change of person does not end the run (the short meaning of 15 quotes the same words)
    expect((await runsOf('هو الأول الذي ليس قبله شيء'))[0]).toMatchObject({ kind: 'hadith', id: '6335', text: 'ليس قبله شيء' })
    expect((await runsOf('الحيي يحب الحياء والستر.'))[0]).toMatchObject({ kind: 'hadith', id: '8292' })
    expect((await runsOf('المعطي لا مانع لما أعطى، ولا معطي لما منع.'))[0].text).toBe('لا مانع لما أعطى، ولا معطي لما منع')
    expect((await runsOf('إن الله هو الرزاق أي: كثير الرزق'))[0]).toMatchObject({ kind: 'ayah', id: 'quran:51:58' })
    // «ليس دونه شيء.» then 57:3: the hadith's «شيء» is not taken into 6:101
    const bat = await runsOf('والباطن الذي ليس دونه شيء. وهو بكل شيء عليم قد أحاط علمه')
    expect(bat.map((r: any) => r.text)).toEqual(['ليس دونه شيء', 'وهو بكل شيء عليم'])
    // 26:218-220 whole, not 8:61 for the third
    const sees = await runsOf('قال تعالى: الذي يراك حين تقوم وتقلبك في الساجدين إنه هو السميع العليم')
    expect(sees.map((r: any) => r.id)).toEqual(['quran:26:218', 'quran:26:219', 'quran:26:220'])
    expect(sees.every((r: any) => r.whole)).toBe(true)
    expect((await runsOf('فليس كمثله شيء.'))[0]).toMatchObject({ kind: 'ayah', id: 'quran:42:11' })
    // a dropped run takes no words: 6:102 inside 22:6's «وأنه على كل شيء»
    expect((await runsOf('أنه خالق لجميع العالم العلوي والسفلي، وأنه على كل شيء وكيل'))[0]).toMatchObject({ id: 'quran:6:102', text: 'على كل شيء وكيل' })
    // and what is not a quote: a list of the Names, an adverbial phrase, a chance match, the scholar's own supplication
    expect(await runsOf('الأول والآخر والظاهر والباطن من الأسماء الحسنى.')).toEqual([])
    expect(await runsOf('ومن اتبع رسوله وآمن بكتابه فالله ناصره في الدنيا والآخرة.')).toEqual([])
    expect(await runsOf('الحكيم لا يخلق شيئًا عبثًا، ولا يشرع حكمًا بلا فائدة.')).toEqual([])
    expect(await runsOf('فيقول الداعي مثلا اللّهم اغفر لي وارحمني، إنك أنت الغفور الرحيم')).toEqual([])
    // decision 166 (the Opus review of force4): both clauses of 10416 that card 95's scholar quotes, and the plain sentence that
    // says «يحب الوتر» again, are forced from 10416, the hadith the card explains; 11271 is only its ALSO
    const w = await runsOf('وهو وتر أي: الله واحد لا شريك له يحب الوتر يعني: يفضله في الأعمال وكثير من الطاعات')
    expect(w.map((r: any) => [r.text, r.id])).toEqual([['وهو وتر', '10416'], ['يحب الوتر', '10416']])
    expect(w[1].also).toEqual(['11271'])
    expect((await runsOf('ويحب الوتر في كثير من الأعمال والطاعات.')).map((r: any) => [r.text, r.id])).toEqual([['يحب الوتر', '10416']])
    // decision 168 (the Opus review of force5): an ayah's words under the minimum that the scholar sets as his lemma are forced,
    // «رب العالمين» (1:2) heading as-Saʿdī's tafsir included; the same words as his own epithet inside a sentence, and a Name he
    // builds into his sentence, are not
    expect((await runsOf('وإني لغفار أي: كثير المغفرة')).map((r: any) => [r.text, r.id])).toEqual([['وإني لغفار', 'quran:20:82']])
    expect((await runsOf('رب العالمين الرب، هو المربي جميع العالمين')).map((r: any) => [r.text, r.id])).toEqual([['رب العالمين', 'quran:1:2']])
    expect((await runsOf('وذلك مستلزم لجميع الأفعال التي اتصف بها رب العالمين من فعله ما يشاء')).filter((r: any) => r.id === 'quran:1:2')).toEqual([])
    expect(await runsOf('وهو السميع لجميع الأصوات، باختلاف اللغات')).toEqual([])
    // every forced run and every exception still stands in a card's text
    const all =[...scope().texts.values()].map((t: any) => t.ar)
    for (const f of FORCE) expect(all.some((ar: string) => ar.includes(f.ctx)), f.text).toBe(true)
    for (const n of NOT_QUOTE) expect(all.some((ar: string) => ar.includes(n)), n).toBe(true)
  })

  it.skipIf(!HAVE_DATA)('an ayah run is quoted in the human text the app shows in the language: QuranEnc for id and tr, a verbatim span for a part (#133 (ب))', async () => {
    expect((await humanOf('tr', 'quran:26:80'))!.text).toBe('"Hastalandığımda da O bana şifa verir."')
    expect((await humanOf('id', 'quran:20:5'))!.text).not.toMatch(/\[\d+\]/)
    const ar = 'الرحمن الرحيم: اسمان دالان على أنه تعالى ذو الرحمة الواسعة العظيمة التي وسعت كل شيء، وعمت كل مخلوق'
    const ok = await expand('en', ar, 'Ar-Rahmān, Ar-Rahīm: two names showing that the Exalted has the vast, great mercy that {1|encompasses all things}, and covered every creature')
    expect(ok.faults).toEqual([])
    expect(ok.quotes[0]).toMatchObject({ kind: 'human', source: 'quran:7:156', translator: 'Sahih International' })
    expect((await expand('en', ar, 'x {1|covers every thing}')).faults.join()).toMatch(/not a verbatim span of the human text of quran:7:156/)
    // a whole ayah in the older file's text (Diyanet groups 26:75-83) is refused
    const old = { kind: 'human', text: 'Hasta olduğumda bana O şifa verir.', source: 'quran:26:80', translator: 'Diyanet Isleri' }
    expect((await unitFaults('tr', 'x', { ar: 'وإذا مرضت فهو يشفين', tr: 'İbrahim: «Hasta olduğumda bana O şifa verir.»', quotes: [old] }, card(4))).join()).toMatch(/verbatim span|quoted whole/)
  })

  it('a failed item is never shown and waits for its redraft: its translation is not checked again, its reason is', async () => {
    const c = card(2)
    const i = c.items[0]
    const f = { ...i, tr: '«إن ربي» broken', quotes: [], mark: 'machine', label: 'ترجمة آلية', translator: 't', status: 'draft', reviewer: null, review: { status: 'fail', reviewer: 'claude-opus-5-5', reason: 'rule A: the ayah words are to be quoted in their human translation' } }
    expect(await itemFaults('en', f, i, c)).toEqual([])
    expect((await itemFaults('en', { ...f, review: { status: 'fail' } }, i, c)).join()).toMatch(/reviewer and its reason/)
    expect((await itemFaults('en', { ...f, status: 'reviewed', reviewer: 'r', back: 'b' }, i, c)).join()).toMatch(/failed and reviewed/)
  })

  it.skipIf(!HAVE_DATA)('finds the runs of three words or more of an ayah or a hadith (rule A), and not a common collocation', async () => {
    const hadith = await runsOf('أنت الأول فليس قبلك شيء، وأنت الآخر فليس بعدك شيء')
    expect(hadith.some((r: any) => r.kind === 'hadith' && r.words >= 4)).toBe(true)
    const ayah = await runsOf('وإذا مرضت فهو يشفين')
    expect(ayah).toHaveLength(1)
    expect(ayah[0]).toMatchObject({ kind: 'ayah', whole: true })
    expect(await runsOf('الله عز وجل على أن لا')).toEqual([])
    expect(contentWords(['علي', 'ان', 'لا'])).toBe(0)
  })

  it.skipIf(!HAVE_DATA)('a whole ayah is its human translation in the language, verbatim; a part of one or a hadith run stays Arabic', async () => {
    const ar = 'وقال إبراهيم عليه السلام: وإذا مرضت فهو يشفين، فنسب المرض إلى نفسه أدبًا.'
    const en = await expand('en', ar, 'Ibrahim said: {1}, attributing the illness to himself.')
    expect(en.faults).toEqual([])
    expect(en.quotes[0]).toMatchObject({ kind: 'human', source: 'quran:26:80', translator: 'Sahih International' })
    expect(en.tr).toContain('«And when I am ill, it is He who cures me»')
    const part = await expand('en', 'ويعلمون يومئذ أن الله هو الحق من إنني أنا الله لا إله إلا أنا', 'x {1}')
    expect(part.quotes.every((q: any) => q.kind === 'arabic')).toBe(true)
    expect((await expand('en', ar, 'no placeholder')).faults.join()).toMatch(/placeholder \{1\} missing/)
  })

  it.skipIf(!HAVE_DATA)('the checker refuses a translation that drops the name, keeps Arabic outside a quote, or loses a run', async () => {
    const c = card(1)
    const row = (lang: string, i: number, tr: string, quotes: any[] = []) => ({ ...c.items[i], tr, quotes, mark: 'machine', label: 'ترجمة آلية', translator: 'x', status: 'draft', reviewer: null })
    const plain = c.items.findIndex((i: any) => i.kind === 'simple' && !i.basis?.ar?.includes('﴿'))
    const base = (await (async () => { const f = await itemFaults('en', row('en', plain, 'As-Samad is the One whom all creation turns to.', await expandQuotes(c.items[plain].ar)), c.items[plain], c); return f })())
    expect(base.join()).not.toMatch(/Arabic letters|name «/)
    const u = (tr: string, ar = c.items[plain].ar) => unitFaults('en', 'x', { ar, tr, quotes: [] }, c)
    expect((await u('The One whom all creation turns to.')).join()).toMatch(/not written «As-Samad»/)
    expect((await u('As-Samad is الذي يقصده.')).join()).toMatch(/Arabic letters/)
    expect((await u('As-Samad is the One whom all creation turns to!')).join()).toMatch(/exclamation/)
    expect((await u('')).join()).toMatch(/empty/)
    const ar = 'وإذا مرضت فهو يشفين'
    expect((await unitFaults('en', 'x', { ar, tr: 'Ibrahim said: when I am ill He cures me', quotes: [] }, card(4))).join()).toMatch(/1 run\(s\).*0 quote/)
    const human = { kind: 'human', text: 'a text that is not the ayah', source: 'quran:26:80', translator: 'x' }
    expect((await unitFaults('en', 'x', { ar, tr: 'He said «a text that is not the ayah»', quotes: [human] }, card(4))).join()).toMatch(/not a verbatim span/)
    const arabic = { kind: 'arabic', text: 'غير', source: 'quran:26:80' }
    expect((await unitFaults('en', 'x', { ar, tr: 'He said «غير»', quotes: [arabic] }, card(4))).join()).toMatch(/not the run/)
  })

  it.skipIf(!HAVE_DATA)('«الله» is the glossary’s, a stale Arabic or an unreviewed mark is refused, and a reviewed item needs its reviewer and back-translation', async () => {
    const c = card(2)
    const i = c.items.find((x: any) => x.kind === 'quote' && /الله/.test(x.ar.replace(/صلى الله عليه وسلم/g, '')))!
    const ok = { ...i, tr: 'x', quotes: [], mark: 'machine', label: 'ترجمة آلية', translator: 't', status: 'draft', reviewer: null }
    expect((await unitFaults('en', i.id, { ar: i.ar, tr: 'The Lord keeps what He made, and much more than that to keep.', quotes: [] }, c)).join()).toMatch(/glossary/)
    expect((await itemFaults('en', { ...ok, ar: 'غير' }, i, c)).join()).toMatch(/stale/)
    expect((await itemFaults('en', { ...ok, label: 'x' }, i, c)).join()).toMatch(/not marked/)
    expect((await itemFaults('en', { ...ok, status: 'reviewed', reviewer: 'opus' }, i, c)).join()).toMatch(/back-translation/)
    expect((await itemFaults('en', { ...ok, status: 'reviewed', reviewer: null, back: 'b' }, i, c)).join()).toMatch(/reviewer/)
  })

  it.skipIf(!HAVE_DATA)('decision 135 (ب): where a language has no human translation of a hadith run, the Arabic stays between « » and HadeethEnc’s English goes beside it, verbatim', async () => {
    const ar = 'لا مانع لما أعطى، ولا معطي لما منع'
    const runs = await runsFor(ar)
    expect(runs.some((r: any) => r.kind === 'hadith' && r.id === '65102')).toBe(true)
    const ok = await expand('tr', ar, '{1|en:none can withhold what You give and none can give what You withhold}')
    expect(ok.faults).toEqual([])
    expect(ok.quotes[0]).toMatchObject({ kind: 'arabic', source: 'hadith:65102', en: { text: 'none can withhold what You give and none can give what You withhold', source: 'hadeethenc:65102' } })
    expect(ok.tr).toBe(`«${ar}»`)
    const card = { n: 93, name: 'المعطي', items: [] }
    expect((await unitFaults('tr', 'x', { ar, tr: ok.tr, quotes: ok.quotes }, card as any)).join()).not.toMatch(/English|verbatim/)
    // not a span of the English text, English as the language itself, or a quote with no English where it cannot stand
    expect((await expand('tr', ar, '{1|en:a sentence HadeethEnc does not have}')).faults.join()).toMatch(/not a verbatim span of HadeethEnc 65102 in English/)
    expect((await expand('en', ar, '{1|en:none can give what You withhold}')).faults.join()).toMatch(/English is the language itself/)
    const bad = { ...ok.quotes[0], en: { ...ok.quotes[0].en, text: 'none can give what You do not withhold' } }
    expect((await unitFaults('tr', 'x', { ar, tr: ok.tr, quotes: [bad] }, card as any)).join()).toMatch(/not a verbatim span/)
    // the builder carries it to the screen
    const w = webOf('tr')!
    const withEn = Object.values(w.names).flatMap((n: any) => Object.values(n.items) as any[]).flatMap((i: any) => [...(i.quotes ?? []), ...(i.basis?.quotes ?? [])]).filter((q: any) => q.en)
    expect(withEn.every((q: any) => q.kind === 'arabic' && q.en.source.startsWith('hadeethenc:'))).toBe(true)
  })

  it.skipIf(!HAVE_DATA)('the review of batch 2: the same words in another HadeethEnc hadith where the run’s own has no translation of them (ALSO), and no hadith run left Arabic alone', async () => {
    // 65102's Turkish only transliterates the supplication; 10924, the same words after the bowing, translates them
    const ar = 'لا مانع لما أعطى، ولا معطي لما منع'
    const [run] = await runsFor(ar)
    expect(run).toMatchObject({ kind: 'hadith', id: '65102', also: ['10924'] })
    const ok = await expand('tr', ar, '{1|@10924:Verdiğine engel olacak yoktur. Engel olduğunu da verecek yoktur}')
    expect(ok.faults).toEqual([])
    expect(ok.quotes[0]).toMatchObject({ kind: 'human', source: 'hadith:10924', translator: 'HadeethEnc' })
    const card93 = { n: 93, name: 'المعطي', items: [] }
    expect(await unitFaults('tr', 'x', { ar, tr: ok.tr, quotes: ok.quotes }, card93 as any)).toEqual([])
    // a hadith not named for these words, or words that are not its text
    expect((await expand('tr', ar, '{1|@3008:yalnız O vardır}')).faults.join()).toMatch(/not one that carries these words/)
    expect((await expand('tr', ar, '{1|@10924:Verdiğine engel olacak kimse yoktur}')).faults.join()).toMatch(/not a verbatim span of HadeethEnc 10924 in tr/)
    // every hadith named carries the words in its Arabic (the person may change: أعطيت for أعطى)
    const { hadithText } = await import('../../scripts/names/sharh-check.mjs')
    for (const [text, ids] of ALSO) for (const id of ids) {
      const a = (await hadithText('ar', id)).split(/\s+/).map(norm).join(' ')
      const head = text.split(/\s+/).map(norm).map((w: string) => w.replace(/^و/, '')).slice(0, 2).join(' ')
      expect(a.includes(head), `${id}: ${text}`).toBe(true)
    }
    // the scholar's own words that only look like a run: an adverbial of place and count, 6:65 in the third person
    expect(await runsOf('كان يستغفر في المجلس الواحد مائة مرة')).toEqual([])
    expect(await runsOf('ولكن من رحمته، أن رفع عن هذه الأمة العذاب من فوقهم بالرجم والحصب، ونحوه، ومن تحت أرجلهم بالخسف.')).toEqual([])
    // the run is the verse the scholar explains: 13:16 (they possess), 11:61 (Saleh's «then repent»), 3:7 (whose prayer is 3:8)
    expect((await runsOf('ولا أحد غيره يملك نفعًا ولا ضرًّا، فيُعلَّق به وحده الحب والخوف والرجاء.'))[0]).toMatchObject({ id: 'quran:13:16' })
    expect((await runsOf('ويسأله الراسخون في العلم أن يهب لهم رحمة'))[0]).toMatchObject({ id: 'quran:3:7' })
    // after batch 2 no item shows a hadith run in Arabic with nothing beside it
    for (const lang of ['en', 'id', 'tr']) for (const r of readFile(lang).rows) for (const it of r.items) for (const u of [it, it.basis].filter(Boolean)) {
      for (const q of u.quotes ?? []) if (q.kind === 'arabic') expect(q.en, `${lang} ${it.id}`).toBeTruthy()
      if (it.status === 'reviewed' && !it.human) expect(it.reviewer, it.id).toMatch(/opus/) // a human text (1.3.1) is the source's own, not reviewed by a model
    }
  }, 300000)

  it.skipIf(!HAVE_DATA)('a person of the glossary is written as the glossary writes him (the review of batch 1: «ابن عباس» is «Ibn Abbas»)', async () => {
    const c = card(1)
    const u = (tr: string) => unitFaults('en', 'x', { ar: 'قال عكرمة، عن ابن عباس: يعني الذي يصمد الخلائق إليه', tr, quotes: [] }, c)
    expect((await u('Ikrimah said, on the authority of Ibn ʿAbbās: it means the One turned to.')).join()).toMatch(/«ابن عباس» is not written «Ibn Abbas»/)
    expect((await u('Ikrimah said, on the authority of Ibn Abbas: it means the One turned to.')).join()).not.toMatch(/Ibn Abbas/)
  })

  it.skipIf(!HAVE_DATA)('a person of the glossary right after «و», «ف» or «ب» is still checked (decision 166: «وابن عباس»)', async () => {
    const c = card(1)
    const u = (ar: string, tr: string) => unitFaults('en', 'x', { ar, tr, quotes: [] }, c)
    for (const pre of ['و', 'ف', 'ب']) {
      const ar = `قال عكرمة، ${pre}ابن عباس: يعني الذي يصمد الخلائق إليه`
      expect((await u(ar, 'Ikrimah said, and Ibn ʿAbbās: it means the One turned to.')).join()).toMatch(/the person «ابن عباس» is not written «Ibn Abbas»/)
    }
    expect((await u('قال عكرمة، وابن عباس: يعني الذي يصمد الخلائق إليه', 'Ikrimah said, and Ibn Abbas: it means the One turned to.')).join()).not.toMatch(/the person/)
  })

  it.skipIf(!HAVE_DATA)('a person name that is also an ordinary word does not fire where the word is the common noun (decision 157: «عطاء» is Ata, but «من عطاء أو منع» is giving)', async () => {
    const c = card(99)
    const common = 'وما قدره الله من عطاء أو منع لا راد له'
    const u = (ar: string, tr: string) => unitFaults('bn', 'x', { ar, tr, quotes: [] }, c)
    // the common noun: no person spelling is forced
    expect((await u(common, 'আল্লাহ যা দান করেন বা আটকে রাখেন, তা ফেরানোর কেউ নেই')).join()).not.toMatch(/the person/)
    // the same word as the scholar: the glossary's spelling is forced
    expect((await u('وقال عطاء: أي المبارك', 'বলেছেন: অর্থাৎ বরকতময়')).join()).toMatch(/the person «عطاء» is not written «আতা»/)
    expect((await u('وقال عطاء: أي المبارك', 'আতা বলেছেন: অর্থাৎ বরকতময়')).join()).not.toMatch(/the person/)
    // only the listed texts are exempt
    expect(COMMON_PERSON.get(textId(common))?.has('عطاء')).toBe(true)
  })

  it.skipIf(!HAVE_DATA)('the builder writes reviewed items only, keyed by tier and position: no draft, no failed item', async () => {
    const files = await buildAll()
    for (const lang of ['en', 'id', 'tr']) {
      const w = webOf(lang)!
      expect(w, lang).not.toBeNull()
      expect(files[`${lang}.json`]).toEqual(w)
      const d = readFile(lang)
      let n = 0
      for (const r of d.rows) for (const it of r.items) {
        const got = w.names[r.n]?.items[`${it.tier}.${it.i}`]
        if (it.status === 'reviewed' && showable(it)) { n++; expect(got?.tr, it.id).toBe(it.tr) } else expect(got, it.id).toBeUndefined()
      }
      expect(files['index.json'].langs[lang].names).toBe(Object.keys(w.names).length)
      expect(n).toBeGreaterThan(0)
    }
  }, 300000)
})

describe('footnote marks in the human quotes of the full explanation (decisions-1.3 #164 (ج))', () => {
  const raw = 'Primeira parte do texto[1], segunda parte. Terceira «parte»[2] do texto, fim[3].'
  const notes = '[1] Uma nota.\n[2]Outra nota, com [vírgula].\n[3] Última.'
  it('marksOfSpan: a mark inside the span, or at its end with only spaces, punctuation or a quote mark between', () => {
    expect(shownOf(raw)).toBe('Primeira parte do texto, segunda parte. Terceira «parte» do texto, fim.')
    expect(marksOfSpan(raw, 'Primeira parte')).toEqual([])
    expect(marksOfSpan(raw, 'Primeira parte do texto')).toEqual([{ n: '1', at: 'end' }]) // stops at [1]
    expect(marksOfSpan(raw, 'parte do texto, segunda')).toEqual([{ n: '1', at: 'inside' }])
    expect(marksOfSpan(raw, 'segunda parte. Terceira «parte')).toEqual([{ n: '2', at: 'end' }]) // only «»» between
    expect(marksOfSpan(raw, 'segunda parte.')).toEqual([])
    expect(marksOfSpan(raw, 'do texto, fim')).toEqual([{ n: '3', at: 'end' }])
    expect(marksOfSpan(raw, 'Terceira «parte» do texto, fim.')).toEqual([{ n: '2', at: 'inside' }, { n: '3', at: 'inside' }])
    expect(marksOfSpan('Sem marca nenhuma.', 'Sem marca')).toEqual([])
  })
  it('footnoteText: the footnote of a mark, from QuranEnc’s footnotes field', () => {
    expect(footnoteText(notes, 1)).toBe('Uma nota.')
    expect(footnoteText(notes, '2')).toBe('Outra nota, com [vírgula].')
    expect(footnoteText(notes, 4)).toBeNull()
  })
  it.skipIf(!HAVE_DATA)('the real files: every warning carries its footnote, and every one is judged (a review naming the mark) or its item failed', async () => {
    const ws = await footnoteWarnings()
    expect(ws.length).toBeGreaterThan(0)
    expect(ws.find((w: any) => w.lang === 'fr' && w.source === 'quran:2:255' && w.n === '158')?.footnote).toMatch(/Repose-Pied/)
    expect(ws.filter((w: any) => !w.footnote)).toEqual([])
    expect(ws.filter((w: any) => !w.judged)).toEqual([])
    for (const w of ws.filter((x: any) => x.status === 'fail')) expect(readFile(w.lang).rows.flatMap((r: any) => r.items).find((i: any) => i.id === w.id).review.reason, w.id).toMatch(/footnote/)
  }, 300000)
})

async function expandQuotes(ar: string) {
  const runs = await runsFor(ar)
  return runs.map((r: any) => ({ kind: 'arabic', text: r.text, source: r.id }))
}
