// Add-on 0072-add157 §5 (Talal: «كل شيء صحيح إثباته، له رابط، وتفسير وتوضيح»): the daily cards by one standard.
// - Every link of the ayah of the day, the hadith of the day and «من أقوال السلف» (with the new cards' chain proofs and
//   explanations) opens (HTTP 200) and its page holds the card's text: data/daily-links.json, written by
//   scripts/daily/daily-links.mjs; «اسم من أسماء الله»'s links are checked and reported (names-157 rewrites its readings).
// - The six salaf sayings whose chains were not established are replaced, same topic and same day: the count stays 26,
//   each new one with its chain and every narrator's grade quoted from «تقريب التهذيب».
// - No weak hadith in any daily card (CLAUDE.md §3.10).
// - data/daily-audit.json (scripts/daily/daily-audit.mjs): what each card has and misses; no gap may grow.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { dailyLinks, fold, needleOf } from '../../scripts/daily/daily-links.mjs'
import salaf from '../../data/salaf-daily.json'
import { SALAF_CARDS, salafExplainPath, salafExplainQuote, salafProofUrl } from '../../web/src/v2/daily/salaf/salaf-model'
import { hadithLines } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const links = read('data/daily-links.json') as { checked_at: string; results: Record<string, { status: number; needles: Record<string, boolean> }> }
const audit = read('data/daily-audit.json') as { checked_links_at: string; kinds: Record<string, { items: number; complete: number; missing: Record<string, number>; gaps: { key: string; missing: string[] }[] }> }
type Item = { kind: string; key: string; url: string; needle: string; missing?: string }
// the item list reads data/processed (outside git): without it the link and grade checks are skipped, the audit's are not
const HAVE = fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl')) && fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
const items = (HAVE ? dailyLinks() : []) as Item[]
const pass = (it: Item) => links.results[it.url]?.status === 200 && links.results[it.url].needles[it.needle] === true
const hadith = new Map(
  (HAVE ? hadithLines('ar') : [])
    .filter((l) => l.includes('"lang":"ar"'))
    .map((l) => JSON.parse(l))
    .map((r) => [String(r.id), r]),
)

describe('the matching', () => {
  it('folds the marks, the alef forms, ya and ta marbuta, and the punctuation', () => {
    expect(fold('<p>قَالَ: «إِنَّ دُعَاءَ الأَخِ لِأَخِيهِ»</p>')).toBe('قال ان دعاء الاخ لاخيه')
    expect(needleOf('وخذ في صحتك لمرضك، وفى حياتك لموتك.', 7)).toBe(needleOf('وخذ في صحتك لمرضك وفي حياتك لموتك', 7))
  })
})

describe.runIf(HAVE)('every daily link opens and its page holds the text the card shows (0072-add157 §5.2)', () => {
  it('the list: the 67 ayat, the hadith pool of the day, the 49 sayings with their proofs, the names', () => {
    const n = (k: string) => items.filter((x) => x.kind === k).length
    expect(n('ayah-of-day')).toBe(read('data/daily-ayat.json').ayat.length)
    expect(n('hadith-of-day')).toBeGreaterThan(1000)
    expect(n('salaf')).toBe(49)
    expect(n('salaf-chain')).toBeGreaterThanOrEqual(30)
    expect(items.filter((x) => x.missing)).toEqual([])
  })
  for (const kind of ['ayah-of-day', 'hadith-of-day', 'salaf', 'salaf-chain', 'salaf-explain']) {
    it(`${kind}: HTTP 200 and the text on the page, every one`, () => {
      const bad = items.filter((x) => x.kind === kind && !pass(x)).map((x) => `${x.key} ${x.url} ${links.results[x.url]?.status ?? 'unchecked'}`)
      expect(bad).toEqual([])
    })
  }
  it('the names’ links: every one that fails is listed in the audit for names-157 and the coordinator', () => {
    const failing = new Set(items.filter((x) => x.kind.startsWith('name-') && !pass(x)).map((x) => x.key.split(' ')[0]))
    const listed = new Set(audit.kinds.name.gaps.filter((g) => g.missing.includes('link')).map((g) => g.key.split(' ')[0]))
    expect([...failing].sort()).toEqual([...listed].sort())
  })
  it('the audit was made from this link check', () => {
    expect(audit.checked_links_at).toBe(links.checked_at)
  })
})

describe('«من أقوال السلف»: the six replaced, the count unchanged (0072-add157 §5.1)', () => {
  const replaced = (salaf as unknown as { replaced: { n: number; day: number; topic: string; replaced_by: number; attribution: string }[] }).replaced
  it('49 cards, none «يُروى… ولا يثبت»; each of the six old ones kept aside with its replacement on its day and topic, or with the replacement\'s withdrawal (decision 51)', () => {
    expect(SALAF_CARDS).toHaveLength(49)
    expect(salaf.count).toBe(49)
    expect(SALAF_CARDS.filter((c) => c.attribution !== 'qala')).toEqual([])
    expect(replaced).toHaveLength(6)
    for (const r of replaced) {
      expect(r.attribution).toBe('yurwa')
      // card 34 (Ibn Mas'ud) was withdrawn by decision 51 (Abu Ishaq al-Sabi'i, third tier, «عن»): the old saying stays
      // aside, and its day passed to the cards after it
      const w = (r as { replacement_withdrawn?: { n: number; decision: number; why: string } }).replacement_withdrawn
      if (w) {
        expect([w.n, w.decision], `${r.n}`).toEqual([r.replaced_by, 51])
        expect(SALAF_CARDS.some((x) => x.n === r.replaced_by)).toBe(false)
        continue
      }
      const c = SALAF_CARDS.find((x) => x.n === r.replaced_by)!
      // the days after a withdrawn card moved up one, the order kept
      const shift = replaced.filter((x) => (x as { replacement_withdrawn?: unknown }).replacement_withdrawn && x.day < r.day).length
      expect([c.day, c.topic], `${r.n} → ${r.replaced_by}`).toEqual([r.day - shift, r.topic])
    }
    expect(replaced.filter((r) => (r as { replacement_withdrawn?: unknown }).replacement_withdrawn).map((r) => r.replaced_by)).toEqual([34])
  })
  it('each new card: its chain as the page gives it, every narrator’s grade quoted from «تقريب التهذيب», or the author’s own grading', () => {
    for (const r of replaced.filter((x) => !(x as { replacement_withdrawn?: unknown }).replacement_withdrawn)) {
      const c = SALAF_CARDS.find((x) => x.n === r.replaced_by)!
      expect(c.chain, `${c.n}`).toBeTruthy()
      const ch = c.chain!
      expect(ch.isnad.length, `${c.n}`).toBeGreaterThan(10)
      if (ch.narrators) {
        expect(ch.narrators.length, `${c.n}`).toBeGreaterThanOrEqual(4)
        for (const p of ch.narrators) {
          expect(p.book).toBe('تقريب التهذيب لابن حجر')
          expect(p.text, `${c.n} ${p.who}`).toMatch(/ثقة|صدوق|لا بأس به|صحابي/)
          expect(p.url).toMatch(/^https:\/\/shamela\.ws\/book\/8609\/\d+$/)
        }
      } else expect(ch.grade?.text, `${c.n}`).toContain('صحيح')
    }
  })
  it('the card links a proof only inside the fixed sources, and opens its explanation in the app or quotes it', () => {
    for (const c of SALAF_CARDS) {
      const p = salafProofUrl(c)
      if (p) expect(p).toMatch(/^https:\/\/(hadeethenc\.com\/ar\/browse\/hadith\/\d+|shamela\.ws\/book\/(8494|10495|12031|10906|11363)\/)/)
    }
    expect(salafProofUrl(SALAF_CARDS.find((c) => c.n === 35)!)).toBe('https://hadeethenc.com/ar/browse/hadith/4704')
    expect(salafExplainPath(SALAF_CARDS.find((c) => c.n === 35)!)).toBe('/hadith/4704')
    expect(salafExplainPath(SALAF_CARDS.find((c) => c.n === 37)!)).toBe('/quran/73/8')
    expect(salafExplainQuote(SALAF_CARDS.find((c) => c.n === 25)!)?.by).toBe('ابن رجب')
  })
})

describe.runIf(HAVE)('no weak hadith in any daily card (CLAUDE.md §3.10)', () => {
  const WEAK = /ضعيف|موضوع|منكر|لا أصل|باطل/
  it('the hadith of the day: «صحيح» exactly, every one', () => {
    for (const it of items.filter((x) => x.kind === 'hadith-of-day')) expect(hadith.get(it.key)?.grade, it.key).toBe('صحيح')
  })
  it('the salaf explanations and the names’ hadiths and duas: no weak or fabricated grade', () => {
    for (const it of items.filter((x) => (x.kind === 'salaf-explain' || x.kind.startsWith('name-')) && x.url.includes('hadeethenc.com'))) {
      const id = it.url.split('/').pop()!
      const g = String(hadith.get(id)?.grade ?? '')
      expect(g, `${it.kind} ${it.key}`).not.toBe('')
      expect(g, `${it.kind} ${it.key}`).not.toMatch(WEAK)
    }
  })
})

describe('the audit of every daily card (0072-add157 §5.3)', () => {
  it('the ayah of the day: complete (source, link, al-Muyassar and al-Saʿdi, a human meaning in every built language)', () => {
    const k = audit.kinds['ayah-of-day']
    expect(k.complete).toBe(k.items)
  })
  it('the hadith of the day: HadeethEnc’s source, grade and explanation and a passing link for all; the reference with its number for all but six', () => {
    const k = audit.kinds['hadith-of-day']
    for (const f of ['source', 'link', 'grade', 'explain']) expect(k.missing[f], f).toBe(0)
    // six whose HadeethEnc reference names the book without a number («صحيح البخاري»): we do not add a number the
    // source does not give (0072-add155); listed for HadeethEnc's next version
    expect(k.gaps.map((g) => g.key).sort()).toEqual(['5501', '65029', '65066', '65070', '65072', '65078'])
  })
  it('«اسم من أسماء الله»: every link passes; three entries with no ayah or hadith of their own are listed for names-157', () => {
    const k = audit.kinds.name
    expect(k.missing.link).toBe(0)
    expect(k.gaps.map((g) => g.key)).toEqual(['83 الجواد', '93 المعطي', '94 المنان'])
  })
  it('«من أقوال السلف»: source, page, link and chain for all; explanations and translations: no gap grows', () => {
    const k = audit.kinds.salaf
    expect(k.items).toBe(49)
    for (const f of ['source', 'ref', 'link', 'grade']) expect(k.missing[f], f).toBe(0)
    // 8 of 26 carry an explanation from our sources today (Ibn Rajab on the page, the sayer's own words, the ayah or
    // HadeethEnc's hadith the saying points to); the rest wait for a source Talal approves
    expect(k.missing.explain).toBeLessThanOrEqual(41) // the first 26 and the 12 of batch 1 less 34 and 45 (decision 51), and the 13 of batch 2 (decisions 50, 51), which carry no explanation yet
    // the card is Arabic only (0072-add4 §5 أ) until §7's translation pipeline
    expect(k.missing.translation).toBeLessThanOrEqual(49)
  })
})
