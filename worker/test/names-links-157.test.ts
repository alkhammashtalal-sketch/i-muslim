// Add-on 0072-add157 §1.5: every (link, quote) the names cards show has a row of data/names-links.json, written by
// scripts/names/check-quote-links.mjs after it opened the page (HTTP 200) and found the quoted words in it. A quote
// without a passing row fails here, so a broken link is not published. No network: the record is the proof.
import { describe, expect, it } from 'vitest'
import links from '../../data/names-links.json'
import { fold, holds, pairsOf } from '../../scripts/names/check-quote-links.mjs'

type Row = { url: string; quote: string; status: number; found: boolean }

describe('names links: opened and holding their quote (add-on 0072-add157 §1.5)', () => {
  it('the comparison ignores diacritics and punctuation, and a quote cut with «…» matches part by part, in order', () => {
    const page = fold('قال: «الرَّحْمَنِ الرَّحِيمِ» اسمان دالان على أنه تعالى ذو الرحمة الواسعة')
    expect(holds(page, 'الرحمن الرحيم اسمان')).toBe(true)
    expect(holds(page, 'الرحمن… ذو الرحمة')).toBe(true)
    expect(holds(page, 'ذو الرحمة… الرحمن')).toBe(false)
  })

  it('every link and quote of the names data has a passing row (HTTP 200, the words on the page)', () => {
    const rows = links.links as Row[]
    const pairs = pairsOf() as { url: string; quote: string; where: string }[]
    expect(pairs.length).toBeGreaterThan(40)
    const bad = pairs.filter((p) => !rows.some((r) => r.url === p.url && r.quote === p.quote && r.status === 200 && r.found)).map((p) => `${p.where}: ${p.url}`)
    expect(bad).toEqual([])
  })

  it('every link is https on a source the names cards use', () => {
    for (const r of links.links as Row[]) expect(r.url).toMatch(/^https:\/\/(shamela\.ws|quran\.ksu\.edu\.sa|hadeethenc\.com|binbaz\.org\.sa)\//)
  })
})
