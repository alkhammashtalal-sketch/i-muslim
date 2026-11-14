// Method 2, set 2 (CLAUDE.md §1 «الطريقة 2»; add-on 0072-add160 §أ5): «من أقوال السلف» in each of the 31 languages
// other than Arabic — the meaning of each saying, marked «ترجمة آلية», with the Arabic beside it always.
//
//   node scripts/translate/build-salaf.mjs [--from <dir>] [lang …]
//
// The card (web/src/v2/daily/salaf/SalafCard.tsx) shows: its title, the topic, the saying (the narrator's gloss in a
// lighter ink), «قال فلان», the source line («الزهد» للإمام أحمد بن حنبل، ص99), the Shamela link, and «ثبوت الإسناد» /
// «التوضيح» (with Ibn Rajab's or the sayer's own explanation quoted on five cards). One row per text it shows:
//   salaf-<n>.text     the saying: our translation (Claude Opus), with its back-translation into English;
//   salaf-<n>.explain  «قال …: «…»»: the explanation quoted on the card, translated the same way;
//   salaf-<n>.topic, .sayer, .source, salaf.label.*: composed from the language's glossary (names by their usual
//                      spelling, the books' titles transliterated, the topics and labels translated).
// A saying that quotes an ayah (card 37, al-Muzzammil 8) gives the ayah by the human translation of its meaning the app
// shows in that language (QuranEnc, or KSU for English, Malay and Bengali), taken from our data, never translated
// (`humanQuotes`). The sayings and explanations are written once and stored here (`--from` reads the first drafts);
// the composed rows are made again from the glossary. Checked by scripts/translate/check.mjs.
import fs from 'node:fs'
import path from 'node:path'
import { glossaryOf } from './build-grade-takhrij.mjs'
import { glossaryEntries, termsIn } from './check.mjs'
import { P, salafAttribution, salafCards, salafSource, SALAF_LABELS, targetLangs } from './sources.mjs'

export const OUT_DIR = P('data/method2/salaf')

// A saying HadeethEnc gives in its own human translations (CLAUDE.md §1, rule 1: the human translation first; add-on
// 0072-add163, the coordinator's choice under Talal's mandate): card 35 is Ibn ʿUmar's own words, which al-Bukhari
// narrates after the hadith «كن في الدنيا كأنك غريب» (HadeethEnc 4704, Sahih al-Bukhari 6416). In each language whose
// HadeethEnc row has it, the card shows that row's wording of Ibn ʿUmar's words, verbatim and attributed, instead of
// ours (HadeethEnc's order and wording: «إذا أمسيت» before «إذا أصبحت», «خذ من»; the Arabic card keeps the Hilya's).
// Each excerpt is named by where it starts and ends in the row and taken from data/processed as it is; a language with
// no row keeps our marked translation.
export const HUMAN_SAYINGS = {
  35: {
    hadith: '4704',
    excerpts: {
      en: ['If you reach the evening', 'for your death.'],
      ur: ['جب تم شام کرو', 'تيارى كرلو'],
      id: ['Ketika berada di sore hari', 'masa meninggalmu.'],
      ms: ['Apabila engkau berada pada waktu petang', 'matimu.'],
      tr: ['Akşama erdin mi', 'ölümün için hazırlık yap.'],
      fr: ['Lorsque tu arrives au soir', 'avant de mourir.'],
      es: ['Si alcanzas la noche', 'te llegue la muerte'],
      bn: ['তুমি সন্ধ্যায় উপনীত হলে ', 'মৃত্যুর জন্য প্রস্তুতি লও।'],
      hi: ['जब तुम शाम करो', 'कुछ तैयारी कर लो।'],
      fa: ['چون شب را درک نمودی', '[توشه] برگیر'],
      ps: ['كله دې چې ماښام کړ', 'غنیمت وګڼه.'],
      ku: ['ئەگەر ئێوارەت بەسەردا هات', 'بۆ کاتی مردنت'],
      zh: ['当你到了夜晚时', '死亡前的生命。'],
      ta: ['நீ மாலையை அடைந்தால்', 'எடுத்துக்கொள்!'],
      ml: ['വൈകുന്നേരമായാൽ', 'നീ സമ്പാദിക്കുക.'],
      ja: ['夕には朝を待つな。', 'あなたの死にあてよ。'],
      vi: ['Nếu ngươi đang ở buổi chiều', 'cái chết của ngươi.'],
      th: ['ถ้าชีวิตของเจ้าถึงยามกลางคืนแล้ว', 'ก่อนที่ความตายจะมาถึง'],
      tl: ['Kapag ginabi ka', 'para sa kamatayan mo.'],
      bs: ['Kada omrkneš', 'pripremi za smrt.'],
      az: ['Axşama çıxdığın zaman', 'hazırlıq gör.'],
      uz: ['Кун ботса', 'ҳаётингни ғанимат бил'],
      de: ['Wenn du den Abend erlebst', 'für deinen Tod.'],
      sw: ['Ukishinda mchana', 'kwa ajili ya kifo chako.'],
      ha: ['Idan ka kai maraice', 'daga rayuwarka dan mutuwarka.'],
      ru: ['Когда настанет вечер', 'до наступления смерти'],
      am: ['ስታመሽ ንጋትን አትጠብቅ', 'ለሞትህ ስንቅ ያዝ።'],
      pt: ['Quando entardecer', 'antes da sua morte.'],
    },
  },
}

/** The words between `start` and `end` (both included) in `text`, exactly; null when either is not there once. */
export function excerpt(text, [start, end]) {
  const a = text.indexOf(start)
  if (a < 0 || text.indexOf(start, a + 1) >= 0) return null
  const b = text.indexOf(end, a)
  if (b < 0) return null
  return text.slice(a, b + end.length)
}

/** HadeethEnc's rows of the hadiths HUMAN_SAYINGS names: id → lang → text (data/processed/hadith.jsonl). */
export function readHumanSayings() {
  const want = new Set(Object.values(HUMAN_SAYINGS).map((h) => h.hadith))
  const out = {}
  for (const l of fs.readFileSync(P('data/processed/hadith.jsonl'), 'utf8').split('\n')) {
    const m = l.match(/"id":"?(\d+)"?/)
    if (!m || !want.has(m[1])) continue
    const r = JSON.parse(l)
    ;(out[String(r.id)] ??= {})[r.lang] = r.hadeeth
  }
  return out
}

/** The card's saying as HadeethEnc's human row gives it in `lang`, or null (HUMAN_SAYINGS). */
function humanSaying(lang, c, hadeethenc) {
  const h = HUMAN_SAYINGS[c.n]
  const span = h?.excerpts[lang]
  if (!span || !hadeethenc) return null
  const text = hadeethenc[h.hadith]?.[lang]
  const tr = text ? excerpt(text, span) : null
  if (!tr) throw new Error(`${lang}: card ${c.n}: the excerpt of HadeethEnc ${h.hadith} is not in its row`)
  const en = excerpt(hadeethenc[h.hadith]?.en ?? '', HUMAN_SAYINGS[c.n].excerpts.en)
  return {
    id: `salaf-${c.n}.text`,
    ar: c.text,
    tr,
    glossaryTerms: [],
    backTranslation: en ?? '',
    humanSource: { kind: 'hadeethenc', hadith: h.hadith, lang, url: `https://hadeethenc.com/${lang}/browse/hadith/${h.hadith}`, what: "Ibn ʿUmar's words after the hadith, as HadeethEnc translates them (al-Bukhari 6416); its order and wording, verbatim" },
    status: 'human',
    reviewer: null,
    mark: 'human',
  }
}
const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`)

/** The glossary key whose Arabic is exactly `ar` among `prefix` keys. */
function keyOf(gl, prefix, ar) {
  const k = Object.keys(gl.terms).find((k) => k.startsWith(prefix) && (gl.terms[k].ar === ar || (gl.terms[k].arForms ?? []).includes(ar)))
  if (!k) throw new Error(`${gl.lang}: no glossary term ${prefix}* for «${ar}»`)
  return k
}

/** «ج3 - ص65» → vol. 3, p. 65; «ص99» → p. 99. */
function volPage(gl, vp, back) {
  const t = (k) => (back ? gl.templates[k].back : gl.templates[k].t)
  const m = vp.match(/^ج\s*(\d+)\s*-\s*ص\s*(\d+)$/)
  if (m) return fill(t('volPage'), { v: m[1], p: m[2] })
  const p = vp.match(/^ص\s*(\d+)$/)
  if (p) return fill(t('page'), { p: p[1] })
  throw new Error(`vol_page «${vp}»`)
}

/** Reads a first-draft table: «n<TAB>text<TAB>back», «n.explain<TAB>…», «n.gloss<TAB>…», «n.ayah<TAB>source_key<TAB>text». */
function readDraft(file) {
  const d = {}
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const [k, a, b] = line.split('\t')
    d[k] = { a, b }
  }
  return d
}

export function buildLang(lang, draft, old, hadeethenc = null) {
  const gl = glossaryOf(lang)
  const entries = glossaryEntries(gl)
  const tpl = (k, vars, back = false) => fill(back ? gl.templates[k].back : gl.templates[k].t, vars)
  const term = (k, back = false) => (back ? gl.terms[k].back : gl.terms[k].render)
  const oldRow = new Map((old?.rows ?? []).map((r) => [r.id, r]))
  const used = (ar, extra = []) => [...new Set([...termsIn(ar, entries).map((e) => e.key), ...extra])].sort()
  // the rows composed from the glossary alone (labels, topic, «قال …», the source line) are as reviewed as the glossary
  const mark = gl.status === 'reviewed' && gl.reviewer ? { status: 'reviewed', reviewer: gl.reviewer, mark: 'machine' } : { status: 'draft', reviewer: null, mark: 'machine' }
  const draftMark = { status: 'draft', reviewer: null, mark: 'machine' }
  // a term added after the review (`status: "draft"` on the term itself: the topics and sayers of salaf batch 1,
  // decisions-1.3 #38) keeps every row it composes in draft until the independent review clears the term
  // and a term cleared by a later review names its reviewer (`reviewer` on the term: opus-independent for that batch,
  // decisions-1.3 #39), so the rows it composes carry that name rather than the glossary's first reviewer
  const markOf = (keys) => {
    if (keys.some((k) => gl.terms[k]?.status === 'draft')) return draftMark
    const by = keys.map((k) => gl.terms[k]?.reviewer).find(Boolean)
    return by && mark.status === 'reviewed' ? { ...mark, reviewer: by } : mark
  }
  const rows = []
  const authored = (id, ar, fromDraft) => {
    const o = oldRow.get(id)
    if (o && o.ar === ar && o.status === 'reviewed') return o
    if (fromDraft) return fromDraft
    if (o && o.ar === ar) return o
    throw new Error(`${lang}: no translation for ${id}`)
  }
  for (const key of Object.keys(SALAF_LABELS)) {
    const ar = SALAF_LABELS[key]
    rows.push({ id: `salaf.label.${key}`, ar, tr: term(`label.${key}`), glossaryTerms: [`label.${key}`], backTranslation: term(`label.${key}`, true), ...mark })
  }
  for (const c of salafCards()) {
    const tk = keyOf(gl, 'topic.', c.topic)
    rows.push({ id: `salaf-${c.n}.topic`, ar: c.topic, tr: term(tk), glossaryTerms: [tk], backTranslation: term(tk, true), ...markOf([tk]) })
    // the saying
    const d = draft?.[String(c.n)]
    let fromDraft = null
    if (d) {
      fromDraft = { id: `salaf-${c.n}.text`, ar: c.text, tr: d.a, glossaryTerms: used(c.text), backTranslation: d.b, ...draftMark }
      const g = draft[`${c.n}.gloss`]
      if (c.gloss && g) fromDraft.glossTr = g.a
      const ay = draft[`${c.n}.ayah`]
      if (ay) {
        const [sura, aya] = c.explain.id.replace('quran:', '').split(':').map(Number)
        fromDraft.humanQuotes = [{ kind: 'ayah', ref: `${sura}:${aya}`, sura, aya, sourceKey: ay.a, source: ay.a === 'sahih_international' ? 'KSU (source أ): Sahih International' : `the ${ay.a} translation of the meanings in our data`, text: ay.b }]
      }
    }
    const human = humanSaying(lang, c, hadeethenc)
    const text = human ?? authored(`salaf-${c.n}.text`, c.text, fromDraft)
    rows.push(text)
    // «قال فلان»
    const sk = keyOf(gl, 's.name.', c.sayer)
    const sayerAr = salafAttribution(c)
    rows.push({ id: `salaf-${c.n}.sayer`, ar: sayerAr, tr: tpl('salafSaid', { name: term(sk) }), glossaryTerms: [sk, 'tpl.salafSaid'], backTranslation: tpl('salafSaid', { name: term(sk, true) }, true), ...markOf([sk]) })
    // the source line
    const bk = keyOf(gl, 's.book.', c.book_title)
    const ak = keyOf(gl, 's.author.', c.author_by)
    rows.push({
      id: `salaf-${c.n}.source`,
      ar: salafSource(c),
      tr: tpl('salafSource', { book: term(bk), author: term(ak), vp: volPage(gl, c.vol_page) }),
      glossaryTerms: [ak, bk, 'tpl.salafSource', /^ج/.test(c.vol_page) ? 'tpl.volPage' : 'tpl.page'],
      backTranslation: tpl('salafSource', { book: term(bk, true), author: term(ak, true), vp: volPage(gl, c.vol_page, true) }, true),
      ...markOf([ak, bk]),
    })
    // the explanation quoted on the card
    if (c.explain?.kind === 'quote' && c.explain.by && c.explain.text) {
      const ar = `قال ${c.explain.by}: «${c.explain.text}»`
      const q = draft?.[`${c.n}.explain`]
      const bykey = keyOf(gl, 's.name.', c.explain.by)
      const fd = q ? { id: `salaf-${c.n}.explain`, ar, tr: tpl('salafExplain', { name: term(bykey), q: q.a }), quoteTr: q.a, glossaryTerms: used(ar, [bykey, 'tpl.salafExplain']), backTranslation: tpl('salafExplain', { name: term(bykey, true), q: q.b }, true), ...draftMark } : null
      rows.push(authored(`salaf-${c.n}.explain`, ar, fd))
    }
  }
  return {
    set: 'salaf',
    lang,
    method: 'method-2',
    about:
      '«من أقوال السلف» (CLAUDE.md §1 الطريقة 2; add-on 0072-add160 §أ5): the meaning of each saying in this language, our translation (Claude Opus) from the Arabic of data/salaf-daily.json, marked «ترجمة آلية» and always shown beside the Arabic. `.text` and `.explain` rows are written once and kept; `.topic`, `.sayer`, `.source` and the labels are composed from scripts/translate/glossary/' +
      lang +
      '.json. `glossTr`: the part of the translation that renders the narrator\'s gloss (lighter ink). `humanQuotes`: a quoted ayah given by the human translation of its meaning from our data, never translated. Draft, for the independent review.',
    glossary: `scripts/translate/glossary/${lang}.json`,
    rows,
  }
}

async function main() {
  const args = process.argv.slice(2)
  const fi = args.indexOf('--from')
  const from = fi >= 0 ? args.splice(fi, 2)[1] : null
  const langs = args.length ? args : (await targetLangs()).map((l) => l.code)
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const hadeethenc = readHumanSayings()
  for (const l of langs) {
    const file = path.join(OUT_DIR, `${l}.json`)
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
    const df = from ? path.join(from, `${l}.salaf.tsv`) : null
    const draft = df && fs.existsSync(df) ? readDraft(df) : null
    const out = buildLang(l, draft, old, hadeethenc)
    fs.writeFileSync(file, JSON.stringify(out, null, 1).replace(/\[\n\s*("(?:[^"\\\n]|\\.)*",?\s*)+\]/g, (m) => JSON.stringify(JSON.parse(m))) + '\n')
    console.log(`${l}: ${out.rows.length} rows`)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
