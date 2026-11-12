// «من أقوال السلف» to 365 days (release 1.3, item B7; decision 33): the candidates of a batch, before and after their
// independent review. For every candidate: its text is on its cached Shamela page letter for letter once the edition's
// diacritics are dropped and the logged fixes undone; its chain is there (every narrator quoted from «تقريب التهذيب»
// with his page, on the cached page too, or the editor's grade); its link is shamela.ws; and the batch appended after
// the list keeps the rotation (no two consecutive days with one sayer or one topic, the joins and the wrap included).
// The batch (relay/w1/0072-review-queue/salaf365-1.3) and the pages (data/raw/staging-1.3/salaf) stay outside git, so
// these tests run where they are and skip elsewhere.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import data from '../../data/salaf-daily.json'
import { appended, BOOKS, CACHE, cachedPage, checkCandidate, rotationClashes, stripDiacritics, TAQRIB, unfixed } from '../../scripts/salaf/salaf-batch.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const BATCH = path.join(ROOT, 'relay/w1/0072-review-queue/salaf365-1.3/batch1.json')
const present = fs.existsSync(BATCH) && fs.existsSync(CACHE)
type Narrator = { who: string; text: string; ref: string; url: string; book: string; role?: string }
type Candidate = {
  n: number
  topic: string
  text: string
  sayer: string
  sayer_key?: string
  url: string
  book_id: number
  number?: string
  attribution: string
  punct_fixes?: { from: string; to: string }[]
  chain: { way: string; isnad: string; narrators?: Narrator[]; editor_grade?: { text: string; url: string; ref: string; by: string } }
}
const batch = present ? (JSON.parse(fs.readFileSync(BATCH, 'utf8')) as { batch: number; decision: number; reviewed: unknown; candidates: Candidate[] }) : null
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))

describe.skipIf(!present)('«من أقوال السلف»: batch 1 of 1.3 (decision 33)', () => {
  const cands = batch?.candidates ?? []

  it('a batch of decision 33, every candidate from one of the five books, «قال», on a shamela.ws page', () => {
    expect(batch!.decision).toBe(33)
    expect(cands.length).toBeGreaterThan(0)
    expect(cands.length).toBeLessThanOrEqual(60)
    for (const c of cands) {
      expect(Object.keys(BOOKS).map(Number), `${c.n}`).toContain(c.book_id)
      expect(c.attribution, `${c.n}`).toBe('qala')
      const u = new URL(c.url)
      expect(u.host, `${c.n}`).toBe('shamela.ws')
      expect(u.pathname, `${c.n}`).toBe(`/book/${c.book_id}/${u.pathname.split('/')[3]}`)
      expect(u.hash, `${c.n}`).toMatch(/^#p\d+$/)
    }
    expect(new Set(cands.map((c) => c.n)).size).toBe(cands.length)
    expect(new Set(cands.map((c) => `${c.url}|${c.text}`)).size).toBe(cands.length)
  })

  it('every text is on its cached page, in its paragraph, letter for letter after the logged fixes', () => {
    for (const c of cands) {
      const pg = cachedPage(c.url)
      expect(pg, `${c.n}: page cached`).toBeTruthy()
      const para = stripDiacritics(pg!.paras[pg!.anchor!])
      expect(para.includes(unfixed(c)), `${c.n}: ${c.text}`).toBe(true)
      // without the edition's diacritics, and no page break or footnote mark inside
      expect(c.text, `${c.n}`).not.toMatch(/[\u064B-\u0652\u0670\u2997\u2998]/)
      // only the logged fixes separate the text from the page
      for (const f of c.punct_fixes ?? []) expect(stripDiacritics(f.from).replace(/[،,:؛.\s]/g, ''), `${c.n}`).toBe(f.to.replace(/[،,:؛.\s]/g, ''))
      // the report's number on the page
      if (c.number) expect(para.startsWith(`${c.number.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])} - `), `${c.n}`).toBe(true)
    }
  })

  it('every chain is established by one of the two ways, each narrator quoted from «تقريب التهذيب» on its cached page', () => {
    for (const c of cands) {
      expect(['taqrib', 'editor'], `${c.n}`).toContain(c.chain.way)
      expect(c.chain.isnad.trim(), `${c.n}`).not.toBe('')
      if (c.chain.way === 'editor') {
        expect(c.chain.editor_grade?.text, `${c.n}`).toMatch(/إسناده (صحيح|حسن)/)
        continue
      }
      const ns = c.chain.narrators ?? []
      // at least the author's teacher and the sayer's transmitter: two links or more
      expect(ns.filter((r) => r.role !== 'sayer').length, `${c.n}`).toBeGreaterThanOrEqual(1)
      for (const r of ns) {
        for (const k of ['who', 'text', 'ref', 'url', 'book'] as const) expect(r[k]?.trim(), `${c.n} ${r.who}.${k}`).toBeTruthy()
        expect(new URL(r.url).host).toBe('shamela.ws')
        expect(r.url, `${c.n} ${r.who}`).toMatch(new RegExp(`^https://shamela\\.ws/book/${TAQRIB}/\\d+#p\\d+$`))
        const tp = cachedPage(r.url)
        expect(tp, `${c.n} ${r.who}: page cached`).toBeTruthy()
        expect(stripDiacritics(tp!.paras[tp!.anchor!]), `${c.n} ${r.who}`).toBe(r.text)
        if (r.role !== 'sayer') expect(r.text, `${c.n} ${r.who}`).toMatch(/ثقة|ثقه|صدوق|الأثبات/)
        expect(r.text, `${c.n} ${r.who}`).not.toMatch(/ضعيف|متروك|مجهول|مقبول|كذاب/)
      }
    }
  })

  it('the full check passes for every candidate (scripts/salaf/salaf-batch.mjs)', () => {
    for (const c of cands) expect(checkCandidate(c), `${c.n} ${c.sayer}`).toEqual([])
  })

  it('appended after the list, the rotation holds: no two consecutive days with one sayer or one topic, joins and wrap included', (ctx) => {
    const inList = data.cards.some((c) => cands.some((x) => x.url === c.url && x.text === c.text))
    if (inList) ctx.skip()
    const next = appended(data, batch)
    expect(next.count).toBe(data.cards.length + cands.length)
    expect(rotationClashes(next.cards)).toEqual([])
    // the old order unchanged, the new days after the last, the new numbers after every number used so far
    next.cards.slice(0, data.cards.length).forEach((c: { n: number }, i: number) => expect(c.n).toBe(data.cards[i].n))
    const used = Math.max(...data.cards.map((c) => c.n), ...((data as unknown as { replaced?: { n: number }[] }).replaced ?? []).map((c) => c.n))
    next.cards.slice(data.cards.length).forEach((c: { n: number; day: number }, i: number) => {
      expect(c.day).toBe(data.cards.length + i)
      expect(c.n).toBe(used + 1 + i)
    })
    // the two joins, by name
    const key = (c: { sayer: string; sayer_key?: string }) => c.sayer_key ?? c.sayer
    const last = data.cards[data.cards.length - 1]
    expect(key(cands[0])).not.toBe(key(last))
    expect(cands[0].topic).not.toBe(last.topic)
    expect(key(cands[cands.length - 1])).not.toBe(key(data.cards[0]))
    expect(cands[cands.length - 1].topic).not.toBe(data.cards[0].topic)
  })

  it('the check catches a changed word, a fix not logged, a narrator not on his page, a weak grade, another host, and a broken rotation', () => {
    const c = cands[0]
    const words = clone(c)
    words.text = words.text.replace(/\S+$/, 'كلمة')
    expect(checkCandidate(words).join(';')).toMatch(/letter for letter/)
    const fix = clone(c)
    fix.text = fix.text.replace(/\s/, '، ')
    expect(checkCandidate(fix).join(';')).toMatch(/letter for letter/)
    const taqrib = clone(c)
    taqrib.chain.narrators![0].text += ' زيادة'
    expect(checkCandidate(taqrib).join(';')).toMatch(/entry not on its page/)
    const weak = clone(c)
    weak.chain.narrators![0].text = 'فلان ضعيف من السابعة'
    expect(checkCandidate(weak).join(';')).toMatch(/does not establish/)
    const host = clone(c)
    host.url = host.url.replace('shamela.ws', 'example.com')
    expect(checkCandidate(host).join(';')).toMatch(/host/)
    const none = clone(c)
    none.chain = { way: 'taqrib', isnad: '' }
    expect(checkCandidate(none).join(';')).toMatch(/no isnad|no narrators/)
    // two sayings of one sayer side by side
    const twin = cands.find((x, i) => i > 0 && (x.sayer_key ?? x.sayer) === (c.sayer_key ?? c.sayer))
    if (twin) {
      const order = [c, twin, ...cands.filter((x) => x !== c && x !== twin)]
      expect(rotationClashes([...data.cards, ...order]).length).toBeGreaterThan(0)
    }
  })
})
