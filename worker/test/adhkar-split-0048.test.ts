// 0048-add1 §ب: «أذكار الصباح» and «أذكار المساء» as two lists (data/adhkar-split.json; web/src/v2/daily/adhkar/
// adhkar-model.ts). Shown to no one until the coordinator has reviewed the table (status «reviewed»); each list holds
// the hadiths its text names and highlights its own wording, verbatim; the counts are the list's own; the list the
// screen opens on follows Fajr and Asr.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { hadithLines } from './hadith-data'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)

const { ADHKAR_SPLIT, boxText, CATS, chipsOf, composeBox, countKey, nowPart, partItems, partNow, PARTS } = await import('../../web/src/v2/daily/adhkar/adhkar-model')
const { dayTimes } = await import('../../web/src/daily/prayer')

const ROOT = path.resolve(import.meta.dirname, '../..')
const split = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/adhkar-split.json'), 'utf8')) as {
  status: string
  category: string
  items: { id: string; parts: string[]; basis: Record<string, string>; segments: Record<string, number[]>; extra?: boolean; proposed?: string }[]
}
// add-on 0072-add279: a proposed dhikr is in no list until the review takes the mark off (adhkar-model.ts partItems)
const listed = (part: string) => split.items.filter((x) => x.parts.includes(part) && !x.proposed)
const highlights = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/adhkar-highlights.json'), 'utf8')).highlights as { id: string; segments: string[] }[]
// data/processed is outside git: in the clean tree a deploy tests from, the data's own check is skipped.
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
const hadiths = (fs.existsSync(HADITH) ? hadithLines('ar') : [])
  .filter((l) => /"lang": ?"ar"/.test(l))
  .map((l) => JSON.parse(l) as { id: string; lang: string; hadeeth: string; explanation?: string; categories?: string[] })
  .filter((r) => r.lang === 'ar')
const strip = (s: string) => s.replace(/[ً-ْٰـ‌‍]/g, '').replace(/\s+/g, ' ').trim()

describe('the two lists of «أذكار الصباح والمساء»', () => {
  it('reviewed by the coordinator (0048-add4 أ): the two lists first, in place of 301, the others as they are', () => {
    expect(split.status).toBe('reviewed')
    expect((split as unknown as { reviewed: { by: string; date: string } }).reviewed).toMatchObject({ by: 'المنسّق', date: '2026-10-14' })
    expect(ADHKAR_SPLIT).toBe(true)
    expect(chipsOf()).toEqual(['morning', 'evening', 'night', ...CATS.filter((c) => c !== '301')])
    // Before the review: the one chip «الصباح والمساء».
    expect(chipsOf(false)).toEqual([...CATS])
  })
  it('the night\'s adhkar (6274, 65260): «أذكار الليل», a list of its own, in neither the evening\'s nor the morning\'s (add-on 0072-add279 §2)', () => {
    const items = split.items.map((x) => ({ id: x.id, title: null, text: '', grade: null, attribution: null, tier: '1', version: null, highlights: [] }))
    expect(partItems(items, 'night').map((h) => h.id)).toEqual(['6274', '65260'])
    for (const p of ['morning', 'evening'] as const) {
      expect(partItems(items, p).map((h) => h.id)).not.toContain('6274')
      expect(partItems(items, p).map((h) => h.id)).not.toContain('65260')
    }
  })

  it.runIf(hadiths.length > 0)('every hadith of the category is in a list, and each list\'s word is in its own text', () => {
    const cat = hadiths.filter((r) => (r.categories ?? []).map(String).includes(split.category)).map((r) => r.id).sort()
    expect(split.items.filter((x) => !x.extra).map((x) => x.id).sort()).toEqual(cat)
    // add-on 0072-add279 §3: the others are of other categories, and their own text names the morning and the evening
    for (const x of split.items.filter((y) => y.extra)) expect(cat, x.id).not.toContain(x.id)
    for (const x of split.items) {
      const text = strip(hadiths.find((r) => r.id === x.id)!.hadeeth)
      for (const p of x.parts) {
        expect(PARTS).toContain(p)
        // The basis is the hadith's own words (nothing written that is not in the source), «…» standing for a gap.
        for (const piece of x.basis[p].split(' … ')) expect(text, `${x.id} ${p}`).toContain(strip(piece))
      }
    }
  })

  it('a list highlights its own wording: the reviewed segments by index, nothing else', () => {
    const entries = new Map(highlights.map((h) => [h.id, h.segments]))
    const items = split.items.map((x) => ({ id: x.id, title: null, text: '', grade: null, attribution: null, tier: '1', version: null, highlights: entries.get(x.id) ?? [] }))
    const morning = partItems(items, 'morning')
    const evening = partItems(items, 'evening')
    expect(morning.map((h) => h.id)).toEqual(listed('morning').map((x) => x.id))
    expect(evening.map((h) => h.id)).toEqual(listed('evening').map((x) => x.id))
    expect(partItems(items, 'night').map((h) => h.id)).toEqual(listed('night').map((x) => x.id))
    // 3008: «أصبحنا وأصبح الملك لله» in the morning, «أمسينا…» and what follows in the evening.
    // All three in the morning, its box being built from them (0049-add1 أ5).
    expect(morning.find((h) => h.id === '3008')!.highlights).toEqual(entries.get('3008'))
    expect(evening.find((h) => h.id === '3008')!.highlights![0]).toMatch(/^أمسينا وأمسى الملك لله/)
    // 5490: «اللهم بك أصبحنا…» in the morning; «بك أمسينا…» and «وإليك المصير» in the evening.
    expect(strip(morning.find((h) => h.id === '5490')!.highlights![0])).toMatch(/^اللهم بك اصبحنا|^اللهم بك أصبحنا/)
    expect(evening.find((h) => h.id === '5490')!.highlights!.map(strip)).toEqual([strip(entries.get('5490')![1]), strip(entries.get('5490')![2])])
    // A dhikr the server sends without highlights (its entry pending) stays without them in both lists.
    const bare = partItems([{ ...items[0], highlights: [] }], 'evening')
    expect(bare[0].highlights).toEqual([])
  })

  it('the words to say first (0049 د, 0049-add1): 3008\'s morning built from its three segments by the five replacements, 5490\'s evening its first saying, the recitations from the Mushaf', () => {
    const entries = new Map(highlights.map((h) => [h.id, h.segments]))
    const items = split.items.map((x) => ({ id: x.id, title: null, text: '', grade: null, attribution: null, tier: '1', version: null, highlights: entries.get(x.id) ?? [] }))
    const morning = partItems(items, 'morning')
    const evening = partItems(items, 'evening')
    const night = partItems(items, 'night')
    const box = (list: typeof morning, id: string) => list.find((h) => h.id === id)!
    // Talal 13:28 (0049-add1 أ): the morning wording whole, letter for letter.
    const MORNING_3008 =
      'أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير، ربِّ أسألك خير ما في هذا اليوم وخير ما بعده، وأعوذ بك من شر ما في هذا اليوم وشر ما بعده، رب أعوذ بك من الكسل، وسُوءِ الكِبَرِ، رب أعوذ بك من عذاب في النار، وعذاب في القبر'
    // Compared in Unicode's canonical order: the source writes «ربِّ» shadda then kasra, the reply kasra then shadda (the
    // same letters drawn alike); the box keeps the source's own bytes.
    const nfc = (x: string) => x.normalize('NFC')
    expect(nfc(boxText(box(morning, '3008').box))).toBe(nfc(MORNING_3008))
    expect(box(morning, '3008').composed).toBe(true)
    expect(box(morning, '3008').highlights).toHaveLength(3)
    // The evening's box, the same two segments as they are; the morning's is it with the five replacements alone.
    const ev = boxText(box(evening, '3008').box)
    expect(ev).toBe(`${entries.get('3008')![0]}، ${entries.get('3008')![1]}`)
    expect(box(evening, '3008').composed).toBeUndefined()
    const five: [string, string, number][] = [
      ['أمسينا وأمسى الملك لله', 'أصبحنا وأصبح الملك لله', 1],
      ['هذه الليلة', 'هذا اليوم', 2],
      ['بعدها', 'بعده', 2],
    ]
    let t = ev
    for (const [from, to, n] of five) {
      expect(t.split(from).length - 1, from).toBe(n)
      t = t.split(from).join(to)
    }
    expect(nfc(t)).toBe(nfc(MORNING_3008))
    expect(t).toBe(boxText(box(morning, '3008').box))
    // A replacement that does not find its count builds nothing.
    expect(composeBox([{ segment: 0, replace: [{ from: 'غير موجود', to: 'x', count: 1 }] }], ['نص'])).toBeNull()
    // 0072-add79 §1: the evening box is at-Tirmidhi 3391's wording, «اللَّهُمَّ » before its first saying and nothing
    // else changed; the morning's box and the highlights stay HadeethEnc's.
    expect(box(evening, '5490').box).toEqual([`اللَّهُمَّ ${entries.get('5490')![1]}`])
    expect(nfc(boxText(box(evening, '5490').box))).toBe(nfc('اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ'))
    expect(box(evening, '5490').wording).toEqual({ prefix: 'اللَّهُمَّ ', book: 'tirmidhi', n: 3391, url: 'https://sunnah.com/tirmidhi:3391' })
    expect(box(evening, '5490').highlights).toEqual([entries.get('5490')![1], entries.get('5490')![2]])
    expect(box(morning, '5490').box).toEqual([entries.get('5490')![0]])
    expect(box(morning, '5490').wording).toBeUndefined()
    // The recitations: their suras and ayat named, no words of ours.
    expect(box(morning, '6082').quran).toEqual([{ s: 112 }, { s: 113 }, { s: 114 }])
    expect(box(night, '6274').quran).toEqual([{ s: 2, from: 285, to: 286 }])
    expect(box(night, '65260').quran).toEqual([{ s: 32 }, { s: 67 }])
    expect(box(night, '65260').quranLinks).toBe(true)
    // No empty box in any list.
    for (const h of [...morning, ...evening, ...night]) expect(h.box.length > 0 || !!h.quran, h.id).toBe(true)
    expect(boxText(['أ،', 'ب'])).toBe('أ، ب')
  })

  it.runIf(hadiths.length > 0)('every other box is in its hadith\'s text, its segments in the text\'s order (diacritics set aside to compare only)', () => {
    const entries = new Map(highlights.map((h) => [h.id, h.segments]))
    for (const part of PARTS) {
      const items = split.items.map((x) => ({ id: x.id, title: null, text: '', grade: null, attribution: null, tier: '1', version: null, highlights: entries.get(x.id) ?? [] }))
      for (const h of partItems(items, part)) {
        const r = hadiths.find((x) => x.id === h.id)!
        const text = strip(r.hadeeth)
        if (h.composed) continue // built by the five replacements, checked above
        // 0072-add79 §1: the narration's call before the first saying (5490's evening, checked above) is not the text's.
        const segs = h.wording ? [h.box[0].slice(h.wording.prefix.length), ...h.box.slice(1)] : h.box
        if (h.wording) expect(h.box[0].startsWith(h.wording.prefix), h.id).toBe(true)
        let from = 0
        for (const seg of segs) {
          const at = text.indexOf(strip(seg), from)
          expect(at, `${h.id} ${part}: ${seg}`).toBeGreaterThanOrEqual(from)
          from = at + strip(seg).length
        }
        expect(boxText(h.box)).not.toMatch(/قال الراوي|أراه قال/)
      }
    }
  })

  it('counts are the list\'s own when there are two', () => {
    expect(countKey('6093', 'morning')).toBe('morning:6093')
    expect(countKey('6093', 'evening')).toBe('evening:6093')
    expect(countKey('6093', null)).toBe('6093')
  })

  it('the list the screen opens on: morning from Fajr to Asr, evening from Asr to Fajr, by the computed times', () => {
    const riyadh = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' }
    store.setItem('muslim.place.v1', JSON.stringify(riyadh))
    const d = dayTimes(riyadh, { y: 2026, m: 10, d: 14 })
    expect(partNow(new Date(d.fajr.getTime() + 60_000))).toBe('morning')
    expect(partNow(new Date(d.asr.getTime() - 60_000))).toBe('morning')
    expect(partNow(new Date(d.asr.getTime() + 60_000))).toBe('evening')
    expect(partNow(new Date(d.fajr.getTime() - 60_000))).toBe('evening')
    // «الآن» is under the morning's till the noon prayer alone: from the zawal the evening's time is in (Ibn Baz 11412, Ibn Uthaymeen 5754,
    // both in data/adhkar-times.json), so till Asr it is under neither; the council of 25 December 2026
    expect([-1, 1].map((m) => nowPart(new Date(d.dhuhr.getTime() + m * 60_000)))).toEqual(['morning', null])
    expect([-1, 1].map((m) => nowPart(new Date(d.asr.getTime() + m * 60_000)))).toEqual([null, 'evening'])
    expect([-1, 1].map((m) => nowPart(new Date(d.fajr.getTime() + m * 60_000)))).toEqual(['evening', 'morning'])
    store.removeItem('muslim.place.v1')
    // without a place, by the clock
    expect([3, 4, 11, 12, 14, 15].map((h) => nowPart(new Date(2026, 9, 14, h, 30)))).toEqual(['evening', 'morning', 'morning', null, null, 'evening'])
    const times = JSON.stringify(JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../data/adhkar-times.json'), 'utf8')))
    expect(times).toContain('المعروف أن المساء يكون من الزوال إلى منتصف الليل، وأن الصباح يكون من طلوع الفجر إلى الزوال')
  })
})
