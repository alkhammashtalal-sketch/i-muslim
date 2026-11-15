// Item A2 of 1.3 (add-on 0072-add160 §أ2; decisions-1.3 #49 (ب)): which hadiths get «معناه», HadeethEnc's Arabic
// explanation (الشرح) and benefits (الفوائد) translated by method 2 (CLAUDE.md §1, rule 2), in the 23 reviewed
// languages (shared/langs.ts EXPLAIN_LANGS but Arabic; never the eight drafts of decision 8).
//
//   node scripts/translate/sharh-scope.mjs [--json]
//
// The hadiths the app shows by itself, each set read from the app's own data file (never typed here):
//   - daily:     the hadith of the day's pool, by the Worker's own rule (worker/src/hadith.ts dayEligible, daySeq):
//                tier 1, the grade exactly «صحيح», not mawquf, a category in worker/src/config/hadith-day.json, not in
//                hadith-day-exclude.json, and not longer than its max_chars (the long ones never take a day);
//   - wird:      «يومك وحفظك»: an-Nawawi's Forty (web/src/v2/wird/forty.json), the plan's hadiths (wird-hadiths.json),
//                the states' sources (state-sources.json) and hadith 41 (pending.json: a HadeethEnc id);
//   - lessons:   web/src/lessons/{wudu,prayer,hajj}-data.json (their `hadith` table);
//   - starter:   the starting path's stories (data/starter-stories.json);
//   - newMuslim: «المسلم الجديد» (web/src/starter/new-muslim/path.json, every "hadith:N");
//   - adhkar:    «الأذكار»: every hadith under the categories of web/src/v2/daily/adhkar/adhkar-model.ts CATS (as the
//                barrier audit reads them) and the lists of data/adhkar-split.json;
//   - mawaqif:   «أذكار المواقف» (data/mawaqif.json);
//   - seasons:   the calendar's days and the occasions (data/calendar-events.json, data/occasions.json);
//   - fasting:   the fasting calendar (data/fasting-days.json);
//   - reminders: the reminders (data/reminders.json; the Friday one is sunnah.com, not HadeethEnc).
// For each language: the hadiths of these sets whose HadeethEnc row in that language has no explanation of its own (by
// the barrier audit's rule, scripts/audit/lang-barrier.mjs kind «hadith»: a row with the hadith's text and an
// explanation is human), so the reader sees the Arabic explanation alone today. A hadith with a human explanation is
// never in scope. Only an accepted hadith (CLAUDE.md §3.10): class sahih or hasan, or «accepted» (HadeethEnc's class
// for «إسناده صحيح/حسن», which §3.10 names); never weak, mawdu or mixed (hadith_weak.jsonl is not read), and never a
// mawquf (a Companion's saying: listed apart, for Talal). Fields: `sharh` when the Arabic row has an explanation,
// `benefits` when it has hints.
// Twins (decisions-1.3 #116): a field is out of scope too when a twin of the hadith (another HadeethEnc id whose Arabic
// field is the same byte for byte, data/hadith-twins.json, scripts/ingest/hadith-twins-build.mjs) has a human row for
// that field in the language: the hadith page shows the twin's human field (web/src/v2/hadith/twins.ts), so ours is
// never needed. A human sharh: the twin's row has the text and an explanation; human benefits: the text and benefits.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { pathToFileURL } from 'node:url'
import { readTwins, twinIndex, twinsOf } from '../ingest/hadith-twins-build.mjs'

export const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x) => path.join(ROOT, ...x)
const readJson = (f) => JSON.parse(fs.readFileSync(P(f), 'utf8'))
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '' && v !== 'None'
const nonEmptyList = (v) => Array.isArray(v) && v.some((x) => nonEmpty(x))

export const HADITH_FILE = 'data/processed/hadith.jsonl'
/** The classes explained (§3.10): sahih and hasan, and «accepted» (إسناده صحيح/حسن). */
export const CLASSES = new Set(['sahih', 'hasan', 'accepted'])
/** The set names, in the order the table prints them. */
export const SETS = ['daily', 'wird', 'lessons', 'starter', 'newMuslim', 'adhkar', 'mawaqif', 'seasons', 'fasting', 'reminders']

/** The 23 reviewed languages of method 2: the explain languages of shared/langs.ts but Arabic (decisions 8 and 29). */
export async function sharhLangs() {
  const { EXPLAIN_LANGS } = await import(pathToFileURL(P('shared/langs.ts')).href)
  return EXPLAIN_LANGS.filter((l) => l !== 'ar')
}

/** The Arabic rows and each language's row, as the scope needs them. Cached. */
let rowsCache = null
export async function hadithRows() {
  if (rowsCache) return rowsCache
  const ar = new Map()
  const tr = new Map() // lang → id → { text, explanation, hints }
  const rl = readline.createInterface({ input: fs.createReadStream(P(HADITH_FILE)), crlfDelay: Infinity })
  for await (const l of rl) {
    if (!l.trim()) continue
    const r = JSON.parse(l)
    const id = String(r.id)
    if (r.lang === 'ar') ar.set(id, r)
    else {
      if (!tr.has(r.lang)) tr.set(r.lang, new Map())
      tr.get(r.lang).set(id, { text: nonEmpty(r.hadeeth), explanation: nonEmpty(r.explanation), hints: nonEmptyList(r.hints) })
    }
  }
  rowsCache = { ar, tr }
  return rowsCache
}

/** The twins of data/hadith-twins.json: id → field → the other ids (decisions-1.3 #116). Cached. */
let twinsCache = null
export const twins = () => (twinsCache ??= twinIndex(readTwins()))

/** Whether a language row holds a human field: the sharh with the text and an explanation (the audit's rule), the
 *  benefits with the text and benefits. */
export const humanField = (t, field) => !!t?.text && (field === 'sharh' ? !!t.explanation : field === 'benefits' ? !!t.hints : false)

/** The first twin of a hadith with a human row for a field in a language (its id), or null. */
export function humanTwin(rows, id, field, idx = twins()) {
  return twinsOf(idx, id, field).find((x) => humanField(rows.get(x), field)) ?? null
}

const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.startsWith('[') ? JSON.parse(v) : [])
const uniq = (a) => [...new Set(a.map(String))]

/** The sets, each { from, ids } read from its file. */
export async function scopeSets() {
  const { ar } = await hadithRows()
  // daily: worker/src/hadith.ts dayEligible and the long seqs daySeq skips
  const day = readJson('worker/src/config/hadith-day.json')
  const cats = new Set(day.categories.map(String))
  const exclude = new Set(readJson('worker/src/config/hadith-day-exclude.json').ids.map((x) => String(x.id)))
  const pool = [...ar.values()].filter((r) => r.tier === '1' && String(r.grade ?? '').trim() === 'صحيح' && !r.mawquf && list(r.categories).some((c) => cats.has(String(c))))
  if (pool.length !== day.tier1_ar) throw new Error(`the day's pool is ${pool.length} hadiths here, ${day.tier1_ar} in worker/src/config/hadith-day.json`)
  const daily = pool.filter((r) => !exclude.has(String(r.id)) && String(r.hadeeth ?? '').length <= day.max_chars).map((r) => r.id)
  // wird
  const forty = readJson('web/src/v2/wird/forty.json').forty.map((x) => x.id)
  const wh = readJson('web/src/v2/wird/wird-hadiths.json')
  const ss = readJson('web/src/v2/wird/state-sources.json')
  const pend = readJson('web/src/v2/wird/pending.json')
  const wird = [...forty, wh.taahadu?.id, wh.adwamuha?.id, ...(wh.fortyIds ?? []), ...(wh.outOfPlan ?? []).map((x) => x?.id ?? x), ...Object.values(ss.sources).map((x) => x.id), pend.hadith41?.id].filter(Boolean)
  // lessons
  const lessons = ['wudu', 'prayer', 'hajj'].flatMap((n) => Object.keys(readJson(`web/src/lessons/${n}-data.json`).hadith))
  // starter path and «المسلم الجديد»
  const starter = Object.values(readJson('data/starter-stories.json').steps).flatMap((s) => s.stories ?? [])
  const newMuslim = [...fs.readFileSync(P('web/src/starter/new-muslim/path.json'), 'utf8').matchAll(/hadith:(\d+)/g)].map((m) => m[1])
  // adhkar: CATS as the barrier audit reads them, and the split lists
  const catsSrc = fs.readFileSync(P('web/src/v2/daily/adhkar/adhkar-model.ts'), 'utf8').match(/export const CATS = \[([^\]]*)\]/)
  if (!catsSrc) throw new Error('web/src/v2/daily/adhkar/adhkar-model.ts: no CATS')
  const CATS = new Set(catsSrc[1].match(/\d+/g))
  const adhkar = [...[...ar.values()].filter((r) => list(r.categories).some((c) => CATS.has(String(c)))).map((r) => r.id), ...readJson('data/adhkar-split.json').items.filter((x) => !x.quran).map((x) => x.id)]
  const mawaqif = readJson('data/mawaqif.json').situations.flatMap((s) => s.stages.flatMap((st) => st.items.map((it) => it.hadith))).filter(Boolean)
  const seasons = [...readJson('data/calendar-events.json').events.map((e) => e.hadith_id), ...readJson('data/occasions.json').occasions.map((o) => o.hadith_id)].filter(Boolean)
  const fasting = Object.values(readJson('data/fasting-days.json').reasons).map((r) => r.id).filter(Boolean)
  const reminders = Object.values(readJson('data/reminders.json').hadiths).map((h) => h.id).filter(Boolean)
  return {
    daily: { from: 'data/processed/hadith.jsonl by worker/src/hadith.ts dayEligible (worker/src/config/hadith-day.json, hadith-day-exclude.json, max_chars)', ids: uniq(daily) },
    wird: { from: 'web/src/v2/wird/{forty,wird-hadiths,state-sources,pending}.json', ids: uniq(wird) },
    lessons: { from: 'web/src/lessons/{wudu,prayer,hajj}-data.json (hadith)', ids: uniq(lessons) },
    starter: { from: 'data/starter-stories.json', ids: uniq(starter) },
    newMuslim: { from: 'web/src/starter/new-muslim/path.json', ids: uniq(newMuslim) },
    adhkar: { from: 'adhkar-model.ts CATS over data/processed/hadith.jsonl, data/adhkar-split.json', ids: uniq(adhkar) },
    mawaqif: { from: 'data/mawaqif.json', ids: uniq(mawaqif) },
    seasons: { from: 'data/calendar-events.json, data/occasions.json', ids: uniq(seasons) },
    fasting: { from: 'data/fasting-days.json', ids: uniq(fasting) },
    reminders: { from: 'data/reminders.json', ids: uniq(reminders) },
  }
}

/** Every hadith of the sets once, in numeric id order, with the sets it is in; and the ones left out and why. */
export async function scopeIds() {
  const { ar } = await hadithRows()
  const sets = await scopeSets()
  const inSets = new Map()
  for (const k of SETS) for (const id of sets[k].ids) inSets.set(id, [...(inSets.get(id) ?? []), k])
  const ids = []
  const out = { notInData: [], notAccepted: [], mawquf: [], noExplanation: [] }
  for (const id of [...inSets.keys()].sort((a, b) => Number(a) - Number(b))) {
    const a = ar.get(id)
    if (!a) out.notInData.push(id)
    else if (a.class === 'mawquf' || a.mawquf) out.mawquf.push(id)
    else if (!CLASSES.has(a.class)) out.notAccepted.push(id)
    else if (!nonEmpty(a.explanation) && !nonEmptyList(a.hints)) out.noExplanation.push(id)
    else ids.push(id)
  }
  return { sets, inSets, ids, out }
}

/** The Arabic words of a text (marks and punctuation aside). */
export const arabicWords = (s) => (String(s ?? '').match(/[ء-يٮ-ۓۺ-ۿًٰ-ٟ]+/g) ?? []).filter((w) => /[ء-ي]/.test(w)).length

/** The scope of one language: per hadith the fields to translate; the hadiths of the sets with a human row; and the
 *  fields a human twin covers ({ id, field, twin }, decisions-1.3 #116), out of scope. */
export async function scopeOf(lang) {
  const { ar, tr } = await hadithRows()
  const { ids } = await scopeIds()
  const rows = tr.get(lang) ?? new Map()
  const items = []
  const human = []
  const twinHuman = []
  for (const id of ids) {
    const t = rows.get(id)
    if (t?.text && t.explanation) {
      human.push(id)
      continue
    }
    const a = ar.get(id)
    const fields = []
    for (const field of [...(nonEmpty(a.explanation) ? ['sharh'] : []), ...(nonEmptyList(a.hints) ? ['benefits'] : [])]) {
      const twin = humanTwin(rows, id, field)
      if (twin) twinHuman.push({ id, field, twin })
      else fields.push(field)
    }
    if (fields.length) items.push({ id, fields, textShown: !!t?.text })
  }
  return { lang, items, human, twinHuman }
}

/** The Arabic of a field as data/processed holds it: the explanation (a string) or the hints (a list of strings). */
export function arabicOf(a, field) {
  if (field === 'sharh') return nonEmpty(a?.explanation) ? a.explanation : null
  if (field === 'benefits') return nonEmptyList(a?.hints) ? a.hints : null
  return null
}

/** The table: per language, hadiths in scope, with explanation, with benefits, Arabic words, and the barrier counts the
 *  scope would close by the audit's counting (kind «hadith»: one `sharh` and one `benefits` per hadith; and the text
 *  where the language has no row of the hadith, if the audit counts it understood through its translated sharh). */
export async function table() {
  const { ar } = await hadithRows()
  const { inSets } = await scopeIds()
  const out = []
  for (const lang of await sharhLangs()) {
    const s = await scopeOf(lang)
    let sharh = 0
    let benefits = 0
    let words = 0
    let textArabicOnly = 0
    // the sets other than the day's pool (the forty, lessons, adhkar, seasons …): a first batch, as the Muyassar's was
    let shown = 0
    let shownWords = 0
    for (const it of s.items) {
      const a = ar.get(it.id)
      const w = (it.fields.includes('sharh') ? arabicWords(a.explanation) : 0) + (it.fields.includes('benefits') ? a.hints.reduce((n, h) => n + arabicWords(h), 0) : 0)
      if (it.fields.includes('sharh')) sharh++
      if (it.fields.includes('benefits')) benefits++
      words += w
      if (!it.textShown && it.fields.includes('sharh')) textArabicOnly++
      if (inSets.get(it.id).some((k) => k !== 'daily')) (shown++, (shownWords += w))
    }
    out.push({ lang, hadiths: s.items.length, sharh, benefits, words, human: s.human.length, twinHuman: s.twinHuman.length, outsideDaily: { hadiths: shown, words: shownWords }, closes: { sharh, benefits, textViaSharh: textArabicOnly } })
  }
  return out
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { sets, ids, out } = await scopeIds()
  const t = await table()
  if (process.argv.includes('--json')) console.log(JSON.stringify({ sets: Object.fromEntries(Object.entries(sets).map(([k, v]) => [k, { from: v.from, n: v.ids.length }])), hadiths: ids.length, out, langs: t }, null, 1))
  else {
    for (const k of SETS) console.log(`${k}: ${sets[k].ids.length} (${sets[k].from})`)
    console.log(`the sets: ${ids.length} accepted hadiths with an explanation or benefits; left out: ${out.mawquf.length} mawquf (${out.mawquf.join(' ')}), ${out.notAccepted.length} not sahih/hasan, ${out.noExplanation.length} with neither, ${out.notInData.length} not in ${HADITH_FILE} (${out.notInData.join(' ')})`)
    console.log('| lang | in scope | sharh | benefits | Arabic words | outside the day\'s pool (hadiths / words) | human (not in scope) | human twin fields (not in scope) | text with no row (closed via sharh) |')
    console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
    for (const r of t) console.log(`| ${r.lang} | ${r.hadiths} | ${r.sharh} | ${r.benefits} | ${r.words.toLocaleString('en')} | ${r.outsideDaily.hadiths} / ${r.outsideDaily.words.toLocaleString('en')} | ${r.human} | ${r.twinHuman} | ${r.closes.textViaSharh} |`)
    const sum = (f) => t.reduce((n, r) => n + f(r), 0)
    console.log(`| all | ${sum((r) => r.hadiths)} | ${sum((r) => r.sharh)} | ${sum((r) => r.benefits)} | ${sum((r) => r.words).toLocaleString('en')} | ${sum((r) => r.outsideDaily.hadiths)} / ${sum((r) => r.outsideDaily.words).toLocaleString('en')} | ${sum((r) => r.human)} | ${sum((r) => r.twinHuman)} | ${sum((r) => r.closes.textViaSharh)} |`)
  }
}
