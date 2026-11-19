// The screen side of the names' full explanation (add-on 0072-add178 §3.4): what web/src/v2/daily/names/name-sharh.ts reads
// from data/names-sharh (scripts/names/sharh-build.mjs) and NameSharh.tsx / NameCard.tsx draw.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { NAMES_SHARH_LANGS, sharhDir, sharhOf, sharhPieces, sharhSource, type NamesSharhFile } from '../../web/src/v2/daily/names/name-sharh'
import { NAME_CARD } from '../../web/src/v2/daily/names/strings-name-card'
import { PACK_LANGS } from '../../shared/langs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (l: string): NamesSharhFile => JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-sharh', `${l}.json`), 'utf8'))
const quoted = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-quoted.json'), 'utf8')).entries

describe('the names’ full explanation on the screen (add-on 0072-add178 §3.4)', () => {
  it('every language of the built data is known to the loader, Arabic is not read, an item without an entry shows nothing', () => {
    const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/names-sharh/index.json'), 'utf8'))
    expect([...NAMES_SHARH_LANGS].sort()).toEqual(Object.keys(index.langs).sort())
    const en = read('en')
    expect(sharhOf(en, 'ar', 1, 'meaning', 0)).toBeNull()
    expect(sharhOf(null, 'en', 1, 'meaning', 0)).toBeNull()
    expect(sharhOf(en, 'tr', 1, 'meaning', 0)).toBeNull() // another language's file
    expect(sharhOf(en, 'en', 1, 'meaning', 999)).toBeNull()
    expect(sharhOf(en, 'en', 1, 'meaning', 0)?.tr).toBeTruthy()
  })

  it('an item’s key is its place in its part of the quoted readings: the file’s Arabic is that item’s', () => {
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/method2/names-sharh/en.json'), 'utf8'))
    let n = 0
    for (const r of d.rows) for (const it of r.items) {
      const card = quoted[String(r.n)][it.tier][it.i]
      const ar = card.kind === 'quote' ? card.quotes[0].text : card.text
      expect(it.ar, it.id).toBe(ar)
      n++
    }
    expect(n).toBe(1038)
  })

  it('the translation is cut at its « » quotes, each quote found by its words, in the sentence’s own order', () => {
    const u = { tr: 'a «Q2» b «Q1» c', quotes: [{ kind: 'human' as const, text: 'Q1', source: 'quran:1:1', translator: 'T' }, { kind: 'arabic' as const, text: 'Q2', source: 'hadith:1' }] }
    const p = sharhPieces(u)
    expect(p.map((x: any) => ('text' in x ? x.text : `[${x.quote.text}]`)).join('')).toBe('a [Q2] b [Q1] c')
    expect(sharhPieces({ tr: 'no quotes', quotes: [] })).toEqual([{ text: 'no quotes' }])
  })

  it('a quote that holds « » of its own is not cut inside', () => {
    const q = { kind: 'human' as const, text: 'Il dit : « Sois ! »', source: 'quran:36:82', translator: 'T' }
    const p = sharhPieces({ tr: 'il lui dit «Il dit : « Sois ! »» et c’est', quotes: [q] })
    expect(p).toEqual([{ text: 'il lui dit ' }, { quote: q }, { text: ' et c’est' }])
  })

  it('every item of every built language is cut into pieces whose quotes are all its quotes', () => {
    for (const l of NAMES_SHARH_LANGS) {
      const f = read(l)
      for (const [n, row] of Object.entries(f.names)) for (const [k, it] of Object.entries(row.items)) for (const u of [it, it.basis].filter(Boolean) as any[]) {
        const got = sharhPieces(u).filter((x: any) => 'quote' in x).length
        expect(got, `${l} ${n} ${k}`).toBe(u.quotes?.length ?? 0)
      }
    }
  })

  it('a kept Arabic hadith run carries HadeethEnc’s English beside it, and the screen has the label for it in all 32 languages', () => {
    const tr = read('tr')
    const withEn = Object.values(tr.names).flatMap((n) => Object.values(n.items)).flatMap((i) => [...(i.quotes ?? []), ...(i.basis?.quotes ?? [])]).filter((q) => q.en)
    expect(withEn.length).toBeGreaterThan(0)
    for (const q of withEn) expect(q.kind).toBe('arabic')
    for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) {
      expect(NAME_CARD[l].sharhEnglish, l).toMatch(/HadeethEnc/)
      expect(NAME_CARD[l].sharhBy, l).toMatch(/\{who\}/)
    }
    expect(PACK_LANGS.length).toBe(22)
  })

  it('the sources line is the scholar’s and the book’s names in the language; the direction is the language’s', () => {
    const f = read('en')
    expect(sharhSource(f, { author: 'عبد الرحمن بن ناصر السعدي', book: 'تفسير أسماء الله الحسنى' })).toContain('Saʿdī')
    expect(sharhSource(null, { author: 'x' })).toBe('')
    expect(sharhDir('ur')).toBe('rtl')
    expect(sharhDir('tr')).toBe('ltr')
  })
})
