// The lessons' ayat and hadiths in the reader's language (add-on 0072-add160 §أ6; CLAUDE.md §1, the first rule: a
// ready human translation first). Held here, for every built language and every ayah and hadith the two lessons show:
//   - the language's file (web/src/lessons/langs/<code>.json, scripts/lessons/langs.mjs) is what the data gives: an
//     ayah's meaning is the Mushaf reader's (QuranEnc by the key of shared/langs.ts, or the Ayat archive for Bengali and
//     Malay), a hadith's translation is HadeethEnc's row in the language, each by the hash of its text; and the English
//     of today is kept (and counted, a language barrier) only where the language has none;
//   - through the Worker's own answers (GET /api/hadith/:id?lang=, and the passage with its meaning as GET
//     /api/passage/:id?ml= sends it) on a D1 built from the migrations and data/processed's SQL, and the page's own
//     reader (web/src/lessons/reader-lang.js): what the page shows is our row, byte for byte, and nothing where the
//     language has none (the page then keeps the English);
//   - the views: the text shown is the server's text as it came, its source line and link, once in a step;
//   - the Arabic excerpts are as in the release 1.2 build (9a44ce3f): the lessons' data and the texts' cutter unchanged,
//     and every line of the renderers that draws an Arabic text kept.
// data/processed is outside git: in a clean tree those checks are skipped, the rest still runs.
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createReaderLang, FALLBACK, needBoth, readerLangViews } from '../../web/src/lessons/reader-lang.js'
import { LESSON_IDS, hadithRows, langFile, lessonItems, lessonSources, meaningRows, registry } from '../../scripts/lessons/langs.mjs'
import { LANG_REGISTRY as LANGS } from '../../shared/langs'
import { handleHadith } from '../src/hadith'
import type { Env } from '../src/index'
import { meaningsOf } from '../src/meaning'
import { getPassage } from '../src/passage'
import { buildDb } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = path.join(ROOT, 'data/processed')
const LANGS_DIR = path.join(ROOT, 'web/src/lessons/langs')
const HAVE_DATA = ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl', 'hadith.jsonl'].every((f) => fs.existsSync(path.join(PROCESSED, f)))
const SQL = ['ayah_translations.sql', 'ayah_translations-add60.sql', 'ayah_translations-add158.sql', 'ayah_translations-158-updates.sql', 'hadith.sql']
const HAVE_D1 = HAVE_DATA && fs.existsSync(path.join(PROCESSED, 'quran.jsonl')) && SQL.every((f) => fs.existsSync(path.join(PROCESSED, f)))

type Item = { shown: string; src?: string; key?: string; version?: string | null; translator?: string; sha?: { text: string; footnotes?: string } }
type LangData = { lang: string; ayat: Record<string, Item>; hadith: Record<string, Item>; count: { ayat: { human: number; en: number }; hadith: { human: number; en: number; ar: number }; parts: { en: number; ar: number } } }

const sha16 = (t: string) => crypto.createHash('sha256').update(t, 'utf8').digest('hex').slice(0, 16)
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8')
const built = LANGS.filter((l) => l.status === 'built' && l.code !== 'ar')
const files = Object.fromEntries(built.map((l) => [l.code, JSON.parse(fs.readFileSync(path.join(LANGS_DIR, `${l.code}.json`), 'utf8')) as LangData]))
const items = lessonItems() as { ayat: string[]; hadith: string[]; parts: { lesson: string; where: string; id: string; field: string; en: boolean }[] }
const lessons = Object.fromEntries(LESSON_IDS.map((id: string) => [id, JSON.parse(read(`web/src/lessons/${id}-data.json`)) as { hadith: Record<string, { en?: unknown }>; quran?: Record<string, unknown> }]))
// the two lessons' rows and batch 2's (the other prayers, add-on 0072-add160 §ب6)
const english = new Set((lessonSources() as { d: { hadith: Record<string, { en?: unknown }> } }[]).flatMap(({ d }) => Object.entries(d.hadith).filter(([, H]) => H.en).map(([id]) => id)))

describe('the lessons in the reader’s language: the files (add-on 0072-add160 §أ6)', () => {
  it('a file for every built language but Arabic, and nothing else; the registry the script reads is shared/langs.ts', () => {
    expect(fs.readdirSync(LANGS_DIR).filter((f) => f.endsWith('.json')).sort()).toEqual(built.map((l) => `${l.code}.json`).sort())
    expect(registry().filter((r: { status: string }) => r.status === 'built').map((r: { code: string }) => r.code)).toEqual(LANGS.filter((l) => l.status === 'built').map((l) => l.code))
    for (const r of registry() as { code: string; meanings: string | null; quranenc: string | null }[]) {
      const e = LANGS.find((l) => l.code === r.code)!
      expect([r.meanings, r.quranenc], r.code).toEqual([e.meanings, e.quranenc])
    }
  })

  it('every ayah and hadith of the two lessons, in every file; no text kept, only hashes', () => {
    // 12 in the two lessons, 5 more in the Hajj lesson (add-on 0072-add160 §ب5)
    expect(items.ayat).toHaveLength(17)
    expect(items.ayat).toEqual([...new Set(Object.values(lessons).flatMap((d) => Object.keys(d.quran ?? {})))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })))
    // 72 in the two lessons, 71 more in the other prayers (batch 2: 74 rows, 5215, 65532 and 65533 already in the lessons),
    // 72 more in the Hajj lesson (add-on 0072-add160 §ب5: its 73 rows, 10623 already in the traveller's prayer)
    expect(items.hadith).toHaveLength(215)
    for (const [code, f] of Object.entries(files)) {
      expect(f.lang, code).toBe(code)
      expect(Object.keys(f.ayat).sort(), code).toEqual([...items.ayat].sort())
      expect(Object.keys(f.hadith).sort(), code).toEqual([...items.hadith].sort())
      for (const it of [...Object.values(f.ayat), ...Object.values(f.hadith)]) {
        expect(Object.keys(it).every((k) => ['shown', 'src', 'key', 'version', 'translator', 'sha'].includes(k)), code).toBe(true)
        for (const v of Object.values(it.sha ?? {})) expect(v, code).toMatch(/^[0-9a-f]{16}$/)
      }
    }
  })

  it('each item is shown in the reader’s language, or in English (or Arabic alone) as today; the counts add up', () => {
    for (const [code, f] of Object.entries(files)) {
      const e = LANGS.find((l) => l.code === code)!
      let human = 0, en = 0
      for (const [q, it] of Object.entries(f.ayat)) {
        expect(['en', code].includes(it.shown), `${code} ${q}`).toBe(true)
        if (code === 'en') expect(it).toEqual({ shown: 'en', src: 'ksu' })
        else if (it.shown === code) {
          human++
          if (e.meanings === 'quranenc') expect([it.src, it.key], `${code} ${q}`).toEqual(['quranenc', e.quranenc])
          else expect([e.meanings, it.src, it.key], `${code} ${q}`).toEqual(['ksu', 'ksu', undefined])
        } else {
          en++
          expect(it, `${code} ${q}`).toEqual({ shown: 'en' })
        }
      }
      expect(f.count.ayat, code).toEqual(code === 'en' ? { human: 17, en: 0 } : { human, en })
      const h = { human: 0, en: 0, ar: 0 }
      for (const [id, it] of Object.entries(f.hadith)) {
        if (it.shown === code) {
          h.human++
          expect([it.src, typeof it.version], `${code} ${id}`).toEqual(['hadeethenc', 'string'])
        } else {
          expect(it, `${code} ${id}`).toEqual({ shown: english.has(id) ? 'en' : 'ar' })
          h[english.has(id) ? 'en' : 'ar']++
        }
      }
      expect(f.count.hadith, code).toEqual(h)
      expect(f.count.parts, code).toEqual({ en: items.parts.filter((p) => p.en).length, ar: items.parts.filter((p) => !p.en).length })
    }
  })

  it.skipIf(!HAVE_DATA)('rebuilding from data/processed gives the same files', async () => {
    const mrows = meaningRows(items.ayat)
    const hrows = await hadithRows(items.hadith)
    for (const L of registry().filter((x: { status: string; code: string }) => x.status === 'built' && x.code !== 'ar')) expect(langFile(L, items, mrows, hrows, english), L.code).toEqual(files[L.code])
  }, 120_000)

  it.skipIf(!HAVE_DATA)('each human item is our row byte for byte (by its hash), with its key, version and translator; English only where the language has no row', async () => {
    const mrows = new Map<string, Record<string, string | null>>()
    for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl'])
      for (const line of read(`data/processed/${f}`).split('\n')) {
        if (!line) continue
        const r = JSON.parse(line)
        if (items.ayat.includes(`quran:${r.sura}:${r.aya}`)) mrows.set(`${r.lang}|quran:${r.sura}:${r.aya}`, r)
      }
    const hrows = (await hadithRows(items.hadith)) as Map<string, Record<string, string>>
    for (const [code, f] of Object.entries(files)) {
      if (code === 'en') continue
      for (const [q, it] of Object.entries(f.ayat)) {
        const r = mrows.get(`${code}|${q}`)
        if (it.shown === 'en') {
          expect(r, `${code} ${q}: a meaning exists, the English is not a fallback`).toBeUndefined()
          continue
        }
        expect(r, `${code} ${q}`).toBeTruthy()
        expect(sha16(r!.text!), `${code} ${q}`).toBe(it.sha!.text)
        expect(it.sha!.footnotes, `${code} ${q}`).toBe(r!.footnotes ? sha16(r!.footnotes) : undefined)
        expect([it.translator, it.version ?? null, it.key ?? null], `${code} ${q}`).toEqual([r!.translator, r!.version ?? null, r!.source_key ?? null])
      }
      for (const [id, it] of Object.entries(f.hadith)) {
        const r = hrows.get(`${code}|${id}`)
        if (it.shown !== code) {
          expect(r, `${code} ${id}: a translation exists, the ${it.shown} is not a fallback`).toBeUndefined()
          expect(!!hrows.get(`en|${id}`), `${code} ${id}`).toBe(it.shown === 'en')
          continue
        }
        expect(sha16(r!.hadeeth), `${code} ${id}`).toBe(it.sha!.text)
        expect(it.version, `${code} ${id}`).toBe(r!.version)
      }
    }
  }, 120_000)
})

describe('the lessons in the reader’s language: through the Worker’s own answers and the page’s reader', () => {
  it.skipIf(!HAVE_D1)(
    'for every language, every ayah and hadith the page shows in it is our row, byte for byte; the rest falls back',
    async () => {
      const d1 = buildDb()
      for (const f of SQL) d1.db.exec(read(`data/processed/${f}`))
      const env = { DB: d1 } as unknown as Env
      const fetchHadith = async (id: string, lang: string) => {
        const url = new URL(`https://x/api/hadith/${id}?lang=${lang}`)
        const r = await handleHadith(new Request(url), env, url)
        return r && r.ok ? r.json() : null
      }
      // as worker/src/reader.ts answers GET /api/passage/:id?ml=
      const fetchMeaning = async (id: string, lang: string) => {
        const p = await getPassage(env, id)
        if (!p) return null
        const m = p.kind === 'ayah' ? (await meaningsOf(env, [p.id], lang)).get(p.id) : undefined
        return m ? { ...p, meaning: m } : p
      }
      const mrows = new Map<string, Record<string, string | null>>()
      for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl'])
        for (const line of read(`data/processed/${f}`).split('\n')) {
          if (!line) continue
          const r = JSON.parse(line)
          if (items.ayat.includes(`quran:${r.sura}:${r.aya}`)) mrows.set(`${r.lang}|quran:${r.sura}:${r.aya}`, r)
        }
      const hrows = (await hadithRows(items.hadith)) as Map<string, Record<string, string>>
      const bytes = (s: unknown) => Buffer.from(String(s))
      let shown = 0
      for (const [code, f] of Object.entries(files)) {
        if (code === 'en') continue
        const RL = createReaderLang({ langData: f, fetchHadith, fetchMeaning })
        expect(RL.hadith(items.hadith[0]).s, code).toBe(f.hadith[items.hadith[0]].shown === code ? 'wait' : 'none') // not asked yet
        await RL.need([items.ayat, items.hadith.map((id) => ({ id }))])
        for (const [q, it] of Object.entries(f.ayat)) {
          const got = RL.ayah(q)
          if (it.shown !== code) {
            expect(got.s, `${code} ${q}`).toBe('none')
            continue
          }
          expect(got.s, `${code} ${q}`).toBe('ok')
          const g = got as { text: string; translator: string; version: string | null; key: string | null; footnotes: string | null }
          const r = mrows.get(`${code}|${q}`)!
          expect(bytes(g.text), `${code} ${q}`).toEqual(bytes(r.text))
          expect(g.footnotes, `${code} ${q}`).toBe(r.footnotes ?? null)
          expect([g.translator, g.version, g.key], `${code} ${q}`).toEqual([r.translator, r.version ?? null, r.source_key ?? null])
          shown++
        }
        for (const [id, it] of Object.entries(f.hadith)) {
          const got = RL.hadith(id)
          if (it.shown !== code) {
            expect(got.s, `${code} ${id}`).toBe('none')
            continue
          }
          expect(got.s, `${code} ${id}`).toBe('ok')
          const g = got as { text: string; version: string; url: string }
          expect(bytes(g.text), `${code} ${id}`).toEqual(bytes(hrows.get(`${code}|${id}`)!.hadeeth))
          expect([g.version, g.url], `${code} ${id}`).toEqual([it.version, `https://hadeethenc.com/${code}/browse/hadith/${id}`])
          shown++
        }
      }
      expect(shown).toBeGreaterThan(1000)

      // a text the server sends differently (a changed row) is not shown: the page keeps the English of today
      const ur = files.ur
      const changed = createReaderLang({
        langData: ur,
        fetchHadith: async (id: string, lang: string) => {
          const r = (await fetchHadith(id, lang)) as { ar: unknown; tr?: { text: string } } | null
          return r?.tr ? { ...r, tr: { ...r.tr, text: `${r.tr.text} ` } } : r
        },
        fetchMeaning: async (id: string, lang: string) => {
          const p = (await fetchMeaning(id, lang)) as { meaning?: { text: string } } | null
          return p?.meaning ? { ...p, meaning: { ...p.meaning, text: p.meaning.text.slice(1) } } : p
        },
      })
      await changed.need([items.ayat, items.hadith.map((id) => ({ id }))])
      for (const q of items.ayat) expect(changed.ayah(q).s, q).toBe('none')
      for (const id of items.hadith) expect(changed.hadith(id).s, id).toBe('none')
      // another language's row is not this language's
      const other = createReaderLang({ langData: ur, fetchHadith: (id: string) => fetchHadith(id, 'tr'), fetchMeaning: (id: string) => fetchMeaning(id, 'tr') })
      await other.need([items.ayat, items.hadith.map((id) => ({ id }))])
      expect(items.hadith.filter((id) => other.hadith(id).s === 'ok')).toEqual([])
      expect(items.ayat.filter((q) => other.ayah(q).s === 'ok')).toEqual([])
      // and a server that does not answer
      const off = createReaderLang({ langData: ur, fetchHadith: async () => null, fetchMeaning: async () => null })
      await off.need([items.ayat, items.hadith.map((id) => ({ id }))])
      expect([...items.ayat.map((q) => off.ayah(q).s), ...items.hadith.map((id) => off.hadith(id).s)].every((s) => s === 'none')).toBe(true)
    },
    180_000,
  )
})

describe('the views: the server’s text as it came, with its source, once in a step', () => {
  // a DOM helper of the lessons' shape over plain objects (no DOM in the unit run)
  type El = { tag: string; attrs: Record<string, unknown>; kids: El[]; style: Record<string, string>; text?: string }
  const h = (tag: string, attrs: Record<string, unknown> | null, ...kids: unknown[]): El => {
    const a = { ...(attrs ?? {}) }
    const text = typeof a.text === 'string' ? a.text : undefined
    delete a.text
    return { tag, attrs: a, kids: kids.flat().filter((k): k is El => !!k && typeof k === 'object'), style: {}, ...(text != null ? { text } : {}) }
  }
  const all = (e: El): El[] => [e, ...e.kids.flatMap(all)]
  const t = { full: 'The full text, as in HadeethEnc', hadithSrc: (x: { id: string; en: { version: string } }) => `HadeethEnc · version ${x.en.version} · no. ${x.id}`, openHadith: 'Open in HadeethEnc' }
  const labels = { meaningMine: 'Meaning in your language', quranEncEdition: 'Encyclopedia of the Noble Quran, version {v}', meaningFootnotes: 'Footnotes', meaningArchive: 'Ayat project archive' }
  const data: LangData = {
    lang: 'ur',
    ayat: { 'quran:5:6': { shown: 'ur', src: 'quranenc', key: 'urdu_junagarhi', version: '1.1.3', translator: 'T', sha: { text: sha16('MEANING'), footnotes: sha16('NOTES') } }, 'quran:1:1': { shown: 'en' } },
    hadith: { '3534': { shown: 'ur', src: 'hadeethenc', version: 'v1.36.0', sha: { text: sha16('HADITH') } }, '3100': { shown: 'ar' } },
    count: { ayat: { human: 1, en: 1 }, hadith: { human: 1, en: 0, ar: 1 }, parts: { en: 0, ar: 0 } },
  }

  it('a hadith’s translation whole with its source line and link, once in a step; FALLBACK where the language has none', async () => {
    const asked: string[] = []
    const RL = createReaderLang({
      langData: data,
      fetchHadith: async (id: string, lang: string) => (asked.push(`${id}:${lang}`), { ar: { text: 'ع' }, tr: { lang: 'ur', text: 'HADITH', version: 'v1.36.0', url: 'https://hadeethenc.com/ur/browse/hadith/3534' } }),
      fetchMeaning: async () => null,
    })
    const spoken: unknown[] = []
    const V = readerLangViews({ RL, h, tag: 'ur', dir: 'rtl', labels, creditUrl: (k: string) => `https://quranenc.com/ur/browse/${k}`, listen: (s: unknown) => (spoken.push(s), null) })
    expect(V.hadith('3100', t, { id: '3100' })).toBe(FALLBACK)
    expect(V.hadith('3534', t, { id: '3534' }).attrs['aria-busy']).toBe('true') // while it comes
    V.resetStep()
    await needBoth(null, RL.need([{ id: '3534' }, { id: '3100' }, 'quran:1:1']))
    expect(asked).toEqual(['3534:ur'])
    const el = V.hadith('3534', t, { id: '3534' }, { arText: 'ع' }) as El
    const text = all(el).find((x) => x.attrs['data-ref'] === 'hadith:3534')!
    expect([text.text, text.attrs.lang, text.attrs.dir, text.attrs['data-lang']]).toEqual(['HADITH', 'ur', 'rtl', 'ur'])
    expect(all(el).find((x) => x.tag === 'a')!.attrs.href).toBe('https://hadeethenc.com/ur/browse/hadith/3534')
    expect(all(el).map((x) => x.text).filter(Boolean)).toEqual(['The full text, as in HadeethEnc', 'HADITH', 'HadeethEnc · version v1.36.0 · no. 3534', 'Open in HadeethEnc'])
    expect(spoken).toEqual([{ kind: 'speak', text: 'HADITH', lang: 'ur', role: 'hadith-translation', guard: { quotes: ['ع'] } }])
    expect(V.hadith('3534', t, { id: '3534' })).toBeNull() // once in the step
    V.resetStep()
    expect((V.hadith('3534', t, { id: '3534' }, { fold: true }) as El).tag).toBe('details')
  })

  it('an ayah’s meaning as the Mushaf reader’s panel shows it; Sahih International kept where the language has none', async () => {
    const RL = createReaderLang({
      langData: data,
      fetchHadith: async () => null,
      fetchMeaning: async (id: string, lang: string) => ({ id, meaning: { lang, text: 'MEANING', translator: 'T', version: '1.1.3', footnotes: 'NOTES', source_key: 'urdu_junagarhi' } }),
    })
    const V = readerLangViews({ RL, h, tag: 'ur', dir: 'rtl', labels, creditUrl: (k: string) => `https://quranenc.com/ur/browse/${k}`, listen: null })
    await RL.need(['quran:5:6', 'quran:1:1'])
    expect(V.ayahBlock({ id: 'quran:1:1' })).toBe(FALLBACK)
    expect(V.ayahLine({ id: 'quran:1:1' }, 'span', 'rl-line')).toBe(FALLBACK)
    const el = V.ayahBlock({ id: 'quran:5:6' }) as El
    expect(all(el).map((x) => x.text).filter(Boolean)).toEqual(['Meaning in your language · T', 'MEANING', 'Encyclopedia of the Noble Quran, version 1.1.3', 'Footnotes', 'NOTES'])
    expect(all(el).find((x) => x.tag === 'a')!.attrs.href).toBe('https://quranenc.com/ur/browse/urdu_junagarhi')
    const line = V.ayahLine({ id: 'quran:5:6' }, 'span', 'rl-line') as El
    expect([line.text, line.attrs['data-ref'], line.attrs['data-field'], line.style.display]).toEqual(['MEANING', 'quran:5:6', 'meaning', 'block'])
    expect(all(V.ayahCredit([{ id: 'quran:1:1' }, { id: 'quran:5:6' }]) as El).map((x) => x.text).filter(Boolean)).toEqual(['Meaning in your language · T', ' · ', 'Encyclopedia of the Noble Quran, version 1.1.3'])
    expect(V.ayahText({ id: 'quran:5:6' })).toBe('MEANING')
  })
})

describe('the Arabic excerpts are as in the release 1.2 build (9a44ce3f)', () => {
  const sha256 = (rel: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex')
  it('the lessons’ data (each excerpt’s position and hash) and the texts’ cutter are unchanged', () => {
    expect(sha256('web/src/lessons/wudu-data.json')).toBe('a2ad94282f2df4b9565208c1f0d344fccc7e9e231e50163bd20742e797884933')
    expect(sha256('web/src/lessons/prayer-data.json')).toBe('f968854b0d5bb1cfff5b4a99b7e1f6256345d683b1ddf15b0b2e2dd47e98b79c')
    expect(sha256('web/src/lessons/texts.js')).toBe('d2a3adae7fcc3e0cbdf3e04192937b6742b9d18722c97ee23d3d2d7ea39efcf4')
  })

  let old: ((rel: string) => string) | null = null
  try {
    execFileSync('git', ['cat-file', '-e', '9a44ce3f^{commit}'], { cwd: ROOT, stdio: 'ignore' })
    old = (rel) => execFileSync('git', ['show', `9a44ce3f:${rel}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })
  } catch {
    old = null
  }
  it.skipIf(!old)('every line of the two renderers that draws an Arabic text, its grade or its takhrij is kept as it was', () => {
    // the two lessons of the release 1.2 build (the Hajj lesson came after it)
    for (const id of ['wudu', 'prayer']) {
      const rel = `web/src/lessons/${id}/lesson.js`
      const now = new Set(read(rel).split('\n'))
      const arLines = old!(rel).split('\n').filter((l) => /hadithText\([^)]*'ar'|ayahPart\(A, 'text'|function sourceLine|TX\.hadith\(id, lang, 'grade'\)|data-field': 'grade'|data-field': 'attribution'/.test(l))
      expect(arLines.length, id).toBeGreaterThan(5)
      for (const l of arLines) expect(now.has(l), `${id}: ${l.trim()}`).toBe(true)
    }
  })
})
