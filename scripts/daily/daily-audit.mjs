// add-on 0072-add157 §5.2–§5.3: every daily card by Talal's standard («كل شيء صحيح إثباته، له رابط، وتفسير وتوضيح»):
// its source with the book and the page (or number), a link that opens and holds the text (data/daily-links.json, by
// scripts/daily/daily-links.mjs), its grade or the state of its chain, a simple explanation quoted from a scholar, and
// its translation (human where it exists: QuranEnc or the KSU file for ayat, HadeethEnc for hadiths). Writes
// data/daily-audit.json: per kind the counts, and each item that misses something, with what it misses.
//   node scripts/daily/daily-audit.mjs
import fs from 'node:fs'
import path from 'node:path'
import { dailyLinks } from './daily-links.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const jsonl = (p) =>
  fs
    .readFileSync(path.join(ROOT, p), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l))

// the built interface languages and where each one's translations come from (shared/langs.ts)
const langsSrc = fs.readFileSync(path.join(ROOT, 'shared/langs.ts'), 'utf8')
const LANGS = [...langsSrc.matchAll(/code: '([a-z]+)'[^\n]*?status: '([a-z]+)'[^\n]*?meanings: ('?[a-z]+'?|null)[^\n]*?hadeethenc: ('?[a-z-]+'?|null)/g)]
  .filter((m) => m[2] === 'built')
  .map((m) => ({ code: m[1], meanings: m[3].replace(/'/g, ''), hadeethenc: m[4] === 'null' ? null : m[4].replace(/'/g, '') }))

const links = fs.existsSync(path.join(ROOT, 'data/daily-links.json')) ? read('data/daily-links.json').results : {}
/** A link passes when its page answered 200 and holds the item's text. */
const linkOk = (it) => {
  const r = links[it.url]
  return !!r && r.status === 200 && r.needles[it.needle] === true
}

const items = dailyLinks()
const byKind = (kind) => items.filter((x) => x.kind === kind)
const quran = new Map(jsonl('data/processed/quran.jsonl').map((r) => [r.id, r]))
const hadith = new Map(jsonl('data/processed/hadith.jsonl').filter((r) => r.lang === 'ar').map((r) => [r.id, r]))

const report = { _about: '', built_langs: LANGS.map((l) => l.code), kinds: {} }
function kind(name, rows) {
  const gaps = rows.filter((r) => r.missing.length)
  const count = (k) => rows.filter((r) => r.missing.includes(k)).length
  report.kinds[name] = {
    items: rows.length,
    complete: rows.length - gaps.length,
    missing: Object.fromEntries(['source', 'ref', 'link', 'grade', 'explain', 'translation'].map((k) => [k, count(k)])),
    gaps: gaps.map((r) => ({ key: r.key, missing: r.missing, ...(r.note ? { note: r.note } : {}) })),
  }
}

// the ayah of the day: the Quran (no grade to give), al-Muyassar and al-Saʿdi, and each language's human meaning
{
  const rows = byKind('ayah-of-day').map((it) => {
    const r = quran.get(it.key)
    const missing = []
    if (!r?.ref) missing.push('source', 'ref')
    if (!linkOk(it)) missing.push('link')
    if (!r?.muyassar || !r?.saadi) missing.push('explain')
    // every built language has a human meaning (QuranEnc, or the KSU file for English, Malay and Bengali)
    const none = LANGS.filter((l) => l.code !== 'ar' && !l.meanings)
    if (none.length) missing.push('translation')
    return { key: it.key, missing, ...(none.length ? { note: `no human meaning: ${none.map((l) => l.code).join(' ')}` } : {}) }
  })
  kind('ayah-of-day', rows)
}

// the hadith of the day: HadeethEnc's attribution and reference (book, volume, page, number), its grade and
// explanation, and its human translations in the built languages HadeethEnc has
{
  const heLangs = LANGS.filter((l) => l.code !== 'ar')
  // a language HadeethEnc has not translated a hadith into reads the Arabic with its badge (CLAUDE.md §4: never a
  // machine translation of a hadith): counted per language, not a gap of the card
  const arabicOnly = {}
  const rows = byKind('hadith-of-day').map((it) => {
    const r = hadith.get(it.key)
    const missing = []
    if (!r?.attribution) missing.push('source')
    if (!/\d/.test(String(r?.reference ?? ''))) missing.push('ref')
    if (!linkOk(it)) missing.push('link')
    if (!r?.grade) missing.push('grade')
    if (!r?.explanation) missing.push('explain')
    const have = new Set(r?.translations ?? [])
    for (const l of heLangs) if (!l.hadeethenc || !have.has(l.hadeethenc)) arabicOnly[l.code] = (arabicOnly[l.code] ?? 0) + 1
    return { key: it.key, missing }
  })
  kind('hadith-of-day', rows)
  // as a list, not keyed by language code (scripts/i18n/inventory.mjs reads language-keyed files as interface strings)
  report.kinds['hadith-of-day'].translation = { human: 'HadeethEnc', arabic_only: Object.entries(arabicOnly).map(([lang, hadiths]) => ({ lang, hadiths })) }
}

// «من أقوال السلف»
{
  const cards = read('data/salaf-daily.json').cards
  const rows = cards.map((c) => {
    const it = items.find((x) => x.kind === 'salaf' && x.key === String(c.n))
    const missing = []
    if (!c.book_title || !c.author_by) missing.push('source')
    if (!c.vol_page) missing.push('ref')
    if (!linkOk(it)) missing.push('link')
    // the chain: «قال» (the review found a named chain with no break), «يُروى… ولا يثبت» no longer shown; the new
    // cards with each narrator's grade quoted, and their proof pages passing
    const proofs = items.filter((x) => x.kind === 'salaf-chain' && x.key.startsWith(`${c.n}:`))
    if (c.attribution !== 'qala' || proofs.some((p) => !linkOk(p))) missing.push('grade')
    const ex = items.find((x) => x.kind === 'salaf-explain' && x.key === String(c.n))
    if (!c.explain || (ex && !linkOk(ex))) missing.push('explain')
    // Arabic interface only (add-on 0072-add4 §5 أ): no translation of the saying itself until §7's pipeline
    missing.push('translation')
    return {
      key: String(c.n),
      missing,
      note: [c.chain ? `chain: ${c.chain.narrators?.length ?? 0} narrators quoted from «تقريب التهذيب», ${c.chain.also?.length ?? 0} more proof pages${c.chain.grade ? ', the author’s grading' : ''}` : 'chain: «قال» by the review of 0072-add4 (named, no break on the page); no narrator proofs yet', c.explain ? `explanation: ${c.explain.kind} ${c.explain.id}` : 'no quoted explanation in our sources yet', 'translation: Arabic card only (0072-add4 §5 أ)'].join('; '),
    }
  })
  kind('salaf', rows)
}

// «اسم من أسماء الله» (its readings are being rewritten by names-157; here only its sources and links)
{
  const entries = read('data/names-daily.json').entries
  const rows = entries.map((e) => {
    const k = `${e.n} ${e.name}`
    const mine = items.filter((x) => x.kind.startsWith('name-') && x.key.startsWith(`${e.n} `))
    const missing = []
    if (!e.ayah && !e.hadith) missing.push('source')
    const bad = mine.filter((x) => !linkOk(x))
    if (bad.length) missing.push('link')
    return { key: k, missing, ...(bad.length ? { note: bad.map((b) => `${b.kind} ${b.url}`).join(' ; ') } : {}) }
  })
  kind('name', rows)
}

report._about =
  'add-on 0072-add157 §5.2–§5.3: each daily card checked by scripts/daily/daily-audit.mjs against data/daily-links.json: source (book), ref (page or number), link (HTTP 200 and the page holds the text), grade (or the state of the chain), explain (a simple explanation quoted from a scholar in our sources), translation (human: QuranEnc/KSU for ayat, HadeethEnc for hadiths, in every built language). `gaps` lists each item that misses something; worker/test/daily-cards-0072-add157.test.ts keeps every link passing and lets no gap grow.'
report.checked_links_at = fs.existsSync(path.join(ROOT, 'data/daily-links.json')) ? read('data/daily-links.json').checked_at : null
fs.writeFileSync(path.join(ROOT, 'data/daily-audit.json'), JSON.stringify(report, null, 1) + '\n')
for (const [k, v] of Object.entries(report.kinds)) console.log(k, v.items, 'complete', v.complete, JSON.stringify(v.missing))
