// Add-on 0072-add157 §1.3: in the readings of «اسم من أسماء الله», what is credited to al-Saʿdi, Ibn Kathir or
// al-Tabari is their own words between «», found in their tafsir of an ayah of that entry (scripts/names/add157-edits.mjs).
// Each «…» is checked against the scholar named nearest before it in its sentence: al-Saʿdi and Ibn Kathir in our data
// (quran.jsonl, tafsir-katheer.sql: outside git, the check skips without them), al-Tabari on his quran.ksu.edu.sa page
// through the link record of scripts/names/check-quote-links.mjs (data/names-links.json).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import daily from '../../data/names-daily.json'
import links from '../../data/names-links.json'
import { EDITS } from '../../scripts/names/add157-edits.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const KATHEER = path.join(ROOT, 'data/processed/tafsir-katheer.sql')
const hasData = fs.existsSync(QURAN) && fs.existsSync(KATHEER)

const fold = (s: string) =>
  s
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^ء-ي0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const holds = (text: string, quote: string) => {
  let at = 0
  for (const part of quote.split(/…|\.\.\./).map(fold).filter(Boolean)) {
    const i = text.indexOf(part, at)
    if (i < 0) return false
    at = i + part.length
  }
  return true
}

type Entry = (typeof daily.entries)[number]
const SCHOLAR = /السعدي|ابن كثير|الطبري/g
const WHO: Record<string, 'saadi' | 'katheer' | 'tabari'> = { السعدي: 'saadi', 'ابن كثير': 'katheer', الطبري: 'tabari' }
const textsOf = (e: Entry) => [e.readings.meaning, e.readings.easy, ...e.readings.deep]
/** Sentences, never cut inside a «quote». */
const sentences = (t: string) => {
  const out: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '«') depth++
    else if (t[i] === '»') depth = Math.max(0, depth - 1)
    else if (depth === 0 && '.!؟'.includes(t[i]) && /\s/.test(t[i + 1] ?? '')) {
      out.push(t.slice(from, i + 1).trim())
      from = i + 1
    }
  }
  if (t.slice(from).trim()) out.push(t.slice(from).trim())
  return out
}
/** The ayat of an entry: its ids and every ayah its readings link. */
const ayatOf = (e: Entry) =>
  new Set(
    [e.ayah, e.meaningAyah, e.tafsirOf, ...e.duas.filter((d) => d.kind === 'ayah').map((d) => d.id), ...textsOf(e).flatMap((t) => [...t.matchAll(/\|(quran:\d+:\d+)\}\}/g)].map((m) => m[1]))].filter(
      (x): x is string => !!x,
    ),
  )
/** Each «quote» of a sentence with the scholar named nearest before it. */
const quotesOf = (s: string) =>
  [...s.matchAll(/«([^»]+)»/g)].map((m) => {
    const before = [...s.slice(0, m.index).matchAll(SCHOLAR)].pop()?.[0]
    return { quote: m[1], who: before ? WHO[before] : null }
  })

const attributed = daily.entries.flatMap((e) =>
  textsOf(e)
    .flatMap(sentences)
    .filter((s) => /السعدي|ابن كثير|الطبري/.test(s))
    .map((s) => ({ e, s })),
)

describe('names readings: attributions in the scholars’ own words (add-on 0072-add157 §1.3)', () => {
  it('the edits: 174, of which 39 corrected a misattribution, each applied (the build fails otherwise)', () => {
    expect(EDITS.length).toBe(174)
    expect(EDITS.filter((e: { rule: string }) => e.rule === 'mis').length).toBe(39)
    const all = daily.entries.map((e) => textsOf(e).join(' ')).join(' ')
    for (const e of EDITS as { after: string; before: string }[]) {
      if (e.after) expect(all.includes(e.after), e.after.slice(0, 60)).toBe(true)
      expect(all.includes(e.before), e.before.slice(0, 60)).toBe(false)
    }
  })

  it('every sentence that names al-Saʿdi, Ibn Kathir or al-Tabari quotes him between «» (no paraphrase in his name)', () => {
    expect(attributed.length).toBeGreaterThan(150)
    const bare = attributed.filter(({ s }) => !quotesOf(s).some((q) => q.who)).map(({ e, s }) => `${e.n}: ${s}`)
    expect(bare).toEqual([])
    for (const a of daily.appendix) expect(/السعدي|ابن كثير|الطبري/.test(a.note)).toBe(false)
  })

  it('al-Tabari: each quote has a passing row of the link record (his quran.ksu.edu.sa page holds it)', () => {
    const rows = links.links as { url: string; quote: string; status: number; found: boolean }[]
    const tab = attributed.flatMap(({ s }) => quotesOf(s).filter((q) => q.who === 'tabari'))
    expect(tab.length).toBeGreaterThan(0)
    for (const q of tab) {
      const row = rows.find((r) => r.quote === q.quote && r.url.includes('/tafseer/tabary/'))
      expect(row && row.status === 200 && row.found, q.quote).toBe(true)
    }
  })

  it.skipIf(!hasData)('al-Saʿdi and Ibn Kathir: each quote is in his tafsir of an ayah of the entry, in our data', () => {
    const saadi = new Map<string, string>()
    for (const l of fs.readFileSync(QURAN, 'utf8').split('\n')) {
      if (!l) continue
      const r = JSON.parse(l)
      if (r.kind === 'ayah') saadi.set(r.id, fold(String(r.saadi ?? '').replace(/<[^>]+>/g, ' ')))
    }
    const katheer = new Map<string, string>()
    const sql = fs.readFileSync(KATHEER, 'utf8')
    for (const m of sql.matchAll(/\('katheer', (\d+), (\d+), '((?:[^']|'')*)'\)/g)) katheer.set(`quran:${m[1]}:${m[2]}`, fold(m[3].replace(/''/g, "'").replace(/<[^>]+>/g, ' ')))
    const missing: string[] = []
    const rows = links.links as { url: string; quote: string; status: number; found: boolean }[]
    for (const { e, s } of attributed)
      for (const q of quotesOf(s)) {
        if (q.who !== 'saadi' && q.who !== 'katheer') continue
        // Al-Saʿdi's words from his «تفسير أسماء الله الحسنى», named so in the sentence (المانع's reading, add-on
        // 0072-add158 §1.4): on its shamela.ws page, through the link record.
        if (q.who === 'saadi' && s.includes('«تفسير أسماء الله الحسنى»')) {
          if (q.quote === 'تفسير أسماء الله الحسنى') continue
          const row = rows.find((r) => r.quote === q.quote && r.url.startsWith('https://shamela.ws/book/10090/'))
          if (!(row && row.status === 200 && row.found)) missing.push(`${e.n} saadi (book): «${q.quote}»`)
          continue
        }
        const src = q.who === 'saadi' ? saadi : katheer
        if (![...ayatOf(e)].some((a) => holds(src.get(a) ?? '', q.quote))) missing.push(`${e.n} ${q.who}: «${q.quote}»`)
      }
    expect(missing).toEqual([])
  })
})
