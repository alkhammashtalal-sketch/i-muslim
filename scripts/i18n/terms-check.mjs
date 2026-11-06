// The Sharia review's terms check (add-on 0072-add155 §5): every interface string of a language beside its Arabic,
// against the terms that can turn a belief in translation (scripts/i18n/terms.json): «الله», «صلِّ على النبي ﷺ»,
// «دعاء» (not صلاة), «ولي» (not «saint»), «عبادة» (not love), and Allah's attributes (no ta'wil, no likening), plus
// Allah's names written as bare proper names.
//
//   node scripts/i18n/terms-check.mjs --inventory <inv.json> [--out <findings.json>]
//       an inventory of scripts/i18n/inventory.mjs (langs-152a/b): { lang, strings: [{ id, ar, en, text }] }
//   node scripts/i18n/terms-check.mjs --pack <web/src/i18n/packs/xx.json> --source <pack-source.json> --lang xx [--out …]
//       a later language's pack (langs-w1) joined with scripts/i18n/pack-source.ts's rows ({ table, key, ar, en })
//
// Prints a summary and writes the findings: [{ lang, id, rule, word, ar, text }]. A finding is a string for the
// language's reviewer to read, not a verdict. Pure functions are exported for worker/test/terms-check-0072-add155.test.ts.
import fs from 'node:fs'
import path from 'node:path'

export const TERMS = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'terms.json'), 'utf8'))
const NAMES_FILE = path.join(import.meta.dirname, '../../data/names.json')

/** Arabic with the marks, tatweel and the hamza forms set aside (the app's normalization for matching). */
export function normAr(s) {
  return String(s ?? '')
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
}

/** A rule's pattern with a Unicode word boundary in place of \b (JavaScript's \b knows only ASCII letters). */
const B = '(?:(?<![\\p{L}\\p{N}])(?=[\\p{L}\\p{N}])|(?<=[\\p{L}\\p{N}])(?![\\p{L}\\p{N}]))'
const cache = new Map()
export function rx(src) {
  if (!cache.has(src)) cache.set(src, new RegExp(src.replace(/\\b/g, B), 'iu'))
  return cache.get(src)
}

// The Arabic that carries each term (normalized). «الله» outside the formulas whose translation does not spell it
// (ﷺ «صلى الله عليه وسلم», the names «عبد الله»/«عبيد الله», «رضي الله عنه»).
const AR = {
  allah: /(^|[^\u0621-\u064A])(و|ف|ب|ت)?ا?لله(م)?([^\u0621-\u064A]|$)/,
  formulas: /صلي الله عليه وسلم|رضي الله عن(ه|ها|هما|هم)|عبد ?الله|عبيد ?الله|رحمه الله|جزاك الله|بارك الله|ما شاء الله|ان شاء الله|سبحان الله|الحمد لله|لا اله الا الله|الله اكبر|بسم الله/g,
  salawat: /(^|\s)(صل|صلوا|الصلاه|صلاه|الصلوات|صلوات|يصلي|يصلون)\s+(علي|عليه)(\s|$|[،.؟])|ﷺ/,
  salah: /(^|\s)(ال|و|ف|ب|لل)?(صلاه|صلوات|صلاتك|صلاتي|صلاتنا|الصلوات)/,
  dua: /(^|[\s«(])(ال|و|ف|ب|لل)?(دعاء|ادعيه|دعوات|ادع|ادعو|يدعو|تدعو|ندعو|دعاءك|دعاؤك|دعائك)([\s»).،:؟!]|$)/,
  wali: /(^|\s)(ال|و)?(ولي|اولياء|اولياءه|ولاه)([\s.،]|$)/,
  waliNot: /ولي الامر|ولي امر|وليها|ولي العهد/,
  ibada: /(^|\s)(ال|و|ف|ب|لل)?(عباده|عبادات|عبادته|عبادتك|اعبد|يعبد|نعبد|تعبد|يعبدون|ليعبدون)([\s.،؟]|$)/,
  attributes: /استوي|يد الله|يداه|يديه|وجه الله|وجهه|ينزل ربنا|نزول|علو الله|العلو|فوق عرشه|عين الله|اعيننا/,
}

let NAMES = null
/** Allah's names (data/names.json), normalized, for the check of a name written as a bare proper name. */
export function namesSet() {
  if (NAMES) return NAMES
  NAMES = new Set()
  try {
    const d = JSON.parse(fs.readFileSync(NAMES_FILE, 'utf8'))
    const list = Array.isArray(d) ? d : d.names ?? d.entries ?? []
    for (const n of list) {
      const a = typeof n === 'string' ? n : n.name ?? n.ar
      if (a) NAMES.add(normAr(a).trim())
    }
  } catch {
    // no names file: the names check is skipped
  }
  return NAMES
}
const BARE_NAME = /^(?:al|ar|as|ash|at|az|ad|an|adh|ath|aẓ|aṣ|aḍ|aṭ)[-‑ ’']?\p{Lu}[\p{L}’'-]*$/u

/** The findings of one string: [{ rule, word }]. `lang` a code of terms.json; `ar` its Arabic; `text` its translation. */
export function checkString(lang, ar, text) {
  const out = []
  if (!text || !ar || lang === 'ar') return out
  const a = normAr(ar)
  const hit = (rule, list) => {
    for (const src of list ?? []) {
      const m = String(text).match(rx(src))
      if (m) return out.push({ rule, word: m[0] })
    }
  }
  const allah = TERMS.allah[lang]
  if (allah) {
    const bare = a.replace(AR.formulas, ' ')
    if (AR.allah.test(bare)) hit('allah', allah.forbid)
  }
  if (AR.salawat.test(a) && !/صلي الله عليه وسلم/.test(a.replace(/ﷺ/g, ''))) hit('salawat', TERMS.salawat[lang])
  else if (/صلي الله عليه وسلم|ﷺ/.test(a) && /(^|\s)(صل|صلوا)\s+علي/.test(a)) hit('salawat', TERMS.salawat[lang])
  if (AR.dua.test(a) && !AR.salah.test(a)) hit('dua', TERMS.dua[lang])
  if (AR.wali.test(a) && !AR.waliNot.test(a)) hit('wali', TERMS.wali[lang])
  if (AR.ibada.test(a)) hit('ibada', TERMS.ibada[lang])
  if (AR.attributes.test(a)) hit('attributes', TERMS.attributes[lang])
  const t = String(text).trim()
  if (namesSet().has(a.trim()) && BARE_NAME.test(t)) out.push({ rule: 'name', word: t })
  return out
}

/** The findings of a list of { id, ar, text } of one language. */
export function checkStrings(lang, rows) {
  const out = []
  for (const r of rows) for (const f of checkString(lang, r.ar, r.text)) out.push({ lang, id: r.id, rule: f.rule, word: f.word, ar: r.ar, text: r.text })
  return out
}

/** A later language's pack as rows: each table's key beside its Arabic (pack-source.ts), plural forms included. */
export function packRows(pack, source) {
  const ar = new Map(source.map((r) => [`${r.table}\u0000${r.key}`, r.ar]))
  const rows = []
  for (const [table, v] of Object.entries(pack)) {
    if (table.startsWith('_') || !v || typeof v !== 'object') continue
    for (const [key, text] of Object.entries(v)) {
      const base = key.replace(/\.(zero|one|two|few|many|other)$/, '')
      const a = ar.get(`${table}\u0000${key}`) ?? ar.get(`${table}\u0000${base}`)
      if (typeof text === 'string' && a) rows.push({ id: `${table}#${key}`, ar: a, text })
    }
  }
  return rows
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []))
  let lang, rows
  if (args.inventory) {
    const inv = JSON.parse(fs.readFileSync(args.inventory, 'utf8'))
    lang = args.lang ?? inv.lang
    rows = inv.strings.filter((s) => typeof s.text === 'string' && !s.missing).map((s) => ({ id: s.id, ar: s.ar, text: s.text }))
  } else if (args.pack && args.source && args.lang) {
    lang = args.lang
    rows = packRows(JSON.parse(fs.readFileSync(args.pack, 'utf8')), JSON.parse(fs.readFileSync(args.source, 'utf8')))
  } else {
    console.error('usage: terms-check.mjs --inventory <inv.json> | --pack <pack.json> --source <pack-source.json> --lang xx [--out file]')
    process.exit(1)
  }
  const found = checkStrings(lang, rows)
  if (args.out) fs.writeFileSync(args.out, JSON.stringify(found, null, 1))
  const by = {}
  for (const f of found) by[f.rule] = (by[f.rule] ?? 0) + 1
  console.log(`${lang}: ${rows.length} strings, ${found.length} findings ${JSON.stringify(by)}`)
}
