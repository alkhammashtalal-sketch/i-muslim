// Decision 17 (relay/w1/0072-review-queue/decisions-1.3.md): under the Arabic ayah and hadith of the medium widgets, the
// reader's HUMAN meaning: the ayah's as the reader serves it (QuranEnc or the Ayat archive in the content language, else
// Sahih International), the hadith's HadeethEnc row in that language; never a machine translation, nothing in Arabic,
// and shown only while it fits whole with the Arabic (iOS Views.swift, Android WidgetPainter.java). The small widget
// stays Arabic (no ayah or hadith there).
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { daySeq, daySeqIn, handleHadith } from '../src/hadith'
import type { Env } from '../src/index'
import { SqliteD1 } from './d1-sqlite'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const store = new MemStorage()
vi.stubGlobal('localStorage', store)

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
const { buildWidgetData, hadithMeaningOf } = await import('../../web/src/native/widget-data')

// ---- the server: /api/today/days with a language ---------------------------------------------------------------------
const ROOT3 = '59'
function envWith(rows: { id: string; lang: string; text: string; seq?: number }[]) {
  const db = new DatabaseSync(':memory:')
  db.exec(read('worker/migrations/0008_hadiths.sql'))
  const ins = db.prepare(
    'INSERT INTO hadiths (id, lang, title, text, intro, attribution, grade, explanation, hints, words_meanings, reference, categories, class, tier, version, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  )
  for (const r of rows) ins.run(r.id, r.lang, 't', r.text, null, r.lang === 'ar' ? 'متفق عليه' : 'Agreed upon', r.lang === 'ar' ? 'صحيح' : 'Authentic', 'شرح', '[]', '[]', 'مرجع', JSON.stringify([ROOT3]), 'sahih', '1', 'v1', r.seq ?? null)
  return { DB: new SqliteD1(db) } as unknown as Env
}
const get = async (env: Env, p: string) => {
  const url = new URL(`https://x.test${p}`)
  const res = (await handleHadith(new Request(url), env, url))!
  return (await res.json()) as { days: { day: string; hadith: Record<string, unknown> | null }[] }
}

describe('GET /api/today/days with a language', () => {
  const D = 86_400_000
  const rows = [
    { id: '500', lang: 'ar', text: 'نص 0', seq: daySeq(Date.now()) },
    { id: '500', lang: 'fr', text: 'Texte de HadeethEnc' },
    { id: '501', lang: 'ar', text: 'نص 1', seq: daySeq(Date.now() + D) },
  ]
  it('without a language, or in Arabic: exactly as before (no `tr`)', async () => {
    for (const p of ['/api/today/days?n=2', '/api/today/days?n=2&lang=ar']) {
      const b = await get(envWith(rows), p)
      expect(b.days[0].hadith, p).toEqual({ id: '500', text: 'نص 0', grade: 'صحيح', attribution: 'متفق عليه' })
    }
  })
  it('in French: HadeethEnc\'s French row beside the Arabic; a day with no French row gives no hadith (add-on 0072-add177 §2: never the Arabic alone)', async () => {
    // outside Arabic the day's seq comes from the language's own list (worker/src/config/hadith-day-langs.json)
    const s0 = daySeqIn('fr', Date.now())
    const s1 = daySeqIn('fr', Date.now() + D)
    expect(s0).not.toBeNull()
    expect(s1).not.toBeNull()
    const frRows = [
      { id: '500', lang: 'ar', text: 'نص 0', seq: s0! },
      { id: '500', lang: 'fr', text: 'Texte de HadeethEnc' },
      { id: '501', lang: 'ar', text: 'نص 1', seq: s1! },
    ]
    const b = await get(envWith(frRows), '/api/today/days?n=2&lang=fr')
    expect(b.days[0].hadith).toEqual({ id: '500', text: 'نص 0', grade: 'صحيح', attribution: 'متفق عليه', tr: { lang: 'fr', text: 'Texte de HadeethEnc' } })
    expect(b.days[1].hadith).toBeNull()
  })
})

describe('the hadith\'s meaning in the widget', () => {
  it('only HadeethEnc\'s row in the content language; nothing in Arabic', () => {
    expect(hadithMeaningOf({ lang: 'fr', text: 'Texte' }, 'fr')).toEqual({ text: 'Texte', lang: 'fr', source: 'HadeethEnc' })
    expect(hadithMeaningOf({ lang: 'fr', text: 'Texte' }, 'ar')).toBeUndefined()
    expect(hadithMeaningOf({ lang: 'en', text: 'Text' }, 'fr')).toBeUndefined()
    expect(hadithMeaningOf({ lang: 'fr', text: '  ' }, 'fr')).toBeUndefined()
    expect(hadithMeaningOf(undefined, 'fr')).toBeUndefined()
  })
})

// ---- the app: the widgets' file --------------------------------------------------------------------------------------
const asked: string[] = []
beforeAll(() => {
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url)
    const u = new URL(url, 'https://x.test')
    const pass = u.pathname.match(/^\/api\/passage\/quran:(\d+):(\d+)$/)
    if (pass) {
      const [s, a] = [Number(pass[1]), Number(pass[2])]
      const ml = u.searchParams.get('ml')
      return new Response(
        JSON.stringify({
          id: `quran:${s}:${a}`,
          text: `نص الآية ${s}:${a}`,
          text_en: `Sahih International ${s}:${a}`,
          ref: `x:${a}`,
          ayah: { sura: s, aya: a, page: 1, suraName: 'البقرة', suraAyat: 286 },
          ...(ml ? { meaning: { lang: ml, text: `sens ${s}:${a}`, translator: 'Rachid Maach', source_key: 'french_rashid', version: '1.0' } } : {}),
        }),
      )
    }
    if (u.pathname === '/api/today/days') {
      const n = Number(u.searchParams.get('n'))
      const lang = u.searchParams.get('lang')
      const now = Date.now()
      const days = Array.from({ length: n }, (_, k) => {
        const day = new Date(now + k * 86_400_000 + 3 * 3600_000).toISOString().slice(0, 10)
        return { day, hadith: { id: '5503', text: `حديث ${day}`, grade: 'صحيح', attribution: 'متفق عليه', ...(lang ? { tr: { lang, text: `hadith ${day}` } } : {}) } }
      })
      return new Response(JSON.stringify({ from: days[0].day, days }))
    }
    return new Response('{}', { status: 404 })
  })
})
afterAll(() => vi.unstubAllGlobals())

describe('the widgets\' file', () => {
  const place = JSON.stringify({ lat: 24.6877, lng: 46.7219, timeZone: 'Asia/Riyadh', name: 'الرياض', source: 'city' })
  it('Arabic: the same requests and no meaning (the widgets unchanged)', async () => {
    store.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'ar', content: 'ar' }))
    store.setItem('muslim.place.v1', place)
    asked.length = 0
    const d = await buildWidgetData(new Date('2026-11-12T09:00:00Z'))
    expect(asked.some((u) => /\/api\/today\/days\?n=60$/.test(u))).toBe(true)
    expect(asked.some((u) => /ml=|lang=/.test(u) && /passage|today\/days/.test(u))).toBe(false)
    const day = d.days.find((x) => x.ayah && x.hadith)!
    expect(day.ayah!.meaning).toBeUndefined()
    expect(day.hadith!.meaning).toBeUndefined()
    expect(day.ayah!.text).toMatch(/^نص الآية /)
  })
  it('French: under the Arabic, the ayah\'s served meaning and the hadith\'s HadeethEnc row, each with its source', async () => {
    store.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'fr', content: 'fr' }))
    const d = await buildWidgetData(new Date('2026-11-12T09:00:00Z'))
    const day = d.days.find((x) => x.ayah && x.hadith)!
    const [, s, a] = day.ayah!.url.match(/(\d+)\/(\d+)$/)!
    expect(day.ayah!.text).toBe(`نص الآية ${s}:${a}`) // the Arabic as before
    expect(day.ayah!.meaning).toEqual({ text: `sens ${s}:${a}`, lang: 'fr', source: 'Rachid Maach' })
    expect(day.hadith!.text).toBe(`حديث ${day.date}`)
    expect(day.hadith!.meaning).toEqual({ text: `hadith ${day.date}`, lang: 'fr', source: 'HadeethEnc' })
  })
  it('English: Sahih International under the ayah (the reader\'s English meaning)', async () => {
    store.setItem('imuslim.settings.v1', JSON.stringify({ lang: 'en', content: 'en' }))
    const d = await buildWidgetData(new Date('2026-11-12T09:00:00Z'))
    const day = d.days.find((x) => x.ayah)!
    expect(day.ayah!.meaning?.source).toBe('Sahih International')
    expect(day.ayah!.meaning?.lang).toBe('en')
  })
})

describe('the widgets draw it', () => {
  it('iOS: Ayah and Hadith carry an optional meaning; shown only while it fits whole, else the Arabic as before', () => {
    const data = read('web/ios/App/MuslimWidgets/WidgetData.swift')
    expect(data.match(/var meaning: Meaning\?/g)!.length).toBeGreaterThanOrEqual(3)
    const views = read('web/ios/App/MuslimWidgets/Views.swift')
    expect(views).toContain('ForEach(MWTry.scales("am", ayah.meaning == nil ? [] : AyahFit.steps)) { t in side(t.k, meaning: true) }')
    expect(views).toContain('ForEach(MWTry.scales("hm", HadithBody.steps)) { t in block(t.k, meaning: true) }')
    expect(views).toContain('.fixedSize(horizontal: false, vertical: meaning)')
  })
  it('Android: the same, read from the same file', () => {
    const java = read('web/android/app/src/main/java/com/alkhammashtalal/imuslim/widget/WidgetPainter.java')
    // The medium's two, and the large's two (decision 30, widget-large-d30.test.ts).
    expect(java.match(/optJSONObject\("meaning"\)/g)).toHaveLength(4)
    expect(java).toContain('for (int pass = mText.isEmpty() ? 1 : 0; pass < 2; pass++)')
  })
})
