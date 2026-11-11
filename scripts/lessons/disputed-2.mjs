// The «فيها أكثر من قول» boxes of «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6), in data/disputed-views.json:
// each view in its scholar's own words, cut from his fatwa or lesson as our index holds it (data/processed/fatwas.jsonl:
// binbaz.org.sa, binothaimeen.net), never typed — the anchors below are found with diacritics ignored and the stored
// text is what is kept; the ruling is a stretch of the quote. Order as the file's other places: Ibn Baz, Ibn
// Uthaymeen, then the views they report, each with who reports it. No choice of ours. Each place is keyed by its box's
// Arabic topic (web/src/lessons/prayer/template-2.js WORDS2 box.*), where views.js finds it.
//   node scripts/lessons/disputed-2.mjs    (rewrites only the places listed here; the others stay as they are)
import fs from 'node:fs'
import path from 'node:path'
import { WORDS2 } from '../../web/src/lessons/prayer/template-2.js'

const ROOT = path.resolve(import.meta.dirname, '../..')
const FILE = path.join(ROOT, 'data/disputed-views.json')
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/
const bare = (p) => p.split('').filter((c) => !MARK.test(c)).join('')

/** The stretch of `text` from `from` to the end of `to` (or of `from`), diacritics ignored in the finding. */
function cutLoose(text, from, to, where) {
  let s = ''
  const at = []
  for (let i = 0; i < text.length; i++) if (!MARK.test(text[i])) { s += text[i]; at.push(i) }
  const f = bare(from)
  const k = s.indexOf(f)
  if (k < 0) throw new Error(`${where}: «${from}» not found`)
  const t = to ? bare(to) : f
  const e = to ? s.indexOf(t, k) : k
  if (e < 0) throw new Error(`${where}: «${to}» not after «${from}»`)
  let j = at[e + t.length - 1] + 1
  while (j < text.length && MARK.test(text[j])) j++
  return text.slice(at[k], j)
}

const fatwas = {}
for (const line of fs.readFileSync(path.join(ROOT, 'data/processed/fatwas.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (r.site === 'binbaz.org.sa') fatwas[`binbaz:${r.number}`] = r
  else fatwas[`binothaimeen:${r.id.split(':').pop().slice(0, 8)}`] = r
}

const BAZ = { by: 'ابن باز', by_en: 'Ibn Baz' }
const IU = { by: 'ابن عثيمين', by_en: 'Ibn Uthaymeen' }
const VIA_BAZ = { via: 'كما حكاه ابن باز', via_en: 'as Ibn Baz reports it' }
const VIA_IU = { via: 'كما حكاه ابن عثيمين', via_en: 'as Ibn Uthaymeen reports it' }
// [box word, prayer, views: [who, fatwa key, quote [from, to], ruling [from, to]]]
const PLACES = [
  ['box.tahiyya', 'tahiyya', [
    [BAZ, 'binbaz:2772', ['وهذا القول هو الصواب', 'لأنها غير داخلة في النهي'], ['يجوز فعلها في الأوقات المنهي عنها', 'بل يستحب']],
    [{ by: 'جمهور أهل العلم', by_en: 'Most scholars', ...VIA_BAZ }, 'binbaz:2772', ['ذهب جمهور أهل العلم إلى منع الصلاة', 'ولو تحية المسجد'], ['منع الصلاة في هذين الوقت', 'ولو تحية المسجد']],
  ]],
  ['box.ghusl', 'jumua', [
    [BAZ, 'binbaz:3805', ['الغسل يوم الجمعة سنة مؤكدة', null], ['سنة مؤكدة', null]],
    [IU, 'binothaimeen:ca9aa7e7', ['هذا أمر واضح أنه واجب', null], ['أنه واجب', null]],
  ]],
  ['box.jumua_after', 'jumua', [
    [IU, 'binothaimeen:2db5c30b', ['والذي يرجح عندي أنه يصلي أربعا', 'أم في المسجد'], ['يصلي أربعا سواء في بيته أم في المسجد', null]],
    [{ by: 'من العلماء', by_en: 'Some scholars', ...VIA_IU }, 'binothaimeen:2db5c30b', ['فمن العلماء من قال: إنه يصلي أربعا', 'أو في المسجد'], ['يصلي أربعا سواء في بيته أو في المسجد', null]],
    [{ by: 'آخرون من أهل العلم', by_en: 'Other scholars', ...VIA_IU }, 'binothaimeen:2db5c30b', ['ومنهم من قال: بل يصلي ستا', 'ويصلي ركعتين بمقتضى فعله'], ['بل يصلي ستا', null]],
    [{ by: 'آخرون من أهل العلم', by_en: 'Other scholars', ...VIA_IU }, 'binothaimeen:2db5c30b', ['ومنهم من قال: إن صلى في بيته صلى ركعتين', 'صلى أربعا تأسيا بقوله'], ['إن صلى في بيته صلى ركعتين', null]],
  ]],
  ['box.eid', 'eid', [
    [IU, 'binothaimeen:e96e1736', ['وهذا القول أقرب الأقوال', 'أنها فرض عين'], ['أنها فرض عين', null]],
    [{ by: 'من العلماء', by_en: 'Some scholars', ...VIA_IU }, 'binothaimeen:e96e1736', ['أنها سنة؛ لأن الأعرابي سأل النبي', 'عن الصلوات الخمس'], ['أنها سنة', null]],
    [{ by: 'آخرون من أهل العلم', by_en: 'Other scholars', ...VIA_IU }, 'binothaimeen:e96e1736', ['ومنهم من قال: إنها فرض كفاية', 'من شعائر الإسلام الظاهرة'], ['إنها فرض كفاية', null]],
  ]],
  ['box.eid_two', 'eid', [
    [IU, 'binothaimeen:8ab7bc7a', ['لكن نرى أنه يصلي', 'لا يجلس حتى يصلي ركعتين'], ['نرى أنه يصلي', null]],
    [{ by: 'من العلماء', by_en: 'Some scholars', ...VIA_IU }, 'binothaimeen:8ab7bc7a', ['وهناك من العلماء من يقول: صل ركعتين', null], ['صل ركعتين', null]],
    [{ by: 'آخرون من أهل العلم', by_en: 'Other scholars', ...VIA_IU }, 'binothaimeen:8ab7bc7a', ['وهناك من يقول: لا تصل', null], ['لا تصل', null]],
  ]],
  ['box.istiftah', 'janazah', [
    [BAZ, 'binbaz:1159', ['ولكن الأقرب -والله أعلم- عدم ذلك', 'ليست ذات ركوع، ولا سجود'], ['الأقرب -والله أعلم- عدم ذلك', null]],
    [{ by: 'بعض أهل العلم', by_en: 'Some scholars', ...VIA_BAZ }, 'binbaz:1159', ['وبعض أهل العلم يرى فيها استفتاح', null], ['يرى فيها استفتاح', null]],
  ]],
  ['box.kusuf', 'kusuf', [
    [BAZ, 'binbaz:5213', ['وأصح ما ورد في ذلك في صفتها', 'قراءتان وركوعان وسجدتان'], ['في كل ركعة قراءتان وركوعان وسجدتان', null]],
    [IU, 'binothaimeen:4e3504ab', ['ولكن يجوز أن يزيد ركوعا ثالثا لكل ركعة', 'لكن الأفضل ما جاءت به السنة'], ['يجوز أن يزيد ركوعا ثالثا لكل ركعة', null]],
  ]],
  ['box.distance', 'safar', [
    [IU, 'binothaimeen:d252dab2', ['وأنا أقول لكم: إن الصواب مع من يقول: إن العبرة بالعرف', null], ['إن العبرة بالعرف', null]],
    [{ by: 'جمهور العلماء', by_en: 'Most scholars', ...VIA_IU }, 'binothaimeen:d252dab2', ['وجمهور العلماء: على أنه مقدر بالمسافة', 'فهو سفر'], ['مقدر بالمسافة', null]],
  ]],
  ['box.rain', 'safar', [
    [BAZ, 'binbaz:1080', ['يجوز إذا وجد السبب، والمطر يشق على الناس', 'وبين المغرب والعشاء'], ['جاز الجمع بين الظهر والعصر وبين المغرب والعشاء', null]],
    [{ by: 'بعض أهل العلم', by_en: 'Some scholars', ...VIA_BAZ }, 'binbaz:1080', ['وقال بعض أهل العلم: يجوز المغرب والعشاء فقط', 'ولا فيه مشقة'], ['يجوز المغرب والعشاء فقط', null]],
  ]],
  ['box.qada', 'qada', [
    [BAZ, 'binbaz:3904', ['لا يلزمه القضاء إذا تركها عمدا في أصح قولي العلماء', null], ['لا يلزمه القضاء', null]],
    [IU, 'binothaimeen:e3172d70', ['ليس عليه قضاء للصلوات الفائتة بعد بلوغه', 'ومن صلاة النافلة'], ['ليس عليه قضاء للصلوات الفائتة', null]],
  ]],
]

const doc = JSON.parse(fs.readFileSync(FILE, 'utf8'))
const keys = new Set()
for (const [word, prayer, views] of PLACES) {
  const key = WORDS2[word].ar
  keys.add(key)
  const place = {
    key,
    where: [`prayers:${prayer}`],
    views: views.map(([who, fk, [qf, qt], [rf, rt]]) => {
      const r = fatwas[fk]
      if (!r) throw new Error(`${key}: no fatwa ${fk}`)
      const quote = cutLoose(r.answer, qf, qt, `${key} ${fk}`)
      const ruling = cutLoose(quote, rf, rt, `${key} ${fk} ruling`)
      const site = r.site
      return {
        ruling,
        ...who,
        quote,
        site,
        ...(site === 'binbaz.org.sa' ? { number: String(r.number) } : { id: r.id.split(':').pop() }),
        title: r.title,
        ...(site === 'binothaimeen.net' ? { series: r.series } : {}),
        url: r.url,
      }
    }),
  }
  const at = doc.places.findIndex((p) => p.key === key)
  if (at >= 0) doc.places[at] = place
  else doc.places.push(place)
}
fs.writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n')
console.log(`${keys.size} places of batch 2 in data/disputed-views.json (${doc.places.length} in all)`)
