// «من أقوال السلف» to 365 days, batch 2 (release 1.3, item B7; decisions 33, 34 and 41, add-on 0072-add166 §3): the
// candidates from «الزهد» of Ibn al-Mubarak and the books studied with it (Waki', Hannad, the Zuhd book of Ibn Abi
// Shayba's «المصنف»), before their independent review. As for batch 1: every text on its cached Shamela page letter for
// letter, every narrator quoted from «تقريب التهذيب» on its cached page, a shamela.ws link, and the rotation kept. New
// here: the four books of add166 §3 are accepted by their Shamela ids, the five of batch 1 are unchanged, and every
// candidate carries its marfu' check (decision 41). The batch and the pages stay outside git, so these tests skip
// where they are absent.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import data from '../../data/salaf-daily.json'
import { ADD166_BOOKS, appended, BOOKS, CACHE, cachedPage, checkCandidate, rotationClashes, stripDiacritics, TADLIS, tadlisErrors, TAQRIB, unfixed } from '../../scripts/salaf/salaf-batch.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const BATCH = path.join(ROOT, 'relay/w1/0072-review-queue/salaf365-1.3/batch2.json')
const BATCH1 = path.join(ROOT, 'relay/w1/0072-review-queue/salaf365-1.3/batch1.json')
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
  book_title: string
  author: string
  vol_page: string
  number?: string
  attribution: string
  chain: { way: string; isnad: string; isnad_on_page: string; narrators?: Narrator[]; editor_note?: { text: string; by: string; ref: string } }
  marfu_check: { key_phrase: string; result: string; dorar_search_url: string; dorar_result: string; shamela: { books: string; request: string; result: string }[]; hadith_jsonl: string }
}
const batch = present ? (JSON.parse(fs.readFileSync(BATCH, 'utf8')) as { batch: number; decision: number; reviewed: unknown; candidates: Candidate[] }) : null
const REVIEWED = path.join(ROOT, 'relay/w1/0072-review-queue/salaf365-1.3/batch2-reviewed.json')
const REVIEW = path.join(ROOT, 'relay/w1/0072-review-queue/salaf365-1.3/review2-opus.json')
/** The list as it was before batch 2 was appended (its passes taken out), so the checks of the candidates stay true after the append. */
const inBatch = (c: { url: string; text: string }) => (batch?.candidates ?? []).some((x) => x.url === c.url && stripDiacritics(x.text) === stripDiacritics(c.text))
const before = { ...data, cards: data.cards.filter((c) => !inBatch(c)), count: data.cards.filter((c) => !inBatch(c)).length }
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))

describe('«من أقوال السلف»: the books of add166 §3 in the batch check', () => {
  it('the five books of batch 1 are unchanged, and the four of add166 §3 are added by their Shamela ids', () => {
    expect(BOOKS[8494].title).toBe('الزهد')
    expect(BOOKS[10495].title).toBe('حلية الأولياء')
    expect(BOOKS[12031].title).toBe('صفة الصفوة')
    expect(BOOKS[10906].title).toBe('سير أعلام النبلاء')
    expect(BOOKS[11363].title).toBe('لطائف المعارف')
    expect(ADD166_BOOKS).toEqual([13028, 21545, 13027, 333, 9944])
    expect(BOOKS[13028].author).toBe('عبد الله بن المبارك')
    expect(BOOKS[21545].author).toBe('وكيع بن الجراح')
    expect(BOOKS[13027].author).toBe('هناد بن السري')
    expect(BOOKS[333].author).toBe('ابن أبي شيبة')
    expect(BOOKS[9944]).toEqual(BOOKS[333])
    expect(Object.keys(BOOKS).map(Number).sort((a, b) => a - b)).toEqual([333, 8494, 9944, 10495, 10906, 11363, 12031, 13027, 13028, 21545])
  })
})

describe.skipIf(!present)('«من أقوال السلف»: batch 2 of 1.3 (decisions 33, 34, 41)', () => {
  const cands = batch?.candidates ?? []

  it('a batch of decision 33, from the books of add166 §3, «قال», on a shamela.ws page, not yet reviewed', () => {
    expect(batch!.batch).toBe(2)
    expect(batch!.decision).toBe(33)
    expect(cands.length).toBeGreaterThan(0)
    expect(cands.length).toBeLessThanOrEqual(60)
    for (const c of cands) {
      expect(ADD166_BOOKS, `${c.n}`).toContain(c.book_id)
      expect(c.book_title, `${c.n}`).toBe(BOOKS[c.book_id].title)
      expect(c.attribution, `${c.n}`).toBe('qala')
      const u = new URL(c.url)
      expect(u.host, `${c.n}`).toBe('shamela.ws')
      expect(u.pathname, `${c.n}`).toBe(`/book/${c.book_id}/${u.pathname.split('/')[3]}`)
      expect(u.hash, `${c.n}`).toMatch(/^#p\d+$/)
      // one volume for Ibn al-Mubarak and Waki', «جX - صY» for Hannad and Ibn Abi Shayba
      expect(c.vol_page, `${c.n}`).toMatch([13028, 21545].includes(c.book_id) ? /^ص\d+$/ : /^ج\d+ - ص\d+$/)
    }
    expect(new Set(cands.map((c) => c.n)).size).toBe(cands.length)
    expect(new Set(cands.map((c) => `${c.url}|${c.text}`)).size).toBe(cands.length)
  })

  it('no saying of the 26 or of batch 1 again (one text by one sayer)', () => {
    const norm = (s: string) => stripDiacritics(s).replace(/[^ء-ي]/g, '')
    const seen = new Set(before.cards.map((c) => `${c.sayer}|${norm(c.text)}`))
    if (fs.existsSync(BATCH1)) for (const c of JSON.parse(fs.readFileSync(BATCH1, 'utf8')).candidates as Candidate[]) seen.add(`${c.sayer}|${norm(c.text)}`)
    for (const c of cands) expect(seen.has(`${c.sayer}|${norm(c.text)}`), `${c.n} ${c.text}`).toBe(false)
  })

  it('every text is on its cached page, in its paragraph, letter for letter after the logged fixes', () => {
    for (const c of cands) {
      const pg = cachedPage(c.url)
      expect(pg, `${c.n}: page cached`).toBeTruthy()
      const para = stripDiacritics(pg!.paras[pg!.anchor!])
      expect(para.includes(unfixed(c)), `${c.n}: ${c.text}`).toBe(true)
      expect(c.text, `${c.n}`).not.toMatch(/[ً-ْٰ⦗⦘]/)
      if (c.number) expect(para.startsWith(`${c.number.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])} - `), `${c.n}`).toBe(true)
    }
  })

  it('every chain is by «تقريب التهذيب», each narrator quoted on his cached page, none weak', () => {
    for (const c of cands) {
      expect(c.chain.way, `${c.n}`).toBe('taqrib')
      expect(c.chain.isnad.trim(), `${c.n}`).not.toBe('')
      const ns = c.chain.narrators ?? []
      // the author's teacher at least, unless the author heard the sayer himself («سمعت»)
      if (!ns.some((r) => r.role !== 'sayer')) expect(c.chain.isnad_on_page, `${c.n}`).toMatch(/سمعت/)
      expect(ns.filter((r) => r.role === 'sayer').length, `${c.n}`).toBe(1)
      for (const r of ns) {
        expect(r.url, `${c.n} ${r.who}`).toMatch(new RegExp(`^https://shamela\\.ws/book/${TAQRIB}/\\d+#p\\d+$`))
        const tp = cachedPage(r.url)
        expect(tp, `${c.n} ${r.who}: page cached`).toBeTruthy()
        expect(stripDiacritics(tp!.paras[tp!.anchor!]), `${c.n} ${r.who}`).toBe(r.text)
        if (r.role !== 'sayer') expect(r.text, `${c.n} ${r.who}`).toMatch(/ثقة|ثقه|صدوق|الأثبات/)
        expect(r.text, `${c.n} ${r.who}`).not.toMatch(/ضعيف|متروك|مجهول|مقبول|كذاب/)
      }
    }
  })

  it('every candidate carries its marfu\' check (decisions 41, 42): the key phrase, shamela.ws in all books and the three compilations, our data, and the dorar URL', () => {
    for (const c of cands) {
      const m = c.marfu_check
      expect(m, `${c.n}`).toBeTruthy()
      expect(m.key_phrase.trim(), `${c.n}`).not.toBe('')
      expect(m.result, `${c.n}`).toBe("not found marfu'")
      expect(new URL(m.dorar_search_url).host, `${c.n}`).toBe('dorar.net')
      expect(decodeURIComponent(m.dorar_search_url.replace(/\+/g, ' ')), `${c.n}`).toContain(m.key_phrase)
      expect(m.shamela.map((x) => x.books.split(' ')[0]), `${c.n}`).toEqual(['all', '127677', '13251', '21659'])
      for (const x of m.shamela) {
        expect(x.request, `${c.n}`).toContain(m.key_phrase)
        expect(x.result.trim(), `${c.n} ${x.books}`).not.toBe('')
      }
      // only found / not found, and never a grade copied from dorar or from any page
      for (const r of [m.dorar_result, ...m.shamela.map((x) => x.result)]) expect(r, `${c.n}`).not.toMatch(/صحيح|حسن|ضعيف|موضوع/)
      expect(m.hadith_jsonl, `${c.n}`).toMatch(/^not found/)
    }
  })

  it('where al-Shithri grades a report of «المصنف», his footnote is quoted letter for letter and grades it «صحيح/حسن»', () => {
    for (const c of cands.filter((x) => x.chain.editor_note)) {
      const en = c.chain.editor_note!
      expect(c.book_id, `${c.n}`).toBe(333)
      expect(en.text, `${c.n}`).toMatch(/^\([٠-٩]+\) (إسناده )?(صحيح|حسن)/)
      expect(stripDiacritics(cachedPage(c.url)!.hamesh).includes(en.text), `${c.n}`).toBe(true)
    }
  })

  it('the full check passes for every candidate (scripts/salaf/salaf-batch.mjs)', () => {
    for (const c of cands) expect(checkCandidate(c), `${c.n} ${c.sayer}`).toEqual([])
  })

  it('appended after the list as it was before batch 2, the rotation holds (the join with the final list is checked again at append time)', () => {
    const next = appended(before, batch)
    expect(next.count).toBe(before.cards.length + cands.length)
    expect(rotationClashes(next.cards)).toEqual([])
  })

  it('the check refuses a book outside the nine, and a changed word', () => {
    const c = cands[0]
    const other = clone(c)
    other.book_id = 84
    other.url = other.url.replace(`/book/${c.book_id}/`, '/book/84/')
    expect(checkCandidate(other).join(';')).toMatch(/not one of the five or of add166/)
    const words = clone(c)
    words.text = words.text.replace(/\S+$/, 'كلمة')
    expect(checkCandidate(words).join(';')).toMatch(/letter for letter/)
  })
})

describe.skipIf(!present || !fs.existsSync(REVIEWED) || !fs.existsSync(REVIEW))('«من أقوال السلف»: batch 2 after its independent Opus review (decisions 50 and 51)', () => {
  const rb = fs.existsSync(REVIEWED) ? (JSON.parse(fs.readFileSync(REVIEWED, 'utf8')) as { reviewed: { date: string; by: string; passed: number; of: number }; candidates: Candidate[] }) : null
  const review = fs.existsSync(REVIEW) ? (JSON.parse(fs.readFileSync(REVIEW, 'utf8')) as { passed: number[]; failed: number[]; order: number[]; candidates: { n: number; verdict: string; reason: string }[] }) : null

  it('a verdict with its reason for each of the 16; the reviewed copy holds the passes alone, in the review\'s order, marked reviewed', () => {
    expect(review!.candidates.map((c) => c.n).sort()).toEqual(batch!.candidates.map((c) => c.n).sort())
    for (const c of review!.candidates) {
      expect(['pass', 'fail'], `${c.n}`).toContain(c.verdict)
      expect(c.reason.trim(), `${c.n}`).not.toBe('')
    }
    expect([...review!.passed, ...review!.failed].sort()).toEqual(batch!.candidates.map((c) => c.n).sort())
    expect(rb!.reviewed).toMatchObject({ date: '2026-11-14', by: 'independent Opus review', passed: review!.passed.length, of: 16 })
    expect(rb!.candidates.map((c) => c.n)).toEqual(review!.order)
    expect([...review!.order].sort()).toEqual([...review!.passed].sort())
  })

  it('no text changed by the review but the edition\'s vowel on «ثَمَّ» (2016, decision 51), and every pass passes the full check', () => {
    for (const c of rb!.candidates) {
      const o = batch!.candidates.find((x) => x.n === c.n)!
      expect([unfixed(c), c.url, c.sayer, c.topic], `${c.n}`).toEqual([unfixed(o), o.url, o.sayer, o.topic])
      expect(stripDiacritics(c.text), `${c.n}`).toBe(stripDiacritics(o.text))
      expect(checkCandidate(c), `${c.n}`).toEqual([])
    }
  })

  it('the passes are the last days of the list, in the review\'s order; the failed are not in it', () => {
    const tail = data.cards.slice(data.cards.length - rb!.candidates.length)
    rb!.candidates.forEach((c, i) => expect([tail[i].url, tail[i].text], `${c.n}`).toEqual([c.url, c.text]))
    expect((tail.find((c) => c.text.includes('ثَمَّ')) as { app_diacritics?: unknown } | undefined)?.app_diacritics).toEqual([expect.objectContaining({ word: 'ثم', as: 'ثَمَّ' })])
    for (const n of review!.failed) {
      const o = batch!.candidates.find((x) => x.n === n)!
      expect(data.cards.some((c) => c.url === o.url && c.text === o.text), `${n}`).toBe(false)
    }
    expect(rotationClashes(data.cards)).toEqual([])
  })
})

// Decision 51: a narrator described with tadlis who narrates with «عن» or «أنّ» is judged by his tier in Ibn Hajar's
// «تعريف أهل التقديس» (shamela.ws/book/1186), his entry and the book's words for the tier quoted from their pages.
type Tadlis = { who: string; text: string; url: string; ref: string; tier: string; tier_text: string; tier_url: string; heard?: boolean }
describe('«من أقوال السلف»: the tiers of «تعريف أهل التقديس» (decision 51)', () => {
  const cards = data.cards as unknown as { n: number; chain?: { tadlis?: Tadlis[]; tadlis_note?: string } }[]
  it('cards 34 and 45 are withdrawn (Abu Ishaq al-Sabi\'i and Qatada, third tier, «عن» / «أنّ» with no hearing)', () => {
    for (const n of [34, 45]) expect(cards.some((c) => c.n === n), `${n}`).toBe(false)
  })
  it('card 36 carries al-Thawri and al-A\'mash, both in the second tier; card 37 says none of its men is described with tadlis', () => {
    const c36 = cards.find((c) => c.n === 36)!
    expect(c36.chain!.tadlis!.map((d) => [d.who, d.tier])).toEqual([['سفيان الثوري', 'الثانية'], ['الأعمش', 'الثانية']])
    for (const d of c36.chain!.tadlis!) expect(d.url).toMatch(new RegExp(`^https://shamela\\.ws/book/${TADLIS}/\\d+#p\\d+$`))
    expect(cards.find((c) => c.n === 37)!.chain!.tadlis_note).toContain('القرار 51')
  })
  it.skipIf(!present)('every tier entry is on its cached page letter for letter, in the tier it names, and the tier accepts «عن»', () => {
    const all = cards.flatMap((c) => c.chain?.tadlis ?? [])
    expect(all.length).toBeGreaterThan(0)
    for (const d of all) expect(tadlisErrors(d), d.who).toEqual([])
    const third = { ...all[0], tier: 'الثالثة' }
    expect(tadlisErrors(third).join(';')).toMatch(/not in tier|only with stated hearing/)
  })
})
