// Add-on 0072-add177 (Talal, 15 November 20:44): §0 every card of «يومك» compact, its glimpse; §2 no orphan Arabic in
// the daily path: the hadith of the day and the salaf card chosen outside Arabic only among what the reader can
// understand in the language, the hadith lists' fold, the name card's link, the word by word hidden without a source.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { describe, expect, it, vi } from 'vitest'
import { INTERFACE_LANGS } from '../../shared/langs'
import dayConfig from '../src/config/hadith-day.json'
import dayLangs from '../src/config/hadith-day-langs.json'
import { dayIndex, dayLangsCurrent, daySeq, daySeqIn, daySeqsIn, handleHadith, HADITH_LANGS, humanSeqsIn } from '../src/hadith'
import { DatabaseSync } from 'node:sqlite'
import type { Env } from '../src/index'
import { SqliteD1 } from './d1-sqlite'
import { ELLIPSIS, glimpse, glimpseRoom, visibleLength } from '../../web/src/v2/home/yourday/glimpse'
import { defaultLayout, loadLayout, normalizeLayout, saveLayout, setAllSizes, LAYOUT_KEY } from '../../web/src/v2/home/yourday/model'
import { SALAF_CARDS, salafIndex, salafOfDay, salafOfDayIn } from '../../web/src/v2/daily/salaf/salaf-model'
import { splitTranslated } from '../../web/src/v2/hadith/Untranslated'
import { HOME_CARDS } from '../../web/src/v2/home/yourday/strings'
import { HADITH } from '../../web/src/v2/hadith/strings'
import { NAME_CARD } from '../../web/src/v2/daily/names/strings-name-card'

const ROOT = path.resolve(__dirname, '../..')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const HADITH_FILE = path.join(PROCESSED, 'hadith.jsonl')
const DAY = Date.parse('2026-11-15T09:00:00+03:00')
const NON_AR = INTERFACE_LANGS.filter((l) => l !== 'ar')

class Mem {
  m = new Map<string, string>()
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
}

describe('§0 the glimpse: whole words from the start of the text, «…» when words are left out', () => {
  const ayah = 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ'
  it('a prefix of the text, letter for letter, cut only between words', () => {
    const g = glimpse(ayah)
    expect(g.endsWith(ELLIPSIS)).toBe(true)
    const body = g.slice(0, -1)
    expect(ayah.startsWith(body)).toBe(true)
    // the next letter of the text after the glimpse is a space: no word is cut
    expect(ayah[body.length]).toMatch(/\s/)
    expect(visibleLength(body)).toBeLessThanOrEqual(26)
  })
  it('a short text whole, with no ellipsis; one long word kept whole', () => {
    expect(glimpse('الرحمن')).toBe('الرحمن')
    expect(glimpse('  قل هو الله أحد  ')).toBe('قل هو الله أحد')
    const long = 'ا'.repeat(40)
    expect(glimpse(`${long} ب`)).toBe(`${long}${ELLIPSIS}`)
  })
  it('a last token of Quranic marks alone is left out before «…»', () => {
    expect(glimpse('اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ ۚ الْحَيُّ الْقَيُّومُ', 19)).toBe(`اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ${ELLIPSIS}`)
  })
  it('Chinese and Japanese count two each, cut after a whole character, at a clause mark when there is one', () => {
    expect(visibleLength('漢字')).toBe(4)
    expect(glimpseRoom('每日圣训每日圣训每日')).toBeLessThan(glimpseRoom('حديث اليوم'))
    const zh = '据欧麦尔·本·赫塔布（愿主喜悦之）传述：真主的使者说：一切行为只凭举意'
    const g = glimpse(zh, 20)
    expect(g.endsWith(ELLIPSIS)).toBe(true)
    expect(zh.startsWith(g.slice(0, -1))).toBe(true)
    expect(visibleLength(g.slice(0, -1))).toBeLessThanOrEqual(20)
    expect(g).not.toMatch(/（…$/)
  })
  it('the marks take no room; a comma before the cut is not kept', () => {
    expect(visibleLength('بِسْمِ')).toBe(3)
    expect(glimpse('عن أبي هريرة رضي الله عنه، قال: قال رسول الله', 21)).toBe(`عن أبي هريرة رضي الله${ELLIPSIS}`)
    expect(glimpse('عن أنس، قال: قال رسول الله', 7)).toBe(`عن أنس${ELLIPSIS}`)
  })
})

describe('§0 every card compact, for new and existing readers', () => {
  it('a new reader: every card compact, nothing stored', () => {
    const s = new Mem()
    const l = loadLayout(s)
    expect(l.cards.every((c) => c.size === 'compact')).toBe(true)
    saveLayout(l, s)
    expect(s.m.size).toBe(0)
  })
  it('a layout stored by an earlier build (expanded cards, no version): compact once, its order, switches and tiles kept', () => {
    const s = new Mem()
    const earlier = { cards: [{ id: 'hadith', on: true, size: 'expanded' }, { id: 'ayah', on: false, size: 'expanded' }, { id: 'name', on: true, size: 'expanded' }], tilesOff: ['ask'] }
    s.setItem(LAYOUT_KEY, JSON.stringify(earlier))
    const l = loadLayout(s)
    expect(l.cards.every((c) => c.size === 'compact')).toBe(true)
    expect(l.cards.slice(0, 3).map((c) => c.id)).toEqual(['wird', 'shortcuts', 'hadith'])
    expect(l.cards.find((c) => c.id === 'ayah')!.on).toBe(false)
    expect(l.tilesOff).toEqual(['ask'])
    // written back at this build's version (3 since add-on 0072-add220 §2)
    expect(l.v).toBe(3)
  })
  it('after that, the reader’s own «وسّع الكل» is kept (version 2 and later)', () => {
    const s = new Mem()
    saveLayout(setAllSizes(defaultLayout(), 'expanded'), s)
    const stored = JSON.parse(s.m.get(LAYOUT_KEY)!)
    expect(stored.v).toBe(3)
    expect(loadLayout(s).cards.every((c) => c.size === 'expanded')).toBe(true)
    // a version 2 layout is not folded again either
    expect(normalizeLayout({ ...stored, v: 2 }).cards.every((c) => c.size === 'expanded')).toBe(true)
    // a later build's version is kept (iCloud carries the layout between devices)
    const later = normalizeLayout({ ...stored, v: 4 })
    expect(later.cards.every((c) => c.size === 'expanded')).toBe(true)
    expect(later.v).toBe(4)
  })
})

/** The day hadiths by seq, and the ids each language has a HadeethEnc text for (the data, outside git). */
function readData() {
  const cats = new Set(dayConfig.categories.map(String))
  const ar: { id: string; tier: string; grade: string; mawquf?: boolean; categories: unknown }[] = []
  const tr = new Map<string, Set<string>>()
  for (const line of fs.readFileSync(HADITH_FILE, 'utf8').split('\n')) {
    if (!line.trim()) continue
    const r = JSON.parse(line)
    if (r.lang === 'ar') ar.push(r)
    else if (typeof r.hadeeth === 'string' && r.hadeeth.trim()) {
      if (!tr.has(r.lang)) tr.set(r.lang, new Set())
      tr.get(r.lang)!.add(r.id)
    }
  }
  const list = (v: unknown) => (Array.isArray(v) ? v : typeof v === 'string' ? (JSON.parse(v) as unknown[]) : [])
  const seqIds = ar
    .filter((r) => r.tier === '1' && String(r.grade ?? '').trim() === 'صحيح' && !r.mawquf && list(r.categories).some((c) => cats.has(String(c))))
    .map((r) => r.id)
    .sort((a, b) => Number(a) - Number(b))
  return { seqIds, tr }
}
const sharhPublished = (lang: string, id: string) => {
  const f = path.join(ROOT, `web/public/sharh/${lang}/${id}.json`)
  if (!fs.existsSync(f)) return false
  const r = JSON.parse(fs.readFileSync(f, 'utf8'))
  return r.label === 'ترجمة آلية' && r.mark === 'machine' && r.hadith === id && r.lang === lang && (r.rows?.sharh?.sentences ?? []).some((t: string) => t.trim())
}

describe('§2 the hadith of the day outside Arabic', () => {
  it('the per-language lists were written for this day list (no data needed)', () => {
    expect(dayLangs.n).toBe(dayConfig.tier1_ar)
    expect(dayLangsCurrent()).toBe(true)
    for (const l of NON_AR) expect((dayLangs.human as Record<string, string>)[l], l).toBeTruthy()
  })
  it('Arabic keeps its own cycle, unchanged', () => {
    for (let d = 0; d < 30; d++) {
      const t = DAY + d * 86_400_000
      expect(daySeq(t)).toBe(daySeq(t, dayConfig.tier1_ar))
    }
  })
  it('every language the Worker serves has its list; each list is in order, inside the day list, never a long or excluded seq', () => {
    for (const l of HADITH_LANGS.filter((x) => x !== 'ar')) {
      expect((dayLangs.langs as Record<string, string>)[l], l).toBeTruthy()
      const seqs = daySeqsIn(l)
      // HadeethEnc's six of the 16 with the English interface (add-on 0072-add216 §1) have fewer (ak 45, yao 47): the
      // cycle repeats over them, never a hadith they do not have
      expect(seqs.length, l).toBeGreaterThan(['ak', 'ln', 'mos', 'om', 'rn', 'yao'].includes(l) ? 40 : 50)
      expect([...seqs].sort((a, b) => a - b)).toEqual(seqs)
      for (const s of seqs) expect(s).toBeLessThan(dayLangs.n)
      for (const s of [...dayConfig.long_seq, ...dayConfig.exclude_seq]) expect(seqs).not.toContain(s)
    }
  })
  it('one per day, the same for everyone, the cycle repeating over the language’s own list', () => {
    for (const l of NON_AR) {
      const seqs = daySeqsIn(l)
      const t = DAY
      expect(daySeqIn(l, t)).toBe(seqs[dayIndex(t) % seqs.length])
      expect(daySeqIn(l, t + seqs.length * 86_400_000)).toBe(daySeqIn(l, t))
      expect(daySeqIn(l, t + 86_400_000)).not.toBe(daySeqIn(l, t))
    }
  })
  it.skipIf(!fs.existsSync(HADITH_FILE))('30 days in each of the 31 languages: the day’s hadith has HadeethEnc’s text in the language or its published «معناه»', () => {
    const { seqIds, tr } = readData()
    expect(seqIds.length).toBe(dayConfig.tier1_ar)
    for (const l of NON_AR)
      for (let d = 0; d < 30; d++) {
        const id = seqIds[daySeqIn(l, DAY + d * 86_400_000)!]
        expect(tr.get(l)?.has(id) || sharhPublished(l, id), `${l} day ${d}: ${id}`).toBe(true)
      }
  })
  it.skipIf(!fs.existsSync(HADITH_FILE))('the config is what the data gives (scripts/index/hadith-day-langs.mjs --check)', () => {
    expect(() => execFileSync('node', [path.join(ROOT, 'scripts/index/hadith-day-langs.mjs'), '--check'], { cwd: ROOT, env: { ...process.env, PROCESSED_DIR: PROCESSED } })).not.toThrow()
  })
})

describe('§2 the salaf card outside Arabic', () => {
  it('every card understood: the same card as before, day by day', () => {
    for (let d = 0; d < 60; d++) {
      const t = DAY + d * 86_400_000
      expect(salafOfDayIn(() => true, t)).toBe(salafOfDay(t))
    }
  })
  it('some understood: only those, in the list’s order, the cycle repeating; none: no card', () => {
    const ok = (c: (typeof SALAF_CARDS)[number]) => c.n % 3 === 0
    const list = SALAF_CARDS.filter(ok)
    for (let d = 0; d < 30; d++) {
      const t = DAY + d * 86_400_000
      const c = salafOfDayIn(ok, t)!
      expect(ok(c)).toBe(true)
      expect(c).toBe(list[salafIndex(t, list.length)])
    }
    expect(salafOfDayIn(() => false, DAY)).toBeNull()
  })
  it('30 days in each reviewed language: the saying has its meaning in the language (data/method2/web)', () => {
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/method2/web/index.json'), 'utf8')) as { salaf: string[] }
    for (const l of index.salaf) {
      const file = JSON.parse(fs.readFileSync(path.join(ROOT, `data/method2/web/${l}.json`), 'utf8')) as { salaf: { cards: Record<string, { text?: string }> } }
      for (let d = 0; d < 30; d++) {
        const c = salafOfDayIn((x) => !!file.salaf.cards[String(x.n)]?.text?.trim(), DAY + d * 86_400_000)!
        expect(file.salaf.cards[String(c.n)]?.text?.trim(), `${l} day ${d}`).toBeTruthy()
      }
    }
  })
})

describe('§2 the hadith lists: the translated first, the others apart', () => {
  it('each keeps its own order; nothing left out', () => {
    const items = [1, 2, 3, 4, 5, 6].map((n) => ({ n, tr: n % 2 === 0 }))
    const { translated, untranslated } = splitTranslated(items, (x) => x.tr)
    expect(translated.map((x) => x.n)).toEqual([2, 4, 6])
    expect(untranslated.map((x) => x.n)).toEqual([1, 3, 5])
  })
})

describe('§0 §2 the new words, in the ten tables and the 22 packs', () => {
  const packs = fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => /^[a-z]{2}\.json$/.test(f))
  it('Arabic and English as written for Talal; the header’s state is aria-expanded alone (no word of ours beside it)', () => {
    expect('folded' in HOME_CARDS.ar).toBe(false)
    expect(HADITH.ar.untranslatedFold).toBe('أحاديث بنصها العربي، لم تُترجم بعد إلى لغتك ({n})')
    expect(NAME_CARD.ar.sharhInArabic).toBe('الشرح بالعربية')
    expect(HADITH.en.untranslatedFold).toBe('Hadiths in their Arabic text, not yet translated into your language ({n})')
  })
  it('every language has them, {n} kept, no exclamation mark', () => {
    for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      expect(NAME_CARD[l].sharhInArabic, l).toMatch(/\S/)
      expect(HADITH[l].untranslatedFold, l).toContain('{n}')
    }
    expect(packs).toHaveLength(22)
    for (const f of packs) {
      const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/i18n/packs', f), 'utf8'))
      const all = [p['web/src/v2/hadith/strings.ts#HADITH'].untranslatedFold, p['web/src/v2/daily/names/strings-name-card.ts#NAME_CARD'].sharhInArabic]
      for (const v of all) {
        expect(typeof v, f).toBe('string')
        expect(v, f).not.toMatch(/[!！¡]/)
      }
      expect(all[0], f).toContain('{n}')
      // one pair of brackets around the count only
      expect(all[0].replace(/[（(]\{n\}[）)]$/, ''), f).not.toMatch(/[（）()]/)
      expect('folded' in p['web/src/v2/home/yourday/strings.ts#HOME_CARDS'], f).toBe(false)
    }
  })
})

describe('§2 the word by word', () => {
  it('a language with no source of its own shows none: never the English word in its place', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/quran/word-meanings.ts'), 'utf8')
    expect(src).toMatch(/if \(lang !== 'en'\) return null/)
    expect(src).not.toMatch(/english: lang !== 'en'/)
  })
})

describe('§2 the Worker never gives the Arabic alone outside Arabic (review fixes)', () => {
  const MIGRATION = path.join(ROOT, 'worker/migrations/0008_hadiths.sql')
  const cat = dayConfig.categories.find((c) => !['3', '5'].includes(String(c))) ?? '5'
  function envWith(rows: { id: string; lang: string; seq?: number | null }[]) {
    const db = new DatabaseSync(':memory:')
    db.exec(fs.readFileSync(MIGRATION, 'utf8'))
    const ins = db.prepare(
      'INSERT INTO hadiths (id, lang, title, text, intro, attribution, grade, explanation, hints, words_meanings, reference, categories, class, tier, version, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    )
    for (const r of rows) ins.run(r.id, r.lang, 't', r.lang === 'ar' ? 'نص' : `text ${r.lang}`, null, 'متفق عليه', 'صحيح', 'شرح', '[]', '[]', 'مرجع', JSON.stringify([cat]), 'sahih', '1', 'v1', r.seq ?? null)
    return { DB: new SqliteD1(db) } as unknown as Env
  }
  const get = async (env: Env, p: string) => {
    const url = new URL(`https://x.test${p}`)
    return (await (await handleHadith(new Request(url), env, url))!.json()) as any
  }
  // a language with both kinds in its list: German (human rows and published «معناه»)
  const lang = 'de'
  const human = humanSeqsIn(lang)
  const all = daySeqsIn(lang)
  const dayOf = (want: (s: number) => boolean) => {
    for (let d = 0; d < 2000; d++) {
      const t = Date.parse('2026-11-16T09:00:00+03:00') + d * 86_400_000
      if (want(daySeqIn(lang, t)!)) return t
    }
    throw new Error('no such day')
  }
  it('a human day whose row D1 lacks: no hadith (not the Arabic alone); with the row: the pair', async () => {
    const t = dayOf((s) => human.has(s))
    const seq = daySeqIn(lang, t)!
    vi.setSystemTime(t)
    expect((await get(envWith([{ id: '900', lang: 'ar', seq }]), `/api/today?lang=${lang}`)).hadith).toBeNull()
    const ok = await get(envWith([{ id: '900', lang: 'ar', seq }, { id: '900', lang }]), `/api/today?lang=${lang}`)
    expect(ok.hadith.tr.text).toBe('text de')
    // the widgets' days: the brief with its row
    const days = await get(envWith([{ id: '900', lang: 'ar', seq }, { id: '900', lang }]), `/api/today/days?n=1&lang=${lang}`)
    expect(days.days[0].hadith.tr.text).toBe('text de')
    vi.useRealTimers()
  })
  it('a «معناه» day: the pair for the app (its «معناه» shown under the Arabic), and no hadith for the widgets', async () => {
    expect(all.some((s) => !human.has(s))).toBe(true)
    const t = dayOf((s) => !human.has(s))
    const seq = daySeqIn(lang, t)!
    vi.setSystemTime(t)
    const env = envWith([{ id: '901', lang: 'ar', seq }])
    expect((await get(env, `/api/today?lang=${lang}`)).hadith.ar.id).toBe('901')
    const days = await get(env, `/api/today/days?n=1&lang=${lang}`)
    expect(days.days[0].hadith).toBeNull()
    // Arabic's widgets keep theirs
    vi.useRealTimers()
  })
})
