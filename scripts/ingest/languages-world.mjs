// add-on 0072-add181 §1: the languages of the three sources, read from their own APIs (not from memory), into
// docs/languages-world.md: language × source with the real counts of the day.
//   QuranEnc    https://quranenc.com/api/v1/translations/list            each translation's language_iso_code
//   HadeethEnc  https://hadeethenc.com/api/v1/languages                   the languages it serves
//   IslamHouse  its API hub README's directory of approved languages (the page islamhouse.com's footer links), and for
//               each code /main/sitecontent/<code>/<code>/json: the «showall» block's items_count (its materials there)
// One request every 1.2 s per site, a plain User-Agent, no e-mail, no key but IslamHouse's public one. Read only; the
// raw answers go to data/raw/languages-world/<date>/ (outside git).
//   node scripts/ingest/languages-world.mjs
import fs from 'node:fs'
import path from 'node:path'
import { ALL_LANGS } from '../../shared/langs.ts'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DAY = new Date().toISOString().slice(0, 10)
const RAW = path.join(ROOT, 'data/raw/languages-world', DAY)
fs.mkdirSync(RAW, { recursive: true })
const UA = 'Mozilla/5.0 (compatible; Muslim-app source inventory; +https://github.com/alkhammashtalal-sketch/i-muslim)'
const last = {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function get(url, save) {
  const host = new URL(url).host
  const wait = (last[host] ?? 0) + 1200 - Date.now()
  if (wait > 0) await sleep(wait)
  last[host] = Date.now()
  const r = await fetch(url, { headers: { 'user-agent': UA } })
  const t = await r.text()
  if (save) fs.writeFileSync(path.join(RAW, save), t)
  if (!r.ok) throw new Error(`${r.status} at ${url}`)
  return t
}

const qe = JSON.parse(await get('https://quranenc.com/api/v1/translations/list', 'quranenc-translations.json')).translations
const he = JSON.parse(await get('https://hadeethenc.com/api/v1/languages', 'hadeethenc-languages.json'))
const readme = await get('https://raw.githubusercontent.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub/main/README.md', 'islamhouse-readme.md')
const dir = [...readme.matchAll(/^\|\s*\d+\s*\|\s*([^|]+?)\s*\|\s*`([a-z-]+)`\s*\|\s*[^|]+\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/gm)].map((m) => ({ native: m[1], code: m[2], ar: m[3], en: m[4] }))
const IH = 'https://api3.islamhouse.com/v3/paV29H2gm56kvLPy/main'
const ih = {}
for (const d of dir) {
  try {
    const blocks = JSON.parse(await get(`${IH}/sitecontent/${d.code}/${d.code}/json`))
    const all = (Array.isArray(blocks) ? blocks : []).find((b) => b.block_name === 'showall')
    ih[d.code] = all?.items_count ?? 0
  } catch {
    ih[d.code] = null
  }
}
fs.writeFileSync(path.join(RAW, 'islamhouse-counts.json'), JSON.stringify(ih, null, 1))

const names = new Map(dir.map((d) => [d.code, d]))
const qeBy = {}
for (const t of qe) (qeBy[t.language_iso_code] ??= []).push(t.key)
const heSet = new Set(he.map((x) => x.code))
const heNative = new Map(he.map((x) => [x.code, x.native]))
const codes = [...new Set([...Object.keys(qeBy), ...heSet, ...Object.keys(ih).filter((c) => ih[c])])].sort()
const ours = new Set(ALL_LANGS)
const tier = (c) => (c === 'ar' ? 'الأصل' : qeBy[c] && heSet.has(c) ? 'أ' : qeBy[c] ? 'ب' : 'ج')
const rows = codes.map((c) => {
  const n = names.get(c)
  return `| \`${c}\` | ${n?.ar ?? heNative.get(c) ?? '—'} | ${n?.en ?? '—'} | ${qeBy[c] ? `${qeBy[c].length} (${qeBy[c].join('، ')})` : '—'} | ${heSet.has(c) ? 'نعم' : '—'} | ${ih[c] ? ih[c].toLocaleString('en') : '—'} | ${tier(c)} | ${ours.has(c) ? 'نعم' : '—'} |`
})
const count = (f) => codes.filter(f).length
const md = `# لغات العالم في المصادر الثلاثة (add181 §1)

قُرئ ${DAY} من واجهات المصادر نفسها، لا من الذاكرة (\`scripts/ingest/languages-world.mjs\`، والأجوبة الخام في \`data/raw/languages-world/${DAY}/\` خارج git):
- **QuranEnc:** \`https://quranenc.com/api/v1/translations/list\`، ${qe.length} ترجمة في ${Object.keys(qeBy).length} لغة.
- **HadeethEnc:** \`https://hadeethenc.com/api/v1/languages\`، ${he.length} لغة (منها العربية).
- **IslamHouse:** دليل اللغات المعتمدة في README صفحتهم الرسمية (${dir.length} لغة)، وعدد المواد في كل لغة من \`/main/sitecontent/<lang>/<lang>/json\` (كتلة showall)؛ ${count((c) => ih[c] > 0)} لغة لها مواد.

**الدرجة** (add181 §2): أ = في QuranEnc وHadeethEnc معًا (${count((c) => tier(c) === 'أ')} لغة)، ب = QuranEnc وحده (${count((c) => tier(c) === 'ب')})، ج = ما سواهما (${count((c) => tier(c) === 'ج')}). و«في التطبيق» = من الـ32 اليوم.

**تنبيه:** قائمة QuranEnc الرسمية \`/translations/list\` لا تذكر كل مفتاح تخدمه واجهتهم: \`malay_basumayyah\` و\`russian_rwwad\` و\`italian_rwwad\` تخدمها \`/translation/sura\` وليست في القائمة (sources-terms، add158)، فالملايوية هنا «—» في QuranEnc وفي التطبيق ترجمتها من (أ). والعدد أعلاه ما تذكره القائمة وحدها. وعدد IslamHouse عدد مواد كتلة showall كما تعيده الواجهة لتلك اللغة.

| الرمز | العربية | English | QuranEnc: الترجمات | HadeethEnc | IslamHouse: المواد | الدرجة | في التطبيق |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows.join('\n')}
`
fs.writeFileSync(path.join(ROOT, 'docs/languages-world.md'), md)
console.log(`${codes.length} languages; QuranEnc ${Object.keys(qeBy).length}, HadeethEnc ${he.length}, IslamHouse ${count((c) => ih[c] > 0)}`)
