// «الحج والعمرة خطوة خطوة» (add-on 0072-add160 §ب5): the wudu lesson's renderer (../wudu/lesson.js) for the Hajj
// lesson's data (../hajj-data.json, scripts/lessons/hajj.mjs), with the prayer lesson's companion in ihram (no cap,
// bare forearms, no prayer rug: ../prayer/companion.js opts.ihram and opts.rug). The same four fields in every step
// (what to do, what to say, the evidence, its ruling), the same texts' rules: every hadith and ayah text is asked of our
// server by its id and shown only when it cuts to the reviewed bytes (../texts.js); in the reader's language its
// translation where HadeethEnc or QuranEnc has one (../reader-lang.js); the step's «فيها أكثر من قول» boxes (a step may
// have more than one) with the fixed sentence, the texts as they are, no choice of ours, and the referral. The wudu
// page's close-ups (the heel, the ear, the elbow), its photos, its table and al-Fatiha's audio are not here: the Hajj
// lesson has none of them.
import { createCompanion } from '../prayer/companion.js'
import { createTexts } from '../texts.js'
import { createReaderLang, FALLBACK, needBoth, readerLangViews } from '../reader-lang.js'
import { watchStepper } from '../stepper-fit.js'
import { attachSwipe } from '../../paging/swipe.js'
import { viewsBlock, viewsFor } from '../views.js'
import { excerptId } from '../../anylang/rich-ids'

// WebGL on this device (a test context, given back at once)
function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    const g = c.getContext('webgl2') || c.getContext('webgl')
    g?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!g
  } catch {
    return false
  }
}

export function mountLesson(root, opts) {
const DATA = structuredClone(opts.data)
// the lesson's own words in the interface's language (../tr.ts, add-on 0072-add157 §7): the data's { ar, en } texts
const TR = opts.tr ?? null
// the premium design (relay/w1/topics/lessons-premium.md B14), given by the app only in a build with VITE_POLISH_LESSONS=on
// (../lesson-host.tsx): by night the figure's night light, and the card sliding in with the figure's move; absent, the
// lesson is as it is
const PREM = opts.premium ?? null
if (TR) TR.data(DATA)
// the step's hadith and ayah texts, from our server by id (../texts.js)
const TX = createTexts({ data: DATA, lang: opts.lang === 'en' ? 'en' : 'ar', fetchHadith: opts.fetchHadith, fetchAyah: opts.fetchAyah })
const STEPS = DATA.steps
const N = STEPS.length
// the app's listen button under a text (add-on 0072-add14): a text of ours or a translation in the device's voice, an
// ayah by the reciter's recording; never an Arabic hadith
const listen = (spec) => (opts.listen && !offscreen ? opts.listen(spec) : null)
// a scholar's words in the reader's world language on request (decision 143 of 1.3), drawn by the app into an element it
// gives (../lesson-host.tsx); only while a world language is the interface
const rich = (id) => (opts.rich && !offscreen ? opts.rich({ id }) : null)
const okText = (got) => (got && got.s === 'ok' ? got.text : null)
// the ayah as its page of the Madinah mushaf, drawn by the app into an element it gives (../lesson-host.tsx; add-on
// 0072-add167); the lesson's own text stays beside it out of sight, for the screen reader, the texts' check and the cards
const mushaf = (A) => { const g = TX.ayah(A.id, 'text'); return opts.mushaf && !offscreen && g && g.s === 'ok' ? opts.mushaf({ sura: A.sura, aya: A.aya, id: A.id, text: g.text }) : null }
const withMushaf = (A, el, tag = 'div') => { const m = el ? mushaf(A) : null; return m ? [m, h(tag, { class: 'sr-only' }, el)] : [el] }
// the ayat and hadiths in the reader's language where our data has them (../reader-lang.js, add-on 0072-add160 §أ6)
const RLO = opts.lang === 'en' ? opts.readerLang ?? null : null
const RL = createReaderLang({ langData: RLO?.data ?? null, fetchHadith: opts.fetchHadith, fetchMeaning: opts.fetchMeaning ?? (async () => null) })
const RV = RLO ? readerLangViews({ RL, h, tag: RLO.tag, dir: RLO.dir, labels: RLO.labels, creditUrl: RLO.creditUrl, listen: (spec) => listen(spec) }) : null
const need = (x) => needBoth(TX.need(x), RL.need(x))
// a hadith's translation in the reader's language, whole, once in the step (or FALLBACK: the English of today)
const rlHadith = (id, o = {}) => (RV ? RV.hadith(id, T[state.lang], DATA.hadith[id], { arText: okText(TX.hadith(id, 'ar', 'hadeeth')) || '', ...o }) : FALLBACK)

// the page's words: those it shares with the wudu and prayer lessons are theirs, word for word (so their translations
// in ../tr serve here too); its own are the title, the kickers and the welcome
const T = {
  ar: {
    sub: 'علّمني الحج والعمرة', dir: 'rtl',
    kicker: ['تمهيد', 'العمرة', 'أيام الحج', 'أحكام تهمّك'],
    replay: 'أعد الحركة', noface: 'بلا ملامح وجه',
    prev: 'السابق', next: 'التالي', count: (i) => `الخطوة ${ar(i + 1)} من ${ar(N)}`,
    howH: 'الدليل', sayH: 'ماذا تقول', doH: 'ماذا تفعل', rulingH: 'الحكم',
    meaningHadith: 'معناه من شرح موسوعة الأحاديث',
    full: 'النص كاملًا كما في الموسوعة',
    hadithSrc: (x) => `موسوعة الأحاديث النبوية المترجمة · الإصدار ${arVersion(x.ar.version)}، رقم ${ar(x.id)}`,
    openHadith: 'افتحه في الموسوعة',
    quranSrc: 'نص المصحف والتفسير الميسر: المصحف الإلكتروني بجامعة الملك سعود',
    openQuran: 'افتح الآية في موقعها',
    tafsirH: (ref) => `التفسير الميسر · ${ref}`,
    intro: 'أهلًا بك. هذا الدرس يمرّ معك على العمرة، ثم على أيام الحج بترتيبها، خطوةً خطوة، ومع كل خطوة النص الذي تقوم عليه. تقدّم بزر «التالي» حين تكون مستعدًا.',
    mapH: 'خريطة الدرس ونصوصه',
    noEn: '',
    canvasAria: (t) => `رفيق الدرس في هيئة: ${t}`,
    noGL: 'تعذّر عرض الرفيق على هذا الجهاز.',
    fromBinbaz: 'من كلام ابن باز، لا من حديث', openTafsir: 'افتح التفسير الميسر في موقعه',
    fromExpl: 'من شرح الموسوعة',
    fromHints: 'من فوائد الحديث في الموسوعة',
    noEnPart: '',
    loading: 'يُحمَّل الرفيق…',
    fromWords: 'من معاني الكلمات في الموسوعة',
    rulingSrc: (title) => `فتاوى ابن باز · ${title}`, openPage: 'افتح الصفحة',
    rulingNone: 'لم نجد في مصادرنا بعد نصًّا صريحًا في الحكم.',
    disputedBadge: 'فيها أكثر من قول', disputedText: 'هذه المسألة فيها أكثر من قول عند أهل العلم',
    referralBody: 'تطبيق «مسلم» لا يُصدر حكمًا على الحالات الفردية. يمكنك عرض سؤالك على الجهة الرسمية المختصة.',
    referralButton: 'الرئاسة العامة للبحوث العلمية والإفتاء',
  },
  en: {
    sub: 'Teach me Hajj and Umrah', dir: 'ltr',
    kicker: ['Introduction', 'Umrah', 'The days of Hajj', 'Rulings for you'],
    replay: 'Replay the movement', noface: 'No facial features',
    prev: 'Back', next: 'Next', count: (i) => `Step ${i + 1} of ${N}`,
    howH: 'The evidence', sayH: 'What to say', doH: 'What to do', rulingH: 'Its ruling',
    meaningHadith: 'Meaning, from the HadeethEnc English translation as published',
    full: 'The full text, as in HadeethEnc',
    hadithSrc: (x) => `HadeethEnc · version ${x.en ? x.en.version : x.ar.version} · no. ${x.id}`,
    openHadith: 'Open in HadeethEnc',
    quranSrc: 'Quran text, al-Muyassar and Sahih International: quran.ksu.edu.sa',
    openQuran: 'Open the ayah at its source',
    tafsirH: (ref) => `Al-Muyassar tafsir (Arabic) · ${ref}`,
    intro: 'Welcome. This lesson goes with you through umrah, then through the days of Hajj in their order, step by step, each with the text it rests on. Move on with “Next” when you are ready.',
    mapH: 'The lesson and its texts',
    noEn: 'There is no English translation of this hadith in our HadeethEnc data.',
    canvasAria: (t) => `The lesson companion in the posture: ${t}`,
    noGL: 'The companion could not be shown on this device.',
    fromBinbaz: 'Ibn Baz’s words, not a hadith', openTafsir: 'Open al-Muyassar at its source',
    fromExpl: 'From the HadeethEnc explanation',
    fromHints: 'From the hadith’s benefits in HadeethEnc',
    noEnPart: 'There is no English text of this part in our HadeethEnc data; the Arabic is shown as stored.',
    loading: 'Loading the companion…',
    fromWords: 'From the word meanings in HadeethEnc',
    rulingSrc: (title) => `Ibn Baz’s fatwas · ${title}`, openPage: 'Open the page',
    rulingNone: 'We have not yet found an explicit text on its ruling in our sources.',
    disputedBadge: 'More than one view', disputedText: 'Scholars hold more than one view on this matter',
    referralBody: 'The Muslim app does not give rulings on individual cases. You can put your question to the official qualified authority.',
    referralButton: 'General Presidency of Scholarly Research and Ifta',
  },
}
// the frame words of the eight machine-translated interfaces over the English page (../chrome.ts)
if (opts.chrome) {
  const c = opts.chrome
  const fill = (x, v) => x.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m))
  Object.assign(T.en, { dir: c.dir, prev: c.prev, next: c.next, count: (i) => fill(c.count, { n: i + 1, total: N }), replay: c.replay, noface: c.noface,
    loading: c.loading, canvasAria: (x) => fill(c.canvasAria, { t: x }), doH: c.doH, sayH: c.sayH, howH: c.howH, rulingH: c.rulingH, mapH: c.mapH })
}
// the lesson's own words in the interface's language (../tr.ts), over the English page; T's functions as templates
if (TR) {
  TR.applyT(T.en, {
    count: (i) => TR.fill('Step {n} of {total}', { n: i + 1, total: N }),
    hadithSrc: (x) => TR.fill('HadeethEnc · version {v} · no. {id}', { v: x.en ? x.en.version : x.ar.version, id: x.id }),
    tafsirH: (ref) => TR.fill('Al-Muyassar tafsir (Arabic) · {ref}', { ref }),
    canvasAria: (t) => TR.fill('The lesson companion in the posture: {t}', { t }),
    rulingSrc: (title) => TR.fill('Ibn Baz’s fatwas · {title}', { title }),
  })
}
const quranRef = (ref) => (TR ? TR.fill('Quran {ref}', { ref }) : `Quran ${ref}`)
const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
// an edition's number in Arabic («١٫٧٫٠»), as Virtue.tsx writes the encyclopedia's (the council of 24 Dec 2026, item 12)
const arVersion = (v) => ar(String(v).replace(/^v/, '')).replace(/\./g, '٫')
// between two of the lesson's numbers: the comma in Arabic, where «·» reads as a zero (the council of 24 Dec 2026, item 2)
const apart = () => (state.lang === 'ar' ? '، ' : ' · ')

// ---- state ----
const qs = new URLSearchParams(location.search)
const state = {
  lang: opts.lang === 'en' ? 'en' : 'ar',
  theme: PREM?.night ? 'night' : 'day', // the app is day-only (reply 0043-add7); the premium design's night (B14 item 7)
  step: Math.min(N - 1, Math.max(0, Number(qs.get('step') || 1) - 1)),
}
const still = qs.get('still') === '1'
const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)')

// ---- tiny DOM helper ----
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue
    if (k === 'class') el.className = v
    else if (k === 'text') el.textContent = v
    else if (k === 'style') el.style.cssText = v // the app's CSP allows no style attributes; the CSSOM is allowed
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else el.setAttribute(k, v === true ? '' : v)
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c))
  return el
}
const svg = (inner, cls) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true')
  if (cls) s.setAttribute('class', cls)
  s.innerHTML = inner
  return s
}
const ICON = {
  right: '<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  left: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  replay: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
}
// the ayah-end mark: eight lobes, attached to the last word with a word joiner
function ayahMark(n) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 32 32')
  s.innerHTML = '<g fill="none" stroke="var(--gold-dark)" stroke-width="1.3"><rect x="7" y="7" width="18" height="18" rx="2"/><rect x="7" y="7" width="18" height="18" rx="2" transform="rotate(45 16 16)"/></g><circle cx="16" cy="16" r="7.2" fill="var(--soft-box)" stroke="var(--gold)" stroke-width="0.9"/>' +
    `<text x="16" y="20" text-anchor="middle">${ar(n)}</text>`
  return h('span', { class: 'mark', 'aria-hidden': 'true' }, s)
}

// ---- texts with their marks for the check ----
// an ayah's field from our server by its id (../texts.js): its reviewed bytes, a calm empty line while it comes, else nothing
const ayahPart = (A, field, tag, attrs) => {
  const got = TX.ayah(A.id, field)
  if (got.s === 'wait') return h(tag, { ...attrs, class: `${attrs.class ?? ''} lsn-pending`.trim(), 'aria-busy': 'true' })
  return got.s === 'ok' ? h(tag, { ...attrs, 'data-ref': A.id, 'data-field': field, 'data-kind': 'full', text: got.text }) : null
}
const hadithText = (id, lang, field, kind, ex, tag = 'p', cls = 'ar', index = null) => {
  // the text from our server, cut where the lesson's data cuts it and shown only when it is those same bytes; a calm
  // empty line while it comes, and nothing when it does not (the source line keeps the reference and the link)
  const got = ex ? TX.slice(ex) : TX.hadith(id, lang, field)
  if (got.s === 'wait') return h(tag, { class: `${cls} lsn-pending`, 'aria-busy': 'true' })
  if (got.s !== 'ok') return null
  return h(tag, { class: cls, lang: lang, dir: lang === 'ar' ? 'rtl' : 'ltr', 'data-ref': `hadith:${id}`, 'data-lang': lang, 'data-field': field, 'data-index': index, 'data-kind': kind, 'data-start': ex ? ex.start : null, 'data-end': ex ? ex.end : null, text: got.text })
}

function sourceLine(id) {
  const t = T[state.lang]
  const H = DATA.hadith[id]
  const useEn = state.lang === 'en' && H.en
  const lang = useEn ? 'en' : 'ar'
  const g = TX.hadith(id, lang, 'grade'), a = TX.hadith(id, lang, 'attribution')
  const grade = g.s === 'ok' ? h('span', { class: 'grade' + (H.class === 'hasan' ? ' hasan' : ''), lang, 'data-ref': `hadith:${id}`, 'data-lang': lang, 'data-field': 'grade', 'data-kind': 'full', text: g.text }) : null
  const attr = a.s === 'ok' ? h('span', { lang, 'data-ref': `hadith:${id}`, 'data-lang': lang, 'data-field': 'attribution', 'data-kind': 'full', text: a.text }) : null
  return h('p', { class: 'src' }, h('span', { text: t.hadithSrc(H) }), grade, attr, h('a', { href: H[lang].url, target: '_blank', rel: 'noopener', text: t.openHadith }))
}

function fullText(id) {
  const t = T[state.lang]
  const H = DATA.hadith[id]
  if (TX.hadith(id, 'ar', 'hadeeth').s === 'none') return null // no text from the server: the source line has the link
  const kids = [hadithText(id, 'ar', 'hadeeth', 'full', null)]
  // in the reader's language the step shows the translation whole already (../reader-lang.js)
  if (state.lang === 'en' && RL.hadith(id).s === 'none') kids.push(H.en ? hadithText(id, 'en', 'hadeeth', 'full', null, 'p', 'en-text') : h('p', { class: 'none', text: t.noEn }))
  return h('details', { class: 'full' }, h('summary', { text: t.full }), ...kids)
}

const partLabel = (field) => { const t = T[state.lang]; return field === 'hints' ? t.fromHints : field === 'words_meanings' ? t.fromWords : t.fromExpl }

function excerptBlock(ex, cls = 'how-item') {
  const t = T[state.lang]
  const H = DATA.hadith[ex.id]
  const field = ex.field || 'hadeeth'
  const kids = []
  if (ex.topic) kids.push(h('p', { class: 'topic', text: ex.topic[state.lang] }))
  if (ex.speaker) kids.push(h('p', { class: 'part-label speaker', text: ex.speaker[state.lang] })) // whose words (tools/check_qala.py)
  // a part of the explanation or the benefits is labelled so, and never shown as the hadith's own words
  if (field !== 'hadeeth') kids.push(h('p', { class: 'part-label', text: ex.label ? t[ex.label] : partLabel(field) }))
  if (ex.ar) kids.push(hadithText(ex.id, 'ar', field, 'excerpt', ex.ar, 'p', 'ar', ex.idx))
  // in the reader's language (add-on 0072-add160 §أ6): the hadith's translation whole in place of the English cut of its
  // text; a part of its explanation or benefits keeps its English cut (a translation is not cut: decision 13)
  const rl = state.lang === 'en' ? rlHadith(ex.id) : FALLBACK
  const enKept = state.lang === 'en' && !(field === 'hadeeth' && rl !== FALLBACK)
  if (enKept) kids.push(ex.en ? hadithText(ex.id, 'en', ex.en_field || field, 'excerpt', ex.en, 'p', 'en-text', ex.en_idx) : h('p', { class: 'none', text: !H.en ? t.noEn : field !== 'hadeeth' ? t.noEnPart : '' }))
  // the English translation (or explanation) heard in the device's voice; the Arabic is not (add-on 0072-add14 §3)
  const enText = enKept && ex.en ? okText(TX.slice(ex.en)) : null
  if (enText) kids.push(listen({ kind: 'speak', text: enText, lang: 'en', role: (ex.en_field || field) === 'hadeeth' ? 'hadith-translation' : 'explanation', guard: { quotes: [okText(TX.hadith(ex.id, 'ar', 'hadeeth')) || ''] } }))
  if (rl !== FALLBACK && rl) kids.push(rl)
  kids.push(sourceLine(ex.id))
  if (!ex.nofull) kids.push(fullText(ex.id))
  return h('div', { class: cls }, ...kids)
}

// the ayah as evidence: its text whole, its meaning on the English page (Sahih International, or the reader's language
// as the Mushaf reader shows it), its source, and al-Muyassar's tafsir of it, all from our server by its id
function quranEvidence(ex) {
  const t = T[state.lang]
  const A = DATA.quran[ex.id]
  const kids = []
  if (ex.topic) kids.push(h('p', { class: 'topic', text: ex.topic[state.lang] }))
  if (TX.ayah(A.id, 'text').s !== 'none') kids.push(h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, ayahPart(A, 'text', 'span', {}), '⁠', ayahMark(A.aya)))
  // drawn as its page of the Madinah mushaf, the line above kept as it was (add-on 0072-add167)
  if (kids.at(-1)?.matches?.('p.ar')) kids.push(...withMushaf(A, kids.pop()))
  const ayahText = okText(TX.ayah(A.id, 'text'))
  const rlBlock = state.lang === 'en' && RV ? RV.ayahBlock(A) : FALLBACK
  const enMeaning = state.lang === 'en' ? (rlBlock !== FALLBACK ? RV.ayahText(A) : okText(TX.ayah(A.id, 'text_en'))) : null
  if (ayahText) kids.push(listen({ kind: 'ayah', id: A.id, meaning: enMeaning ? { text: enMeaning, lang: rlBlock !== FALLBACK ? RL.lang : 'en', ayah: ayahText } : null }))
  if (state.lang === 'en') kids.push(rlBlock !== FALLBACK ? rlBlock : ayahPart(A, 'text_en', 'p', { class: 'en-text', lang: 'en', dir: 'ltr' }))
  kids.push(h('p', { class: 'src' }, h('span', { text: `${state.lang === 'ar' ? ar(A.ref) : quranRef(`${A.sura}:${A.aya}`)}${apart()}${t.quranSrc}` }), h('a', { href: A.url, target: '_blank', rel: 'noopener', text: t.openQuran })))
  kids.push(h('details', { class: 'full' }, h('summary', { text: t.tafsirH(state.lang === 'ar' ? ar(A.ref) : `${A.sura}:${A.aya}`) }),
    ayahPart(A, 'muyassar', 'p', { class: 'ar', lang: 'ar', dir: 'rtl' }),
    okText(TX.ayah(A.id, 'muyassar')) ? listen({ kind: 'speak', text: okText(TX.ayah(A.id, 'muyassar')), lang: 'ar', role: 'tafsir', guard: { ayat: [ayahText || ''], muyassarOf: A.id } }) : null,
    h('p', { class: 'src' }, h('a', { href: A.url_muyassar, target: '_blank', rel: 'noopener', text: t.openTafsir }))))
  return h('div', { class: 'how-item quran-ev' }, ...kids)
}
const evidenceBlock = (ex) => (ex.src === 'quran' ? quranEvidence(ex) : ex.src === 'binbaz' ? rulingQuote(ex) : excerptBlock(ex))

// ---- rulings, the boxes of more than one view, the app's own screens ----
function rulingQuote(r) {
  const t = T[state.lang]
  return h('div', { class: 'ruling' }, r.topic ? h('p', { class: 'topic', text: r.topic[state.lang] }) : null, h('p', { class: 'ar', lang: 'ar', dir: 'rtl', 'data-ref': `binbaz:${r.id}`, 'data-kind': 'excerpt', 'data-start': r.start, 'data-end': r.end, text: r.text }),
    rich(excerptId({ src: 'binbaz', id: r.id, start: r.start, end: r.end })),
    h('p', { class: 'src' }, h('span', { text: t.rulingSrc(r.title) }), h('a', { href: r.url, target: '_blank', rel: 'noopener', text: t.openPage })))
}
function rulingBlock(st) {
  const t = T[state.lang]
  if (!st.rulings.length && !st.khilafs.length) return []
  const kids = [h('h2', { text: t.rulingH })]
  kids.push(...st.rulings.map(rulingQuote))
  // each disputed matter (rule 11): the fixed sentence, the texts as they are, no choice between them, and the referral
  for (const k of st.khilafs)
    kids.push(h('div', { class: 'khilaf', role: 'note' },
      h('p', { class: 'badge', text: t.disputedBadge }),
      h('p', { class: 'topic', text: k.topic[state.lang] }),
      h('p', { class: 'fixed', text: t.disputedText }),
      // the views as their scholars said them, where data/disputed-views.json has the box (../views.js)
      viewsBlock(h, state.lang, viewsFor(k.topic.ar), k.texts.filter((x) => x.src === 'binbaz').map((x) => x.text), TR, rich),
      ...k.texts.filter((x) => x.src !== 'binbaz').map((x) => evidenceBlock(x)),
      ...k.texts.filter((x) => x.src === 'binbaz').map(rulingQuote),
      h('p', { class: 'ui', text: t.referralBody }),
      h('p', {}, h('a', { class: 'btn referral', href: 'https://www.alifta.gov.sa', target: '_blank', rel: 'noopener', text: t.referralButton }))))
  return kids
}
// the app's own screens by their routes: they open inside the app; a link to another lesson only once it is in the app
function linksBlock(st) {
  const links = st.links.filter((l) => opts.hasRoute(l.href))
  return links.length ? h('div', { class: 'links' }, links.map((l) => h('a', { class: 'btn app-link', href: l.href, 'data-route': l.href, onclick: (e) => { e.preventDefault(); opts.navigate(l.href) }, text: l[state.lang] }))) : null
}

function sayBlock(st) {
  const t = T[state.lang]
  const say = st.say
  if (!say) return []
  const rl = state.lang === 'en' ? rlHadith(say.id) : FALLBACK
  const meaning = rl !== FALLBACK ? rl : state.lang === 'en'
    ? h('div', { class: 'meaning' }, h('p', { class: 'label', text: t.meaningHadith }), say.en ? hadithText(say.id, 'en', 'hadeeth', 'excerpt', say.en, 'p', 'en-text') : h('p', { class: 'none', text: t.noEn }),
      say.en && okText(TX.slice(say.en)) ? listen({ kind: 'speak', text: okText(TX.slice(say.en)), lang: 'en', role: 'hadith-translation', guard: { quotes: [okText(TX.hadith(say.id, 'ar', 'hadeeth')) || ''] } }) : null)
    : TX.hadith(say.id, 'ar', 'explanation').s === 'none' ? null : h('details', { class: 'full meaning' }, h('summary', { text: t.meaningHadith }), hadithText(say.id, 'ar', 'explanation', 'full', null, 'p', 'ui'))
  return [h('h2', { text: t.sayH }), h('div', { class: 'say-box' }, say.speaker ? h('p', { class: 'part-label speaker', text: say.speaker[state.lang] }) : null, hadithText(say.id, 'ar', 'hadeeth', 'excerpt', say.ar, 'p', 'ar dhikr'), meaning), sourceLine(say.id), fullText(say.id)]
}

function lessonMap() {
  const t = T[state.lang]
  return [h('h2', { text: t.mapH }), h('ol', { class: 'map' }, STEPS.map((s) => {
    // hadith numbers, and the ayah by its sura and number
    const ids = [...new Set([...s.how.filter((x) => x.src !== 'quran' && x.src !== 'binbaz').map((x) => x.id), ...(s.say?.id ? [s.say.id] : [])])]
    const qs = s.how.filter((x) => x.src === 'quran').map((x) => { const A = DATA.quran[x.id]; return state.lang === 'ar' ? `${A.sura_name} ${ar(A.aya)}` : quranRef(`${A.sura}:${A.aya}`) })
    const idText = [...ids.map((i) => (state.lang === 'ar' ? ar(i) : i)), ...qs].filter(Boolean).join(apart())
    return h('li', {}, h('span', { class: 'n', text: state.lang === 'ar' ? ar(s.n + 1) : String(s.n + 1) }),
      h('span', {}, h('button', { type: 'button', onclick: () => go(s.n), text: s.title[state.lang] }), h('br'), h('span', { class: 'ids', text: idText })))
  }))]
}

// ---- render ----
let companion = null, lastPose = 'ready'
let drawnStep = null // B14: the step the card was last drawn for
// true while a step's card is built away from the page (lessonCards)
let offscreen = false
let gl = hasWebGL()
// the canvas lives outside the re-rendered tree so the 3D scene is made once
const canvasHost = h('div', { class: 'stage-canvas' }, h('canvas', { role: 'img' }))
const app = h('div', { class: 'wrap' })
// a swipe turns the steps both ways, as «السابق» and «التالي» do (add-on 0072-add54)
const unswipe = attachSwipe(app, (k) => {
  go(state.step + k)
}, () => T[state.lang].dir === 'rtl')
root.replaceChildren(app)
// the step bar's layout on a narrow screen or a large text size (../stepper-fit.js)
const stepper = watchStepper(app)

// one step's card: its title, its four fields and its links
function stepCard(st) {
  const t = T[state.lang]
  RV?.resetStep() // each hadith's translation once in the step
  return h('article', { class: 'card', 'aria-live': 'polite' },
    h('p', { class: 'kicker', text: `${t.kicker[st.kicker]} · ${t.count(state.step)}` }),
    h('h1', { text: st.title[state.lang] }),
    state.step === 0 ? h('p', { class: 'intro-text', text: t.intro }) : null,
    h('h2', { text: t.doH }),
    h('p', { class: 'do-text', text: st.do[state.lang] }),
    // «ماذا تفعل» heard in the device's voice, in the lesson's language (add-on 0072-add14 §2)
    listen({ kind: 'speak', text: st.do[state.lang], lang: state.lang, role: 'step' }),
    ...sayBlock(st),
    h('h2', { text: t.howH }),
    ...st.how.map(evidenceBlock),
    ...rulingBlock(st),
    linksBlock(st),
    state.step === 0 ? lessonMap() : null)
}

function render() {
  const t = T[state.lang]
  const st = STEPS[state.step]
  const asked = need([st])
  if (asked) {
    const at = state.step
    asked.then(() => {
      if (destroyed || state.step !== at) return
      render()
    })
  }
  root.lang = state.lang
  root.dir = t.dir

  // The companion's picture named in the reader's language (it was «رفيق الدرس» in every language: B8 of 1.3).
  canvasHost.querySelector('canvas').setAttribute('aria-label', t.canvasAria(st.title[state.lang]))
  const stage = h('section', { class: gl ? 'stage' : 'stage no-gl', 'aria-label': t.canvasAria(st.title[state.lang]) },
    canvasHost,
    h('span', { class: 'cap', text: t.kicker[st.kicker] }),
    h('div', { class: 'replay' }, h('button', { type: 'button', 'aria-label': t.replay, title: t.replay, onclick: () => companion && companion.replay(STEPS[Math.max(0, state.step - 1)].pose, st.pose) }, h('span', {}, svg(ICON.replay)))),
    h('span', { class: 'noface', text: t.noface }))

  const dots = h('div', { class: 'dots', 'aria-hidden': 'true' }, STEPS.map((s) => h('i', { class: s.n === state.step ? 'on' : s.n < state.step ? 'done' : '' })))
  const nav = h('nav', { class: 'stepper', 'aria-label': t.count(state.step) },
    h('button', { class: 'btn', type: 'button', disabled: state.step === 0, onclick: () => go(state.step - 1) }, svg(t.dir === 'rtl' ? ICON.right : ICON.left), h('span', { text: t.prev })),
    h('div', { class: 'progress' }, h('span', { class: 'count', text: t.count(state.step) }), dots),
    h('button', { class: 'btn primary', type: 'button', disabled: state.step === N - 1, onclick: () => go(state.step + 1) }, h('span', { text: t.next }), svg(t.dir === 'rtl' ? ICON.left : ICON.right)))

  const card = stepCard(st)
  // B14 (motion-premium.md): the card slides in the way the step went, with the figure's move; not when its texts come
  if (PREM) {
    if (drawnStep !== null && drawnStep !== state.step) card.classList.add('lp-in', ...(state.step < drawnStep ? ['lp-back'] : []))
    drawnStep = state.step
  }
  // «اصنع كروت» (add-on 0072-add30 §1): the app draws its buttons in this element at the step's foot
  if (opts.cards) card.append(opts.cards({ kind: 'step', step: state.step, count: N }))

  const note = TR || opts.chrome ? h('p', { class: 'content-note', text: TR ? TR.note : opts.chrome.contentNote }) : null
  const main = h('div', { class: 'lesson' }, note, stage, nav, card)
  app.replaceChildren(main, footer())
  stepper.fit()

  if (!companion) {
    if (!gl) {
      root.dataset.ready = '1'
      return
    }
    if (!loading) loading = makeCompanion(canvasHost.querySelector('canvas')).then((c) => {
      if (destroyed) return c.dispose()
      companion = c
      companion.setPose(STEPS[state.step].pose, { instant: true })
      lastPose = STEPS[state.step].pose
      render()
    }).catch(() => {
      // no figure on this device: the steps keep their texts, and nothing alarming is said (add-on 0072 item 3)
      gl = false
      if (!destroyed) render()
    })
    return
  }
  companion.setTheme(state.theme)
  if (lastPose !== st.pose) companion.setPose(st.pose)
  lastPose = st.pose
  root.dataset.ready = '1'
}

let loading = null
async function makeCompanion(canvas) {
  // in «حبر» the board's man, in ihram, in the painted court without its rug (../ink-scene.js, given by that style's page alone)
  if (PREM?.ink) return createCompanion(canvas, { theme: state.theme, still, reducedMotion: () => reducedMQ.matches, rug: false, ihram: true, painted: PREM.ink('hajj', () => canvas.closest('.stage')) })
  return createCompanion(canvas, { theme: state.theme, still, reducedMotion: () => reducedMQ.matches, rug: false, ihram: true, ...(PREM ? { quality: true } : {}) })
}

function go(i) {
  if (i < 0 || i >= N) return
  state.step = i
  sync()
  render()
  opts.scrollTop()
}
function sync() {
  // the step in the address, so a reload keeps it; the app's own history entry (its «back») is kept
  const p = new URLSearchParams(location.search)
  p.set('step', String(state.step + 1))
  try { history.replaceState(history.state, '', location.pathname + '?' + p.toString()) } catch { /* ignore */ }
}

// ---- footer: the sources, and the tools with their licences ----
function footer() {
  const L = state.lang
  const sec = (id, title, ...kids) => h('section', { id }, h('h2', { text: title }), ...kids)
  const srcs = sec('sources', L === 'ar' ? 'المصادر' : 'Sources', h('ul', {},
    h('li', { text: L === 'ar' ? 'القرآن الكريم والتفسير الميسر وترجمة Sahih International: المصحف الإلكتروني بجامعة الملك سعود (quran.ksu.edu.sa)، كما في بياناتنا.' : 'The Quran, al-Muyassar and the Sahih International translation: quran.ksu.edu.sa, as in our data.' }),
    h('li', { text: L === 'ar' ? 'الأحاديث ودرجاتها ومخرّجوها وشرحها: موسوعة الأحاديث النبوية المترجمة (hadeethenc.com)، العربية v1.7.0 والإنجليزية v1.25.0، بلا تعديل.' : 'The hadith, their grades, attributions and explanation: HadeethEnc (hadeethenc.com), Arabic v1.7.0 and English v1.25.0, unmodified.' }),
    h('li', { text: L === 'ar' ? 'الأحكام في خانة «الحكم»: من صفحات فتاوى ابن باز على binbaz.org.sa، بنصها ورابطها، قُرئت للقراءة فقط.' : 'The rulings under «Its ruling»: from Ibn Baz’s fatwa pages on binbaz.org.sa, in their words and with their links, read only.' })))
  const tools = sec('tools', L === 'ar' ? 'الأدوات ورخصها' : 'Tools and their licences',
    h('p', { text: L === 'ar' ? 'الرفيق مرسوم كله بالكود في three.js، ورأسه أملس بلا ملامح وجه. وفي هذا الدرس هو في هيئة المحرم: رأسه مكشوف بلا طاقية، وساعداه مكشوفان، ولا سجادة تحته. ونص كل رخصة أدناه منسوخ من ملف الرخصة الذي جاء مع الأداة نفسها.' : 'The companion is drawn entirely in code with three.js, with a smooth head and no facial features. In this lesson it is in ihram: its head uncovered, with no cap, its forearms bare, and no rug under it. Each licence below is copied from the licence file that came with the tool itself.' }),
    ...(DATA.licenses || []).map((l) => h('details', { class: 'full' }, h('summary', { text: `${l.name} ${l.version} · ${l.license} · ${L === 'ar' ? l.use.ar : l.use.en}` }),
      h('p', { class: 'src' }, h('a', { href: l.repo, target: '_blank', rel: 'noopener', text: l.repo })),
      h('pre', { text: l.text }))))
  return h('footer', {}, srcs, tools)
}

const onReduced = () => companion && companion.setPose(STEPS[state.step].pose, { instant: true })
reducedMQ.addEventListener?.('change', onReduced)
let destroyed = false
render()
return {
  // «اصنع كروت للدرس كله» (add-on 0072-add30 §1): every step's card, each built as the page builds it once its texts
  // have come, away from the page (nothing on the page changes), in the lesson's order
  async lessonCards() {
    const out = []
    for (let i = 0; i < N; i++) {
      const st = STEPS[i]
      const asked = need([st])
      if (asked) await asked
      if (destroyed) return out
      const was = state.step
      offscreen = true
      state.step = i
      try {
        out.push(stepCard(st))
      } finally {
        offscreen = false
        state.step = was
      }
    }
    return out
  },
  destroy() {
    destroyed = true
    unswipe()
    stepper.stop()
    reducedMQ.removeEventListener?.('change', onReduced)
    if (companion) companion.dispose()
    companion = null
    root.replaceChildren()
  },
}
}
