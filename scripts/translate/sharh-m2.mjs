// Item A2 of 1.3 (add-on 0072-add160 §أ2; decisions-1.3 #49 (ب)): «معناه», HadeethEnc's Arabic explanation and
// benefits translated by method 2 (CLAUDE.md §1, rule 2), data/method2/sharh/<lang>.json, written a chunk at a time and
// never left half-written. The hadith's own text is never translated: it stays Arabic, and so do its words inside the
// explanation (scripts/translate/sharh-check.mjs, rule 5).
//
//   node scripts/translate/sharh-m2.mjs status
//   node scripts/translate/sharh-m2.mjs next <lang> [n=10] [set]   the next n hadiths of the scope with no row yet (only
//                                                                  those of one set if given: daily, wird, lessons,
//                                                                  starter, newMuslim, adhkar, mawaqif, seasons, fasting,
//                                                                  reminders), each field's Arabic numbered by sentence
//                                                                  with what the checker will ask of each sentence; and,
//                                                                  for the translator's eyes only, the hadith's own
//                                                                  Arabic text, so its words are recognised
//   node scripts/translate/sharh-m2.mjs add <lang> <chunk.json>    add a chunk: { "<hadith>:sharh|benefits": {
//                                                                  "s": [sentences], "b": [English back-translation, one
//                                                                  per sentence], "x": { "<term key>": "why the term is
//                                                                  not rendered" }, "q": [ayahQuotes], "h": [hadithQuotes],
//                                                                  "o": [otherQuotes], "k": [keptMore: { ar, why }] } | { "leave": "why the row is
//                                                                  left out" (decision 37) }, "_translator": "<model>" }
//   node scripts/translate/sharh-m2.mjs prune <lang>               remove the draft rows (and left-out entries) whose
//                                                                  field the language's scope no longer asks for (a
//                                                                  human twin, decisions-1.3 #116; a human explanation),
//                                                                  printing each id and why; a row in scope is never
//                                                                  touched
//
// `add` takes the Arabic from data/processed/hadith.jsonl itself (byte for byte, by id), builds each row (keptArabic and
// glossaryTerms computed, never typed) and checks it with checkSharhRow; a chunk with any error is refused whole and
// nothing is written. The file is written to a temporary name and renamed, in hadith order.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { hadeethencUrl, humanMeaning } from './check.mjs'
import { analyse, applyKeptMore, ayahRef, checkSharhRow, rebuildText, sentencesOf, sharhContext, sharhEntries, sharhGlossaryTerms, SHARH_DIR } from './sharh-check.mjs'
import { arabicOf, scopeIds, sharhLangs, SETS } from './sharh-scope.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const fileOf = (lang) => path.join(ROOT, SHARH_DIR, `${lang}.json`)

export function header(lang, english, planned) {
  return {
    lang,
    set: 'sharh',
    about: `Item A2 of 1.3 (add-on 0072-add160 §أ2; relay/w1/0072-review-queue/decisions-1.3.md #49 (ب)): «معناه», HadeethEnc's Arabic explanation (الشرح, field sharh) and benefits (الفوائد, field benefits) translated into ${english} by method 2 (CLAUDE.md §1, rule 2), for the hadiths the app shows by itself whose HadeethEnc row in ${english} has no explanation of its own (scripts/translate/sharh-scope.mjs). Our own translation, not a source text: \`ar\` is the field of the Arabic row of data/processed/hadith.jsonl (HadeethEnc, source ب) byte for byte; \`sentences\` one per Arabic sentence (each paragraph or benefit split after . ؛ ؟ !), \`breaks\` the first sentence of each paragraph or benefit; \`keptArabic\` the hadith's own words inside the explanation, kept in Arabic in quotation marks, never translated; \`ayahQuotes\` a quoted ayah by its human translation (whole) or transliteration (part); \`hadithQuotes\` another hadith kept in Arabic with its HadeethEnc number; \`backSentences\` the translation back into English for the reviewer. The hadith's text itself is never translated. Draft: not shown in the app until an independent review by another model passes it; shown then marked «ترجمة آلية» with the Arabic beside it, and HadeethEnc named as the source of the Arabic.`,
    source: 'data/processed/hadith.jsonl `explanation` and `hints` of the Arabic rows (hadeethenc.com, source ب)',
    translator: null,
    label: 'ترجمة آلية',
    status: 'draft',
    reviewer: null,
    planned,
    rows: [],
    left: [],
  }
}

export function readFile(lang) {
  const f = fileOf(lang)
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}

const orderKey = (id) => {
  const [h, f] = String(id).split(':')
  return Number(h) * 2 + (f === 'benefits' ? 1 : 0)
}
function writeFile(lang, d, f = fileOf(lang)) {
  d.rows.sort((a, b) => orderKey(a.id) - orderKey(b.id))
  d.left.sort((a, b) => orderKey(a.id) - orderKey(b.id))
  fs.mkdirSync(path.dirname(f), { recursive: true })
  const tmp = `${f}.tmp-${process.pid}`
  fs.writeFileSync(tmp, JSON.stringify(d, null, 1) + '\n')
  fs.renameSync(tmp, f)
}

const without = (s, parts) => parts.reduce((t, x) => (x ? t.split(x).join(' ') : t), String(s ?? ''))

/** One row from the translator's chunk entry; A is analyse() of the Arabic. */
export function buildRow(hadith, field, a, entry, A, gl) {
  const ar = arabicOf(a, field)
  const { sentences: arS, breaks } = sentencesOf(ar)
  const sentences = entry.s.map((s) => s.trim())
  const backSentences = (entry.b ?? []).map((s) => s.trim())
  const km = entry.k?.length ? applyKeptMore(A, entry.k, a.hadeeth) : { A } // decision 79: the row's own keptMore
  if (entry.k?.length) A = km.A
  const keptArabic = A.flatMap((x) => x.kept)
  const aq = entry.q ?? []
  const hq = entry.h ?? []
  const humanTexts = aq.filter((q) => q.whole && q.text).map((q) => q.text)
  const notTranslated = [...keptArabic, ...A.flatMap((x) => [...x.ayah.map((y) => y.ar), ...x.hadith.map((y) => y.ar)])]
  const textAll = sentences.join(' ')
  return {
    id: `${hadith}:${field}`,
    hadith,
    field,
    ar,
    version: a.version,
    url: hadeethencUrl(hadith),
    sentences,
    breaks,
    text: rebuildText(field, sentences, breaks),
    backSentences,
    backTranslation: backSentences.join(' '),
    glossaryTerms: sharhGlossaryTerms(without(arS.join(' '), notTranslated), without(textAll, [...keptArabic, ...hq.map((q) => q.ar), ...humanTexts]), sharhEntries(gl)),
    keptArabic,
    ...(aq.length ? { ayahQuotes: aq } : {}),
    ...(hq.length ? { hadithQuotes: hq } : {}),
    ...(entry.o?.length ? { otherQuotes: entry.o } : {}),
    ...(entry.k?.length ? { keptMore: entry.k } : {}),
    ...(entry.x && Object.keys(entry.x).length ? { termExceptions: entry.x } : {}),
    mark: 'machine',
    label: 'ترجمة آلية',
    status: 'draft',
    reviewer: null,
  }
}

/** The human translation of an ayah the app shows in a language, from our data: [sourceKey, text] or null. */
async function meaningFor(lang, sura, aya) {
  const { LANG_REGISTRY } = await import(pathToFileURL(path.join(ROOT, 'shared/langs.ts')).href)
  const e = LANG_REGISTRY.find((l) => l.code === lang)
  const keys = [lang === 'en' ? 'sahih_international' : null, e?.meanings === 'quranenc' ? e.quranenc : null, '', 'ms_basmeih', 'bn_bengali', 'ur_jalandhry', 'id_indonesian', 'tr_diyanet', 'fr_hamidullah', 'es_navio'].filter((k) => k !== null)
  for (const k of keys) {
    const t = humanMeaning(lang, { kind: 'ayah', sura, aya, sourceKey: k })
    if (t) return [k, t]
  }
  return null
}

const plannedOf = (ctx) => ({ hadiths: ctx.items.length, rows: ctx.items.reduce((n, it) => n + it.fields.length, 0) })

async function next(lang, n, set) {
  if (set && !SETS.includes(set)) throw new Error(`set: one of ${SETS.join(', ')}`)
  const ctx = await sharhContext(lang)
  const { inSets } = await scopeIds()
  const d = readFile(lang)
  const done = new Set([...(d?.rows ?? []), ...(d?.left ?? [])].map((r) => String(r.id).split(':')[0]))
  const pending = ctx.items.filter((it) => !done.has(it.id) && (!set || inSets.get(it.id)?.includes(set)))
  console.log(`${lang}: ${ctx.items.length - ctx.items.filter((it) => !done.has(it.id)).length}/${ctx.items.length} hadiths done; ${pending.length} pending${set ? ` in ${set}` : ''}; next ${Math.min(n, pending.length)}`)
  for (const it of pending.slice(0, n)) {
    const a = ctx.ar(it.id)
    console.log(`\n## ${it.id} (${inSets.get(it.id).join(', ')}) HadeethEnc ${a.version} ${hadeethencUrl(it.id)}${it.textShown ? `; ${lang} has HadeethEnc's own translation of the text (not of the explanation)` : ''}`)
    console.log(`hadith (for your eyes only, never translated): ${a.hadeeth}`)
    for (const field of it.fields) {
      const A = await analyse(arabicOf(a, field), it.id, a.hadeeth)
      const { breaks } = sentencesOf(arabicOf(a, field))
      console.log(`### ${it.id}:${field}`)
      for (const [i, x] of A.entries()) {
        console.log(`${breaks.includes(i) && i ? '\n' : ''}${i + 1}. ${x.ar}`)
        for (const k of x.kept) console.log(`   keep in Arabic, in quotation marks: «${k}»`)
        for (const y of x.ayah) {
          if (!y.located) console.log(`   ayah (not found word for word: give its reference after checking): «${y.ar}»`)
          else if (y.whole) {
            const m = await meaningFor(lang, y.sura, y.aya)
            console.log(`   ayah ${ayahRef(y)} whole: its human translation${m ? ` (${m[0] || 'default'}): ${m[1]}` : ': none found in our data'}`)
          } else console.log(`   ayah ${ayahRef(y)} in part: its transliteration in brackets, with ${ayahRef(y)} (decision 48): «${y.ar}»`)
        }
        for (const y of x.hadith) console.log(`   another hadith, kept in Arabic with «HadeethEnc ${y.ids[0]}» ${hadeethencUrl(y.ids[0])}${y.ids.length > 1 ? ` (or ${y.ids.slice(1).join(', ')})` : ''}: «${y.ar}»`)
        for (const y of x.other) console.log(`   declare in otherQuotes, or leave the row out if it is a hadith with no number in our data${y.near.length ? ` (near HadeethEnc ${y.near.join(', ')})` : ''}: «${y.ar}»`)
        for (const w of x.warn) console.log(`   note: ${w}`)
      }
    }
  }
}

async function add(lang, chunkFile) {
  const chunk = JSON.parse(fs.readFileSync(chunkFile, 'utf8'))
  const ctx = await sharhContext(lang)
  const { LANG_REGISTRY } = await import(pathToFileURL(path.join(ROOT, 'shared/langs.ts')).href)
  const english = LANG_REGISTRY.find((l) => l.code === lang)?.english ?? lang
  const d = readFile(lang) ?? header(lang, english, plannedOf(ctx))
  d.planned = plannedOf(ctx)
  d.about = header(lang, english, d.planned).about
  d.left ??= []
  const have = new Map(d.rows.map((r) => [r.id, r]))
  const left = new Map(d.left.map((r) => [r.id, r]))
  const errors = []
  const warnings = []
  const rows = []
  const leaves = []
  // "_translator": the model that wrote the chunk (the file names it; a chunk by another model is refused)
  if (chunk._translator) {
    if (d.translator && d.translator !== chunk._translator) errors.push(`the file's translator is ${d.translator}, the chunk's ${chunk._translator}`)
    d.translator ??= chunk._translator
  } else if (!d.translator) errors.push('the chunk names no "_translator" and the file has none yet')
  for (const [id, entry] of Object.entries(chunk)) {
    if (id.startsWith('_')) continue
    const m = /^(\d+):(sharh|benefits)$/.exec(id)
    if (!m) {
      errors.push(`${id}: not «<hadith>:sharh|benefits»`)
      continue
    }
    const [, hadith, field] = m
    if (!ctx.scope.get(hadith)?.includes(field)) {
      errors.push(`${id}: not in the scope for ${lang}`)
      continue
    }
    if (typeof entry?.leave === 'string') {
      if (!entry.leave.trim()) errors.push(`${id}: left out with no reason`)
      leaves.push({ id, reason: entry.leave.trim() })
      continue
    }
    if (!Array.isArray(entry?.s)) {
      errors.push(`${id}: no sentences`)
      continue
    }
    const a = ctx.ar(hadith)
    const A = await analyse(arabicOf(a, field), hadith, a.hadeeth)
    const row = buildRow(hadith, field, a, entry, A, ctx.gl)
    const r = await checkSharhRow(row, lang, ctx)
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
  for (const r of rows) (have.set(r.id, r), left.delete(r.id))
  for (const l of leaves) (left.set(l.id, l), have.delete(l.id))
  d.rows = [...have.values()]
  d.left = [...left.values()]
  writeFile(lang, d)
  console.log(`${lang}: added ${rows.length}, left out ${leaves.length}; ${d.rows.length}/${d.planned.rows} rows (${d.left.length} left out)`)
}

/** Why a draft id is out of the language's scope, or null when the scope still asks for it. ctx: sharhContext. */
export function outOfScope(id, ctx) {
  const [hadith, field] = String(id).split(':')
  if (ctx.scope.get(hadith)?.includes(field)) return null
  const twin = ctx.twinHuman?.get(`${hadith}:${field}`)
  return twin ? `human twin ${twin}` : 'not in the scope: a human explanation, a weak hadith, or not shown by the app'
}

/** The draft without the rows and left-out entries the scope no longer asks for, and each one removed with why. Pure. */
export function pruneDraft(d, ctx) {
  const removed = []
  const keep = (kind) => (r) => {
    const reason = outOfScope(r.id, ctx)
    if (reason) removed.push({ id: r.id, kind, reason })
    return !reason
  }
  return { draft: { ...d, rows: d.rows.filter(keep('row')), left: (d.left ?? []).filter(keep('left')) }, removed }
}

/** prune <lang>: the draft file rewritten without what left the scope (nothing written when nothing left it). */
export async function prune(lang, { file = fileOf(lang), ctx = null, log = console.log } = {}) {
  ctx ??= await sharhContext(lang)
  if (!fs.existsSync(file)) {
    log(`${lang}: no draft`)
    return []
  }
  const { draft, removed } = pruneDraft(JSON.parse(fs.readFileSync(file, 'utf8')), ctx)
  for (const r of removed) log(`${lang}: removed ${r.kind === 'left' ? 'left-out entry ' : ''}${r.id}: ${r.reason}`)
  if (removed.length) {
    draft.planned = plannedOf(ctx)
    writeFile(lang, draft, file)
  }
  log(`${lang}: ${removed.length} removed; ${draft.rows.length} rows kept (${draft.left.length} left out)`)
  return removed
}

async function status() {
  for (const l of await sharhLangs()) {
    const ctx = await sharhContext(l)
    const d = readFile(l)
    const p = plannedOf(ctx)
    console.log(`${l}: ${(d?.rows ?? []).length}/${p.rows} rows (${p.hadiths} hadiths)${d?.left?.length ? `, ${d.left.length} left out` : ''}`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [cmd, lang, arg, arg2] = process.argv.slice(2)
  if (cmd === 'next') await next(lang, Number(arg ?? 10), arg2)
  else if (cmd === 'add') await add(lang, arg)
  else if (cmd === 'status') await status()
  else if (cmd === 'prune') await prune(lang)
  else throw new Error('status | next <lang> [n] [set] | add <lang> <chunk.json> | prune <lang>')
}
