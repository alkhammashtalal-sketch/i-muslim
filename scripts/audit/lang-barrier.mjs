// «تدقيق عائق اللغة» — the language-barrier audit (add-on 0072-add160 §أ and §د1; CLAUDE.md §1, the first rule).
//
//   node scripts/audit/lang-barrier.mjs [--out <file.json>] [--strict] [--write-baseline] [--no-ui] [--quiet]
//                                       [--store-root <dir>] [--baseline <file>]
//
// For each of the 32 languages of shared/langs.ts and each kind of content the app shows, it counts the texts a
// reader of that language meets, and how each reaches them:
//   human        the original (Arabic), or a human translation in the reader's language from a fixed source;
//   machine      our machine translation, marked «ترجمة آلية» (the interface, the lessons' own lines, store drafts);
//   englishOnly  Arabic with only an English meaning, in a language other than English (a barrier);
//   arabicOnly   Arabic alone, with no meaning in the reader's language (a barrier);
//   absent       a text the Arabic reader has and this reader is not shown at all (a gap, not a barrier on screen);
//   latinLeak    a text in a language not written in Latin letters with Latin letters left in it («PM», «AH»,
//                «Riyadh», a reciter's name), counted apart.
// A barrier is englishOnly + arabicOnly. The goal is zero (CLAUDE.md §1); the ratchet (--strict) fails when any
// barrier, absent or latinLeak count of a language and kind is above scripts/audit/lang-barrier-baseline.json, so the
// numbers only go down. The ayah's and the hadith's own text are never machine translated (CLAUDE.md §4): their
// barrier closes only by a human translation, or by a translated explanation beside them (`via` in the output).
//
// Read only, no network. What it reads (each kind is skipped, and said so, when its files are not there):
//   shared/langs.ts, data/served-langs.json, data/*.json (names, salaf, fasting, mawaqif, reminders, fatwas, tasbih),
//   web/src (lessons, adhkar categories, packs, native strings under web/ios and web/android, read only),
//   data/processed/hadith.jsonl + hadith_weak.jsonl + aqeedah.jsonl + fatwas.jsonl + tajweed-tuhfa.json,
//   data/raw/quranenc-mokhtasar (per-ayah coverage), scripts/i18n/hadith-langs.json, and, for the store pages, the
//   prepared listing files outside git (relay/w1/0072-store, out/store, out/release-1.2) under --store-root.
// The interface strings (`ui`) come from scripts/i18n/complete-cli.ts (vite-node from worker/node_modules) and the
// ten's inline texts from scripts/i18n/inventory.mjs; --no-ui skips both (the unit test does: the interface has its
// own gate, worker/test/langs-complete-0072-add157.test.ts).
// The model of each screen (what is shown, and in which language) is written beside each kind below, from the code
// it names. Dates and times are formatted by Node's ICU here, not the device's.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
// The Worker's own highlight rule (kept free of imports for Node's type stripping, as scripts/daily/adhkar-review.mjs
// reads it): a dhikr of the other categories shows its Hisn al-Muslim meaning only under its highlighted box.
import { highlightFor } from '../../worker/src/adhkar-rules.ts'
import { MEANING_EXCLUSIONS, meaningExcluded } from '../index/meaning-exclusions.mjs'
import { SCRIPT_OF } from '../names/pron.mjs'
import { isName } from '../ingest/reciter-name-rule.mjs'

export const ROOT = path.resolve(import.meta.dirname, '../..')
// PROCESSED_DIR=<dir> reads data/processed from another checkout (a worktree has none of its own).
const P = (...x) => (x[0] === 'data/processed' || String(x[0]).startsWith('data/processed/')) && process.env.PROCESSED_DIR
  ? path.join(path.resolve(process.env.PROCESSED_DIR), String(x[0]).slice('data/processed'.length), ...x.slice(1))
  : path.join(ROOT, ...x)
export const BASELINE = P('scripts/audit/lang-barrier-baseline.json')
const has = (f) => fs.existsSync(f)
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))

export const CLASSES = ['human', 'machine', 'englishOnly', 'arabicOnly', 'absent']
/** The counts the ratchet holds (never above the baseline). */
export const RATCHET = ['englishOnly', 'arabicOnly', 'absent', 'latinLeak']
export const KINDS = ['ayah', 'tafsir', 'hadith', 'adhkar', 'names', 'salaf', 'lessons', 'fasting', 'fatwas', 'ask', 'cards', 'widgets', 'notifications', 'siri', 'store', 'ui']

// What would close each gap, in the order of CLAUDE.md §1 (a ready human translation first, then our own «method 2»
// translation from the fixed Arabic, marked). `TALAL` where no source is known: «يحتاج قرار طلال».
const TALAL = 'يحتاج قرار طلال'
export const CLOSE = {
  'ayah.meaning': 'QuranEnc (ط) بلغة القارئ، أو (أ) للبنغالية والملايوية',
  'ayah.wbw': `QUL أو QuranWBW أو QF (add160 §أ7)؛ وما لا مصدر له: ${TALAL}`,
  'tafsir.mukhtasar': 'المختصر من QuranEnc؛ وإلا ترجمة معانٍ بحواشٍ تفسيرية بشرية من QuranEnc؛ وإلا الميسر بالطريقة 2 موسومًا (add160 §أ1)',
  'tafsir.footnotes': 'حواشي ترجمة QuranEnc المعروضة على الآية (أُنجز: tafsir-place.ts)؛ وما لا حاشية له: الميسر بالطريقة 2 موسومًا',
  'hadith.text': 'HadeethEnc (آخر إصدار)؛ ثم رياض الصالحين والأربعون النووية المترجمة (رواد، IslamHouse) بالرقم؛ وإلا يُفهم من شرحه المترجم بالطريقة 2 (والنص لا يُترجم آليًا)',
  'hadith.sharh': 'HadeethEnc؛ وإلا شرح HadeethEnc العربي بالطريقة 2 موسومًا',
  'hadith.benefits': 'HadeethEnc؛ وإلا فوائد HadeethEnc العربية بالطريقة 2 موسومة',
  'hadith.grade': 'HadeethEnc (الدرجة في صف اللغة)؛ وإلا قاموس الدرجات بالطريقة 2',
  'hadith.takhrij': 'HadeethEnc (التخريج في صف اللغة)؛ وإلا قاموس المخرّجين بالطريقة 2',
  'hadith.references': `أسماء الكتب بقاموس بالطريقة 2؛ ${TALAL} (ليست في add160)`,
  'hadith.words': 'غريب الحديث من HadeethEnc العربي بالطريقة 2 موسومًا',
  'adhkar.meaning': 'حصن المسلم المترجم (IslamHouse) ذكرًا ذكرًا؛ ثم HadeethEnc؛ وإلا الطريقة 2 (add160 §أ3)',
  'adhkar.grade': 'درجة صف HadeethEnc وتخريجه بلغة القارئ بجانب العربي حيث وُجد الصف (أُنجز: tr-source.ts)؛ وإلا قاموس الدرجات بالطريقة 2',
  'adhkar.mawaqif': 'حصن المسلم المترجم (IslamHouse)؛ ثم HadeethEnc؛ وإلا الطريقة 2',
  'adhkar.mawaqifSay': 'النطق المطبوع في حصن المسلم المترجم (IslamHouse) أو عنوان HadeethEnc بلغة القارئ، أو الإنجليزي للحروف اللاتينية (add264)؛ وإلا المحوّل القواعدي من نسخة مشكولة معتمدة (add266)',
  'adhkar.say': 'كما adhkar.mawaqifSay، تحت صناديق الصباح والمساء والكلمات المظللة (add266 §4)',
  'adhkar.tasbihSay': 'كما adhkar.mawaqifSay، تحت كلمات المسبحة وخطواتها (add266 §4)',
  'adhkar.quranSay': 'النطق اللاتيني من Quran Foundation (ك)؛ وإلا المحوّل القواعدي على نص المصحف المشكول (add266 §2ب)',
  'adhkar.mawaqifGrade': 'درجة صف HadeethEnc وتخريجه بلغة القارئ (data/mawaqif-grades، أُنجز)؛ وإلا قاموس الدرجات بالطريقة 2',
  'adhkar.tasbih': 'حصن المسلم المترجم (IslamHouse)؛ وإلا معنى بالطريقة 2',
  'names.evidence': 'QuranEnc للآية، HadeethEnc للحديث',
  'names.dua': 'QuranEnc للآية، HadeethEnc للحديث',
  'names.tafsir': 'المختصر من QuranEnc للآية نفسها؛ وإلا الطريقة 2',
  'names.quoted': 'كتب أسماء الله المترجمة في IslamHouse إن وُجدت؛ وإلا الشروح (add157) بالطريقة 2 مراجَعة، data/names-sharh/<lang>.json (add178 §3.4، قرار 39)',
  'names.enriched': 'كتب أسماء الله المترجمة في IslamHouse؛ وإلا الطريقة 2',
  'salaf.card': 'المعنى بالطريقة 2 والنص العربي بجانبه، وإظهار البطاقة في كل لغة (add160 §أ5)',
  'lessons.lines': 'IslamHouse للغة؛ وإلا الطريقة 2 (موجودة ومراجعة بنموذج آخر)',
  'lessons.hadith': 'HadeethEnc بلغة القارئ حيث وُجد الحديث (add160 §أ6)؛ وإلا معنى من شرحه بالطريقة 2',
  'lessons.ayah': 'QuranEnc (ط) أو (أ): الترجمة موجودة عندنا، والعمل عرضها في الدرس',
  'lessons.tajweed': 'كتب التجويد في IslamHouse بلغة القارئ (add127 §4)؛ وإلا الطريقة 2 لشرح التحفة',
  'fasting.reason': 'HadeethEnc (ترجمة الحديث)؛ وإلا معناه من شرحه بالطريقة 2',
  'fasting.reasonGrade': 'تعديل كود: درجة صف HadeethEnc المترجم؛ وإلا قاموس الدرجات',
  'fasting.event': 'HadeethEnc؛ وإلا معناه من شرحه بالطريقة 2',
  'fatwas.named': `ترجمة الفتوى في موقعها إن وُجدت؛ وإلا الطريقة 2 بجانب العربي: ${TALAL} (نص فتوى)`,
  'ask.aqeedah': 'ترجمات الأصول الثلاثة وكتاب التوحيد والقواعد الأربع في IslamHouse؛ وإلا الطريقة 2',
  'ask.fatwa': `الطريقة 2 بجانب العربي: ${TALAL} (نص فتوى)`,
  'cards.hadithBy': 'تعديل كود: درجة صف HadeethEnc المترجم وتخريجه على الكرت؛ وإلا قاموس الدرجات',
  'cards.nameTitle': 'نص واجهة («اسم الله …») بلغة القارئ والاسم العربي بجانبه',
  'widgets.labels': 'نصوص واجهة الودجت بالطريقة 2 (native-later)',
  'widgets.content': 'معنى الآية وترجمة الحديث تحت العربي (أُنجز: القرار 17)؛ والباقي (القراءة، وقول السلف، وكلمات التسبيح) بالطريقة 2',
  'notifications.labels': 'نصوص التنبيه بالطريقة 2',
  'notifications.quote': 'HadeethEnc؛ وحديث الجمعة من sunnah.com بالعربية وحدها: ' + TALAL,
  'siri.labels': 'نصوص Siri بالطريقة 2',
  'store.appStore': `نص المتجر بالطريقة 2 وخانة اللغة في App Store Connect؛ واللغة التي لا خانة لها: ${TALAL}`,
  'store.play': `نص المتجر بالطريقة 2 وخانة اللغة في Google Play؛ واللغة التي لا خانة لها: ${TALAL}`,
  'ui.strings': 'الطريقة 2 (حارس الاكتمال قائم)',
  'ui.quotes': 'HadeethEnc بلغة القارئ؛ وإلا معناه من شرحه بالطريقة 2',
  'ui.intl': 'جدول أسماء الأشهر والمواقيت في حزمة اللغة بالطريقة 2 بدل ما يكتبه ICU',
  'ui.reciters': `أسماء القرّاء بحروف اللغة من mp3quran حيث نشرها؛ وإلا ${TALAL}`,
  'ui.city': 'اسم المدينة بلغة القارئ من GeoNames (alternate names)',
  'ui.latin': 'تصحيح نص الحزمة بالطريقة 2',
}

// ---------------------------------------------------------------------------------------------------------------
// The tally.

function emptyCell() {
  return { total: 0, human: 0, machine: 0, englishOnly: 0, arabicOnly: 0, absent: 0, latinLeak: 0 }
}

class Tally {
  constructor(langs) {
    this.langs = langs
    this.rows = Object.fromEntries(langs.map((l) => [l, {}]))
    this.skipped = []
    this.notes = []
    this.examples = Object.fromEntries(langs.map((l) => [l, {}]))
    this.via = Object.fromEntries(langs.map((l) => [l, {}]))
  }
  cell(lang, kind, field) {
    const k = (this.rows[lang][kind] ??= { ...emptyCell(), fields: {} })
    const f = field ? (k.fields[field] ??= emptyCell()) : null
    return [k, f]
  }
  add(lang, kind, field, cls, n = 1) {
    if (!n) return
    if (!CLASSES.includes(cls)) throw new Error(`unknown class ${cls}`)
    for (const c of this.cell(lang, kind, field)) {
      if (!c) continue
      c[cls] += n
      c.total += n
    }
  }
  leak(lang, kind, field, n = 1, example) {
    if (!n) return
    for (const c of this.cell(lang, kind, field)) if (c) c.latinLeak += n
    if (example) {
      const ex = (this.examples[lang][`${kind}.${field}`] ??= [])
      if (ex.length < 8 && !ex.includes(example)) ex.push(example)
    }
  }
  /** How many of a barrier could close by a source we already hold (`via`), e.g. a hadith whose language row exists. */
  viaAdd(lang, key, n = 1) {
    if (n) this.via[lang][key] = (this.via[lang][key] ?? 0) + n
  }
  skip(kind, why) {
    this.skipped.push({ kind, why })
  }
  measured(kind) {
    return !this.skipped.some((s) => s.kind === kind)
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Helpers.

async function* lines(file) {
  const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity })
  for await (const l of rl) if (l.trim()) yield JSON.parse(l)
}
/** HadeethEnc's list fields come as Python reprs («['a', 'b']»): empty or not. */
const nonEmptyList = (v) => !!v && v !== '[]' && v !== 'None' && (Array.isArray(v) ? v.length > 0 : String(v).trim().length > 2)
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '' && v !== 'None'
const idsOf = (v) => (Array.isArray(v) ? v.map(String) : String(v ?? '').match(/\d+/g) ?? [])

// Latin letters left in a text of a language not written in them. Allowed: links and domains, placeholders, the «i»
// mark, and proper names the interface keeps in Latin by decision (the sources', the fonts', the platforms').
const LATIN_OK = [
  // Named exceptions (add-on 0072-add160 §أ10; relay/w1/0072-review-queue/latin-1.3/README.md; each named in
  // worker/test/latin-leaks-0072-add160.test.ts): the names of works, datasets, products and licences as their
  // sources write them, which have no name in the reader's script (QUL's tables «KFGQPC V4 layout» and «KFGQPC
  // Nastaleeq 15 lines layout», its «Uthmani Tajweed» and the corpus's «Word root»; the GPL; Quran Foundation's «Content
  // Sync»; Flickr; NASA's «Deep Star Maps 2020» and «CGI Moon Kit»; the verify page's ChatGPT and its «Astra» model; the
  // device «iPhone XS»; the font «Amiri Quran»); Apple's own «App» in Chinese Settings («设置 → App → 日历»); and
  // «Englsh», the language picker's example of a misspelt English name, which is typed in Latin letters.
  /KFGQPC (?:V4|Nastaleeq 15 lines) layout|Uthmani Tajweed|Word root|GNU General Public License|Content Sync|Flickr|Deep Star Maps(?: 2020)?|CGI Moon Kit|ChatGPT|\bAstra\b|iPhone XS|Amiri Quran|Englsh|→ App →/g,
  // code inside a template the inventory reads («${AR(n)} ركعات»): not text on the screen
  /\$\{[^}]*\}/g,
  /https?:\/\/\S+/g,
  /\b(?:[\w-]+\.)+(?:com|net|org|sa|ws|io|dev)\b\S*/gi,
  /\{[A-Za-z]+\}|\$\{[A-Za-z]+\}|%\d*\$?[@sdf]|%@/g,
  /Sahih International|HadeethEnc|QuranEnc|Quran Foundation|Quran\.com|mp3quran|GeoNames|OpenStreetMap|Open-Meteo|Nominatim/gi,
  /IBM Plex Sans Arabic|Amiri|KFGQPC|Uthmanic|HAFS|SIL Open Font License|\bOFL\b|\bMIT\b|CC BY(?:-SA)?(?: \d\.\d)?|GODL-India/g,
  /Quranic Universal Library|Quranic Arabic Corpus|QuranWBW|Hey Siri|Tarteel|Wikimedia Commons|Internet Archive|Dynamic Island|Live Activit(?:y|ies)|\bi ?Muslim\b|\bMuslim\b/g,
  /\b(?:iOS|iPadOS|Android|iPhone|iPad|Apple|Google|Siri|Safari|Chrome|Maps|Shortcuts|CarPlay|Bluetooth|NFC|Instagram|WhatsApp|Telegram|Hey|Play|App Store|VoiceOver|TalkBack|Wi-?Fi|GPS|PDF|QR|PNG|JPEG|MP3|AI|MB|KB|GB|DeepSeek|Workers AI|Cloudflare|Whisper|GitHub|Capacitor|React|adhan|magvar|QUL|IslamHouse|Unicode|UTF-8)\b/g,
  /(^|[^A-Za-z])i(?=[^A-Za-z]|$)/g,
]
/** Credits and licence lines name people and works as their licences write them: not counted. */
const CREDIT = /credit|prepared|licen[cs]e/i
export function latinLeft(text) {
  let s = String(text ?? '')
  for (const r of LATIN_OK) s = s.replace(r, ' ')
  const m = s.match(/[A-Za-z]{2,}/g)
  return m ? m : null
}

/**
 * The hadith page's text, explanation and benefits for one hadith in a language other than Arabic
 * (web/src/v2/hadith/HadithPage.tsx): `a` the Arabic row's flags, `tr` the language row or null, `pub` its published
 * «معناه» ({ sharh, benefits }, web/public/sharh) or null. The language row's own explanation wins and ours is not
 * shown; else the Arabic, with ours under it where published (decisions-1.3 #82). The text: the language row's, else
 * understood from the published translated explanation, else Arabic alone.
 */
export function hadithPageClasses(a, tr, pub) {
  const showTr = !!tr?.text
  const exTr = showTr && !!tr.explanation
  const mine = exTr ? null : pub
  const viaSharh = !showTr && !!a.explanation && !!mine?.sharh
  return {
    text: showTr ? 'human' : viaSharh ? 'machine' : 'arabicOnly',
    via: viaSharh ? 'hadith.text:understood-from-published-sharh' : !showTr && a.explanation ? 'hadith.text:arabic-sharh-for-method-2' : null,
    sharh: a.explanation || exTr ? (exTr ? 'human' : mine?.sharh ? 'machine' : 'arabicOnly') : null,
    benefits: exTr ? (tr.hints ? 'human' : a.hints ? 'absent' : null) : a.hints ? (mine?.benefits ? 'machine' : 'arabicOnly') : null,
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The audit.

export async function audit(opts = {}) {
  const { ui = true, storeRoot = ROOT } = opts
  const { LANG_REGISTRY } = await import(pathToFileURL(P('shared/langs.ts')).href)
  const REG = LANG_REGISTRY
  const LANGS = REG.map((l) => l.code)
  const entry = Object.fromEntries(REG.map((l) => [l.code, l]))
  const nonLatin = (code) => code === 'ar' || entry[code].dir === 'rtl' || ['zh', 'fa', 'ps', 'ru', 'uz', 'am', 'ta', 'ml', 'th', 'ja', 'ur', 'bn', 'hi', 'ku'].includes(code)
  const T = new Tally(LANGS)
  const ENDONYMS = new Set(REG.map((l) => l.native))
  const NON_AR = LANGS.filter((l) => l !== 'ar')
  /** One text that Arabic shows: human in Arabic; elsewhere by `cls(lang)`. */
  const each = (kind, field, n, cls) => {
    if (!n) return
    for (const l of LANGS) T.add(l, kind, field, l === 'ar' ? 'human' : cls(l), n)
  }
  const served = readJson(P('data/served-langs.json'))
  const servedOf = Object.fromEntries(served.langs.map((x) => [x.code, x]))
  const AYAT = served.quran.ayat

  // -- HadeethEnc rows (data/processed): the hadiths shown in Arabic, and each language's row of each. -------------
  const HADITH = P('data/processed/hadith.jsonl')
  const HADITH_WEAK = P('data/processed/hadith_weak.jsonl')
  const hd = has(HADITH) && has(HADITH_WEAK)
  const arRows = new Map() // id → { cats, explanation, hints, grade, attribution, reference, words, weak, highlit }
  const HIGHLIGHTS = new Map(readJson(P('data/adhkar-highlights.json')).highlights.map((h) => [String(h.id), h]))
  const trRows = Object.fromEntries(LANGS.map((l) => [l, new Map()])) // lang → id → { text, explanation, hints, grade, attribution }
  if (hd) {
    for (const [file, weak] of [
      [HADITH, false],
      [HADITH_WEAK, true],
    ])
      for await (const r of lines(file)) {
        const id = String(r.id)
        if (r.lang === 'ar') {
          arRows.set(id, {
            cats: idsOf(r.categories),
            explanation: nonEmpty(r.explanation),
            hints: nonEmptyList(r.hints),
            // the grade as text, as the attribution is: the screens compare the language row's with it (a flag here
            // made «human» in adhkar.grade depend on the takhrij alone; add-on 0072-add163 §أ5)
            grade: nonEmpty(r.grade) ? r.grade.trim() : '',
            attribution: nonEmpty(r.attribution) ? r.attribution.trim() : '',
            reference: nonEmpty(r.reference),
            words: nonEmptyList(r.words_meanings),
            weak: weak || ['weak', 'mawdu', 'mixed'].includes(r.class), // web/src/v2/hadith/api.ts isWeak
            // its box as the Worker sends it (worker/src/adhkar.ts): no box while its highlight waits for review
            highlit: highlightFor(typeof r.hadeeth === 'string' ? r.hadeeth : '', HIGHLIGHTS.get(id)).segments.length > 0,
          })
        } else if (trRows[r.lang]) {
          trRows[r.lang].set(id, {
            text: nonEmpty(r.hadeeth),
            explanation: nonEmpty(r.explanation),
            hints: nonEmptyList(r.hints),
            grade: nonEmpty(r.grade) ? r.grade.trim() : '',
            attribution: nonEmpty(r.attribution) ? r.attribution.trim() : '',
          })
        }
      }
  }
  const trOf = (lang, id) => (lang === 'ar' ? null : (trRows[lang]?.get(String(id)) ?? null))
  const hasTr = (lang, id) => !!trOf(lang, id)?.text
  // Method 2, wired (add-on 0072-add163 §ب; scripts/translate/build-web.mjs): the reviewed machine translations of the
  // grade and takhrij lines and of the salaf card, as the app reads them (data/method2/web/<lang>.json). Beside an
  // Arabic grade or takhrij with no HadeethEnc wording in the language, the screens show this line, marked.
  const M2 = Object.fromEntries(
    LANGS.map((l) => {
      const f = P('data/method2/web', `${l}.json`)
      return [l, l !== 'ar' && has(f) ? readJson(f) : { grade: {}, takhrij: {}, salaf: null }]
    }),
  )
  const m2Has = (lang, field, ar) => typeof ar === 'string' && ar.trim() !== '' && Object.hasOwn(M2[lang][field], ar.trim())
  /** One grade-and-takhrij line beside its Arabic (web/src/v2/method2/m2-model.ts lineBeside): human when each Arabic
   *  part shown has the language row's own wording beside it, machine when each has that or a reviewed method 2 line
   *  (one at least machine), else Arabic alone. `tr`: the language row the screen shows, or null. */
  const lineCls = (lang, ar, tr) => {
    const parts = [
      ['grade', ar.grade],
      ['takhrij', ar.attribution],
    ].filter(([, v]) => shownF(v))
    if (!parts.length) return null
    let machine = false
    for (const [f, v] of parts) {
      const t = f === 'grade' ? tr?.grade : tr?.attribution
      if (shownF(t) && t.trim() !== v.trim()) continue
      if (m2Has(lang, f, v)) machine = true
      else return 'arabicOnly'
    }
    return machine ? 'machine' : 'human'
  }
  const shownF = (v) => typeof v === 'string' && v.trim() !== ''

  // == ayah: the meaning beside each ayah (web/src/v2/reading; worker/src/meaning.ts), and the word by word. ========
  // A language whose meanings are not all there shows Sahih International, labelled (shared/langs.ts `meanings`).
  // The meanings hidden by shared/meaning-exclusions.json (decisions-1.3 #202 (ب): a row that belongs to another ayah)
  // show Sahih International in their place, as a language with no translation does: English only, said in `via`.
  const hiddenOf = (l) => (entry[l]?.meanings === 'quranenc' ? MEANING_EXCLUSIONS.filter((e) => e.lang === l && e.source_key === entry[l].quranenc).reduce((n, e) => n + e.ayat.length, 0) : 0)
  for (const l of NON_AR) {
    const hidden = l === 'en' ? 0 : hiddenOf(l)
    const rows = Math.max(0, Math.min(AYAT, l === 'en' ? served.quran.sahih_international : (servedOf[l]?.meanings?.rows ?? 0)) - hidden)
    T.add(l, 'ayah', 'meaning', 'human', rows)
    T.add(l, 'ayah', 'meaning', l === 'en' ? 'arabicOnly' : 'englishOnly', AYAT - rows)
    if (hidden) T.viaAdd(l, 'ayah.meaning:hidden-202', hidden)
    // the word by word (the word sheet, web/src/quran/word-meanings.ts; add-on 0072-add130 §1.3, item A7 of 1.3): QUL's
    // words in the language, or Quran Foundation's (Persian and Tamil, worker/src/qf-wbw.ts, read while the Worker's
    // QF_WBW is on). A language with neither shows no word meaning at all since add-on 0072-add177 §2 (Talal, 15 November
    // 20:44: «تُخفى في اللغات التي لا مصدر لها، ولا تظهر بالعربية أو الإنجليزية بدلًا منها»): a gap, not a barrier on
    // screen, counted `absent` (decision 126: the drop of the English stand-in is reported as hiding, not translation),
    // and said in `via` (ayah.wbw:hidden-no-source).
    const ownWbw = entry[l].wbw === 'qul' || entry[l].wbw === 'qf'
    T.add(l, 'ayah', 'wbw', ownWbw ? 'human' : 'absent', AYAT)
    if (!ownWbw) T.viaAdd(l, 'ayah.wbw:hidden-no-source', AYAT)
  }
  T.add('ar', 'ayah', 'meaning', 'human', AYAT)
  T.add('ar', 'ayah', 'wbw', 'human', AYAT)

  // == tafsir: a tafsir in the reader's language beside each ayah (al-Mukhtasar, worker/src/mukhtasar.ts). =========
  // Arabic: al-Muyassar and al-Saʿdi. English: Ibn Kathir abridged in English (source ك, by passage). Any other
  // language with no al-Mukhtasar shown: the same English Ibn Kathir, labelled «بالإنجليزية», beside the Arabic
  // al-Muyassar and al-Saʿdi. al-Muyassar and al-Saʿdi in Arabic beside a tafsir in the reader's language are not
  // counted (Arabic beside a meaning).
  // Since add-on 0072-add160 §أ1, a language with no al-Mukhtasar shows in its place, on each ayah where the translator
  // wrote one, the footnotes of its QuranEnc translation of the meanings (web/src/quran/tafsir-place.ts): human
  // (`footnotes`), read from data/raw/quranenc/<the key shown> (the version the meanings were loaded from).
  const MOK = P('data/raw/quranenc-mokhtasar')
  const mokCount = (key) => {
    const dir = path.join(MOK, key)
    if (!has(dir)) return null
    let n = 0
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{1,3}\.json$/.test(x)))
      for (const a of readJson(path.join(dir, f)).result ?? []) if (nonEmpty(a.translation)) n++
    return n
  }
  T.add('ar', 'tafsir', 'mukhtasar', 'human', AYAT)
  T.add('en', 'tafsir', 'mukhtasar', 'human', AYAT)
  const QE = P('data/raw/quranenc')
  /** The ayat ("sura:aya") of a QuranEnc translation's folder that carry a footnote, or null when it is absent. */
  const footnotedIn = (dir) => {
    if (!has(dir)) return null
    const out = new Set()
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{1,3}\.json$/.test(x)))
      for (const a of readJson(path.join(dir, f)).result ?? []) if (nonEmpty(a.footnotes)) out.add(`${a.sura}:${a.aya}`)
    return out
  }
  // Decision 11 (decisions-1.3): another QuranEnc translation's footnotes after the shown one's, in the languages
  // web/src/config/translator-notes.json names (Swahili: Al-Barwani's), read from their staged folder; counted with
  // the shown translation's on the same ayah once (worker/src/translator-notes.ts serves them from D1).
  const NOTES = has(P('web/src/config/translator-notes.json')) ? readJson(P('web/src/config/translator-notes.json')).langs : {}
  // Decision 10 (decisions-1.3): al-Saʿdi's tafsir in the reader's language (QuranEnc's human translations, the
  // languages web/src/config/saadi-translations.json names) first in the place where there is no al-Mukhtasar: human
  // (`saadi`), the ayat with text in data/processed/saadi-translations.jsonl (scripts/ingest/quranenc-saadi-build.mjs;
  // worker/src/saadi-translation.ts serves them from D1). The footnotes then count on the ayat it leaves. A language the
  // config holds (`held`: an obvious defect, add-on 0072-add158 §1.6) is not shown, so not counted.
  const SAADI_CFG = has(P('web/src/config/saadi-translations.json')) ? readJson(P('web/src/config/saadi-translations.json')).langs : {}
  const SAADI_FILE = P('data/processed/saadi-translations.jsonl')
  const saadiOf = {}
  if (has(SAADI_FILE))
    for (const line of fs.readFileSync(SAADI_FILE, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line)
      if (SAADI_CFG[r.lang]?.key === r.source_key && !SAADI_CFG[r.lang].held && nonEmpty(r.text)) (saadiOf[r.lang] ??= new Set()).add(`${r.sura}:${r.aya}`)
    }
  else if (Object.keys(SAADI_CFG).length) T.notes.push('tafsir: data/processed/saadi-translations.jsonl absent; al-Saʿdi in the languages not counted')
  /** The ayat ("sura:aya") of a QuranEnc al-Mukhtasar folder, or null when it is absent. */
  const mokSet = (key) => {
    const dir = path.join(MOK, key)
    if (!has(dir)) return null
    const out = new Set()
    for (const f of fs.readdirSync(dir).filter((x) => /^\d{1,3}\.json$/.test(x)))
      for (const a of readJson(path.join(dir, f)).result ?? []) if (nonEmpty(a.translation)) out.add(`${a.sura}:${a.aya}`)
    return out
  }
  // Item A1 (decision 28): the reviewed translation of al-Muyassar by method 2 (web/public/explain/<lang>/<S>_<A>.json,
  // label `reviewed-mt`, read by web/src/quran/reviewed.ts) shows in the tafsir's place after al-Saʿdi and the footnotes
  // (web/src/quran/tafsir-place.ts), and not at all where al-Mukhtasar is: so it counts as a translated tafsir on the
  // ayat that have none of the others, and only with text.
  const EXPLAIN = P('web/public/explain')
  const reviewedOf = (l) => {
    const dir = path.join(EXPLAIN, l)
    const out = new Set()
    if (!has(dir)) return out
    for (const f of fs.readdirSync(dir)) {
      const m = /^(\d{1,3})_(\d{1,3})\.json$/.exec(f)
      if (!m) continue
      try {
        const r = readJson(path.join(dir, f))
        if (r.label === 'reviewed-mt' && nonEmpty(r.text)) out.add(`${+m[1]}:${+m[2]}`)
      } catch {}
    }
    return out
  }
  for (const l of NON_AR.filter((x) => x !== 'en')) {
    const key = servedOf[l]?.mukhtasar && entry[l].mokhtasar ? entry[l].mokhtasar : null
    let n = key ? (has(MOK) ? mokCount(key) : AYAT) : 0
    n = Math.min(AYAT, n ?? AYAT)
    T.add(l, 'tafsir', 'mukhtasar', 'human', n)
    // no al-Mukhtasar: the translator's footnotes where the shown QuranEnc translation has one on the ayah
    const fkey = !key && entry[l].meanings === 'quranenc' ? entry[l].quranenc : null
    // the footnotes go with a hidden meaning (shared/meaning-exclusions.json; web/src/quran/tafsir-place.ts reads them from it)
    const own = fkey ? footnotedIn(path.join(QE, fkey)) : null
    if (own) for (const a of [...own]) if (meaningExcluded({ lang: l, sura: Number(a.split(':')[0]), aya: Number(a.split(':')[1]), source_key: fkey })) own.delete(a)
    const other = !key && NOTES[l] ? footnotedIn(P(NOTES[l].staged)) : null
    if (NOTES[l] && !key && other === null) T.notes.push(`tafsir: ${NOTES[l].staged} absent; ${NOTES[l].key}'s footnotes not counted`)
    const sd = !key && saadiOf[l] ? saadiOf[l] : new Set()
    const sa = Math.min(AYAT - n, sd.size)
    const f = Math.min(AYAT - n - sa, [...new Set([...(own ?? []), ...(other ?? [])])].filter((x) => !sd.has(x)).length)
    if (fkey && own === null) T.notes.push(`tafsir: data/raw/quranenc/${fkey} absent; its footnotes not counted`)
    // the reviewed al-Muyassar (method 2) on the ayat none of the others covers (its place is after the footnotes)
    let rv = 0
    if (!key || (has(MOK) && n < AYAT)) {
      const covered = new Set([...sd, ...(own ?? []), ...(other ?? []), ...(key && has(MOK) ? (mokSet(key) ?? []) : [])])
      for (const a of reviewedOf(l)) if (!covered.has(a)) rv++
      rv = Math.min(AYAT - n - sa - f, rv)
    }
    T.add(l, 'tafsir', 'saadi', 'human', sa)
    T.add(l, 'tafsir', 'footnotes', 'human', f)
    T.add(l, 'tafsir', 'reviewed', 'machine', rv)
    T.add(l, 'tafsir', 'mukhtasar', 'englishOnly', AYAT - n - sa - f - rv)
  }
  if (!has(MOK)) T.notes.push('tafsir: data/raw/quranenc-mokhtasar absent; al-Mukhtasar counted whole where data/served-langs.json has it')

  // == hadith: the hadith page (web/src/v2/hadith/HadithPage.tsx). =================================================
  // text: Arabic, and the language's HadeethEnc row under it when there is one; sharh and benefits: the row's when it
  // has an explanation, else the Arabic; grade: the Arabic with the row's own wording beside it; takhrij: the Arabic
  // attribution with the row's when it differs; references and غريب الحديث: the Arabic row's only, always.
  // «معناه» (item A2 of 1.3; decisions-1.3 #82): where the page shows the Arabic explanation and benefits (no language
  // row with its own explanation), our translation of each, reviewed and published (web/public/sharh/<lang>/<id>.json,
  // scripts/translate/publish-sharh-m2.mjs, read by web/src/v2/hadith/sharh-m2.ts), shows under it, marked: `sharh` and
  // `benefits` count machine there. And the hadith's text with no row of its own in the language is understood from its
  // translated explanation (CLAUDE.md §1: «ما لا ترجمة بشرية له يُفهم من شرحه المترجم»): machine where the `sharh` row is
  // published, the text itself staying Arabic, never translated (`via` hadith.text:understood-from-published-sharh).
  const SHARH_PUB = P('web/public/sharh')
  /** The published «معناه» of a language: hadith id → { sharh, benefits } (each true when its row has sentences). */
  const sharhPublished = (l) => {
    const out = new Map()
    const dir = path.join(SHARH_PUB, l)
    if (!has(dir)) return out
    for (const f of fs.readdirSync(dir)) {
      const m = /^(\d{1,7})\.json$/.exec(f)
      if (!m) continue
      try {
        const r = readJson(path.join(dir, f))
        if (r.label !== 'ترجمة آلية' || r.mark !== 'machine' || r.hadith !== m[1] || r.lang !== l) continue
        const ok = (x) => Array.isArray(x?.sentences) && x.sentences.some((t) => nonEmpty(t))
        out.set(m[1], { sharh: ok(r.rows?.sharh), benefits: ok(r.rows?.benefits) })
      } catch {}
    }
    return out
  }
  if (!hd) T.skip('hadith', 'data/processed/hadith.jsonl absent')
  else {
    const sharhPub = Object.fromEntries(NON_AR.map((l) => [l, sharhPublished(l)]))
    for (const [id, a] of arRows) {
      for (const l of LANGS) {
        if (l === 'ar') {
          T.add(l, 'hadith', 'text', 'human')
          if (a.explanation) T.add(l, 'hadith', 'sharh', 'human')
          if (a.hints) T.add(l, 'hadith', 'benefits', 'human')
          if (a.grade) T.add(l, 'hadith', 'grade', 'human')
          if (a.attribution) T.add(l, 'hadith', 'takhrij', 'human')
          if (a.reference) T.add(l, 'hadith', 'references', 'human')
          if (a.words) T.add(l, 'hadith', 'words', 'human')
          continue
        }
        const tr = trOf(l, id)
        const showTr = !!tr?.text
        const c = hadithPageClasses(a, tr, sharhPub[l].get(id) ?? null)
        T.add(l, 'hadith', 'text', c.text)
        if (c.via) T.viaAdd(l, c.via)
        if (c.sharh) T.add(l, 'hadith', 'sharh', c.sharh)
        if (c.benefits) T.add(l, 'hadith', 'benefits', c.benefits)
        // GradeBadge's `alt`: the row's grade beside the Arabic when it is not the Arabic again; else the reviewed
        // method 2 line, marked; the same for the takhrij row
        if (a.grade) T.add(l, 'hadith', 'grade', lineCls(l, { grade: a.grade }, showTr ? tr : null))
        if (a.attribution) T.add(l, 'hadith', 'takhrij', lineCls(l, { attribution: a.attribution }, showTr ? tr : null))
        if (a.reference) T.add(l, 'hadith', 'references', 'arabicOnly')
        if (a.words) T.add(l, 'hadith', 'words', 'arabicOnly')
      }
    }
  }

  // == adhkar: «الأذكار» (web/src/v2/daily/adhkar, ToolParts HadithBlock) and «أذكار المواقف» (mawaqif). ===========
  // Each dhikr: the Arabic with HadeethEnc's translation under it when the language has the row. The grade and the
  // attribution: the Arabic row's, with the language row's own beside them (web/src/v2/daily/tr-source.ts, add-on
  // 0072-add160): from the Worker's row for the adhkar lists, from data/mawaqif-grades/<code>.json for «أذكار المواقف».
  // One count per dhikr: human when each Arabic field shown has the language's own beside it, else Arabic alone.
  // The tasbih's words and steps: Arabic phrases.
  const besideAll = (ar, tr) =>
    !!tr &&
    (shownF(ar.grade) || shownF(ar.attribution)) &&
    (!shownF(ar.grade) || (shownF(tr.grade) && tr.grade.trim() !== ar.grade.trim())) &&
    (!shownF(ar.attribution) || (shownF(tr.attribution) && tr.attribution.trim() !== ar.attribution.trim()))
  const catsSrc = fs.readFileSync(P('web/src/v2/daily/adhkar/adhkar-model.ts'), 'utf8').match(/export const CATS = \[([^\]]*)\]/)
  const CATS = new Set(catsSrc ? catsSrc[1].match(/\d+/g) : [])
  if (!hd) T.skip('adhkar', 'data/processed/hadith.jsonl absent')
  else {
    // Decision 15 of 1.3: the dhikr's meaning from Hisn al-Muslim (IslamHouse) where its Arabic matched
    // (data/hisn-meanings/<code>.json, web/src/v2/daily/adhkar/hisn.tsx): a dhikr of the two lists by its boxes
    // («part:id», every box it has), one of the other categories by its id, an item of «أذكار المواقف» by
    // «mq:<situation>-<index>».
    const hisn = Object.fromEntries(
      NON_AR.map((l) => {
        const f = P('data/hisn-meanings', `${l}.json`)
        // add-on 0072-add269: a second edition in the language fills the adhkar the first lacks (say-model.ts)
        const f2 = P('data/hisn-meanings-2', `${l}.json`)
        // and another IslamHouse book of adhkar in the language (data/dhikr-books), after HadeethEnc in the app
        const f3 = P('data/dhikr-books', `${l}.json`)
        // Talal, 1 Dec 2026 10:33: the edition of the author's own site, binwahaf.com (data/hisn-meanings-bw)
        const f4 = P('data/hisn-meanings-bw', `${l}.json`)
        return [l, { ...(has(f3) ? readJson(f3).rows : {}), ...(has(f4) ? readJson(f4).rows : {}), ...(has(f2) ? readJson(f2).rows : {}), ...(has(f) ? readJson(f).rows : {}) }]
      }),
    )
    const split = readJson(P('data/adhkar-split.json'))
    const boxes = new Map(split.items.filter((x) => !x.quran).map((x) => [x.id, x.parts.map((p) => `${p}:${x.id}`)]))
    // A dhikr of the other categories by its id only where the app shows it: under its box (Adhkar.tsx shows the meaning
    // only with the Worker's highlight; a row whose highlight still waits for the coordinator's review is not on screen).
    const hisnHas = (l, id) => l !== 'ar' && ((!!hisn[l][id] && !!arRows.get(id)?.highlit) || (boxes.has(id) && boxes.get(id).every((k) => !!hisn[l][k])))
    const dhikr = [...arRows].filter(([, a]) => a.cats.some((c) => CATS.has(c)) && !a.weak).map(([id]) => id)
    for (const id of dhikr) {
      each('adhkar', 'meaning', 1, (l) => (hasTr(l, id) || hisnHas(l, id) ? 'human' : 'arabicOnly'))
      const a = arRows.get(id)
      each('adhkar', 'grade', 1, (l) => lineCls(l, a, hasTr(l, id) ? trOf(l, id) : null) ?? 'arabicOnly')
    }
    const mawaqif = readJson(P('data/mawaqif.json'))
    const pron = Object.fromEntries(
      NON_AR.map((l) => {
        const f = P('data/hisn-pron', `${l}.json`)
        return [l, has(f) ? readJson(f).rows : {}]
      }),
    )
    // Add-on 0072-add266: HadeethEnc's own title of each dhikr's hadith per language (data/hadeethenc-dhikr), and the
    // rule's readings per script (data/dhikr-say-auto/<Script>.json), on while AUTO_SAY is (say-model.ts).
    const hde = Object.fromEntries(
      NON_AR.map((l) => {
        const f = P('data/hadeethenc-dhikr', `${l}.json`)
        return [l, has(f) ? readJson(f).rows : {}]
      }),
    )
    const sayAuto = /export const AUTO_SAY = true/.test(fs.readFileSync(P('web/src/v2/daily/mawaqif/say-model.ts'), 'utf8'))
    const autoOf = {}
    for (const sc of new Set(Object.values(SCRIPT_OF))) if (sc !== 'Arab' && has(P('data/dhikr-say-auto', `${sc}.json`))) autoOf[sc] = readJson(P('data/dhikr-say-auto', `${sc}.json`)).rows
    // How to say a dhikr in the reader's letters (say-model.ts sayLine): printed in an approved book (Hisn al-Muslim's
    // edition, HadeethEnc's title, for Latin letters the English ones), or an Arabic-script reader who reads the Arabic
    // letters: human; the rule's reading: machine; else the Arabic alone.
    const sayCls = (l, k) =>
      l === 'ar' || SCRIPT_OF[l] === 'Arab' || !!pron[l][k] || !!hde[l][k]?.say || (SCRIPT_OF[l] === 'Latn' && (!!pron.en[k] || !!hde.en[k]?.say))
        ? 'human'
        : sayAuto && autoOf[SCRIPT_OF[l]]?.[k]
          ? 'machine'
          : 'arabicOnly'
    // add266 §4: the reading under the morning and evening boxes and the other categories' highlighted words
    for (const [, ks] of boxes) for (const k of ks) each('adhkar', 'say', 1, (l) => sayCls(l, k))
    for (const id of dhikr) if (arRows.get(id)?.highlit && !boxes.has(id)) each('adhkar', 'say', 1, (l) => sayCls(l, id))
    const mqTr = Object.fromEntries(
      NON_AR.map((l) => {
        const f = P('data/mawaqif-grades', `${l}.json`)
        return [l, has(f) ? readJson(f).rows : {}]
      }),
    )
    for (const s of mawaqif.situations)
      for (const [i, it] of s.stages.flatMap((st) => st.items).entries()) {
          each('adhkar', 'mawaqif', 1, (l) => (hasTr(l, it.hadith) || (l !== 'ar' && !!hisn[l][`mq:${s.id}-${i}`]) ? 'human' : 'arabicOnly'))
          each('adhkar', 'mawaqifGrade', 1, (l) => lineCls(l, it, mqTr[l][String(it.hadith)] ?? null) ?? 'arabicOnly')
          if (it.note) each('adhkar', 'mawaqif', 1, () => 'arabicOnly')
          // Add-ons 0072-add264 and 0072-add266 (Talal 30 Nov): how to say the dhikr, in the reader's letters, under
          // its Arabic (sayCls above).
          if (it.kind === 'say' && it.segments?.join('').trim()) each('adhkar', 'mawaqifSay', 1, (l) => sayCls(l, `mq:${s.id}-${i}`))
        }
    const tas = readJson(P('data/tasbih-after-prayer.json'))
    // add266: a tasbih word's meaning is its hadith's own title where the title holds it (data/hadeethenc-dhikr
    // «tasbih:w<i>»); the steps after the prayer are the words of hadith 10948, whose translation the screen shows
    tas.words.forEach((_, i) => each('adhkar', 'tasbih', 1, (l) => (l !== 'ar' && hde[l][`tasbih:w${i}`]?.meaning ? 'human' : 'arabicOnly')))
    each('adhkar', 'tasbih', tas.steps.length, (l) => (hasTr(l, tas.id) ? 'human' : 'arabicOnly'))
    tas.words.forEach((_, i) => each('adhkar', 'tasbihSay', 1, (l) => sayCls(l, `tasbih:w${i}`)))
    tas.steps.forEach((_, i) => each('adhkar', 'tasbihSay', 1, (l) => sayCls(l, `tasbih:s${i}`)))
    // the ayat QuranBox recites (the three Quls, al-Baqara 285–286): Quran Foundation's transliteration for Latin
    // letters (published), the rule on the Mushaf's text for the other scripts
    for (const k of Object.keys(autoOf.Latn ?? {}).filter((x) => /^q:\d/.test(x)))
      each('adhkar', 'quranSay', 1, (l) => (l === 'ar' || SCRIPT_OF[l] === 'Arab' || SCRIPT_OF[l] === 'Latn' ? 'human' : sayAuto && autoOf[SCRIPT_OF[l]]?.[k] ? 'machine' : 'arabicOnly'))
  }

  // == names: «اسم من أسماء الله» (web/src/v2/daily/names; worker/src/names-day.ts with NAMES_READINGS and
  // NAMES_ENRICHED on in env next). The evidence and the duas: an ayah with its meaning, or a hadith with its row; the
  // tafsir of the name's ayah: Arabic; the three quoted parts (data/names-quoted.json, their quotes and «simple»
  // lines; their ayah and hadith items are the evidence and duas again) and the enriched sections: Arabic in every
  // language, under «الشرح متاح بالعربية».
  const ayahCls = (l) => {
    const rows = l === 'en' ? AYAT : (servedOf[l]?.meanings?.rows ?? 0)
    return rows >= AYAT ? 'human' : 'englishOnly'
  }
  {
    const daily = readJson(P('data/names-daily.json'))
    const quoted = readJson(P('data/names-quoted.json')).entries
    const enriched = readJson(P('data/names-enriched.json')).entries
    // the full explanation in the reader's language (add178 §3.4): an item of the three quoted parts is «machine» (method 2,
    // marked «ترجمة آلية», the Arabic beside it) where the language's reviewed file (scripts/names/sharh-build.mjs) has it
    const sharh = Object.fromEntries(NON_AR.map((l) => [l, has(P(`data/names-sharh/${l}.json`)) ? readJson(P(`data/names-sharh/${l}.json`)).names : {}]))
    const item = (field, kind, id) => each('names', field, 1, (l) => (kind === 'ayah' ? ayahCls(l) : hd && hasTr(l, id) ? 'human' : 'arabicOnly'))
    for (const e of daily.entries) {
      if (e.ayah) item('evidence', 'ayah', e.ayah)
      if (e.meaningAyah && e.meaningAyah !== e.ayah) item('evidence', 'ayah', e.meaningAyah)
      if (e.hadith) item('evidence', 'hadith', e.hadith)
      for (const d of e.duas) item('dua', d.kind, d.id)
      if (e.tafsirOf) each('names', 'tafsir', 1, () => 'arabicOnly')
      const q = quoted[String(e.n)]
      if (q) for (const part of ['meaning', 'easy', 'deep']) (q[part] ?? []).forEach((it, i) => { if (it.kind === 'quote' || it.kind === 'simple') each('names', 'quoted', 1, (l) => (sharh[l]?.[String(e.n)]?.items?.[`${part}.${i}`] ? 'machine' : 'arabicOnly')) })
    }
    for (const e of Object.values(enriched)) {
      const n = (e.meaning?.length ?? 0) + (e.salaf?.length ?? 0) + (e.heart ? 1 : 0)
      each('names', 'enriched', n, () => 'arabicOnly')
      if (e.meaningHadith?.id) item('evidence', 'hadith', e.meaningHadith.id)
    }
    if (!hd) T.notes.push('names: hadith evidence and duas counted as Arabic-only (data/processed/hadith.jsonl absent)')
  }

  // == salaf: «من أقوال السلف» on the home (web/src/v2/daily/salaf/salaf-model.ts salafShown): in Arabic, and in each
  // language whose method 2 rows are reviewed (data/method2/web/index.json), the Arabic saying with its meaning under
  // it: HadeethEnc's own words where it has them (human), else ours, marked (machine). A card whose saying is not
  // reviewed yet is never the day's card in that language (salafOfDayIn, add-on 0072-add177 §2: «never one without
  // it»), so it is not shown there (absent), never its Arabic alone. Where no card is wired, none is shown (absent).
  {
    const salaf = readJson(P('data/salaf-daily.json'))
    const shownIn = salaf.show_when_interface_lang
    for (const l of LANGS)
      for (const c of salaf.cards) {
        if (l === shownIn) {
          T.add(l, 'salaf', 'card', 'human')
          continue
        }
        const w = M2[l].salaf
        const m = w?.cards?.[String(c.n)]
        T.add(l, 'salaf', 'card', !w || !m ? 'absent' : m.human ? 'human' : 'machine')
      }
  }

  // == lessons: wudu and prayer (web/src/lessons; tr.ts), tajweed (lessons/tajweed). ==================================
  // Their own lines: Arabic and English written by us; the other thirty by web/src/lessons/tr/<code>.json (machine,
  // marked; a missing line stays English). Each hadith slice: Arabic with HadeethEnc's English slice (Arabic alone
  // where the slice has no English); each ayah: Arabic with Sahih International, al-Muyassar beside it. Tajweed: the
  // poem «تحفة الأطفال» with its commentary in Arabic, and IslamHouse's tajweed books in the reader's language as links.
  {
    const src = readJson(P('web/src/lessons/tr/source.json')).rows
    for (const l of LANGS) {
      if (l === 'ar' || l === 'en') {
        T.add(l, 'lessons', 'lines', 'human', src.length)
        continue
      }
      const f = P(`web/src/lessons/tr/${l}.json`)
      const file = has(f) ? readJson(f) : {}
      let ok = 0
      for (const r of src) {
        const v = file[r.k]
        if (typeof v === 'string' && v.trim()) {
          ok++
          if (nonLatin(l)) {
            const left = latinLeft(v)
            if (left) T.leak(l, 'lessons', 'lines', 1, left.join(' '))
          }
        }
      }
      T.add(l, 'lessons', 'lines', 'machine', ok)
      T.add(l, 'lessons', 'lines', 'englishOnly', src.length - ok)
    }
    for (const name of ['wudu', 'prayer']) {
      const d = readJson(P(`web/src/lessons/${name}-data.json`))
      const quotes = []
      const ayat = new Set()
      const walk = (o) => {
        if (Array.isArray(o)) return o.forEach(walk)
        if (!o || typeof o !== 'object') return
        if ('field' in o && 'id' in o) quotes.push(o)
        for (const v of Object.values(o)) {
          if (typeof v === 'string' && /^quran:\d+:\d+$/.test(v)) ayat.add(v)
          else walk(v)
        }
      }
      walk(d)
      for (const q of quotes) {
        const en = !!q.en
        each('lessons', 'hadith', 1, (l) => (l === 'en' ? (en ? 'human' : 'arabicOnly') : en ? 'englishOnly' : 'arabicOnly'))
        if (hd) for (const l of NON_AR.filter((x) => x !== 'en')) if (hasTr(l, q.id)) T.viaAdd(l, 'lessons.hadith:hadeethenc-row-exists')
      }
      each('lessons', 'ayah', ayat.size, (l) => (l === 'en' ? 'human' : 'englishOnly'))
    }
    const TUHFA = P('data/processed/tajweed-tuhfa.json')
    if (has(TUHFA)) {
      const t = readJson(TUHFA)
      const n = (t.book?.title_page?.length ?? 0) + t.sections.reduce((a, s) => a + s.items.length, 0)
      each('lessons', 'tajweed', n, () => 'arabicOnly')
      for (const b of t.islamhouse ?? []) if (T.via[b.lang]) T.viaAdd(b.lang, 'lessons.tajweed:islamhouse-book')
    } else T.notes.push('lessons: tajweed not counted (data/processed/tajweed-tuhfa.json absent)')
  }

  // == fasting: the fasting calendar (web/src/v2/daily/FastingSheet.tsx, Calendar.tsx). ==============================
  // Each reason: its quote in Arabic, the language's HadeethEnc title under it when data/fasting-days.json has it,
  // then «gradeAr · attributionAr» in Arabic. Each marked day (data/calendar-events.json): its hadith by id, with the
  // language's row when there is one.
  {
    const fast = readJson(P('data/fasting-days.json'))
    for (const r of Object.values(fast.reasons)) {
      each('fasting', 'reason', 1, (l) => (r.quote?.[l] ? 'human' : 'arabicOnly'))
      each('fasting', 'reasonGrade', 1, (l) => lineCls(l, { grade: r.gradeAr, attribution: r.attributionAr }, null) ?? 'arabicOnly')
    }
    for (const e of readJson(P('data/calendar-events.json')).events) each('fasting', 'event', 1, (l) => (hd && hasTr(l, e.hadith_id) ? 'human' : 'arabicOnly'))
  }

  // == fatwas: the named fatwas the screens show whole or in part (data/fatwas.json: the forbidden times, «لماذا لا
  // نعرض بعض المناسبات؟», the imsakiyya under Ramadan's table): title, question, answer and notes, Arabic only.
  for (const f of readJson(P('data/fatwas.json')).fatwas) {
    const n = ['title', 'question', 'answer', 'footnotes'].filter((k) => f[k] && (typeof f[k] === 'string' ? f[k].trim() : f[k].length)).length
    each('fatwas', 'named', n, () => 'arabicOnly')
  }

  // == ask: «اسأل» (worker/src/ask.ts). Its fixed texts and labels are the interface's (`ui`); its ayat and hadiths
  // are counted above. What only an answer shows: the passages of Shamela's books (data/processed/aqeedah.jsonl) and
  // the general fatwas of the referral (data/processed/fatwas.jsonl, fix «fatwa-ref»), Arabic in every language.
  {
    const AQ = P('data/processed/aqeedah.jsonl')
    const FW = P('data/processed/fatwas.jsonl')
    if (!has(AQ) || !has(FW)) T.skip('ask', 'data/processed/aqeedah.jsonl or fatwas.jsonl absent')
    else {
      let aq = 0
      for await (const _ of lines(AQ)) aq++
      let fw = 0
      for await (const r of lines(FW)) if (r.general === true || r.general === 'True' || r.general === 1) fw++
      each('ask', 'aqeedah', aq, () => 'arabicOnly')
      each('ask', 'fatwa', fw, () => 'arabicOnly')
    }
  }

  // == cards: «اصنع كروت» (web/src/v2/cards/decks.ts). The cards repeat the screens' texts (counted under their
  // kinds); what is the cards' own: the hadith card's «grade · takhrij» line (the Arabic row's, in every language),
  // and the name card's title «اسم الله …» (Arabic in every language).
  // The «grade · takhrij» line: the Arabic row's, with the language row's own wording or the reviewed method 2 line
  // under it (web/src/v2/cards/decks.ts, add-on 0072-add163 §ب).
  if (hd) {
    for (const [id, a] of arRows) if (!a.weak && (a.grade || a.attribution)) each('cards', 'hadithBy', 1, (l) => lineCls(l, a, hasTr(l, id) ? trOf(l, id) : null) ?? 'arabicOnly')
  } else T.notes.push('cards: the hadith cards not counted (data/processed/hadith.jsonl absent)')
  // The name card's title: the Arabic name, and since add-on 0072-add177 §3د its meaning in the reader's language under
  // it where data/names-i18n/<lang>.json has one (a human book's, or a reviewed method 2 row: scripts/names/i18n-build.mjs).
  {
    const gloss = Object.fromEntries(NON_AR.map((l) => [l, has(P(`data/names-i18n/${l}.json`)) ? readJson(P(`data/names-i18n/${l}.json`)).meaning : {}]))
    for (const e of readJson(P('data/names-daily.json')).entries) each('cards', 'nameTitle', 1, (l) => (gloss[l][String(e.n)] ? (gloss[l][String(e.n)].human ? 'human' : 'machine') : 'arabicOnly'))
  }

  // == native strings: widgets, notifications, Siri (web/ios/App/App/<tag>.lproj, web/android/.../values-xx). ========
  // A key the language's file lacks falls back: on Android to values/ (Arabic), on iOS to the development region (en).
  const IOS = P('web/ios/App/App')
  const RES = P('web/android/app/src/main/res')
  const iosDir = (code) => (code === 'zh' ? 'zh-Hans' : code === 'uz' ? 'uz-Cyrl' : code === 'ku' ? 'ckb' : code === 'tl' ? 'fil' : code)
  const andDir = (code) => (code === 'ar' ? 'values' : code === 'id' ? 'values-in' : code === 'zh' ? 'values-b+zh+Hans' : code === 'uz' ? 'values-b+uz+Cyrl' : code === 'ku' ? 'values-b+ckb' : code === 'tl' ? 'values-b+fil' : `values-${code}`)
  const iosStrings = (f) => {
    if (!has(f)) return null
    const out = {}
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/^\s*"((?:[^"\\]|\\.)*)"\s*=\s*"((?:[^"\\]|\\.)*)"\s*;/gm)) out[m[1]] = m[2]
    return out
  }
  const andStrings = (f) => {
    if (!has(f)) return null
    const out = {}
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/<string\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)) out[m[1]] = m[2]
    return out
  }
  const nativeKind = (platform, file, key) => {
    if (platform === 'ios' && file === 'AppShortcuts.strings') return 'siri'
    if (platform === 'ios' && file === 'Localizable.strings' && /intent|shortcut|siri/i.test(key)) return 'siri'
    if (platform === 'ios' && file === 'InfoPlist.strings') return 'ui'
    if (platform === 'android' && file === 'alert_strings.xml') return 'notifications'
    return 'widgets'
  }
  if (!has(IOS) || !has(RES)) {
    T.skip('widgets', 'web/ios or web/android absent')
    T.skip('siri', 'web/ios absent')
  } else {
    const sets = [
      ...['AppShortcuts.strings', 'Countdown.strings', 'Localizable.strings', 'InfoPlist.strings'].map((f) => ({ platform: 'ios', file: f, read: (l) => iosStrings(path.join(IOS, `${iosDir(l)}.lproj`, f)) })),
      ...['widget_strings.xml', 'widget_names_strings.xml', 'alert_strings.xml'].map((f) => ({ platform: 'android', file: f, read: (l) => andStrings(path.join(RES, andDir(l), f)) })),
    ]
    for (const s of sets) {
      const ar = s.read('ar') ?? {}
      for (const l of LANGS) {
        const mine = s.read(l) ?? {}
        for (const key of Object.keys(ar)) {
          const kind = nativeKind(s.platform, s.file, key)
          const field = 'labels'
          const v = mine[key]
          if (l === 'ar') T.add(l, kind, field, 'human')
          else if (typeof v === 'string' && v.trim()) {
            T.add(l, kind, field, l === 'en' ? 'human' : 'machine')
            if (nonLatin(l)) {
              const left = latinLeft(v)
              if (left) T.leak(l, kind, field, 1, `${s.file}#${key}: ${left.join(' ')}`)
            }
          } else T.add(l, kind, field, s.platform === 'android' ? 'arabicOnly' : l === 'en' ? 'arabicOnly' : 'englishOnly')
        }
      }
    }
  }
  // The words the iPhone's widgets carry in Swift itself (add-on 0072-add160 §ج3; scripts/i18n/native-swift.ts): the
  // gallery, the controls and the «open the app» line before the app writes its data (Views.swift MWFallback, which
  // falls to Arabic for a language it lacks), and the prayer countdown's Live Activity, control and Siri replies
  // (Shared/PrayerCountdown.swift CountdownText, the same). Counted per string of the Arabic entry.
  if (has(IOS)) {
    const swiftTable = (file, re) => {
      const f = path.join(IOS, '..', file)
      if (!has(f)) return null
      const out = {}
      for (const m of fs.readFileSync(f, 'utf8').matchAll(re)) out[m[1]] = [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"(\s*:)?/g)].filter((x) => !x[2]).map((x) => x[1]) // the values, not the keys
      return out
    }
    const tables = [
      { file: 'MuslimWidgets/Views.swift', field: 'fallback', re: /^ {8}"([a-z]{2})": Strings\(openApp: ([\s\S]*?\]\)),$/gm },
      { file: 'MuslimWidgets/Views.swift', field: 'controls', re: /^ {8}"([a-z]{2})": (\["ctlCount"[\s\S]*?\]\]),$/gm },
      { file: 'Shared/PrayerCountdown.swift', field: 'countdown', re: /^ {8}"([a-z]{2})": Words\(([\s\S]*?)\),$/gm },
    ]
    for (const t of tables) {
      const rows = swiftTable(t.file, t.re)
      if (!rows?.ar) {
        T.notes.push(`widgets: ${t.file} ${t.field} not found`)
        continue
      }
      const n = rows.ar.length
      for (const l of LANGS) {
        const own = rows[l]?.filter((v) => v.trim()).length ?? 0
        if (l === 'ar') T.add(l, 'widgets', t.field, 'human', n)
        else {
          if (own) T.add(l, 'widgets', t.field, l === 'en' ? 'human' : 'machine', Math.min(own, n))
          if (n > own) T.add(l, 'widgets', t.field, 'arabicOnly', n - own)
          if (own && nonLatin(l))
            for (const v of rows[l]) {
              const left = latinLeft(v.replace(/\{[a-z]\}/g, ''))
              if (left) T.leak(l, 'widgets', t.field, 1, `${t.file}#${t.field}: ${left.join(' ')}`)
            }
        }
      }
    }
  }

  // The widgets' content (web/src/native/widget-data.ts, widget-names.ts): the name's readings, the salaf saying, and
  // the tasbih's words, Arabic in every language; the name widget's evidence ayah and hadith carry their meaning
  // (counted under names). Since decision 17 (decisions-1.3) the day's ayah carries its human meaning in the content
  // language under the Arabic (the reader's own: QuranEnc or the Ayat archive, else Sahih International in English),
  // and the day's hadith HadeethEnc's row in that language where the language has HadeethEnc.
  each('widgets', 'content', 1, (l) => (entry[l].meanings ? 'human' : 'englishOnly'))
  each('widgets', 'content', 1, (l) => (entry[l].hadeethenc ? 'human' : 'arabicOnly'))
  each('widgets', 'content', 3, () => 'arabicOnly')

  // Notifications' own content (web/src/native/reminders.ts hadithLines): the three reminders' quotes with the
  // language's HadeethEnc title when data/reminders.json has it, then grade and takhrij in Arabic; Friday's quote in
  // Arabic in every language (sunnah.com's Arabic), with its grade line.
  {
    const rem = readJson(P('data/reminders.json')).hadiths
    for (const h of Object.values(rem)) {
      each('notifications', 'quote', 1, (l) => (h.quote?.[l] ? 'human' : 'arabicOnly'))
      // «gradeAr · attributionAr», with the reviewed method 2 line under it (web/src/native/reminders.ts)
      each('notifications', 'quote', 1, (l) => lineCls(l, { grade: h.gradeAr, attribution: h.attributionAr }, null) ?? 'arabicOnly')
    }
    const fri = readJson(P('data/reminder-friday.json')).friday
    each('notifications', 'quote', 1, () => 'arabicOnly') // Friday: the quote (sunnah.com's Arabic)
    each('notifications', 'quote', 1, (l) => lineCls(l, { grade: fri?.gradeAr }, null) ?? 'arabicOnly') // its grade line
  }

  // == store: the store pages as prepared (outside git): App Store (name, subtitle, description, keywords, what's new,
  // screenshots) and Google Play (title, short, full, release notes, screenshots). The default of both is Arabic, so a
  // missing field shows Arabic. Arabic and English: ours; the rest: machine translations.
  {
    const STORE = path.join(storeRoot, 'relay/w1/0072-store')
    const OUT = path.join(storeRoot, 'out')
    if (!has(STORE) || !has(OUT)) T.skip('store', `store files not found under ${storeRoot} (relay/w1/0072-store, out/)`)
    else {
      const dirs = fs.readdirSync(STORE)
      const asDir = (l) => dirs.find((d) => d.split('-')[0] === l && has(path.join(STORE, d, 'description.txt')))
      const playDirs = has(path.join(STORE, 'play/listing')) ? fs.readdirSync(path.join(STORE, 'play/listing')) : []
      const playDir = (l) => playDirs.find((d) => d.split('-')[0] === l)
      const listing = has(path.join(OUT, 'store/listing.md')) ? fs.readFileSync(path.join(OUT, 'store/listing.md'), 'utf8') : ''
      const wn = has(path.join(OUT, 'release-1.2/whats-new.md')) ? fs.readFileSync(path.join(OUT, 'release-1.2/whats-new.md'), 'utf8') : ''
      const wnHas = (l) => {
        const tags = { en: 'en-US', ur: 'ur-PK', fr: 'fr-FR', es: 'es-ES', bn: 'bn-BD', zh: 'zh-Hans', de: 'de-DE', pt: 'pt-BR', ar: 'ar-SA', tr: 'tr', hi: 'hi', id: 'id', ms: 'ms', ru: 'ru', it: 'it', ja: 'ja', th: 'th', vi: 'vi', ta: 'ta', ml: 'ml' }
        const playTags = { fa: 'fa', sw: 'sw', am: 'am', tl: 'fil', az: 'az-AZ' }
        if (tags[l] && wn.includes(`(App Store: \`${tags[l]}`)) return 'both'
        if (playTags[l] && wn.includes(`Google Play: \`${playTags[l]}\``)) return 'play'
        return null
      }
      const shots = (p, l) => has(path.join(OUT, 'release-1.2/shots', p, l))
      const read = (f) => (has(f) ? fs.readFileSync(f, 'utf8') : '')
      for (const l of LANGS) {
        const st = entry[l].store
        const cls = (present) => (present ? (l === 'ar' || l === 'en' ? 'human' : 'machine') : 'arabicOnly')
        const scan = (field, text) => {
          if (!text || !nonLatin(l)) return
          const left = latinLeft(text)
          if (left) T.leak(l, 'store', field, 1, left.slice(0, 6).join(' '))
        }
        // App Store
        const d = asDir(l)
        const asText = (f) => (l === 'ar' || l === 'en' ? listing.length > 0 : !!d && read(path.join(STORE, d, f)).trim().length > 0)
        for (const f of ['name.txt', 'subtitle.txt', 'description.txt', 'keywords.txt']) {
          const present = st.appStore && asText(f)
          T.add(l, 'store', 'appStore', l === 'ar' ? 'human' : cls(present))
          if (d) scan('appStore', read(path.join(STORE, d, f)))
        }
        const w = wnHas(l)
        T.add(l, 'store', 'appStore', l === 'ar' ? 'human' : cls(st.appStore && w === 'both'))
        T.add(l, 'store', 'appStore', l === 'ar' ? 'human' : cls(st.appStore && shots('ios', l)))
        // Google Play
        const pd = playDir(l)
        for (const f of ['title.txt', 'short.txt', 'full.txt']) {
          const t = pd ? read(path.join(STORE, 'play/listing', pd, f)) : ''
          T.add(l, 'store', 'play', l === 'ar' ? 'human' : cls(st.googlePlay && t.trim().length > 0))
          scan('play', t)
        }
        T.add(l, 'store', 'play', l === 'ar' ? 'human' : cls(st.googlePlay && !!w))
        T.add(l, 'store', 'play', l === 'ar' ? 'human' : cls(st.googlePlay && shots('android', l)))
        if (!st.appStore && !st.googlePlay && l !== 'ar') T.viaAdd(l, 'store:no-slot-in-either-store')
      }
      T.notes.push('store: measured from the prepared files (relay/w1/0072-store, out/store/listing.md, out/release-1.2), not from the live stores')
    }
  }

  // == ui: the interface strings (scripts/i18n/complete.ts), the quotes it does not count (scripts/i18n/hadith-langs.json:
  // the sunan's, whose English is shown where HadeethEnc lacks the language), dates and times through Intl, the
  // reciters' names, the located city's name, and Latin left in the packs and the ten's inline texts.
  {
    const HL = readJson(P('scripts/i18n/hadith-langs.json'))
    const uiQuotes = Object.entries(HL.quotes).filter(([k]) => !/^data\/(fasting-days|reminders)\.json/.test(k))
    for (const [, id] of uiQuotes) each('ui', 'quotes', 1, (l) => (l === 'en' || (HL.langs[id] ?? []).includes(l) ? 'human' : 'englishOnly'))

    // dates and times: the Hijri date as the day card writes it (web/src/v2/home/hijri-disc.ts) and a time
    // (web/src/v2/daily/format.ts timeOf), through Node's ICU with the app's own locale and time options (web/src/i18n/digits.ts)
    let numberLocale = null
    let timeOptions = null
    try {
      ;({ numberLocale, timeOptions } = await import(pathToFileURL(P('web/src/i18n/digits.ts')).href))
    } catch {
      T.notes.push('ui: dates not checked (web/src/i18n/digits.ts could not be loaded by Node)')
    }
    if (numberLocale) {
      const at = new Date(Date.UTC(2026, 10, 11, 14, 30))
      for (const l of LANGS.filter(nonLatin)) {
        const hijri = new Intl.DateTimeFormat(numberLocale(l, { ca: 'islamic-umalqura' }), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(at)
        // the app's own options (digits.ts timeOptions: CLDR's day periods where its AM and PM are Latin letters)
        const time = new Intl.DateTimeFormat(numberLocale(l), { timeZone: 'Asia/Riyadh', ...timeOptions(numberLocale(l)) }).format(at)
        for (const [what, t] of [
          ['hijri', hijri],
          ['time', time],
        ]) {
          const left = latinLeft(t)
          if (left) T.leak(l, 'ui', 'intl', 1, `${what}: ${t}`)
        }
      }
    }
    // reciters (web/src/config/recitation.json and recitation-more.json, the ones added in 1.3 by add-on 0072-add160 §ب3;
    // reciter-names.json): the language's names, else English
    const moreRec = has(P('web/src/config/recitation-more.json')) ? readJson(P('web/src/config/recitation-more.json')).reciters : []
    const rec = [...readJson(P('web/src/config/recitation.json')).reciters, ...moreRec]
    const rn = readJson(P('web/src/config/reciter-names.json')).names
    for (const l of LANGS.filter(nonLatin)) {
      let n = 0
      let ex = ''
      for (const r of rec) {
        const name = l === 'ar' ? r.name.ar : (rn[l]?.[String(r.read)] ?? r.name.en)
        // (a row that is no name, a page's search words in its place, is not read either)
        if (latinLeft(name) || !isName(name)) {
          n++
          ex ||= name
        }
      }
      T.leak(l, 'ui', 'reciters', n, ex)
    }
    // the located city (web/src/v2/daily/place.tsx cityName): GeoNames' Arabic name in Arabic; since decision 13
    // (decisions-1.3) its name in the reader's language where GeoNames has one (public/geo/names/<lang>.json, by the
    // list's row index), else its own name. Riyadh stands for the list: a leak where the language has no name for it.
    const cityFile = P('web/public/geo/cities.json')
    const riyadh = has(cityFile) ? readJson(cityFile).rows.findIndex((r) => r[0] === 'Riyadh' && r[4] === 'SA') : -1
    for (const l of LANGS.filter((x) => nonLatin(x) && x !== 'ar')) {
      const f = P(`web/public/geo/names/${l}.json`)
      const local = riyadh >= 0 && has(f) ? readJson(f).names?.[riyadh] : null
      if (!local || latinLeft(local)) T.leak(l, 'ui', 'city', 1, 'GeoNames ascii name (Riyadh)')
    }
    // Latin in the packs (web/src/i18n/packs/<code>.json) of the languages not written in Latin letters
    for (const l of LANGS.filter((x) => nonLatin(x) && entry[x].strings === 'pack')) {
      const f = P(`web/src/i18n/packs/${l}.json`)
      if (!has(f)) continue
      const walk = (o, key = '') => {
        if (typeof o === 'string') {
          const left = latinLeft(o)
          if (left) T.leak(l, 'ui', 'latin', 1, `${key}: ${left.slice(0, 4).join(' ')}`)
        } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!k.startsWith('_') && k !== 'dir' && !CREDIT.test(k)) walk(v, k)
      }
      walk(readJson(f))
    }
  }
  if (ui) {
    // the interface's completeness, and the ten's inline texts for Latin left (ar, ur, bn, hi)
    const vn = P('worker/node_modules/.bin/vite-node')
    const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR ?? '/tmp', 'lang-barrier-'))
    let complete = null
    if (has(vn)) {
      const out = path.join(tmp, 'complete.json')
      const r = spawnSync(vn, ['../scripts/i18n/complete-cli.ts', '--', '--quiet', '--json', out], { cwd: P('worker'), encoding: 'utf8' })
      if (r.status === 0 && has(out)) complete = readJson(out)
      else T.notes.push(`ui: scripts/i18n/complete-cli.ts failed (${(r.stderr || '').split('\n').find((x) => /Error/.test(x)) ?? r.status})`)
    } else T.notes.push('ui: worker/node_modules/.bin/vite-node absent; the interface strings not counted')
    if (complete) {
      for (const r of complete) {
        if (!T.rows[r.lang]) continue
        const gaps = r.gaps.length
        T.add(r.lang, 'ui', 'strings', r.lang === 'en' ? 'human' : 'machine', r.total - gaps)
        T.add(r.lang, 'ui', 'strings', 'englishOnly', gaps)
      }
      // Arabic: the original
      const arTotal = complete.find((r) => r.lang === 'en')?.total ?? 0
      T.add('ar', 'ui', 'strings', 'human', arTotal)
    }
    for (const l of ['ar', 'ur', 'bn', 'hi']) {
      const out = path.join(tmp, `inv-${l}.json`)
      const r = spawnSync(process.execPath, [P('scripts/i18n/inventory.mjs'), l, out], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, NODE_PATH: [P('web/node_modules'), P('worker/node_modules')].join(path.delimiter) } })
      if (r.status !== 0 || !has(out)) {
        T.notes.push(`ui: scripts/i18n/inventory.mjs ${l} failed; its inline texts not checked for Latin`)
        continue
      }
      for (const s of readJson(out).strings) {
        // worker/src/explain.ts: the model's prompt (its language names and terms), never on the screen; a language's
        // own name as a button writes it («English» in the Arabic lesson's language button), as the picker does
        if (!s.text || s.missing || /recitation\.json#reciters/.test(s.id) || /\/dir$/.test(s.id) || CREDIT.test(s.id) || /^worker\/src\/explain\.ts#/.test(s.id) || ENDONYMS.has(s.text.trim())) continue
        const left = latinLeft(s.text)
        if (left && !(l !== 'ar' && s.text === s.en)) T.leak(l, 'ui', 'latin', 1, `${s.id}: ${left.slice(0, 4).join(' ')}`)
      }
    }
    fs.rmSync(tmp, { recursive: true, force: true })
  } else T.skip('ui.strings', '--no-ui: the interface strings have their own gate (worker/test/langs-complete-0072-add157.test.ts)')

  return finish(T, LANGS)
}

function finish(T, LANGS) {
  const rows = T.rows
  const totals = Object.fromEntries(KINDS.map((k) => [k, emptyCell()]))
  for (const l of LANGS)
    for (const [k, c] of Object.entries(rows[l])) {
      for (const f of [...CLASSES, 'total', 'latinLeak']) totals[k][f] += c[f]
      c.barrier = c.englishOnly + c.arabicOnly
      for (const fc of Object.values(c.fields)) fc.barrier = fc.englishOnly + fc.arabicOnly
    }
  for (const c of Object.values(totals)) c.barrier = c.englishOnly + c.arabicOnly
  const langTotals = Object.fromEntries(
    LANGS.map((l) => {
      const t = emptyCell()
      for (const c of Object.values(rows[l])) for (const f of [...CLASSES, 'total', 'latinLeak']) t[f] += c[f]
      t.barrier = t.englishOnly + t.arabicOnly
      return [l, t]
    }),
  )
  return {
    about: 'scripts/audit/lang-barrier.mjs: «تدقيق عائق اللغة» (add-on 0072-add160 §أ). barrier = englishOnly + arabicOnly; absent = shown in Arabic and not at all in the language; latinLeak apart.',
    langs: LANGS,
    kinds: KINDS,
    rows,
    langTotals,
    kindTotals: totals,
    via: T.via,
    examples: T.examples,
    close: CLOSE,
    skipped: T.skipped,
    notes: T.notes,
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The ratchet.

/** The counts the baseline holds: per language and kind, the four RATCHET counts. */
export function baselineOf(result) {
  const counts = {}
  for (const l of result.langs) {
    counts[l] = {}
    for (const [k, c] of Object.entries(result.rows[l])) counts[l][k] = Object.fromEntries(RATCHET.map((f) => [f, c[f]]))
  }
  return counts
}

/** Every count above the baseline (a measured kind only), and every one below it (the baseline can be lowered). */
export function compare(result, baseline) {
  const above = []
  const below = []
  const skipped = new Set(result.skipped.map((s) => s.kind))
  for (const l of result.langs)
    for (const [k, c] of Object.entries(result.rows[l])) {
      if (skipped.has(k)) continue
      const b = baseline.counts?.[l]?.[k]
      for (const f of RATCHET) {
        const was = b?.[f] ?? 0
        if (c[f] > was) above.push({ lang: l, kind: k, count: f, now: c[f], baseline: was })
        // without the interface run (--no-ui), the ui kind is partly measured: lower, never a line to lower
        else if (c[f] < was && !(k === 'ui' && skipped.has('ui.strings'))) below.push({ lang: l, kind: k, count: f, now: c[f], baseline: was })
      }
    }
  return { above, below }
}

// ---------------------------------------------------------------------------------------------------------------
// The command line.

function table(result) {
  const out = []
  const cols = ['total', 'human', 'machine', 'englishOnly', 'arabicOnly', 'absent', 'latinLeak']
  out.push(`lang kind          ${cols.map((c) => c.padStart(11)).join('')}`)
  for (const l of result.langs)
    for (const k of result.kinds) {
      const c = result.rows[l][k]
      if (!c) continue
      out.push(`${l.padEnd(4)} ${k.padEnd(13)} ${cols.map((f) => String(c[f]).padStart(11)).join('')}`)
    }
  out.push('')
  out.push('barrier (englishOnly + arabicOnly) per kind, all languages:')
  for (const k of result.kinds) {
    const c = result.kindTotals[k]
    if (c.total || c.latinLeak) out.push(`  ${k.padEnd(13)} ${String(c.barrier).padStart(9)}   absent ${c.absent}   latinLeak ${c.latinLeak}`)
  }
  return out.join('\n')
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)
if (isMain) {
  const args = process.argv.slice(2)
  const val = (k) => {
    const i = args.indexOf(k)
    return i >= 0 ? args[i + 1] : undefined
  }
  const result = await audit({ ui: !args.includes('--no-ui'), storeRoot: val('--store-root') ? path.resolve(val('--store-root')) : ROOT })
  if (!args.includes('--quiet')) console.log(table(result))
  for (const s of result.skipped) console.log(`skipped ${s.kind}: ${s.why}`)
  for (const n of result.notes) console.log(`note: ${n}`)
  const out = val('--out')
  if (out) fs.writeFileSync(out, JSON.stringify(result, null, 1) + '\n')
  const bfile = val('--baseline') ? path.resolve(val('--baseline')) : BASELINE
  if (args.includes('--write-baseline')) {
    const counts = baselineOf(result)
    // the reasons written for a line raised once (`_raised`) stay with the file
    const raised = has(bfile) ? (readJson(bfile)._raised ?? []) : []
    fs.writeFileSync(
      bfile,
      JSON.stringify(
        {
          _about:
            'scripts/audit/lang-barrier.mjs --write-baseline: per language and kind, the counts the ratchet holds (englishOnly, arabicOnly, absent, latinLeak; add-on 0072-add160 §أ). --strict fails when a count rises above its line here; lower a line when its count falls. The target is zero.',
          ...(raised.length ? { _raised: raised } : {}),
          written: new Date().toISOString().slice(0, 10),
          skipped: result.skipped,
          counts,
        },
        null,
        1,
      ) + '\n',
    )
    console.log(`baseline written: ${path.relative(ROOT, bfile)}`)
  }
  if (args.includes('--strict')) {
    if (!has(bfile)) {
      console.error(`no baseline at ${path.relative(ROOT, bfile)}`)
      process.exit(1)
    }
    const { above, below } = compare(result, readJson(bfile))
    for (const x of above) console.error(`ABOVE  ${x.lang} ${x.kind} ${x.count}: ${x.now} > ${x.baseline}`)
    if (below.length) console.log(`${below.length} count(s) below the baseline: lower it with --write-baseline`)
    if (above.length) {
      console.error(`lang-barrier: ${above.length} count(s) above the baseline`)
      process.exit(1)
    }
    console.log('lang-barrier: no count above the baseline')
  }
}
