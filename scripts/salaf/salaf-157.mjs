// add-on 0072-add157 §5.1 (Talal, 8 November): the six sayings whose chains the review found broken or missing («يُروى
// عن… ولا يثبت», add155 §4.2) are replaced by sayings whose chains are established, on the same topic and the same day,
// so the count stays 26. Each new card (scripts/salaf/salaf-157-cards.json) carries its proof: the chain as the book
// gives it, every narrator's grade quoted from Ibn Hajar's «تقريب التهذيب» with its page, and where a scholar or a
// collection of authentic reports gives the same saying or the same chain (Sahih Muslim, «الصحيح المسند من آثار
// الصحابة», Abu Nuaym's own «هذا حديث صحيح»), that page too. `explain`: where the saying itself points to a text with a
// scholar's explanation in our sources (the ayah it explains; HadeethEnc's hadith of the same words), that text by id.
// The six old cards stay in `replaced`, with why, and are never shown.
//   node scripts/salaf/salaf-157.mjs
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const file = path.join(ROOT, 'data/salaf-daily.json')
const data = JSON.parse(fs.readFileSync(file, 'utf8'))
const NEW = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'salaf-157-cards.json'), 'utf8'))
const BOOKS = {
  8494: { title: 'الزهد', author: 'الإمام أحمد بن حنبل', by: 'للإمام أحمد بن حنبل', died: '241هـ' },
  10495: { title: 'حلية الأولياء', author: 'أبو نعيم الأصبهاني', by: 'لأبي نعيم الأصبهاني', died: '430هـ' },
}
// §5.2 «توضيح ميسر منقول»: where the book's author explains the saying on the same page (Ibn Rajab in «لطائف
// المعارف»), or the sayer goes on to explain it himself, those words, as they are, with the page.
const QUOTES = {
  25: { by: 'ابن رجب', text: 'من عظمت ذنوبه في نفسه لم يطمع في الرضا وكان غاية أمله أن يطمع في العفو ومن كملت معرفته لم ير نفسه إلا في هذه المنزلة', url: 'https://shamela.ws/book/11363/206#p6' },
  26: { by: 'ابن رجب', text: 'كان السلف الصالح يجتهدون في إتمام العمل وإكماله وإتقانه ثم يهتمون بعد ذلك بقبوله ويخافون من رده', url: 'https://shamela.ws/book/11363/210#p4' },
  29: { by: 'ابن رجب', text: 'فإن الله تعالى يعجل لأوليائه وأهل طاعته من نفحات نعيم الجنة وروحها ما يجدونه ويشهدونه بقلوبهم مما لا يحيط به عبارة ولا تحصره إشارة', url: 'https://shamela.ws/book/11363/334#p3' },
  30: { by: 'ابن رجب', text: 'فالحكمة هي العلم النافع الذي يتبعه العمل الصالح وهو نور يقذف في القلب يفهم بها معنى العلم المنزل من السماء ويحض على اتباعه والعمل به', url: 'https://shamela.ws/book/11363/75#p4' },
  31: { by: 'أبو حازم، في تمام قوله', text: 'فإنك تجد الرجل يشغل نفسه بهم غيره؛ حتى لهو أشد اهتماما من صاحب الهم بهم نفسه', url: 'https://shamela.ws/book/10495/998#p2' },
}
let quoted = 0
for (const c of data.cards) {
  const q = QUOTES[c.n]
  if (q && !c.explain) {
    c.explain = { kind: 'quote', id: q.url, what: `قال ${q.by}`, by: q.by, text: q.text, url: q.url }
    quoted++
  }
}
if (data.cards.some((c) => c.n === NEW[0].n)) {
  if (quoted) fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n')
  console.log('cards already replaced;', quoted, 'explanations added')
  process.exit(0)
}
const replaced = data.replaced ?? []
for (const x of NEW) {
  const i = data.cards.findIndex((c) => c.day === x.day)
  const old = data.cards[i]
  if (old.attribution !== 'yurwa') throw new Error(`day ${x.day}: card ${old.n} is not one of the six`)
  if (old.topic !== x.topic) throw new Error(`day ${x.day}: topic ${old.topic} ≠ ${x.topic}`)
  const b = BOOKS[x.book_id]
  data.cards[i] = {
    n: x.n,
    day: x.day,
    topic: x.topic,
    text: x.text,
    attribution: 'qala',
    attribution_reason: `0072-add157 §5.1: بدل القول ${old.n} («يُروى عن ${old.sayer}، ولا يثبت»)، والإسناد في الصفحة مسمًّى متصل، ورجاله في «تقريب التهذيب» (chain)`,
    sayer: x.sayer,
    book: x.book,
    book_title: b.title,
    book_id: x.book_id,
    author: b.author,
    author_by: b.by,
    author_died: b.died,
    vol_page: x.vol_page,
    url: x.url,
    ...(x.number ? { number: x.number } : {}),
    ...(x.app_diacritics ? { app_diacritics: x.app_diacritics } : {}),
    ...(x.punct_fixes ? { punct_fixes: x.punct_fixes } : {}),
    ...(x.spelling_fixes ? { spelling_fixes: x.spelling_fixes } : {}),
    chain: x.chain,
    ...(x.explain ? { explain: x.explain } : {}),
  }
  replaced.push({ ...old, replaced_by: x.n, why: 'إسناده لا يثبت (0072-add155 §4.2)، فاستُبدل بقول ثابت الإسناد في الموضوع نفسه واليوم نفسه (0072-add157 §5.1)' })
}
data.replaced = replaced
data._about +=
  ' الملحق 0072-add157 §5.1: الأقوال الستة التي لا يثبت إسنادها استُبدلت بأقوال ثابتة الإسناد في الموضوع واليوم نفسيهما (scripts/salaf/salaf-157.mjs)؛ ولكل جديد `chain` (الإسناد كما في الصفحة، ورجاله بنص «تقريب التهذيب» وصفحته، وما يشهد له من كتب الصحيح)، و`explain` حيث يشير القول نفسه إلى نص له شرح في مصادرنا. والستة القديمة في `replaced` ولا تُعرض.'
fs.writeFileSync(file, JSON.stringify(data, null, 1) + '\n')
console.log('replaced', NEW.map((x) => `${x.day}:${x.n}`).join(' '))
