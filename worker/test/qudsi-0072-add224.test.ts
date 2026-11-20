// «الحديث القدسي لليوم»: the stray «(» where the book's honorific stood (add-on 0072-add224) and the space before
// punctuation (add-on 0072-add225 §1), in scripts/ingest/qudsi-build.mjs.
//   - an honorific the page gives by its code point is written as words; one it does not show stays «(», never
//     guessed, and its row is listed (data/qudsi-1.3.json `strays`);
//   - no row keeps a lone «(» before «قال», «أن» or «عن» but the listed ones (the rows of data/processed, outside git,
//     where they are here; else the committed sample);
//   - no space before a mark of punctuation.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { HONORIFICS, readPage, strays, tidy } from '../../scripts/ingest/qudsi-build.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
type More = { text: string }
type Row = { n: number; text: string; more?: More[] }
type ListRow = { n: number; strays?: { in: string; after: string }[] }
const list = JSON.parse(read('data/qudsi-1.3.json')) as { rows: ListRow[] }
const PROCESSED = path.join(ROOT, 'data/processed/qudsi-1.3.json')
const rows: Row[] = fs.existsSync(PROCESSED) ? JSON.parse(fs.readFileSync(PROCESSED, 'utf8')).rows : JSON.parse(read('data/samples/qudsi-1.3.sample.json')).rows
const listed = new Set(list.rows.filter((r) => r.strays?.length).map((r) => r.n))

/** The check's own reading, apart from the script's: a «(» that is not one of «((», then (a colon or spaces aside)
 *  «قال», «أن» or «عن» with any marks, a «و» or «ف» before it allowed. */
const DIAC = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g
const lone = (t: string) => {
  const bare = t.replace(DIAC, '')
  return /(?<!\()\((?!\()[\s:]*[وف]?(?:قال|أن|عن)/.test(bare)
}

describe('add-on 0072-add224: the honorific from the page itself, never guessed', () => {
  const page = (body: string) => `<div class="nass margin-top-10" data-page-id="9" data-page-num="20"><p>${body}</p></div> <div id="appended_pages"></div>`
  it('a code point the page gives is written as words, each of the four', () => {
    expect(HONORIFICS).toEqual({ '﵁': 'رضي الله عنه', '﵂': 'رضي الله عنها', '﵃': 'رضي الله عنهم', '﵄': 'رضي الله عنهما' })
    expect(readPage(page('٧- عَنْ أَبِي هُرَيْرَةَ ﵁ قَالَ')).paras).toEqual(['٧- عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قَالَ'])
    expect(readPage(page('عَنْ عَائِشَةَ&#64834;قَالَتْ')).paras).toEqual(['عَنْ عَائِشَةَ رضي الله عنها قَالَتْ'])
    expect(readPage(page('عَنِ ابْنِ عَبَّاسٍ ﵄ وَعَنْهُمْ ﵃')).paras).toEqual(['عَنِ ابْنِ عَبَّاسٍ رضي الله عنهما وَعَنْهُمْ رضي الله عنهم'])
  })
  it('a plain «(» says nothing of which honorific it was: it stays, and is found', () => {
    const t = readPage(page('عَنْ أَبِي هُرَيْرَةَ <span class="c2">(قَالَ: قَالَ رَسُولُ اللَّهِ صلى الله عليه وسلم: ((إِنَّ …))</span>')).paras[0]
    expect(t).toContain('هُرَيْرَةَ (قَالَ')
    expect(strays(t)).toEqual([{ at: t.indexOf('('), after: 'عَنْ أَبِي هُرَيْرَةَ' }])
    // the hadith's own brackets are not strays: «((…))», and an ayah's «(إِنَّ …)»
    expect(strays('قَالَ: ((قَالَ اللَّهُ))')).toEqual([])
    expect(strays('فَاقْرَءُوا: (إِنَّ اللَّهَ)')).toEqual([])
  })
  it('no row keeps a lone «(» before «قال», «أن» or «عن» but the listed ones; every listed row still has one', () => {
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      const has = [r.text, ...(r.more ?? []).map((m) => m.text)].some(lone)
      if (has) expect(listed.has(r.n), `row ${r.n} keeps a «(» and is not listed`).toBe(true)
      const found = [r.text, ...(r.more ?? []).map((m) => m.text)].some((t) => strays(t).length > 0)
      expect(found, `row ${r.n}`).toBe(listed.has(r.n))
    }
  })
  it('the list in git names the place by the words before it only (no text, CLAUDE.md §7)', () => {
    for (const r of list.rows)
      for (const s of r.strays ?? []) {
        expect(s.in).toMatch(/^(text|more\.\d+)$/)
        expect(s.after.split(/\s+/).length).toBeLessThanOrEqual(4)
      }
  })
})

describe('add-on 0072-add225 §1: no space before punctuation', () => {
  it('«)) .» → «)).», and the line breaks between paragraphs stay', () => {
    expect(tidy('بِهِ)) .')).toBe('بِهِ)).')
    expect(tidy('قَالَ : نَعَمْ ، وَ\nثُمَّ ؟')).toBe('قَالَ: نَعَمْ، وَ\nثُمَّ؟')
  })
  it('in every row', () => {
    for (const r of rows) for (const t of [r.text, ...(r.more ?? []).map((m) => m.text)]) expect(t, `row ${r.n}`).not.toMatch(/[ \t][.,،؛:؟!]/)
  })
})
