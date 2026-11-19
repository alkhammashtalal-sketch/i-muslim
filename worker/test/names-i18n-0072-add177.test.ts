// Add-on 0072-add177 §3د (Talal): under the Arabic name, its meaning in the reader's language: human first (an
// IslamHouse book), else method 2 from the card's own short Arabic meaning (scripts/names/i18n-check.mjs), shown only
// once an independent review passed it (scripts/names/i18n-build.mjs), marked «ترجمة آلية».
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { cardSentences, checkAll, LANGS, rowFaults, scope, nameIn } from '../../scripts/names/i18n-check.mjs'
import { buildAll, webOf } from '../../scripts/names/i18n-build.mjs'
import { evidenceRefs, glossOf, type NamesI18nFile } from '../../web/src/v2/daily/names/name-i18n'

const ROOT = path.resolve(import.meta.dirname, '../..')
const card1 = () => scope().find((c: { n: number }) => c.n === 1)!

describe('the names’ meaning outside Arabic (add-on 0072-add177 §3د)', () => {
  it('every card has its short Arabic meaning (the first «قراءة ميسرة» sentence), and it is not an ayah or a hadith', () => {
    const cards = scope()
    expect(cards).toHaveLength(99)
    for (const c of cards) {
      expect(c.ar, `card ${c.n}`).toBeTruthy()
      expect(c.ar, `card ${c.n}`).not.toMatch(/[﴿﴾]/)
    }
  })

  it('every language file passes the checker (the Arabic now, the name as pronounced, the scripts, the marks)', () => {
    expect(checkAll()).toEqual([])
  })

  it('the checker refuses a row that drops the name’s pronunciation, keeps Arabic, or is not marked machine', () => {
    const c = card1()
    const row = (lang: string, tr: string) => ({ id: 'name-1.meaning', n: 1, ar: c.ar, tr, mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null })
    expect(rowFaults('en', row('en', 'The One whom all creation turns to.'), c).join()).toMatch(/not written «As-Samad»/)
    expect(rowFaults('en', row('en', 'As-Samad is الذي يقصده.'), c).join()).toMatch(/Arabic letters/)
    expect(rowFaults('ru', row('ru', 'Ас-Самад — Тот, к Кому обращаются (Samad).'), c).join()).toMatch(/Latin letters/)
    expect(rowFaults('th', row('th', `${nameIn('th', 'الصمد')} คือ`), c)).toEqual([])
    expect(rowFaults('th', { ...row('th', `${nameIn('th', 'الصمد')} คือ`), label: 'x' }, c).join()).toMatch(/not marked/)
    expect(rowFaults('en', { ...row('en', 'As-Samad is the One whom all creation turns to.'), ar: 'غير' }, c).join()).toMatch(/not the card's short meaning/)
    expect(rowFaults('en', { ...row('en', 'As-Samad is the One whom all creation turns to.'), status: 'reviewed', reviewer: 'x' }, c).join()).toMatch(/back-translation/)
  })

  it('decision 135 (ج): an evidence quote needs a scholar’s sentence of the card that quotes no three words of the hadith, and ends the line', () => {
    const c = scope().find((x: { n: number }) => x.n === 15)!
    const ev = 'أنت الأولُ فليس قبلك شيء'
    const basis = { ar: 'فالأول: يدل على أن كل ما سواه حادث كائن بعد أن لم يكن', author: 'عبد الرحمن بن ناصر السعدي', book: 'تفسير أسماء الله الحسنى' }
    const quote = { text: ev, kind: 'evidence', source: 'evidence: HadeethEnc hadith 6335 (Muslim 2713)' }
    const row = (over: Record<string, unknown> = {}) => ({ id: 'name-15.meaning', n: 15, ar: c.ar, tr: `Al-Awwal indicates what the scholar says. «${ev}»`, mark: 'machine', label: 'ترجمة آلية', status: 'draft', reviewer: null, quotes: [quote], basis: [basis], ...over })
    expect(rowFaults('en', row(), c)).toEqual([])
    expect(rowFaults('en', row({ basis: undefined }), c).join()).toMatch(/needs the scholar's sentence/)
    expect(rowFaults('en', row({ basis: [{ ...basis, ar: 'جملة ليست في البطاقة' }] }), c).join()).toMatch(/not in the card's data/)
    expect(rowFaults('en', row({ basis: [{ ...basis, ar: 'أنت الأول فليس قبلك شيء' }] }), c).join()).toMatch(/not in the card's data|quotes the hadith/)
    expect(rowFaults('en', row({ tr: `«${ev}» Al-Awwal indicates what the scholar says.` }), c).join()).toMatch(/ends the line/)
    expect(rowFaults('en', row({ quotes: [{ ...quote, source: 'a book' }] }), c).join()).toMatch(/HadeethEnc reference/)
    // the six rows of the rule: every built evidence row of a reviewed language keeps its reference for the screen
    for (const lang of LANGS) {
      for (const r of (webOf(lang)?.meaning ? Object.values(webOf(lang)!.meaning) : []) as Array<{ evidence?: Array<{ source: string }> }>) {
        for (const e of r.evidence ?? []) expect(e.source).toMatch(/HadeethEnc/)
      }
    }
  })

  it('the built files are what the sources give now (run node scripts/names/i18n-build.mjs)', () => {
    const files = buildAll()
    const dir = path.join(ROOT, 'data/names-i18n')
    const onDisk = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    expect(onDisk).toEqual(Object.keys(files).sort())
    for (const [f, v] of Object.entries(files)) expect(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), f).toEqual(v)
  })

  it('a draft is never shown: the built file of a language carries only reviewed or human meanings', () => {
    for (const lang of LANGS) {
      const w = webOf(lang)
      const rows = (() => {
        const f = path.join(ROOT, 'data/method2/names', `${lang}.json`)
        return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')).rows as { n: number; status: string; mark: string }[]) : []
      })()
      const shown = new Set(rows.filter((r) => r.mark === 'human' || r.status === 'reviewed').map((r) => String(r.n)))
      expect(Object.keys(w?.meaning ?? {}).sort(), lang).toEqual([...shown].sort())
    }
  })

  it('batch 4: a HadeethEnc quote with an empty author is named by its `by` in the card sentences', () => {
    const q = cardSentences(4).find((x: { text: string }) => x.text.startsWith('لا شفاء حاصل للمريض'))
    expect(q?.author).toBe('شارح موسوعة الأحاديث النبوية')
    for (const n of [4, 15, 16, 31]) for (const x of cardSentences(n)) if (!x.plain) expect(x.author, `${n}: ${x.text.slice(0, 20)}`).toBeTruthy()
  })

  it('batch 4: the screen shows the evidence’s HadeethEnc number with its page in the reader’s language', () => {
    const src = (id: string) => `evidence: the hadith's Arabic as in HadeethEnc hadith ${id} (Muslim 2713); no de human translation of it in the app's data`
    expect(evidenceRefs('de', [{ text: 'x', source: src('6335') }])).toEqual([{ id: '6335', url: 'https://hadeethenc.com/de/browse/hadith/6335' }])
    expect(evidenceRefs('de', [{ text: 'x', source: src('6335') }, { text: 'y', source: src('6335') }]).length).toBe(1)
    expect(evidenceRefs('de', [{ text: 'x', source: 'a book' }])).toEqual([])
    expect(evidenceRefs('de', undefined)).toEqual([])
    const file: NamesI18nFile = { lang: 'de', tag: 'de', script: 'Latn', pron: null, meaning: { '15': { text: 'Al-Awwal … «x»', evidence: [{ text: 'x', source: src('6335') }] }, '1': { text: 'plain' } }, cardOf: { الأول: 15, الصمد: 1 } }
    expect(glossOf(file, 'de', 'الأول')?.refs).toEqual([{ id: '6335', url: 'https://hadeethenc.com/de/browse/hadith/6335' }])
    expect(glossOf(file, 'de', 'الصمد')).not.toHaveProperty('refs')
    // every built evidence row of every language gives a reference
    for (const lang of LANGS) {
      for (const r of (webOf(lang)?.meaning ? Object.values(webOf(lang)!.meaning) : []) as Array<{ evidence?: Array<{ source: string }> }>) {
        if (r.evidence?.length) expect(evidenceRefs(lang, r.evidence as never).length, lang).toBeGreaterThan(0)
      }
    }
  })

  it('the screen’s gloss: nothing in Arabic or without a file; the meaning marked machine unless it is human', () => {
    const file: NamesI18nFile = { lang: 'en', tag: 'en', script: 'Latn', pron: { الصمد: 'As-Samad' }, meaning: { '1': { text: 'As-Samad is …' } }, cardOf: { الصمد: 1 } }
    expect(glossOf(file, 'ar', 'الصمد')).toBeNull()
    expect(glossOf(null, 'en', 'الصمد')).toBeNull()
    expect(glossOf(file, 'fr', 'الصمد')).toBeNull()
    expect(glossOf(file, 'en', 'الصمد')).toEqual({ tag: 'en', arabicScript: false, pron: 'As-Samad', meaning: 'As-Samad is …', machine: true, human: null })
    const human = { ...file, meaning: { '1': { text: 'x', human: { book: 'B', translator: 'T', url: 'https://islamhouse.com/x' } } } }
    expect(glossOf(human, 'en', 'الصمد')?.machine).toBe(false)
    expect(glossOf({ ...file, pron: null, meaning: {} }, 'en', 'الصمد')).toBeNull()
  })
})
