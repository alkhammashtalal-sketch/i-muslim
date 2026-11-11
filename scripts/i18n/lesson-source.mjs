// The lessons' own words in every language (add-on 0072-add157 §7): the list every language's translation of the
// wudu and prayer lessons is made from, web/src/lessons/tr/source.json.
//
//   node scripts/i18n/lesson-source.mjs [--check]
//
// Every English string of the lessons' pages that the app shows (found by scripts/i18n/inventory.mjs in the lesson
// files: lesson.js's T and PRAYER_T, template.js's WORDS, photos.js, the data files' { ar, en } texts), once each, with
// its Arabic, keyed by the first 8 hex digits of the SHA-1 of its English: an English line that changes gets a new key,
// so its old translation is no longer used and the gate (scripts/i18n/complete.ts) asks for the new one. The functions
// of T are written here as templates with named placeholders ({n}), as lesson.js fills them (web/src/lessons/tr.ts).
// Not listed: the review page's own words the app never shows (its header and theme buttons), and the hadith and ayah
// texts, which the lessons do not hold (they come from HadeethEnc and quran.ksu.edu.sa by id).
// --check: exits 1 when source.json is not what this script would write (the test runs it).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { inventory } from './inventory.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
export const SOURCE = path.join(ROOT, 'web/src/lessons/tr/source.json')
export const LESSON_FILE = /^web\/src\/lessons\/(wudu\/lesson\.js|prayer\/lesson\.js|hajj\/lesson\.js|hajj-data\.json|prayer\/template\.js|prayer\/prayers\.js|photos\.js|photos\.json|views\.js|wudu-data\.json|prayer-data\.json|prayer\/prayers-batch-1\.json|prayer\/prayers-texts\.json|prayer\/template-2\.js|prayer\/prayers-batch-2\.json|prayer\/prayers-2-texts\.json)#/
// the review page's header, language and theme buttons, review note and unused words: not in the app
const NOT_SHOWN = /#(T|PRAYER_T)\/(name|sub|dir|review|langBtn|langAria|themeDay|themeNight|themeAria|why)$/
export const keyOf = (en) => crypto.createHash('sha1').update(en).digest('hex').slice(0, 8)

// T's functions as templates (lesson.js fills them through web/src/lessons/tr.ts), and the words the pages write
// outside T («Quran 2:255»), and the line under a translated lesson.
export const TEMPLATES = [
  { en: 'Step {n} of {total}', ar: 'الخطوة {n} من {total}' },
  { en: 'HadeethEnc · version {v} · no. {id}', ar: 'موسوعة الأحاديث النبوية المترجمة · الإصدار {v} · رقم {id}' },
  { en: 'Al-Muyassar tafsir (Arabic) · {ref}', ar: 'التفسير الميسر · {ref}' },
  { en: 'Recited by {n} · mp3quran.net. The audio is requested only when you press.', ar: 'التلاوة بصوت {n} · موقع إم بي ثري قرآن. ولا يُطلب الصوت إلا عند الضغط.' },
  { en: 'The lesson companion in the posture: {t}', ar: 'رفيق الدرس في هيئة: {t}' },
  { en: 'Beginning with the right applies to the feet too: see «More than one view» in the step «{t}».', ar: 'البدء باليمنى في الرجلين أيضًا: صندوق «فيها أكثر من قول» في خطوة «{t}».' },
  { en: 'The heel, close up, in the step: {t}', ar: 'العقب عن قرب في خطوة: {t}' },
  { en: 'The feet, close up, in the posture: {t}', ar: 'القدمان عن قرب في هيئة: {t}' },
  { en: 'Ibn Baz’s fatwas · {title}', ar: 'فتاوى ابن باز · {title}' },
  { en: '{n} rakahs', ar: '{n} ركعات' },
  { en: 'The {name} prayer', ar: 'صلاة {name}' },
  { en: 'Rakah {i}', ar: 'الركعة {i}' },
  { en: 'Rakah {i} of {n}', ar: 'الركعة {i} من {n}' },
  { en: '{i} of {n}', ar: '{i} من {n}' },
  { en: 'Quran {ref}', ar: 'القرآن {ref}' },
  // the «more than one view» box's views (../views.js, add-on 0072-add157 §2): its source lines
  { en: 'Ibn Baz’s fatwas · fatwa {number} · {title}', ar: 'فتاوى ابن باز · الفتوى {number} · {title}' },
  { en: 'Ibn Uthaymeen’s site · {series} · {title}', ar: 'موقع ابن عثيمين · {series} · {title}' },
  {
    en: 'This lesson’s own words are a machine translation. Each hadith is shown in Arabic with the English translation HadeethEnc publishes.',
    ar: 'كلمات هذا الدرس ترجمة آلية. وكل حديث يظهر بالعربية مع الترجمة الإنجليزية التي تنشرها موسوعة الأحاديث.',
    note: true,
  },
]
export const NOTE_EN = TEMPLATES.find((t) => t.note).en

export function buildSource() {
  const inv = inventory('ar')
  const byEn = new Map()
  for (const e of inv.strings) {
    if (!LESSON_FILE.test(e.id) || NOT_SHOWN.test(e.id)) continue
    if (/~\d+$/.test(e.key)) continue // a function's pieces: the templates above
    if (typeof e.en !== 'string' || !/[A-Za-z]/.test(e.en)) continue
    const cur = byEn.get(e.en) ?? { k: keyOf(e.en), en: e.en, ar: e.ar ?? '', ids: [] }
    if (!cur.ar && e.ar) cur.ar = e.ar
    cur.ids.push(e.id)
    byEn.set(e.en, cur)
  }
  // who holds each view and who reports it, as data/disputed-views.json writes them in English (our own labels; the
  // views themselves stay Arabic, as their scholars said them)
  const views = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/disputed-views.json'), 'utf8'))
  for (const p of views.places)
    for (const v of p.views)
      for (const [en, ar] of [[v.by_en, v.by], [v.via_en, v.via]])
        if (en && !byEn.has(en)) byEn.set(en, { k: keyOf(en), en, ar, ids: ['data/disputed-views.json#by'] })
  for (const t of TEMPLATES) if (!byEn.has(t.en)) byEn.set(t.en, { k: keyOf(t.en), en: t.en, ar: t.ar, ids: ['template'] })
  const rows = [...byEn.values()].sort((a, b) => (a.ids[0] < b.ids[0] ? -1 : a.ids[0] > b.ids[0] ? 1 : a.k < b.k ? -1 : 1))
  const keys = new Set()
  for (const r of rows) {
    if (keys.has(r.k)) throw new Error(`two English lines share the key ${r.k}`)
    keys.add(r.k)
  }
  return { _about: 'scripts/i18n/lesson-source.mjs: every English line the lessons show, once, with its Arabic; each language’s translation is web/src/lessons/tr/<code>.json by these keys.', rows }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = JSON.stringify(buildSource(), null, 1) + '\n'
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(SOURCE) ? fs.readFileSync(SOURCE, 'utf8') : ''
    if (cur !== out) {
      console.error('web/src/lessons/tr/source.json is out of date: node scripts/i18n/lesson-source.mjs')
      process.exit(1)
    }
    console.log('lesson source up to date')
  } else {
    fs.mkdirSync(path.dirname(SOURCE), { recursive: true })
    fs.writeFileSync(SOURCE, out)
    const rows = JSON.parse(out).rows
    console.log(`${rows.length} lines, ${rows.reduce((a, r) => a + r.en.length, 0)} English characters → web/src/lessons/tr/source.json`)
  }
}
