// The Sharia review's terms (add-on 0072-add155 §5): scripts/i18n/terms-check.mjs with scripts/i18n/terms.json.
// Each rule on the cases it was written for, the approved translators' own forms passing, and the English texts this
// branch fixed («God» → «Allah», «prayer» → «supplication» for دعاء). The findings per language, from the inventories
// of langs-152a/langs-152b and the packs of langs-w1, are in relay/w1/0072-review-queue/sharia-audit/terms/.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkString, checkStrings, normAr, packRows, rx, TERMS } from '../../scripts/i18n/terms-check.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const rules = (lang: string, ar: string, text: string) => (checkString(lang, ar, text) as { rule: string }[]).map((f) => f.rule)
const LANGS = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'bs', 'de', 'fa', 'ha', 'ps', 'ru', 'sw', 'uz', 'zh', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']

describe('the terms file', () => {
  it('every rule for every language of the app and of the later packs, each pattern a valid Unicode expression', () => {
    for (const rule of ['allah', 'salawat', 'dua', 'wali', 'ibada', 'attributes'])
      for (const lang of LANGS) {
        const v = TERMS[rule][lang]
        expect(v, `${rule}.${lang}`).toBeTruthy()
        for (const src of rule === 'allah' ? v.forbid : v) expect(() => rx(src), `${rule}.${lang}: ${src}`).not.toThrow()
      }
  })
  it('«الله» as QuranEnc’s translators write it (112:1 in data/processed/meanings*.jsonl) is accepted in each language', () => {
    const forms: Record<string, string> = { en: 'Allah', fr: 'Allah', es: 'Al-lah', de: 'Allah', id: 'Allah', ms: 'Allah', tr: 'Allah', ur: 'اللہ', hi: 'अल्लाह', bn: 'আল্লাহ', zh: '安拉', sw: 'Mwenyezi Mungu', ha: 'Allah', fa: 'الله', ps: 'الله', uz: 'Аллоҳ', bs: 'Allah', ru: 'Аллах', am: 'አላህ', yo: 'Allāhu', tl: 'Allāh', ta: 'அல்லாஹ்', ml: 'അല്ലാഹു', ku: 'خوا', th: 'อัลลอฮ์', vi: 'Allah', ja: 'アッラー', pt: 'Allah', it: 'Allah', az: 'Allah' }
    for (const [lang, w] of Object.entries(forms)) {
      expect(TERMS.allah[lang].accept, lang).toContain(w)
      expect(rules(lang, 'لماذا خلق الله الإنسان؟', `… ${w} …`), lang).toEqual([])
    }
  })
})

describe('each rule on its own cases', () => {
  it('«الله»: a generic or local word for a god is found; the formulas and the names that carry the word are not checked', () => {
    expect(rules('en', 'لماذا خلق الله الإنسان؟', 'Why did God create human beings?')).toEqual(['allah'])
    expect(rules('fa', 'شهر الله المحرم', 'ماه خدا، محرم')).toEqual(['allah'])
    expect(rules('zh', 'ما أسماء الله؟', '上帝的名字')).toEqual(['allah'])
    expect(rules('ru', 'من هو الله؟', 'Кто такой Бог?')).toEqual(['allah'])
    expect(rules('sw', 'من هو الله؟', 'Mungu ni nani?')).toEqual(['allah'])
    expect(rules('sw', 'من هو الله؟', 'Mwenyezi Mungu ni nani?')).toEqual([])
    expect(rules('en', 'قال عبد الله بن مسعود', 'Abdullah ibn Mas‘ud said (God bless him)')).toEqual([])
    expect(rules('en', 'قال النبي صلى الله عليه وسلم', 'The Prophet ﷺ said')).toEqual([])
  })
  it('«صلِّ على النبي ﷺ»: never praying to or for him', () => {
    expect(rules('en', 'والإكثار من الصلاة على النبي ﷺ', 'and praying for the Prophet ﷺ often')).toEqual(['salawat'])
    expect(rules('en', 'والإكثار من الصلاة على النبي ﷺ', 'and sending much salawat on the Prophet ﷺ')).toEqual([])
    expect(rules('fr', 'والإكثار من الصلاة على النبي ﷺ', 'et prier abondamment sur le Prophète ﷺ')).toEqual(['salawat'])
    expect(rules('fr', 'والإكثار من الصلاة على النبي ﷺ', 'et bénir abondamment le Prophète ﷺ')).toEqual([])
    expect(rules('ru', 'صلوا على النبي', 'молитесь за Пророка')).toEqual(['salawat'])
  })
  it('«دعاء» is not the prayer: the ritual prayer’s word where the Arabic says دعاء and not صلاة', () => {
    expect(rules('en', 'دعاء السفر', 'The travel prayer')).toEqual(['dua'])
    expect(rules('en', 'دعاء السفر', 'The travel supplication')).toEqual([])
    expect(rules('fr', 'دعاء السفر في مسلم', 'Prière du voyage dans Muslim')).toEqual(['dua'])
    expect(rules('de', 'دعاء السفر', 'Das Reisegebet')).toEqual(['dua'])
    expect(rules('de', 'دعاء من القرآن', 'Ein Bittgebet aus dem Quran')).toEqual([])
    expect(rules('tr', 'دعاء السفر', 'Yolculuk namazı')).toEqual(['dua'])
    // a text about the prayer itself is not checked by this rule
    expect(rules('en', 'الدعاء في الصلاة', 'Supplication in the prayer')).toEqual([])
  })
  it('«ولي» is not a saint; «عبادة» is not love; the attributes without ta’wil', () => {
    expect(rules('en', 'أولياء الله', 'The saints of Allah')).toEqual(['wali'])
    expect(rules('en', 'أولياء الله', 'The allies of Allah')).toEqual([])
    expect(rules('hi', 'العبادة لله وحده', 'भक्ति केवल अल्लाह के लिए')).toEqual(['ibada'])
    expect(rules('hi', 'العبادة لله وحده', 'इबादत केवल अल्लाह के लिए')).toEqual([])
    expect(rules('en', 'يد الله', 'the hand means power')).toEqual(['attributes'])
  })
  it('the marks are set aside before matching', () => {
    expect(normAr('صَلِّ عَلَى النَّبِيِّ')).toBe('صل علي النبي')
    expect(rules('en', 'صَلِّ عَلَى النَّبِيِّ ﷺ', 'Pray for the Prophet ﷺ')).toEqual(['salawat'])
  })
})

describe('a later language’s pack beside its Arabic (langs-w1)', () => {
  it('rows by table and key, plural forms by their base key', () => {
    const rows = packRows({ _meta: {}, 'a.ts#T': { x: 'Mungu', 'n.one': 'dua moja' } }, [
      { table: 'a.ts#T', key: 'x', ar: 'الله', en: 'Allah' },
      { table: 'a.ts#T', key: 'n', ar: 'دعاء', en: 'supplication' },
    ])
    expect(rows).toEqual([
      { id: 'a.ts#T#x', ar: 'الله', text: 'Mungu' },
      { id: 'a.ts#T#n.one', ar: 'دعاء', text: 'dua moja' },
    ])
    expect((checkStrings('sw', rows) as { rule: string }[]).map((f) => f.rule)).toEqual(['allah'])
  })
})

describe('the English texts this review fixed', () => {
  it('the welcome’s suggestion says Allah, and the travel and guest supplications are not «prayer»', () => {
    const sug = fs.readFileSync(path.join(ROOT, 'web/src/config/suggestions.ts'), 'utf8')
    expect(sug).toContain("'Why did Allah create human beings?'")
    expect(sug).not.toMatch(/\bGod\b/)
    const maw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mawaqif.json'), 'utf8')) as { situations: { stages?: { name?: { ar: string; en: string }; items?: { intro?: { ar: string; en: string } }[] }[] }[] }
    const pairs: { ar: string; en: string }[] = []
    for (const s of maw.situations)
      for (const st of s.stages ?? []) {
        if (st.name?.ar) pairs.push(st.name)
        for (const it of st.items ?? []) if (it.intro?.ar) pairs.push(it.intro)
      }
    const found = pairs.flatMap((p) => (checkString('en', p.ar, p.en) as { rule: string }[]).map((f) => `${p.ar} → ${p.en}: ${f.rule}`))
    expect(found).toEqual([])
    expect(pairs.find((p) => p.ar === 'دعاء السفر')?.en).toBe('The travel supplication')
  })
})
