// The fasting calendar's evidence (add-on 0072-add156 §2): for each kind of day the calendar marks («يُستحب»,
// «لا يُصام», «يُكره إفراده»), one hadith from our HadeethEnc build (data/processed/hadith.jsonl, outside git), read as
// received. No AI, no other source, nothing written by us in place of the source:
//   - the Arabic quote is a verbatim part of the Arabic row's text, diacritics and all (found by the words given below
//     with the diacritics set aside, then cut from the row itself);
//   - the reader's language is HadeethEnc's own title of that hadith in that language, a human translation, only where
//     HadeethEnc has the hadith in it (CLAUDE.md §4: no machine translation of a hadith), with its enclosing quotation
//     marks taken off; where a title goes on after the Prophet's words close («…," referring to …») it stops there, and
//     where a title is cut short in the source the same words are taken from that language's text (`fromText`);
//   - the grade and the takhrij are the Arabic row's own fields, or the line of the quoted narration when the row holds
//     several (as data/reminders.json does for 10108 and 5908, whose approved quotes are copied from there unchanged).
// worker/test/fasting-days-0072.test.ts checks all of it again against hadith.jsonl when data/processed is there.
//
//   node scripts/ingest/fasting-days-build.mjs        writes data/fasting-days.json
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const JSONL = path.join(ROOT, 'data/processed/hadith.jsonl')
const OUT = path.join(ROOT, 'data/fasting-days.json')
// the ten's languages, and the later languages' (shared/langs.ts, their packs in web/src/i18n/packs) wherever
// hadith.jsonl holds HadeethEnc's own row in them (add-on 0072-add157 §7.2)
const LANGS = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', ...fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => /^[a-z]{2}\.json$/.test(f)).map((f) => f.slice(0, 2)).sort()]
const reminders = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/reminders.json'), 'utf8')).hadiths

/** Each reason: its kind, the hadith, and how its Arabic quote is found: `title` (HadeethEnc's own Arabic title, found in
 *  the text), `span` (from the first words to the last), or `reminders` (the approved quote of data/reminders.json).
 *  `line`: which line of a grade or takhrij of several lines belongs to the quoted narration (0 the first). */
const REASONS = [
  { key: 'mon_thu', kind: 'recommended', id: '5908', reminders: 'fastMonThu' },
  { key: 'white_days', kind: 'recommended', id: '10108', reminders: 'fastBid' },
  { key: 'arafah', kind: 'recommended', id: '65874', span: ['صيام يوم عرفة', 'والسنة التي بعده'] },
  // 6255's titles go on after the Prophet's words close («…," referring to the first ten days…»): cut there; the Spanish
  // title breaks inside a quotation, so its quote is the same words from the Spanish text.
  {
    key: 'dhul_hijjah_ten',
    kind: 'recommended',
    id: '6255',
    span: ['ما من أيام العمل', 'من هذه الأيام'],
    titles: true,
    cut: true,
    // German closes the Prophet's words with ‘“ and Amharic with ' (their titles go on «Gemeint sind…», «ማለትም…»;
    // add-on 0072-add158 §1.6): the cut is at that mark, as at ” " » } in the others
    closeMarks: { de: '‘“', am: "'" },
    fromText: { es: ['No hay días en los que', '"dhul hiyyah")'] },
  },
  // The Spanish title of 6217 is cut short in the source («…ayunaría el noven»): the same words from its text.
  { key: 'tasua', kind: 'recommended', id: '6217', title: true, fromText: { es: ['Si permaneciera hasta', 'mes del de Muharram)'] } },
  { key: 'ashura', kind: 'recommended', id: '65874', span: ['صيام يوم عاشوراء', 'السنة التي قبله'], last: true },
  { key: 'six_shawwal', kind: 'recommended', id: '65523', title: true },
  { key: 'muharram', kind: 'recommended', id: '11261', title: true },
  { key: 'shaban', kind: 'recommended', id: '6213', title: true },
  { key: 'eid_fitr', kind: 'not', id: '4527', title: true },
  { key: 'eid_adha', kind: 'not', id: '4527', title: true },
  { key: 'tashreeq', kind: 'not', id: '65519', title: true },
  { key: 'before_ramadan', kind: 'not', id: '4508', title: true },
  { key: 'doubt', kind: 'not', id: '65509', span: ['كنا عند عمار', 'صلى الله عليه وسلم'] },
  { key: 'friday', kind: 'single', id: '4449', title: true },
  // Under the first and the last day of Ramadan, with «بحسب التقويم، والعبرة بإعلان الرؤية» (add-on 0072-add155 §3.4).
  { key: 'sighting', kind: 'note', id: '65492', span: ['صوموا لرؤيته', 'شعبان ثلاثين'] },
]

const DIAC = /[ً-ْٰـ]/
const strip = (s) => [...s].filter((c) => !DIAC.test(c)).join('').replace(/\s+/g, ' ')

/** The original text from the first words to the last, both found with the diacritics set aside; the cut keeps the
 *  diacritics of its last letter. `last`: the last occurrence of the first words. */
function span(text, from, to, last = false) {
  const keep = [] // index in `text` of each kept character of the stripped text
  let flat = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (DIAC.test(c)) continue
    if (/\s/.test(c)) {
      if (flat.endsWith(' ')) continue
      flat += ' '
    } else flat += c
    keep.push(i)
  }
  const a = last ? flat.lastIndexOf(strip(from)) : flat.indexOf(strip(from))
  if (a < 0) throw new Error(`«${from}» not found`)
  const b = flat.indexOf(strip(to), a)
  if (b < 0) throw new Error(`«${to}» not found after «${from}»`)
  let end = keep[b + strip(to).length - 1] + 1
  while (end < text.length && DIAC.test(text[end])) end++
  return text.slice(keep[a], end)
}

/** A title as a quote: no enclosing quotation marks; with `cut`, up to where the Prophet's words close inside it. */
function cleanTitle(t, cut, marks = '') {
  // braces stand for quotation marks in some languages' HadeethEnc (Vietnamese, Filipino)
  let s = t.trim().replace(/^[«“”"'‘’‚{]+/, '').replace(/[»“”"'‘’}]+$/, '').trim()
  const close = cut ? [...s].findIndex((c, i) => '”"»}'.includes(c) || (marks.includes(c) && i > 10)) : -1
  if (close > 10) s = [...s].slice(0, close).join('').replace(/[\s,،!]+$/, '').trim()
  return s
}
/** The words of a translation's own text from `from` to `to`, exactly as written. */
function fromText(text, [from, to]) {
  const a = text.indexOf(from)
  const b = a < 0 ? -1 : text.indexOf(to, a)
  if (b < 0) throw new Error(`«${from}» … «${to}» not in the text`)
  return text.slice(a, b + to.length)
}

const rows = new Map()
for (const line of fs.readFileSync(JSONL, 'utf8').split('\n')) {
  if (!line) continue
  const r = JSON.parse(line)
  if (r.lang === 'ar' || LANGS.includes(r.lang)) rows.set(`${r.id}|${r.lang}`, r)
}

const reasons = {}
for (const x of REASONS) {
  const ar = rows.get(`${x.id}|ar`)
  if (!ar) throw new Error(`${x.key}: ${x.id} is not in hadith.jsonl`)
  if (!['1', '2', '3'].includes(ar.tier)) throw new Error(`${x.key}: ${x.id} is tier ${ar.tier}`)
  let quote
  let gradeAr = ar.grade.trim()
  let attributionAr = ar.attribution.trim()
  if (x.reminders) {
    const h = reminders[x.reminders]
    if (h.id !== x.id) throw new Error(`${x.key}: reminders.${x.reminders} is ${h.id}`)
    quote = { ...h.quote }
    gradeAr = h.gradeAr
    attributionAr = h.attributionAr
  } else {
    const q = x.title ? span(ar.hadeeth, ...firstAndLast(ar.title)) : span(ar.hadeeth, x.span[0], x.span[1], x.last)
    quote = { ar: q }
    if (x.title || x.titles)
      for (const l of LANGS) {
        const t = rows.get(`${x.id}|${l}`)
        if (t && x.fromText?.[l]) quote[l] = fromText(t.hadeeth, x.fromText[l])
        else if (t?.title) quote[l] = cleanTitle(t.title, x.cut, x.closeMarks?.[l])
      }
  }
  reasons[x.key] = { kind: x.kind, id: x.id, version: ar.version, quote, gradeAr, attributionAr }
}

/** The first two and the last two words of an Arabic title, to find it in the text. */
function firstAndLast(title) {
  const w = strip(title).replace(/[.،,]+$/, '').split(' ')
  return [w.slice(0, 2).join(' '), w.slice(-2).join(' ')]
}

const out = {
  _about:
    'تقويم الصيام (الملحق 0072-add156 §2): لكل نوع من الأيام حديث من موسوعة الأحاديث النبوية (hadith.jsonl) بلفظه: الاقتباس العربي جزء حرفي من نص الحديث بتشكيله، وبلغة القارئ عنوان الموسوعة نفسه للحديث بتلك اللغة (ترجمة بشرية، ولا ترجمة آلية)، والدرجة والتخريج من حقلي الصف العربي كما هما، أو سطر الرواية المقتبسة إن كانت في الصف روايات (كما في data/reminders.json لـ10108 و5908، واقتباساتهما المعتمدة منقولة منه كما هي). يبنيه scripts/ingest/fasting-days-build.mjs، ويفحصه worker/test/fasting-days-0072.test.ts. وما لم يوجد في بياناتنا لا يظهر: «ذاك يوم وُلدت فيه» في صوم الاثنين (مسلم 1162) ليس في نسخة الموسوعة عندنا.',
  reasons,
  not_found: [
    {
      what: 'صوم الاثنين: «ذاك يوم وُلدت فيه» (مسلم 1162)',
      why: 'حديث أبي قتادة في نسختنا من الموسوعة (65874، مسلم 1162) بلا هذه الجملة، ولا حديث غيره فيها؛ فالاثنين يظهر بحديث «تُعرض الأعمال» (5908) وحده.',
    },
  ],
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n')
console.log(`fasting-days: ${Object.keys(reasons).length} reasons → ${path.relative(ROOT, OUT)}`)
for (const [k, v] of Object.entries(reasons)) console.log(`  ${k.padEnd(16)} ${v.id.padEnd(6)} ${Object.keys(v.quote).join(',')}`)
