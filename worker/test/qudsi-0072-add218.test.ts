// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218; decision 231): the daily rotation and the numbering of both
// cards (worker/src/qudsi.ts qudsiNumber, worker/src/hadith.ts dayPos), the route on an in-memory D1 built from the
// migrations, the committed list (data/qudsi-1.3.json) and its rule on full texts (CLAUDE.md §7), the card's place in
// «يومك», and its interface lines in the 32 languages.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import cfg from '../src/config/qudsi-day.json'
import dayConfig from '../src/config/hadith-day.json'
import { dayIndex, dayPos, daySeq, daySeqsAr, daySeqsIn } from '../src/hadith'
import type { Env } from '../src/index'
import { handleQudsi, QUDSI_M, qudsiDay, qudsiNumber } from '../src/qudsi'
import { SqliteD1 } from './d1-sqlite'
import { CARD_IDS, defaultLayout, normalizeLayout } from '../../web/src/v2/home/yourday/model'
import { QUDSI } from '../../web/src/v2/home/qudsi/strings-qudsi'
import { LANG_REGISTRY } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const DAY = 86_400_000
const EPOCH = Date.parse(`${cfg.epoch}T12:00:00+03:00`)
const at = (d: number) => EPOCH + d * DAY
const list = JSON.parse(read('data/qudsi-1.3.json')) as { m: number; rows: { n: number; grade: string; takhrij: string; url: string; hadeethenc: { id: string; how: string } | null }[] }

describe('the qudsi card: the day and its number', () => {
  it('Arabic: 1 on the epoch, one a day in the book’s order, back to 1 after M', () => {
    expect(QUDSI_M).toBe(list.m)
    expect(qudsiNumber('ar', at(0))).toBe(1)
    expect(qudsiNumber('ar', at(1))).toBe(2)
    expect(qudsiNumber('ar', at(QUDSI_M - 1))).toBe(QUDSI_M)
    expect(qudsiNumber('ar', at(QUDSI_M))).toBe(1)
    expect(qudsiNumber('ar', at(-1))).toBe(QUDSI_M)
    // every number once in a cycle of M days
    const seen = new Set(Array.from({ length: QUDSI_M }, (_, k) => qudsiNumber('ar', at(500 + k))))
    expect(seen.size).toBe(QUDSI_M)
  })
  it('the day turns at midnight in Riyadh, the same for everyone', () => {
    const before = Date.parse(`${cfg.epoch}T23:59:00+03:00`)
    const after = Date.parse(`${cfg.epoch}T00:01:00+03:00`) + DAY
    expect(qudsiDay(before)).toBe(0)
    expect(qudsiDay(after)).toBe(1)
    expect(qudsiNumber('ar', after)).toBe(2)
  })
  it('another language: its own numbers in order, the cycle repeating; the number shown is the book’s', () => {
    const langs = { xx: [3, 7, 40] }
    expect([0, 1, 2, 3, 4].map((d) => qudsiNumber('xx', at(d), 164, langs))).toEqual([3, 7, 40, 3, 7])
    expect(qudsiNumber('yy', at(0), 164, langs)).toBeNull()
    expect(qudsiNumber('ar', at(0), 0)).toBeNull()
  })
  it('the config: each language lists only matched hadiths of the book, in order, none twice', () => {
    const matched = new Set(list.rows.filter((r) => r.hadeethenc).map((r) => r.n))
    for (const [lang, ns] of Object.entries(cfg.langs as Record<string, number[]>)) {
      expect([...ns].sort((a, b) => a - b), lang).toEqual(ns)
      expect(new Set(ns).size, lang).toBe(ns.length)
      for (const n of ns) expect(matched.has(n), `${lang} ${n}`).toBe(true)
      expect((cfg.human as Record<string, number>)[lang], lang).toBeLessThanOrEqual(ns.length)
    }
  })
})

describe('«حديث اليوم»: N من M2 in its own set', () => {
  const n = (dayConfig as { tier1_ar: number }).tier1_ar
  it('Arabic: its place among the seqs that take a day, of their count', () => {
    const seqs = daySeqsAr(n)
    expect(seqs.length).toBeLessThan(n)
    for (let d = 0; d < 40; d++) {
      const t = at(d)
      const p = dayPos('ar', t)!
      expect(p.m).toBe(seqs.length)
      expect(p.n).toBeGreaterThanOrEqual(1)
      expect(p.n).toBeLessThanOrEqual(p.m)
      expect(seqs[p.n - 1]).toBe(daySeq(t, n))
    }
  })
  it('another language: the day’s place in the language’s own list, of its length', () => {
    for (const lang of ['en', 'ur', 'ms']) {
      const own = daySeqsIn(lang)
      if (!own.length) continue
      const p = dayPos(lang, at(3))!
      expect(p).toEqual({ n: (dayIndex(at(3)) % own.length) + 1, m: own.length })
    }
  })
})

// ---- the route ----
function envWith(qudsi: { n: number; he_id: string | null; text?: string }[], hadiths: { id: string; lang: string; text: string; explanation?: string }[]) {
  const db = new DatabaseSync(':memory:')
  db.exec(read('worker/migrations/0008_hadiths.sql'))
  db.exec(read('worker/migrations/0022_qudsi.sql'))
  const q = db.prepare('INSERT INTO qudsi (n, text, grade, takhrij, more, page_id, page_num, url, he_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (const r of qudsi) q.run(r.n, r.text ?? `نص ${r.n}`, 'صحيح', '(خ، م)', r.n === 2 ? JSON.stringify([{ text: 'وفي رواية', takhrij: '(م)', grade: 'صحيح' }]) : null, 4, 7, 'https://shamela.ws/book/9230/4', r.he_id)
  const h = db.prepare(
    'INSERT INTO hadiths (id, lang, title, text, intro, attribution, grade, explanation, hints, words_meanings, reference, categories, class, tier, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  for (const r of hadiths) h.run(r.id, r.lang, 't', r.text, null, 'متفق عليه', 'صحيح', r.explanation ?? null, '[]', '[]', null, '[]', 'sahih', '1', 'v1')
  return { DB: new SqliteD1(db) } as unknown as Env
}
const get = async (env: Env, p: string) => {
  const url = new URL(`https://x.test${p}`)
  const res = (await handleQudsi(new Request(url), env, url))!
  return { status: res.status, body: (await res.json()) as any, cache: res.headers.get('cache-control') }
}

describe('GET /api/qudsi/today', () => {
  const today = qudsiNumber('ar')!
  it('Arabic: the book’s row as stored, its number of M, and HadeethEnc’s Arabic row where matched', async () => {
    const env = envWith([{ n: today, he_id: '9', text: 'نص الكتاب كما هو' }], [{ id: '9', lang: 'ar', text: 'نص الموسوعة', explanation: 'شرح' }])
    const r = await get(env, '/api/qudsi/today?lang=ar')
    expect(r.status).toBe(200)
    expect(r.cache).toMatch(/max-age/)
    // the takhrij in words by the key, and no Shamela link nor page (add-on 0072-add225 §1)
    expect(r.body).toMatchObject({ m: QUDSI_M, n: today, item: { n: today, text: 'نص الكتاب كما هو', grade: 'صحيح', takhrij: 'متفق عليه', narrator: null } })
    expect(Object.keys(r.body.item).sort()).toEqual(['grade', 'more', 'n', 'narrator', 'takhrij', 'text'])
    expect(r.body.he.ar).toMatchObject({ id: '9', explanation: 'شرح' })
  })
  it('Arabic without a match: the book’s row alone', async () => {
    const env = envWith([{ n: today, he_id: null }], [])
    const r = await get(env, '/api/qudsi/today?lang=ar')
    expect(r.body.item.n).toBe(today)
    expect(r.body.he).toBeNull()
  })
  it('outside Arabic: HadeethEnc’s row in the language, or no hadith at all (never the Arabic alone)', async () => {
    const n = qudsiNumber('en')!
    const withTr = envWith([{ n, he_id: '9' }], [{ id: '9', lang: 'ar', text: 'ع' }, { id: '9', lang: 'en', text: 'English' }])
    const ok = await get(withTr, '/api/qudsi/today?lang=en')
    expect(ok.body.n).toBe(n)
    expect(ok.body.he.tr).toMatchObject({ lang: 'en', text: 'English' })
    const noTr = envWith([{ n, he_id: '9' }], [{ id: '9', lang: 'ar', text: 'ع' }])
    const none = await get(noTr, '/api/qudsi/today?lang=en')
    expect(none.body).toMatchObject({ n: null, item: null, he: null })
  })
  it('a row D1 lacks (not loaded yet): no hadith, the card hidden', async () => {
    const r = await get(envWith([], []), '/api/qudsi/today?lang=ar')
    expect(r.body).toMatchObject({ n: null, item: null })
  })
  it('only its own path and GET', async () => {
    const env = envWith([], [])
    const url = new URL('https://x.test/api/qudsi/other')
    expect(await handleQudsi(new Request(url), env, url)).toBeNull()
    const u2 = new URL('https://x.test/api/qudsi/today')
    expect(await handleQudsi(new Request(u2, { method: 'POST' }), env, u2)).toBeNull()
  })
})

describe('the list: the book’s own count, and no full text in git (CLAUDE.md §7)', () => {
  it('M rows numbered 1…M with no gap, each with the grade and takhrij as written and its Shamela page', () => {
    expect(list.rows.length).toBe(list.m)
    list.rows.forEach((r, k) => {
      expect(r.n).toBe(k + 1)
      expect(r.grade.trim()).not.toBe('')
      expect(r.takhrij).toMatch(/^\(.+\)$/)
      expect(r.url).toMatch(/^https:\/\/shamela\.ws\/book\/9230\/\d+$/)
      if (r.hadeethenc) expect(r.hadeethenc.how).toMatch(/^(text: .+confirmed by the review|review: .+)$/)
    })
  })
  it('the committed list holds no text; the sample at most 20 rows', () => {
    for (const r of list.rows) expect('text' in r).toBe(false)
    const sample = JSON.parse(read('data/samples/qudsi-1.3.sample.json')) as { rows: unknown[] }
    expect(sample.rows.length).toBeLessThanOrEqual(20)
    expect(read('.gitignore')).toMatch(/^data\/processed$/m)
  })
})

describe('the card in «يومك»', () => {
  it('right after «اسم الله لليوم» (add-on 0072-add220 §2, in place of add219’s «after حديث اليوم»), shown and compact by default; an older layout gets it at that place', () => {
    const ids = CARD_IDS as readonly string[]
    expect(ids.indexOf('qudsi')).toBe(ids.indexOf('name') + 1)
    expect(defaultLayout().cards.find((c) => c.id === 'qudsi')).toEqual({ id: 'qudsi', on: true, size: 'compact' })
    const older = normalizeLayout({ cards: [{ id: 'hadith', on: true, size: 'compact' }, { id: 'qudsi', on: true, size: 'compact' }, { id: 'name', on: true, size: 'compact' }], tilesOff: [], v: 2 })
    const o = older.cards.map((c) => c.id)
    expect(o.indexOf('qudsi')).toBe(o.indexOf('name') + 1)
    expect(o.indexOf('hadith')).toBeLessThan(o.indexOf('name'))
    expect(read('web/src/v2/home/yourday/YourDay.tsx')).toMatch(/case 'qudsi':\s+return <QudsiOfDay \/>/)
    expect(read('web/src/v2/home/yourday/names.ts')).toMatch(/case 'qudsi':\s+return QUDSI\[lang\]\.title/)
  })
  it('the interface lines in the 32 languages: the title, «{n} من {m}» and the count line (no book since add-on 0072-add225)', () => {
    expect(QUDSI.ar).toEqual({ title: 'الحديث القدسي لليوم', of: '{n} من {m}', count: 'حديث {n} من {m}', none: 'ليس لهذا الحديث ترجمة ولا شرح معتمد بلغتك بعد، فلا يُعرض هنا.' })
    const codes = LANG_REGISTRY.map((l) => l.code)
    expect(codes.length).toBeGreaterThanOrEqual(32)
    for (const code of codes) {
      const pack = code === 'ar' || !fs.existsSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`)) ? null : JSON.parse(read(`web/src/i18n/packs/${code}.json`))['web/src/v2/home/qudsi/strings-qudsi.ts#QUDSI']
      const s = pack ?? (QUDSI as Record<string, { title: string; of: string; count: string }>)[code]
      expect(s, code).toBeTruthy()
      expect(s.of, code).toMatch(/\{n\}/)
      expect(s.of, code).toMatch(/\{m\}/)
      expect(s.title.trim(), code).not.toBe('')
      expect(s.count.trim(), code).not.toBe('')
      // the qudsi page's line where the language cannot show the hadith: calm, no exclamation mark (CLAUDE.md §11)
      expect((s as { none?: string }).none?.trim(), code).toBeTruthy()
      expect((s as { none: string }).none, code).not.toMatch(/[!！¡]/)
    }
  })
})
