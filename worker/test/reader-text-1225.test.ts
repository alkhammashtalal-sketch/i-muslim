// The Quran's text as the reading screen draws it (the review of 25 December 2026): every ayah of every sura, in the reading
// text, in each of the Complex's eight mushafs and on the page coloured by the tajweed. What is drawn, joined, is the text
// that was given, mark for mark and space for space; each ayah once, in its order, under its own number; nothing beside it
// but its marker, which is all that a screen reader is given of it (CLAUDE.md §11: no machine voice reads the Quran).
// The full texts are on a developer's machine alone (CLAUDE.md §7); made-up words in their shapes run everywhere.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, describe, expect, it, vi } from 'vitest'

const mem = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size } }
}
const store = mem()
vi.stubGlobal('localStorage', store)
vi.stubGlobal('sessionStorage', mem())
vi.stubGlobal('location', new URL('https://example.invalid/'))
vi.stubGlobal('__ASK_MOCK__', false)

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')
// The sura, the mushaf's text and its tajweed given instead of fetched, as reader-1224.test.ts does.
const TMP = path.join(ROOT, 'web/.reader-text-1225')
fs.mkdirSync(TMP, { recursive: true })
afterAll(() => fs.rmSync(TMP, { recursive: true, force: true }))
{
  const GIVEN: [string, string][] = [
    ["useState<{ key: string; s: SuraResponse | null } | 'error' | null>(null)", 'useState<any>((globalThis as any).__SURA)'],
    ["useUthmaniSura(sura, mushaf, mode === 'mushaf')", "(mode === 'mushaf' ? (globalThis as any).__MUSHAF : undefined)"],
    ['useSuraTajweed(sura, colors && uthHafs)', '(colors && uthHafs ? (globalThis as any).__TAJWEED : undefined)'],
  ]
  let src = read('web/src/quran/SuraView.tsx')
  for (const [a, b] of GIVEN) {
    if (src.split(a).length !== 2) throw new Error(`SuraView.tsx: not once: ${a}`)
    src = src.replace(a, b)
  }
  src = src.replace(/(from |import\(|import )'(\.{1,2}\/[^']+)'/g, (_, k, rel) => `${k}'${path.resolve(ROOT, 'web/src/quran', rel)}'`)
  fs.writeFileSync(path.join(TMP, 'View.tsx'), `import React from 'react'\n${src}`)
}

const { createElement: h } = await import('../../web/node_modules/react')
const { renderToStaticMarkup } = await import('../../web/node_modules/react-dom/server')
const { I18nContext, STRINGS } = await import('../../web/src/i18n')
const { savePrefs } = await import('../../web/src/quran/prefs')
const { setMushaf, ayahText } = await import('../../web/src/quran/uthmani')
const { setTajweedColors } = await import('../../web/src/quran/tajweed')
const { pageOf } = await import('../../web/src/v2/reading/meta')
const { SuraView } = await import('../../web/.reader-text-1225/View')
const { AyahEnd } = await import('../../web/src/quran/AyahEnd')
const { AyahWords } = await import('../../web/src/quran/AyahWords')
const { alignWords } = await import('../../web/src/quran/align')

// ---- the markup read back as a tree (what React writes is well formed)
type El = { tag: string; at: Record<string, string>; kids: (El | string)[] }
const decode = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta']) // (React closes the svg's own elements)
function tree(html: string): El {
  const root: El = { tag: '#', at: {}, kids: [] }
  const open = [root]
  const re = /<(\/)?([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/)?>|([^<]+)/g
  let end = 0
  for (let m = re.exec(html); m; m = re.exec(html)) {
    if (m.index !== end) throw new Error(`markup not read at ${end}: ${html.slice(end, end + 60)}`)
    end = re.lastIndex
    const top = open[open.length - 1]
    if (m[5] !== undefined) top.kids.push(decode(m[5]))
    else if (m[1]) {
      if (top.tag !== m[2]) throw new Error(`</${m[2]}> closes <${top.tag}>`)
      open.pop()
    } else {
      const el: El = { tag: m[2], at: Object.fromEntries([...m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map((x) => [x[1], decode(x[2] ?? '')])), kids: [] }
      top.kids.push(el)
      if (!m[4] && !VOID.has(m[2])) open.push(el)
    }
  }
  if (end !== html.length || open.length !== 1) throw new Error('markup not whole')
  return root
}
const isEl = (x: El | string): x is El => typeof x !== 'string'
const has = (e: El, c: string) => (e.at.class ?? '').split(' ').includes(c)
const all = (e: El, f: (x: El) => boolean, out: El[] = []): El[] => {
  for (const k of e.kids) if (isEl(k)) (f(k) && out.push(k), all(k, f, out))
  return out
}
/** Everything written in an element, in its order; `skip`: elements left out. */
const text = (e: El | string, skip: (x: El) => boolean = () => false): string => (typeof e === 'string' ? e : skip(e) ? '' : e.kids.map((k) => text(k, skip)).join(''))
const marker = (e: El) => has(e, 'ayah-num') || e.at['data-testid'] === 'ayah-own-num'
const mute = (e: El) => e.at['aria-hidden'] === 'true'

// ---- the page drawn, and what must be true of it
type Row = { aya: number; id: string; text: string; page: number; text_en?: string }
type Uth = { sura: number; basmala?: string; ayat: { aya: number; words: string[]; hizb?: boolean }[] }
type Key = Parameters<typeof setMushaf>[0]
type Drawn = { sura: number; name: string; basmala: string | null; rows: Row[]; mode: 'mushaf' | 'ayah'; key?: Key; uth?: Uth | null; spans?: Record<string, number[][]> }
const NUM = (n: number) => [...String(n)].map((d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]).join('')
const NB = '\u00a0'

function draw({ sura, name, basmala, rows, mode, key = 'hafs', uth = null, spans }: Drawn): El {
  store.clear()
  savePrefs({ mode })
  setTajweedColors(!!spans)
  setMushaf(key)
  vi.stubGlobal('__SURA', { key: `${sura}|false|ar`, s: { n: sura, name, basmala, ayat: rows } })
  vi.stubGlobal('__MUSHAF', uth)
  vi.stubGlobal('__TAJWEED', spans)
  return tree(renderToStaticMarkup(h(I18nContext.Provider, { value: { lang: 'ar', t: STRINGS.ar, content: 'ar', world: null } as never }, h(SuraView as never, { sura, onOpen: () => undefined } as never))))
}
/** How many ayat were found right; throws at the first that is not. */
function check(d: Drawn): number {
  const page = draw(d)
  const own = d.mode === 'mushaf' && !!d.uth && (d.key ?? 'hafs') !== 'hafs'
  const want = d.mode === 'mushaf' && d.uth ? d.uth.ayat.map((a) => ({ aya: a.aya, text: ayahText(a as never) })) : d.rows.map((a) => ({ aya: a.aya, text: a.text }))
  const spans = all(page, (e) => has(e, own ? 'ayah-own' : 'ayah'))
  const at = (n: number) => `${d.sura}:${n} ${d.mode} ${d.uth ? (d.key ?? 'hafs') : 'reading text'}${d.spans ? ' coloured' : ''}`
  if (spans.length !== want.length) throw new Error(`${at(0)}: ${spans.length} ayat drawn of ${want.length}`)
  want.forEach((w, i) => {
    const e = spans[i]
    if (w.aya !== i + 1) throw new Error(`${at(i + 1)}: the source's own order`)
    // its text, whole: the words, the no-break space of its marker, and between two ayat of a page one space
    expect(text(e, marker), at(w.aya)).toBe(`${w.text}${NB}${d.mode === 'mushaf' ? ' ' : ''}`)
    if (!own && (e.at.id !== `a-${w.aya}` || e.at['data-aya'] !== String(w.aya))) throw new Error(`${at(w.aya)}: drawn as ${e.at.id}`)
    // its marker: one, last, its own number, and its name for a screen reader
    const marks = all(e, marker)
    if (marks.length !== 1 || text(marks[0]).trim() !== NUM(w.aya)) throw new Error(`${at(w.aya)}: marker «${marks.map((m) => text(m))}»`)
    const label = marks[0].at['aria-label'] ?? ''
    if ((label.match(/[٠-٩]+/g) ?? []).join() !== NUM(w.aya) || !label.includes(d.name)) throw new Error(`${at(w.aya)}: named «${label}»`)
    // and no word of the ayah is read by the machine voice
    const heard = text(e, (x) => mute(x) || marker(x))
    if (/\S/.test(heard)) throw new Error(`${at(w.aya)}: read aloud «${heard}»`)
  })
  // the ayat stand in their pages (Hafs's), and between two of them there is nothing
  if (d.mode === 'mushaf' && !own) {
    const sections = all(page, (e) => e.tag === 'section' && !!e.at['aria-label'] && all(e, (x) => has(x, 'mushaf-text')).length > 0)
    const byPage = new Map<number, number[]>()
    for (const r of d.rows) byPage.set(r.page, [...(byPage.get(r.page) ?? []), r.aya])
    expect(sections.map((s) => [(/[٠-٩]+/.exec(s.at['aria-label']) ?? [''])[0], all(s, (e) => has(e, 'ayah')).map((e) => Number(e.at['data-aya']))])).toEqual([...byPage].map(([p, a]) => [NUM(p), a]))
  }
  for (const p of all(page, (e) => has(e, 'mushaf-text'))) if (p.kids.some((k) => !isEl(k) || !(has(k, 'ayah') || has(k, 'ayah-own')))) throw new Error(`${at(0)}: something between the ayat`)
  const bas = all(page, (e) => has(e, 'basmala'))
  expect(bas.map((b) => text(b)), `${at(0)}: the basmala`).toEqual([(d.mode === 'mushaf' && d.uth ? d.uth.basmala : d.basmala) ?? null].filter(Boolean))
  return want.length
}

/** The ayah's panel: the reading text by its words, tied to the Complex's (AyahSheet.tsx); the Complex's own words with
 *  their colours; and the reading text plain, until the Complex's come. */
function panel(given: string, words: string[], hizb: boolean | undefined, spans?: number[][]) {
  const box = (el: unknown) => tree(renderToStaticMarkup(h(I18nContext.Provider, { value: { lang: 'ar', t: STRINGS.ar, content: 'ar', world: null } as never }, el as never)))
  const mark = h('i', { className: 'ayah-num' }, '٠')
  const tap = () => undefined
  const map = alignWords(given.trimEnd().split(/ +/), words)
  const drawn = [
    [box(h(AyahWords as never, { text: given, map, total: words.length, onWord: tap } as never, mark)), given],
    [box(h(AyahWords as never, { words, spans, hizb, onWord: tap } as never, mark)), ayahText({ aya: 1, words, hizb } as never)],
    [box(h(AyahEnd as never, { text: given } as never, mark)), given],
  ] as const
  for (const [e, want] of drawn) {
    if (text(e, marker) !== want + NB) throw new Error(`the panel draws «${text(e, marker)}» of «${want}»`)
    // each word a button, named by its place and never by its letters; the places in their order
    const taps = all(e, (x) => x.at.role === 'button')
    const w = taps.map((x) => Number(x.at['data-w']))
    if (w.some((x, i) => x < (w[i - 1] ?? 0) || x >= words.length)) throw new Error(`the panel's words ${w}`)
    for (const x of taps) if (!(x.at['aria-label'] ?? '').includes(`${NUM(Number(x.at['data-w']) + 1)} من ${NUM(words.length)}`)) throw new Error(`a word named «${x.at['aria-label']}»`)
  }
  return map.filter((x) => x === null).length
}

describe('in made-up words, everywhere', () => {
  const rows = (n: number): Row[] => ['كَلِمَةٌ', 'كَلِمَةٌ أُخْرَى ۖ وَآخِرُ', '۞ رُبْعٌ ثُمَّ كَلِمَاتٌ', 'سَجْدَةٌ هُنَا ۩', 'كَلِمَةٌ ۛ وَكَلِمَةٌ ۛ'].map((t, i) => ({ aya: i + 1, id: `quran:${n}:${i + 1}`, text: t, page: 1 + (i >> 1) }))
  const uth = (n: number): Uth => ({ sura: n, basmala: 'البَسمَلة', ayat: rows(n).map((r) => ({ aya: r.aya, words: r.text.replace('۞ ', '').split(' '), ...(r.text.startsWith('۞') && { hizb: true }) })) })
  const base = { sura: 2, name: 'السورة', basmala: 'البسملة', rows: rows(2) }
  it('the reading text, as a page and ayah by ayah', () => {
    expect(check({ ...base, mode: 'mushaf' })).toBe(5)
    expect(check({ ...base, mode: 'ayah' })).toBe(5)
  })
  it.each(['hafs', 'warsh', 'shubah'] as const)('the Complex’s text of %s', (key) => expect(check({ ...base, mode: 'mushaf', key, uth: uth(2) })).toBe(5))
  it('the ayah’s panel, by its words', () => {
    for (const r of rows(2)) panel(r.text, r.text.replace('۞ ', '').split(' '), r.text.startsWith('۞'))
  })
  it('coloured by the tajweed', () => expect(check({ ...base, mode: 'mushaf', uth: uth(2), spans: { '1': [[0, 0, 2, 0]], '3': [[1, 1, 3, 2]], '5': [[2, 0, 1, 1]] } })).toBe(5))
})

const SOURCE = path.join(ROOT, 'data/processed/quran.jsonl')
const FILE = (k: string) => path.join(ROOT, `web/public/uthmani/${k}.json`)
const KEYS: [Key, number][] = [['hafs', 6236], ['shubah', 6236], ['warsh', 6214], ['qalun', 6214], ['bazzi', 6220], ['qunbul', 6220], ['douri', 6217], ['susi', 6217]]
const full = fs.existsSync(SOURCE)
const quran = new Map<number, (Row & { sura_name: string })[]>()
if (full) for (const l of read('data/processed/quran.jsonl').split('\n')) if (l) { const r = JSON.parse(l); quran.set(r.sura, [...(quran.get(r.sura) ?? []), { aya: r.aya, id: r.id, text: r.text, page: r.page, text_en: r.text_en, sura_name: r.sura_name }]) }
const of = (n: number) => ({ sura: n, name: quran.get(n)![0].sura_name, basmala: n === 1 || n === 9 ? null : quran.get(1)![0].text, rows: quran.get(n)! })
const SURAS = Array.from({ length: 114 }, (_, i) => i + 1)
const sum = (f: (n: number) => number) => SURAS.reduce((s, n) => s + f(n), 0)

describe.skipIf(!full)('the full texts, every ayah of the 114 suras', () => {
  it('the reading text, as a page and ayah by ayah', () => {
    expect(sum((n) => check({ ...of(n), mode: 'mushaf' }))).toBe(6236)
    expect(sum((n) => check({ ...of(n), mode: 'ayah' }))).toBe(6236)
  }, 240_000)
  it('its pages are the Madinah mushaf’s, as the top of the screen says them', () => {
    for (const n of SURAS) for (const r of quran.get(n)!) if (pageOf(n, r.aya) !== r.page) throw new Error(`${n}:${r.aya} page ${r.page}, said ${pageOf(n, r.aya)}`)
  })
  for (const [key, count] of KEYS)
    it.skipIf(!fs.existsSync(FILE(key)))(`the Complex’s text of ${key}: ${count} ayat`, () => {
      const { suras } = JSON.parse(fs.readFileSync(FILE(key), 'utf8')) as { suras: Uth[] }
      expect(sum((n) => check({ ...of(n), mode: 'mushaf', key, uth: suras[n - 1] }))).toBe(count)
    }, 240_000)
  it.skipIf(!fs.existsSync(FILE('hafs')))('the ayah’s panel, by its words', () => {
    const { suras } = JSON.parse(fs.readFileSync(FILE('hafs'), 'utf8')) as { suras: Uth[] }
    let n = 0
    for (const s of SURAS)
      for (const r of quran.get(s)!) {
        const u = suras[s - 1].ayat[r.aya - 1]
        panel(r.text, u.words, u.hizb)
        n++
      }
    expect(n).toBe(6236)
  }, 240_000)
  it.skipIf(!fs.existsSync(FILE('hafs')) || !fs.existsSync(path.join(ROOT, 'web/public/qul/tajweed/2.json')))('the page coloured by the tajweed', () => {
    const { suras } = JSON.parse(fs.readFileSync(FILE('hafs'), 'utf8')) as { suras: Uth[] }
    let coloured = 0
    const drawn = sum((n) => {
      const a = (JSON.parse(read(`web/public/qul/tajweed/${n}.json`)) as { a: Record<string, number[][]> }).a
      coloured += Object.keys(a).length
      return check({ ...of(n), mode: 'mushaf', uth: suras[n - 1], spans: a })
    })
    expect(drawn).toBe(6236)
    expect(coloured).toBeGreaterThan(5900)
  }, 240_000)
})
