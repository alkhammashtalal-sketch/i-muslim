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
import { HAS_HADITH, hadithLinesOf } from './hadith-data'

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
type Virtue = { id: string; at?: string; kind: 'stated' | 'other' | 'none'; words?: string[]; other?: Words; explain?: { field: string; index: number; text: string } }
const virtues = read<{ status: string; general: Words; virtues: Virtue[] }>('data/adhkar-virtues.json')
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
type Row = { id: string; lang: string; hadeeth: string; grade: string; attribution: string; class: string; mawquf?: boolean }
const ids = new Set([...split.items.map((x) => x.id), virtues.general.id, ...virtues.virtues.flatMap((v) => [v.id, ...(v.other ? [v.other.id] : [])])])
const ar = new Map<string, Row>()
if (HAS_HADITH)
  for (const l of hadithLinesOf(ids)) {
    const r = JSON.parse(l) as Row
    if (r.lang === 'ar' && !ar.has(r.id)) ar.set(r.id, r)
  }
const sound = (r: Row) => ['sahih', 'hasan'].includes(r.class) && !r.mawquf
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
    expect([...new Set(virtues.virtues.map((v) => v.id))].sort()).toEqual([...want].sort())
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
    expect(VIRTUE_TEXT.ar.virtueNone).toBe('لم يثبت له فضل خاص، وفضل الذكر عمومًا:')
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
  it('the «الوقت» line only under a reward of the dhikr\'s own hadith whose words do not say the time (not 5503, not 65260\'s 6260)', () => {
    expect(virtues.virtues.find((v) => v.id === '5503')).toMatchObject({ noWhen: true })
    expect(virtues.virtues.find((v) => v.id === '65260')!.kind).toBe('other')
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
