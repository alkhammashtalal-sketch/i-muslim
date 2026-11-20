// The tafsir in the reader's language (add-on 0072-add160 §أ1; CLAUDE.md §1, the first rule), in Talal's order:
// al-Mukhtasar where the language has it (Italian's, stored since reply 0031-add14, is served now), else the human
// footnotes of the language's QuranEnc translation on that ayah (web/src/quran/tafsir-place.ts, shown by ReviewedBox
// with its translator, version and link), else al-Muyassar by method 2 (not here). Held:
//   - every footnote shown is, byte for byte, the QuranEnc row's footnote for that ayah in the version served, from the
//     source file through D1 (meaningsOf, what /api/passage sends) to the panel's choice;
//   - Italian al-Mukhtasar is served verbatim from the rows next was loaded with (mokhtasar-qe.sql);
//   - no language loses what it showed at 9a44ce3f (the 1.2 build).
// The source files are outside git (data/raw, data/processed): those parts run where they are.
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { meaningsOf } from '../src/meaning'
import { handleReader } from '../src/reader'
import { LANG_REGISTRY } from '../../shared/langs'
import { meaningExcluded } from '../../shared/meaning-exclusions'
import { tafsirPlace, translatorFootnotes } from '../../web/src/quran/tafsir-place'
import served from '../../data/served-langs.json'
// @ts-expect-error a plain .mjs script
import { readsEnglish, stagedProblems } from '../../scripts/ingest/quranenc-staged-check.mjs'
import { SqliteD1 } from './d1-sqlite'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RAW = path.join(ROOT, 'data/raw/quranenc')
const MOK = path.join(ROOT, 'data/raw/quranenc-mokhtasar')
const PROCESSED = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : path.join(ROOT, 'data/processed')
const MIG = (f: string) => fs.readFileSync(path.join(ROOT, 'worker/migrations', f), 'utf8')
const HAVE_RAW = fs.existsSync(path.join(RAW, 'MANIFEST.json'))

type Ayah = { sura: string | number; aya: string | number; translation: string; footnotes?: string | null }
const readSura = (dir: string, s: number): Ayah[] => {
  const j = JSON.parse(fs.readFileSync(path.join(dir, `${s}.json`), 'utf8'))
  return j.result ?? j
}

// At 9a44ce3f (the 1.2 build): the languages with al-Mukhtasar shown (data/served-langs.json then), and the reader's
// own fixed parts in the tafsir place.
const MUKHTASAR_AT_1_2 = {
  fr: 'french_mokhtasar', es: 'spanish_mokhtasar', tr: 'turkish_mokhtasar', id: 'indonesian_mokhtasar', hi: 'hindi_mokhtasar', fa: 'persian_mokhtasar', ps: 'pashto_mokhtasar',
  ug: 'uyghur_mokhtasar', ku: 'kurdish_mokhtasar', zh: 'chinese_mokhtasar', ta: 'tamil_mokhtasar', ml: 'malayalam_mokhtasar', ff: 'fulani_mokhtasar', ja: 'japanese_mokhtasar',
  vi: 'vietnamese_mokhtasar', th: 'thai_mokhtasar', km: 'khmer_mokhtasar', tl: 'tagalog_mokhtasar', bs: 'bosnian_mokhtasar', sr: 'serbian_mokhtasar', az: 'azeri_mokhtasar',
  uz: 'uzbek_mokhtasar', ky: 'kyrgyz_mokhtasar', si: 'sinhalese_mokhtasar', te: 'telugu_mokhtasar', as: 'assamese_mokhtasar', bn: 'bengali_mokhtasar',
} as const
// The languages with no al-Mukhtasar (the task's list): their QuranEnc meaning's footnotes take its place.
const NO_MUKHTASAR = ['en', 'ur', 'ms', 'ru', 'sw', 'ha', 'de', 'so', 'am', 'yo', 'pt'] as const

describe('the tafsir place in the reader’s language (add-on 0072-add160 §أ1)', () => {
  it('the order: al-Mukhtasar alone where it is; else the footnotes, then the reviewed al-Muyassar; else nothing new', () => {
    expect(tafsirPlace({ mukhtasar: true, footnotes: true, reviewed: true })).toEqual(['mukhtasar'])
    expect(tafsirPlace({ mukhtasar: true, footnotes: false, reviewed: false })).toEqual(['mukhtasar'])
    expect(tafsirPlace({ mukhtasar: false, footnotes: true, reviewed: true })).toEqual(['footnotes', 'reviewed'])
    expect(tafsirPlace({ mukhtasar: false, footnotes: true, reviewed: false })).toEqual(['footnotes'])
    // as at 1.2: the reviewed translation where there is no al-Mukhtasar, and nothing where there is neither
    expect(tafsirPlace({ mukhtasar: false, footnotes: false, reviewed: true })).toEqual(['reviewed'])
    expect(tafsirPlace({ mukhtasar: false, footnotes: false, reviewed: false })).toEqual([])
  })

  it('only a QuranEnc meaning’s own footnotes, verbatim; none from the Ayat archive (Malay, Bengali) or blanks', () => {
    const fn = '[1] note\n[2] autre'
    expect(translatorFootnotes({ lang: 'sw', text: 't', translator: 'X', version: '1.0.5', footnotes: fn, source_key: 'swahili_rwwad' })).toEqual({ lang: 'sw', text: fn, translator: 'X', version: '1.0.5', source_key: 'swahili_rwwad' })
    expect(translatorFootnotes({ lang: 'ms', text: 't', translator: 'Basmeih' })).toBeNull()
    expect(translatorFootnotes({ lang: 'ur', text: 't', translator: 'X', version: '1', footnotes: '  \n', source_key: 'urdu_junagarhi' })).toBeNull()
    expect(translatorFootnotes({ lang: 'ur', text: 't', translator: 'X', version: '1', footnotes: null, source_key: 'urdu_junagarhi' })).toBeNull()
    expect(translatorFootnotes(undefined)).toBeNull()
  })

  it('the languages with no al-Mukhtasar are those of the task; English and Malay have no QuranEnc meaning (no footnotes)', () => {
    const none = LANG_REGISTRY.filter((l) => l.code !== 'ar' && !l.mokhtasar).map((l) => l.code)
    expect(none.sort()).toEqual([...NO_MUKHTASAR].sort())
    for (const c of ['en', 'ms']) expect(LANG_REGISTRY.find((l) => l.code === c)!.meanings).toBe('ksu')
  })

  // Each language's QuranEnc rows, loaded into D1 as quranenc-build.mjs and load-translations.mjs write them, read
  // back by meaningsOf (what /api/passage/:id?ml= sends), then the panel's choice.
  it.runIf(HAVE_RAW)('every footnote shown is the QuranEnc row’s footnote for that ayah, in the version served', async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(RAW, 'MANIFEST.json'), 'utf8')) as { keys: Record<string, { version: string }> }
    const db = new DatabaseSync(':memory:')
    db.exec(MIG('0005_ayah_translations.sql'))
    db.exec(MIG('0007_meaning_versions.sql'))
    const ins = db.prepare('INSERT INTO ayah_translations (lang, sura, aya, text, translator, version, footnotes, source_key) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    const env = { DB: new SqliteD1(db) } as unknown as Env
    const counts: Record<string, number> = {}
    for (const code of NO_MUKHTASAR) {
      const e = LANG_REGISTRY.find((l) => l.code === code)!
      if (e.meanings !== 'quranenc' || !e.quranenc) continue
      const key = e.quranenc
      const version = manifest.keys[key].version
      expect(served.langs.find((l) => l.code === code)!.meanings.source).toBe(`quranenc.com (ط): ${key} v${version}`)
      const dir = path.join(RAW, key)
      let shown = 0
      for (let s = 1; s <= 114; s++) {
        const rows = readSura(dir, s)
        for (const a of rows) ins.run(code, Number(a.sura), Number(a.aya), a.translation, 'T', version, a.footnotes?.trim() ? a.footnotes : null, key)
        const got = await meaningsOf(env, rows.map((a) => `quran:${a.sura}:${a.aya}`), code)
        for (const a of rows) {
          const m = got.get(`quran:${a.sura}:${a.aya}`)
          const fn = translatorFootnotes(m)
          // a meaning hidden by shared/meaning-exclusions.json (decisions-1.3 #202 (ب)) takes its footnotes with it
          if (meaningExcluded(code, Number(a.sura), Number(a.aya), key)) {
            expect(m, `${code} ${a.sura}:${a.aya}`).toBeUndefined()
            continue
          }
          if (!a.footnotes?.trim()) {
            expect(fn, `${code} ${a.sura}:${a.aya}`).toBeNull()
            continue
          }
          expect(fn?.text, `${code} ${a.sura}:${a.aya}`).toBe(a.footnotes)
          expect(fn?.version).toBe(version)
          expect(fn?.source_key).toBe(key)
          expect(tafsirPlace({ mukhtasar: false, footnotes: !!fn, reviewed: false })).toEqual(['footnotes'])
          shown++
        }
      }
      counts[code] = shown
    }
    // the ayat whose barrier closes (scripts/audit/lang-barrier.mjs counts the same)
    // (ha 1,074: 27:48 and 27:54 carry a footnote and their meanings are hidden, decisions-1.3 #202 (ب))
    expect(counts).toEqual({ ur: 4813, ru: 73, sw: 55, ha: 1074, de: 28, so: 1137, am: 33, yo: 894, pt: 1972 })
  }, 120_000)

  const SQL = path.join(PROCESSED, 'mokhtasar-qe.sql')
  it.runIf(fs.existsSync(SQL) && fs.existsSync(path.join(MOK, 'italian_mokhtasar')))('Italian al-Mukhtasar: every ayah served verbatim from the rows next holds', async () => {
    const db = new DatabaseSync(':memory:')
    db.exec(MIG('0010_tafsir_translations.sql'))
    for (const st of fs.readFileSync(SQL, 'utf8').split(/;\n(?=INSERT|$)/)) if (st.includes("'italian_mokhtasar')")) db.exec(st.trim().replace(/;?$/, ';'))
    const env = { DB: new SqliteD1(db), MUKHTASAR_QURANENC: 'true', MUKHTASAR_PUBLIC: 'false' } as unknown as Env
    let n = 0
    let version = ''
    for (let s = 1; s <= 114; s++)
      for (const a of readSura(path.join(MOK, 'italian_mokhtasar'), s)) {
        const url = new URL(`https://i-muslim.test/api/mukhtasar/${a.sura}/${a.aya}?lang=it`)
        const res = (await handleReader(new Request(url), env, url))!
        const body = (await res.json()) as { text: string; lang: string; source: string; version: string; source_key: string }
        expect(body.text, `${a.sura}:${a.aya}`).toBe(a.translation)
        expect(body).toMatchObject({ lang: 'it', source: 'quranenc', source_key: 'italian_mokhtasar' })
        version ||= body.version
        expect(body.version).toBe(version)
        n++
      }
    expect(n).toBe(6236)
    expect(version).toMatch(/^\d+\.\d+\.\d+$/)
  }, 120_000)

  it('no language loses what it showed at 9a44ce3f', async () => {
    // al-Mukhtasar: every language that had it has the same key, and Italian is added
    const now = Object.fromEntries(served.langs.filter((l) => typeof l.mukhtasar === 'string' && l.code !== 'ar').map((l) => [l.code, l.mukhtasar]))
    expect(now).toEqual({ ...MUKHTASAR_AT_1_2, it: 'italian_mokhtasar' })
    // the meanings: every language still has all 6,236 ayat; Circassian, added by add-on 0072-add216 §1, has what QuranEnc
    // has so far (suras 1–3, PARTIAL_216 in scripts/ingest/quranenc-fetch.mjs)
    for (const l of served.langs) expect(l.meanings.rows, l.code).toBe(l.code === 'kbd' ? 640 : 6236)
    // the route serves every language it served then, and Italian
    const db = new DatabaseSync(':memory:')
    db.exec(MIG('0010_tafsir_translations.sql'))
    const ins = db.prepare('INSERT INTO tafsir_translations (source, lang, sura, aya, text, version, source_key) VALUES (?, ?, ?, ?, ?, ?, ?)')
    for (const [code, key] of Object.entries(now)) ins.run('quranenc', code, 1, 1, `${code} text`, '1.0.0', key)
    const env = { DB: new SqliteD1(db), MUKHTASAR_QURANENC: 'true', MUKHTASAR_PUBLIC: 'false' } as unknown as Env
    for (const code of Object.keys(now)) {
      const url = new URL(`https://i-muslim.test/api/mukhtasar/1/1?lang=${code}`)
      const res = (await handleReader(new Request(url), env, url))!
      expect(((await res.json()) as { text: string }).text, code).toBe(`${code} text`)
    }
    // the panel keeps al-Muyassar and al-Saʿdi in Arabic, Ibn Kathir, English Ibn Kathir in English, «بسّط لي» and the
    // reviewed al-Muyassar where they were (the footnotes are added in ReviewedBox, nothing removed)
    const sheet = fs.readFileSync(path.join(ROOT, 'web/src/quran/AyahSheet.tsx'), 'utf8')
    for (const s of ["getKatheerEn(sura, aya)", "if (!open || lang !== 'en' || katheerEn?.id === id) return", '<ExplainBox id={id}', '<ReviewedBox id={id} sourceUrl={muyassar.url}', "{ value: 'muyassar', label: r.muyassar }", "{ value: 'saadi', label: r.saadi }"])
      expect(sheet, s).toContain(s)
  })

  // Somali 1.0.27 (staged, final-1.2 decision 7) is held: its 1:1 is in English. Vietnamese 1.0.10 passes.
  it('the check that holds Somali 1.0.27: its 1:1 reads as English; the Somali and Vietnamese ayat do not', () => {
    expect(readsEnglish('In the name of Allāh [1], the Most Compassionate, the Most Merciful.')).toBe(true)
    expect(readsEnglish('[1] Allāh is the supreme and uniquely proper Name of God. Linguistically, it is a proper, underived Name belonging exclusively to the One Almighty God')).toBe(true)
    expect(readsEnglish('1. Waxaan Ku billaabi Magaca Alle, Naxariistaha (Naxariis guud ahaaneed), Naxariista badan.')).toBe(false)
    expect(readsEnglish('Nhân danh Allah, Đấng Rất Mực Độ Lượng, Đấng Rất Mực Khoan Dung.')).toBe(false)
  })
  const STAGING = path.join(ROOT, 'data/raw/staging-1.3/quranenc')
  it.runIf(HAVE_RAW && fs.existsSync(STAGING))('the staged versions: Vietnamese 1.0.10 passes; Somali 1.0.27 fails on 1:1 only; today’s versions pass', () => {
    const load = (dir: string) => {
      const m = new Map<string, Ayah>()
      for (let s = 1; s <= 114; s++) for (const a of readSura(dir, s)) m.set(`${Number(a.sura)}:${Number(a.aya)}`, a)
      return m
    }
    for (const [lang, key] of [['vi', 'vietnamese_rwwad'], ['so', 'somali_yacob']] as const) {
      const dir = path.join(STAGING, lang, key)
      const sm = JSON.parse(fs.readFileSync(path.join(dir, 'MANIFEST.json'), 'utf8'))
      const today = load(path.join(RAW, key))
      const why = stagedProblems(lang, today, load(dir), sm.files, dir) as string[]
      if (lang === 'vi') expect(why).toEqual([])
      else expect(why.map((x) => x.split(':').slice(0, 3).join(':'))).toEqual(['1:1: the text is in English', '1:1: the footnote is in English'])
      // today's version (what next was loaded from) passes the same checks of its text
      expect((stagedProblems(lang, today, today, {}, '') as string[]).filter((x) => !/files in the MANIFEST/.test(x))).toEqual([])
    }
  })
})
