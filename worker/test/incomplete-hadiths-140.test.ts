// Hadiths whose text HadeethEnc has incomplete (shared/incomplete-hadiths.json; topics/legacy-1224.md §6): 6406 stops at
// the angel's offer, and the Prophet's answer (ﷺ) is in the explanation only. Never passed on; its page and the grade
// card open with the explanation. What the Worker chooses: hadith.test.ts and hadith-answers-0048.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { AnswerResponse } from '../../shared/api'
import data from '../../shared/incomplete-hadiths.json'
import { incompleteHadith } from '../../shared/incomplete-hadiths'
import { openKept, withoutIncomplete } from '../../web/src/v2/polish/ask/ask-store'
import { answerDeck, hadithDeck } from '../../web/src/v2/cards/decks'
import type { Hadith } from '../../web/src/v2/hadith/api'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const row = (id: string) =>
  ({ id, lang: 'ar', title: null, text: 'نص', intro: null, attribution: 'متفق عليه', grade: 'صحيح', explanation: 'شرح', hints: [], words: [], reference: null, class: 'sahih', tier: '1', version: 'v1', url: 'https://x.test' }) as unknown as Hadith

describe('incomplete hadiths', () => {
  it('by HadeethEnc\'s number or a passage\'s id, and no other', () => {
    expect(incompleteHadith('6406')).toBe(true)
    expect(incompleteHadith('hadith:6406')).toBe(true)
    for (const id of ['640', '64060', 'quran:64:6', 'hadith:4560']) expect(incompleteHadith(id), id).toBe(false)
    for (const x of data.ids) expect(x.why.length).toBeGreaterThan(20)
  })
  it('no cards of it, from its page or from an answer kept from before', () => {
    expect(hadithDeck({ ar: row('6406') }, 'ar')).toBeNull()
    expect(hadithDeck({ ar: row('4560') }, 'ar')).not.toBeNull()
    const quote = (id: string) => ({ id: `hadith:${id}`, kind: 'hadith', ref: 'متفق عليه', text: `نص ${id}`, url: 'https://x.test', grade: 'صحيح', hadith: { id, class: 'sahih', attribution: 'متفق عليه' } })
    const res = { quotes: [quote('6406'), quote('4560')], explanation: [] } as unknown as AnswerResponse
    const deck = JSON.stringify(answerDeck(res, 'س', 'ar', { plainExplanation: 'ش', generatedTag: 'م', badgeMT: 'آ' }))
    expect(deck).toContain('نص 4560')
    expect(deck).not.toContain('نص 6406')
  })
  it('its page has no share and no cards button and never cuts the explanation; the answer opens it', () => {
    const page = read('web/src/v2/hadith/HadithPage.tsx')
    expect(page).toContain('{pair && !incomplete && (')
    expect(page).toContain('{!weak && !incomplete && (')
    expect(page).toContain('const exCut = !incomplete && (')
    expect(read('web/src/components/Cards.tsx')).toContain('res.quotes.filter((q) => !(q.hadith && incompleteHadith(q.hadith.id))).map(')
    const box = read('web/src/v2/answer/HadithBox.tsx')
    expect(box).toContain('useState(!!q.hadith && incompleteHadith(q.hadith.id))')
    expect(box).toContain('{incompleteHadith(h.id) && <WholeExplanation id={h.id} />}')
  })
  it('the full-text sheet, which copies the text alone, is never opened on it: its one way in is the answer\'s link', () => {
    expect(read('web/src/components/Cards.tsx')).toMatch(/\{!\(q\.hadith && incompleteHadith\(q\.hadith\.id\)\) && \(\n\s*<button type="button" className="text-link" onClick=\{\(\) => onFullText\(q\)\}/)
    expect(read('web/src/components/Cards.tsx').match(/onFullText\(/g)).toHaveLength(1)
    expect(read('web/src/App.tsx').match(/setFullQuote\(/g)).toHaveLength(1)
  })
  it('an answer kept on the device opens without it and without the sentences that cite it; alone, it is asked again', () => {
    const q = (id: string) => ({ id, kind: 'hadith', ref: 'ر', text: `نص ${id}`, url: 'https://x.test' })
    const res = (quotes: unknown[], extra = {}) =>
      ({ type: 'answer', level: 'A', quotes, explanation: [{ text: 'أ', cites: ['hadith:6406'] }, { text: 'ب', cites: ['hadith:4560'] }], machineTranslated: false, fromCache: false, ...extra }) as unknown as AnswerResponse
    const both = openKept(JSON.stringify(res([q('hadith:6406'), q('hadith:4560')], { direct: { text: 'ج', cites: ['hadith:6406', 'hadith:4560'] } }))) as AnswerResponse
    expect(both.quotes.map((x) => x.id)).toEqual(['hadith:4560'])
    expect(both.explanation.map((x) => x.text)).toEqual(['ب'])
    expect(both.direct).toBeUndefined()
    expect(both.fromCache).toBe(true)
    expect(openKept(JSON.stringify(res([q('hadith:6406')])))).toBeNull()
    const other = res([q('hadith:4560')])
    expect(withoutIncomplete(other)).toBe(other)
  })
  // the day's bundle is generated (outside git): checked wherever it is there
  it.skipIf(!fs.existsSync(path.join(ROOT, 'web/public/hadith-day/ar.json')))('it is not among the day\'s hadiths the app carries', () => {
    const day = JSON.parse(read('web/public/hadith-day/ar.json')) as { items: unknown }
    for (const { id } of data.ids) expect(JSON.stringify(day.items)).not.toContain(`"${id}"`)
  })
})
