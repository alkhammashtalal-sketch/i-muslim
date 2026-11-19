// Add-on 0072-add177 §3د, tier 2: the Beautiful Names' explanation from IslamHouse books translated by people, shown in
// the reader's language as the book gives it, with its translator, source and link (IslamHouse's written reuse terms in
// .claude/skills/sources-terms: the text unchanged, the source named with author, translator or publisher, the
// version kept). Each book is read from its own file (DOC or DOCX, as macOS textutil writes its text; nothing OCR'd),
// fetched from IslamHouse's API into data/raw/staging-1.3/islamhouse-names/<lang>-<item>/ (outside git, with the
// item's JSON), split at the book's own headings, and each heading matched by hand to the card(s) of
// data/names-daily.json it explains (SECTIONS below: the book's heading, then the cards). A section is linked to a
// card only when the card itself quotes the same scholar's explanation (al-Saʿdi: «تفسير أسماء الله الحسنى»,
// shamela.ws book 10090, or his tafsir on quran.ksu.edu.sa), the book being his words translated; anything else is
// left out and listed in `unmatched`, with why.
//   In a section, a paragraph that quotes the Quran in Arabic (﴿…﴾ [سورة: آية]) is kept as the ayah's reference only,
// `{ ayah: "quran:s:a" }`, and the app shows that ayah from our own Mushaf text (CLAUDE.md §3.4: the Quran's text is
// shown from our data by its number); any other paragraph wholly in Arabic is kept as `{ arabic: true }` with no text
// and listed (`arabicParas`); the book's own words in its language are kept letter for letter.
//
//   node scripts/names/books-build.mjs            writes data/processed/names-books/<lang>-<item>.json (the full match,
//                                                 outside git: CLAUDE.md §7, no source's whole text in the repository),
//                                                 data/processed/names-books/web/<lang>.json (what the app reads, each
//                                                 section once) and data/samples/names-books/<lang>-<item>.json (20
//                                                 cards, in git, for the tests)
//   node scripts/names/books-build.mjs --check    exits 1 when a file is not what the staged book gives (skipped, with
//                                                 a note, where the staged book is absent)
// Checked by worker/test/names-books-0072-add177.test.ts.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
const STAGE = P('data/raw/staging-1.3/islamhouse-names')
export const BOOKS_DIR = 'data/processed/names-books'
export const SAMPLE_DIR = 'data/samples/names-books'
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
const bnNum = (s) => Number([...s].map((c) => (BN_DIGITS.includes(c) ? BN_DIGITS.indexOf(c) : c)).join(''))

/** The books. `heading(line, i)` returns the book's section key for a heading line (or null); `sections` maps each
 *  key the book has to the cards it explains ([] for a name with no card: a name the book counts that the app's 99 do
 *  not, or a cross-reference to another section). */
export const BOOKS = [
  {
    lang: 'bn',
    item: 2830219,
    file: 'bn-tafser-asmaa-allah-alhosna.docx',
    title: 'আল্লাহর সুন্দর নামসমূহের ব্যাখ্যা',
    // The Arabic original, as the book's own title page writes it.
    original: 'تفسير أسماء الله الحسنى للشيخ عبد الرحمن السعدي، جمع ودراسة وإعداد: د. عبيد بن علي العبيد',
    // The body starts after the table of contents and the introduction (its first section «১- আল-ইলাহ» at line 405).
    from: 400,
    to: 1084,
    heading: (l) => {
      const m = l.replace(/^‏/, '').trim().match(/^([০-৯]+(?:\s*-\s*[০-৯]+)?)\s*-\s*\S/)
      return m && l.length < 300 ? String(bnNum(m[1].split('-')[0].trim())) : null
    },
    sections: {
      1: [14], 2: [10], 3: [11, 76], 4: [12, 49], 5: [15, 16, 17, 18], 6: [], 7: [19, 33, 68], 8: [91], 9: [], 10: [], 11: [20, 81, 60], 12: [21], 13: [22],
      14: [], 15: [7], 16: [], 17: [82], 18: [83], 19: [24], 20: [2, 23], 21: [25], 22: [84], 23: [27], 24: [28], 25: [29], 26: [30, 31], 27: [85], 28: [], 29: [],
      30: [32, 48], 31: [], 32: [35], 33: [], 34: [86], 35: [], 36: [36, 37], 37: [38], 38: [], 39: [87], 40: [39, 43], 41: [96], 43: [40, 55], 44: [41], 45: [42, 6],
      47: [], 48: [], 49: [1], 50: [], 52: [], 53: [], 54: [45, 57, 64], 55: [46, 59], 56: [47, 8, 50], 57: [], 58: [], 59: [8, 50], 61: [51], 63: [52], 64: [],
      65: [], 66: [9], 67: [], 68: [56], 69: [58], 70: [], 71: [], 72: [], 73: [59], 74: [60], 75: [3], 76: [71], 77: [93, 99], 78: [], 79: [63], 80: [], 81: [65],
      82: [66], 83: [67], 84: [], 85: [], 86: [], 87: [], 88: [], 89: [], 90: [], 91: [92], 92: [70], 93: [], 94: [74], 95: [], 96: [61], 97: [], 98: [], 99: [],
      100: [], 101: [78], 102: [79], 103: [5], 104: [81],
    },
  },
  {
    lang: 'es',
    item: 51273,
    file: 'es_tafseer_names_of_Allah.doc',
    title: 'La explicación de los bellos y perfectos nombres de Alá',
    original: 'تفسير الأسماء الحسنى، من «تيسير الكريم الرحمن» للشيخ عبد الرحمن بن ناصر السعدي',
    from: 52,
    to: 516,
    // A heading: a name as the book transliterates it, then its meaning in brackets (or «Alá» alone); never a quoted
    // ayah, which ends with its (sura:ayah).
    heading: (l) => {
      const t = l.trim()
      if (t === 'Alá') return 'Alá'
      if (!/^(Al|Ar|As|At|Ash|Adh|An|Az|Dhul|Yaami|Badi)[-‘’ \w]/.test(t) || !/\(/.test(t) || /\(\d+:\d+\)\s*$/.test(t) || /^[“"]/.test(t) || t.length > 320) return null
      // the names before the first bracket are a few words; a sentence that names a name in brackets is not a heading
      if (t.indexOf('(') > 40) return null
      return t.replace(/\s*\(.*$/, '')
    },
    sections: {
      'Ar-Rább': [86], 'Alá': [10], 'Al-Málik': [71], 'Al-Wáhid, al-Áhad': [76, 11], 'As-Sámad': [1], 'Al-‘Alím': [48, 32], 'Al-Hakím': [27],
      'Ar-Rahmán': [36, 37, 20, 60, 83, 35, 81], 'As-Sami’': [41], 'Al-Basír': [21], 'Al-Hamíd': [29], 'Al-Mayíd': [66, 59, 46], 'Al-‘Afuw': [47, 8, 50],
      'At-Taw-wáab': [22], 'Al-Qud-dús': [55, 40], 'Al-‘Alíi': [49, 12], 'Al-Azíz': [45], 'Al-Qawí': [57, 64], 'Al-Yab-báar': [7], 'Al-Mutakáb-bir': [63],
      'Al-Jaaliq': [33, 19, 68], 'Al-Mú’min': [61], 'Al-Muháimin': [74], 'Al-Qadir': [53, 56], 'Al-Latíf': [3], 'Al-Hasíb': [24], 'Ar-Raqíb': [39],
      'Al-Hafídh': [2], 'Al-Muhít': [67], 'Al-Qah-háar': [58, 54], 'Al-Muqit': [70], 'Al-Wakil': [5], 'Dhul Yalaali wal Ikrám': [], 'Al-Wudud': [79],
      'Al-Fat-táh': [52], 'Ar-Raz-záq': [38], 'Al-Hákam': [84], 'Yaami’un Nás': [], 'Al-Háiy': [30, 31], 'An-Nur': [], 'Badi’us Samáawaati wal Ard': [],
      'Al-Qaabid': [91], 'Al-Mu’ti': [93, 99], 'Ash-Shahid': [43], 'Al-Mubdi’': [], 'Al-Fa’aal-ul-Limaa iuríd': [], 'Al-Ghaní': [51], 'Al-Halím': [28],
      'Ash-Shaakir': [42, 6], 'Al-Qaríb': [9, 65], 'Al-Kaafí': [], 'Al-Áwwal': [15, 16, 17, 18], 'Al-Wáasi’': [78], 'Al-Haadi': [], 'Al-Háqq': [25],
    },
  },
]

const AR = /[؀-ۿ]/
const LETTER = /\p{L}/u
/** Wholly Arabic: every letter of the paragraph is Arabic. */
const arabicOnly = (t) => [...t].filter((c) => LETTER.test(c)).every((c) => AR.test(c))
/** The 114 suras' names as the Mushaf heads them, in order: a book's «[الرحمن: ٢٩]» read as sura 55. */
const SURAS = [
  'الفاتحة', 'البقرة', 'آل عمران', 'النساء', 'المائدة', 'الأنعام', 'الأعراف', 'الأنفال', 'التوبة', 'يونس', 'هود', 'يوسف', 'الرعد', 'إبراهيم', 'الحجر', 'النحل', 'الإسراء', 'الكهف', 'مريم', 'طه', 'الأنبياء', 'الحج', 'المؤمنون', 'النور', 'الفرقان', 'الشعراء', 'النمل', 'القصص', 'العنكبوت', 'الروم', 'لقمان', 'السجدة', 'الأحزاب', 'سبأ', 'فاطر', 'يس', 'الصافات', 'ص', 'الزمر', 'غافر', 'فصلت', 'الشورى', 'الزخرف', 'الدخان', 'الجاثية', 'الأحقاف', 'محمد', 'الفتح', 'الحجرات', 'ق', 'الذاريات', 'الطور', 'النجم', 'القمر', 'الرحمن', 'الواقعة', 'الحديد', 'المجادلة', 'الحشر', 'الممتحنة', 'الصف', 'الجمعة', 'المنافقون', 'التغابن', 'الطلاق', 'التحريم', 'الملك', 'القلم', 'الحاقة', 'المعارج', 'نوح', 'الجن', 'المزمل', 'المدثر', 'القيامة', 'الإنسان', 'المرسلات', 'النبأ', 'النازعات', 'عبس', 'التكوير', 'الانفطار', 'المطففين', 'الانشقاق', 'البروج', 'الطارق', 'الأعلى', 'الغاشية', 'الفجر', 'البلد', 'الشمس', 'الليل', 'الضحى', 'الشرح', 'التين', 'العلق', 'القدر', 'البينة', 'الزلزلة', 'العاديات', 'القارعة', 'التكاثر', 'العصر', 'الهمزة', 'الفيل', 'قريش', 'الماعون', 'الكوثر', 'الكافرون', 'النصر', 'المسد', 'الإخلاص', 'الفلق', 'الناس',
]
/** Folded for matching: no marks, the hamza seats and alif forms as bare alif, ta marbuta as ha, alif maqsura as ya. */
const foldAr = (s) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^سوره?\s*/, '').trim()

/** A paragraph as the app keeps it: the book's words, or an ayah's reference in place of its Arabic. */
function para(t, suraNo) {
  const s = t.replace(/^‏/, '').trim()
  if (!s) return null
  if (arabicOnly(s) && /﴿/.test(s)) {
    const m = s.match(/\[\s*([^\]:]+?)\s*:\s*([٠-٩0-9]+)/)
    const no = m ? suraNo(m[1]) : null
    const aya = m ? Number([...m[2]].map((c) => ('٠١٢٣٤٥٦٧٨٩'.includes(c) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(c) : c)).join('')) : null
    return no && aya ? { ayah: `quran:${no}:${aya}` } : { arabic: true }
  }
  if (arabicOnly(s)) return { arabic: true }
  return { t: s }
}

/** The cards' basis: each card's quotes of al-Saʿdi (book 10090 on shamela.ws, or his tafsir on quran.ksu.edu.sa). */
function saadiBasis() {
  const quoted = readJson(P('data/names-quoted.json')).entries
  const out = {}
  for (const [n, e] of Object.entries(quoted)) {
    const urls = new Set()
    for (const part of ['meaning', 'easy', 'deep']) for (const it of e[part] ?? []) for (const q of it.quotes ?? []) if (/shamela\.ws\/book\/10090\/|tafseer\/saadi\//.test(q.url)) urls.add(q.url)
    out[n] = [...urls]
  }
  return out
}

export function buildBook(b) {
  const dir = path.join(STAGE, `${b.lang}-${b.item}`)
  const src = path.join(dir, b.file)
  const txt = path.join(dir, `${b.file}.txt`)
  if (!fs.existsSync(src) || !fs.existsSync(txt)) return null
  const item = readJson(path.join(dir, 'item.json'))
  const by = (kind) => (item.prepared_by ?? []).filter((p) => p.kind === kind).map((p) => p.title).filter(Boolean)
  const att = (item.attachments ?? []).find((a) => a.url?.endsWith(b.file)) ?? {}
  const suraIdx = new Map(SURAS.map((s, i) => [foldAr(s), i + 1]))
  const suraNo = (name) => suraIdx.get(foldAr(name)) ?? null
  const lines = fs.readFileSync(txt, 'utf8').split('\n')
  const secs = []
  for (let i = b.from; i < Math.min(b.to, lines.length); i++) {
    const k = b.heading(lines[i], i)
    if (k != null) secs.push({ key: k, heading: lines[i].replace(/^‏/, '').trim(), line: i + 1, paras: [] })
    else if (secs.length) {
      const p = para(lines[i], suraNo)
      if (p) secs[secs.length - 1].paras.push(p)
    }
  }
  const basis = saadiBasis()
  const entries = {}
  const unmatched = []
  const arabicParas = []
  const seen = new Set()
  for (const s of secs) {
    if (seen.has(s.key)) continue
    seen.add(s.key)
    const cards = b.sections[s.key]
    if (cards === undefined) {
      unmatched.push({ section: s.key, heading: s.heading, why: 'a heading the matching table does not know' })
      continue
    }
    if (!cards.length) {
      unmatched.push({ section: s.key, heading: s.heading, why: 'no card of the app’s 99 (another name, or a cross-reference to another section)' })
      continue
    }
    if (!s.paras.some((p) => p.t)) {
      unmatched.push({ section: s.key, heading: s.heading, why: 'no text of its own (the heading alone)' })
      continue
    }
    s.paras.forEach((p, j) => p.arabic && arabicParas.push({ section: s.key, para: j }))
    for (const n of cards) {
      if (!basis[String(n)]?.length) {
        unmatched.push({ section: s.key, heading: s.heading, card: n, why: 'the card quotes no word of al-Saʿdi to match it against' })
        continue
      }
      ;(entries[n] ??= []).push({ section: s.key, heading: s.heading, paras: s.paras, basis: basis[String(n)] })
    }
  }
  for (const k of Object.keys(b.sections)) if (!seen.has(k)) unmatched.push({ section: k, why: 'in the matching table, not found as a heading in the book' })
  return {
    about: `IslamHouse item ${b.item} (${b.lang}), the Beautiful Names' explanation translated by people (add-on 0072-add177 §3د, tier 2), built by scripts/names/books-build.mjs from the book's own ${path.extname(b.file).slice(1).toUpperCase()} file. \`entries\`: card n → the book's sections that explain it, each section's paragraphs letter for letter (\`t\`), an ayah the book quotes in Arabic as its reference only (\`ayah\`, shown from our Mushaf text), another paragraph wholly in Arabic as \`arabic\` with no text; \`basis\` the card's own quotes of al-Saʿdi that the section is his words for. Shown as it is, with the book, its author and translator and its link; never edited, never machine-translated.`,
    book: {
      item: b.item,
      lang: b.lang,
      title: item.title ?? b.title,
      original: b.original,
      author: by('author'),
      translator: by('translator'),
      publisher: by('publisher'),
      url: `https://islamhouse.com/${b.lang}/books/${b.item}/`,
      file: att.url ?? b.file,
      sha256: crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex'),
      licence: "IslamHouse's written reuse terms (sources-terms): republishing and app use without prior permission, the text unchanged, the source named with its author, translator or publisher, the version kept and updated",
    },
    cards: Object.keys(entries).map(Number).sort((a, c) => a - c),
    entries,
    unmatched,
    arabicParas,
  }
}

/** The sample in git: the book's record with its first 20 cards (CLAUDE.md §7: samples up to 20 items a source). */
export const sampleOf = (built) => ({ ...built, sample: 'the first 20 cards of data/processed/names-books (scripts/names/books-build.mjs)', cards: built.cards.slice(0, 20), entries: Object.fromEntries(built.cards.slice(0, 20).map((n) => [n, built.entries[n]])) })

/** What the app reads for a language: each book once, each section once (a section that explains several cards is
 *  not repeated), and per card the sections that explain it. */
export function webOf(books) {
  const out = { books: [], sections: {}, cards: {} }
  books.forEach((built, bi) => {
    const { item, title, author, translator, publisher, url } = built.book
    out.books.push({ item, title, author, translator, publisher, url })
    for (const [n, list] of Object.entries(built.entries))
      for (const s of list) {
        const id = `${item}:${s.section}`
        out.sections[id] ??= { book: bi, heading: s.heading, paras: s.paras }
        ;(out.cards[n] ??= []).push(id)
      }
  })
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const check = process.argv.includes('--check')
  let stale = 0
  const text = (v) => JSON.stringify(v, null, 1) + '\n'
  const files = {}
  const byLang = {}
  for (const b of BOOKS) {
    const built = buildBook(b)
    if (!built) {
      console.log(`${b.lang}-${b.item}: the staged book is absent (data/raw/staging-1.3/islamhouse-names), skipped`)
      continue
    }
    files[path.join(BOOKS_DIR, `${b.lang}-${b.item}.json`)] = built
    files[path.join(SAMPLE_DIR, `${b.lang}-${b.item}.json`)] = sampleOf(built)
    ;(byLang[b.lang] ??= []).push(built)
    console.log(`${b.lang}-${b.item}: ${built.cards.length} cards matched, ${built.unmatched.length} unmatched, ${built.arabicParas.length} Arabic paragraphs kept without their text`)
  }
  for (const [lang, books] of Object.entries(byLang)) files[path.join(BOOKS_DIR, 'web', `${lang}.json`)] = webOf(books)
  for (const [f, v] of Object.entries(files)) {
    if (check) {
      const same = fs.existsSync(P(f)) && fs.readFileSync(P(f), 'utf8') === text(v)
      if (!same) (stale++, console.log(`stale: ${f}`))
    } else {
      fs.mkdirSync(path.dirname(P(f)), { recursive: true })
      fs.writeFileSync(P(f), text(v))
    }
  }
  if (check) console.log(stale ? `names-books: ${stale} stale file(s); run node scripts/names/books-build.mjs` : 'names-books: up to date')
  if (stale) process.exit(1)
}
