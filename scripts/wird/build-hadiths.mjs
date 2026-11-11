// «يومك وحفظك» (add-ons 0072-add154, 0072-add163 §٢): the hadiths the plan's screens quote, copied from our data as
// they are (data/processed/hadith.jsonl, HadeethEnc v1.7.0), never typed. Writes web/src/v2/wird/wird-hadiths.json:
//   - taahadu (5907) and adwamuha (66227): the text, grade and attribution in Arabic and in each built language
//     HadeethEnc has them in (a row whose text is the Arabic's is not a translation and is left out);
//   - sources (65532, 10951, 3449): «المصدر» links of «حالي اليوم», the grade and attribution only (no text on screen);
//   - forty: the 27 of an-Nawawi's Forty found in our data (relay/w1/0072-review-queue/yomak-hifz/verify.md §٣), in
//     two parts: those with both al-Bukhari's and Muslim's numbers in their references (agreed upon), then the rest;
//     each with its Arabic text, title, grade, attribution and its title, grade and attribution in each language;
//   - the al-Bukhari and Muslim numbers, read from the Arabic row's references («صحيح البخاري (…) (N)»).
// What waits for the coordinator's file (~/Downloads/sunnah-nawawi40-khatma-0072.json, add-on 0072-add163 §٢.1) is a
// registered slot with no text (`pending`): adding it later is data only.
//   node scripts/wird/build-hadiths.mjs
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = process.env.HADITH_JSONL ?? path.join(ROOT, 'data/processed/hadith.jsonl')
const OUT = path.join(ROOT, 'web/src/v2/wird/wird-hadiths.json')
const OUT_FORTY = path.join(ROOT, 'web/src/v2/wird/forty.json')
const OUT_SOURCES = path.join(ROOT, 'web/src/v2/wird/state-sources.json')
const OUT_PENDING = path.join(ROOT, 'web/src/v2/wird/pending.json')
/** «أَدْوَمُهَا وَإِنْ قَلَّ»: the five-minute session shows 66227 up to the end of the answer that starts with this word
 *  (the closing «»» after it): a slice of the row, never retyped (add-on 0072-add154 §٣). */
const ADWAMUHA_WORD = 'أَدْوَمُهَا'

export const TAAHADU = '5907'
export const ADWAMUHA = '66227'
export const SOURCES = { travel: '65532', ill: '10951', hayd: '3449' }
export const FORTY = [
  '66511', '66512', '66513', '66514', '66515', '66517', '66520', '66527', '66533',
  '4216', '4302', '4307', '65255', '66510', '66516', '66518', '66519', '66521', '66522', '66524', '66525', '66526', '66529', '66530', '66531', '66532', '66540',
]
/** Not in the plan until Ibn Rajab's words are copied from a fixed source (add-on 0072-add163 §٢.5). */
export const OUT_OF_PLAN = ['66535']

/** The built languages and their HadeethEnc code (shared/langs.ts). */
function builtLangs() {
  const src = fs.readFileSync(path.join(ROOT, 'shared/langs.ts'), 'utf8')
  const out = {}
  for (const m of src.matchAll(/\{ code: '([a-z]{2})'[^\n]*?status: 'built'[^\n]*?hadeethenc: (?:'([a-z]{2})'|null)/g)) out[m[1]] = m[2] ?? null
  return out
}

/** The numbers of al-Bukhari's and Muslim's Sahih in a reference field: the first «(N)» after each book's name. */
export function sahihNumbers(reference) {
  const pick = (book) => {
    const at = reference.indexOf(book)
    if (at < 0) return null
    const m = reference.slice(at + book.length).match(/^\s*(?:\([^)]*\/[^)]*\)\s*)?\((\d+)\)/)
    return m ? Number(m[1]) : null
  }
  return { bukhari: pick('صحيح البخاري'), muslim: pick('صحيح مسلم') }
}

const PENDING = {
  file: 'data/sources/sunnah-0072/sunnah-nawawi40-khatma-0072.json',
  sha256: '818d8e175ce6d95d2490895d6255df5776aa7a14eb65641cb1a44beb035caafe',
  why: 'add-on 0072-add163 §٢.1: the file is not on this Mac (11 November); nothing of it is written until it is copied from the file letter by letter',
  khatma: [],
  taahaduBukhari: null,
  forty: [],
  fortyTotal: 42,
  hadith41: null,
  ibnRajab: null,
}

async function main() {
  const langs = builtLangs()
  const want = new Set([TAAHADU, ADWAMUHA, ...Object.values(SOURCES), ...FORTY, ...OUT_OF_PLAN])
  const rows = {} // id → lang → row
  const rl = readline.createInterface({ input: fs.createReadStream(SRC, 'utf8'), crlfDelay: Infinity })
  for await (const line of rl) {
    const m = line.match(/"id":"(\d+)"/)
    if (!m || !want.has(m[1])) continue
    const r = JSON.parse(line)
    ;(rows[r.id] ??= {})[r.lang] = r
  }
  const ar = (id) => {
    const r = rows[id]?.ar
    if (!r) throw new Error(`hadith ${id}: no Arabic row in ${SRC}`)
    return r
  }
  /** Each built language's own row, when it is a translation (its text is not the Arabic's). */
  const translated = (id, fields) => {
    const out = {}
    for (const [code, he] of Object.entries(langs)) {
      if (code === 'ar' || !he) continue
      const r = rows[id]?.[he]
      if (!r || r.hadeeth === ar(id).hadeeth || r.title === ar(id).title) continue
      out[code] = Object.fromEntries(fields.map((f) => [f, r[f]]))
    }
    return out
  }
  const quote = (id) => {
    const r = ar(id)
    return { id, text: r.hadeeth, grade: r.grade, attribution: r.attribution, ...sahihNumbers(r.reference), tr: translated(id, ['hadeeth', 'grade', 'attribution']) }
  }
  const source = (id) => {
    const r = ar(id)
    return { id, grade: r.grade, attribution: r.attribution, ...sahihNumbers(r.reference), tr: translated(id, ['grade', 'attribution']) }
  }
  const forty = FORTY.map((id) => {
    const r = ar(id)
    if (!['sahih', 'hasan'].includes(r.class)) throw new Error(`hadith ${id}: class ${r.class} is not sahih or hasan`)
    const n = sahihNumbers(r.reference)
    return { id, part: n.bukhari && n.muslim ? 'agreed' : 'others', title: r.title, text: r.hadeeth, grade: r.grade, attribution: r.attribution, ...n, tr: translated(id, ['title', 'grade', 'attribution']) }
  })
  forty.sort((a, b) => (a.part === b.part ? 0 : a.part === 'agreed' ? -1 : 1))
  const out = {
    _about:
      'scripts/wird/build-hadiths.mjs: the hadiths of «يومك وحفظك» copied from data/processed/hadith.jsonl (HadeethEnc v1.7.0) as they are; checked byte for byte by worker/test/wird-0072.test.ts. the registered slots (./pending.json) that wait for the coordinator\'s file (add-on 0072-add163 §٢.1), in ./pending.json, no text until it is copied from that file.',
    version: ar(TAAHADU).version,
    taahadu: quote(TAAHADU),
    adwamuha: (() => {
      const q = quote(ADWAMUHA)
      const word = q.text.indexOf(ADWAMUHA_WORD)
      const end = word < 0 ? -1 : q.text.indexOf('»', word)
      if (end < 0) throw new Error('66227: the answer «أدومها وإن قل» is not in the row')
      return { ...q, cut: q.text.slice(0, end + 1) }
    })(),
    fortyIds: forty.map((f) => f.id),
    outOfPlan: OUT_OF_PLAN,

  }
  fs.writeFileSync(OUT, JSON.stringify(out) + '\n')
  // The registered slots, in a small file of their own (the khatma's page reads it in the main bundle). Written only
  // when absent: once the coordinator's file is copied into it, a rebuild of the hadiths keeps it.
  if (!fs.existsSync(OUT_PENDING)) fs.writeFileSync(OUT_PENDING, JSON.stringify(PENDING, null, 1) + '\n')
  // «حالي اليوم»'s links in a small file of their own («أهدافي» reads them; the rest is in the plan's chunk).
  fs.writeFileSync(OUT_SOURCES, JSON.stringify({ _about: out._about, version: out.version, sources: Object.fromEntries(Object.entries(SOURCES).map(([k, id]) => [k, source(id)])) }) + '\n')
  // The Forty in a file of its own, read only when its screen opens.
  fs.writeFileSync(OUT_FORTY, JSON.stringify({ _about: out._about, version: out.version, forty }) + '\n')
  for (const f of [OUT, OUT_SOURCES, OUT_FORTY]) console.log(`${path.relative(ROOT, f)}: ${fs.statSync(f).size} bytes`)
  console.log(`${forty.length} of the Forty (${forty.filter((f) => f.part === 'agreed').length} agreed upon)`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
