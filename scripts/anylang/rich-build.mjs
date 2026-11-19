// The any-language layer's explanations with an ayah or a hadith inside them (decision 143 of 1.3: «ما لا مسار له عند
// الطلب: شرح الأسماء، وبقية الدروس، والأذكار غير النبوية»; add-on 0072-add178 §3.4, §3.5, §3.7): what the Worker
// translates on request (worker/src/anylang/rich.ts) and the runs of ayah or hadith words inside each, found here once,
// with data/processed, so the Worker never needs the whole Quran or HadeethEnc to keep them out of a translation.
//
//   node scripts/anylang/rich-build.mjs           writes worker/src/config/anylang-rich.json
//   node scripts/anylang/rich-build.mjs --check   exits 1 when the file is not what the sources give now
//
// The three kinds and their ids (the app asks by id, never with a text):
//   name    <n>.<tier>.<i>[.basis]          every item the names' reviewed explanation covers (scripts/names/sharh-check.mjs
//                                           scope(): the scholars' quotes of «المعنى» and «قراءة أعمق», the plain sentences
//                                           of «قراءة ميسرة» and the quote each simplifies, `basis`). Its Arabic is the
//                                           card's (data/names-quoted.json, which the Worker already holds), so only its
//                                           hash is kept here: a changed card is refused until this file is rebuilt.
//   lesson  binbaz:<fatwa>:<start>-<end>    a scholar's words the lessons show in Arabic (the excerpts of Ibn Baz's fatwas,
//           binothaimeen:<id>:<start>-<end> and Ibn Uthaymeen's lessons in web/src/lessons/*.json, prayer/*.json, but «what to
//                                           say», a formula's wording), and
//           view:<key>:<i>:ruling|quote     each view of a «فيها أكثر من قول» box (data/disputed-views.json; <key> the
//                                           FNV-1a hash of the box's Arabic topic).
//   dhikr   mq:<situation>-<index>:note     the note under a dhikr of «أذكار المواقف» (data/mawaqif.json), the scholars'
//                                           words on its narrations; the dhikr itself is prophetic and never here.
// The runs: sharh-runs.mjs, the reviewed explanation's own finder (decisions-1.3 #114, #133, rule A: three words or more of
// an ayah, four or more of a hadith, with its FORCE, NOT_QUOTE and ALSO lists), then, for the lessons and the notes, the
// cases below. Each run keeps its source (`quran:S:A`, `hadith:N`, or null where the words are a hadith's and our data has
// no human text of it: such a text is not shown in any language, decision 145). For a name, each run also carries the human
// span the independent review passed in en, id and tr (data/method2/names-sharh/<lang>.json, `status: reviewed`; `spans`, a
// list by `l`): the
// Worker shows it beside the Arabic when that is the reader's support language (decision 135 (ب) for a hadith).
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { runsOf, tokens } from '../names/sharh-runs.mjs'
import { scope } from '../names/sharh-check.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
const readJson = (f) => JSON.parse(fs.readFileSync(P(f), 'utf8'))
export const OUT = 'worker/src/config/anylang-rich.json'

/** FNV-1a, 32 bits, over the UTF-16 code units, as 8 hex digits (worker/src/anylang/rich.ts fnv: the same). */
export function fnv(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** The lessons' and the notes' own cases (rule A's categories, decisions-1.3 #114), each with its reason. */
// Every lesson text with a mark of quotation (ﷺ, «النبي», «الرسول», «حديث», «قال:», «قوله», «يقول», a quotation mark or an
// ayah's reference: 48 of the 281) was read for prophetic words the finder misses or misplaces; the rest are the scholars'
// own sentences. What was found is below.
export const NOT_QUOTE_MORE = new Set([
  // a list of the prayers' names (#114's first case, a list of names), in Ibn Baz's sentences on the first tashahhud and
  // on reciting al-Fatiha alone in the third and fourth rakahs
  'الظهر والعصر والمغرب والعشاء',
  'الظهر، والعصر، والمغرب، والعشاء',
  // adverbials of time (#114 «ظروف»): around Ibn Uthaymeen's own «يصلي», and his «التكبير في عشر ذي الحجة كلها من أول يوم»
  // (9:108's words by chance)
  'قبل طلوع الشمس',
  'من أول يوم',
  // the name of a report, not its words («وفي حديث أبي هريرة:», the words follow and are forced below)
  'وفي حديث أبي هريرة',
])
/** Hadith words the finder cannot see (a «و» on the hadith's side, under HADITH_MIN, or not in our data) or takes for an
 *  ayah's, quoted by the scholar as a hadith: kept Arabic, in place of any run they overlap. With no source of ours the
 *  text is not shown outside Arabic (decision 145: no Arabic with no meaning beside it). [text, source | null] */
export const FORCE_MORE = [
  // «كما جاء في الحديث يحركها يدعو بها» (Ibn Uthaymeen on moving the finger): the hadith of Wa'il; not in our HadeethEnc data
  ['يحركها يدعو بها', null],
  // «صلوا كما رأيتموني أصلي» (Ibn Baz twice): Malik ibn al-Huwayrith's hadith, 3059, whose text has «وصلوا»
  ['صلُّوا كما رأيتُموني أُصلِّي', 'hadith:3059'],
  ['صلُّوا كما رأيتُموني أُصلي', 'hadith:3059'],
  // «ربِّ اغفر لي» between the two prostrations: Hudhayfa's hadith 65104, not Musa's supplication of 7:151
  ['ربِّ اغفر لي', 'hadith:65104'],
  // «وفي حديث أبي هريرة: إذا لبستم وتوضأتم فابدؤوا بميامنكم»: not in our HadeethEnc data
  ['إذا لبستُم وتوضَّأتُم فابدؤوا بميامنكم', null],
  // the formulas themselves, without the scholar's «يقول: (» or «عن يمينه (» the finder took with them
  ['ربنا ولك الحمد', 'hadith:65098'],
  ['السلام عليكم ورحمة الله', 'hadith:3587'],
]

const LESSON_FILES = ['web/src/lessons/wudu-data.json', 'web/src/lessons/prayer-data.json', 'web/src/lessons/hajj-data.json', ...fs.readdirSync(P('web/src/lessons/prayer')).filter((f) => f.endsWith('.json')).sort().map((f) => `web/src/lessons/prayer/${f}`)]

/** The scholars' excerpts of the lessons: id -> Arabic. */
export function lessonTexts() {
  const out = new Map()
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk)
    if (!o || typeof o !== 'object') return
    if ((o.src === 'binbaz' || o.src === 'binothaimeen') && typeof o.text === 'string' && o.text.trim() && o.id != null) out.set(`${o.src}:${o.id}:${o.start}-${o.end}`, o.text)
    // not «what to say» (a step's `say`): Ibn Baz's wording of a formula of the prayer, the prophetic words themselves,
    // whose meaning the lesson gives from HadeethEnc
    for (const [k, v] of Object.entries(o)) if (k !== 'say' && v && typeof v === 'object') walk(v)
  }
  for (const f of LESSON_FILES) walk(readJson(f))
  for (const p of readJson('data/disputed-views.json').places)
    p.views.forEach((v, i) => {
      out.set(`view:${fnv(p.key)}:${i}:ruling`, v.ruling)
      out.set(`view:${fnv(p.key)}:${i}:quote`, v.quote)
    })
  return out
}

/** The notes under the dhikrs of «أذكار المواقف»: id -> Arabic (the index as the hisn keys count it: the situation's
 *  items across its stages). */
export function dhikrTexts() {
  const out = new Map()
  for (const s of readJson('data/mawaqif.json').situations) s.stages.flatMap((st) => st.items).forEach((it, i) => typeof it.note === 'string' && it.note.trim() && out.set(`mq:${s.id}-${i}:note`, it.note))
  return out
}

/** A text's runs as the Worker keeps them: [{ t, k, src, whole, also? }], in their order in the text. */
export async function runsFor(ar, more = false) {
  let runs = (await runsOf(ar)).map((r) => ({ s: r.s, e: r.e, t: r.text, k: r.kind, src: r.kind === 'ayah' ? r.id : `hadith:${r.id}`, whole: !!r.whole, ...(r.also ? { also: r.also } : {}) }))
  if (more) {
    runs = runs.filter((r) => !NOT_QUOTE_MORE.has(r.t))
    const forced = []
    // matched by their words (vowel marks and hamza forms aside, as the finder matches), not by their bytes
    const T = tokens(ar)
    for (const [t, src] of FORCE_MORE) {
      const want = tokens(t).map((x) => x.w)
      for (let i = 0; i + want.length <= T.length; i++) {
        if (!want.every((w, j) => T[i + j].w === w)) continue
        let at = T[i].s
        let e = T[i + want.length - 1].e
        while (at < e && !/[ء-يٱ-ۓ]/.test(ar[at])) at++
        while (e > at && !/[ء-يؐ-ًؚ-ٰٟۖ-ۭ]/.test(ar[e - 1])) e--
        // a longer run from the same word keeps it (the formula «…وبركاته» in its own report); one that starts before it
        // took the scholar's words in («يقول: (ربنا ولك الحمد»), and gives way
        if (forced.some((r) => r.s < e && at < r.e) || runs.some((r) => r.s === at && e < r.e && r.src === src)) continue
        forced.push({ s: at, e, t: ar.slice(at, e), k: 'hadith', src, whole: false })
      }
    }
    runs = [...runs.filter((r) => !forced.some((f) => f.s < r.e && r.s < f.e)), ...forced].sort((a, b) => a.s - b.s)
  }
  return runs.map(({ s, e, ...r }) => r)
}

/** The reviewed human spans of a name's runs, by language: unit id -> [run index -> { lang: { text, source, translator } }]
 *  (written into the file as a list [{ l, text, source, translator }]). */
export function reviewedSpans() {
  const out = new Map()
  for (const lang of ['en', 'id', 'tr']) {
    const f = `data/method2/names-sharh/${lang}.json`
    if (!fs.existsSync(P(f))) continue
    for (const row of readJson(f).rows)
      for (const it of row.items) {
        if (it.status !== 'reviewed') continue
        for (const [unit, key] of [[it, `${row.n}.${it.tier}.${it.i}`], [it.basis, `${row.n}.${it.tier}.${it.i}.basis`]]) {
          if (!unit?.quotes?.length) continue
          const list = out.get(key) ?? []
          unit.quotes.forEach((q, k) => {
            const span = q.kind === 'human' ? { text: q.text, source: q.source, translator: q.translator } : q.en && lang !== 'en' ? { text: q.en.text, source: `hadith:${q.en.source.replace(/^hadeethenc:/, '')}`, translator: q.en.translator ?? 'HadeethEnc', lang: 'en' } : null
            if (!span) return
            const at = (list[k] ??= {})
            const l = span.lang ?? lang
            delete span.lang
            if (!at[l]) at[l] = span
          })
          out.set(key, list)
        }
      }
  }
  return out
}

export async function build() {
  const spans = reviewedSpans()
  const name = {}
  for (const card of scope().names)
    for (const it of card.items)
      for (const [ar, key] of [[it.ar, `${card.n}.${it.tier}.${it.i}`], [it.basis?.ar, `${card.n}.${it.tier}.${it.i}.basis`]]) {
        if (!ar) continue
        const runs = await runsFor(ar)
        const sp = spans.get(key) ?? []
        runs.forEach((r, k) => {
          const s = sp[k]
          // a span only where the review's quote is this run's: the same source, or one of its ALSO hadiths
          const same = (x) => x.source === r.src || (r.also ?? []).some((a) => x.source === `hadith:${a}`)
          if (s) {
            const ok = Object.fromEntries(Object.entries(s).filter(([, x]) => same(x)))
            // a list, each with its language (`l`), not a map by language code: the language inventory reads such a map
            // as a text of the interface in those languages (scripts/i18n/inventory.mjs)
            if (Object.keys(ok).length) r.spans = Object.entries(ok).map(([l, x]) => ({ l, ...x }))
          }
        })
        name[key] = { h: fnv(ar), runs }
      }
  const lesson = {}
  for (const [id, ar] of [...lessonTexts()].sort(([a], [b]) => (a < b ? -1 : 1))) lesson[id] = { ar, runs: await runsFor(ar, true) }
  const dhikr = {}
  for (const [id, ar] of dhikrTexts()) dhikr[id] = { ar, runs: await runsFor(ar, true) }
  const body = { name, lesson, dhikr }
  return {
    _about:
      'The any-language layer’s explanations on request (decision 143 of 1.3), with the ayah and hadith runs inside each: written by scripts/anylang/rich-build.mjs (see there); read by worker/src/anylang/rich.ts. A run is never translated: it stays Arabic between « », or a whole ayah stands in its human translation in the reader’s language, with the support language’s human text beside a kept run.',
    version: crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 12),
    ...body,
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const file = await build()
  const text = JSON.stringify(file) + '\n'
  const n = (o) => Object.keys(o).length
  const runs = (o) => Object.values(o).reduce((a, x) => a + x.runs.length, 0)
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(P(OUT)) && fs.readFileSync(P(OUT), 'utf8') === text
    console.log(same ? 'anylang-rich: up to date' : `anylang-rich: stale; run node scripts/anylang/rich-build.mjs`)
    process.exit(same ? 0 : 1)
  }
  fs.writeFileSync(P(OUT), text)
  console.log(`anylang-rich: ${n(file.name)} name units (${runs(file.name)} runs), ${n(file.lesson)} lesson texts (${runs(file.lesson)} runs), ${n(file.dhikr)} dhikr notes (${runs(file.dhikr)} runs); version ${file.version}`)
}
