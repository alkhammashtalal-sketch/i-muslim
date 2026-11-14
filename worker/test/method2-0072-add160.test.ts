// Method 2 (CLAUDE.md §1 «الطريقة 2»; add-on 0072-add160 §أ2, §أ5): the stored translations of the hadith's grade and
// takhrij lines (data/method2/grade-takhrij/<lang>.json) and of «من أقوال السلف» (data/method2/salaf/<lang>.json), with
// their glossaries (scripts/translate/glossary/<lang>.json), for the 31 languages other than Arabic. Wired into the
// screens for the reviewed rows (add-on 0072-add163 §ب; worker/test/method2-wired-0072-add163.test.ts).
//   - the Arabic of every row is the Arabic of our data now, byte for byte;
//   - the checker (scripts/translate/check.mjs) passes: the glossary's renderings, no Latin in a language not written
//     in it, the quoted words of a hadith kept, the quoted ayah given by its human translation;
//   - every row is marked machine, a draft with no reviewer or reviewed by the independent model, with its back-translation;
//   - no text of an ayah or a hadith is machine translated;
//   - the count of barriers it closes is the audit's own (scripts/translate/closes.mjs against lang-barrier.mjs), and the
//     long notes the grammar cannot read are free renderings with their placeholders filled (scripts/translate/notes).
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { check } from '../../scripts/translate/check.mjs'
// @ts-expect-error a plain .mjs script
import { salafCards } from '../../scripts/translate/sources.mjs'
import { LANG_REGISTRY } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DATA = fs.existsSync(path.join(ROOT, 'data/processed/hadith.jsonl'))
const LANGS = LANG_REGISTRY.map((l) => l.code).filter((c) => c !== 'ar')
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))

type Row = { id: string; ar: string; tr: string; backTranslation: string; status: string; reviewer: string | null; mark: string; glossaryTerms: string[]; keptArabic?: string[]; humanQuotes?: { kind: string; text: string }[]; humanSource?: { kind: string; hadith: string } }

describe('method 2: the stored translations (add-on 0072-add160 §أ2, §أ5)', () => {
  it('has a glossary, a grade-and-takhrij file and a salaf file for each of the 31 languages', () => {
    expect(LANGS).toHaveLength(31)
    for (const l of LANGS) {
      for (const f of [`scripts/translate/glossary/${l}.json`, `data/method2/grade-takhrij/${l}.json`, `data/method2/salaf/${l}.json`]) expect(fs.existsSync(path.join(ROOT, f)), f).toBe(true)
      const gl = read(`scripts/translate/glossary/${l}.json`)
      expect(gl.lang).toBe(l)
      for (const [k, t] of Object.entries(gl.terms) as [string, { ar: string; translit: string; render: string; back: string }][]) {
        expect(t.ar, `${l} ${k}`).toMatch(/[ء-ي]/)
        expect(t.translit, `${l} ${k}`).toBeTruthy()
        expect(t.render, `${l} ${k}`).toBeTruthy()
        expect(t.back, `${l} ${k}`).toBeTruthy()
      }
    }
  })

  it('marks every row machine, a draft with no reviewer, with its back-translation', () => {
    for (const l of LANGS)
      for (const set of ['grade-takhrij', 'salaf']) {
        const d = read(`data/method2/${set}/${l}.json`)
        expect(d.lang).toBe(l)
        for (const r of d.rows as Row[]) {
          // a saying HadeethEnc gives in its own human translation (card 35, add-on 0072-add163): its words, marked human
          if (r.mark === 'human') {
            expect(set).toBe('salaf')
            expect(r.status).toBe('human')
            expect(r.humanSource?.kind).toBe('hadeethenc')
            continue
          }
          expect(r.mark, `${l} ${set} ${r.id}`).toBe('machine')
          // a draft has no reviewer; a row the independent model reviewed carries its name (the machine mark stays)
          if (r.status === 'draft') expect(r.reviewer).toBeNull()
          else {
            expect(r.status).toBe('reviewed')
            // sonnet-independent for the first reviews; opus-independent for salaf batch 1 (decision 39: Opus reviews
            // what the session model translated)
            expect(['sonnet-independent', 'opus-independent']).toContain(r.reviewer)
          }
          expect(r.tr.trim().length).toBeGreaterThan(0)
          expect(r.backTranslation.trim().length).toBeGreaterThan(0)
          // a term the language writes as Arabic does («حسن» in Urdu) may stand as it is; any other row says it anew
          if (!['ur', 'fa', 'ps', 'ku'].includes(l)) expect(r.tr).not.toBe(r.ar)
        }
      }
  })

  it('keeps the salaf card’s Arabic byte for byte, and gives every card in every language', () => {
    const cards = salafCards() as { n: number; text: string; topic: string }[]
    for (const l of LANGS) {
      const rows = new Map((read(`data/method2/salaf/${l}.json`).rows as Row[]).map((r) => [r.id, r]))
      for (const c of cards) {
        expect(rows.get(`salaf-${c.n}.text`)?.ar, `${l} ${c.n}`).toBe(c.text)
        expect(rows.get(`salaf-${c.n}.topic`)?.ar).toBe(c.topic)
      }
    }
  })

  it('never machine translates an ayah: the quoted ayah of the salaf card is its human translation from our data', () => {
    const withAyah = (salafCards() as { n: number; text: string }[]).filter((c) => c.text.includes('﴿'))
    expect(withAyah.length).toBeGreaterThan(0)
    for (const l of LANGS) {
      const rows = new Map((read(`data/method2/salaf/${l}.json`).rows as Row[]).map((r) => [r.id, r]))
      for (const c of withAyah) {
        const r = rows.get(`salaf-${c.n}.text`)!
        expect(r.humanQuotes?.[0]?.kind, `${l} ${c.n}`).toBe('ayah')
        expect(r.tr).toContain(r.humanQuotes![0].text)
      }
    }
  })

  it('never translates the quoted words of a hadith inside a grade or a takhrij: they stay Arabic, as they are', () => {
    let kept = 0
    for (const l of LANGS)
      for (const r of read(`data/method2/grade-takhrij/${l}.json`).rows as Row[])
        for (const q of r.keptArabic ?? []) {
          kept++
          expect(r.tr, `${l} ${r.id}`).toContain(q)
        }
    expect(kept).toBeGreaterThan(0)
  })

  describe.runIf(DATA)('against the data (data/processed)', () => {
    let result: { errors: string[]; stats: Record<string, { gradeTakhrij: number; salaf: number }> }
    beforeAll(async () => {
      result = await check({ quiet: true })
    }, 300_000)

    it('the checker passes: Arabic as in the data, the glossary’s renderings, no Latin, the kept parts, no hadith text', () => {
      expect(result.errors.slice(0, 20)).toEqual([])
      expect(Object.keys(result.stats).sort()).toEqual([...LANGS].sort())
    })

    it('counts the barriers it closes the audit’s way (scripts/audit/lang-barrier.mjs)', async () => {
      // @ts-expect-error a plain .mjs script
      const { audit } = await import('../../scripts/audit/lang-barrier.mjs')
      // @ts-expect-error a plain .mjs script
      const { estimate } = await import('../../scripts/translate/closes.mjs')
      const r = await audit({ ui: false })
      const e = await estimate()
      const fields: Record<string, [string, string]> = {
        'hadith.grade': ['hadith', 'grade'],
        'hadith.takhrij': ['hadith', 'takhrij'],
        'cards.hadithBy': ['cards', 'hadithBy'],
        'adhkar.grade': ['adhkar', 'grade'],
        'adhkar.mawaqifGrade': ['adhkar', 'mawaqifGrade'],
        'fasting.reasonGrade': ['fasting', 'reasonGrade'],
      }
      for (const l of LANGS) {
        for (const [k, [kind, f]] of Object.entries(fields)) {
          // wired (add-on 0072-add163 §ب): what is still Arabic alone, and what the reviewed lines made machine
          expect(e[l][k]?.arabicOnly ?? 0, `${l} ${k}`).toBe(r.rows[l][kind]?.fields?.[f]?.arabicOnly ?? 0)
          expect(e[l][k]?.machine ?? 0, `${l} ${k} machine`).toBe(r.rows[l][kind]?.fields?.[f]?.machine ?? 0)
          expect(e[l][k]?.closes ?? 0).toBeLessThanOrEqual(e[l][k]?.arabicOnly ?? 0)
        }
        const s = r.rows[l].salaf.fields.card
        for (const x of ['arabicOnly', 'machine', 'human', 'absent']) expect(e[l]['salaf.card'][x], `${l} salaf ${x}`).toBe(s[x])
      }
    }, 300_000)
  })
})
