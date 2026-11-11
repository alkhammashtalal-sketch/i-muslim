// Method 2 (CLAUDE.md §1, «الطريقة 2»; add-on 0072-add160 §أ2): the grammar of the hadith's grade and takhrij lines.
//
// A grade («صحيح», «إسناده حسن», «صحيح موقوفًا على ابن عباس -رضي الله عنهما») and a takhrij («رواه أبو داود والترمذي
// وابن ماجه وأحمد», «الرواية الأولى: متفق عليها.\nالرواية الثانية: رواها مسلم») are made of a few hundred recurring
// parts: the collectors, the grades, the labels of the narrations, the Companions' names, the notes on the wording.
// This module parses an Arabic line into those parts (`parseGrade`, `parseTakhrij`) and renders the parts in a language
// from that language's glossary (scripts/translate/glossary/<lang>.json, `render`), so that every rendering of «متفق
// عليه» or «البخاري» in a language is the one its glossary holds, taken from HadeethEnc's own human translations where
// they have one. A line the grammar cannot read whole is not guessed: `parse*` returns `ok: false` with the part it
// could not read, and the line stays Arabic alone (listed in the build's report).
//
// Quoted words of a hadith inside a line («عليكم بالسكينة», "ورب الكعبة", (ولم يستدر)) are the hadith's own text: they
// are taken out before parsing and put back byte for byte, never translated (CLAUDE.md §1 ثابت 3, §4).

const MARKS = /[ً-ْٰـ]/g
export const stripMarks = (s) => s.replace(MARKS, '')

// --- the lexicon: Arabic surface forms (without diacritics) → tokens. Longest match first. -------------------------
// kinds: V narrated, AGR agreed upon, C collector, B book, M manner, G grade, N name, L label, RA the honorific, …
const LEX = []
const add = (kind, key, ...forms) => {
  for (const f of forms) LEX.push({ kind, key, f, i: LEX.length })
}

// verbs of narration
add('V', 'narrated', 'رواه', 'رواها', 'رواهما', 'روه', 'راوه', 'أخرجه', 'أخرجها', 'رواه الإمام', 'رواها الإمام')
add('AGR', 'agreed', 'متفق عليه', 'متفق عليها')
// collectors
add('C', 'bukhari', 'البخاري', 'الإمام البخاري')
add('C', 'muslim', 'مسلم', 'الإمام مسلم')
add('C', 'abudawud', 'أبو داود', 'أبي داود')
add('C', 'tirmidhi', 'الترمذي')
add('C', 'nasai', 'النسائي')
add('C', 'ibnmajah', 'ابن ماجه')
add('C', 'ahmad', 'أحمد', 'الإمام أحمد')
add('C', 'malik', 'مالك')
add('C', 'darimi', 'الدارمي')
add('C', 'ibnhibban', 'ابن حبان')
add('C', 'hakim', 'الحاكم')
add('C', 'bayhaqi', 'البيهقي')
add('C', 'daraqutni', 'الدارقطني', 'الدراقطني')
add('C', 'ibnkhuzaymah', 'ابن خزيمة')
add('C', 'tabarani', 'الطبراني')
add('C', 'ibnabishaybah', 'ابن أبي شيبة', 'ابن ابي شيبة')
add('C', 'abdurrazzaq', 'عبد الرزاق')
add('C', 'ibnabiasim', 'ابن أبي عاصم')
add('C', 'bazzar', 'البزار')
add('C', 'abuyala', 'أبو يعلى')
add('C', 'diya', 'الضياء المقدسي')
add('C', 'abunuaym', 'أبو نعيم')
add('C', 'shafii', 'الشافعي')
add('C', 'tayalisi', 'أبو داود الطيالسي')
add('C', 'abdullahibnahmad', 'عبد الله بن أحمد', 'عبد الله بن الإمام أحمد')
add('C', 'ibnabihatim', 'ابن أبي حاتم')
add('C', 'ibnsad', 'ابن سعد')
add('C', 'khattabi', 'الخطابي')
add('C', 'ibnmandah', 'ابن منده')
add('C', 'ibnwahb', 'ابن وهب')
add('C', 'dhahabi', 'الذهبي')
add('C', 'others', 'غيره', 'غيرهما')
// books (after a collector)
add('B', 'kubra', 'في الكبرى', 'في السنن الكبرى', 'الكبرى')
add('B', 'adab', 'في الأدب المفرد')
add('B', 'hisSahih', 'في صحيحه')
add('B', 'hisSunan', 'في سننه')
add('B', 'sunnah', 'في السنة')
add('B', 'tawhid', 'في التوحيد', 'في كتاب التوحيد')
add('B', 'dua', 'في الدعاء')
add('B', 'muwatta', 'في «الموطأ»', 'في الموطأ')
add('B', 'tarikh', 'في التاريخ الكبير')
add('B', 'khalq', 'في خلق أفعال العباد')
add('B', 'muqaddimah', 'في مقدمته')
add('B', 'theirSahihs', 'في صحيحيهما')
add('B', 'longHadith', 'في جملة حديث طويل')
add('B', 'qadar', 'في «القدر»', 'في «القَدَر»')
add('B', 'arsh', 'في العرش')
add('B', 'uluw', 'في العلو')
// manner (after a collector, or after «متفق عليه»)
add('M', 'abridged', 'مختصرا', 'مختصرًا', 'مختصراً')
add('M', 'muallaq', 'معلقا', 'معلقًا', 'معلقاً', 'تعليقا', 'تعليقًا', 'تعليقاً')
add('M', 'similar', 'بنحوه')
add('M', 'meaning', 'بمعناه')
add('M', 'full', 'بتمامه')
add('M', 'bothNarr', 'بروايتيه', 'بالروايتين')
add('M', 'allNarr', 'بجميع رواياته', 'بجميع روايتيه', 'بكل رواياته', 'بالروايات المذكورة')
add('M', 'manyNarr', 'بروايات متعددة')
add('M', 'thisWording', 'بهذا اللفظ', 'بهذه الحروف')
add('M', 'also', 'أيضا', 'أيضًا', 'أيضاً')
add('M', 'balagh', 'بلاغا', 'بلاغًا')
add('M', 'wordingHis', 'واللفظ له', 'ولفظه له')
add('M', 'musnad', 'مسندا', 'مسندًا', 'مسنداً')
add('M', 'goodChains', 'بأسانيد حسنة')
add('M', 'notMuslim', 'دون مسلم')
add('M', 'manyWordings', 'له ألفاظ عديدة')
add('M', 'jazm', 'بصيغة الجزم')
// a part of the hadith narrated by another: «وروى مسلم أوله مختصرًا», «وأخرج البخاري الجملة الأخيرة منه»
add('V2', 'narratedPart', 'روى', 'أخرج')
add('PART', 'some', 'بعضه')
add('PART', 'first', 'أوله')
add('PART', 'last', 'آخره')
add('PART', 'lastSentence', 'الجملة الأخيرة منه')
// «ووصله البيهقي»: given with a connected chain
add('V3', 'connected', 'وصله')
add('AT', 'at', 'عند')
// the wording, as its own clause
add('WOF', 'wordingOf', 'اللفظ', 'لفظه', 'لفظ الروايتين', 'لفظ')
add('WTHIS', 'thisWordingOf', 'هذا لفظ')
// the basis of the hadith
add('O', 'basis', 'وأصله في', 'أصله في', 'وأصل الحديث في', 'وأصله عند', 'أصله عند')
add('OAGR', 'basisAgreed', 'أصله متفق عليه')
add('SAH', 'sahihMuslim', 'صحيح مسلم')
add('SAH', 'sahihBukhari', 'صحيح البخاري')
add('SAH', 'sahihayn', 'الصحيحين')
// labels
add('LN', 'narr', 'الرواية')
add('LH', 'hadith', 'الحديث')
add('ORD', '1', 'الأولى', 'الأول')
add('ORD', '2', 'الثانية', 'الثاني')
add('ORD', '3', 'الثالثة', 'الثالث')
add('ORD', '4', 'الرابعة', 'الرابع')
add('ORD', 'other', 'الأخرى')
add('LOF', 'hadithOf', 'حديث')
add('LOF', 'atharOf', 'أثر')
add('LOF', 'narrOf', 'رواية')
add('FROM', 'fromHadithOf', 'من حديث')
add('FROM', 'fromSayingOf', 'من قول')
add('FROM', 'from', 'عن')
// grades
add('G', 'sahih', 'صحيح', 'حديث صحيح', 'صحيحة')
add('G', 'hasan', 'حسن', 'حديث حسن')
add('G', 'daif', 'ضعيف')
add('G', 'sahihs', 'صحيحان', 'الحديثان صحيحان')
add('G', 'hasanLighayrihi', 'حسن لغيره')
add('G', 'sahihLighayrihi', 'صحيح لغيره')
add('G', 'sahihShawahid', 'صحيح بشواهده')
add('G', 'hasanShawahid', 'حسن بشواهده', 'حسن لشواهده')
add('G', 'sahihTuruq', 'صحيح بمجموع طرقه')
// «بطرقه وشواهده»: its chains and its supporting narrations, both said (independent review: the shawahid were dropped)
add('G', 'sahihTuruqShawahid', 'صحيح بطرقه وشواهده')
add('G', 'hasanTuruq', 'حسن بمجموع طرقه', 'حسن لطرقه')
add('G', 'isnadHasan', 'إسناده حسن', 'بإسناد حسن')
add('G', 'isnadSahih', 'إسناده صحيح', 'سنده صحيح', 'صحيح الإسناد')
add('G', 'sahihShartBukhari', 'صحيح على شرط البخاري')
add('G', 'hasanGharib', 'حسن غريب')
add('G', 'hasanSahih', 'حسن صحيح')
add('G', 'sahihBothNarr', 'صحيح بروايتيه')
add('G', 'sahihAllNarr', 'صحيح بكل رواياته')
add('G', 'atharSahih', 'الآثار صحيحة')
add('MAWQ', 'mawqufOn', 'موقوفا على', 'موقوفًا على', 'موقوفاً على', 'وهو موقوف هلى', 'وهو موقوف على', 'موقوف على')
add('MARF', 'marfu', 'مرفوع')
add('GQ', 'exceptLast', 'دون الجملة الأخيرة')
add('GQ', 'exceptYears', 'دون ذكر السنين')
add('MUDRAJ', 'mudraj', 'لكن قوله')
add('MUDRAJ2', 'mudrajFrom', 'مدرج من قول')
add('G', 'albaniFromIbnTaymiyyah', 'نقل الألباني تصحيحه عن ابن تيمية ولم يتعقبه')
add('EXC', 'exceptSaying', 'دون قوله', 'إلا')
add('SAID', 'said', 'قال')
add('GRADER', 'nawawi', 'النووي')
add('GRADER', 'albani', 'الألباني')
add('GRADER', 'ibnhajar', 'ابن حجر', 'الحافظ ابن حجر')
add('GBY', 'gradedBy', 'صححه')
add('ZIY', 'addition', 'زيادة')
add('NOTE', 'note', 'ملحوظة', 'ملاحظة', 'تنبيه', 'للفائدة')
// the honorific after a Companion's name
add('RA', 'm', 'رضي الله عنه')
add('RA', 'f', 'رضي الله عنها')
add('RA', 'd', 'رضي الله عنهما')
add('RA', 'p', 'رضي الله عنهم')
// Companions
add('N', 'abuhurayrah', 'أبو هريرة', 'أبي هريرة')
add('N', 'jabir', 'جابر', 'جابر بن عبد الله', 'جابر بن عبدالله')
add('N', 'anas', 'أنس', 'أنس بن مالك')
add('N', 'ibnumar', 'ابن عمر')
add('N', 'ibnabbas', 'ابن عباس')
add('N', 'aishah', 'عائشة')
add('N', 'ibnmasud', 'ابن مسعود')
add('N', 'abuqatadah', 'أبو قتادة', 'أبي قتادة')
add('N', 'abudharr', 'أبو ذر', 'أبي ذر')
add('N', 'ibnabiawfa', 'ابن أبي أوفى')
add('N', 'abumusa', 'أبو موسى', 'أبي موسى')
add('N', 'abubakr', 'أبو بكر', 'أبي بكر', 'أبي بكر الصديق')
add('N', 'abusaid', 'أبو سعيد', 'أبي سعيد')
add('N', 'ali', 'علي')
add('N', 'nazzal', 'النزال')
add('N', 'abdullahibnamr', 'عبد الله بن عمرو', 'عبد الله بن عمرو بن العاص')
add('N', 'umar', 'عمر')
add('N', 'muayqib', 'معيقيب')
add('N', 'fadalah', 'فضالة')
add('N', 'abuthalabah', 'أبو ثعلبة', 'أبي ثعلبة')
add('N', 'abushurayh', 'أبو شريح', 'أبي شريح')
add('N', 'urwah', 'عروة البارقي')
add('N', 'bilal', 'بلال المزني')
add('N', 'miqdad', 'المقداد')
add('N', 'salman', 'سلمان')
add('N', 'usamah', 'أسامة بن زيد')
add('N', 'jundub', 'جندب')
add('N', 'mughirah', 'المغيرة', 'المغيرة بن شعبة')
add('N', 'ashhali', 'الأشهلي')
add('N', 'hudhayfah', 'حذيفة')
add('N', 'hafsah', 'حفصة')
add('N', 'qatadah', 'قتادة', 'قتادة بن ملحان')
add('N', 'rabiah', 'ربيعة بن عامر')

// longest form first; a form is matched on word boundaries, with the conjunction «و» and the preposition «ل» split off
LEX.sort((a, b) => b.f.length - a.f.length)

/** The Arabic letters (for word boundaries). */
const AR = 'ء-ي٠-٩ٮ-ۓۺ-ۿ'
const isArLetter = (ch) => !!ch && new RegExp(`[${AR}]`).test(ch)

// --- the quoted words of a hadith, and the page references, taken out before parsing --------------------------------
const QUOTE_RE = /«[^»]*»|"[^"]*"|“[^”]*”|\(\([^)]*\)\)|\([^()]*\)/g
const KEEP_AS_BOOK = new Set(['«الموطأ»', '«القَدَر»', '«القدر»'])
/** A reference such as «(ج5/8، ح3674)», «(1/ 97 رقم96)», «(ص 51)»: digits and the letters of volume, page and number. */
const isRef = (q) => /^\((?:\s*(?:ج|ص|ح|رقم|\/|،|\d|[٠-٩])\s*)+\)$/.test(stripMarks(q))
/** The words of a grader in brackets after a grade: «صحيح (الألباني)». */
const isGraderInBrackets = (q) => /^\((الألباني|النووي|ابن حجر)\)$/.test(stripMarks(q))

function extract(ar) {
  const quotes = []
  const refs = []
  const text = ar.replace(QUOTE_RE, (q) => {
    if (KEEP_AS_BOOK.has(q)) return q
    if (isRef(q)) {
      refs.push(q)
      return ` ⟦R${refs.length - 1}⟧ `
    }
    if (isGraderInBrackets(q)) return ` ⟦B:${stripMarks(q).slice(1, -1)}⟧ `
    // a quote only when it has Arabic words in it (a bracket of digits alone is a reference, handled above)
    if (!/[ء-ي]/.test(q)) return q
    quotes.push(q)
    return ` ⟦Q${quotes.length - 1}⟧ `
  })
  return { text, quotes, refs }
}

// --- tokens -----------------------------------------------------------------------------------------------------------
/** Splits a normalized line into tokens; returns null at the first word the lexicon does not know. */
function tokenize(line) {
  let s = stripMarks(line)
    .replace(/[ \s]+/g, ' ')
    .replace(/\s*-\s*(رضي الله عنهما|رضي الله عنهم|رضي الله عنها|رضي الله عنه)\s*-?/g, ' $1 ')
    .replace(/(رضي الله عنهما|رضي الله عنهم|رضي الله عنها|رضي الله عنه)\s*-/g, '$1 ')
    .replace(/\s*-\s*/g, ' - ')
    .replace(/(^|\s)و\s+(?=[\u0621-\u064A])/g, '$1و')
    .trim()
  const out = []
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    if (ch === ' ') {
      i++
      continue
    }
    if (ch === '⟦') {
      const j = s.indexOf('⟧', i)
      const inner = s.slice(i + 1, j)
      if (inner[0] === 'Q') out.push({ kind: 'Q', key: Number(inner.slice(1)) })
      else if (inner[0] === 'R') out.push({ kind: 'REF', key: Number(inner.slice(1)) })
      else if (inner.startsWith('B:')) out.push({ kind: 'BGRADER', key: { 'الألباني': 'albani', 'النووي': 'nawawi', 'ابن حجر': 'ibnhajar' }[inner.slice(2)] })
      i = j + 1
      continue
    }
    if ('،,.:;؛-'.includes(ch)) {
      out.push({ kind: 'SEP', key: ch === ':' ? ':' : ch === '-' ? '-' : ch === '.' ? '.' : ',' })
      i++
      continue
    }
    // a word: the lexicon at i, else with «و» or «ف» (and), «ل» (of), or «و» + «ل» split off; «ل» before «ال» is
    // written «لل» («للبخاري»)
    let matched = null
    for (const pre of ['', 'و', 'ف', 'ل', 'ول']) {
      if (pre && !s.startsWith(pre, i)) continue
      const li = pre.endsWith('ل')
      const at = i + (li ? pre.length - 1 : pre.length)
      for (const e of LEX) {
        const surface = li ? (e.f.startsWith('ال') ? 'ل' + e.f.slice(1) : 'ل' + e.f) : e.f
        if (!s.startsWith(surface, at)) continue
        const end = at + surface.length
        if (isArLetter(s[end])) continue
        matched = { e, end, conj: pre.startsWith('و') || pre === 'ف', li }
        break
      }
      if (matched) break
    }
    if (!matched) return { tokens: out, failAt: s.slice(i, i + 40) }
    if (matched.conj) out.push({ kind: 'AND' })
    if (matched.li) out.push({ kind: 'LI' })
    out.push({ kind: matched.e.kind, key: matched.e.key })
    i = matched.end
  }
  return { tokens: out, failAt: null }
}

// --- the parser -------------------------------------------------------------------------------------------------------
// A line: [Label [RA] [:]] Clause ((SEP|AND) Clause)*. A label: «الرواية الأولى», «الحديث الثاني», «الأول»,
// «حديث جابر -رضي الله عنه-», «أثر عمر», «رواية جابر». A clause: the takhrij («رواه X وY», «متفق عليه», with their
// manners and books), the wording («واللفظ للبخاري», «وهذا لفظ مسلم»), the basis («وأصله في صحيح مسلم»), or a grade
// («صحيح», «قال النووي: حديث حسن», «صحيح موقوفًا على ابن عباس», «صحيح دون قوله: (…)»).

class P {
  constructor(tokens) {
    this.t = tokens
    this.i = 0
  }
  peek(k = 0) {
    return this.t[this.i + k]
  }
  is(kind, k = 0) {
    return this.peek(k)?.kind === kind
  }
  take(kind) {
    if (!this.is(kind)) return null
    return this.t[this.i++]
  }
  done() {
    return this.i >= this.t.length
  }
  skipSeps() {
    while (this.is('SEP') || this.is('AND')) this.i++
  }
}

function parseName(p) {
  const n = p.take('N')
  if (!n) return null
  const ra = p.take('RA')
  return { name: n.key, ra: ra?.key ?? null }
}

function parseLabel(p) {
  const save = p.i
  if (p.is('AND')) p.i++
  if (p.is('LN') && p.is('ORD', 1)) {
    p.i += 2
    const ords = [p.t[p.i - 1].key]
    // «الرواية الثانية والثالثة»
    if (p.is('AND') && p.is('ORD', 1)) {
      ords.push(p.t[p.i + 1].key)
      p.i += 2
    }
    // «الرواية الثانية لحديث جابر»
    if (p.is('LI') && p.is('LOF', 1) && p.peek(1).key === 'hadithOf') {
      p.i += 2
      const who = parseName(p)
      if (!who) return ((p.i = save), null)
      return { label: 'narrOfHadith', ords, ...who }
    }
    return { label: 'narr', ords }
  }
  if (p.is('LH') && p.is('ORD', 1)) {
    p.i += 2
    return { label: 'hadithN', ords: [p.t[p.i - 1].key] }
  }
  if (p.is('ORD') && (p.is('SEP', 1) || p.is('AND', 1) || p.is('V', 1) || p.is('AGR', 1) || p.is('MARF', 1) || p.is('MAWQ', 1) || p.is('WOF', 1))) {
    p.i += 1
    return { label: 'nth', ords: [p.t[p.i - 1].key] }
  }
  if (p.is('LOF') && p.is('N', 1)) {
    const kind = p.take('LOF').key
    const who = parseName(p)
    // «حديث أبي هريرة الأول»
    if (kind === 'hadithOf' && p.is('ORD') && !p.is('SEP', 1)) return { label: 'hadithOfNth', ords: [p.take('ORD').key], ...who }
    return { label: kind, ...who }
  }
  p.i = save
  return null
}

function parseCollectorList(p) {
  const items = []
  for (;;) {
    const save = p.i
    if (items.length) {
      if (p.is('SEP') && p.peek().key === ',' && (p.is('AND', 1) || p.is('C', 1))) p.i++
      if (!p.take('AND') && !(p.t[p.i - 1]?.kind === 'SEP' && p.is('C'))) {
        p.i = save
        break
      }
      // «… وأصله في …», «… وهذا لفظ …»: not a collector
      if (!p.is('C') && !p.is('M')) {
        p.i = save
        break
      }
    }
    // a manner before the collector: «رواه بنحوه ابن أبي شيبة»
    const preMods = []
    while (p.is('M')) preMods.push(p.take('M').key)
    const c = p.take('C')
    if (!c) {
      p.i = save
      break
    }
    const item = { c: c.key, book: null, mods: [...preMods], refs: [] }
    for (;;) {
      if (p.is('B')) item.book = p.take('B').key
      else if (p.is('M')) item.mods.push(p.take('M').key)
      else if (p.is('AND') && p.is('M', 1) && p.peek(1).key === 'wordingHis') {
        p.i++
        item.mods.push(p.take('M').key)
      } else if (p.is('REF')) item.refs.push(p.take('REF').key)
      else if (p.is('SEP') && p.peek().key === ',' && p.is('M', 1) && p.peek(1).key === 'wordingHis') {
        p.i++
      } else break
    }
    items.push(item)
  }
  return items.length ? items : null
}

/** A clause of a takhrij line, or null. */
function parseTakhrijClause(p) {
  const save = p.i
  if (p.is('AND')) p.i++
  // «متفق عليه» [manners] [«من حديث» X] [«عن» X و Y]
  if (p.take('AGR')) {
    const cl = { t: 'agreed', mods: [], from: null }
    for (;;) {
      if (p.is('M')) cl.mods.push(p.take('M').key)
      else if (p.is('FROM') && p.peek().key !== 'fromSayingOf' && p.is('N', 1)) {
        cl.fromKind = p.take('FROM').key
        const names = [parseName(p)]
        while (p.is('AND') && p.is('N', 1)) {
          p.i++
          names.push(parseName(p))
        }
        if (p.is('RA')) names[names.length - 1].ra = p.take('RA').key
        cl.from = names
      } else break
    }
    return cl
  }
  // «رواه» [manner] X [book] [manners] و Y … [«من حديث» X]
  if (p.take('V')) {
    const list = parseCollectorList(p)
    if (!list) return ((p.i = save), null)
    const cl = { t: 'narrated', list, mods: [], from: null }
    for (;;) {
      if (p.is('M')) cl.mods.push(p.take('M').key)
      else if (p.is('FROM') && p.is('N', 1)) {
        const kind = p.take('FROM').key
        cl.from = [parseName(p)]
        cl.fromKind = kind
      } else break
    }
    return cl
  }
  // «واللفظ للبخاري», «وهذا لفظ مسلم», «لفظ البخاري»
  if (p.is('WOF') || p.is('WTHIS')) {
    const w = p.t[p.i++]
    const ord = p.is('ORD') ? p.take('ORD').key : null
    const mods = []
    while (p.is('M')) mods.push(p.take('M').key)
    p.take('LI')
    const c = p.take('C')
    if (!c) return ((p.i = save), null)
    if (w.kind === 'WTHIS') return { t: 'thisWordingOf', c: c.key }
    return { t: 'wordingOf', c: c.key, ord, mods }
  }
  // «وروى مسلم أوله مختصرًا», «وروى البخاري بعضه مختصرا», «وأخرج البخاري الجملة الأخيرة منه»
  if (p.is('V2') && p.is('C', 1) && p.is('PART', 2)) {
    p.i++
    const c = p.take('C').key
    const part = p.take('PART').key
    const mods = []
    while (p.is('M')) mods.push(p.take('M').key)
    return { t: 'part', c, part, mods }
  }
  // «ووصله البيهقي», «ووصله النسائي وابن ماجه وأحمد»
  if (p.take('V3')) {
    const list = parseCollectorList(p)
    if (!list) return ((p.i = save), null)
    return { t: 'connected', list }
  }
  // «صحيح مسلم» as the whole takhrij
  if (p.is('SAH') && (p.done() || p.is('SEP', 1))) return { t: 'book', in: p.take('SAH').key }
  // a manner alone after «متفق عليه،»: «متفق عليه، بروايات متعددة»
  if (p.is('M') && p.peek().key !== 'wordingHis') return { t: 'mods', mods: [p.take('M').key] }
  // «وأصله في صحيح مسلم», «وأصله عند البخاري», «أصله متفق عليه»
  if (p.take('O')) {
    const cl = p.is('SAH') ? { t: 'basis', in: `basis.${p.take('SAH').key}` } : p.is('C') ? { t: 'basis', in: `c.${p.take('C').key}` } : null
    if (!cl) return ((p.i = save), null)
    if (p.is('FROM') && p.peek().key === 'fromHadithOf' && p.is('N', 1)) {
      p.i++
      cl.from = [parseName(p)]
    }
    return cl
  }
  if (p.take('OAGR')) return { t: 'basis', in: 'basis.agreed' }
  // a narration with its takhrij or wording, inside a clause list: «والرواية الثانية رواها مسلم», «والرواية الثانية
  // لفظ مسلم», «والرواية الثانية للبخاري»
  const lab = parseLabel(p)
  if (lab) {
    if (p.is('SEP') && p.peek().key === ':') p.i++
    if (p.is('LI') && p.is('C', 1)) {
      p.i++
      const cs = [p.take('C').key]
      while (p.is('AND') && p.is('C', 1)) {
        p.i++
        cs.push(p.take('C').key)
      }
      return { t: 'labelled', label: lab, body: [{ t: 'isOf', cs }] }
    }
    if (p.is('AT') && p.is('C', 1)) {
      p.i++
      return { t: 'labelled', label: lab, body: [{ t: 'narrated', list: [{ c: p.take('C').key, book: null, mods: [], refs: [] }], mods: [], from: null }] }
    }
    const inner = parseTakhrijClause(p)
    if (inner) return { t: 'labelled', label: lab, body: [inner] }
  }
  p.i = save
  return null
}

/** A clause of a grade line, or null. */
function parseGradeClause(p) {
  const save = p.i
  if (p.is('AND')) p.i++
  // «قال النووي: حديث حسن», «قال الترمذي: حديث حسن»
  if (p.is('SAID')) {
    p.i++
    const by = p.take('GRADER') ?? p.take('C')
    if (!by) return ((p.i = save), null)
    p.take('SEP')
    const g = p.take('G')
    if (!g) return ((p.i = save), null)
    return { t: 'saidGrade', by: by.key, g: g.key }
  }
  // «صححه الحافظ ابن حجر»
  if (p.is('GBY')) {
    p.i++
    const by = p.take('GRADER')
    if (!by) return ((p.i = save), null)
    return { t: 'gradedBy', by: by.key }
  }
  // «زيادة أبي داود صحيحة»
  if (p.is('ZIY') && p.is('C', 1)) {
    p.i++
    const c = p.take('C').key
    const g = p.take('G')
    if (!g) return ((p.i = save), null)
    return { t: 'additionGrade', c, g: g.key }
  }
  const lab = parseLabel(p)
  if (lab) {
    p.take('SEP')
    const inner = parseGradeClause(p)
    if (inner) return { t: 'labelled', label: lab, body: [inner] }
    // «والثاني مرفوع», «والحديث الأول موقوف على أبي هريرة»
    if (p.is('MARF')) return (p.i++, { t: 'labelled', label: lab, body: [{ t: 'marfu' }] })
    if (p.is('MAWQ')) {
      p.i++
      const who = parseName(p)
      if (who) return { t: 'labelled', label: lab, body: [{ t: 'mawquf', ...who }] }
    }
    p.i = save
    return null
  }
  const g = p.take('G')
  if (!g) return ((p.i = save), null)
  const cl = { t: 'grade', g: g.key, quals: [] }
  for (;;) {
    if (p.is('BGRADER')) cl.quals.push({ q: 'by', by: p.take('BGRADER').key })
    else if (p.is('MAWQ') && p.is('N', 1)) {
      p.i++
      cl.quals.push({ q: 'mawquf', ...parseName(p) })
    } else if (p.is('GQ')) {
      const k = p.take('GQ').key
      if (k === 'exceptLast' && p.is('Q')) cl.quals.push({ q: 'exceptLast', quote: p.take('Q').key })
      else if (k === 'exceptYears') cl.quals.push({ q: 'exceptYears' })
      else return ((p.i = save), null)
    } else if (p.is('MUDRAJ')) {
      // «لكن قوله: ((…)) مدرج من قول أبي هريرة»
      const save2 = p.i
      p.i++
      p.take('SEP')
      const qt = p.take('Q')
      if (!qt || !p.take('MUDRAJ2')) {
        p.i = save2
        break
      }
      const who = parseName(p)
      if (!who) {
        p.i = save2
        break
      }
      cl.quals.push({ q: 'mudraj', quote: qt.key, ...who })
    } else if (p.is('SEP') && p.peek().key === ',' && (p.is('GQ', 1) || p.is('MUDRAJ', 1))) {
      p.i++
    } else if (p.is('EXC')) {
      const save2 = p.i
      p.i++
      p.take('SEP')
      if (p.is('Q')) cl.quals.push({ q: 'except', quote: p.take('Q').key })
      else {
        p.i = save2
        break
      }
    } else break
  }
  return cl
}

function parseLines(ar, clauseFn) {
  // a list broken over two lines («رواه الترمذي\nوأحمد») is one line
  const { text, quotes, refs } = extract(ar.replace(/\n\s*(?=و(?:أحمد|الترمذي|النسائي|ابن ماجه|أبو داود|مسلم|البخاري|الدارمي)(?:\s|$|[،.]))/g, ' '))
  const lines = []
  for (const raw of text.split('\n')) {
    if (!raw.trim()) continue
    const { tokens, failAt } = tokenize(raw)
    if (failAt) return { ok: false, why: `unknown words: «${failAt.trim()}»`, quotes, refs }
    const p = new P(tokens)
    p.skipSeps()
    const line = { label: null, clauses: [] }
    // a label opens the line when a colon or a clause follows it
    const save = p.i
    const lab = parseLabel(p)
    if (lab && (p.is('SEP') || p.is('V') || p.is('AGR') || p.is('G') || p.is('WOF') || p.is('LI') || p.done())) {
      line.label = lab
      p.take('SEP')
    } else p.i = save
    while (!p.done()) {
      p.skipSeps()
      if (p.done()) break
      const cl = clauseFn(p)
      if (!cl) return { ok: false, why: `cannot read: «${tokensText(p.t.slice(p.i))}»`, quotes, refs }
      line.clauses.push(cl)
    }
    if (!line.clauses.length && !line.label) continue
    // a label alone on its line labels the next line («الرواية الأولى:\nمتفق عليها»)
    if (!line.clauses.length) {
      lines.push({ labelOnly: line.label })
      continue
    }
    lines.push(line)
  }
  // fold a label alone on its line into the next line
  const out = []
  for (let k = 0; k < lines.length; k++) {
    const l = lines[k]
    if (l.labelOnly) {
      const next = lines[k + 1]
      if (!next || next.labelOnly || next.label) return { ok: false, why: 'a label with nothing after it', quotes, refs }
      next.label = l.labelOnly
      continue
    }
    out.push(l)
  }
  if (!out.length) return { ok: false, why: 'empty', quotes, refs }
  return { ok: true, lines: out, quotes, refs }
}
const tokensText = (ts) => ts.map((t) => `${t.kind}${t.key !== undefined ? ':' + t.key : ''}`).join(' ')

export const parseTakhrij = (ar) => parseLines(ar, parseTakhrijClause)
export const parseGrade = (ar) => parseLines(ar, parseGradeClause)

// --- rendering ----------------------------------------------------------------------------------------------------
// The glossary of a language (scripts/translate/glossary/<lang>.json): `terms` (each a part with its Arabic, its Latin
// transliteration and its rendering) and `templates` (the sentence shapes, with {list}, {c}, {b}, {name}, {g}, {x},
// {ord}, {q}). `back` renders the same parts from each entry's back-translation into English (the reviewer's check that
// each rendering means what the Arabic says).

const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`))

export function render(ast, gl, { back = false } = {}) {
  const used = new Set()
  const term = (key) => {
    const e = gl.terms[key]
    if (!e) throw new Error(`${gl.lang}: no glossary term «${key}»`)
    used.add(key)
    return back ? e.back : e.render
  }
  const tpl = (key, vars = {}) => {
    const e = gl.templates[key]
    if (!e) throw new Error(`${gl.lang}: no template «${key}»`)
    used.add(`tpl.${key}`)
    return fill(back ? e.back : e.t, vars)
  }
  const join = (xs) => {
    if (xs.length === 1) return xs[0]
    return xs.slice(0, -1).join(tpl('listSep')) + tpl('listLast') + xs[xs.length - 1]
  }
  const name = (n) => {
    let s = term(`name.${n.name}`)
    if (n.ra) s = tpl('withRA', { name: s, ra: term(`ra.${n.ra}`) })
    return s
  }
  const ref = (i) => {
    const r = stripMarks(ast.refs[i])
    return r
      .replace(/ج\s*/g, `${term('ref.vol')} `)
      .replace(/ص\s*\/?\s*/g, `${term('ref.page')} `)
      .replace(/(?:ح|رقم)\s*/g, `${term('ref.no')} `)
      .replace(/،/g, ',')
      .replace(/\s+\)/g, ')')
  }
  const mods = (ms) => ms.map((m) => term(`mod.${m}`))
  const item = (it) => {
    let s = term(`c.${it.c}`)
    if (it.book) s = tpl('inBook', { c: s, b: term(`book.${it.book}`) })
    const ms = mods(it.mods)
    if (ms.length) s = tpl('withMods', { x: s, m: ms.join(tpl('modSep')) })
    for (const r of it.refs) s = `${s} ${ref(r)}`
    return s
  }
  const ords = (os) => os.map((o) => term(`ord.${o}`))
  // a language whose ordinals agree with the noun has a second set for «hadith» (masculine where «narration» is not)
  const ordsM = (os) => os.map((o) => term(gl.terms[`ordm.${o}`] ? `ordm.${o}` : `ord.${o}`))
  const label = (l) => {
    switch (l.label) {
      case 'narr':
        return l.ords.length === 1 ? tpl('labelNarr', { ord: ords(l.ords)[0] }) : tpl('labelNarrs', { ord: join(ords(l.ords)) })
      case 'narrOfHadith':
        return tpl('labelNarrOfHadith', { ord: ords(l.ords)[0], name: name(l) })
      case 'hadithN':
        return tpl('labelHadith', { ord: ordsM(l.ords)[0] })
      case 'nth':
        return tpl('labelNth', { ord: ordsM(l.ords)[0] })
      case 'hadithOf':
        return tpl('labelHadithOf', { name: name(l) })
      case 'hadithOfNth':
        return tpl('labelHadithOfNth', { ord: ordsM(l.ords)[0], name: name(l) })
      case 'atharOf':
        return tpl('labelAtharOf', { name: name(l) })
      case 'narrOf':
        return tpl('labelNarrOf', { name: name(l) })
    }
    throw new Error(`label ${l.label}`)
  }
  const fromPart = (cl) => {
    if (!cl.from) return null
    const names = join(cl.from.map(name))
    return tpl(cl.fromKind === 'fromSayingOf' ? 'fromSayingOf' : cl.fromKind === 'from' ? 'fromName' : 'fromHadithOf', { name: names })
  }
  const clause = (cl) => {
    let s
    switch (cl.t) {
      case 'agreed':
        s = term('agreed')
        break
      case 'narrated':
        // a language whose verb agrees in number has its own template for more than one collector
        s = tpl(cl.list.length > 1 && gl.templates.narratedMany ? 'narratedMany' : 'narrated', { list: join(cl.list.map(item)) })
        break
      case 'wordingOf': {
        let w = cl.ord ? tpl('wordingNOf', { ord: term(`ord.${cl.ord}`), c: term(`c.${cl.c}`) }) : tpl('wordingOf', { c: term(`c.${cl.c}`) })
        const ms = mods(cl.mods ?? [])
        if (ms.length) w = tpl('withMods', { x: w, m: ms.join(tpl('modSep')) })
        return w
      }
      case 'isOf':
        return tpl('isOf', { c: join(cl.cs.map((c) => term(`c.${c}`))) })
      case 'part': {
        let w = tpl('partBy', { c: term(`c.${cl.c}`), part: term(`part.${cl.part}`) })
        const ms = mods(cl.mods ?? [])
        if (ms.length) w = tpl('withMods', { x: w, m: ms.join(tpl('modSep')) })
        return w
      }
      case 'connected':
        return tpl(cl.list.length === 1 && gl.templates.connectedByOne ? 'connectedByOne' : 'connectedBy', { list: join(cl.list.map(item)) })
      case 'book':
        return term(`basis.${cl.in}`)
      case 'thisWordingOf':
        return tpl('thisWordingOf', { c: term(`c.${cl.c}`) })
      case 'mods':
        return mods(cl.mods).join(tpl('modSep'))
      case 'basis':
        // «أصله متفق عليه»: the glossary's own phrase («its origin is agreed upon …»)
        s = cl.in === 'basis.agreed' ? term(cl.in) : tpl('basisIn', { x: term(cl.in) })
        break
      case 'labelled':
        return tpl('labelled', { label: label(cl.label), x: cl.body.map(clause).join(tpl('clauseSep')) })
      case 'grade': {
        s = term(`g.${cl.g}`)
        for (const q of cl.quals) {
          if (q.q === 'by') s = tpl('gradeBy', { g: s, name: term(`grader.${q.by}`) })
          else if (q.q === 'mawquf') s = tpl('gradeMawquf', { g: s, name: name(q) })
          else if (q.q === 'except') s = tpl('gradeExcept', { g: s, q: ast.quotes[q.quote] })
          else if (q.q === 'exceptLast') s = tpl('gradeExceptLast', { g: s, q: ast.quotes[q.quote] })
          else if (q.q === 'exceptYears') s = tpl('gradeExceptYears', { g: s })
          else if (q.q === 'mudraj') s = tpl('gradeMudraj', { g: s, q: ast.quotes[q.quote], name: name(q) })
        }
        return s
      }
      case 'saidGrade':
        return tpl('saidGrade', { name: term(gl.terms[`grader.${cl.by}`] ? `grader.${cl.by}` : `c.${cl.by}`), g: term(`g.${cl.g}`) })
      case 'gradedBy':
        return tpl('gradedBy', { name: term(`grader.${cl.by}`) })
      case 'additionGrade':
        return tpl('additionGrade', { c: term(`c.${cl.c}`), g: term(`g.${cl.g}`) })
      case 'marfu':
        return term('g.marfu')
      case 'mawquf':
        return tpl('mawqufOn', { name: name(cl) })
      default:
        throw new Error(`clause ${cl.t}`)
    }
    const ms = mods(cl.mods ?? [])
    if (ms.length) s = tpl('withMods', { x: s, m: ms.join(tpl('modSep')) })
    const f = fromPart(cl)
    if (f) s = tpl('withFrom', { x: s, from: f })
    return s
  }
  const lines = ast.lines.map((l) => {
    const body = l.clauses.map(clause).join(tpl('clauseSep'))
    return l.label ? tpl('labelled', { label: label(l.label), x: body }) : body
  })
  return { text: lines.join('\n'), terms: [...used].sort() }
}

/** The Arabic quotes and references the line kept: each must appear in the rendering byte for byte. */
export function keptParts(ar) {
  const { quotes } = extract(ar)
  return quotes
}

/** The glossary key of a lexicon entry (null for the parts that are a template's, not a term's). */
const KEY_OF = { C: 'c', B: 'book', M: 'mod', G: 'g', N: 'name', RA: 'ra', ORD: 'ord', PART: 'part', SAH: 'basis', GRADER: 'grader', AGR: 'agreed', MARF: 'g' }
const TPL_OF = { V: ['narrated', 'narratedMany'], V3: ['connectedBy', 'connectedByOne'], MAWQ: ['mawqufOn', 'gradeMawquf'], O: ['basisIn'], WOF: ['wordingOf', 'wordingNOf'], WTHIS: ['thisWordingOf'], GBY: ['gradedBy'], SAID: ['saidGrade'], MUDRAJ2: ['gradeMudraj'], ZIY: ['additionGrade'] }
/** Every Arabic form of the grammar with the glossary entry that renders it: a term (`term`) or a template (`tpl`). */
export function lexicon() {
  const out = []
  for (const e of [...LEX].sort((a, b) => a.i - b.i)) {
    if (KEY_OF[e.kind]) out.push({ ar: e.f, term: e.kind === 'AGR' ? 'agreed' : `${KEY_OF[e.kind]}.${e.key}` })
    else if (TPL_OF[e.kind]) for (const t of TPL_OF[e.kind]) out.push({ ar: e.f, tpl: t })
  }
  return out
}
