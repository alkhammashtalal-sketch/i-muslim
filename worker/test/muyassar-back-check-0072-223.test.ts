// Decisions 66, 198 (a), 221 (ج) and 223 (هـ): the back of a human quote in the Muyassar of method 2
// (scripts/translate/muyassar-back-check.mjs, a stand-alone report, not part of check.mjs). A whole-ayah quote's back is Sahih
// International's text of that ayah, labelled Sahih; a partial quote's back is English of the translator's own words, never Sahih's.
// Made-up English stands for Sahih's text (not source texts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error a plain .mjs script
import { checkBackRow, checkBackLang, labelsOf, sahihLabel, SAHIH_MIN_WORDS } from '../../scripts/translate/muyassar-back-check.mjs'

type Fault = { id: string; ref: string; reason: string; sahihRef?: string }
const SAHIH: Record<string, string> = {
  '1:2': 'And the river runs [all] green beside the stone wall.',
  '1:3': 'So they walked to the hill, and the lamp was lit before them, "Bring the bread."',
  '2:5': 'Indeed, the garden is near to the patient ones.',
}
const sahihOf = (ref: string) => SAHIH[ref] ?? ''
const q = (ref: string, span = false) => ({ kind: 'ayah', ref, sura: +ref.split(':')[0], aya: +ref.split(':')[1], sourceKey: 'x', text: 'tekst', ...(span ? { span: true } : {}) })
const row = (back: string, quotes: object[]) => ({ id: 'quran:9:9', backTranslation: back, backSentences: [back], humanQuotes: quotes })
const check = (back: string, quotes: object[]) => checkBackRow(row(back, quotes), sahihOf) as { whole: Fault[]; partial: Fault[] }
const T = (ref: string) => `[${ref}, translation of the meaning, Nasr]`

describe('decision 66: a whole-ayah quote', () => {
  it("passes with Sahih's exact text and the Sahih label, Sahih's own brackets read as text", () => {
    const r = check(`He said: “And the river runs [all] green beside the stone wall.” ${sahihLabel('1:2')}, then he left.`, [q('1:2')])
    expect(r.whole).toEqual([])
    expect(labelsOf(`“x [all] y” ${sahihLabel('1:2')}`).map((l: { ref: string }) => l.ref)).toEqual(['1:2'])
  })
  it("fails with the translator's English and his label (ur and pt before decision 221 (ج))", () => {
    const r = check(`He said: “and the stream goes green by the wall” ${T('1:2')}.`, [q('1:2')])
    expect(r.whole.map((f) => f.reason)).toEqual(["neither Sahih's text nor labelled Sahih"])
  })
  it("fails with Sahih's text under the translator's label", () => {
    expect(check(`“And the river runs [all] green beside the stone wall.” ${T('1:2')}`, [q('1:2')]).whole.map((f) => f.reason)).toEqual(["Sahih's text, not labelled Sahih"])
  })
  it("fails with the Sahih label on text that is not Sahih's word for word (a word dropped)", () => {
    expect(check(`“And the river runs green beside the stone wall.” ${sahihLabel('1:2')}`, [q('1:2')]).whole.map((f) => f.reason)).toEqual(["labelled Sahih, not Sahih's text"])
  })
  it('fails with a placeholder back, and with no label at all', () => {
    expect(check('[the human Urdu translation of 1:2] (Surah X 1:2), then he left.', [q('1:2')]).whole.map((f) => f.reason)).toEqual(["neither Sahih's text nor labelled Sahih"])
    expect(check('"And the river runs [all] green beside the stone wall."', [q('1:2')]).whole.map((f) => f.reason)).toEqual(['no label'])
  })
})

describe('decisions 198 (a) and 223 (هـ): a partial quote', () => {
  it("passes with English of the translator's own words", () => {
    const r = check(`They went “up to the hill, and the lantern burned ahead of them” ${T('1:3')}.`, [q('1:3', true)])
    expect(r.partial).toEqual([])
  })
  it('fails when labelled Sahih', () => {
    const r = check(`They went “to the hill, and the lamp” ${sahihLabel('1:3')}.`, [q('1:3', true)])
    expect(r.partial.map((f) => f.reason)).toEqual(['labelled Sahih'])
  })
  it("fails when its quoted back is a run of Sahih's words, under the translator's label or none", () => {
    expect(check(`They went “to the hill, and the lamp was lit” ${T('1:3')}.`, [q('1:3', true)]).partial.map((f) => f.reason)).toEqual(["Sahih's text"])
    expect(check('They went "to the hill, and the lamp was lit".', [q('1:3', true)]).partial.map((f) => f.ref)).toEqual(['1:3'])
  })
  it(`a run under ${SAHIH_MIN_WORDS} words is a coincidence of plain English`, () => {
    expect(check(`They said “bring the bread” ${T('1:3')}.`, [q('1:3', true)]).partial).toEqual([])
  })
  it('reads the bracketed quote before a parenthesised reference, and the unquoted words before a label', () => {
    expect(check('he said [Indeed, the garden is near] (Surah Y 2:5).', [q('2:5', true)]).partial.map((f) => f.reason)).toEqual(["Sahih's text"])
    expect(check(`and so, the garden is near to the patient ones ${T('2:5')}.`, [q('2:5', true)]).partial.map((f) => f.reason)).toEqual(["Sahih's text"])
  })
  it("names the label's ayah, and the ayah whose Sahih text the stretch is when it is another", () => {
    const r = check(`“the garden is near to the patient” ${T('1:3')}.`, [q('1:3', true), q('2:5', true)])
    expect(r.partial.map((f) => [f.ref, f.sahihRef])).toEqual([['1:3', '2:5']])
  })
  it('an ayah quoted whole and in part: the whole back is no fault of the part', () => {
    const back = `“And the river runs [all] green beside the stone wall.” ${sahihLabel('1:2')}; and “by the stone” ${T('1:2')}.`
    const r = check(back, [q('1:2'), q('1:2', true)])
    expect(r).toEqual({ whole: [], partial: [] })
  })
})

describe('the data', () => {
  const ROOT = path.resolve(import.meta.dirname, '../..')
  const ready = fs.existsSync(path.join(ROOT, 'data/processed/quran.jsonl'))
  it.skipIf(!ready)('ur and pt: no fault left (decision 221 (ج), fixed by the sweep)', () => {
    for (const lang of ['ur', 'pt']) {
      const r = checkBackLang(lang) as { whole: Fault[]; partial: Fault[] }
      expect([lang, r.whole.length, r.partial.length]).toEqual([lang, 0, 0])
    }
  })
})
