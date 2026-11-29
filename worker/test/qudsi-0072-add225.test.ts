// «الحديث القدسي لليوم» without the book (add-on 0072-add225, decision 251(أ)):
//   - no book name, author, Shamela link, chapter heading or footnote in the app: not in the card's code and strings in
//     any language, nor in what the Worker sends;
//   - the count line «حديث N من M» in every language;
//   - the takhrij in words by the key, mechanically (worker/src/qudsi-takhrij.ts): the book states no key of
//     its symbols, so the key holds Talal's two examples alone, and every other symbol the rows use is listed as left;
//   - the narrator line the folded card shows, from the text's own words.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { TAKHRIJ_KEY as key } from '../src/qudsi-takhrij'
import { narratorLine, takhrijSaid } from '../src/qudsi-text'
import { QUDSI } from '../../web/src/v2/home/qudsi/strings-qudsi'
import { LANG_REGISTRY } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const list = JSON.parse(read('data/qudsi-1.3.json')) as { rows: { n: number; takhrij: string }[] }
const PROCESSED = path.join(ROOT, 'data/processed/qudsi-1.3.json')
type Row = { n: number; text: string; takhrij: string; more?: { takhrij?: string }[] }
const rows: Row[] = fs.existsSync(PROCESSED) ? JSON.parse(fs.readFileSync(PROCESSED, 'utf8')).rows : JSON.parse(read('data/samples/qudsi-1.3.sample.json')).rows

describe('the takhrij in words, by the key alone', () => {
  it('«(خ، م)» → «متفق عليه», «(خ)» → «رواه البخاري», whatever the comma or the order', () => {
    for (const t of ['(خ، م)', '(خ, م)', '(م, خ)', '( خ ، م )']) expect(takhrijSaid(t), t).toBe('متفق عليه')
    expect(takhrijSaid('(خ)')).toBe('رواه البخاري')
  })
  it('a takhrij the key does not hold whole is not shown at all: no symbol code, nothing guessed (add240 §2)', () => {
    for (const t of ['(م)', '(خ, م, ن)', '(حم)', '(أبو نعيم)']) expect(takhrijSaid(t)).toBe('')
    expect(takhrijSaid('صحيح')).toBe('صحيح') // words already in the data are kept
  })
  it('the key says where each entry comes from, and that the book states none', () => {
    expect(key.book_key).toMatch(/^none: /)
    for (const e of key.said) expect(e.from).toMatch(/add-on 0072-add225 §1/)
  })
  it('`left` holds exactly the symbols of the takhrijs that stay as written (the list for Talal)', () => {
    const syms = (t: string) => t.replace(/^\(|\)$/g, '').split(/[,،]/).map((s) => s.trim())
    const left = new Set(list.rows.filter((r) => takhrijSaid(r.takhrij) === '').flatMap((r) => syms(r.takhrij)))
    expect([...key.left].sort()).toEqual([...left].sort())
  })
})

describe('the narrator line, from the text’s own words', () => {
  it('up to the honorific written out (its dashes left out), a stray «(», or the word that begins the report', () => {
    expect(narratorLine('عَنْ أَبِي هُرَيْرَةَ -رضي الله عنه- أَنَّ رَسُولَ اللَّهِ')).toBe('عَنْ أَبِي هُرَيْرَةَ رضي الله عنه')
    expect(narratorLine('عَنْ جُنْدَبٍ -رضي الله عنه-أَنَّ رَسُولَ اللَّهِ')).toBe('عَنْ جُنْدَبٍ رضي الله عنه')
    expect(narratorLine('عَنْ أَبِي هُرَيْرَةَ (قَالَ: قَالَ رَسُولُ اللَّهِ')).toBe('عَنْ أَبِي هُرَيْرَةَ')
    expect(narratorLine('عَنْ أَبِي هُرَيْرَةَ عَنْ النَّبِيِّ صلى الله عليه وسلم')).toBe('عَنْ أَبِي هُرَيْرَةَ')
    expect(narratorLine('عَنْ أَبِي مُسْلِمٍ الْخَوْلَانِيِّ عَنْ مُعَاذُ بْنُ جَبَلٍ (قَالَ')).toBe('عَنْ أَبِي مُسْلِمٍ الْخَوْلَانِيِّ عَنْ مُعَاذُ بْنُ جَبَلٍ')
    expect(narratorLine('قَالَتْ عَائِشَةُ -رضى الله عنها- إِنَّ رَسُولَ اللَّهِ')).toBe('قَالَتْ عَائِشَةُ رضى الله عنها')
    expect(narratorLine('عَنْ صَفْوَانَ بْنِ مُحْرِزٍ الْمَازِنِيِّ، قَالَ: بَيْنَمَا')).toBe('عَنْ صَفْوَانَ بْنِ مُحْرِزٍ الْمَازِنِيِّ')
    expect(narratorLine('عَنْ أَبي هُرَيْرَةَ رضي الله عنه مَرْفُوْعًا: ((إِنَّ الله')).toBe('عَنْ أَبي هُرَيْرَةَ رضي الله عنه')
  })
  it('none found in the first twelve words: null (the card shows the text’s first words instead)', () => {
    expect(narratorLine('نص الكتاب كما هو')).toBeNull()
    expect(narratorLine('عَنْ شُرَحْبِيلُ ابْنُ شُفْعَةَ عَنْ بَعْضِ أَصْحَابِ النَّبِيِّ صلى الله عليه وسلم يَقُولُ')).toBeNull()
  })
  it('each line is the text’s own words, in order; nearly every row has one', () => {
    const bare = (s: string) => s.replace(/-/g, ' ').replace(/[،,:]/g, ' ').split(/\s+/).filter(Boolean)
    let found = 0
    for (const r of rows) {
      const line = narratorLine(r.text)
      if (!line) continue
      found++
      const words = bare(line)
      expect(bare(r.text).slice(0, words.length), `row ${r.n}`).toEqual(words)
    }
    expect(found).toBeGreaterThanOrEqual(Math.floor(rows.length * 0.95))
  })
})

describe('no book in the app', () => {
  it('the card’s code and its strings in every language: no book name, author, Shamela or page link', () => {
    for (const f of ['web/src/v2/home/qudsi/QudsiOfDay.tsx', 'web/src/v2/home/qudsi/api.ts', 'web/src/v2/home/qudsi/strings-qudsi.ts']) {
      const code = read(f)
        .split('\n')
        .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
        .join('\n')
      expect(code, f).not.toMatch(/shamela|العدوي|الصحيح المسند|item\.url|page_num|heading|notes|s\.source/)
    }
    for (const l of LANG_REGISTRY) {
      const s = (QUDSI as Record<string, Record<string, string>>)[l.code]
      const pack = fs.existsSync(path.join(ROOT, `web/src/i18n/packs/${l.code}.json`)) ? JSON.parse(read(`web/src/i18n/packs/${l.code}.json`))['web/src/v2/home/qudsi/strings-qudsi.ts#QUDSI'] : null
      for (const t of [s, pack].filter(Boolean)) {
        // `none`: the qudsi page's line where the language cannot show the hadith (build 34, qudsi-line-34)
        expect(Object.keys(t).sort(), l.code).toEqual(['count', 'none', 'of', 'title'])
        expect(t.count, l.code).toMatch(/\{n\}/)
        expect(t.count, l.code).toMatch(/\{m\}/)
      }
    }
    expect(QUDSI.ar.count).toBe('حديث {n} من {m}')
    expect(QUDSI.en.count).toBe('Hadith {n} of {m}')
  })
  it('the Worker sends neither the Shamela link nor the printed page', () => {
    const src = read('worker/src/qudsi.ts')
    expect(src).toMatch(/export type QudsiItem = \{ n: number; text: string; grade: string; takhrij: string; narrator: string \| null; more: QudsiMore\[\] \}/)
  })
})
