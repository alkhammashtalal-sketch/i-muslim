// The luxury name card (add-on 0072-add11 §1): its model (web/src/v2/daily/names/name-card-model.ts). The sections in
// order and present-only (a section the server does not send is absent, never filled); what the home shows before
// «أكمل القراءة»; the quotes' attribution and source lines by the rules of «من أقوال السلف» (add-on 0072-add4); a quote
// short of what the rules ask is left out, never mended; «أثره في قلبك» takes the readings' place only when sent. And the
// card's strings in the ten languages, with no exclamation mark, and the shamsa the widgets' file byte for byte.
//
// Add-ons 0072-add79 §2 and 0072-add80 §2–3 (CLAUDE.md §8: a text under a title names its subject, else the place
// is hidden). The name card's «ادعُ الله به» shows only a dua that contains the name (both names for the two pairs):
// a prophetic dua of HadeethEnc first, then a Quranic dua or praise, else nothing (scripts/names/add79-duas.mjs); its
// «تفسير الآية» only for an ayah that contains the name. And every reminder (data/reminders.json) and calendar day
// (data/calendar-events.json) whose evidence names its topic, but for the exceptions listed here. One matcher for all:
// worker/test/name-match.ts. The checks against data/processed skip without it.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { authorBy, cardPlan, contextRequired, heartOf, meaningHadithRef, meaningHadithShown, quoteAttribution, quoteOrigin, quoteRef, quoteSite, quoteSource, riyadhNoon, SECTIONS, shownCount, shownQuotes, toArabicDigits, contextText, toLatinDigits } from '../../web/src/v2/daily/names/name-card-model'
import { NAME_CARD } from '../../web/src/v2/daily/names/strings-name-card'
import data from '../../data/names-daily.json'
import reminders from '../../data/reminders.json'
import calendar from '../../data/calendar-events.json'
import { DUAS, EVIDENCE_AYAH, NO_QUOTE, TAFSIR_HIDDEN } from '../../scripts/names/add79-duas.mjs'
import { namesIt, unify, wordsNaming } from './name-match'
import { hadithLines } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const
// The shape worker/src/names-day.ts sends (the content branch, data/names-enriched.json).
const q = (o: Record<string, unknown> = {}) => ({ text: 'نص', by: 'ابن عباس', attribution: 'qala', author: 'ابن جرير الطبري', book: 'جامع البيان', ref: 'ج24 - ص692', url: 'https://shamela.ws/book/1/1', ...o })
const none = { evidence: 0, meaning: 0, salaf: 0, heart: 0, dua: 0, tafsir: 0 }

describe('the sections (add-on 0072-add11 §1)', () => {
  it('six, in Talal’s order', () => {
    expect([...SECTIONS]).toEqual(['evidence', 'meaning', 'salaf', 'heart', 'dua', 'tafsir'])
  })
  it('present-only: what has nothing is absent', () => {
    expect(cardPlan({ ...none, evidence: 1, dua: 1, tafsir: 1, heart: 1 }, 'page').present).toEqual(['evidence', 'heart', 'dua', 'tafsir'])
    expect(cardPlan({ ...none, evidence: 1 }, 'page')).toEqual({ present: ['evidence'], lead: ['evidence'], more: false })
  })
  it('the home: the evidence, the first meaning and one saying, then «أكمل القراءة» for the rest', () => {
    const p = cardPlan({ evidence: 1, meaning: 3, salaf: 2, heart: 1, dua: 1, tafsir: 1 }, 'home')
    expect(p.lead).toEqual(['evidence', 'meaning', 'salaf'])
    expect(p.more).toBe(true)
    expect(shownCount('meaning', 3, false, p)).toBe(1)
    expect(shownCount('salaf', 2, false, p)).toBe(1)
    expect(shownCount('heart', 1, false, p)).toBe(0)
    expect(shownCount('meaning', 3, true, p)).toBe(3)
    expect(shownCount('tafsir', 1, true, p)).toBe(1)
  })
  it('the home with nothing more: no «أكمل القراءة», all shown', () => {
    const p = cardPlan({ ...none, evidence: 1, meaning: 1 }, 'home')
    expect(p.more).toBe(false)
    expect(shownCount('meaning', 1, false, p)).toBe(1)
  })
  it('the three whose only Quranic text is a dua lead with it', () => {
    const p = cardPlan({ ...none, dua: 1, tafsir: 1, heart: 1 }, 'home')
    expect(p.lead).toEqual(['dua'])
    expect(shownCount('dua', 1, false, p)).toBe(1)
    expect(p.more).toBe(true)
  })
})

describe('the quotes (add-on 0072-add11 §2, the rules of 0072-add4)', () => {
  it('«قال» for a connected chain, «يُروى عن» for any other', () => {
    expect(quoteAttribution(q())).toBe('قال ابن عباس')
    expect(quoteAttribution(q({ attribution: 'yurwa' }))).toBe('يُروى عن ابن عباس، ولا يثبت')
  })
  it('the book, its author as read after «لـ», the volume and page', () => {
    expect(quoteRef(q())).toBe('ج24، ص692')
    expect(quoteSource(q())).toBe('«جامع البيان» لابن جرير الطبري، ج24، ص692')
    expect(quoteSource(q({ ref: 'ص99' }))).toBe('«جامع البيان» لابن جرير الطبري، ص99')
    // The authors of batch 1.
    expect(authorBy('عبد الرحمن بن ناصر السعدي')).toBe('لعبد الرحمن بن ناصر السعدي')
    expect(authorBy('ابن قيم الجوزية')).toBe('لابن قيم الجوزية')
    expect(authorBy('ابن كثير')).toBe('لابن كثير')
    expect(authorBy('أبو سليمان الخطابي')).toBe('لأبي سليمان الخطابي')
    expect(authorBy('أبو بكر البيهقي')).toBe('لأبي بكر البيهقي')
    expect(authorBy('الحليمي')).toBe('للحليمي')
  })
  it('the link’s words: the site', () => {
    expect(quoteSite('https://shamela.ws/book/1/1')).toBe('المكتبة الشاملة')
    expect(quoteSite('https://quran.ksu.edu.sa/tafseer/tabary/sura112-aya2.html')).toBe('المصحف الإلكتروني')
    expect(quoteSite('not a url')).toBe('')
  })
  it('a quote short of the rules is left out, never mended; one to four (four on الشافي, add-on 0072-add23 §1)', () => {
    expect(shownQuotes(undefined)).toEqual([])
    expect(shownQuotes([q({ text: ' ' }), q({ by: '' }), q({ url: 'http://shamela.ws/' }), q({ attribution: 'x' }), q({ book: '' }), q({ author: '' })])).toEqual([])
    // A prophet's words in the ayah: never without their context line.
    expect(shownQuotes([q({ context_required: true })])).toEqual([])
    expect(shownQuotes([q({ context_required: true, context: 'في تفسير قوله تعالى في الشعراء 80' })])).toHaveLength(1)
    expect(shownQuotes([q(), q(), q(), q(), q()])).toHaveLength(4)
  })
})

describe('«أثره في قلبك» (§3)', () => {
  const rd = { meaning: 'م', easy: 'ي', deep: ['ع'] }
  it('the rewrite when the server sends it, else the readings as they are, else nothing', () => {
    expect(heartOf({ heart: 'فقرة', readings: rd })).toEqual({ kind: 'heart', paragraphs: ['فقرة'] })
    expect(heartOf({ heart: 'أولى\nثانية' })).toEqual({ kind: 'heart', paragraphs: ['أولى', 'ثانية'] })
    expect(heartOf({ heart: ' ', readings: rd })).toEqual({ kind: 'readings', readings: rd })
    expect(heartOf({})).toBeNull()
  })
})

describe('the batch of the content branch, when it is here (data/names-enriched.json)', () => {
  const file = path.join(ROOT, 'data/names-enriched.json')
  it.skipIf(!fs.existsSync(file))('every quote of it passes the card’s rules, none left out', () => {
    const d = JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: Record<string, { meaning?: unknown[]; salaf?: unknown[] }> }
    for (const e of Object.values(d.entries))
      for (const k of ['meaning', 'salaf'] as const) if (e[k]) expect(shownQuotes(e[k])).toHaveLength(Math.min(4, e[k]!.length))
  })
})

describe('the header’s date', () => {
  it('the Riyadh day’s noon', () => {
    expect(riyadhNoon('2026-10-25').toISOString()).toBe('2026-10-25T09:00:00.000Z')
  })
})

describe('the card’s strings', () => {
  it('ten languages, every key, no exclamation mark; Talal’s titles in Arabic', () => {
    const keys = Object.keys(NAME_CARD.ar).sort()
    for (const l of LANGS) {
      expect(Object.keys(NAME_CARD[l]).sort()).toEqual(keys)
      for (const v of Object.values(NAME_CARD[l])) {
        expect(v.trim()).not.toBe('')
        expect(v).not.toMatch(/[!！¡]/)
      }
      expect(NAME_CARD[l].ofCount).toContain('{n}')
      expect(NAME_CARD[l].ofCount).toContain('{count}')
    }
    const ar = NAME_CARD.ar
    expect([ar.today, ar.evidence, ar.meaning, ar.salaf, ar.heart, ar.dua, ar.tafsir, ar.readMore, ar.share]).toEqual([
      'اسم الله لليوم',
      'الدليل',
      'معنى الاسم عند العلماء',
      'من أقوال السلف في الاسم',
      'أثره في قلبك',
      'ادعُ الله به',
      'تفسير الآية',
      'أكمل القراءة',
      'شارك',
    ])
  })
})

describe('the pictures', () => {
  const sha = (p: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex')
  it('the shamsa, the sky and the paper are the widgets’ own files, byte for byte', () => {
    const W = 'web/ios/App/MuslimWidgets/Assets.xcassets'
    expect(sha('web/public/art/medallion.png')).toBe(sha(`${W}/medallion.imageset/medallion.png`))
    // The painting's starless lapis since add-on 0072-add53 (web/scripts/sky-lapis-cut.py), drawn once as cover.
    expect(sha('web/public/art/sky-lapis.png')).toBe(sha(`${W}/sky.imageset/sky.png`))
    expect(sha('web/public/art/paper.png')).toBe(sha(`${W}/paper.imageset/paper.png`))
  })
})

// Add-on 0072-add16: what the server now sends for batch 1 after its second review, as the card reads it.
describe('add-on 0072-add16: the hadith on the meaning, the required context, the origin, two pages', () => {
  const ref = { id: '6335', grade: 'صحيح', attribution: 'رواه مسلم', url: 'https://hadeethenc.com/ar/browse/hadith/6335' }
  const h = { id: '6335', title: null, text: 'اللهم أنت الأول فليس قبلك شيء', grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null }
  it('meaningHadith: whole or none, never mended', () => {
    expect(meaningHadithRef(ref)).toEqual(ref)
    for (const bad of [undefined, null, 'x', { ...ref, id: '63a5' }, { ...ref, grade: '' }, { ...ref, attribution: undefined }, { ...ref, url: 'http://hadeethenc.com/ar/browse/hadith/6335' }, { ...ref, url: 'https://example.com/6335' }]) expect(meaningHadithRef(bad)).toBeNull()
  })
  it('the hadith shown is the one named, with the same grade and takhrij letter for letter, else none', () => {
    expect(meaningHadithShown(ref, h)).toBe(h)
    expect(meaningHadithShown(ref, { ...h, id: '6336' })).toBeNull()
    expect(meaningHadithShown(ref, { ...h, grade: 'حسن' })).toBeNull()
    expect(meaningHadithShown(ref, { ...h, attribution: 'متفق عليه' })).toBeNull()
    expect(meaningHadithShown(null, h)).toBeNull()
    expect(meaningHadithShown(ref, null)).toBeNull()
  })
  it('contextRequired, the server’s name, as context_required: without its context line the quote is left out', () => {
    expect(contextRequired(q({ contextRequired: true }))).toBe(true)
    expect(contextRequired(q({ context_required: true }))).toBe(true)
    expect(contextRequired(q())).toBe(false)
    expect(shownQuotes([q({ contextRequired: true })])).toEqual([])
    expect(shownQuotes([q({ contextRequired: true, context: 'في التعبد باسمه الأول' })])).toHaveLength(1)
  })
  it('origin: its words and a https link, or none; the HadeethEnc link reads «موسوعة الأحاديث»', () => {
    const o = { text: 'وأصله في البخاري (4563، 4564)', url: 'https://hadeethenc.com/ar/browse/hadith/65287' }
    expect(quoteOrigin(q({ origin: o }))).toEqual(o)
    expect(quoteOrigin(q())).toBeNull()
    expect(quoteOrigin(q({ origin: { ...o, text: ' ' } }))).toBeNull()
    expect(quoteOrigin(q({ origin: { ...o, url: 'javascript:alert(1)' } }))).toBeNull()
    expect(quoteSite(o.url)).toBe('موسوعة الأحاديث')
  })
  it('two printed pages: «ج1، ص219–220»', () => {
    // Kept on one line: word joiners on both sides of the dash.
    expect(quoteRef(q({ ref: 'ج1 - ص219–220' }))).toBe('ج1، ص219\u2060–\u2060220')
    expect(quoteSource(q({ ref: 'ج1 - ص219–220', book: 'الأسماء والصفات', author: 'أبو بكر البيهقي' })).replace(/\u2060/g, '')).toBe('«الأسماء والصفات» لأبي بكر البيهقي، ج1، ص219–220')
  })
  it('the batch’s own: الأول، الآخر، الظاهر name HadeethEnc 6335 whole; the nine required context lines have theirs', () => {
    const file = path.join(ROOT, 'data/names-enriched.json')
    if (!fs.existsSync(file)) return
    const { entries } = JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: Record<string, { meaning?: Record<string, unknown>[]; salaf?: Record<string, unknown>[]; meaningHadith?: unknown }> }
    for (const n of ['15', '16', '17']) expect(meaningHadithRef(entries[n].meaningHadith), n).toEqual(ref)
    const all = Object.values(entries).flatMap((e) => [...(e.meaning ?? []), ...(e.salaf ?? [])])
    const req = all.filter((x) => contextRequired(x as never))
    expect(req.length).toBeGreaterThan(0)
    for (const x of req) expect(shownQuotes([x]), String(x.text)).toHaveLength(1)
  })
})

// Add-on 0072-add23: §1 Ibn Baz on الشافي (a fatwa page, four meanings there), §4.4–4.5 the card's numbers.
describe('add-on 0072-add23: Ibn Baz’s fatwa page, four on الشافي, Arabic-Indic digits for the volume and page', () => {
  it('the volume and page in Arabic-Indic digits in the Arabic interface only; nothing else changes', () => {
    expect(toArabicDigits('ج10، ص29')).toBe('ج١٠، ص٢٩')
    expect(quoteRef(q({ ref: 'ج10 - ص29' }), true)).toBe('ج١٠، ص٢٩')
    expect(quoteRef(q({ ref: 'ج10 - ص29' }))).toBe('ج10، ص29')
    expect(quoteRef(q({ ref: 'ج1 - ص219–220' }), true)).toBe('ج١، ص٢١٩⁠–⁠٢٢٠')
    expect(quoteSource(q({ ref: 'ص946', book: 'تيسير الكريم الرحمن', author: 'عبد الرحمن بن ناصر السعدي' }), true)).toBe('«تيسير الكريم الرحمن» لعبد الرحمن بن ناصر السعدي، ص٩٤٦')
  })
  it('a fatwa page: no volume or page, the site «موقع ابن باز»', () => {
    const f = q({ ref: '', book: 'فتاوى نور على الدرب', author: 'عبد العزيز بن باز', url: 'https://binbaz.org.sa/fatwas/8104/%D8%AD%D9%83%D9%85' })
    expect(quoteSource(f, true)).toBe('«فتاوى نور على الدرب» لعبد العزيز بن باز')
    expect(quoteSite(f.url)).toBe('موقع ابن باز')
    expect(shownQuotes([f])).toHaveLength(1)
  })
  it('up to four quotes; the batch’s الشافي shows its four, Ibn Baz’s two last', () => {
    expect(shownQuotes([q(), q(), q(), q(), q()])).toHaveLength(4)
    const file = path.join(ROOT, 'data/names-enriched.json')
    if (!fs.existsSync(file)) return
    const m = (JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: Record<string, { meaning?: unknown[] }> }).entries['4'].meaning!
    if (m.length < 4) return
    const shown = shownQuotes(m)
    expect(shown).toHaveLength(4)
    expect(shown.slice(2).map((x) => x.by)).toEqual(['ابن باز', 'ابن باز'])
  })
})

// Add-on 0072-add33 §3: the ayah's number in the context line, as the volume and page.
describe('add-on 0072-add33 §3: the context line’s ayah number', () => {
  it('Arabic-Indic in the Arabic interface, Western in the others; only the digits change', () => {
    expect(contextText('في تفسير قوله تعالى في الشعراء 80', true)).toBe('في تفسير قوله تعالى في الشعراء ٨٠')
    expect(contextText('في تفسير قوله تعالى في الشعراء 80', false)).toBe('في تفسير قوله تعالى في الشعراء 80')
    expect(contextText('في تفسير قوله تعالى في البقرة ١٦٣', false)).toBe('في تفسير قوله تعالى في البقرة 163')
    expect(contextText('في التعبد باسمه الأول', true)).toBe('في التعبد باسمه الأول')
    expect(toLatinDigits(toArabicDigits('0123456789'))).toBe('0123456789')
  })
  it('every context line of the batch: the same letters in both, digits apart', () => {
    const file = path.join(ROOT, 'data/names-enriched.json')
    if (!fs.existsSync(file)) return
    const { entries } = JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: Record<string, { meaning?: { context?: string }[]; salaf?: { context?: string }[] }> }
    const ctx = Object.values(entries).flatMap((e) => [...(e.meaning ?? []), ...(e.salaf ?? [])]).map((q) => q.context).filter((c): c is string => !!c)
    expect(ctx.some((c) => /[0-9]/.test(c))).toBe(true)
    for (const c of ctx) {
      expect(contextText(c, true)).not.toMatch(/[0-9]/)
      expect(contextText(c, false)).not.toMatch(/[٠-٩]/)
      expect(toLatinDigits(contextText(c, true))).toBe(toLatinDigits(c))
    }
  })
})

const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')

type Dua = { kind: 'ayah' | 'hadith'; id: string; praise?: boolean }
type Decision = { duas: Dua[]; words?: Record<string, string>; flag?: string }
const D = DUAS as Record<number, Decision>
const entries = data.entries as unknown as { n: number; name: string; ayah: string | null; hadith: string | null; meaningAyah: string | null; duas: Dua[]; tafsirOf: string | null }[]

/** The Arabic rows of HadeethEnc by id (the ones asked for), as /api/adhkar/hadith serves them. */
function hadithRows(ids: Set<string>) {
  const rows = new Map<string, { hadeeth: string; tier: string; grade: string; mawquf?: boolean }>()
  for (const l of hadithLines('ar')) {
    if (!l.startsWith('{"lang":"ar"')) continue
    const r = JSON.parse(l)
    if (ids.has(r.id)) rows.set(r.id, r)
  }
  return rows
}
const ayat = () => new Map(fs.readFileSync(QURAN, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((r: { id: string; text: string }) => [r.id, r.text] as const))

describe('the matcher (worker/test/name-match.ts)', () => {
  it('unifies the script: tashkeel and Mushaf marks, alef forms, hamza seats, the dagger alef', () => {
    expect(namesIt('رَبَّنَا إِنَّكَ رَءُوفٌ رَّحِيمٌ', 'الرؤوف')).toBe(true)
    expect(namesIt('إِنَّكَ رَؤُوفٌ', 'الرءوف')).toBe(true)
    expect(namesIt('عَٰلِمُ ٱلۡغَيۡبِ وَٱلشَّهَٰدَةِ ٱلۡكَبِيرُ ٱلۡمُتَعَالِ', 'المتعال')).toBe(true)
    expect(namesIt('عَٰلِمُ ٱلۡغَيۡبِ', 'العالم')).toBe(true)
    expect(namesIt('اللهم فاطِرَ السماوات والأرض عالم الغيبِ والشهادة', 'العالم')).toBe(true)
  })

  it('reads a word with its conjunction, article, pronoun or plural: يا حي، وليّي، مولانا، الوارثين', () => {
    expect(namesIt('أَنتَ مَوْلَانَا فَانصُرْنَا', 'المولى')).toBe(true)
    expect(namesIt('أَنتَ وَلِيِّي فِي الدُّنْيَا', 'الولي')).toBe(true)
    expect(namesIt('وَأَنتَ خَيْرُ الْوَارِثِينَ', 'الوارث')).toBe(true)
    expect(namesIt('ربَّ كُلِّ شَيءٍ ومَلِيكَه', 'المليك')).toBe(true)
    expect(wordsNaming('اللهم إني أسألك بأنك أنت الله', 'الله')).toEqual(['اللهم', 'الله'])
    expect(wordsNaming('أَنتَ إلهي لا إله إلا أنت', 'الإله')).toEqual(['الهي', 'اله'])
  })

  it('does not take a near word for the name', () => {
    // The old card: «الأحد» under آل عمران 8, a dua by «الوهاب».
    expect(namesIt('رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ', 'الأحد')).toBe(false)
    // «وسلم» of the salutation is not «السلام»; «له» is not «الله».
    expect(namesIt('أن رسولَ اللهِ صلى الله عليه وسلم كانَ يقول: «سبُّوحٌ قُدُّوسٌ»', 'السلام')).toBe(false)
    expect(unify('صلى الله عليه وسلم')).toBe('')
    expect(wordsNaming('لا شريك له', 'الله')).toEqual([])
  })

  it('a name of two parts needs both', () => {
    expect(namesIt('أَنْتَ المُقَدِّمُ وَأَنْتَ المُؤَخِّرُ', 'المقدم المؤخر')).toBe(true)
    expect(namesIt('أَنْتَ المُقَدِّمُ', 'المقدم المؤخر')).toBe(false)
    expect(namesIt('إن الله هو المسعر القابض', 'القابض الباسط')).toBe(false)
  })
})

describe('«ادعُ الله به»: a dua that contains the name, else no slide (add-on 0072-add79 §2)', () => {
  it('the data is the decision of scripts/names/add79-duas.mjs, entry by entry', () => {
    // The reviewed file's 96; الحفي and المحسن (add-on 0072-add157 §1) have no dua that names them.
    const file = entries.filter((e) => e.n <= 96)
    expect(Object.keys(D).map(Number)).toEqual(file.map((e) => e.n))
    for (const e of file) expect(e.duas, e.name).toEqual(D[e.n].duas)
    for (const e of entries.filter((x) => x.n > 96)) expect(e.duas, e.name).toEqual([])
  })

  it('every hadith dua carries its words, and they name the name (both names for a pair)', () => {
    for (const e of entries)
      for (const d of e.duas.filter((x) => x.kind === 'hadith')) {
        const w = D[e.n].words?.[d.id]
        expect(w, `${e.name} ${d.id}`).toBeTruthy()
        expect(namesIt(w!, e.name), `${e.name}: «${w}»`).toBe(true)
      }
    for (const name of ['القابض الباسط', 'المقدم المؤخر']) expect(entries.find((e) => e.name === name), name).toBeTruthy()
  })

  it('no al-Fatiha 2 «praise» left for a name it does not contain, and a praise is a Quranic one', () => {
    for (const e of entries) for (const d of e.duas) if (d.praise) expect(d.kind, e.name).toBe('ayah')
    expect(entries.filter((e) => e.duas.some((d) => d.id === 'quran:1:2')).map((e) => e.name)).toEqual([])
  })

  it('the two left with nothing quoted, and no other (الحكم has its evidence since add-on 0072-add96 §3)', () => {
    const bare = entries.filter((e) => !e.ayah && !e.hadith && !e.meaningAyah && !e.duas.length).map((e) => e.n)
    // And المانع, card 99 since add-on 0072-add158 §1.4: like المعطي, no text of our data names it; its card is its
    // readings from the scholars' quoted words (worker/test/names-pair-158.test.ts).
    expect(bare).toEqual([...NO_QUOTE, 99])
  })

  it.skipIf(!fs.existsSync(HADITH))('every hadith dua: an accepted Arabic row (sahih or hasan, not mawquf), its words verbatim in it', () => {
    const want = new Set(entries.flatMap((e) => e.duas.filter((d) => d.kind === 'hadith').map((d) => d.id)))
    const rows = hadithRows(want)
    for (const e of entries)
      for (const d of e.duas.filter((x) => x.kind === 'hadith')) {
        const r = rows.get(d.id)
        expect(r, `${e.name} ${d.id}`).toBeTruthy()
        expect(['1', '2', '3'], `${e.name} ${d.id}`).toContain(r!.tier)
        expect(r!.grade, `${e.name} ${d.id}`).toMatch(/صحيح|حسن/)
        expect(r!.mawquf ?? false, `${e.name} ${d.id}`).toBe(false)
        expect(r!.hadeeth.includes(D[e.n].words![d.id]), `${e.name} ${d.id}: «${D[e.n].words![d.id]}»`).toBe(true)
        expect(namesIt(r!.hadeeth, e.name), `${e.name} ${d.id}`).toBe(true)
      }
  })

  it.skipIf(!fs.existsSync(QURAN))('every Quranic dua or praise contains the name, after the script is unified', () => {
    const q = ayat()
    for (const e of entries)
      for (const d of e.duas.filter((x) => x.kind === 'ayah')) {
        expect(q.has(d.id), `${e.name} ${d.id}`).toBe(true)
        expect(namesIt(q.get(d.id)!, e.name), `${e.name} ${d.id}`).toBe(true)
      }
  })
})

describe('«تفسير الآية» only for an ayah that contains the name (add-on 0072-add80 §2)', () => {
  it('الجواد، المعطي، المنان: no tafsir slide', () => {
    expect(TAFSIR_HIDDEN.map((n) => entries.find((e) => e.n === n)!.name)).toEqual(['الجواد', 'المعطي', 'المنان'])
    for (const n of TAFSIR_HIDDEN) expect(entries.find((e) => e.n === n)!.tafsirOf).toBeNull()
  })

  it('الحكم: al-Anʿam 114 its evidence and the ayah of its tafsir (add-on 0072-add96 §3)', () => {
    expect(EVIDENCE_AYAH).toEqual({ 84: 'quran:6:114' })
    expect(entries.find((e) => e.n === 84)).toMatchObject({ name: 'الحكم', ayah: 'quran:6:114', tafsirOf: 'quran:6:114', hadith: null, duas: [] })
  })

  it.skipIf(!fs.existsSync(QURAN))('every tafsir ayah shown contains the name', () => {
    const q = ayat()
    for (const e of entries) if (e.tafsirOf) expect(namesIt(q.get(e.tafsirOf)!, e.name), `${e.name} ${e.tafsirOf}`).toBe(true)
  })
})

describe('the evidence names its subject (add-on 0072-add80 §3)', () => {
  // Exception, by its label: `meaningAyah` is shown as «شاهد للمعنى من القرآن، لا للفظ الاسم» (الجواد، الرب), so
  // its wording is not checked.
  it.skipIf(!fs.existsSync(QURAN))('the names: every evidence ayah contains the name', () => {
    const q = ayat()
    for (const e of entries) if (e.ayah) expect(namesIt(q.get(e.ayah)!, e.name), `${e.name} ${e.ayah}`).toBe(true)
  })

  it.skipIf(!fs.existsSync(HADITH))('the names: every evidence hadith contains the name', () => {
    const rows = hadithRows(new Set(entries.map((e) => e.hadith).filter(Boolean) as string[]))
    for (const e of entries) if (e.hadith) expect(namesIt(rows.get(e.hadith)!.hadeeth, e.name), `${e.name} ${e.hadith}`).toBe(true)
  })

  // The topic word(s) each reminder's quote must name; all of them.
  const REMINDER_TOPIC: Record<string, string[]> = {
    fastBid: ['ثلاث', 'عشرة'],
    fastMonThu: ['الاثنين', 'الخميس'],
  }
  // Approved exceptions: what the quote is, and why it stands.
  const REMINDER_EXCEPTIONS: Record<string, { id: string; why: string }> = {
    // The hadith of the Names, general to the subject (add80: «عام في الباب، فلا مشكلة»).
    nameDay: { id: '64673', why: 'the general hadith of the 99 Names under «اسم الله لليوم»' },
  }
  // Known failures, to be fixed: the test fails once they are fixed, so the line is removed with the fix.
  // Friday's 65928 was the one, until add-on 0072-add87 took it out (cfa6f30): Friday's line stands alone, with no
  // hadith, until Abu Dawud 1047 of add-on 0072-add80 §1 comes.
  const REMINDER_KNOWN: Record<string, { id: string; topic: string[]; pending: string }> = {}

  it('every reminder is listed once: by its topic, as an approved exception, or as a known failure', () => {
    const keys = Object.keys(reminders.hadiths).sort()
    expect([...Object.keys(REMINDER_TOPIC), ...Object.keys(REMINDER_EXCEPTIONS), ...Object.keys(REMINDER_KNOWN)].sort()).toEqual(keys)
  })

  it('each reminder’s quote names its topic; the exceptions and the known failure as listed', () => {
    const H = reminders.hadiths as Record<string, { id: string; quote: { ar: string } }>
    for (const [k, words] of Object.entries(REMINDER_TOPIC)) for (const w of words) expect(wordsNaming(H[k].quote.ar, w).length, `${k} «${w}»`).toBeGreaterThan(0)
    for (const [k, x] of Object.entries(REMINDER_EXCEPTIONS)) expect(H[k].id, `${k}: ${x.why}`).toBe(x.id)
    for (const [k, x] of Object.entries(REMINDER_KNOWN)) {
      expect(H[k].id, `${k} (${x.pending})`).toBe(x.id)
      expect(x.topic.every((w) => wordsNaming(H[k].quote.ar, w).length > 0), `${k} is fixed: remove it from REMINDER_KNOWN (${x.pending})`).toBe(false)
    }
  })

  // The word(s) of each calendar day that its evidence must name; all of them.
  const DAY_TOPIC: Record<string, string[]> = {
    ramadan: ['رمضان'],
    last_ten: ['العشر', 'الأواخر'],
    odd_nights: ['الوتر', 'العشر'],
    eid_fitr: ['فطر'],
    six_shawwal: ['شوال'],
    arafah: ['عرفة'],
    tashreeq: ['التشريق'],
    muharram: ['المحرم'],
    tasua: ['التاسع'],
    ashura: ['عاشوراء'],
    shaban: ['شعبان'],
    mon_thu: ['الاثنين', 'الخميس'],
    white_days: ['البيض'],
  }
  // Approved exceptions: the quoted words name the day another way, or the whole hadith (shown from D1) names it.
  const DAY_EXCEPTIONS: Record<string, { words: string[]; inHadith?: string; why: string }> = {
    // «من هذه الأيام»: the quote stops before «يعني أيامَ العشر», which the hadith (6255) has.
    dhul_hijjah_ten: { words: ['الأيام'], inHadith: 'العشر', why: 'the hadith names «أيام العشر» after the quoted words' },
    // The day of the sacrifices: «واليوم الآخر تأكلون فيه من نسككم» names it by its «نسك», not by «الأضحى».
    eid_adha: { words: ['نسك'], why: 'named by its sacrifices («نسككم»), not by the word «الأضحى»' },
  }
  const events = calendar.events as { key: string; hadith_id: string; evidence: string }[]

  it('every calendar day is listed once: by its topic or as an approved exception', () => {
    expect([...Object.keys(DAY_TOPIC), ...Object.keys(DAY_EXCEPTIONS)].sort()).toEqual(events.map((e) => e.key).sort())
  })

  it('each calendar day’s evidence names its topic; the exceptions by their own words', () => {
    for (const e of events) {
      const words = DAY_TOPIC[e.key] ?? DAY_EXCEPTIONS[e.key].words
      for (const w of words) expect(wordsNaming(e.evidence, w).length, `${e.key} «${w}»`).toBeGreaterThan(0)
    }
  })

  it.skipIf(!fs.existsSync(HADITH))('an exception that leans on the whole hadith: the word is in its HadeethEnc row', () => {
    const lean = Object.entries(DAY_EXCEPTIONS).filter(([, x]) => x.inHadith)
    const rows = hadithRows(new Set(lean.map(([k]) => events.find((e) => e.key === k)!.hadith_id)))
    for (const [k, x] of lean) expect(wordsNaming(rows.get(events.find((e) => e.key === k)!.hadith_id)!.hadeeth, x.inHadith!).length, k).toBeGreaterThan(0)
  })
})
