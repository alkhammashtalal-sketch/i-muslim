// Item A1, batches 1, 2 and 3 (decisions-1.3 #28 (ب)): the draft of al-Tafsir al-Muyassar translated by method 2 (CLAUDE.md §1),
// data/method2/muyassar/<lang>.json, written a chunk at a time and never left half-written.
//
//   node scripts/translate/muyassar-m2.mjs next <lang> [n=50] [S1-S2]  the next n ayat of the batch with no row yet
//                                                                  (only suras S1 to S2 if given: batch 2 goes juz' by
//                                                                  juz'; or S1:A1-S2:A2, both included, for a juz'
//                                                                  that cuts a sura, as batch 3), their Arabic Muyassar
//                                                                  numbered by sentence
//   node scripts/translate/muyassar-m2.mjs add <lang> <chunk.json> add a chunk: { "S:A": { "s": [sentences],
//                                                                  "b": [English back-translation, one per sentence],
//                                                                  "x": { "<term key>": "why the term is not rendered" },
//                                                                  "h": [a hadith kept in Arabic: { kind, ar, source,
//                                                                  hadith, url }] (decisions-1.3 #31),
//                                                                  "hh": [{ kind: "hadith-human", hadith, lang, ar, text, source,
//                                                                  url }] HadeethEnc's human translation of a kept hadith, its
//                                                                  matching span verbatim, shown beside the Arabic (decision 155),
//                                                                  "he": [{ run, reason }] ordinary Arabic that a hadith also has,
//                                                                  named so the hadith-wording scan (decision 154) lets it pass } }
//   node scripts/translate/muyassar-m2.mjs status
//
// `add` takes the Arabic from data/processed/quran.jsonl itself (byte for byte, by id), builds each row and checks it
// with scripts/translate/check.mjs checkMuyassarRow; a chunk with any error is refused whole and nothing is written.
// The file is written to a temporary name and renamed, in Mushaf order.
//
// What is translated is the Muyassar's text only, never the ayah: where the Muyassar quotes the ayah's words, their
// meaning is rendered inside the commentary, not as a translation of the Quran. Translator: Claude Opus 5.5.
import fs from 'node:fs'
import path from 'node:path'
import { checkMuyassarRow, muyassarContext, MUYASSAR_BACKLOG_LANGS, muyassarEntries, muyassarGlossaryTerms, MUYASSAR_DIR, MUYASSAR_LANGS, splitSentences, withoutHadith } from './check.mjs'
import { batchIds, inAyahRange, scopeOf } from './muyassar-scope.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const fileOf = (lang) => path.join(ROOT, MUYASSAR_DIR, `${lang}.json`)
const NAMES = { ms: 'Malay', de: 'German', pt: 'Portuguese', ur: 'Urdu', ha: 'Hausa', so: 'Somali', yo: 'Yoruba', am: 'Amharic', ru: 'Russian', sw: 'Swahili', bn: 'Bengali', en: 'English', es: 'Spanish', fr: 'French', hi: 'Hindi', id: 'Indonesian', tr: 'Turkish' }

export function header(lang, planned) {
  // decision 147: the seven languages of the 1.2 era hold only the rows of the ayat BACKLOG_144 names for them
  if (MUYASSAR_BACKLOG_LANGS.includes(lang))
    return {
      lang,
      set: 'muyassar',
      about: `Item A1, batch 27 (relay/w1/0072-review-queue/decisions-1.3.md #147): the published 1.2-era Muyassar files in ${NAMES[lang]} that translate an ayah's words, redone by method 2 for the ayat BACKLOG_144 names (scripts/translate/muyassar-scope.mjs) and no others. Each row starts from the reviewed 1.2 text (web/public/explain/${lang}/<S>_<A>.json) and changes only the spans that translate the ayah's words: ${['bn', 'hi'].includes(lang) ? "the ayah's Arabic words byte for byte (decision 62)" : 'the transliteration in parentheses (decision 48)'}, with the bridge the following text needs and a back-translation per sentence (decision 56). \`ar\` is the Muyassar of data/processed/quran.jsonl (source أ) byte for byte; the ayah itself is never translated. Draft: not shown in the app until an independent review by another model passes it (scripts/translate/publish-muyassar-m2.mjs --replace).`,
      source: 'data/processed/quran.jsonl `muyassar` (quran.ksu.edu.sa, source أ); the reviewed 1.2 text of web/public/explain/' + lang,
      translator: 'Claude Sonnet 5.5 (claude-sonnet-5-5) over the reviewed 1.2 text, with scripts/translate/glossary/' + lang + '.json (muyassar)',
      label: 'ترجمة آلية',
      status: 'draft',
      reviewer: null,
      planned,
      rows: [],
    }
  return {
    lang,
    set: 'muyassar',
    about: `Item A1, batches 1, 2 and 3 (relay/w1/0072-review-queue/decisions-1.3.md #28 (ب)): al-Tafsir al-Muyassar translated into ${NAMES[lang]} by method 2 (CLAUDE.md §1, rule 2), for the ayat of the batches (1: al-Fatiha, Juz' 'Amma, and the ayat the app shows by itself; 2: Juz' 29, then Juz' 28; 3: Juz' 27, then Juz' 26) that have no tafsir in ${NAMES[lang]} by the language-barrier audit's rule (scripts/translate/muyassar-scope.mjs). Our own translation, not a source text: \`ar\` is the Muyassar of data/processed/quran.jsonl (source أ) byte for byte, \`sentences\` one per Arabic sentence (split after . ؛ ؟ !, as worker/src/explain.ts splitSentences), \`backSentences\` the translation back into English for the reviewer, \`glossaryTerms\` the terms of the glossary's muyassar section it renders. The ayah itself is never translated. Draft: not shown in the app until an independent review by another model passes it (scripts/translate/publish-muyassar-m2.mjs); shown then marked «ترجمة آلية» with the Arabic beside it.`,
    source: 'data/processed/quran.jsonl `muyassar` (quran.ksu.edu.sa, source أ)',
    translator: 'Claude Opus 5.5 (claude-opus-5-5), the strongest model at hand, with scripts/translate/glossary/' + lang + '.json (muyassar)',
    label: 'ترجمة آلية',
    status: 'draft',
    reviewer: null,
    planned,
    rows: [],
  }
}

export function readFile(lang) {
  const f = fileOf(lang)
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}

function writeFile(lang, d) {
  const order = new Map(batchIds().map((id, i) => [id, i]))
  d.rows.sort((a, b) => (order.get(a.id) ?? 1e9) - (order.get(b.id) ?? 1e9))
  const f = fileOf(lang)
  fs.mkdirSync(path.dirname(f), { recursive: true })
  const tmp = `${f}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(d, null, 1) + '\n')
  fs.renameSync(tmp, f)
}

/** One row from the translator's chunk entry. */
export function buildRow(id, ar, entry, gl) {
  const sentences = entry.s.map((s) => s.trim())
  const backSentences = (entry.b ?? []).map((s) => s.trim())
  const text = sentences.join(' ')
  const hq = entry.h?.length ? entry.h : []
  return {
    id,
    ar,
    sentences,
    text,
    backSentences,
    backTranslation: backSentences.join(' '),
    glossaryTerms: muyassarGlossaryTerms(withoutHadith(ar, hq), withoutHadith(text, hq), muyassarEntries(gl)),
    ...(entry.x && Object.keys(entry.x).length ? { termExceptions: entry.x } : {}),
    ...(entry.q?.length ? { humanQuotes: entry.q } : {}),
    ...(hq.length ? { hadithQuotes: hq } : {}),
    ...(entry.hh?.length ? { hadithHuman: entry.hh } : {}),
    ...(entry.partialQuotes?.length ? { partialQuotes: entry.partialQuotes } : {}),
    ...(entry.he?.length ? { hadithExceptions: entry.he } : {}),
    mark: 'machine',
    label: 'ترجمة آلية',
    status: 'draft',
    reviewer: null,
  }
}

async function next(lang, n, suras) {
  const s = await scopeOf(lang)
  const done = new Set((readFile(lang)?.rows ?? []).map((r) => r.id))
  const ctx = await muyassarContext(lang)
  // S1-S2 (whole suras) or S1:A1-S2:A2 (both included)
  const [a, b] = (suras ?? '1-114').split('-')
  const lo = a.split(':').map(Number)
  const hi = (b ?? a).split(':').map(Number)
  const from = [lo[0], lo[1] ?? 1]
  const to = [hi[0], hi[1] ?? 999]
  const pending = s.ids.filter((id) => !done.has(id)).filter((id) => {
    const [, sura, aya] = id.split(':').map(Number)
    return inAyahRange({ sura, aya }, from, to)
  })
  // al-Muyassar often explains several ayat together in one text: each text once, with the ayat that share it
  const groups = new Map()
  for (const id of pending) {
    const ar = ctx.source(id)
    if (!groups.has(ar)) groups.set(ar, [])
    groups.get(ar).push(id)
  }
  let shown = 0
  const out = []
  for (const [ar, ids] of groups) {
    if (shown >= n) break
    shown += ids.length
    out.push(`## ${ids[0].slice(6)}${ids.length > 1 ? ` (with ${ids.slice(1).map((x) => x.slice(6)).join(' ')}: the same text)` : ''}`)
    splitSentences(ar).forEach((x, i) => out.push(`${i + 1}. ${x}`))
  }
  console.log(`${lang}: ${s.ids.filter((id) => done.has(id)).length}/${s.ids.length} done (${groups.size} texts left); next ${shown} ayat`)
  console.log(out.join('\n'))
}

async function add(lang, chunkFile) {
  const chunk = JSON.parse(fs.readFileSync(chunkFile, 'utf8'))
  const ctx = await muyassarContext(lang)
  const d = readFile(lang) ?? header(lang, ctx.scope.size)
  d.planned = ctx.scope.size
  d.about = header(lang, d.planned).about
  const have = new Map(d.rows.map((r) => [r.id, r]))
  const errors = []
  const warnings = []
  const rows = []
  // an entry stands for every ayah of the batch whose Muyassar is the same text
  const expanded = []
  for (const [k, entry] of Object.entries(chunk)) {
    const id = k.startsWith('quran:') ? k : `quran:${k}`
    const ar = ctx.source(id)
    expanded.push([id, entry])
    if (typeof ar === 'string') for (const o of ctx.scope) if (o !== id && ctx.source(o) === ar && !(o.slice(6) in chunk)) expanded.push([o, entry])
  }
  for (const [id, entry] of expanded) {
    const ar = ctx.source(id)
    if (typeof ar !== 'string') {
      errors.push(`${id}: no Muyassar`)
      continue
    }
    if (!Array.isArray(entry?.s)) {
      errors.push(`${id}: no sentences`)
      continue
    }
    const row = buildRow(id, ar, entry, ctx.gl)
    const r = await checkMuyassarRow(row, lang, ctx)
    errors.push(...r.errors)
    warnings.push(...r.warnings)
    rows.push(row)
  }
  for (const w of warnings) console.log('warning', w)
  if (errors.length) {
    for (const e of errors) console.log('ERROR', e)
    console.log(`refused: ${errors.length} errors; nothing written`)
    process.exit(1)
  }
  for (const r of rows) have.set(r.id, r)
  d.rows = [...have.values()]
  writeFile(lang, d)
  console.log(`${lang}: added ${rows.length}; ${d.rows.length}/${d.planned} rows`)
}

async function status() {
  for (const l of MUYASSAR_LANGS) {
    const s = await scopeOf(l)
    console.log(`${l}: ${(readFile(l)?.rows ?? []).length}/${s.ids.length}`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, lang, arg, arg2] = process.argv.slice(2)
  if (cmd === 'next') await next(lang, Number(arg ?? 50), arg2)
  else if (cmd === 'add') await add(lang, arg)
  else if (cmd === 'status') await status()
  else throw new Error('next <lang> [n] [S1-S2] | add <lang> <chunk.json> | status')
}
