// The world's languages list of the any-language layer (add-on 0072-add179 §1, add-on 0072-add181 §2 and §6), written to
// shared/world-langs.json, which the app, the Worker and the site read (shared/world-langs.ts):
//   - the 32 of shared/langs.ts first, «مراجَعة» (their interface and content are ours, reviewed, CLAUDE.md §4);
//   - then every language of the three sources' own lists (QuranEnc, HadeethEnc, IslamHouse), read from their APIs on
//     19 November 2026 (scripts/ingest/languages-world.mjs; the answers in data/raw/languages-world/<day>/, outside git;
//     the table in docs/languages-world.md on branch islamhouse-1.3-0072), by tier: A «كاملة» (QuranEnc and HadeethEnc),
//     B «القرآن والأساسيات» (QuranEnc alone), C «أي لغة» (neither);
//   - then the real languages none of the three lists (scripts/anylang/extra-langs.json), tier C.
// A language outside the 32 is listed (shown in the picker) only once it passed the model quality test
// (scripts/anylang/quality-results.json, written by scripts/anylang/quality-test.mjs), or when it is one of the 16 of
// add-on 0072-add216 §1 (extra-langs.json `englishUi`): listed with the English interface and no paid call of the layer
// (`englishUi`), its QuranEnc key outside /translations/list taken from that block (the survey of add212–add213). Codes are ISO 639 (639-1 where
// there is one, else 639-2/639-3), with no region or script subtag: no invented dialects.
// For each language: its names (its own, English, Arabic), its script (ISO 15924) and direction, its digits (CLDR's
// default numbering system for it, by Node's ICU; Latin digits where CLDR does not know it), the human translation of
// the meanings QuranEnc has in it, whether the app serves those meanings (data/served-langs.json), HadeethEnc's
// translations, IslamHouse's count of materials, and the default support language («لغة مساندة»): the language itself
// where the app serves its meanings, else the nearest one that has them (extra-langs.json `support`), English by default.
//   node scripts/anylang/world-langs-build.mjs [--raw data/raw/languages-world/2026-11-19]
import fs from 'node:fs'
import path from 'node:path'
import { LANG_REGISTRY } from '../../shared/langs.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d)
const RAW = path.resolve(ROOT, arg('--raw', 'data/raw/languages-world/2026-11-19'))
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const extra = readJson(path.join(ROOT, 'scripts/anylang/extra-langs.json'))
const served = readJson(path.join(ROOT, 'data/served-langs.json'))
const QUALITY_FILE = path.join(ROOT, 'scripts/anylang/quality-results.json')
const quality = fs.existsSync(QUALITY_FILE) ? readJson(QUALITY_FILE) : { langs: {} }

// ---------- The sources' own lists ----------
const qe = readJson(path.join(RAW, 'quranenc-translations.json')).translations
const he = readJson(path.join(RAW, 'hadeethenc-languages.json'))
const readme = fs.readFileSync(path.join(RAW, 'islamhouse-readme.md'), 'utf8')
const ihCounts = readJson(path.join(RAW, 'islamhouse-counts.json'))
// IslamHouse's directory: | n | native | `code` | ISO 639-x | Arabic | English |
const dir = [...readme.matchAll(/^\|\s*\d+\s*\|\s*([^|]+?)\s*\|\s*`([a-z-]+)`\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/gm)].map((m) => ({
  native: m[1].replace(/‎|‏/g, '').trim(),
  code: m[2],
  iso: m[3].trim(),
  ar: m[4].trim(),
  en: m[5].trim(),
}))
const ih = new Map(dir.map((d) => [d.code, d]))
// The count IslamHouse's API gives a code with no materials of its own: the whole catalogue's showall block (the same
// number for every such code), not that language's materials.
const counts = Object.values(ihCounts).filter((v) => typeof v === 'number')
const freq = new Map()
for (const v of counts) freq.set(v, (freq.get(v) ?? 0) + 1)
const CATALOGUE = [...freq].filter(([, n]) => n > 1).sort((a, b) => b[0] - a[0])[0]?.[0] ?? null
const ihCount = (c) => {
  const v = ihCounts[c]
  if (typeof v !== 'number' || v <= 0) return null
  return v === CATALOGUE ? null : v
}
const qeBy = new Map()
for (const t of qe) {
  const list = qeBy.get(t.language_iso_code) ?? []
  list.push(t.key)
  qeBy.set(t.language_iso_code, list)
}
const heSet = new Set(he.map((x) => x.code))
const heNative = new Map(he.map((x) => [x.code, x.native]))
const servedSet = new Set(served.langs.map((l) => l.code))
const ours = new Map(LANG_REGISTRY.map((l) => [l.code, l]))

// ---------- Script, direction, digits ----------
const RTL_SCRIPTS = new Set(['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Syrc', 'Adlm', 'Rohg', 'Mand', 'Samr'])
const SCRIPT_TESTS = [
  ['Arab', /\p{Script=Arabic}/u], ['Hebr', /\p{Script=Hebrew}/u], ['Thaa', /\p{Script=Thaana}/u], ['Nkoo', /\p{Script=Nko}/u],
  ['Cyrl', /\p{Script=Cyrillic}/u], ['Grek', /\p{Script=Greek}/u], ['Armn', /\p{Script=Armenian}/u], ['Geor', /\p{Script=Georgian}/u],
  ['Ethi', /\p{Script=Ethiopic}/u], ['Deva', /\p{Script=Devanagari}/u], ['Beng', /\p{Script=Bengali}/u], ['Guru', /\p{Script=Gurmukhi}/u],
  ['Gujr', /\p{Script=Gujarati}/u], ['Orya', /\p{Script=Oriya}/u], ['Taml', /\p{Script=Tamil}/u], ['Telu', /\p{Script=Telugu}/u],
  ['Knda', /\p{Script=Kannada}/u], ['Mlym', /\p{Script=Malayalam}/u], ['Sinh', /\p{Script=Sinhala}/u], ['Thai', /\p{Script=Thai}/u],
  ['Laoo', /\p{Script=Lao}/u], ['Khmr', /\p{Script=Khmer}/u], ['Mymr', /\p{Script=Myanmar}/u], ['Tibt', /\p{Script=Tibetan}/u],
  ['Olck', /\p{Script=Ol_Chiki}/u], ['Hang', /\p{Script=Hangul}/u], ['Jpan', /[\p{Script=Hiragana}\p{Script=Katakana}]/u],
  ['Hani', /\p{Script=Han}/u], ['Tfng', /\p{Script=Tifinagh}/u], ['Latn', /\p{Script=Latin}/u],
]
/** The script of a name written in it (the source's own spelling of the language). */
function scriptOfText(s) {
  for (const [code, re] of SCRIPT_TESTS) if (re.test(s)) return code
  return null
}
function cldrScript(code) {
  try {
    return new Intl.Locale(code).maximize().script ?? null
  } catch {
    return null
  }
}
function numberingOf(tag) {
  try {
    if (!Intl.NumberFormat.supportedLocalesOf([tag]).length) return 'latn'
    return new Intl.NumberFormat(tag).resolvedOptions().numberingSystem
  } catch {
    return 'latn'
  }
}
function cldrName(locale, code) {
  try {
    return new Intl.DisplayNames([locale], { type: 'language', fallback: 'none' }).of(code) ?? null
  } catch {
    return null
  }
}

// ---------- Rows ----------
const rows = []
const seen = new Set()
const excluded = new Set(Object.keys(extra.excluded).filter((k) => !k.startsWith('_')))
// add-on 0072-add216 §1: code → the QuranEnc key outside the list (null: the list has it)
const ENGLISH_UI = extra.englishUi?.langs ?? {}
const isEnglishUi = (code) => Object.hasOwn(ENGLISH_UI, code)
const fixes = extra.fixes ?? {}

function qualityOf(code) {
  const q = quality.langs?.[code]
  return q ? { pass: !!q.pass, score: q.score ?? null, why: q.why ?? null, model: q.model ?? null, reviewer: q.reviewer ?? null } : null
}

// The 32 first, «مراجَعة».
for (const l of LANG_REGISTRY) {
  const d = ih.get(l.code)
  const sourceTier = qeBy.has(l.code) && heSet.has(l.code) ? 'A' : qeBy.has(l.code) ? 'B' : heSet.has(l.code) ? 'C' : 'C'
  rows.push({
    code: l.code,
    english: l.english,
    native: l.native,
    ar: d?.ar ?? cldrName('ar', l.code) ?? l.english,
    tier: 'reviewed',
    sourceTier: l.code === 'ar' ? 'original' : sourceTier,
    script: l.code === 'zh' ? 'Hans' : l.code === 'ja' ? 'Jpan' : scriptOfText(l.native) ?? cldrScript(l.code) ?? 'Latn',
    dir: l.dir,
    tag: l.tag,
    numbering: l.numbering,
    quranenc: qeBy.get(l.code) ?? null,
    meanings: servedSet.has(l.code),
    hadeethenc: heSet.has(l.code),
    islamhouse: ihCount(l.code),
    support: l.code,
    origin: 'app',
    quality: null,
    englishUi: false,
    listed: true,
  })
  seen.add(l.code)
}

// Then the three sources' languages, then the extras.
const sourceCodes = [...new Set([...qeBy.keys(), ...heSet, ...Object.keys(ihCounts).filter((c) => ihCounts[c] > 0)])].sort()
const extraBy = new Map(extra.langs.map((x) => [x.code, x]))
for (const code of [...sourceCodes, ...extra.langs.map((x) => x.code)]) {
  if (seen.has(code) || excluded.has(code)) continue
  seen.add(code)
  const d = ih.get(code)
  const x = extraBy.get(code)
  const fx = fixes[code] ?? {}
  const native = x?.native ?? d?.native ?? heNative.get(code) ?? cldrName(code, code) ?? cldrName('en', code) ?? code
  const english = fx.english ?? x?.english ?? d?.en ?? cldrName('en', code) ?? code
  const ar = fx.ar ?? x?.ar ?? d?.ar ?? cldrName('ar', code) ?? english
  // the script the source itself writes the language's name in (IslamHouse's directory, HadeethEnc), else CLDR's
  const script = x?.script ?? scriptOfText(native) ?? cldrScript(code) ?? 'Latn'
  const qeKeys = qeBy.get(code) ?? (ENGLISH_UI[code] ? [ENGLISH_UI[code]] : null)
  const tier = qeKeys && heSet.has(code) ? 'A' : qeKeys ? 'B' : 'C'
  const meanings = servedSet.has(code)
  const support = meanings ? code : (x?.support ?? extra.support[code] ?? 'en')
  const q = qualityOf(code)
  rows.push({
    code,
    english,
    native,
    ar,
    tier,
    sourceTier: tier,
    script,
    dir: RTL_SCRIPTS.has(script) ? 'rtl' : 'ltr',
    tag: code,
    numbering: numberingOf(code),
    quranenc: qeKeys,
    meanings,
    hadeethenc: heSet.has(code),
    islamhouse: ihCount(code),
    support,
    origin: x ? 'extra' : 'sources',
    quality: q,
    englishUi: isEnglishUi(code),
    listed: q?.pass === true || isEnglishUi(code),
  })
}

for (const c of Object.keys(ENGLISH_UI)) {
  const r = rows.find((x) => x.code === c)
  if (!r || r.tier === 'reviewed') throw new Error(`englishUi ${c}: not a candidate of the list`)
  if (!r.quranenc) throw new Error(`englishUi ${c}: no QuranEnc key`)
  if (ENGLISH_UI[c] && qeBy.has(c)) throw new Error(`englishUi ${c}: the list has it; its key there, not ${ENGLISH_UI[c]}`)
}
for (const r of rows) {
  if (!/^[a-z]{2,3}$/.test(r.code)) throw new Error(`not an ISO 639 code: ${r.code}`)
  if (!servedSet.has(r.support)) throw new Error(`${r.code}: support language ${r.support} has no human meanings in the app`)
}

const byTier = (t, listed) => rows.filter((r) => r.tier === t && (listed === undefined || r.listed === listed)).length
const out = {
  _about:
    'The any-language layer\'s list (add-on 0072-add179 §1, add-on 0072-add181): written by scripts/anylang/world-langs-build.mjs from the sources\' own lists (read 19 November 2026), scripts/anylang/extra-langs.json and the model quality test (scripts/anylang/quality-results.json). Read through shared/world-langs.ts. `listed`: shown in the picker (the 32 always; any other once it passed the test, or with the English interface, `englishUi`, add-on 0072-add216 §1).',
  read: path.basename(RAW),
  quality: quality.about ? { about: quality.about, threshold: quality.threshold ?? null, ran: quality.ran ?? null } : null,
  counts: {
    reviewed: byTier('reviewed'),
    A: byTier('A'),
    B: byTier('B'),
    C: byTier('C'),
    listedA: byTier('A', true),
    listedB: byTier('B', true),
    listedC: byTier('C', true),
    candidates: rows.filter((r) => r.tier !== 'reviewed').length,
    listedBeyond32: rows.filter((r) => r.tier !== 'reviewed' && r.listed).length,
    englishUi: rows.filter((r) => r.englishUi).length,
  },
  langs: rows,
}
fs.writeFileSync(path.join(ROOT, 'shared/world-langs.json'), JSON.stringify(out, null, 1) + '\n')
// What the app and the Worker read (shared/world-langs.ts): the languages a reader can choose (the 32 and the listed
// ones), with what the first screen draws and routes by, defaults left out (the tag when it is the code, Latin digits,
// left to right); their English and Arabic names apart in shared/world-names.json, which the picker loads when opened
// and the Worker imports. The candidates, the sources' keys and the test's numbers stay in the full file above. All for
// the size budget of the app's first screen (worker/test/budget-0072-add160.test.ts).
const listedRows = rows.filter((r) => r.listed)
const slim = (r) => ({
  code: r.code,
  native: r.native,
  tier: r.tier,
  script: r.script,
  support: r.support,
  ...(r.tag !== r.code ? { tag: r.tag } : {}),
  ...(r.numbering !== 'latn' ? { numbering: r.numbering } : {}),
  ...(r.dir !== 'ltr' ? { dir: r.dir } : {}),
  ...(r.islamhouse ? { ih: 1 } : {}),
  ...(r.englishUi ? { eui: 1 } : {}),
})
fs.writeFileSync(path.join(ROOT, 'shared/world-langs-app.json'), JSON.stringify({ _about: 'scripts/anylang/world-langs-build.mjs: the languages a reader can choose, as shared/world-langs.ts reads them.', langs: listedRows.map(slim) }) + '\n')
fs.writeFileSync(path.join(ROOT, 'shared/world-names.json'), JSON.stringify({ _about: 'scripts/anylang/world-langs-build.mjs: [English, Arabic] names of the languages a reader can choose.', names: Object.fromEntries(listedRows.map((r) => [r.code, [r.english, r.ar]])) }) + '\n')
console.log(JSON.stringify(out.counts))
