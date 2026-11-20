// Decision 29 of 1.3, item A9: «اشرح لي بلغتي» for the 23 languages whose method-2 work is reviewed, each with its name
// from the registry, its usual terms and a check of its script; since add-on 0072-add178 §3.8 the eight drafts too, and
// the world languages (add-on 0072-add179 §1), each explanation in them reviewed by another model. Mock texts and
// stubbed models only: no model is called.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { explainCheck, explainMessages, handleExplain, languageCheck, needsReview, reviewExplanation, type ExplainSource } from '../src/explain'
import { LISTED_WORLD, PAID_WORLD } from '../../shared/world-langs'
import { ALL_LANGS, EXPLAIN_LANGS, explainOffered, langEntry, METHOD2_DRAFT_LANGS } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const AYAH = 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ'
const SRC: ExplainSource = { kind: 'ayah', text: 'تفسير', protectedTexts: [AYAH], name: 'x', url: 'x' }

// A plain explanation in each language's own script (test sentences, not a translation anyone reviewed).
const RIGHT: Record<string, string> = {
  ar: 'تبيّن هذه الآية أن الله وحده المستحق للعبادة، وأنه الحي القائم بتدبير خلقه.',
  en: 'This verse shows that Allah alone deserves worship and that He never sleeps.',
  ur: 'یہ آیت بتاتی ہے کہ اللہ ہی عبادت کے لائق ہے اور وہ ہمیشہ زندہ ہے۔',
  id: 'Ayat ini menjelaskan bahwa hanya Allah yang berhak disembah dan Dia tidak pernah tidur.',
  ms: 'Ayat ini menerangkan bahawa hanya Allah yang berhak disembah dan Dia tidak pernah tidur.',
  tr: 'Bu ayet, yalnızca Allah\'ın ibadete layık olduğunu ve O\'nun hiç uyumadığını açıklar.',
  fr: 'Ce verset montre que seul Allah mérite d’être adoré et qu’Il ne dort jamais.',
  es: 'Este versículo muestra que solo Allah merece ser adorado y que Él nunca duerme.',
  bn: 'এই আয়াত বলে যে শুধু আল্লাহই ইবাদতের যোগ্য এবং তিনি কখনো ঘুমান না।',
  hi: 'यह आयत बताती है कि केवल अल्लाह ही इबादत के योग्य है और वह सदा जीवित है।',
  fa: 'این آیه نشان می‌دهد که تنها الله شایستهٔ عبادت است و او هرگز نمی‌خوابد.',
  ru: 'Этот аят показывает, что только Аллах достоин поклонения и что Он никогда не спит.',
  zh: '这节经文说明只有安拉配受崇拜，他永生不灭，从不睡眠。',
  sw: 'Aya hii inaonyesha kwamba Mwenyezi Mungu peke yake ndiye anayestahili kuabudiwa na kwamba Yeye hasinzii.',
  de: 'Dieser Vers zeigt, dass Allah allein die Anbetung verdient und dass Er niemals schläft.',
  uz: 'Бу оят фақат Аллоҳ ибодатга лойиқ эканини ва У ҳеч қачон ухламаслигини кўрсатади.',
  bs: 'Ovaj ajet pokazuje da samo Allah zaslužuje ibadet i da On nikada ne spava.',
  tl: 'Ipinapakita ng talatang ito na si Allah lamang ang karapat-dapat sambahin at hindi Siya natutulog.',
  th: 'อายะฮ์นี้แสดงว่าอัลลอฮ์เท่านั้นที่ควรค่าแก่การเคารพภักดี และพระองค์ไม่เคยหลับ',
  vi: 'Câu kinh này cho thấy chỉ Allah mới xứng đáng được thờ phượng và Ngài không bao giờ ngủ.',
  ja: 'この節は、アッラーだけが崇拝に値し、決して眠らないことを示しています。',
  pt: 'Este versículo mostra que somente Allah merece ser adorado e que Ele nunca dorme.',
  it: 'Questo versetto mostra che solo Allah merita di essere adorato e che Egli non dorme mai.',
  az: 'Bu ayə göstərir ki, yalnız Allah ibadətə layiqdir və O, heç vaxt yatmır.',
  // The drafts: their scripts are checked too, for the day they are offered.
  am: 'ይህ አንቀጽ አላህ ብቻ ለአምልኮ የሚገባው መሆኑን ያሳያል።',
  yo: 'Ayah yii fihan pe Ọlọhun nikan ni o yẹ fun ijọsin, ko si sun rara.',
  so: 'Aayaddani waxay muujinaysaa in Allaah keliya uu mudan yahay cibaadada, oo aanu weligii seexan.',
  ta: 'இந்த வசனம் அல்லாஹ் மட்டுமே வணக்கத்திற்கு உரியவன் என்பதைக் காட்டுகிறது.',
  ml: 'ഈ വചനം അല്ലാഹു മാത്രമാണ് ആരാധനയ്ക്ക് അർഹൻ എന്ന് കാണിക്കുന്നു.',
  ha: 'Wannan aya tana nuna cewa Allah kadai ya cancanci bauta, kuma ba ya barci.',
  ps: 'دا آیت ښیي چې یوازې الله د عبادت وړ دی او هغه هېڅکله نه ویده کیږي.',
  ku: 'ئەم ئایەتە دەریدەخات کە تەنها خوا شایانی پەرستنە و هەرگیز ناخەوێت.',
}
const LATIN = ['en', 'id', 'ms', 'tr', 'fr', 'es', 'sw', 'de', 'bs', 'tl', 'vi', 'pt', 'it', 'az', 'yo', 'so', 'ha']
// The wrong script for each: English for the non-Latin ones, Russian for the Latin ones.
const wrong = (l: string) => (LATIN.includes(l) ? RIGHT.ru : RIGHT.en)
// One usual term of each reviewed language's prompt, in its own script.
const TERM: Record<string, string> = {
  en: 'salah', fr: 'salat', es: 'salat', id: 'salat', ms: 'solat', tr: 'namaz', ur: 'نماز', hi: 'नमाज़', bn: 'নামাজ',
  fa: 'نماز', ru: 'молитва', zh: '礼拜', sw: 'swala', de: 'Gebet', uz: 'намоз', bs: 'namaz', tl: 'pagdarasal', th: 'ละหมาด',
  vi: 'lễ nguyện', ja: '礼拝', pt: 'oração', it: 'preghiera', az: 'namaz',
}
const REVIEWED = ALL_LANGS.filter((l) => l !== 'ar' && !(METHOD2_DRAFT_LANGS as readonly string[]).includes(l))

describe('which languages are offered', () => {
  it('the 32 (add-on 0072-add178 §3.8 ends decision 29’s withholding): the eight drafts too, each explanation reviewed by another model', () => {
    expect([...METHOD2_DRAFT_LANGS].sort()).toEqual(['am', 'ha', 'ku', 'ml', 'ps', 'so', 'ta', 'yo'])
    expect(REVIEWED).toHaveLength(23)
    expect([...EXPLAIN_LANGS].sort()).toEqual([...ALL_LANGS].sort())
    for (const l of METHOD2_DRAFT_LANGS) expect(explainOffered(l), l).toBe(true)
    for (const l of METHOD2_DRAFT_LANGS) expect(needsReview(l), l).toBe(true)
    for (const l of REVIEWED) expect(explainOffered(l), l).toBe(true)
    for (const l of [...REVIEWED, 'ar']) expect(needsReview(l), l).toBe(false)
    expect(explainOffered('ar')).toBe(true)
    expect(explainOffered('xx')).toBe(false)
  })
  it('the drafts are the method-2 glossaries still in draft, and the 23 the reviewed ones', () => {
    const status = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `scripts/translate/glossary/${l}.json`), 'utf8')).status
    for (const l of METHOD2_DRAFT_LANGS) expect(status(l), l).toBe('draft')
    for (const l of REVIEWED) expect(status(l), l).toBe('reviewed')
  })
  it('the Worker takes every language of the 32 and a listed world language (on to the source: 404 here, no row); any other is 400', async () => {
    const env = {
      READER_EXPLAIN: 'true',
      LLM_MODE: 'mock',
      DB: { prepare: () => ({ bind: () => ({ first: async () => null }) }) },
    } as unknown as Env
    const post = async (lang: string) => {
      const url = new URL('https://i-muslim.test/api/explain')
      const res = await handleExplain(new Request(url, { method: 'POST', body: JSON.stringify({ id: 'quran:2:255', lang }) }), env, url)
      return res!.status
    }
    for (const l of [...REVIEWED, 'ar', ...METHOD2_DRAFT_LANGS, ...PAID_WORLD.slice(0, 3).map((w) => w.code)]) expect(await post(l), l).toBe(404)
    for (const l of ['xx', 'uzb', 'en-GB']) expect(await post(l), l).toBe(400)
    // the 16 with the English interface (add-on 0072-add216 §1): no explanation written in them
    const english = LISTED_WORLD.filter((w) => w.englishUi).map((w) => w.code)
    expect(english).toHaveLength(16)
    for (const l of english) expect(await post(l), l).toBe(400)
  })
  it('the review of another model (CLAUDE.md §1 method 2) for a draft or a world language: its language named, no ayah carried', async () => {
    const envOf = (lang: string, back: string) =>
      ({
        DB: { prepare: () => ({ bind: () => ({ first: async () => ({ usd: 0, alerted: null }), run: async () => ({ meta: { changes: 1 } }) }) }) },
        AI: { run: async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ lang, items: [back] }) }] }], usage: { input_tokens: 1, output_tokens: 1 } }) },
      }) as unknown as Env
    const en = 'Allah! There is no deity except Him, the Ever-Living, the Sustainer of existence.'
    expect(await reviewExplanation(envOf('am', 'This verse shows that Allah alone deserves worship.'), 'ይህ አንቀጽ…', 'am', en)).toBeNull()
    expect(await reviewExplanation(envOf('ti', 'This verse shows that Allah alone deserves worship.'), 'ይህ አንቀጽ…', 'am', en)).toBe('review_other_language')
    expect(await reviewExplanation(envOf('am', 'There is no deity except Him, the Ever-Living, the Sustainer.'), 'ይህ አንቀጽ…', 'am', en)).toBe('review_carries_ayah')
  })
})

describe('explainMessages: the language by its registry name, with its own terms', () => {
  it.each(REVIEWED)('%s', (l) => {
    const sys = explainMessages(SRC, l)[0].content
    expect(sys).toContain(`Write in ${langEntry(l)!.english} for someone new to Islam.`)
    expect(sys).toContain(TERM[l])
    expect(sys).toContain('third person')
  })
  it('the non-Latin ones are told never to write Latin letters; Chinese never kana', () => {
    for (const l of ['ur', 'hi', 'bn', 'fa', 'ru', 'uz', 'zh', 'th', 'ja']) expect(explainMessages(SRC, l)[0].content, l).toContain('never in Latin letters')
    expect(explainMessages(SRC, 'zh')[0].content).toContain('Japanese kana')
    expect(explainMessages(SRC, 'zh')[0].content).toContain('Write in Chinese (Simplified)')
    expect(explainMessages(SRC, 'uz')[0].content).toContain('Write in Uzbek (Cyrillic)')
  })
  it('Arabic as before', () => expect(explainMessages(SRC, 'ar')[0].content).toContain('plain, easy Modern Standard Arabic'))
})

describe('explainCheck: a text in the language\'s script passes, one in another script fails', () => {
  it.each([...REVIEWED, 'ar', ...METHOD2_DRAFT_LANGS])('%s', (l) => {
    expect(explainCheck(RIGHT[l], [AYAH], { lang: l }), `${l} right`).toBeNull()
    expect(explainCheck(wrong(l), [AYAH], { lang: l }), `${l} wrong`).toBe('not_target_language')
  })
  it('Chinese: Han only (kana or Hangul inside is the wrong script); Japanese: kanji and kana (Hangul refused)', () => {
    expect(explainCheck(RIGHT.ja, [AYAH], { lang: 'zh' })).toBe('wrong_script')
    expect(explainCheck('这节经文说明只有안라配受崇拜，他永生不灭，从不睡眠。', [AYAH], { lang: 'zh' })).toBe('wrong_script')
    expect(explainCheck(RIGHT.zh, [AYAH], { lang: 'ja' })).toBeNull()
    expect(explainCheck('この節は、알라だけが崇拝に値し、決して眠らないことを示しています。', [AYAH], { lang: 'ja' })).toBe('wrong_script')
    // Elsewhere, any CJK letter is still the wrong script (reply 0021).
    expect(explainCheck('Dieser Vers zeigt, dass Allah 崇拜 allein verdient und niemals schläft.', [AYAH], { lang: 'de' })).toBe('wrong_script')
  })
  it('no Latin inside the non-Latin scripts, old and new', () => {
    for (const [l, t] of [
      ['ur', 'یہ آیت Kursi کے بارے میں بتاتی ہے کہ اللہ ہی عبادت کے لائق ہے۔'],
      ['zh', '这节经文说明只有安拉配受崇拜，他永生不灭，从不睡眠，这就是认主独一的意义，称为tawhid。'],
      ['ja', 'この節は、Allahだけが崇拝に値し、決して眠らないことを示しています。'],
      ['th', 'อายะฮ์นี้แสดงว่าAllahเท่านั้นที่ควรค่าแก่การเคารพภักดี และพระองค์ไม่เคยหลับ'],
      ['ru', 'Этот аят показывает, что только Allah достоин поклонения и что Он никогда не спит.'],
      ['uz', 'Бу оят фақат Allah ибодатга лойиқ эканини ва У ҳеч қачон ухламаслигини кўрсатади.'],
      ['fa', 'این آیه نشان می‌دهد که تنها Allah شایستهٔ عبادت است و او هرگز نمی‌خوابد.'],
    ] as const)
      expect(explainCheck(t, [AYAH], { lang: l }), l).toBe('latin_in_script')
  })
  it('the ten keep their rules as they were', () => {
    expect(languageCheck(RIGHT.en, 'ar')).toBe('not_target_language')
    expect(languageCheck('تبيّن هذه الآية أن الله وحده المستحق للعبادة Allah alone worship.', 'ar')).toBe('not_target_language')
    expect(languageCheck('اللہ تعال٬ی ہی عبادت کے لائق ہے اور ہمیشہ زندہ ہے۔', 'ur')).toBe('odd_marks')
    expect(languageCheck(RIGHT.ar, 'en')).toBe('not_target_language')
    for (const l of ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']) expect(languageCheck(RIGHT[l], l), l).toBeNull()
  })
})
