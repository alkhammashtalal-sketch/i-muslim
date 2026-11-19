// Method 2 wired into the screens (add-on 0072-add163 §ب; CLAUDE.md §1, the first rule, «الطريقة 2»; §3.10):
//   - only the rows the independent review passed reach the app (data/method2/web, scripts/translate/build-web.mjs);
//     the languages still in draft (am, yo, so, ta, ml, ha, ps, ku) have no grade or takhrij line, and their salaf card
//     only with the rows another model reviewed (add-on 0072-add181 §5, scripts/anylang/salaf-review.ts);
//   - human first: where HadeethEnc's row gives the grade or the takhrij in the language, that is shown, never ours;
//   - ours is marked: every machine part carries the flag the screens draw «ترجمة آلية» from, and the notifications'
//     text the language's own mark;
//   - the Arabic is unchanged, byte for byte: a deck, a reminder or a line in Arabic is what it was without method 2;
//   - the salaf card: HadeethEnc's own words for card 35 where it has the language (attributed), ours elsewhere.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { anyMachine, lineBeside, m2Line, salafIn, type Method2File } from '../../web/src/v2/method2/m2-model'
import { trSource, withMethod2 } from '../../web/src/v2/daily/tr-source'
import { hadithDeck } from '../../web/src/v2/cards/decks'
import { hadithLines, REMINDER_HADITHS } from '../../web/src/native/reminders'
import type { Hadith, HadithPair } from '../../web/src/v2/hadith/api'
import { LANG_REGISTRY } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const web = (l: string) => read(`data/method2/web/${l}.json`) as Method2File
const DRAFT = ['am', 'yo', 'so', 'ta', 'ml', 'ha', 'ps', 'ku']
const LANGS = LANG_REGISTRY.map((l) => l.code).filter((c) => c !== 'ar')

const hadith = (lang: string, grade: string | null, attribution: string | null, text = 'إنما الأعمال بالنيات'): Hadith => ({
  id: '4560',
  lang,
  title: null,
  text,
  intro: null,
  attribution,
  grade,
  explanation: null,
  hints: [],
  words: [],
  reference: null,
  categories: [],
  class: 'sahih',
  tier: '1',
  version: null,
  url: `https://hadeethenc.com/${lang}/browse/hadith/4560`,
})

describe('method 2 wired: the files the app reads (scripts/translate/build-web.mjs)', () => {
  it('a language still in draft has no grade or takhrij line; its salaf card once its rows are reviewed (add-on 0072-add181 §5); each reviewed one has its file and its mark', () => {
    const index = read('data/method2/web/index.json')
    const wired = DRAFT.filter((l) => fs.existsSync(path.join(ROOT, `data/method2/web/${l}.json`)))
    for (const l of DRAFT) {
      if (!wired.includes(l)) {
        expect(index.salaf, l).not.toContain(l)
        continue
      }
      const f = web(l)
      expect(Object.keys(f.grade).length + Object.keys(f.takhrij).length, l).toBe(0)
      expect(f.salaf, l).toBeTruthy()
      expect(index.salaf).toContain(l)
      expect(index.gradeTakhrij).not.toContain(l)
      // each card's saying is a row the other model reviewed (scripts/anylang/salaf-review.ts), as stored
      const rows = new Map((read(`data/method2/salaf/${l}.json`).rows as { id: string; tr: string; status: string; reviewer: string | null; mark: string }[]).map((r) => [r.id, r]))
      for (const [n, c] of Object.entries(f.salaf!.cards)) {
        const r = rows.get(`salaf-${n}.text`)!
        expect(c.text, `${l} ${n}`).toBe(r.tr)
        expect(r.status === 'reviewed' || r.mark === 'human', `${l} ${n}`).toBe(true)
      }
    }
    expect(index.salaf).toHaveLength(23 + wired.filter((l) => index.salaf.includes(l)).length)
    for (const l of LANGS.filter((x) => !DRAFT.includes(x))) {
      const f = web(l)
      expect(f.lang).toBe(l)
      expect(f.mark, l).toBeTruthy()
      expect(index.salaf).toContain(l)
    }
  })

  it('carries only reviewed rows, each its reviewed translation as stored', () => {
    for (const l of LANGS.filter((x) => !DRAFT.includes(x))) {
      const rows = read(`data/method2/grade-takhrij/${l}.json`).rows as { field: string; ar: string; tr: string; status: string }[]
      const reviewed = new Map(rows.filter((r) => r.status === 'reviewed').map((r) => [`${r.field}\u0000${r.ar}`, r.tr]))
      const f = web(l)
      for (const [field, m] of [['grade', f.grade], ['takhrij', f.takhrij]] as const)
        for (const [ar, tr] of Object.entries(m)) expect(reviewed.get(`${field}\u0000${ar}`), `${l} ${field} ${ar.slice(0, 30)}`).toBe(tr)
      // a draft (the new «صحيح بطرقه وشواهده», the long notes) is not in it
      for (const r of rows.filter((x) => x.status === 'draft')) expect(m2Line(f, r.field === 'grade' ? 'grade' : 'takhrij', r.ar), `${l} draft ${r.ar.slice(0, 30)}`).toBeNull()
    }
  })

  it('the salaf card: every reviewed saying as stored, card 35 in HadeethEnc’s own words where it has the language', () => {
    const he4704 = new Set(['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'zh', 'ja', 'vi', 'th', 'tl', 'bs', 'az', 'uz', 'de', 'sw', 'ru', 'pt'])
    for (const l of LANGS.filter((x) => !DRAFT.includes(x))) {
      const s = salafIn(web(l), l, 35)!
      expect(s, l).not.toBeNull()
      expect(s.labels.title.trim()).not.toBe('')
      if (he4704.has(l)) expect(s.card?.human, l).toEqual({ source: 'hadeethenc', hadith: '4704', url: `https://hadeethenc.com/${l}/browse/hadith/4704` })
      else expect(s.card?.human, l).toBeUndefined()
      const rows = new Map((read(`data/method2/salaf/${l}.json`).rows as { id: string; tr: string }[]).map((r) => [r.id, r.tr]))
      for (const [n, c] of Object.entries(web(l).salaf!.cards)) expect(c.text, `${l} ${n}`).toBe(rows.get(`salaf-${n}.text`))
    }
    expect(salafIn(web('en'), 'ar', 35)).toBeNull()
  })
})

describe('method 2 wired: the line beside the Arabic (web/src/v2/method2/m2-model.ts, tr-source.ts)', () => {
  const de = web('de')
  const en = web('en')
  it('fills a part HadeethEnc does not give with the reviewed line, marked machine', () => {
    expect(de.grade['صحيح']).toBeTruthy()
    expect(de.takhrij['متفق عليه']).toBeTruthy()
    const l = lineBeside({ grade: 'صحيح', attribution: 'متفق عليه' }, null, de, 'de')!
    expect(l).toEqual({ lang: 'de', grade: de.grade['صحيح'], attribution: de.takhrij['متفق عليه'], machine: { grade: true, attribution: true } })
    expect(anyMachine(l)).toBe(true)
  })

  it('prefers HadeethEnc’s own wording (human) to ours, part by part', () => {
    const human = { lang: 'en', grade: 'Authentic/Sound.', attribution: null }
    const l = lineBeside({ grade: 'صحيح', attribution: 'متفق عليه' }, human, en, 'en')!
    expect(l.grade).toBe('Authentic/Sound.')
    expect(l.machine.grade).toBe(false)
    expect(l.attribution).toBe(en.takhrij['متفق عليه'])
    expect(l.machine.attribution).toBe(true)
    // a row that gives the Arabic again is not a translation: ours stands beside it
    const same = lineBeside({ grade: 'صحيح', attribution: null }, { lang: 'en', grade: 'صحيح' }, en, 'en')!
    expect(same.machine.grade).toBe(true)
  })

  it('adds nothing in Arabic, in a language still in draft, or with another language’s file', () => {
    expect(lineBeside({ grade: 'صحيح', attribution: 'متفق عليه' }, null, de, 'ar')).toBeNull()
    expect(lineBeside({ grade: 'صحيح', attribution: 'متفق عليه' }, null, null, 'am')).toBeNull()
    expect(lineBeside({ grade: 'صحيح', attribution: 'متفق عليه' }, null, de, 'fr')).toBeNull()
    const human = trSource({ grade: 'صحيح', attribution: 'متفق عليه' }, { lang: 'am', grade: 'ሶሒሕ', attribution: null })
    expect(withMethod2({ grade: 'صحيح', attribution: 'متفق عليه' }, human, null, 'am')).toBe(human)
    expect(withMethod2({ grade: 'صحيح', attribution: null }, null, de, 'ar')).toBeNull()
  })
})

describe('method 2 wired: the hadith cards and the reminders', () => {
  const de = web('de')
  const ar = hadith('ar', 'صحيح', 'متفق عليه')
  it('the Arabic card is byte for byte what it was', () => {
    const pair: HadithPair = { ar }
    expect(JSON.stringify(hadithDeck(pair, 'ar', { m2: de, content: 'ar', mark: 'x' }))).toBe(JSON.stringify(hadithDeck(pair, 'ar')))
  })

  it('a German card with no HadeethEnc row: the Arabic line as it is, then ours with its mark', () => {
    const d = hadithDeck({ ar }, 'de', { m2: de, content: 'de', mark: de.mark! })!
    const blocks = d.sections[0].blocks
    expect(blocks[0]).toMatchObject({ lang: 'ar', by: 'صحيح ✦ متفق عليه' })
    expect(blocks[1].kind).toBe('quote')
    expect(blocks[1].text).toContain(de.grade['صحيح'])
    expect(blocks[1].text).toContain(de.takhrij['متفق عليه'])
    expect(blocks[1].text).toContain(`(${de.mark})`)
  })

  it('an English card with HadeethEnc’s row: its own wording under the translation, unmarked', () => {
    const tr = hadith('en', 'Authentic/Sound.', 'Agreed upon.', 'Actions are by intentions.')
    const d = hadithDeck({ ar, tr }, 'en', { m2: web('en'), content: 'en', mark: 'Machine translation' })!
    const t = d.sections[0].blocks.find((b) => b.kind === 'quote' && b.lang === 'en')!
    expect(t).toMatchObject({ by: expect.stringContaining('Authentic/Sound.') })
    expect((t as { by: string }).by).not.toContain('Machine translation')
  })

  it('the reminders: the Arabic lines as they were, then the reviewed line with the language’s mark', () => {
    const k = (Object.keys(REMINDER_HADITHS) as (keyof typeof REMINDER_HADITHS)[])[0]
    const plain = hadithLines(k, 'de', REMINDER_HADITHS, null, null)
    const wired = hadithLines(k, 'de', REMINDER_HADITHS, null, de)
    expect(wired.slice(0, plain.length)).toEqual(plain)
    expect(wired.length).toBe(plain.length + 1)
    expect(wired.at(-1)).toContain(`(${de.mark})`)
    expect(hadithLines(k, 'ar', REMINDER_HADITHS, null, de)).toEqual(hadithLines(k, 'ar', REMINDER_HADITHS, null, null))
  })
})
