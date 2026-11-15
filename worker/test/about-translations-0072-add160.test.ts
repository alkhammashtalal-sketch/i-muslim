// «عن الترجمات» (add-on 0072-add160 §ج5; CLAUDE.md §1, the first rule): a page in every one of the 32 languages that
// says, for the reader's language, which texts people translated and who, which a machine did, and what is still in
// Arabic alone or with English only. Held here:
//   - every language has its page: its words in ABOUT_TR (the ten inline, the later languages in their packs), the
//     entry row's two words in SOURCES_UI, and its facts in web/src/i18n/about-tr/<code>.json;
//   - every human source the page names is the one data/served-langs.json, shared/langs.ts and data/sources.json name
//     (the QuranEnc key and version, the translator, al-Mukhtasar's key, HadeethEnc's rows and version, QUL), with the
//     registry's own name and site;
//   - the machine items are under «ترجمة آلية»: the interface in every language not reviewed by people (all but
//     Arabic and English), the lessons' own words, the reviewed al-Muyassar translation;
//   - the counts are the audit's (scripts/audit/lang-barrier.mjs), regrouped as the page shows them: with the data
//     here, the files equal a fresh build from it;
//   - the page and its facts stay out of the main bundle (a lazy chunk; one JSON chunk per language).
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { INTERFACE_LANGS, LANG_REGISTRY, PACK_LANGS, langEntry, type Lang } from '../../shared/langs'
import { registerPack, type Pack } from '../../web/src/i18n/pack-core'
import { STRINGS } from '../../web/src/i18n'
import { ABOUT_TR } from '../../web/src/v2/sources/about-translations-strings'
import { aboutModel, GROUP_ORDER } from '../../web/src/v2/sources/about-translations-model'
import type { TranslationsSummary } from '../../web/src/v2/sources/about-translations-data'
import { SOURCES_UI } from '../../web/src/v2/sources/strings'
import { sourceById, text } from '../../web/src/v2/sources/registry'
import served from '../../data/served-langs.json'
import sources from '../../data/sources.json'
import saadiTr from '../../web/src/config/saadi-translations.json'
// @ts-expect-error a plain .mjs script
import { build, groupRow, hasData, parseMeaningSource, serialize, fileOf } from '../../scripts/i18n/about-translations-build.mjs'
// @ts-expect-error a plain .mjs script
import { audit } from '../../scripts/audit/lang-barrier.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DIR = path.join(ROOT, 'web/src/i18n/about-tr')
const summary = (code: string) => JSON.parse(fs.readFileSync(path.join(DIR, `${code}.json`), 'utf8')) as TranslationsSummary
const SRC = Object.fromEntries((sources.sources as { id: string }[]).map((x) => [x.id, x])) as Record<string, { id: string; langs?: string[]; versions?: Record<string, string>; site?: string }>
const servedOf = Object.fromEntries(served.langs.map((l) => [l.code, l])) as Record<string, (typeof served.langs)[number]>
const num = (n: number) => String(n)

beforeAll(() => {
  for (const code of PACK_LANGS) registerPack(code, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${code}.json`), 'utf8')) as Pack)
})

/** Every string of a table's language object, by dotted key. */
const flat = (o: unknown, p = ''): Record<string, string> =>
  typeof o === 'string' ? { [p]: o } : Object.assign({}, ...Object.entries(o as object).map(([k, v]) => flat(v, p ? `${p}.${k}` : k)))

describe('«عن الترجمات»: a page in every language (add-on 0072-add160 §ج5)', () => {
  it('the 32 interface languages, each with its words and its facts', () => {
    expect(INTERFACE_LANGS.length).toBe(32)
    const en = flat(ABOUT_TR.en)
    for (const l of INTERFACE_LANGS) {
      const own = flat(ABOUT_TR[l])
      expect(Object.keys(own).sort(), l).toEqual(Object.keys(en).sort())
      for (const [k, v] of Object.entries(own)) {
        expect(v.trim(), `${l} ${k}`).not.toBe('')
        // its own placeholders, and no exclamation mark (CLAUDE.md §11)
        expect([...v.matchAll(/\{\w+\}/g)].map((m) => m[0]), `${l} ${k}`).toEqual([...en[k].matchAll(/\{\w+\}/g)].map((m) => m[0]))
        expect(v, `${l} ${k}`).not.toMatch(/!/)
      }
      // a pack language reads its own words, not English's (pack-check keeps the rest)
      if (l !== 'en') expect(own.title, l).not.toBe(en.title)
      expect(SOURCES_UI[l].aboutTr, l).toBe(ABOUT_TR[l].title)
      expect(SOURCES_UI[l].aboutTrSub.trim(), l).not.toBe('')
      const s = summary(l)
      expect(s.code).toBe(l)
      expect(s.audit, `${l}: the audit measures every interface language`).not.toBeNull()
    }
  })

  it('a file for every content language the app serves, and none else', () => {
    const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()
    expect(files).toEqual(served.langs.map((l) => l.code).sort())
  })

  it('the Arabic page: the originals, the interface not a translation, no barrier list', () => {
    const m = aboutModel({ c: summary('ar'), l: summary('ar'), lang: 'ar', content: 'ar', s: ABOUT_TR.ar, t: STRINGS.ar, num })
    expect(m.human).toEqual([])
    expect(m.machine).toEqual([])
    expect(Object.values(summary('ar').audit!).every((c) => c.englishOnly + c.arabicOnly + c.absent + c.machine === 0)).toBe(true)
  })
})

describe('every human source named is the one the data names', () => {
  for (const l of served.langs.map((x) => x.code).filter((x) => x !== 'ar'))
    it(l, () => {
      const s = summary(l)
      const sv = servedOf[l]
      const e = langEntry(l)
      // the meaning: the key and version shown (served-langs), the registry's key, QuranEnc's list of languages
      const m = parseMeaningSource(sv.meanings.source)
      if (s.meaning.source === 'quranenc') {
        expect(s.meaning).toMatchObject(m)
        expect(SRC.quranenc.langs, l).toContain(l)
        if (e) expect(s.meaning.key).toBe(e.quranenc)
      } else {
        expect(s.meaning).toEqual(m)
        expect(s.meaning.source).toBe('ksu')
        expect(e?.meanings, l).toBe('ksu')
      }
      // the tafsir's place: al-Mukhtasar's key as served, in the registry's list; else footnotes or Ibn Kathir (English)
      if (sv.mukhtasar && l !== 'en') {
        expect(s.tafsir).toMatchObject({ source: 'mukhtasar', key: sv.mukhtasar })
        expect(SRC.mukhtasar.langs, l).toContain(l)
        if (e) expect(sv.mukhtasar).toBe(e.mokhtasar)
      } else if (l === 'en') expect(s.tafsir?.source).toBe('ibn-kathir-en')
      else expect(s.tafsir === null || s.tafsir.source === 'footnotes', l).toBe(true)
      // al-Saʿdi in the language (decision 10): the key and version the config names, in the registry's list
      const sd = (saadiTr.langs as Record<string, { key: string; version: string; held?: string }>)[l]
      if (s.saadi) {
        expect(sd, l).toBeTruthy()
        expect(s.saadi).toMatchObject({ key: sd.key, version: sd.version })
        expect(SRC['saadi-tr'].langs, l).toContain(l)
      } else expect(!sd || !!sd.held, l).toBe(true) // none, or held (an obvious defect, add-on 0072-add158 §1.6)
      // HadeethEnc: its rows in the language, its version as the registry names it
      if (sv.hadith.rows) expect(s.hadith).toEqual({ rows: sv.hadith.rows, explained: sv.hadith.explained, version: SRC.hadeethenc.versions?.[l] ?? null })
      else expect(s.hadith).toBeNull()
      expect(s.wbw).toBe(e?.wbw ?? null)

      // the page's human rows: each link is the registry's site, or the QuranEnc page of the key served
      const lang = (e && INTERFACE_LANGS.includes(l as Lang) ? l : 'en') as Lang
      const model = aboutModel({ c: s, l: summary(lang), lang, content: l, s: ABOUT_TR[lang], t: STRINGS[lang], num })
      for (const r of model.human) {
        expect(r.kind).toBe('human')
        if (!r.link) continue
        const reg = sourceById(r.link.source)!
        expect(reg, r.link.source).toBeTruthy()
        // the source's own name (the Ayat archive's by its publisher line, «جامعة الملك سعود، مشروع آيات»)
        expect(r.link.label).toContain(text(r.link.source === 'ksu' ? reg.published : reg.name, lang))
        if (r.link.source === 'quranenc') expect(r.link.href).toMatch(new RegExp(`^https://quranenc\\.com/[a-z]{2}/browse/(${s.meaning.source === 'quranenc' ? s.meaning.key : '-'}|${sv.mukhtasar ?? '-'}|${s.saadi?.key ?? '-'})$`))
        else expect(r.link.href).toBe(reg.site)
      }
      const ids = model.human.map((r) => r.id)
      expect(ids).toContain('meaning')
      if (s.hadith) expect(ids).toContain('hadeethenc')
      if (s.meaning.source === 'quranenc' && s.meaning.translator) expect(model.human.find((r) => r.id === 'meaning')?.by).toBe(s.meaning.translator)
    })

  it.skipIf(!hasData())('the translator of each QuranEnc key is the one next holds (data/processed/meanings*.jsonl)', () => {
    for (const l of served.langs.map((x) => x.code)) {
      const m = summary(l).meaning
      if (m.source === 'quranenc') expect(m.translator, l).toBeTruthy()
    }
  })
})

describe('the machine items are under «ترجمة آلية»', () => {
  it('its heading is the app’s own label', () => {
    for (const l of INTERFACE_LANGS) expect(ABOUT_TR[l].machineTitle, l).toBe(STRINGS[l].badgeMT)
    expect(ABOUT_TR.ar.machineTitle).toBe('ترجمة آلية')
  })

  for (const l of INTERFACE_LANGS)
    it(l, () => {
      const s = summary(l)
      const m = aboutModel({ c: s, l: s, lang: l, content: l, s: ABOUT_TR[l], t: STRINGS[l], num })
      const reviewed = !!langEntry(l)?.reviewed
      expect(reviewed).toBe(l === 'ar' || l === 'en')
      for (const r of m.machine) expect(r.kind).toBe('machine')
      // the interface: machine-translated and said so wherever no native speaker reviewed it
      expect(m.machine.some((r) => r.id === 'interface' && r.note === ABOUT_TR[l].interfaceMt)).toBe(!reviewed)
      expect(m.human.some((r) => r.id === 'interface')).toBe(l === 'en')
      // every machine count of the audit (the lessons' own words …) is a row, with its number
      for (const g of GROUP_ORDER) {
        const n = s.audit?.[g]?.machine ?? 0
        if (g === 'extras') continue
        const row = m.machine.find((r) => r.id === g)
        // a hadith's text is never listed as machine translated: understood from its «معناه» (decisions-1.3 #82)
        if (g === 'hadithText') {
          expect(row, `${l} ${g}`).toBeUndefined()
          continue
        }
        if (n) expect(row?.count, `${l} ${g}`).toBe(ABOUT_TR[l].textsN.replace('{n}', String(n)))
        else expect(row, `${l} ${g}`).toBeUndefined()
      }
      // the reviewed al-Muyassar translation, where it stands in the tafsir's place
      const files = fs.existsSync(path.join(ROOT, 'web/public/explain', l)) ? fs.readdirSync(path.join(ROOT, 'web/public/explain', l)).filter((f) => f.endsWith('.json')).length : 0
      expect(s.muyassarMt).toBe(files)
      expect(m.machine.some((r) => r.id === 'muyassar')).toBe(files > 0 && s.tafsir?.source !== 'mukhtasar')
      // nothing machine is listed as human
      expect(m.human.filter((r) => r.id === 'lessons' || r.id === 'muyassar')).toEqual([])
    })
})

describe('the counts are the audit’s', () => {
  it('each page’s lists are its file’s counts, group by group', () => {
    for (const l of INTERFACE_LANGS.filter((x) => x !== 'ar')) {
      const s = summary(l)
      const m = aboutModel({ c: s, l: s, lang: l, content: l, s: ABOUT_TR[l], t: STRINGS[l], num })
      for (const field of ['arabicOnly', 'englishOnly', 'absent'] as const) {
        const want = GROUP_ORDER.filter((g) => s.audit![g]?.[field]).map((g) => ({ group: g, n: s.audit![g]![field] }))
        expect(m.barrier!.find((b) => b.field === field)?.rows ?? [], `${l} ${field}`).toEqual(want)
      }
      // English is never «with English only»
      if (l === 'en') expect(m.barrier!.some((b) => b.field === 'englishOnly')).toBe(false)
    }
  })

  it('a language outside the 32 says it is not measured', () => {
    const m = aboutModel({ c: summary('nl'), l: summary('en'), lang: 'en', content: 'nl', s: ABOUT_TR.en, t: STRINGS.en, num })
    expect(m.barrier).toBeNull()
  })

  it.skipIf(!hasData())(
    'with the data here, every file equals a fresh build from the audit (run scripts/i18n/about-translations-build.mjs)',
    async () => {
      const result = await audit({ ui: false })
      const all = await build(result)
      for (const [code, s] of Object.entries(all as Record<string, TranslationsSummary>)) {
        expect(fs.readFileSync(fileOf(code), 'utf8'), code).toBe(serialize(s))
        if (result.langs.includes(code)) expect(s.audit).toEqual(groupRow(result.rows[code]))
      }
      // the grouping loses nothing: per language, each count over the groups is the audit's over the same fields
      for (const l of result.langs as string[]) {
        const g = groupRow(result.rows[l]) as Record<string, Record<string, number>>
        for (const c of ['arabicOnly', 'englishOnly', 'absent', 'machine']) {
          let want = 0
          for (const [kind, cell] of Object.entries(result.rows[l] as Record<string, { fields: Record<string, Record<string, number>> }>))
            if (kind !== 'store') for (const [f, fc] of Object.entries(cell.fields)) if (!(kind === 'ui' && f === 'strings')) want += fc[c]
          expect(Object.values(g).reduce((a, x) => a + x[c], 0), `${l} ${c}`).toBe(want)
        }
      }
    },
    300_000,
  )
})

describe('out of the main bundle', () => {
  it('the page is a lazy chunk; its words, model and data are imported by it alone', () => {
    const WEB = path.join(ROOT, 'web/src')
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name)
        if (e.isDirectory()) walk(p)
        else if (/\.(ts|tsx)$/.test(e.name)) {
          const src = fs.readFileSync(p, 'utf8')
          const rel = path.relative(WEB, p)
          if (/^v2\/sources\/(AboutTranslations|about-translations-[a-z]+)\.tsx?$/.test(rel)) continue
          if (/from '[^']*(AboutTranslations|about-translations-(strings|model|data))'/.test(src)) offenders.push(rel)
        }
      }
    }
    walk(WEB)
    expect(offenders).toEqual([])
    const lazy = fs.readFileSync(path.join(WEB, 'v2/sources/about-translations-lazy.tsx'), 'utf8')
    expect(lazy).toMatch(/lazy\(\(\) => import\('\.\/AboutTranslations'\)/)
    expect(fs.readFileSync(path.join(WEB, 'v2/daily/TodayView.tsx'), 'utf8')).toMatch(/translations: AboutTranslationsScreen/)
    expect(fs.readFileSync(path.join(WEB, 'v2/sources/about-translations-data.ts'), 'utf8')).toMatch(/import\.meta\.glob<TranslationsSummary>\('\.\.\/\.\.\/i18n\/about-tr\/\*\.json'/)
    expect(LANG_REGISTRY.length).toBe(32)
    // built at build time from the data where it is here (web's three builds), else the committed files stay
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/package.json'), 'utf8')).scripts as Record<string, string>
    for (const k of ['build', 'build:native', 'build:native:android']) expect(pkg[k], k).toMatch(/^node \.\.\/scripts\/i18n\/about-translations-build\.mjs --if-data && /)
  })
})
