// Add-on 0072-add279 §2–§5 (Talal 3 Dec 10:46): the adhkar lists, each in its time («المساء غير الليل غير النوم»), each
// dhikr with its virtue and its source, the same words on the page and in the widget, from the fixed sources alone.
//   - every dhikr of the three lists has its virtue entry: the words of its own hadith that state the reward (verbatim),
//     another sahih or hasan hadith's, or none (the agreed line and the general proof, a sahih hadith);
//   - no virtue rests on a hadith that is not sahih or hasan, marfu';
//   - every list has its time from the sources, each with its link, and the evening's differing words are said;
//   - every language's text is HadeethEnc's own row at the same place (scripts/daily/adhkar279-build.mjs --check);
//   - the widget's pages of the three lists are the page's dhikrs, in the same words, with the same line over them.
// The sources' own check needs data/processed (outside git): skipped in a clean tree, as the other adhkar tests.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { HAS_HADITH, hadithLines, hadithLinesOf } from './hadith-data'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = <T,>(rel: string) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) as T
type Words = { id: string; words: string[]; grade: string; attribution: string; url: string }
type Virtue = { id: string; at?: string; batch?: number; kind: 'stated' | 'other' | 'none'; words?: string[]; other?: Words; explain?: { field: string; index: number; text: string } }
const virtues = read<{ status: string; batch3Status?: string; general: Words; virtues: Virtue[] }>('data/adhkar-virtues.json')
type Say = { source: string; fatwa?: number; hadith?: string; field?: string; index?: number; cut?: boolean; url: string; text: string[] }
const times = read<{ status: string; lists: Record<string, { differ?: boolean; say: Say[] }> }>('data/adhkar-times.json')
const split = read<{ items: { id: string; parts: string[]; quran?: unknown; widget?: string; proposed?: string; extra?: boolean }[] }>('data/adhkar-split.json')
const highlights = read<{ highlights: { id: string; segments: string[] }[] }>('data/adhkar-highlights.json').highlights
const uthaymeen = read<Record<string, { n: number; url: string; answer: string }>>('data/adhkar-sources/binothaimeen-times.json')
const mawaqif = read<{ situations: { id: string; stages: { items: { hadith: string; proposed?: string }[] }[] }[] }>('data/mawaqif.json')
const binbaz = read<Record<string, { url: string; answer: string }>>('data/adhkar-sources/binbaz-times.json')

const { PARTS, partItems, widgetItems, boxText } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { introOf } = await import('../../web/src/v2/daily/adhkar/intro')
const { timeCats } = await import('../../web/src/native/widget-adhkar')
const { adhkarOrder } = await import('../../web/src/native/adhkar-order')
const { TOOLS } = await import('../../web/src/v2/daily/strings-tools')
const { VIRTUE_TEXT } = await import('../../web/src/v2/daily/adhkar/strings-virtue')
const { num } = await import('../../web/src/v2/daily/format')

const strip = (s: string) => s.replace(/[ً-ْٰـ‌‍]/g, '').replace(/\s+/g, ' ').trim()
type Row = { id: string; lang: string; hadeeth: string; grade: string; attribution: string; class: string; mawquf?: boolean; categories?: string[] }
const ids = new Set([...split.items.map((x) => x.id), virtues.general.id, ...virtues.virtues.flatMap((v) => [v.id, ...(v.other ? [v.other.id] : [])])])
const ar = new Map<string, Row>()
if (HAS_HADITH)
  for (const l of hadithLinesOf(ids)) {
    const r = JSON.parse(l) as Row
    if (r.lang === 'ar' && !ar.has(r.id)) ar.set(r.id, r)
  }
// CLAUDE.md §3 rule 10 (3a review): «إسناده صحيح», «إسناده حسن» and «سنده صحيح» (HadeethEnc's class `accepted`) shown as sahih and hasan
const sound = (r: Row) => !r.mawquf && (['sahih', 'hasan'].includes(r.class) || (r.class === 'accepted' && ['إسناده صحيح', 'إسناده حسن', 'سنده صحيح'].includes(r.grade.trim())))
/** The lists' rows as the server sends them, every highlight entry's segments (the proposed too, by the preview). */
const rows = () => {
  const hl = new Map(highlights.map((h) => [h.id, h.segments]))
  return split.items.map((x) => ({ id: x.id, title: null, text: '', grade: 'صحيح', attribution: '', tier: '1', version: null, highlights: hl.get(x.id) ?? [], count: null }))
}

describe('the three lists, each in its time (add279 §2)', () => {
  it('«أذكار الصباح», «أذكار المساء» and «أذكار الليل»: the night\'s recitations in their own list, not the evening\'s', () => {
    expect(PARTS).toEqual(['morning', 'evening', 'night'])
    const night = split.items.filter((x) => x.parts.includes('night')).map((x) => x.id)
    expect(night).toEqual(['6274', '65260'])
    for (const id of night) expect(split.items.find((x) => x.id === id)!.parts).toEqual(['night'])
  })
  it('every list has its time from the sources, each with its link; the evening\'s differing words said (rule 11)', () => {
    // the three lists, and (batch 2) «النوم»; «الاستيقاظ» has none in the sources read (review-2)
    expect(times.lists.waking).toBeUndefined()
    for (const p of [...PARTS, 'sleep']) {
      const l = times.lists[p]
      expect(l?.say.length, p).toBeGreaterThan(0)
      for (const x of l.say) {
        expect(x.url, p).toMatch(/^https:\/\/(binbaz\.org\.sa\/fatwas\/\d+\/[^/]+|hadeethenc\.com\/ar\/browse\/hadith\/\d+|binothaimeen\.net\/ar\/voice_library\/lessonDetails\/[^/]+\/[^/]+\/[0-9a-f-]{36}\?CategoryTree=true)$/)
        expect(x.text.join('').trim().length, p).toBeGreaterThan(10)
        if (x.source === 'binbaz') for (const t of x.text) expect(binbaz[String(x.fatwa)].answer, `${p} ${x.fatwa}`).toContain(t)
        if (x.source === 'binothaimeen') {
          const f = Object.values(uthaymeen).find((y) => y.n === x.fatwa)!
          for (const t of x.text) expect(f.answer, `${p} ${x.fatwa}`).toContain(t)
          // review-1 (rules 4 and 10): no hadith's words inside an answer unless HadeethEnc's; a cut is marked
          expect(x.text.join(' '), `${p} ${x.fatwa}`).not.toMatch(/«|آية الكرسي في ليلة|في ليلته الآيتين/)
          expect(!!(x as { cutHadith?: boolean }).cutHadith, `${p} ${x.fatwa}`).toBe(x.text.length > 1)
        }
      }
    }
    expect(times.lists.evening.differ).toBe(true)
    // review-2 (rule 11): the morning's end differs too (9860, 12621, 5754, 5490's hint)
    expect(times.lists.morning.differ).toBe(true)
    // review-2: 6076's «لا يقال إلا في نوم الليل» is its own, under it, never at the head of «النوم»
    expect(times.lists.sleep.say.some((x) => x.hadith === '6076')).toBe(false)
    expect((virtues.virtues.find((v) => v.id === '6076') as { more?: { index: number }[] }).more?.map((m) => m.index)).toEqual([1])
    // both sources, for the morning and the evening
    for (const p of ['morning', 'evening']) expect(new Set(times.lists[p].say.map((x) => x.source))).toEqual(new Set(['hadeethenc', 'binbaz', 'binothaimeen']))
  })
})

describe('the virtue of each dhikr (add279 §4)', () => {
  it('every dhikr of the three lists and (batch 2) of «النوم» and «الاستيقاظ» has its entry, and nothing else has one', () => {
    const sit = (id: string) => mawaqif.situations.find((x) => x.id === id)!.stages.flatMap((st) => st.items.map((it) => it.hadith))
    const want = new Set([...split.items.map((x) => x.id), ...sit('sleep'), ...sit('waking')])
    // batch 3 (the categories' hadiths) apart: checked below by its categories
    expect([...new Set(virtues.virtues.filter((v) => !v.batch).map((v) => v.id))].sort()).toEqual([...want].sort())
    // an entry for one situation names one the hadith is in (65913 on waking)
    for (const v of virtues.virtues) if (v.at) expect(sit(v.at), `${v.id}@${v.at}`).toContain(v.id)
    for (const v of virtues.virtues) {
      expect(['stated', 'other', 'none'], v.id).toContain(v.kind)
      if (v.kind === 'stated') expect(v.words?.length, v.id).toBeGreaterThan(0)
      if (v.kind === 'other') expect(v.other?.words.length, v.id).toBeGreaterThan(0)
      if (v.kind === 'none') expect(v.words ?? v.other, v.id).toBeUndefined()
    }
  })
  it('no generic praise in place of a virtue: none of «عظيم الأجر» and the like in our lines', () => {
    for (const l of Object.keys(VIRTUE_TEXT) as (keyof typeof VIRTUE_TEXT)[]) {
      const s = VIRTUE_TEXT[l]
      for (const t of [s.virtueLabel, s.virtueNone, s.virtueOther]) expect(t, l).not.toMatch(/عظيم الأجر|من الأذكار المستحبة/)
    }
    // 3b review (coordinator, 10 Dec 2026): the line says what was checked, this hadith's own text, never «لم يثبت»
    expect(VIRTUE_TEXT.ar.virtueNone).toBe('لم يُذكر له في هذا الحديث فضلٌ خاص، وفضل الذكر عمومًا:')
    expect(VIRTUE_TEXT.en.virtueNone).toBe('This hadith names no particular virtue for it; the virtue of remembering Allah in general:')
    // 3b fix verification: the cleaner French, «ne mentionne pour lui»
    expect(VIRTUE_TEXT.fr.virtueNone).toBe('Ce hadith ne mentionne pour lui aucun mérite particulier ; le mérite du rappel d’Allah en général :')
    for (const l of Object.keys(VIRTUE_TEXT) as (keyof typeof VIRTUE_TEXT)[]) expect(VIRTUE_TEXT[l].virtueNone, l).not.toMatch(/لم يثبت|is established|est établi|belegt|установлено|sabit olmamıştır|ثابت نہیں|প্রমাণিত নয়|साबित नहीं/)
  })
  it.runIf(HAS_HADITH)('every virtue\'s words are its hadith\'s, letter for letter; every hadith a virtue rests on is sahih or hasan, marfu\', its grade as written', () => {
    for (const v of virtues.virtues) {
      const r = ar.get(v.id)!
      expect(sound(r), v.id).toBe(true)
      if (v.kind === 'stated') for (const w of v.words!) expect(r.hadeeth, v.id).toContain(w)
      if (v.other) {
        const o = ar.get(v.other.id)!
        expect(sound(o), v.other.id).toBe(true)
        expect([v.other.grade, v.other.attribution]).toEqual([o.grade, o.attribution])
        for (const w of v.other.words) expect(o.hadeeth, v.other.id).toContain(w)
      }
    }
    const g = ar.get(virtues.general.id)!
    expect(g.class).toBe('sahih')
    expect([virtues.general.grade, virtues.general.attribution]).toEqual([g.grade, g.attribution])
    for (const w of virtues.general.words) expect(g.hadeeth).toContain(w)
  })
  it.runIf(HAS_HADITH)('batch 3a (ramadan148): one entry each for the hadiths of HadeethEnc\'s categories 302, 303, 306 and 307 on the page, but 5511 (a warning); 5473 («إسناده صحيح», rule 10) in, as `none` (3a review)', () => {
    const b3 = virtues.virtues.filter((v) => v.batch === 3 && ar.get(v.id)!.categories?.some((c) => ['302', '303', '306', '307'].includes(c)))
    expect(new Set(b3.map((v) => v.id)).size).toBe(b3.length)
    expect(b3.length).toBe(17)
    for (const v of b3) {
      expect(v.at, v.id).toBeUndefined()
      expect(ar.get(v.id)!.categories?.some((c) => ['302', '303', '306', '307'].includes(c)), v.id).toBe(true)
    }
    expect(b3.map((v) => v.id)).not.toContain('5511')
    expect(b3.find((v) => v.id === '5473')?.kind).toBe('none')
    // 3a review: 3037's reward with its condition, the meal's dhikr
    expect(b3.find((v) => v.id === '3037')!.words!.join('')).toContain('طَعَامِهِ')
  })
  it.runIf(HAS_HADITH)('batch 3b (ramadan148): one entry each for every hadith of HadeethEnc\'s categories 308, 313 and 465 and of «أذكار المواقف», but the warnings and deeds that name no dhikr with a reward', () => {
    // its own reasons in scripts/daily/adhkar279-build.mjs and r140/adhkar-batch3b-review-packet.md
    const OUT = ['5403', '6014', '66069', '65525', '3546', '6185', '4498']
    const cats = ['308', '313', '465']
    const inCats = new Set<string>()
    for (const l of hadithLines('ar')) {
      if (!cats.some((c) => l.includes(`"${c}"`))) continue
      const r = JSON.parse(l) as Row
      if (r.lang === 'ar' && r.categories?.some((c) => cats.includes(c))) inCats.add(r.id)
    }
    expect(inCats.size).toBe(32 + 44 + 31 - 2) // 11206 and 65461 in both 313 and 465
    const inSit = new Set(mawaqif.situations.flatMap((x) => x.stages.flatMap((st) => st.items.map((it) => it.hadith))))
    const entries = new Map<string, Virtue[]>()
    for (const v of virtues.virtues) entries.set(v.id, [...(entries.get(v.id) ?? []), v])
    for (const id of [...inCats, ...inSit]) {
      if (OUT.includes(id)) expect(entries.has(id), `${id}: left out`).toBe(false)
      else expect(entries.get(id)?.some((v) => !v.at), `${id}: its entry`).toBe(true)
    }
    const b3b = virtues.virtues.filter((v) => v.batch === 3 && !ar.get(v.id)!.categories?.some((c) => ['302', '303', '306', '307'].includes(c)))
    expect(b3b.length).toBe(120)
    for (const v of b3b) {
      expect(v.at, v.id).toBeUndefined()
      expect(inCats.has(v.id) || inSit.has(v.id), v.id).toBe(true)
    }
    // 3b review §5: a virtue «من حديث آخر» where another sahih hadith states one for the same dhikr
    expect(b3b.filter((v) => v.kind === 'stated').length).toBe(22)
    expect(Object.fromEntries(b3b.filter((v) => v.kind === 'other').map((v) => [v.id, v.other!.id]))).toEqual({
      '5377': '65928', '2932': '65921', '65462': '65915', '65188': '65915', '6203': '65905', '65102': '65905', '65103': '65448', '5879': '65448', '10930': '65910',
    })
    expect(b3b.filter((v) => v.kind === 'none').length).toBe(89)
    // 65905's reward is for a hundred times a day: its condition in the words
    expect(strip(b3b.find((v) => v.id === '6203')!.other!.words.join(''))).toContain('في يوم مائة مرة')
    // 3b fix verification: 10930's «هؤلاء» with the four words it names, cut from the same narration of 65910
    expect(b3b.find((v) => v.id === '10930')!.other!.words.map(strip)).toEqual(['قل: اللهم اغفر لي وارحمني وعافني وارزقني', 'فإن هؤلاء تجمع لك دنياك وآخرتك'])
    // rule 10: «سنده صحيح» (10110) shown as «إسناده صحيح», never a stated reward on it
    expect(b3b.find((v) => v.id === '10110')?.kind).toBe('none')
    // a reward with its own condition (6270: the sick whose term has not come; 65915: three times)
    expect(strip(b3b.find((v) => v.id === '6270')!.words!.join(' … '))).toBe('من عاد مريضا، لم يحضر أجله … إلا عافاه الله من ذلك المرض')
  })
  it('batch 3 hidden until the coordinator writes «reviewed» in batch3Status (after its own review), or in a test\'s preview; batches 1–2 untouched', async () => {
    // the coordinator's flip of 10 Dec 2026, after the 3a and 3b reviews and the 3b fix verification
    expect(virtues.batch3Status).toBe('reviewed')
    const g = globalThis as { __adhkar279Preview?: boolean }
    const { batch3Shown, virtueOf } = await import('../../web/src/v2/daily/adhkar/Virtue')
    const reviewed = virtues.batch3Status === 'reviewed'
    expect(batch3Shown()).toBe(reviewed)
    expect(virtueOf('5507') !== null).toBe(reviewed)
    expect(virtueOf('5503')?.kind).toBe('stated')
    g.__adhkar279Preview = true
    expect(batch3Shown()).toBe(true)
    expect(virtueOf('5507')?.kind).toBe('stated')
    delete g.__adhkar279Preview
    const page = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/Adhkar.tsx'), 'utf8')
    expect(page).toMatch(/batch3Shown\(\) && <DhikrVirtue id=\{h\.id\}/)
  })
  it('shown only once the coordinator writes «reviewed» on each file (add279 §6), or in a test\'s preview', async () => {
    expect(['proposed', 'reviewed']).toContain(virtues.status)
    expect(['proposed', 'reviewed']).toContain(times.status)
    const g = globalThis as { __adhkar279Preview?: boolean }
    const { virtuesShown, timesShown } = await import('../../web/src/v2/daily/adhkar/Virtue')
    expect(virtuesShown()).toBe(virtues.status === 'reviewed')
    expect(timesShown()).toBe(times.status === 'reviewed')
    g.__adhkar279Preview = true
    expect(virtuesShown() && timesShown()).toBe(true)
    delete g.__adhkar279Preview
  })
})

describe('review-1 (5 Dec): the series, the links, the time line, the boxes\' commas', () => {
  it('each Ibn Baz fatwa with its own series as its page names it (28124 is «فتاوى الدروس»), and its link with its slug', () => {
    expect(Object.fromEntries(Object.entries(binbaz).filter(([k]) => k !== '_about').map(([k, v]) => [k, (v as unknown as { series: string }).series]))).toEqual({
      '14478': 'نور على الدرب',
      '9949': 'نور على الدرب',
      '11412': 'نور على الدرب',
      '28124': 'فتاوى الدروس',
    })
    for (const l of Object.values(times.lists))
      for (const x of l.say.filter((y) => y.source === 'binbaz')) {
        // the number alone opens another fatwa: never a bare /fatwas/<n>
        expect(x.url, String(x.fatwa)).toMatch(/^https:\/\/binbaz\.org\.sa\/fatwas\/\d+\/[^/]+$/)
        expect((x as { seriesKind?: number }).seriesKind, String(x.fatwa)).toBe(x.fatwa === 28124 ? 3 : 2)
      }
    for (const [k, v] of Object.entries(binbaz)) if (k !== '_about') expect(v.url, k).toMatch(/^https:\/\/binbaz\.org\.sa\/fatwas\/\d+\/[^/]+$/)
    for (const l of Object.keys(VIRTUE_TEXT) as (keyof typeof VIRTUE_TEXT)[]) {
      expect(VIRTUE_TEXT[l].timesBinbaz, l).toContain('{series}')
      expect(VIRTUE_TEXT[l].timesBinbaz, l).toContain('{n}')
    }
  })
  it('a situation never overrides a reward\'s own time (review-2: 6274 «في ليلة» is night in «النوم»; 65725 «من تعار من الليل» has none)', async () => {
    const { whenOf } = await import('../../web/src/v2/daily/adhkar/Virtue')
    const by = (id: string) => virtues.virtues.find((v) => v.id === id && !v.at) as Virtue & { when?: string; noWhen?: boolean }
    expect(whenOf(by('6274'), 'sleep')).toBe('night')
    expect(whenOf(by('65725'), 'waking')).toBeNull()
    expect(whenOf(by('65911'), 'sleep')).toBe('sleep')
    for (const v of virtues.virtues as (Virtue & { when?: string; noWhen?: boolean })[]) {
      if (v.when) for (const place of ['morning', 'evening', 'night', 'sleep', 'waking']) expect(whenOf(v, place), v.id).toBe(v.when)
      if (v.noWhen) for (const place of ['morning', 'evening', 'night', 'sleep', 'waking']) expect(whenOf(v, place), v.id).toBeNull()
    }
  })
  it('the version line «الإصدار 1.7.0» in the reader\'s digits, by the same function as the hadith\'s number beside it, in every language (3b fix verification)', async () => {
    const { versionText } = await import('../../web/src/v2/daily/adhkar/Virtue')
    const { numFmt } = await import('../../web/src/quran/format')
    expect(versionText('v1.7.0', 'ar')).toBe('الإصدار ١٫٧٫٠')
    expect(versionText('v1.7.0', 'en')).toBe('Version 1.7.0')
    expect(versionText('v1.7.0', 'ur')).toBe('ورژن ۱٫۷٫۰')
    for (const l of Object.keys(VIRTUE_TEXT) as (keyof typeof VIRTUE_TEXT)[]) {
      const num = numFmt(l)
      const v = versionText('v1.7.0', l)
      // QUEUE B4: the Arabic decimal separator with Arabic-Indic or Persian digits, as the update screen and the Mushaf
      const sep = /[\u0660-\u0669\u06F0-\u06F9]/.test(num(1)) ? '\u066B' : '.'
      expect(v, l).toContain(`${num(1)}${sep}${num(7)}${sep}${num(0)}`)
      if (sep !== '.') expect(v, l).not.toContain('.')
      expect(v, l).not.toMatch(/v\d/i)
      // no digit of another system beside the hadith's own
      const own = new Set([...num(1234567890)])
      for (const ch of v.match(/\p{Nd}/gu) ?? []) expect(own.has(ch), `${l}: ${ch}`).toBe(true)
    }
    // every place it is shown builds it here: the quote's source line and «متى تقال»
    const page = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/Virtue.tsx'), 'utf8')
    expect(page.match(/versionText\((version|x\.version), lang\)/g)?.length).toBe(2)
    expect(page).not.toMatch(/versionLabel, \{ v: version\.replace\(\/\^v\/i, ''\) \}/)
  })
  it('language reach (§1): the 22 batch-3 explanations moved to a paragraph HadeethEnc\'s own rows have in more languages, each now in at least one', () => {
    const REACH: Record<string, number> = { '3102': 0, '4828': 0, '5271': 0, '5879': 0, '5937': 0, '6177': 0, '8957': 3, '3167': 0, '5491': 0, '5883': 0, '6003': 0, '6102': 0, '6163': 0, '11206': 0, '6015': 0, '8281': 0, '8311': 0, '10915': 0, '10943': 0, '10571': 0, '10110': 0, '10407': 0 }
    const rows = fs.readdirSync(path.join(ROOT, 'data/adhkar-notes')).map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/adhkar-notes', f), 'utf8')).rows as Record<string, unknown>)
    for (const [id, index] of Object.entries(REACH)) {
      const v = virtues.virtues.find((x) => x.id === id && x.batch === 3)!
      expect(v.explain, id).toMatchObject({ field: 'explanation', index })
      expect(rows.filter((r) => r[`${id}:explanation:${index}`]).length, id).toBeGreaterThan(0)
      // a whole paragraph, never one ending on a hanging «:» (review-1)
      expect(v.explain!.text.trim(), id).not.toMatch(/:$/)
    }
  })
  it('the source line: the Arabic grade and narrator isolated in <bdi>, the separators outside it, none doubled (fix verification)', () => {
    const page = fs.readFileSync(path.join(ROOT, 'web/src/v2/daily/adhkar/Virtue.tsx'), 'utf8')
    const bdi = page.match(/<bdi lang="ar" dir="rtl">([\s\S]*?)<\/bdi>/)
    expect(bdi).not.toBeNull()
    expect(bdi![1]).not.toMatch(/\{' · '\}|` · \$\{grade/)
    expect(bdi![1]).toMatch(/\{grade\}/)
    // no part carries its own leading separator: each is a «{' · '}» node of its own
    expect(page).not.toMatch(/\{` · \$\{versionText/)
    expect(page).not.toMatch(/<span lang="ar" dir="rtl">\s*\{' · '\}/)
  })
  it('the alignment audit: the misaligned notes left out (6015 en), and every numbered hint at its own place', async () => {
    const { MISALIGNED } = await import('../../scripts/daily/adhkar279-build.mjs')
    expect(Object.fromEntries(Object.entries(MISALIGNED as Record<string, Record<string, string>>).map(([k, v]) => [k, Object.keys(v)]))).toEqual({ '6015:explanation:0': ['en'] })
    const note = (l: string) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/adhkar-notes/${l}.json`), 'utf8')).rows as Record<string, { text: string }>
    expect(note('en')['6015:explanation:0']).toBeUndefined()
    for (const l of ['bn', 'ur']) expect(note(l)['6015:explanation:0'], l).toBeDefined()
    // a row that numbers its hints («3- …») numbers them at the Arabic's place (62 such notes, all at index + 1)
    let numbered = 0
    for (const f of fs.readdirSync(path.join(ROOT, 'data/adhkar-notes'))) {
      const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/adhkar-notes', f), 'utf8')).rows as Record<string, { text: string }>
      for (const [k, v] of Object.entries(rows)) {
        const m = /^(\d+):(hints|explanation):(\d+)$/.exec(k)
        const n = /^\s*(\d+)\s*[-–.)]/.exec(v.text)
        if (!m || !n) continue
        numbered++
        expect(Number(n[1]), `${f} ${k}`).toBe(Number(m[3]) + 1)
      }
    }
    expect(numbered).toBeGreaterThan(40)
  })
  it('the «الوقت» line only under a reward of the dhikr\'s own hadith whose words do not say the time (not 5503, not 65260\'s 6260)', () => {
    expect(virtues.virtues.find((v) => v.id === '5503')).toMatchObject({ noWhen: true })
    expect(virtues.virtues.find((v) => v.id === '65260')!.kind).toBe('other')
    // 3b fix verification: batch 2's 65060 (the Mu'awwidhat before sleep) ← 65448, as 5879 in 3b; batch 2's others
    const b2 = virtues.virtues.filter((v) => !v.batch)
    expect(Object.fromEntries(b2.filter((v) => v.kind === 'other').map((v) => [`${v.id}${v.at ? `@${v.at}` : ''}`, v.other!.id]))).toEqual({ '65260': '6260', '65913@waking': '3731', '65060': '65448' })
    expect(virtues.virtues.find((v) => v.id === '65060')!.other!.words).toEqual(virtues.virtues.find((v) => v.id === '5879')!.other!.words)
    expect([b2.length, b2.filter((v) => v.kind === 'stated').length, b2.filter((v) => v.kind === 'none').length]).toEqual([22, 9, 10])
  })
  it.runIf(HAS_HADITH)('no box of the lists holds a comma the source does not: between two segments only the source\'s punctuation (3008\'s evening, the reviewed narrator\'s break, apart)', () => {
    const g = globalThis as { __adhkar279Preview?: boolean }
    g.__adhkar279Preview = true
    const lists = PARTS.map((p) => [p, partItems(rows(), p)] as const)
    delete g.__adhkar279Preview
    for (const [p, items] of lists)
      for (const h of items) {
        if (h.quran || h.box.length < 2 || h.composed) continue
        if (h.id === '3008') continue // «قال الراوي: أَرَاهُ قال فِيهِنَّ» between its two sayings (0031-add17 §1, reviewed)
        const text = ar.get(h.id)!.hadeeth
        let from = 0
        for (let i = 0; i < h.box.length; i++) {
          const seg = h.wording && i === 0 ? h.box[0].slice(h.wording.prefix.length) : h.box[i]
          const at = text.indexOf(seg, from)
          expect(at, `${h.id} ${p}`).toBeGreaterThanOrEqual(0)
          if (i > 0) expect(text.slice(from, at), `${h.id} ${p}: between segments`).toMatch(/^[\s،,؛.«»"]*$/)
          from = at + seg.length
        }
      }
  })
})

describe('the sources\' own words, and every language\'s HadeethEnc row (scripts/daily/adhkar279-build.mjs)', () => {
  it.runIf(HAS_HADITH)('the files are what the sources give now (the explanations, the times, every language\'s rows)', async () => {
    // @ts-expect-error a Node script without types
    const { build, OUT_NOTES } = await import('../../scripts/daily/adhkar279-build.mjs')
    const { virtuesDoc, timesDoc, noteFiles } = await build()
    const norm = <T extends { status: string }>(d: T) => ({ ...d, status: '' })
    expect(norm(virtues)).toEqual(norm(virtuesDoc))
    expect(norm(times)).toEqual(norm(timesDoc))
    const have = fs.readdirSync(OUT_NOTES).filter((f: string) => f.endsWith('.json')).sort()
    expect(have).toEqual(Object.keys(noteFiles).map((l) => `${l}.json`).sort())
    for (const [l, d] of Object.entries(noteFiles)) expect(JSON.parse(fs.readFileSync(path.join(OUT_NOTES, `${l}.json`), 'utf8')), l).toEqual(d)
  }, 120_000)
  it('no machine text: every language\'s row is HadeethEnc\'s, by key of a text the two files show', () => {
    const keys = new Set<string>([
      `${virtues.general.id}:text`,
      ...virtues.virtues.flatMap((v) => [...(v.other ? [`${v.other.id}:text`] : []), ...(v.explain ? [`${(v.explain as { from?: string }).from ?? v.id}:${v.explain.field}:${v.explain.index}`] : []), ...((v as { more?: { field: string; index: number }[] }).more ?? []).map((m) => `${v.id}:${m.field}:${m.index}`)]),
      ...Object.values(times.lists).flatMap((l) => l.say.filter((x) => x.source === 'hadeethenc' && !x.cut).map((x) => `${x.hadith}:${x.field}:${x.index}`)),
    ])
    for (const f of fs.readdirSync(path.join(ROOT, 'data/adhkar-notes'))) {
      const d = read<{ lang: string; source: { name: string }; rows: Record<string, { text: string }> }>(`data/adhkar-notes/${f}`)
      expect(d.source.name, f).toBe('HadeethEnc')
      for (const k of Object.keys(d.rows)) expect(keys.has(k), `${f} ${k}`).toBe(true)
    }
  })
})

describe('the same words everywhere: the page and the widget (add279 §5)', () => {
  const entries = new Map(highlights.map((h) => [h.id, h.segments]))
  const rows = split.items.map((x) => ({ id: x.id, title: null, text: '', grade: 'صحيح', attribution: 'رواه مسلم', tier: '1', version: null, highlights: entries.get(x.id) ?? [], count: null }))
  it('each list\'s widget pages are its dhikrs on the page, in order, in the same words and with the same line over them', () => {
    for (const lang of ['ar', 'en', 'ur', 'fr'] as const) {
      const cats = timeCats(rows, lang)
      expect(cats.map((c) => c.id), lang).toEqual(['morning', 'evening', 'night'])
      for (const c of cats) {
        const part = c.id as (typeof PARTS)[number]
        const page = widgetItems(partItems(rows, part))
        expect(c.items.length, `${lang} ${part}`).toBe(page.length)
        page.forEach((h, i) => {
          const w = c.items[i]
          expect(w.text, `${part} ${h.id}`).toBe(h.quran ? split.items.find((x) => x.id === h.id)!.widget : boxText(h.box))
          expect(w.intro).toBe(introOf(h, part, TOOLS[lang], (n) => num(n, lang)))
        })
        expect(c.url).toBe(`imuslim://today/adhkar?part=${part}`)
      }
    }
  })
  it.runIf(HAS_HADITH)('a recitation\'s widget line is its hadith\'s own words naming what is read', () => {
    for (const x of split.items.filter((y) => y.quran)) {
      expect(x.widget, x.id).toBeTruthy()
      expect(ar.get(x.id)!.hadeeth, x.id).toContain(x.widget!)
    }
  })
  it('the three lists first in the widget\'s order, unless the reader\'s order already names them', () => {
    const all = ['travel', 'sleep', 'morning', 'evening', 'night', 'home']
    expect(adhkarOrder(all, []).slice(0, 3)).toEqual(['morning', 'evening', 'night'])
    expect(adhkarOrder(all, ['home', 'travel', 'sleep']).slice(0, 4)).toEqual(['morning', 'evening', 'night', 'home'])
    expect(adhkarOrder(all, ['home', 'night', 'morning', 'evening', 'travel', 'sleep'])).toEqual(['home', 'night', 'morning', 'evening', 'travel', 'sleep'])
  })
  it('3006 and 5485 in the morning and evening lists since the reviews (5 Dec), served by the Worker with 301\'s; nothing left proposed', async () => {
    expect(split.items.filter((x) => x.proposed)).toEqual([])
    for (const p of ['morning', 'evening'] as const) for (const id of ['3006', '5485']) expect(partItems(rows, p).map((h) => h.id), `${p} ${id}`).toContain(id)
    const { ADHKAR_EXTRA } = await import('../src/adhkar')
    expect(ADHKAR_EXTRA['301']).toEqual(['3006', '5485'])
    // the two files reviewed, by whom and when, with the reviews' files
    for (const d of [virtues, times] as unknown as { status: string; reviewedBy: string; reviewedAt: string; reviews: string[] }[])
      expect(d).toMatchObject({ status: 'reviewed', reviewedBy: 'coordinator + review-1 + review-2', reviewedAt: '2026-12-05', reviews: ['relay/w1/0072-review-queue/adhkar279/review-1.md', 'relay/w1/0072-review-queue/adhkar279/review-2.md'] })
    expect(mawaqif.situations.flatMap((x) => x.stages.flatMap((st) => st.items)).filter((it) => it.proposed)).toEqual([])
  })
})

// Build 44 (QUEUE A3ب, the coordinator's recommendation 5, approved by Talal 12 Dec 18:00): the line «لم يثبت له فضل خاص»
// says more than was checked (r140/adhkar-batch3b-review.md §5), so it is not shown, in any language: where a dhikr's hadith
// names no reward, no «فضله», no line and no general proof (4177, which alone would read as the dhikr's own reward); the
// encyclopedia's explanation alone where it has one, else no block. The strings stay for 1.4.0's reworded line.
describe('build 44: no line «لم يثبت له فضل خاص» (QUEUE A3ب)', async () => {
  const { createElement: h } = await import('../../web/node_modules/react')
  const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
  const { I18nContext, STRINGS } = await import('../../web/src/i18n')
  const { registerPack } = await import('../../web/src/i18n/pack-core')
  const { BASE_LANGS, PACK_LANGS } = await import('../../shared/langs')
  const { DhikrVirtue, NONE_VIRTUE_SHOWN } = await import('../../web/src/v2/daily/adhkar/Virtue')
  type L = (typeof BASE_LANGS)[number] | (typeof PACK_LANGS)[number]
  const html = (lang: L, v: Virtue) =>
    renderToStaticMarkup(
      h(I18nContext.Provider, { value: { lang, t: STRINGS[lang], content: lang, world: null } }, h(DhikrVirtue, { id: v.id, at: v.at ?? null, count: null, when: v.at ?? 'morning', notes: null })),
    )
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  // the 22 later languages' own strings (else they read English)
  const packs = fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json'))
  for (const f of packs) registerPack(f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/packs', f), 'utf8')))
  it('hidden in this build, the 32 languages\' strings kept', () => {
    expect(NONE_VIRTUE_SHOWN).toBe(false)
    expect(packs.length).toBe(22)
    for (const l of [...BASE_LANGS, ...PACK_LANGS] as L[]) expect(VIRTUE_TEXT[l].virtueNone, l).toBeTruthy()
    expect(new Set([...BASE_LANGS, ...PACK_LANGS].map((l) => VIRTUE_TEXT[l as L].virtueNone)).size).toBe(32)
  })
  it('every «none» entry in every language: no «فضله», no line, no general proof; its explanation alone, or nothing', () => {
    const none = virtues.virtues.filter((v) => v.kind === 'none')
    expect(none.length).toBe(11)
    const general = esc(`«${virtues.general.words.join(' … ')}»`)
    for (const l of [...BASE_LANGS, ...PACK_LANGS] as L[]) {
      const s = VIRTUE_TEXT[l]
      for (const v of none) {
        const out = html(l, v)
        const at = `${l} ${v.id}${v.at ? `@${v.at}` : ''}`
        if (!v.explain) {
          expect(out, at).toBe('')
          continue
        }
        expect(out, at).not.toContain(esc(s.virtueNone))
        expect(out, at).not.toContain('dhikr-virtue-none')
        expect(out, at).not.toContain(general)
        expect(out, at).not.toContain(`hadith/${virtues.general.id}`)
        expect(out, at).not.toContain(`<p class="lbl">${esc(s.virtueLabel)}</p>`)
        expect(out, at).toContain(`<p class="lbl">${esc(s.explainLabel)}</p>`)
        expect(out, at).toContain(esc(v.explain.text))
      }
      // the others unchanged: «فضله» over the hadith's own words or another hadith's
      for (const v of virtues.virtues.filter((x) => x.kind !== 'none')) expect(html(l, v), `${l} ${v.id}`).toContain(`<p class="lbl">${esc(s.virtueLabel)}</p>`)
    }
  })
})
