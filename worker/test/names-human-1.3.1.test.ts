// 1.3.1 (add-on 0072-add232 §3): where an approved human translation of the same Arabic exists (QuranEnc's al-Sa'di in seven
// languages, IslamHouse's «القواعد المثلى» in two), the Names explanation shows it, as it is and not marked «ترجمة آلية».
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { readFile } from '../../scripts/names/sharh-check.mjs'
import { humanFaults, SADI_LANGS } from '../../scripts/names/sharh-human-lib.mjs'
import { webOf } from '../../scripts/names/sharh-build.mjs'

// Without data/processed (GitHub's runners: gate-web.yml) these tests skip, as the other data tests do (add-on 0072-add260).
const DATA_ROOT = path.resolve(import.meta.dirname, '../..')
const HAVE_DATA = ['data/processed/quran.jsonl', 'data/processed/hadith.jsonl'].every((f) => fs.existsSync(path.join(DATA_ROOT, f)))

const units = (lang: string) => readFile(lang).rows.flatMap((r: any) => r.items.flatMap((i: any) => [i, i.basis].filter((u) => u?.human).map((u) => ({ i, u, isBasis: u !== i }))))

describe('names explanation: the human texts of 1.3.1', () => {
  it('each of the seven al-Sa’di languages takes human texts, each verbatim from QuranEnc and not marked machine', () => {
    for (const lang of SADI_LANGS) {
      const us = units(lang)
      expect(us.length, lang).toBeGreaterThan(30)
      for (const { i, u, isBasis } of us) {
        expect(humanFaults(lang, i.id, u), `${lang} ${i.id}`).toEqual([])
        if (!isBasis) expect([i.mark, i.label], `${lang} ${i.id}`).toEqual(['human', 'ترجمة بشرية'])
        expect(u.tr).toBe(`«${u.quotes[0].text}»`)
      }
    }
  })
  it.skipIf(!HAVE_DATA)('a human text that is not the source’s words is refused', () => {
    const { i, u } = units('sw')[0]
    const bad = { ...u, quotes: [{ ...u.quotes[0], text: u.quotes[0].text + ' x' }], tr: `«${u.quotes[0].text} x»` }
    expect(humanFaults('sw', i.id, bad).join()).toMatch(/verbatim/)
  })
  it('the file for the app carries `human` on those units only, and the IslamHouse passages of ru and bn are in', () => {
    const w: any = webOf('tr')
    const hs = Object.values(w.names).flatMap((n: any) => Object.values(n.items)).filter((x: any) => x.human)
    expect(hs.length).toBeGreaterThan(30)
    for (const lang of ['ru', 'bn']) expect(units(lang).filter((x) => x.u.human.kind === 'islamhouse').length, lang).toBeGreaterThanOrEqual(3)
  })
})
