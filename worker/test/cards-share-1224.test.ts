// «شارك كبطاقة» on every page with a text of ours (Talal's order of 24 December 2026, all-pages-1224 §3): the sets of the
// adhkar's lists and situations, the iftar dhikr, the occasions' and the reminders' hadiths, the new Muslim's steps and
// the qudsi hadith (web/src/v2/cards/decks.ts), over every row the repository holds, not a sample:
//   - every text on a card is the data's letter for letter, and its cards joined are the text;
//   - every quoted text has a source line, and the grade and the takhrij its page shows; the count is in its heading;
//   - outside Arabic the meaning is the file's human translation with its credit, never a reading or a machine's;
//   - the button and the set stand on one rule (web/src/v2/cards/shareable.ts; Talal, 24 December 14:28: the authentic
//     Sunna alone): the Quran, and what its own source grades sahih; no hasan, «لغيره», chain-only verdict, Companion's
//     saying or missing grade; nor a text the source has incomplete, nor one held back by its number (the review of 24
//     December). Checked both ways over every item, its button on the page as it is rendered;
//   - no card ends between a condition and its answer, nor beside the narrator's «أو قال»;
//   - no Arabic goes out to a reader of another language with nothing said of its meaning; a recitation never without the
//     hadith that names it;
//   - one button, one name, in the 32 languages; nothing of the person's is shared.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import highlights from '../../data/adhkar-highlights.json'
import counts from '../../data/adhkar-counts.json'
import split from '../../data/adhkar-split.json'
import mawaqif from '../../data/mawaqif.json'
import gradeMap from '../../data/hadith-grade-map.json'
import qudsiSample from '../../data/samples/qudsi-1.3.sample.json'
import { ALL_LANGS as LANGS, PACK_LANGS } from '../../shared/langs'
import type { Lang } from '../../shared/api'
import type { ToolHadith } from '../../web/src/v2/daily/api'
import type { HisnFile } from '../../web/src/v2/daily/adhkar/hisn-model'
import type { SayFiles } from '../../web/src/v2/daily/mawaqif/say-model'
import type { Hadith } from '../../web/src/v2/hadith/api'
import type { Deck, Measure } from '../../web/src/v2/cards/model'
import qudsiAll from '../../data/qudsi-1.3.json'
import fasting from '../../data/fasting-days.json'
import calendar from '../../data/calendar-events.json'
import reminders from '../../data/reminders.json'
import incomplete from '../../shared/incomplete-hadiths.json'
import unshared from '../../shared/unshared-hadiths.json'
import { unsharedHadith } from '../../shared/unshared-hadiths'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'
import { qudsiTakhrij, takhrijSaid } from '../src/qudsi-text'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
// the time light and its lazy layers are the reading mode's decoration, not its words
vi.mock('../../web/src/v2/daily/day-clock', () => ({ useDaySky: () => ({ state: 'morning' }) }))
vi.mock('../../web/src/v2/daily/names/time-layers-lazy', () => ({ TimeLayer: () => null }))
const { isnadEnd, layoutSectionX, MIN_SCALE, partsCondition, spansOf } = await import('../../web/src/v2/cards/model')
const { dhikrDeck, fridayDeck, qudsiDeck, stepDeck, toolHadithDeck } = await import('../../web/src/v2/cards/decks')
const { joinOf } = await import('../../web/src/v2/daily/arabic-marks')
const { SHARED_GRADES, qudsiShareable, shareable } = await import('../../web/src/v2/cards/shareable')
const { CARDS } = await import('../../web/src/v2/cards/strings')
const { listCard, situationCard, situationDeck } = await import('../../web/src/v2/daily/mawaqif/share-dhikr')
const { situations, stepsOf, boxText } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { PARTS, partItems, boxText: listBox } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { TOOLS } = await import('../../web/src/v2/daily/strings-tools')
const { FRIDAY_EVIDENCE, fridaySource } = await import('../../web/src/native/reminders')
const { NM_STEPS } = await import('../../web/src/starter/new-muslim/data')
const { stepTexts } = await import('../../web/src/starter/new-muslim/share-step')
const { AYAT, HADITH } = await import('../../web/src/starter/new-muslim/texts')

const { registerPack } = await import('../../web/src/i18n/pack-core')
const { OCCASIONS } = await import('../../web/src/native/occasions')
const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { Adhkar, CatCard, PartCard } = await import('../../web/src/v2/daily/adhkar/Adhkar')
const { default: AdhkarFocus } = await import('../../web/src/v2/daily/adhkar/focus/AdhkarFocus')
const { Mawaqif } = await import('../../web/src/v2/daily/mawaqif/Mawaqif')
const { ShareHadith } = await import('../../web/src/v2/daily/ShareHadith')

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const json = <T>(p: string): T | null => (fs.existsSync(path.join(ROOT, p)) ? (JSON.parse(read(p)) as T) : null)
for (const l of PACK_LANGS) registerPack(l, JSON.parse(read(`web/src/i18n/packs/${l}.json`)))
/** Letters and digits of the interface, for a check that a number is on a line whatever the language's digits. */
const latin = (t: string) => t.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x6f0)).replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x966)).replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x9e6))

/** The meanings as the app reads them (say-load.ts), from the same files. */
const sayOf = (lang: string): SayFiles => ({
  lang,
  hisn: json<HisnFile>(`data/hisn-meanings/${lang}.json`),
  hisn2: json<HisnFile>(`data/hisn-meanings-2/${lang}.json`),
  hisnBw: json<HisnFile>(`data/hisn-meanings-bw/${lang}.json`),
  hisnEn: json<HisnFile>('data/hisn-meanings/en.json'),
  pron: null,
  pronEn: null,
  hde: json(`data/hadeethenc-dhikr/${lang}.json`),
  hdeEn: json('data/hadeethenc-dhikr/en.json'),
  books: json(`data/dhikr-books/${lang}.json`),
  auto: null,
})
const SAY = new Map(LANGS.filter((l) => l !== 'ar').map((l) => [l as string, sayOf(l)]))
const ctx = (lang: Lang) => ({ lang, content: lang as string, say: SAY.get(lang) ?? null, beside: null, mark: 'MT' })

const est = (t: string) => Math.ceil(t.length / 34) * 40 + 70
const measure = (room: number): Measure => ({ room, gap: 20, piece: (_b, t) => est(t), fits: (_b, t) => est(t) * MIN_SCALE <= room })
/** What every set must hold: a source on each quoted text, the pieces of its cards joined the texts exactly. */
function sound(d: Deck) {
  expect(d.sections.length).toBeGreaterThan(0)
  expect(d.title.trim()).not.toBe('')
  for (const s of d.sections) {
    expect(s.heading.trim()).not.toBe('')
    for (const b of s.blocks) if (b.kind !== 'explain') expect(b.source.trim(), `${d.fileBase} ${s.id}`).not.toBe('')
    // a small room cuts every long text; an ayah is never cut, so it is laid out in a room that holds it
    for (const room of s.blocks.some((b) => b.kind === 'ayah') ? [2400] : [420, 1400]) {
      const x = layoutSectionX(s, measure(room))
      expect(x.cards.flat().map((p) => p.text).join(''), `${d.fileBase} ${s.id}`).toBe(s.blocks.map((b) => b.text).join(''))
    }
  }
  return d
}
/** A dhikr of the situations, asked as its page asks. */
const mine = (it: { hadith: string; grade: string; attribution: string | null }) => shareable({ id: it.hadith, grade: it.grade, attribution: it.attribution })
const quote = (d: Deck, sec: string, i = 0) => {
  const b = d.sections.find((s) => s.id === sec)!.blocks[i]
  if (b.kind !== 'quote') throw new Error(b.kind)
  return b
}

describe('the situations’ adhkar («أذكار المواقف» and the iftar dhikr)', () => {
  const rows = (mawaqif as { situations: { id: string; stages: { items: { segments: string[]; grade: string; attribution: string | null; proposed?: string }[] }[] }[] }).situations
  const all = situations().flatMap((sit) => stepsOf(sit).map((step) => ({ sit, step })))

  it('every row of the table that is shown, none left out', () => {
    expect(all.length).toBe(rows.flatMap((s) => s.stages.flatMap((x) => x.items)).filter((x) => !x.proposed).length)
    expect(all.some((x) => x.sit.id === 'iftar')).toBe(true)
  })

  it('its words letter for letter, its grade, its takhrij, HadeethEnc’s number, its count: every dhikr, every language', () => {
    for (const lang of LANGS)
      for (const { sit, step } of all) {
        const it = step.item
        if (it.kind === 'quran' || !mine(it)) continue
        const d = sound(dhikrDeck(situationCard(sit, step, ctx(lang)), lang)!)
        const b = quote(d, 'dhikr')
        // the data's own segments, joined as the page joins them; each segment is there whole
        const raw = rows.find((s) => s.id === sit.id)!.stages.flatMap((x) => x.items)[step.index]
        expect(b.text).toBe(boxText(raw.segments))
        for (const seg of raw.segments) expect(b.text).toContain(seg)
        expect(b.lang).toBe('ar')
        expect(b.by).toBe(joinOf(raw.grade, raw.attribution))
        expect(b.source).toContain(TOOLS[lang].hadithSource)
        expect(latin(b.source)).toContain(it.hadith)
        expect(d.title).toBe(sit.name[lang])
        expect(`${d.sections[0].heading}`).toBe(it.intro[lang].replace(/\s*[:：]\s*$/, ''))
        if (lang === 'ar' && it.count) expect(d.sections[0].heading).toContain(({ 3: 'ثلاث مرات', 7: 'سبع مرات' } as Record<number, string>)[it.count].split(' ')[0])
      }
  })

  it('the meaning is the approved human one of the page, with its credit; none in Arabic; never a rule-made reading', () => {
    let shown = 0
    let none = 0
    for (const lang of LANGS)
      for (const { sit, step } of all) {
        if (step.item.kind !== 'say' || !mine(step.item)) continue
        const d = dhikrDeck(situationCard(sit, step, ctx(lang)), lang)!
        if (lang === 'ar') {
          expect(d.sections[0].blocks).toHaveLength(1)
          continue
        }
        const k = `mq:${sit.id}-${step.index}`
        const f = SAY.get(lang)!
        const own = [f.hisn?.rows[k]?.text, f.hisn2?.rows[k]?.text, f.hisnBw?.rows[k]?.text, f.hde?.rows[k]?.meaning, f.books?.rows[k]?.text].find(Boolean)
        const file = own ?? [f.hisnEn?.rows[k]?.text, f.hdeEn?.rows[k]?.meaning].find(Boolean)
        const blocks = d.sections[0].blocks
        // no approved translation in the reader's language: the page's own line under the words' source, on every card of
        // them, then the English where the page has it; and where HadeethEnc has the hadith in that language, its
        // translation with its source, and no line
        expect(quote(d, 'dhikr').source.split('\n')[1], `${lang} ${k}`).toBe(own ? undefined : TOOLS[lang].noApprovedTr)
        if (!own) {
          none++
          const tr = dhikrDeck({ ...situationCard(sit, step, ctx(lang)), hadithTr: { lang, text: 'the hadith, whole' } }, lang)!
          expect(tr.sections[0].blocks).toHaveLength(2)
          const t = quote(tr, 'dhikr', 1)
          expect([t.text, t.lang, t.label]).toEqual(['the hadith, whole', lang, TOOLS[lang].translationLabel])
          expect(t.source).toContain(TOOLS[lang].hadithSource)
          expect(JSON.stringify(tr)).not.toContain(TOOLS[lang].noApprovedTr)
        }
        if (!file) {
          expect(blocks).toHaveLength(1)
          continue
        }
        shown++
        const m = quote(d, 'dhikr', 1)
        expect(blocks).toHaveLength(2)
        expect(m.text).toBe(file)
        expect(m.label).toContain(TOOLS[lang].humanTr)
        expect(m.source.trim().length).toBeGreaterThan(3)
      }
    expect(shown).toBeGreaterThan(700)
    expect(none).toBeGreaterThan(500)
  })

  it('a dhikr read for its hadith (HadithView): a recitation has no set where the hadith or its grade does not come; HadeethEnc’s translation where no edition has the meaning', async () => {
    const asked: string[] = []
    let answer: unknown = null
    vi.stubGlobal('fetch', async (u: string) => {
      asked.push(u)
      if (u.includes('/api/sura')) return { ok: false, json: async () => null }
      return answer === null ? { ok: false } : { ok: true, json: async () => answer }
    })
    try {
      const long = all.find((x) => x.step.item.quranLinks)!
      const row = { id: long.step.item.hadith, lang: 'ar', text: 'كان النبي ﷺ لا ينام حتى يقرأ', attribution: 'رواه الترمذي' }
      expect(await situationDeck(long.sit, long.step, ctx('ar'))).toBeNull()
      answer = { ar: { ...row, grade: null } }
      expect(await situationDeck(long.sit, long.step, ctx('ar'))).toBeNull()
      answer = { ar: { ...row, grade: 'حسن' } }
      expect(await situationDeck(long.sit, long.step, ctx('en'))).toBeNull()
      answer = { ar: { ...row, grade: 'صحيح' } }
      expect((await situationDeck(long.sit, long.step, ctx('fr')))!.sections.map((x) => x.id)).toEqual(['hadith'])
      // waking at night: no edition has it in English; HadeethEnc has its hadith
      const w = all.find((x) => x.sit.id === 'waking' && x.step.index === 1)!
      answer = { ar: { ...row, id: '65725', grade: 'صحيح' }, tr: { lang: 'en', text: 'Whoever wakes up at night…' } }
      expect((await situationDeck(w.sit, w.step, ctx('en')))!.sections[0].blocks[1]).toMatchObject({ kind: 'quote', text: 'Whoever wakes up at night…', lang: 'en' })
      // not asked in Arabic, nor where the meaning is there
      asked.length = 0
      await situationDeck(w.sit, w.step, ctx('ar'))
      const own = all.find((x) => x.sit.id === 'home' && x.step.index === 1)!
      await situationDeck(own.sit, own.step, ctx('en'))
      expect(asked).toEqual([])
    } finally {
      vi.unstubAllGlobals()
      vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
    }
  })

  it('the narrator’s words inside a dhikr (3293 «أَوْ قَالَ:»): said to be the hadith’s wording, and never taken for an isnad’s end', () => {
    const { sit, step } = all.find((x) => x.step.item.asides?.some(Boolean))!
    expect(step.item.hadith).toBe('3293')
    // held back until the Sharia reviewer's answer (shared/unshared-hadiths.json): the rule below, for the day it returns
    expect(dhikrDeck(situationCard(sit, step, ctx('ar')), 'ar')).toBeNull()
    const b = quote(dhikrDeck({ ...situationCard(sit, step, ctx('ar')), hadith: '0' }, 'ar')!, 'dhikr')
    expect(b.label).toBe('بلفظ الحديث')
    const end = isnadEnd(b.text)
    expect(end).toBeGreaterThan(100)
    // cut for a small card, the words before that «قال:» may end a card; as a hadith's isnad they could not
    const small = (t: string) => t.length <= 120
    expect(spansOf(b, small)[0][1]).toBeLessThan(end)
    expect(spansOf({ ...b, said: undefined }, small)[0][1]).toBeGreaterThanOrEqual(end)
  })

  it('no dhikr is cut between two words: at its pauses, or the design leaves it to a last resort, which holds it whole or so', () => {
    const tight = (room: number, lastResort: boolean): Measure => ({ ...measure(room), words: true, lastResort })
    for (const { sit, step, key } of all.map((x) => ({ ...x, key: `${x.sit.id}-${x.step.index}` }))) {
      const d = dhikrDeck(situationCard(sit, step, ctx('ar')), 'ar')
      if (!d) continue
      for (const room of [130, 200, 420]) {
        const x = layoutSectionX(d.sections[0], tight(room, false))
        const parts = x.cards.flat().map((p) => p.text.trim())
        // what the design holds ends every card but the last at a pause, a colon never; what it does not hold, it does
        // not draw
        if (x.fits) for (const t of parts.slice(0, -1)) expect(t, `${key} ${room}`).toMatch(/[،؛.؟!»}]$/)
      }
      const last = layoutSectionX(d.sections[0], tight(130, true))
      expect(last.cards.flat().map((p) => p.text).join(''), key).toBe(quote(d, 'dhikr').text)
    }
  })

  it('where a condition is still open, or the narrator doubts a word: `|` the cut asked about', () => {
    const at = (x: string) => partsCondition(x.replace('|', ''), x.indexOf('|'))
    for (const x of [
      'وإن أرسلتها، |فاحفظها بما تحفظ به عبادك الصالحين',
      'إن أمسكت نفسي |فارحمها',
      'فَإِنْ لَمْ يَسْتَطِعْ، |فَبِلِسَانِهِ',
      'إِذَا جَاءَ رَمَضَانُ، |فُتِّحَتْ أَبْوَابُ الْجَنَّةِ',
      'مَنْ صَامَ رَمَضَانَ إِيمَانًا وَاحْتِسَابًا، |غُفِرَ لَهُ مَا تَقَدَّمَ مِنْ ذَنْبِهِ',
      'قال: من فطّر صائمًا، |كان له مثل أجره',
      'مَنْ كَانَ يُؤْمِنُ بِاللهِ وَالْيَوْمِ الْآخِرِ، وَشَهِدَ أَمْرًا، |فَلْيَتَكَلَّمْ بِخَيْرٍ',
      'لو كان لابن آدم واديان من مال، |لابتغى ثالثًا',
      'وَعَاقِبَةِ أَمْرِي |أَوْ قَالَ: عَاجِلِ أَمْرِي',
      'وَعَاقِبَةِ أَمْرِي أَوْ قَالَ: |عَاجِلِ أَمْرِي',
      'اسْتُرْ عَوْرَتِي |-أَو: عَوْرَاتِي- وَآمِنْ رَوْعَاتِي',
      'اسْتُرْ عَوْرَتِي -أَو: |عَوْرَاتِي- وَآمِنْ رَوْعَاتِي',
    ])
      expect(at(x), x).toBe(true)
    for (const x of [
      'إِنْ أَحْيَيْتَهَا فَاحْفَظْهَا، |وَإِنْ أَمَتَّهَا فَاغْفِرْ لَهَا',
      'إن أمسكت نفسي فارحمها، |وإن أرسلتها، فاحفظها',
      'من صام رمضان إيمانًا واحتسابًا، غفر له ما تقدم من ذنبه، |ومن قام ليلة القدر',
      'وثبت الأجر إن شاء الله، |والحمد لله',
      'إِنَّ اللهَ كَتَبَ الْإِحْسَانَ عَلَى كُلِّ شَيْءٍ، |فَإِذَا قَتَلْتُمْ فَأَحْسِنُوا',
      'أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، |أَبُوءُ لَكَ بِنِعْمَتِكَ',
      'أعوذ بالله العظيم، من الشيطان الرجيم، |ومن همزه',
      'له الملك وله الحمد، |وهو على كل شيء قدير',
      'إذا مات الإنسان انقطع عمله. |وفي رواية',
    ])
      expect(at(x), x).toBe(false)
  })

  it('no card of any dhikr ends between a condition and its answer, at any room: the cut is earlier, or the text is whole', () => {
    const cut = (d: Deck, m: Measure) => {
      const x = layoutSectionX(d.sections[0], m)
      if (!x.fits) return []
      const ends: number[] = []
      let n = 0
      for (const p of x.cards.flat().filter((y) => y.block === d.sections[0].blocks[0])) ends.push((n += p.text.length))
      return ends.slice(0, -1)
    }
    let cuts = 0
    let kept = 0
    for (const { sit, step } of all) {
      if (step.item.kind === 'quran') continue
      // every dhikr of the table with words, the three held back or hasan too: their rule is the same when they return
      const d = dhikrDeck({ ...situationCard(sit, step, ctx('ar')), hadith: '1', grade: 'صحيح', attribution: '' }, 'ar')!
      const t = quote(d, 'dhikr').text
      for (let room = 110; room <= 640; room += 10)
        for (const lastResort of [false, true]) {
          for (const c of cut(d, { ...measure(room), words: true, lastResort })) {
            cuts++
            // the last resort holds every text: at its least room alone it may cut where no pause is left
            if (!lastResort || room > 200) expect(partsCondition(t, c), `${sit.id}-${step.index} ${room}: …${t.slice(Math.max(0, c - 30), c)}|${t.slice(c, c + 20)}`).toBe(false)
            expect(t.slice(0, c).trimEnd().endsWith('وإن أرسلتها،'), String(room)).toBe(false)
          }
          // without the rule the sleeper's dua (6034) was cut between «وإن أرسلتها،» and «فاحفظها»
          if (step.item.hadith === '6034') {
            const free = { ...d, sections: [{ ...d.sections[0], blocks: [{ ...quote(d, 'dhikr'), joined: undefined }] }] }
            if (cut(free, { ...measure(room), words: true, lastResort }).some((c) => partsCondition(t, c))) kept++
          }
        }
    }
    expect(cuts).toBeGreaterThan(500)
    expect(kept).toBeGreaterThan(0)
  })

  it('a recitation: its ayat each with its place, and the hadith that names it with its own grade, never on the ayat', () => {
    const { sit, step } = all.find((x) => x.step.item.kind === 'quran' && !x.step.item.quranLinks)!
    const a = AYAT['quran:2:183']
    const sura = { n: 2, name: a.sura_name, basmala: null, ayat: [{ aya: 183, id: 'quran:2:183' as never, text: a.text, page: 28, text_en: a.text_en }] }
    const h = HADITH['65000']
    const d = sound(dhikrDeck({ ...situationCard(sit, step, ctx('en')), suras: [{ sura }], evidence: { id: '65000', text: h.text, grade: h.grade, attribution: h.attribution } }, 'en')!)
    const ayah = d.sections[0].blocks[0]
    expect(ayah.kind === 'ayah' && [ayah.text, ayah.ref, ayah.at, ayah.meaning?.text]).toEqual([a.text, 'سورة البقرة، ١٨٣', [2, 183], a.text_en])
    expect(JSON.stringify(d.sections[0])).not.toContain(h.grade)
    expect(quote(d, 'hadith').text).toBe(h.text)
    // a long sura is named by its hadith alone; with neither, nothing to make
    const long = all.find((x) => x.step.item.quranLinks)!
    expect(dhikrDeck(situationCard(long.sit, long.step, ctx('ar')), 'ar')).toBeNull()
  })
})

describe('the morning, the evening and the night', () => {
  // The words are the reviewed segments of data/adhkar-highlights.json. The grade and the takhrij come from the server's
  // rows (data/processed, outside git): read here when they are, else a stand-in that only shows them carried as given.
  const real = new Map<string, { hadeeth: string; grade: string; attribution: string; version: string; tier: string }>()
  if (HAS_HADITH) for (const l of hadithLinesOf((split as { items: { id: string }[] }).items.map((x) => x.id))) { const r = JSON.parse(l); if (r.lang === 'ar') real.set(r.id, r) }
  const seg = new Map((highlights as { highlights: { id: string; segments: string[] }[] }).highlights.map((x) => [x.id, x.segments]))
  const n = new Map((counts as { counts: { id: string; count: number; evidence: string }[] }).counts.map((c) => [c.id, c]))
  const rows: ToolHadith[] = (split as { items: { id: string }[] }).items.map(({ id }) => {
    const r = real.get(id)
    const c = n.get(id)
    return { id, title: null, text: r?.hadeeth ?? '', grade: r?.grade ?? 'صحيح', attribution: r?.attribution ?? `«takhrij of ${id}»`, tier: r?.tier ?? '1', version: r?.version ?? null, highlights: seg.get(id) ?? [], count: c ? { n: c.count, evidence: c.evidence } : null }
  })

  it('every dhikr of the three lists: the box’s words, the count in its heading, the grade and the takhrij', () => {
    let seen = 0
    for (const part of PARTS)
      for (const h of partItems(rows, part)) {
        for (const lang of LANGS) {
          const card = listCard(h, part, ctx(lang))
          if (h.quran) {
            expect(card.words).toBe('')
            expect(card.evidence).toBe(h)
            continue
          }
          seen++
          if (!shareable(h)) {
            expect(dhikrDeck(card, lang)).toBeNull()
            continue
          }
          const d = sound(dhikrDeck(card, lang)!)
          const b = quote(d, 'dhikr')
          expect(b.text).toBe(listBox(h.box))
          expect(b.by).toContain(joinOf(h.grade, h.attribution))
          expect(latin(b.source)).toContain(h.id)
          if (h.wording) expect(latin(b.by!)).toContain(String(h.wording.n))
          if (h.composed) expect(b.source).toContain(TOOLS[lang].composedLine)
          if (h.count) expect(d.sections[0].heading).toContain(TOOLS[lang].times[h.count.n] ?? String(h.count.n))
          expect(d.title).toBe(TOOLS[lang].cat[part])
        }
      }
    expect(seen).toBeGreaterThanOrEqual(LANGS.length * 13)
  })
})

describe('the authentic alone (web/src/v2/cards/shareable.ts)', () => {
  const sample = read('data/samples/hadith.sample.jsonl').trim().split('\n').map((l) => JSON.parse(l) as { id: string; lang: string; hadeeth: string; grade: string; attribution: string; class: string; version: string; title: string })
  const shown = (r: (typeof sample)[number]) => ({ id: r.id, text: r.hadeeth, grade: r.grade, attribution: r.attribution, version: r.version })
  const qudsi = (qudsiAll as { rows: { n: number; grade: string; takhrij: string; hadeethenc: { id: string } | null }[] }).rows
  const items = situations().flatMap((sit) => stepsOf(sit).map((step) => ({ sit, step, key: `${sit.id}-${step.index}` })))
  /** Every grade the repository writes, wherever it writes one. */
  const grades = [
    ...new Set([
      ...items.map((x) => x.step.item.grade),
      ...qudsi.map((r) => r.grade),
      ...sample.filter((r) => r.lang === 'ar').map((r) => r.grade),
      ...Object.keys((gradeMap as { grades: Record<string, unknown> }).grades),
      ...Object.values((fasting as { reasons: Record<string, { gradeAr: string }> }).reasons).map((r) => r.gradeAr),
      ...Object.values((reminders as { hadiths: Record<string, { gradeAr: string }> }).hadiths).map((r) => r.gradeAr),
      FRIDAY_EVIDENCE!.friday.gradeAr,
    ]),
  ]

  it('the rule: sahih as the source writes it, whole; every other grade the data has, and none, is not', () => {
    expect(SHARED_GRADES).toEqual(['صحيح', 'صحيحان', 'صحيح (الألباني)'])
    expect(shareable({ ayah: true })).toBe(true)
    // of every grade in the repository, these alone pass (a full stop or the vowel marks are not another grade)
    const graded = (grade: string | null | undefined, attribution?: string) => shareable({ id: null, grade, attribution })
    expect(grades.filter((g) => graded(g)).sort()).toEqual(['صحيح', 'صحيح.', 'صحيحان', 'صحيح (الألباني)', 'صَحِيحٌ'].sort())
    expect(grades.length).toBeGreaterThan(25)
    for (const g of ['حسن', 'حسن لغيره', 'صحيح لغيره', 'موقوف صحيح', 'إسناده صحيح', 'سنده صحيح', 'صحيح الإسناد', 'صحيح موقوفًا على ابن عباس -رضي الله عنهما', 'غير صحيح', 'ضعيف', 'موضوع', 'حديث أبي ذر ضعيف، وحديث معيقيب صحيح', 'صحيح ٢', '', ' ', null, undefined])
      expect(graded(g), String(g)).toBe(false)
    // never by who narrated it
    expect(graded(null, 'متفق عليه')).toBe(false)
    // a recitation or an item with other fields is asked by its grade, not taken for an ayah
    expect(shareable({ id: null, grade: 'حسن', quran: [{ s: 112 }], kind: 'quran' } as never)).toBe(false)
  })

  it('a Companion’s saying by its takhrij: «موقوف», «وقفه», «من قول»; not the Prophet’s own words, nor another word', () => {
    const graded = (attribution: string) => shareable({ id: null, grade: 'صحيح', attribution })
    for (const a of [
      'رواه البخاري موقوفًا على ابن عمر',
      'رواه مالك مَوْقُوفًا',
      'رواه مرفوعًا وموقوفًا، والموقوف أصح',
      'رواه أبو داود، ورجّح الدارقطني وقفه',
      'رواه النسائي، ووَقْفُه أصح',
      'رواه الترمذي، والصواب وقفه على ابن مسعود',
      'أوقفه مالك في الموطأ',
      'رواه البخاري من قول ابن عباس',
      'رواه البخاري تعليقًا من قَوْلِ عمر -رضي الله عنه-',
      'رواه أحمد من قوله',
      'رواه مسلم من قول النبي ﷺ، ورواه مالك من قول ابن عمر',
    ])
      expect(graded(a), a).toBe(false)
    for (const a of ['متفق عليه', 'رواه البخاري', 'رواه مسلم من قول النبي ﷺ', 'رواه مسلم من قول رسول الله صلى الله عليه وسلم', 'رواه أحمد من قوله ﷺ', 'رواه أحمد من قوله صلى الله عليه وسلم', 'رواه البخاري في كتاب الوقف', 'رواه مسلم في باب الوقوف بعرفة', 'رواه أبو داود، وقال: حسن من هذا الوجه', ''])
      expect(graded(a), a).toBe(true)
  })

  it('held back by its number, with the reason: 6177, 3293, 5949; and a text the source has incomplete: no button, no set of any page', () => {
    expect(unshared.ids.map((x) => x.id)).toEqual(['6177', '3293', '5485', '5949'])
    for (const x of [...unshared.ids, ...incomplete.ids]) expect(x.why.length, x.id).toBeGreaterThan(40)
    expect([unsharedHadith('6177'), unsharedHadith('hadith:6177'), unsharedHadith('617'), unsharedHadith('61770'), unsharedHadith('quran:61:7')]).toEqual([true, true, false, false, false])
    // its own takhrij says it: the words of the box's hadith that the sound narrations do not have
    expect(items.find((x) => x.step.item.hadith === '6177')!.step.item.attribution).toContain('سند مرسل')
    const words = { id: '1', text: 'x', grade: 'صحيح', attribution: 'متفق عليه' }
    for (const id of [...unshared.ids, ...incomplete.ids].map((x) => x.id)) {
      const h = { ...words, id }
      expect(shareable(h), id).toBe(false)
      expect(shareable({ ...h, id: `hadith:${id}` }), id).toBe(false)
      expect(toolHadithDeck(h, 'ar', { title: 't' }), id).toBeNull()
      expect(stepDeck([{ kind: 'hadith', ...h, version: 'v1' }], 'ar', { id: 's', title: 't', kicker: 'k', href: '/x' }), id).toBeNull()
      const card = { key: 'k', title: 't', kicker: 'k', intro: 'i:', words: 'اللهم', grade: 'صحيح', attribution: 'متفق عليه', hadith: id }
      expect(dhikrDeck(card, 'ar'), id).toBeNull()
      expect(dhikrDeck({ ...card, hadith: '1' }, 'ar')).not.toBeNull()
      expect(dhikrDeck({ ...card, hadith: '1', words: '', evidence: h }, 'ar'), id).toBeNull()
      const he = { ar: { ...words, id, lang: 'ar', hints: [], explanation: '' } } as never
      expect(qudsiShareable({ grade: 'صحيح', takhrij: 'متفق عليه' }, he), id).toBe(false)
      expect(qudsiDeck({ n: 1, text: 'x', grade: 'صحيح', takhrij: 'متفق عليه', more: [] }, he, 'ar', { title: 't', kicker: 'k' }), id).toBeNull()
    }
  })

  it('«أذكار المواقف»: every dhikr of the table, 63 shared and 16 not, the iftar dhikr among them; its set by the same rule', () => {
    const not = items.filter((x) => !mine(x.step.item)).map((x) => `${x.key} ${x.step.item.hadith} ${x.step.item.grade}`)
    expect(items.length - not.length).toBe(63)
    expect(not).toEqual([
      'travel-9 6102 حسن',
      'mosque-1 8294 حسن',
      'food-2 5431 حسن',
      'food-5 66011 حسن',
      'food-6 66011 حسن',
      'iftar-0 65511 حسن',
      'fasting-2 65511 حسن',
      'fasting-3 10110 سنده صحيح',
      'fasting-4 6185 حسن',
      'clothes-0 66058 حسن',
      'crescent-0 6177 صحيح',
      'distress-1 65919 حسن',
      'fear-0 5473 إسناده صحيح',
      'debt-0 5884 حسن',
      'istikhara-0 3293 صحيح',
      'marriage-0 65951 حسن',
    ])
    const words = { id: '1', text: 'x', grade: 'صحيح', attribution: null }
    for (const { sit, step, key } of items) {
      const d = dhikrDeck({ ...situationCard(sit, step, ctx('ar')), ...(step.item.kind === 'quran' ? { evidence: words } : {}) }, 'ar')
      expect(!!d, key).toBe(['صحيح', 'صحيحان'].includes(step.item.grade) && !unsharedHadith(step.item.hadith))
    }
  })

  // ── the button on the page as it is drawn ──
  const page = (lang: 'ar' | 'en', node: unknown) => renderToStaticMarkup(h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } }, node as never))
  const at = (pathname: string, search = '') => {
    vi.stubGlobal('location', { pathname, search, href: `https://x.test${pathname}${search}` })
    vi.stubGlobal('document', { documentElement: { dir: 'rtl' } })
  }
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
  })

  it('a situation’s page and the adhkar page’s sections: the button exactly where the dhikr is shared, for every one', () => {
    let on = 0
    for (const lang of ['ar', 'en'] as const)
      for (const { sit, step, key } of items) {
        at(`/mawaqif/${sit.id}`, `?i=${step.index}`)
        const html = page(lang, h(Mawaqif))
        expect(html, key).toContain(`data-step="${step.index}"`)
        expect(html.includes('data-testid="mq-cards"'), `${lang} ${key}`).toBe(mine(step.item))
        if (mine(step.item)) on++
        // the text and its grade stay on the page whatever the rule says
        expect(html, key).toContain(step.item.grade)
      }
    expect(on).toBe(126)
    // the two held back are on their pages whole, as before
    for (const id of ['istikhara', 'crescent']) {
      at(`/mawaqif/${id}`)
      const it = items.find((x) => x.sit.id === id)!.step.item
      const html = page('ar', h(Mawaqif))
      for (const seg of it.segments) expect(html, id).toContain(seg)
      if (it.note) expect(html.replaceAll('&quot;', '"')).toContain(it.note)
    }
    const drawn = new Map<string, boolean>()
    for (const part of ['travel', 'sleep', 'toilet', 'food', 'fasting']) {
      at('/today/adhkar', `?part=${part}`)
      const html = page('ar', h(Adhkar))
      for (const m of html.matchAll(/data-hadith="([a-z]+-\d+)"/g)) drawn.set(m[1], html.includes(`data-testid="dhikr-cards-${m[1]}"`))
    }
    expect(drawn.size).toBe(items.filter((x) => ['travel', 'sleep', 'waking', 'toilet', 'food', 'fasting'].includes(x.sit.id)).length)
    for (const [key, has] of drawn) expect(has, key).toBe(mine(items.find((x) => x.key === key)!.step.item))
  })

  it('the lists’ card, the reading mode, a category’s card and the occasions’ button: by each grade there is', () => {
    at('/today/adhkar', '?part=morning')
    for (const g of [...grades, null]) {
      const row = { id: '5490', title: 't', text: 'x', grade: g, attribution: 'رواه أبو داود', tier: '1', version: null, highlights: ['x'] } as ToolHadith
      const item = { ...row, box: ['x'] }
      const yes = shareable({ id: null, grade: g })
      expect(page('ar', h(PartCard, { h: item, part: 'morning', say: null, notes: null, m2: null, open: false })).includes('data-testid="dhikr-cards-5490"'), String(g)).toBe(yes)
      expect(page('ar', h(AdhkarFocus, { part: 'morning', items: [item], error: false, onRetry: () => {}, opened: '5490', say: null, notes: null, m2: null, onList: () => {} })).includes('data-testid="focus-cards"'), String(g)).toBe(yes)
      expect(page('ar', h(CatCard, { h: row, say: null, notes: null })).includes('data-testid="hadith-cards-5490"'), String(g)).toBe(yes)
      expect(page('ar', h(ShareHadith, { h: row, title: 't' })).includes('data-testid="hadith-cards-5490"'), String(g)).toBe(yes)
      expect(!!toolHadithDeck(row, 'ar', { title: 't' }), String(g)).toBe(yes)
    }
  })

  it('the occasions, the reminders and the calendar’s days: the grade the repository has for each, and which it has not', () => {
    const own = new Map<string, string>()
    for (const r of sample) if (r.lang === 'ar') own.set(r.id, r.grade)
    // the fasting calendar's grade is the row's own, but for the two rows of several narrations (its _about)
    for (const r of Object.values((fasting as unknown as { reasons: Record<string, { id: string; gradeAr: string }> }).reasons)) if (!['10108', '5908'].includes(r.id)) own.set(r.id, r.gradeAr)
    const ids = [...new Set([...OCCASIONS.flatMap((o) => o.hadiths.map((x) => x.id)), ...(calendar as { events: { hadith_id: string }[] }).events.map((e) => e.hadith_id), ...Object.values((reminders as { hadiths: Record<string, { id: string }> }).hadiths).map((r) => r.id)])]
    own.set('10108', reminders.hadiths.fastBid.gradeAr)
    own.set('64673', reminders.hadiths.nameDay.gradeAr)
    if (HAS_HADITH) for (const l of hadithLinesOf(ids)) { const r = JSON.parse(l) as { id: string; lang: string; grade: string }; if (r.lang === 'ar') own.set(r.id, r.grade) }
    const known = ids.filter((id) => own.has(id))
    expect(known.filter((id) => !shareable({ id, grade: own.get(id) })), 'not shared').toContain('10108')
    if (HAS_HADITH) return
    expect(ids).toHaveLength(16) // and Friday's, of sunnah.com (below)
    expect(known.filter((id) => shareable({ id, grade: own.get(id) })).sort()).toEqual(['11261', '4196', '4527', '6213', '6217', '6255', '64673', '65519', '65523', '65874'].sort())
    expect(ids.filter((id) => !own.has(id)).sort()).toEqual(['10121', '3755', '4540', '5908', '6183'].sort())
  })

  it('the qudsi hadith: of its 164, 80 shared; 47 not sahih as written and 37 sahih with no takhrij in words are not', () => {
    expect(qudsi).toHaveLength(164)
    // the takhrij in words the card shows: HadeethEnc's own where the hadith is matched there, else the key's (qudsi-text.ts)
    const rows = qudsi.map((r) => ({ n: r.n, grade: r.grade, takhrij: r.hadeethenc ? 'words' : takhrijSaid(r.takhrij) }))
    const sahih = rows.filter((r) => shareable({ id: null, grade: r.grade }))
    expect([sahih.length, rows.length - sahih.length]).toEqual([117, 47])
    expect(rows.filter((r) => qudsiShareable(r, null))).toHaveLength(80)
    expect(rows.filter((r) => !shareable({ id: null, grade: r.grade })).map((r) => r.n)).toEqual([6, 15, 17, 20, 27, 30, 34, 38, 40, 43, 46, 47, 48, 51, 59, 63, 64, 65, 78, 80, 81, 88, 89, 97, 101, 102, 105, 106, 107, 110, 111, 114, 120, 121, 122, 123, 124, 131, 133, 134, 142, 144, 145, 147, 151, 153, 158])
    expect(sahih.filter((r) => !r.takhrij).map((r) => r.n)).toEqual([2, 3, 11, 13, 16, 21, 23, 26, 55, 57, 60, 62, 69, 75, 76, 83, 84, 90, 95, 96, 98, 112, 115, 119, 125, 132, 146, 149, 150, 154, 155, 156, 157, 159, 160, 162, 164])
    // HadeethEnc's grade of the same hadith counts too: a hasan there is not shared by the book's sahih
    const he = (grade: string) => ({ ar: { id: '65120', grade, attribution: 'رواه مسلم' } })
    expect(qudsiShareable({ grade: 'صحيح', takhrij: 'رواه مسلم' }, he('صحيح'))).toBe(true)
    expect(qudsiShareable({ grade: 'صحيح', takhrij: 'رواه مسلم' }, he('حسن'))).toBe(false)
    expect(qudsiShareable({ grade: 'حسن', takhrij: 'رواه مسلم' }, he('صحيح'))).toBe(false)
  })

  it('the new Muslim’s steps: their 8 ayat and 6 hadiths, all of them shared', () => {
    const all = NM_STEPS.flatMap((x) => stepTexts(x, 'ar', null))
    expect([all.filter((x) => x.kind === 'ayah').length, all.filter((x) => x.kind === 'hadith').length]).toEqual([8, 6])
    for (const x of all) expect(shareable(x.kind === 'ayah' ? { ayah: true } : x)).toBe(true)
  })

  it('each Arabic row of the sample: a set exactly when its grade is shared, its text and grade as they are', () => {
    for (const r of sample.filter((x) => x.lang === 'ar')) {
      const d = toolHadithDeck(shown(r), 'ar', { title: 'عنوان' })
      expect(!!d, `${r.id} ${r.grade}`).toBe(r.grade === 'صحيح')
      if (!d) continue
      expect(quote(sound(d), 'hadith').text).toBe(r.hadeeth)
      expect(quote(d, 'hadith').by).toBe(joinOf(r.grade, r.attribution))
    }
    expect(sample.some((r) => r.class === 'weak') && sample.some((r) => r.class === 'hasan')).toBe(true)
  })

  it('an occasion’s hadith as its page shows it, with HadeethEnc’s translation (Ramadan’s, 4196)', () => {
    const ar = sample.find((x) => x.id === '4196' && x.lang === 'ar')!
    const en = sample.find((x) => x.id === '4196' && x.lang === 'en')!
    const d = sound(toolHadithDeck({ ...shown(ar), translation: { lang: 'en', text: en.hadeeth } }, 'en', { title: 'Ramadan', beside: { lang: 'en', grade: en.grade, attribution: en.attribution } })!)
    expect(quote(d, 'hadith').text).toBe(ar.hadeeth)
    expect(quote(d, 'hadith', 1).text).toBe(en.hadeeth)
    expect(quote(d, 'hadith', 1).by).toBe(`${en.grade} · ${en.attribution}`)
    expect(d.href).toBe('/hadith/4196')
  })

  it('Friday: the hadith whole, its grade with who graded it, the book and its number, the site', () => {
    const f = FRIDAY_EVIDENCE!.friday
    const b = quote(sound(fridayDeck(f, fridaySource(f), 'ar', 'الجمعة')!), 'hadith')
    expect([b.text, b.by, b.source]).toEqual([f.text, 'صحيح (الألباني) · سنن أبي داود ١٠٤٧', 'sunnah.com'])
  })
})

describe('the new Muslim’s steps', () => {
  it('every step in every language: each of its texts, letter for letter, with its source and grade', () => {
    for (const lang of LANGS) {
      const tr = lang === 'ar' ? null : json<import('../../web/src/starter/new-muslim/texts').LangTexts>(`web/src/starter/new-muslim/texts/${lang}.json`)
      for (const step of NM_STEPS) {
        const d = sound(stepDeck(stepTexts(step, lang, tr), lang, { id: step.id, title: step.title[lang] ?? step.title.en, kicker: 'k', href: '/x' })!)
        step.texts.forEach((id, i) => {
          const b = d.sections.find((s) => s.id === `t${i}`)!.blocks
          if (id.startsWith('quran:')) {
            const a = AYAT[id]
            expect(b[0].text).toBe(a.text)
            if (lang === 'ar') expect(quote(d, `m${i}`).text).toBe(a.muyassar)
            else expect(b[0].kind === 'ayah' && !!b[0].meaning?.text && !!b[0].meaning.by, `${lang} ${id}`).toBe(true)
          } else {
            const h = HADITH[id.slice(7)]
            expect(b[0].text).toBe(h.text)
            expect(b[0].kind === 'quote' && b[0].by).toBe(joinOf(h.grade, h.attribution))
            if (tr?.hadith[id.slice(7)]) expect(b[1].text).toBe(tr.hadith[id.slice(7)].text)
          }
        })
      }
    }
  })
})

describe('the qudsi hadith', () => {
  type Row = { n: number; text: string; grade: string; takhrij: string; more?: { text: string; takhrij?: string; grade?: string }[]; hadeethenc?: { attribution: string } | null }
  const rows = (qudsiSample as unknown as { rows: Row[] }).rows

  it('the book’s text as stored, its grade, its takhrij in words the source; none without words, no book named', () => {
    let made = 0
    for (const r of rows) {
      const item = { n: r.n, text: r.text, grade: r.grade, takhrij: qudsiTakhrij(r.takhrij, r.hadeethenc?.attribution), more: (r.more ?? []).map((m) => ({ ...m, takhrij: m.takhrij ? takhrijSaid(m.takhrij) : '' })) }
      const d = qudsiDeck(item, null, 'ar', { title: 'الحديث القدسي لليوم', kicker: 'حديث' })
      expect(!!d, `${r.n} ${r.grade}`).toBe(qudsiShareable(item, null))
      if (!d) {
        continue
      }
      made++
      const b = quote(sound(d!), 'hadith')
      expect([b.text, b.by, b.source]).toEqual([r.text, r.grade, item.takhrij])
      expect(JSON.stringify(d)).not.toMatch(/العدوي|الصحيح المسند/)
    }
    expect(made).toBeGreaterThan(8)
  })

  it('HadeethEnc’s translation and explanation come from HadeethEnc, under its own name', () => {
    const row = (lang: string, text: string): Hadith => ({ id: '65120', lang, title: null, text, grade: 'صحيح', attribution: 'متفق عليه', explanation: `sharh ${lang}`, hints: ['hint'], class: 'sahih', version: 'v1' }) as unknown as Hadith
    const d = sound(qudsiDeck({ n: 1, text: rows[0].text, grade: 'صحيح', takhrij: 'متفق عليه', more: [] }, { ar: row('ar', 'النص'), tr: row('en', 'the text') }, 'en', { title: 't', kicker: 'k' })!)
    expect(quote(d, 'hadith', 1).text).toBe('the text')
    expect(quote(d, 'hadith', 1).source).toContain(TOOLS.en.hadithSource)
    expect(d.sections.map((s) => s.id)).toEqual(['hadith', 'meaning-tr'])
  })
})

describe('one button, one name, and nothing of the person’s', () => {
  it('«شارك كبطاقة» in the 32 languages, each its own words', () => {
    expect(LANGS).toHaveLength(32)
    expect(CARDS.ar.make).toBe('شارك كبطاقة')
    for (const l of LANGS) {
      expect(CARDS[l].make.trim(), l).not.toBe('')
      if (l !== 'en') expect(CARDS[l].make, l).not.toBe(CARDS.en.make)
      expect(CARDS[l].make, l).not.toBe(CARDS[l].sheetTitle)
    }
    // in the form of the language's own «شارك» (Partager, Compartir, Поделиться): its verb is in the longer name
    for (const l of LANGS) if (!['ku', 'uz', 'yo', 'ur'].includes(l)) expect(CARDS[l].make.toLowerCase(), l).toContain(CARDS[l].share.toLowerCase())
    expect(CARDS.fr.make).toBe('Partager sous forme de carte')
    expect([CARDS.ku.make, CARDS.uz.make, CARDS.ur.make].map((x, i) => x.includes([CARDS.ku.share, 'улашиш', CARDS.ur.share][i]))).toEqual([true, true, true])
  })

  it('every page of the list has it, the builder read only when tapped; the qudsi’s own image stays', () => {
    const pages = [
      'web/src/v2/daily/adhkar/Adhkar.tsx',
      'web/src/v2/daily/mawaqif/Mawaqif.tsx',
      'web/src/v2/daily/reminders/ReminderPage.tsx',
      'web/src/v2/daily/Calendar.tsx',
      'web/src/starter/new-muslim/NewMuslim.tsx',
      'web/src/starter/new-muslim/premium/NewMuslimPremium.tsx',
      'web/src/v2/home/qudsi/QudsiOfDay.tsx',
    ]
    for (const p of pages) expect(read(p), p).toContain('<ShareAsCard')
    expect(read('web/src/v2/daily/reminders/OccasionPage.tsx')).toContain('<ShareHadith')
    expect(read('web/src/v2/daily/adhkar/focus/AdhkarFocus.tsx')).toContain('<MakeCardsButton')
    // each asks the one rule, and none has a rule of its own
    for (const p of [...pages.filter((x) => !x.includes('new-muslim')), 'web/src/v2/daily/ShareHadith.tsx', 'web/src/v2/daily/adhkar/focus/AdhkarFocus.tsx']) expect(read(p), p).toMatch(/(?:qudsiS|s)hareable\(/)
    expect(read('web/src/v2/home/qudsi/QudsiOfDay.tsx')).toContain('<QudsiShareSheet')
    for (const p of [...pages, 'web/src/v2/cards/ShareAsCard.tsx', 'web/src/v2/daily/mawaqif/share-dhikr.ts', 'web/src/v2/daily/ShareHadith.tsx']) {
      expect(read(p), p).not.toMatch(/import (?!type)[^\n]*cards\/(decks|CardsSheet|draw)'/)
    }
  })

  it('no goal, khatma, place or count of the person’s opens the builder', () => {
    for (const p of ['web/src/v2/daily/Goals.tsx', 'web/src/v2/ramadan/khatma.ts', 'web/src/v2/daily/place.tsx', 'web/src/v2/daily/Prayed.tsx']) expect(read(p), p).not.toMatch(/ShareAsCard|MakeCardsButton|CardsSheet/)
    // the count on a card is the hadith's own, never how far the person got
    expect(read('web/src/v2/daily/mawaqif/share-dhikr.ts')).not.toMatch(/loadCounts|savedPlace|loadPlace/)
  })
})
