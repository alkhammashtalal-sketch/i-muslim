// Add-on 0072-add216 §1 (Talal, 20 November 2026 16:22, «نعم»; decision 230 (أ) of 1.3): the 16 languages with a human
// translation of the meanings in QuranEnc whose machine interface failed the model quality test are added to the
// any-language layer with the English interface and no paid call:
//   - the flag (shared/world-langs.ts englishUi, isPaidWorldLang): listed, but no pack, no interface part, no on-demand
//     text, no warm-up, no «اشرح لي بلغتي» in them, so nothing of the $35 (or the $50) is spent for them; no model is
//     reached (the AI binding below throws);
//   - the picker: each by its own name, N'Ko right to left, with the English interface and no layout of its own;
//   - the content: QuranEnc's meanings in the language itself (the seven new keys of KEYS_216 and the nine of
//     KEYS_ADD60), HadeethEnc where the app has its rows, else as any language without them.
import fs from 'node:fs'
import path from 'node:path'
import { readyUi } from '../../web/src/anylang/ready-ui'
import { describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import extra from '../../scripts/anylang/extra-langs.json'
import full from '../../shared/world-langs.json'
import served from '../../data/served-langs.json'
import { isEnglishUi, isPaidWorldLang, isWorldLang, LISTED_WORLD, PAID_WORLD, supportOf, worldLang, type WorldLangFull } from '../../shared/world-langs'
import { handleAnylang } from '../src/anylang/routes'
import { handleWarm, markPassed } from '../src/anylang/warm'
import { explainLangOk } from '../src/explain'
import { MEANING_LANGS } from '../src/meaning'
import { daySeqsIn, HADITH_LANGS, langOf } from '../src/hadith'
import { ADD216 } from '../../scripts/ingest/lib/hadeethenc-langs.mjs'
import { KEYS, KEYS_216, KEYS_ADD60 } from '../../scripts/ingest/quranenc-fetch.mjs'
import { activateWorld } from '../../web/src/anylang/overlay'
import { STATIC_UI_COMPLETE } from '../../shared/static-ui'
import { contentDir, isServed, MEANINGS_ONLY, nativeName, servedRows, worldRows } from '../../web/src/v2/lang/served'
import { searchLangs } from '../../web/src/v2/lang/search'
import { hisnRow, type HisnFile } from '../../web/src/v2/daily/adhkar/hisn-model'
import { firstRunLanguage } from '../../web/src/v2/lang/first-run'

const ROOT = path.resolve(import.meta.dirname, '../..')
const SIXTEEN = ['aa', 'ak', 'dag', 'ff', 'ilp', 'kbd', 'ko', 'lg', 'ln', 'luy', 'mdh', 'mos', 'nqo', 'om', 'rn', 'yao']
const FULL = full.langs as readonly WorldLangFull[]
const row = (c: string) => FULL.find((l) => l.code === c)!

// No model may be reached, and no D1 row read or written, for any of the 16.
let touched = 0
const env = {
  AI: {
    run: async () => {
      touched++
      throw new Error('a model was called')
    },
  },
  DB: new Proxy({}, { get: () => () => ((touched++, { bind: () => ({}) })) }),
  IP_SALT: 'x',
} as unknown as Env

describe('the flag: listed with the English interface, no paid call (add216 §1)', () => {
  it('the 16, and only they, are English-interface; all are listed; none passed the model quality test', () => {
    expect(Object.keys(extra.englishUi.langs).sort()).toEqual(SIXTEEN)
    expect(FULL.filter((l) => l.englishUi).map((l) => l.code).sort()).toEqual(SIXTEEN)
    for (const c of SIXTEEN) {
      expect(row(c).listed, c).toBe(true)
      expect(row(c).quality?.pass, c).toBe(false)
      expect(isWorldLang(c), c).toBe(true)
      expect(isEnglishUi(c), c).toBe(true)
      expect(isPaidWorldLang(c), c).toBe(false)
    }
    // the 80 of decision 143 stay the layer's paid languages; the list is 128 with the 32
    expect(PAID_WORLD).toHaveLength(80)
    expect(LISTED_WORLD).toHaveLength(96)
    expect(full.counts.englishUi).toBe(16)
    expect(PAID_WORLD.every((l) => !SIXTEEN.includes(l.code) && isPaidWorldLang(l.code))).toBe(true)
  })
  it('each has a human translation of the meanings in QuranEnc: the key of the survey where the official list lacks it', () => {
    // the app's key where it served the language before (Fula among the 27, the rest of add60), else KEYS_216
    const add60 = { ...(KEYS as Record<string, string>), ...(KEYS_ADD60 as Record<string, string>) }
    const k216 = KEYS_216 as Record<string, string>
    expect(Object.keys(k216).sort()).toEqual(['dag', 'ilp', 'kbd', 'ko', 'lg', 'luy', 'yao'])
    // Korean: the whole translation (korean_hamid), since Rowad's has no text for suras 14–35
    expect(k216.ko).toBe('korean_hamid')
    // the first run (web/src/v2/lang/first-run.ts; decision 239 (أ) of 1.3): all 16 as the nine of add-on 0072-add62 §2,
    // the English interface and the content in the language itself
    for (const c of SIXTEEN) {
      const want = { lang: 'en', content: c }
      expect(firstRunLanguage([c === 'ko' ? 'ko-KR' : c], 'Europe/Amsterdam'), c).toEqual(want)
      expect(firstRunLanguage([`${c}-SA`], 'Asia/Riyadh').lang, c).toBe('ar')
    }
    for (const c of SIXTEEN) {
      const key = (extra.englishUi.langs as Record<string, string | null>)[c]
      expect(key ?? add60[c], c).toBeTruthy()
      if (key) expect(k216[c], c).toBe(key)
      else expect(add60[c], c).toBeTruthy()
      expect(row(c).quranenc, c).toContain(key ?? add60[c])
      // the tier by the sources: A with HadeethEnc, else B
      expect(row(c).tier, c).toBe(row(c).hadeethenc ? 'A' : 'B')
    }
  })
  it('the routes answer «bad_input» before any model or D1 row: no pack, no interface part, no text, no rich text', async () => {
    touched = 0
    for (const c of SIXTEEN) {
      const get = async (p: string) => (await handleAnylang(new Request(`https://x.test${p}`), env, new URL(`https://x.test${p}`)))!
      const post = async (p: string, body: unknown) => (await handleAnylang(new Request(`https://x.test${p}`, { method: 'POST', body: JSON.stringify(body) }), env, new URL(`https://x.test${p}`)))!
      for (const res of [
        await get(`/api/anylang/pack?lang=${c}`),
        await get(`/api/anylang/ui?lang=${c}&part=0`),
        await post('/api/anylang/text', { kind: 'salaf', id: '1', lang: c }),
        await post('/api/anylang/text', { kind: 'muyassar', id: 'quran:1:1', lang: c }),
        await post('/api/anylang/names', { id: '1.meaning.0', lang: c }),
        await post('/api/anylang/lessons', { id: 'view:0123abcd:1:ruling', lang: c }),
        await post('/api/anylang/adhkar', { id: 'mq:waking-1:note', lang: c }),
      ]) {
        expect(res.status, c).toBe(400)
        expect(await res.json(), c).toEqual({ error: 'bad_input' })
      }
    }
    expect(touched).toBe(0)
  })
  it('the warm-up never takes them, and their absence does not hold the warm-up’s phases', async () => {
    touched = 0
    for (const c of SIXTEEN)
      for (const phase of ['ui', 'content', 'seal']) {
        const res = await handleWarm(new Request('https://x.test/api/admin/anylang-warm', { method: 'POST', body: JSON.stringify({ lang: c, phase, at: 0 }) }), env)
        expect(res.status, c).toBe(400)
      }
    expect(touched).toBe(0)
    // markPassed reads PAID_WORLD: «*» is written once the 80 passed, whatever the 16
    const src = fs.readFileSync(path.join(ROOT, 'worker/src/anylang/warm.ts'), 'utf8')
    expect(src).not.toMatch(/LISTED_WORLD/)
    expect(typeof markPassed).toBe('function')
    expect(fs.readFileSync(path.join(ROOT, 'scripts/anylang/warm.ts'), 'utf8')).not.toMatch(/LISTED_WORLD/)
  })
  it('«اشرح لي بلغتي» is not written in them (English’s instead)', () => {
    for (const c of SIXTEEN) expect(explainLangOk(c), c).toBe(false)
    expect(explainLangOk(PAID_WORLD[0].code)).toBe(true)
  })
  it('the app asks nothing of the layer for them: no pack, no layout, no machine text', () => {
    const app = fs.readFileSync(path.join(ROOT, 'web/src/App.tsx'), 'utf8')
    // release 1.3.1: a language whose interface the app carries (anylang/ready-ui.ts) reads it from the build, nothing from the layer
    expect(app).toMatch(/if \(!isPaidWorldLang\(world\)\) \{[\s\S]*?if \(!world \|\| !readyUi\(world\)\) return[\s\S]*?loadReadyUi\(world\)[\s\S]*?\n    \}\n    let live = true\n\s+dropOthers/)
    for (const f of ['web/src/anylang/AnyText.tsx', 'web/src/anylang/AnyRich.tsx']) expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).toContain('const world = isPaidWorldLang(chosen) ? chosen : null')
    expect(fs.readFileSync(path.join(ROOT, 'web/src/trust/ExplainBox.tsx'), 'utf8')).toContain('isPaidWorldLang(world) ? world : lang')
    expect(fs.readFileSync(path.join(ROOT, 'web/src/lessons/lesson-host.tsx'), 'utf8')).toContain('isPaidWorldLang(world) ? richSlot : undefined')
    // English's frame: no strings, digits or direction of its own (N'Ko's interface stays English, left to right)
    // (release 1.3.1: but for those whose interface the app carries: ready-ui/ or a complete static pack)
    for (const c of SIXTEEN.filter((x) => !readyUi(x) && !STATIC_UI_COMPLETE.includes(x))) expect(activateWorld(c), c).toBeNull()
    expect(activateWorld(null)).toBeNull()
  })
})

describe('the picker: each by its own name (add216 §1)', () => {
  const OWN: Record<string, string> = {
    aa: 'Qafar', ak: 'Akan', dag: 'Dagbanli', ff: 'Pulaar', ilp: 'Iranun', kbd: 'Адыгэбзэ', ko: '한국어', lg: 'Luganda',
    ln: 'Lingála', luy: 'Luluhia', mdh: 'Magindanawn', mos: 'Mòoré', nqo: 'ߒߞߏ', om: 'Oromoo', rn: 'Ikirundi', yao: 'Ciyaawo',
  }
  it('the world list names each in itself, in its script; N’Ko right to left, the rest left to right', () => {
    for (const c of SIXTEEN) expect(worldLang(c)?.native, c).toBe(OWN[c])
    expect(worldLang('nqo')).toMatchObject({ script: 'Nkoo', dir: 'rtl' })
    expect(worldLang('ko')).toMatchObject({ script: 'Hang', dir: 'ltr' })
    expect(worldLang('kbd')).toMatchObject({ script: 'Cyrl', dir: 'ltr' })
    for (const c of SIXTEEN.filter((x) => x !== 'nqo')) expect(worldLang(c)?.dir, c).toBe('ltr')
    // the content's direction (the N'Ko meanings) is read from the translation's own letters
    expect(contentDir('nqo')).toBe('rtl')
  })
  it('each is in the list once: served ones in the meanings group by their own name, any other under «لغات أخرى»', () => {
    const rows = servedRows('en')
    const world = worldRows('en')
    for (const c of SIXTEEN) {
      const n = rows.filter((r) => r.code === c).length + world.filter((r) => r.code === c).length
      expect(n, c).toBe(1)
      if (isServed(c)) {
        // Fula is one of the 27 (the first group, as before); the rest in the meanings group
        expect(MEANINGS_ONLY.has(c), c).toBe(c !== 'ff')
        expect(nativeName(c), c).toBeTruthy()
      } else expect(world.find((r) => r.code === c)?.native, c).toBe(OWN[c])
    }
  })
  it('found by its English name in the search', () => {
    expect(searchLangs('Korean', 'en')[0]?.row.code).toBe('ko')
    expect(searchLangs('Oromo', 'en')[0]?.row.code).toBe('om')
  })
})

describe('the content: the language’s own human translation where there is one (add216 §1)', () => {
  const SERVED = new Map(served.langs.map((l) => [l.code, l]))
  it('the meanings: all 16 served from their QuranEnc key, 6,236 ayat (Circassian: the 640 of suras 1–3 QuranEnc has); the support language is the language itself', () => {
    const add60 = { ...(KEYS as Record<string, string>), ...(KEYS_ADD60 as Record<string, string>) }
    const k216 = KEYS_216 as Record<string, string>
    for (const c of SIXTEEN) {
      const s = SERVED.get(c)
      expect(s, c).toBeTruthy()
      expect(s!.meanings.rows, c).toBe(c === 'kbd' ? 640 : 6236)
      expect(s!.meanings.source, c).toContain(`quranenc.com (ط): ${k216[c] ?? add60[c]} v`)
      expect(MEANING_LANGS as readonly string[], c).toContain(c)
      expect(supportOf(c), c).toBe(c)
      expect(row(c).meanings, c).toBe(true)
    }
  })
  it('the hadiths: HadeethEnc’s rows where the app has them, else the badge says they are in Arabic', () => {
    // Fula among the 21 of reply 0033-add2; ak, ln, mos, om, rn and yao since decision 235 (ب) (ADD216, fetched
    // 20 November 2026, data/processed/hadith-langs-add216.sql for next); the other nine are not in HadeethEnc
    const OWN: Record<string, number> = { ak: 73, ln: 127, mos: 723, om: 567, rn: 185, yao: 79 }
    expect([...ADD216].sort()).toEqual(Object.keys(OWN).sort())
    for (const c of SIXTEEN) {
      const s = SERVED.get(c)!
      if (s.hadith.explained > 0) expect(s.badges, c).not.toContain('hadith-ar')
      else expect(s.badges, c).toContain('hadith-ar')
      // the worker serves a language's own rows (GET /api/hadith/:id?lang=, the day, the widgets) only when listed
      expect((HADITH_LANGS as readonly string[]).includes(c), c).toBe(c === 'ff' || c in OWN)
      expect(langOf(c), c).toBe(c === 'ff' || c in OWN ? c : 'ar')
      if (c in OWN) expect(s.hadith.rows, c).toBe(OWN[c])
      // the day's hadith in the language: only among those it has (hadith-day-langs.json)
      if (c === 'ff' || c in OWN) expect(daySeqsIn(c).length, c).toBeGreaterThan(40)
    }
    expect(SERVED.get('ff')!.hadith.explained).toBeGreaterThan(0)
  })
  it('Hisn al-Muslim: the language’s own file where one is built (data/hisn-meanings), else none', () => {
    const have = new Set(fs.readdirSync(path.join(ROOT, 'data/hisn-meanings')).map((f) => f.replace(/\.json$/, '')))
    // decision 235 (ب): IslamHouse's items for aa, ilp, kbd, ko, lg, nqo and om, built by islamhouse-hisn-build.py
    // --only; lg (a scan with no text layer) and nqo (N'Ko written with Arabic code points by a legacy font) stopped.
    // Add-on 0072-add269: lg's scan read by two OCR engines line by line (islamhouse-hisn-build.py --ocr2 lg)
    const BUILT: Record<string, number> = { aa: 886880, ilp: 2332, kbd: 196561, ko: 2839838, om: 2819940, lg: 1594 }
    for (const c of SIXTEEN) expect(have.has(c), c).toBe(c in BUILT)
    for (const [c, item] of Object.entries(BUILT)) {
      const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hisn-meanings', `${c}.json`), 'utf8')) as HisnFile
      expect(f.lang, c).toBe(c)
      expect(f.source.item, c).toBe(item)
      expect(f.source.url, c).toBe(`https://islamhouse.com/${c}/books/${item}/`)
      expect(Object.keys(f.rows).length, c).toBeGreaterThan(10)
      // the app reads the reader's content language's file: the language itself for the 16 (supportOf)
      expect(supportOf(c), c).toBe(c)
      expect(hisnRow(f, Object.keys(f.rows)[0])?.text, c).toBe(Object.values(f.rows)[0].text)
    }
    // where the edition numbers its adhkar as the Arabic original does, each row carries that number
    for (const c of ['aa', 'ilp', 'ko', 'om']) {
      const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/hisn-meanings', `${c}.json`), 'utf8')) as HisnFile
      for (const [k, r] of Object.entries(f.rows)) expect(r.hisn, `${c} ${k}`).toBeGreaterThan(0)
    }
  })
})
