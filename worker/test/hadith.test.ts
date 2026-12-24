// The HadeethEnc routes (worker/src/hadith.ts, reply 0032 B) on an in-memory D1 built from migration 0008.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import dayConfig from '../src/config/hadith-day.json'
import { dayEligible, dayIndex, daySeq, daySeqIn, handleHadith, hadithUrl } from '../src/hadith'
import type { Env } from '../src/index'
import { SqliteD1 } from './d1-sqlite'
import { hadithLines } from './hadith-data'

const MIGRATION = path.resolve(import.meta.dirname, '../migrations/0008_hadiths.sql')
const N = (dayConfig as { tier1_ar: number }).tier1_ar
const ROOT = path.resolve(import.meta.dirname, '../..')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
const TREE = path.join(ROOT, 'data/raw/hadeethenc/categories-list-ar.json')
// HadeethEnc categories used below (data/raw/hadeethenc/categories-list-ar.json): 301 «أذكار الصباح والمساء» < 268 <
// root 5 «الفضائل والآداب»; 59 «الإيمان بالله عز وجل» < root 3 «العقيدة»; 564 «البيوع المحرمة» < 140 < 122 < root 4
// «الفقه وأصوله»; 39 «فضل العناية بالقرآن» < 12 < root 1 «القرآن الكريم وعلومه».
const ROOT5 = '301'
const ROOT3 = '59'
const FIQH = '564'
const QURAN_ONLY = '39'

type R = { id: string; lang: string; text: string; grade: string; attribution: string; cls: string; tier: string; seq?: number | null; cats?: string[]; hints?: string[] }

function envWith(rows: R[]) {
  const db = new DatabaseSync(':memory:')
  db.exec(fs.readFileSync(MIGRATION, 'utf8'))
  const ins = db.prepare(
    'INSERT INTO hadiths (id, lang, title, text, intro, attribution, grade, explanation, hints, words_meanings, reference, categories, class, tier, version, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  const cat = db.prepare('INSERT OR REPLACE INTO hadith_categories (category, id, tier) VALUES (?, ?, ?)')
  for (const r of rows) {
    ins.run(r.id, r.lang, 't', r.text, null, r.attribution, r.grade, 'شرح', JSON.stringify(r.hints ?? []), JSON.stringify([{ word: 'ك', meaning: 'م' }]), 'مرجع', JSON.stringify(r.cats ?? []), r.cls, r.tier, 'v1', r.seq ?? null)
    if (r.lang === 'ar') for (const c of r.cats ?? []) cat.run(c, r.id, r.tier)
  }
  return { DB: new SqliteD1(db) } as unknown as Env
}
const get = async (env: Env, p: string) => {
  const url = new URL(`https://x.test${p}`)
  const res = (await handleHadith(new Request(url), env, url))!
  return { status: res.status, body: (await res.json()) as any, cache: res.headers.get('cache-control') }
}

const ROWS: R[] = [
  { id: '100', lang: 'ar', text: 'نص عربي', grade: 'صحيح', attribution: 'متفق عليه', cls: 'sahih', tier: '1', seq: daySeq(), cats: ['301'], hints: ['فائدة'] },
  { id: '100', lang: 'en', text: 'English text', grade: 'Authentic', attribution: 'Agreed upon', cls: 'sahih', tier: '1', cats: ['301'] },
  { id: '200', lang: 'ar', text: 'نص ثان', grade: 'صحيح', attribution: 'رواه أبو داود', cls: 'sahih', tier: '2', cats: ['301'] },
  { id: '300', lang: 'ar', text: 'نص ضعيف', grade: 'ضعيف', attribution: 'رواه الترمذي', cls: 'weak', tier: 'X', cats: ['301'] },
  { id: '400', lang: 'ar', text: 'نص حسن', grade: 'حسن', attribution: 'رواه أحمد', cls: 'hasan', tier: '3', cats: ['301'] },
]

describe('GET /api/hadith/:id', () => {
  it('the Arabic row as stored, and the language row outside Arabic', async () => {
    const env = envWith(ROWS)
    const ar = await get(env, '/api/hadith/100?lang=ar')
    expect(ar.status).toBe(200)
    expect(ar.body.ar).toMatchObject({ id: '100', text: 'نص عربي', grade: 'صحيح', attribution: 'متفق عليه', class: 'sahih', tier: '1', hints: ['فائدة'], url: hadithUrl('100', 'ar') })
    expect(ar.body.ar.words).toEqual([{ word: 'ك', meaning: 'م' }])
    expect(ar.body.tr).toBeUndefined()
    const en = await get(env, '/api/hadith/100?lang=en')
    expect(en.body.tr).toMatchObject({ lang: 'en', text: 'English text', grade: 'Authentic' })
    // No translation in that language: the Arabic alone.
    expect((await get(env, '/api/hadith/100?lang=fr')).body.tr).toBeUndefined()
  })
  it('the weak keep their class (shown with the badge, never as an answer)', async () => {
    expect((await get(envWith(ROWS), '/api/hadith/300')).body.ar).toMatchObject({ class: 'weak', grade: 'ضعيف' })
  })
  it('unknown or malformed ids are not found', async () => {
    const env = envWith(ROWS)
    for (const p of ['/api/hadith/999', '/api/hadith/abc', '/api/hadith/1%27', '/api/hadith/12345678']) expect((await get(env, p)).status).toBe(404)
  })
})

describe('GET /api/today', () => {
  it('the tier-1 hadith whose seq is the Riyadh day index modulo N, cached briefly', async () => {
    const ar = await get(envWith(ROWS), '/api/today?lang=ar')
    expect(ar.body.hadith.ar.id).toBe('100')
    // outside Arabic, the day's seq among the language's own (add-on 0072-add177 §2): here English's is given to 100
    const en = daySeqIn('en')!
    const rows = ROWS.map((x) => (x.id === '100' && x.lang === 'ar' ? { ...x, seq: en } : x))
    const r = await get(envWith(rows), '/api/today?lang=en')
    expect(r.body.hadith.ar.id).toBe('100')
    expect(r.body.hadith.tr.text).toBe('English text')
    expect(r.body.day).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(r.cache).toMatch(/max-age=600/)
  })
  it('no tier-1 row for the day: null, never a lower tier', async () => {
    const rows = ROWS.map((x) => ({ ...x, seq: null }))
    expect((await get(envWith(rows), '/api/today')).body.hadith).toBeNull()
  })
  it('only a grade of exactly «صحيح» (reply 0031-add14 §2): a qualified or partial grade gives no hadith', async () => {
    for (const grade of ['صحيح دون قوله: (ولم يستدر)', 'صحيحان', 'حسن صحيح', 'صحيح وحديث جابر حسن']) {
      const rows = ROWS.map((x) => (x.id === '100' && x.lang === 'ar' ? { ...x, grade } : x))
      expect((await get(envWith(rows), '/api/today')).body.hadith, grade).toBeNull()
    }
  })
  it('never a mawquf report, once the column exists (migration 0009); absent column = not mawquf', async () => {
    const env = envWith(ROWS)
    const db = (env.DB as unknown as { db: DatabaseSync }).db
    db.exec('ALTER TABLE hadiths ADD COLUMN mawquf INTEGER')
    expect((await get(env, '/api/today')).body.hadith.ar.mawquf).toBe(false)
    db.exec("UPDATE hadiths SET mawquf = 1 WHERE id = '100'")
    expect((await get(env, '/api/today')).body.hadith).toBeNull()
    expect((await get(env, '/api/hadith/100')).body.ar.mawquf).toBe(true)
    // …nor among «أحاديث صحيحة في الموضوع نفسه».
    expect((await get(env, '/api/hadith/300/same-topic')).body.items.map((x: { id: string }) => x.id)).toEqual(['200'])
  })
  it('only chapters that suit every reader (reply 0031-add16 §1): a fiqh-only hadith gives no hadith of the day', async () => {
    // The «تلقي الركبان» sale hadith (HadeethEnc 5847) is filed under 564 alone.
    const rows = ROWS.map((x) => (x.id === '100' && x.lang === 'ar' ? { ...x, cats: [FIQH] } : x))
    expect((await get(envWith(rows), '/api/today')).body.hadith).toBeNull()
    const quranOnly = ROWS.map((x) => (x.id === '100' && x.lang === 'ar' ? { ...x, cats: [QURAN_ONLY] } : x))
    expect((await get(envWith(quranOnly), '/api/today')).body.hadith).toBeNull()
    // One category under root 3 or 5 is enough, whatever the others are.
    const mixed = ROWS.map((x) => (x.id === '100' && x.lang === 'ar' ? { ...x, cats: [FIQH, ROOT3] } : x))
    expect((await get(envWith(mixed), '/api/today')).body.hadith.ar.id).toBe('100')
  })
  it('the day index follows Riyadh: 21:00 UTC is already the next day', () => {
    const before = Date.parse('2026-10-13T20:59:00Z')
    expect(dayIndex(before + 60_000 * 2)).toBe(dayIndex(before) + 1)
  })
})

describe('GET /api/hadith/:id/same-topic', () => {
  it('sahih only (tiers 1-2, class sahih), not the hadith itself, not the weak or the hasan', async () => {
    const r = await get(envWith(ROWS), '/api/hadith/300/same-topic')
    expect(r.body.items.map((x: { id: string }) => x.id).sort()).toEqual(['100', '200'])
    expect(r.body.items[0]).toHaveProperty('grade')
  })
  it('never a hadith whose text HadeethEnc has incomplete (shared/incomplete-hadiths.json), nor as the day\'s', async () => {
    const rows = ROWS.map((x) => (x.id === '100' ? { ...x, id: '6406' } : x))
    expect((await get(envWith(rows), '/api/hadith/300/same-topic')).body.items.map((x: { id: string }) => x.id)).toEqual(['200'])
    expect((await get(envWith(rows), '/api/today')).body.hadith).toBeNull()
    // its own page still has it, as stored
    expect((await get(envWith(rows), '/api/hadith/6406')).body.ar.text).toBe('نص عربي')
  })
  it('no category: nothing', async () => {
    const rows = ROWS.map((x) => ({ ...x, cats: [] }))
    expect((await get(envWith(rows), '/api/hadith/300/same-topic')).body.items).toEqual([])
  })
})

describe('the hadith of the day: chapters that suit every reader (reply 0031-add16 §1)', () => {
  const row = (categories: string[], over: Partial<{ tier: string; grade: string; mawquf: number }> = {}) => ({
    tier: '1',
    grade: 'صحيح',
    mawquf: 0,
    categories: JSON.stringify(categories),
    ...over,
  })
  it('root 5 or root 3 is accepted; fiqh-only, root-1-only and no category are refused', () => {
    expect(dayEligible(row([ROOT5]))).toBe(true)
    expect(dayEligible(row([ROOT3]))).toBe(true)
    expect(dayEligible(row([FIQH]))).toBe(false)
    expect(dayEligible(row([QURAN_ONLY]))).toBe(false)
    expect(dayEligible(row([QURAN_ONLY, FIQH]))).toBe(false)
    expect(dayEligible(row([FIQH, ROOT5]))).toBe(true)
    expect(dayEligible(row([]))).toBe(false)
    expect(dayEligible({ ...row([]), categories: null })).toBe(false)
  })
  it('the earlier conditions still hold under root 3 or 5', () => {
    expect(dayEligible(row([ROOT5], { tier: '2' }))).toBe(false)
    expect(dayEligible(row([ROOT5], { grade: 'حسن صحيح' }))).toBe(false)
    expect(dayEligible(row([ROOT5], { mawquf: 1 }))).toBe(false)
  })
  it('the config lists the accepted roots and the counts that add up', () => {
    const c = dayConfig as { tier1_ar: number; roots: { accepted: Record<string, string> }; counts: Record<string, number>; categories: string[] }
    expect(c.roots.accepted).toEqual({ 3: 'العقيدة', 5: 'الفضائل والآداب' })
    expect(c.counts.accepted).toBe(c.tier1_ar)
    expect(c.counts.accepted + c.counts.excluded + c.counts.neither).toBe(c.counts.base)
    expect(c.categories).toEqual(expect.arrayContaining(['3', '5', ROOT5, ROOT3]))
    expect(c.categories).not.toContain(FIQH)
    expect(c.categories).not.toContain(QURAN_ONLY)
  })
  it.skipIf(!fs.existsSync(TREE))('the accepted categories are exactly those under root 3 or 5 in the saved tree', () => {
    const tree = JSON.parse(fs.readFileSync(TREE, 'utf8')) as { id: string; parent_id: string | null }[]
    const parent = new Map(tree.map((x) => [String(x.id), x.parent_id == null ? null : String(x.parent_id)]))
    const rootOf = (id: string) => {
      let x = id
      while (parent.get(x) != null) x = parent.get(x)!
      return x
    }
    const want = tree.map((x) => String(x.id)).filter((id) => ['3', '5'].includes(rootOf(id)))
    expect([...(dayConfig as { categories: string[] }).categories].sort()).toEqual(want.sort())
  })
  it.skipIf(!fs.existsSync(HADITH))('the «تلقي الركبان» hadith (5847) is refused; the list size is the rule applied to the data', () => {
    const ar = new Map<string, { id: string; tier: string; grade: string; mawquf?: boolean; categories: string[]; title: string }>()
    for (const l of hadithLines('ar')) {
      const r = JSON.parse(l)
      if (r.lang === 'ar') ar.set(r.id, r)
    }
    const asRow = (r: { tier: string; grade: string; mawquf?: boolean; categories: string[] }) => ({ tier: r.tier, grade: r.grade, mawquf: r.mawquf ? 1 : 0, categories: JSON.stringify(r.categories) })
    const h = ar.get('5847')!
    expect(h.title).toContain('تتلقى الركبان')
    expect(h.categories.map(String)).toEqual([FIQH])
    expect(dayEligible(asRow(h))).toBe(false)
    expect([...ar.values()].filter((r) => dayEligible(asRow(r))).length).toBe(N)
  })
})

describe('GET /api/today/days (reply 0046: the widgets)', () => {
  it('the same hadith of the day for each day, Arabic only, at most 60 days', async () => {
    const D = 86_400_000
    const rows: R[] = [0, 1, 2].map((k) => ({ id: String(500 + k), lang: 'ar', text: `نص ${k}`, grade: 'صحيح', attribution: 'متفق عليه', cls: 'sahih', tier: '1', seq: daySeq(Date.now() + k * D), cats: [ROOT3] }))
    const r = await get(envWith(rows), '/api/today/days?n=3')
    expect(r.status).toBe(200)
    expect(r.body.days.map((d: { hadith: { id: string } | null }) => d.hadith?.id)).toEqual(['500', '501', '502'])
    expect(r.body.days[0].hadith).toEqual({ id: '500', text: 'نص 0', grade: 'صحيح', attribution: 'متفق عليه' })
    expect(r.body.days[0].day).toBe(r.body.from)
    // The same choice as /api/today for today.
    expect((await get(envWith(rows), '/api/today')).body.hadith.ar.id).toBe('500')
    // A day without an eligible row is null, and n is capped.
    expect((await get(envWith(rows), '/api/today/days?n=4')).body.days[3].hadith).toBeNull()
    expect((await get(envWith(rows), '/api/today/days?n=500')).body.days).toHaveLength(60)
  })
})

describe('the day never a hadith longer than one post of cards (add-on 0072-add115 §1)', () => {
  const cfg = dayConfig as { tier1_ar: number; max_chars: number; long_seq: number[]; exclude_seq?: number[] }
  // The seqs that never take a day: the long ones, and those not of the two Sahihs' wording (add-on 0072-add155 §4.1,
  // test/hadith-day-exclude-0072.test.ts).
  const skip = [...cfg.long_seq, ...(cfg.exclude_seq ?? [])]
  const at = (index: number) => index * 86_400_000 + 6 * 3_600_000 // that day's index, morning in Riyadh
  it('a day keeps its own seq; a long hadith’s day goes to the next that fits half the cycle on', () => {
    const free = [...Array(N).keys()].find((k) => !skip.includes(k))!
    expect(dayIndex(at(free + 20 * N))).toBe(free + 20 * N)
    expect(daySeq(at(free + 20 * N))).toBe(free)
    for (const l of skip) {
      let want = (l + Math.floor(N / 2)) % N
      while (skip.includes(want)) want = (want + 1) % N
      expect(daySeq(at(l + 20 * N))).toBe(want)
    }
  })
  it('over a whole cycle: no long or excluded seq, and never the same hadith two days running', () => {
    const seqs = [...Array(N).keys()].map((k) => daySeq(at(20 * N + k)))
    expect(seqs.filter((x) => skip.includes(x))).toEqual([])
    for (let k = 1; k < seqs.length; k++) expect(seqs[k]).not.toBe(seqs[k - 1])
    expect(new Set(seqs).size).toBe(N - skip.length)
  })
  it.skipIf(!fs.existsSync(HADITH))('the long seqs are the day hadiths over max_chars, numbered as the loader numbers them', () => {
    const cats = new Set((dayConfig as { categories: string[] }).categories.map(String))
    const day: { id: string; hadeeth: string }[] = []
    for (const line of hadithLines('ar')) {
      if (!line.trim()) continue
      const r = JSON.parse(line) as { id: string; lang: string; tier: string; grade?: string; mawquf?: boolean; categories?: (string | number)[]; hadeeth: string }
      if (r.lang !== 'ar' || String(r.tier) !== '1' || (r.grade ?? '').trim() !== 'صحيح' || r.mawquf || !(r.categories ?? []).some((c) => cats.has(String(c)))) continue
      day.push(r)
    }
    day.sort((a, b) => Number(a.id) - Number(b.id))
    expect(day).toHaveLength(N)
    expect(day.flatMap((r, i) => (r.hadeeth.length > cfg.max_chars ? [i] : []))).toEqual(cfg.long_seq)
  })
})
