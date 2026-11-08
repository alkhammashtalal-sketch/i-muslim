// Add-on 0072-add157 §1.2 (Talal: «كل شيء صحيح إثباته، له رابط، وتفسير وتوضيح»؛ «دائمًا نحسّن، دائمًا نزوّد، ما ننقص»):
// the readings of «اسم من أسماء الله» rewritten from the scholars' quoted words (data/names-quoted.json). Every item is
// a scholar's words with book, page and a link that opened and holds them, or a plain sentence beside the words it
// simplifies, or the name's evidence or a dua by its id; no item without its basis. A card has them only when all of
// it passed; until then it keeps its old reading. The checks against our copies of the sources skip without them.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import daily from '../../data/names-daily.json'
import links from '../../data/names-links.json'
import quotedFile from '../../data/names-quoted.json'
import { findForbidden } from '../../scripts/names/forbidden.mjs'
import { holds, fold } from '../../scripts/names/check-quote-links.mjs'
import type { Env } from '../src/index'
import { handleNamesDay, NAME_ENTRIES, quotedAsReadings, type NameQuoted, type QuotedItem } from '../src/names-day'
import { hadithLines } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const KATHEER = path.join(ROOT, 'data/processed/tafsir-katheer.sql')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
type Q = { text: string; by: string; attribution: string; author: string; book: string; ref: string; url: string; context?: string; ayah?: string }
const entries = quotedFile.entries as unknown as Record<string, NameQuoted & { name: string }>
const PARTS = ['meaning', 'easy', 'deep'] as const
const itemsOf = (e: NameQuoted) => PARTS.flatMap((k) => e[k])
const quotesOf = (e: NameQuoted) => itemsOf(e).flatMap((it) => ('quotes' in it ? (it.quotes as Q[]) : []))
const rows = links.links as { url: string; quote: string; status: number; found: boolean }[]
const env = (on: boolean) => (on ? { NAMES_READINGS: 'on' } : {}) as unknown as Env
const get = async (e: Env, p: string) => (await (await handleNamesDay(new Request(`https://x${p}`), e, new URL(`https://x${p}`)))!.json()) as Record<string, unknown>

describe('names readings from the scholars’ quoted words (add-on 0072-add157 §1.2)', () => {
  it('each card of the file is a card of the rotation, by its number and its name', () => {
    expect(Object.keys(entries).length).toBeGreaterThanOrEqual(9)
    for (const [n, e] of Object.entries(entries)) expect(NAME_ENTRIES.find((x) => x.n === Number(n))?.name, n).toBe(e.name)
    // The first batch: the two cards added for the 99, the two pairs, and the days after Talal's message (18–22).
    for (const n of ['18', '19', '20', '21', '22', '91', '92', '97', '98']) expect(entries[n], n).toBeTruthy()
  })

  it('no item without its basis: a quote has its scholar, book, page or ayah, and link; a plain sentence has the words it simplifies beside it', () => {
    for (const [n, e] of Object.entries(entries)) {
      for (const it of itemsOf(e) as QuotedItem[]) {
        expect(['quote', 'simple', 'ayah', 'hadith'], `${n} ${it.kind}`).toContain(it.kind)
        if (it.kind === 'quote' || it.kind === 'simple') {
          expect(it.quotes.length, n).toBeGreaterThan(0)
          for (const q of it.quotes as Q[]) {
            expect(q.text.length, n).toBeGreaterThan(8)
            expect(q.by && q.book && q.url, `${n} ${q.text.slice(0, 30)}`).toBeTruthy()
            expect(q.attribution).toBe('qala')
            // A printed page on shamela.ws, the ayah on quran.ksu.edu.sa, the hadith's explanation on HadeethEnc.
            if (q.url.startsWith('https://shamela.ws/')) expect(q.ref, q.url).toMatch(/^ص\d+$/)
            else if (q.url.startsWith('https://quran.ksu.edu.sa/')) expect(q.ayah && q.context, q.url).toBeTruthy()
            else expect(q.url).toMatch(/^https:\/\/hadeethenc\.com\/ar\/browse\/hadith\/\d+$/)
            // The source's letters: no footnote numeral, quotation mark or brace of the edition (the Quran's words in ﴿﴾).
            expect(q.text, q.url).not.toMatch(/[٠-٩"{}]/)
          }
        }
        if (it.kind === 'simple') expect(it.text.length, n).toBeGreaterThan(10)
        if (it.kind === 'ayah') expect(it.id).toMatch(/^quran:\d{1,3}:\d{1,3}$/)
        if (it.kind === 'hadith') expect(it.id).toMatch(/^\d{1,7}$/)
        if (it.kind === 'ayah' || it.kind === 'hadith') expect(['evidence', 'dua']).toContain(it.role)
      }
    }
  })

  it('the three parts kept and more (never less than before): the meaning quoted, a plain reading beside its words, and the deeper one with the evidence, the scholars on its effect and the dua by the name', () => {
    for (const [n, e] of Object.entries(entries)) {
      expect(e.meaning.some((it) => it.kind === 'quote'), `${n} meaning`).toBe(true)
      expect(e.easy.filter((it) => it.kind === 'simple').length, `${n} easy`).toBeGreaterThanOrEqual(2)
      expect(e.easy.every((it) => it.kind === 'simple'), `${n} easy`).toBe(true)
      // The evidence, where our data has one for the card (المعطي and المنان have no ayah or hadith of their own: the
      // card shows the name and its readings alone, add-on 0072-add79 §2).
      const own = NAME_ENTRIES.find((x) => x.n === Number(n))!
      if (own.ayah || own.hadith || own.meaningAyah) expect(e.deep.some((it) => (it.kind === 'ayah' || it.kind === 'hadith') && it.role === 'evidence'), `${n} evidence`).toBe(true)
      expect(e.deep.filter((it) => it.kind === 'quote' || it.kind === 'simple').length, `${n} effect`).toBeGreaterThanOrEqual(2)
      // A dua by the name from the texts: one of the card's own duas, or al-Saʿdi on «فادعوه بها» (al-Aʿraf 180).
      const dua = e.deep.some((it) => it.kind !== 'quote' && it.kind !== 'simple' && it.role === 'dua') || e.deep.some((it) => it.kind === 'quote' && (it.quotes as Q[]).some((q) => q.ayah === 'quran:7:180'))
      expect(dua, `${n} dua`).toBe(true)
      // The card's own evidence is in its deeper reading.
      const card = NAME_ENTRIES.find((x) => x.n === Number(n))!
      for (const id of [card.ayah, card.hadith].filter(Boolean)) expect(e.deep.some((it) => (it.kind === 'ayah' || it.kind === 'hadith') && it.id === id), `${n} ${id}`).toBe(true)
      // Not less than the old reading: as many letters of text at least.
      const old = card.readings
      const was = [old.meaning, old.easy, ...old.deep].join('').length
      const now = itemsOf(e).reduce((k, it) => k + ('text' in it ? it.text.length : 0) + ('quotes' in it ? (it.quotes as Q[]).reduce((a, q) => a + q.text.length, 0) : 0), 0)
      expect(now, `${n} ${e.name}: ${now} < ${was}`).toBeGreaterThanOrEqual(was)
    }
  })

  it('every quote’s link opened (HTTP 200) and its page holds the words: a passing row of the link record', () => {
    for (const [n, e] of Object.entries(entries))
      for (const q of quotesOf(e)) {
        const row = rows.find((r) => r.url === q.url && r.quote === q.text)
        expect(row && row.status === 200 && row.found, `${n}: ${q.url} «${q.text.slice(0, 40)}»`).toBe(true)
      }
  })

  it('the book whose order inspired the list is not named', () => {
    expect(findForbidden(JSON.stringify(quotedFile))).toEqual([])
  })

  it.skipIf(!fs.existsSync(QURAN) || !fs.existsSync(KATHEER) || !fs.existsSync(HADITH))('each quote is in our copy of its source; each hadith is sahih or hasan; each ayah is in quran.jsonl', () => {
    const saadi = new Map<string, string>()
    const ayat = new Set<string>()
    for (const l of fs.readFileSync(QURAN, 'utf8').split('\n')) {
      if (!l) continue
      const r = JSON.parse(l)
      if (r.kind !== 'ayah') continue
      ayat.add(r.id)
      saadi.set(r.id, fold(String(r.saadi ?? '').replace(/<[^>]+>/g, ' ')))
    }
    const katheer = new Map<string, string>()
    for (const m of fs.readFileSync(KATHEER, 'utf8').matchAll(/\('katheer', (\d+), (\d+), '((?:[^']|'')*)'\)/g)) katheer.set(`quran:${m[1]}:${m[2]}`, fold(m[3].replace(/''/g, "'").replace(/<[^>]+>/g, ' ')))
    const hadith = new Map<string, { tier: string; text: string }>()
    for (const l of hadithLines('ar')) {
      if (!l.startsWith('{"lang":"ar"')) continue
      const r = JSON.parse(l)
      hadith.set(r.id, { tier: r.tier, text: fold(`${r.explanation} ${(r.hints ?? []).join(' ')}`) })
    }
    for (const [n, e] of Object.entries(entries)) {
      for (const it of itemsOf(e)) {
        if (it.kind === 'ayah') expect(ayat.has(it.id), `${n} ${it.id}`).toBe(true)
        if (it.kind === 'hadith') expect(['1', '2', '3'], `${n} ${it.id}`).toContain(hadith.get(it.id)?.tier)
      }
      for (const q of quotesOf(e)) {
        const m = q.url.match(/tafseer\/(saadi|katheer)\//)
        if (m) expect(holds((m[1] === 'saadi' ? saadi : katheer).get(q.ayah!) ?? '', q.text), `${n} ${q.url}`).toBe(true)
        const h = q.url.match(/hadeethenc\.com\/ar\/browse\/hadith\/(\d+)$/)
        if (h) expect(hadith.get(h[1])?.tier && holds(hadith.get(h[1])!.text, q.text), `${n} ${q.url}`).toBeTruthy()
      }
    }
  })

  it('the server: with the readings on, a card with them sends `quoted` and the old field made from them; a card without them keeps its old reading; off, neither', async () => {
    const on = await get(env(true), '/api/names/entry/18')
    expect(on.quoted).toEqual({ meaning: entries['18'].meaning, easy: entries['18'].easy, deep: entries['18'].deep })
    expect(on.readings).toEqual(quotedAsReadings(entries['18']))
    // A card the file has not reached yet keeps its own reading (while there is one).
    const rest = daily.entries.find((e) => !entries[String(e.n)])
    if (rest) {
      const old = await get(env(true), `/api/names/entry/${rest.n}`)
      expect(old.quoted).toBeUndefined()
      expect(old.readings).toEqual(rest.readings)
    }
    const off = await get(env(false), '/api/names/entry/18')
    expect(off.quoted).toBeUndefined()
    expect(off.readings).toBeUndefined()
    // The old field made from them: each quote in «» with its scholar, book and page; the evidence a link to its text.
    const r = quotedAsReadings(entries['97'])
    expect(r.meaning).toContain('«وإن كان عندنا تردد في إدخال (الحفي)')
    expect(r.meaning).toContain('(محمد بن صالح العثيمين، «القواعد المثلى في صفات الله وأسمائه الحسنى»، ص16)')
    expect(r.deep[0]).toContain('{{19:47|quran:19:47}}')
  })
})
