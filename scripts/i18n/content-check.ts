// Zero missing text in any language (add-on 0072-add158 §2.5: «صفر نص ناقص في أي لغة»). A read-only check: it writes
// nothing but its own report (--md / --json). Run through vite-node, as scripts/i18n/complete-cli.ts is (the registry
// and the interface tables are TypeScript):
//   cd worker && npx vite-node ../scripts/i18n/content-check.ts -- [--md <out.md>] [--json <out.json>]
// Per language, expected / present / missing (with the ids of what is missing):
//   1. the interface strings of each built language (scripts/i18n/complete.ts, the build's gate);
//   2. the native strings: Android's values-xx and iOS's <tag>.lproj against the Arabic files (web/ios is only read),
//      and scripts/i18n/native-later.json held equal to what the platform files say;
//   3. the meanings of the ayat in every language served (data/served-langs.json): 6,236 distinct ayat with a text, in
//      the source the registry names (quran.jsonl's Sahih International for English, the Muyassar and al-Saʿdi for
//      Arabic, meanings*.jsonl by QuranEnc key or the Ayat archive's translator for the rest); al-Mukhtasar's 6,236
//      where a language has it;
//   4. HadeethEnc's rows as served (hadith.jsonl and hadith_weak.jsonl): no row without its title or text, the counts
//      data/served-langs.json claims, no row of an id not shown in Arabic;
//   5. the names (data/names-daily.json, names-enriched.json, the reminders' list) and the reminders' hadith quotes
//      (data/reminders.json): no empty field;
//   6. the lessons' own words are in (1); their hadiths stay Arabic with HadeethEnc's English by rule (web/src/lessons/
//      tr.ts), listed apart as «مقبول بقاعدة», with Somali's meanings held at QuranEnc 1.0.26 (docs/COMPONENTS.csv).
import fs from 'node:fs'
import path from 'node:path'
import { LANG_REGISTRY } from '../../shared/langs'
import { completeness } from './complete'
// @ts-expect-error a plain .mjs script
import { androidDirOf, androidStrings, iosDirOf, iosStrings, nativeFiles, NOT_TEXT_FILES } from './lib.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x: string[]) => path.join(ROOT, ...x)
const args = process.argv.slice(2)
const jsonl = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
const nonEmpty = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const ids = (xs: string[], n = 12) => (xs.length ? xs.slice(0, n).join(' ') + (xs.length > n ? ` … (+${xs.length - n})` : '') : '')

type Row = { area: string; lang: string; expected: number; present: number; missing: string[]; note?: string }
const rows: Row[] = []
const accepted: { area: string; lang: string; count: number; why: string; ids?: string[] }[] = []
// Gaps in a fixed source's own file, found by this check: reported for Talal, never filled from elsewhere (CLAUDE.md §2).
// Listed here they are kept apart from the missing (the run does not fail on them); a new one fails it.
const SOURCE_GAPS: Record<string, string> = {
  'mukhtasar es 59:24':
    "QuranEnc's spanish_mokhtasar (data/raw/quranenc-mokhtasar/spanish_mokhtasar/59.json): ayah 24 has an empty translation, and the text under ayah 23 («23. Él es el Creador…») is the meaning of ayah 24; the app shows no al-Mukhtasar for 59:24 in Spanish (worker/src/mukhtasar.ts → found: false)",
}
const sourceGaps: { id: string; why: string }[] = []

// ---- 1. interface strings ----
const built = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code as string)
for (const r of await completeness()) {
  if (r.status !== 'built') continue
  rows.push({ area: 'ui', lang: r.lang, expected: r.total, present: r.total - r.gaps.length, missing: r.gaps.map((g) => g.id) })
}

// ---- 2. native strings ----
const RES = 'web/android/app/src/main/res'
const nat = nativeFiles() as { android: string[]; ios: string[] }
const androidFiles = nat.android.filter((f) => !NOT_TEXT_FILES.has(`android:${f}`))
const later = JSON.parse(fs.readFileSync(P('scripts/i18n/native-later.json'), 'utf8')) as Record<string, Record<string, { t: string }>>
for (const code of built) {
  if (code === 'ar') continue
  let expected = 0
  const missing: string[] = []
  for (const f of androidFiles) {
    const own = new Map((androidStrings(`${RES}/${androidDirOf(code)}/${f}`) as { key: string; value: string }[]).map((x) => [x.key, x.value]))
    for (const s of androidStrings(`${RES}/values/${f}`) as { key: string }[]) {
      expected++
      if (!nonEmpty(own.get(s.key))) missing.push(`android:${f}#${s.key}`)
    }
  }
  for (const f of nat.ios) {
    const own = new Map((iosStrings(`web/ios/App/App/${iosDirOf(code)}/${f}`) as { key: string; value: string }[]).map((x) => [x.key, x.value]))
    for (const s of iosStrings(`web/ios/App/App/ar.lproj/${f}`) as { key: string }[]) {
      expected++
      if (!nonEmpty(own.get(s.key))) missing.push(`ios:${f}#${s.key}`)
    }
  }
  // native-later.json against the files it is written to
  const differ: string[] = []
  for (const [id, e] of Object.entries(later[code] ?? {})) {
    const m = /^(android|ios):([^#]+)#(.+)$/.exec(id)
    if (!m) continue
    const list = (m[1] === 'android' ? androidStrings(`${RES}/${androidDirOf(code)}/${m[2]}`) : iosStrings(`web/ios/App/App/${iosDirOf(code)}/${m[2]}`)) as { key: string; value: string }[]
    const got = list.find((x) => x.key === m[3])?.value
    if (got !== e.t) differ.push(id)
  }
  rows.push({ area: 'native', lang: code, expected, present: expected - missing.length, missing: [...missing, ...differ.map((d) => `differs from native-later.json: ${d}`)], note: later[code] ? `native-later.json ${Object.keys(later[code]).length}` : undefined })
}

// ---- 3. meanings and al-Mukhtasar ----
const served = JSON.parse(fs.readFileSync(P('data/served-langs.json'), 'utf8')) as {
  langs: { code: string; meanings: { rows: number; source: string }; mukhtasar: string | null; hadith: { rows: number; explained: number } }[]
}
const quran = jsonl(P('data/processed/quran.jsonl')).filter((r) => r.kind === 'ayah')
const allAyat = quran.map((r) => `${r.sura}:${r.aya}`)
if (allAyat.length !== 6236) throw new Error(`quran.jsonl: ${allAyat.length} ayat`)
const meanings = new Map<string, Map<string, { key: string | null; version: string | null; n: number }>>() // lang → ayah → …
const keysOf = new Map<string, Set<string>>()
for (const f of ['meanings.jsonl', 'meanings-add60.jsonl', 'meanings-add158.jsonl', 'meanings-add216.jsonl'])
  for (const r of jsonl(P('data/processed', f))) {
    if (!nonEmpty(r.text)) continue
    const m = meanings.get(r.lang) ?? new Map()
    const k = `${r.sura}:${r.aya}`
    const was = m.get(k)
    m.set(k, { key: r.source_key ?? null, version: r.version ?? null, n: (was?.n ?? 0) + 1 })
    meanings.set(r.lang, m)
    keysOf.set(r.lang, (keysOf.get(r.lang) ?? new Set()).add(`${r.source_key ?? r.translator}@${r.version}`))
  }
for (const l of served.langs) {
  const reg = LANG_REGISTRY.find((x) => x.code === l.code)
  let have: Set<string>
  let note = l.meanings.source
  if (l.code === 'ar') have = new Set(quran.filter((r) => nonEmpty(r.muyassar) && nonEmpty(r.saadi)).map((r) => `${r.sura}:${r.aya}`))
  else if (l.code === 'en') have = new Set(quran.filter((r) => nonEmpty(r.text_en)).map((r) => `${r.sura}:${r.aya}`))
  else {
    const m = meanings.get(l.code) ?? new Map()
    const want = reg?.quranenc ?? null
    have = new Set([...m.entries()].filter(([, v]) => !want || v.key === want).map(([k]) => k))
    const dup = [...m.entries()].filter(([, v]) => v.n > 1).map(([k]) => k)
    note = `${[...(keysOf.get(l.code) ?? [])].join(', ')}${dup.length ? `; ${dup.length} ayat twice` : ''}`
  }
  const missing = allAyat.filter((k) => !have.has(k))
  rows.push({ area: 'meanings', lang: l.code, expected: 6236, present: have.size, missing, note })
  if (l.code === 'so') accepted.push({ area: 'meanings', lang: 'so', count: 0, why: 'QuranEnc somali_yacob held at 1.0.26: 1.0.27 has ayah 1:1 in English (docs/COMPONENTS.csv, add-on 0072-add158 §1.6)' })
}
const MOKH = P('data/raw/quranenc-mokhtasar')
for (const l of served.langs) {
  if (!l.mukhtasar || !/_mokhtasar$/.test(l.mukhtasar)) continue
  const have = new Set<string>()
  for (let s = 1; s <= 114; s++) {
    const f = path.join(MOKH, l.mukhtasar, `${s}.json`)
    if (!fs.existsSync(f)) continue
    for (const r of (JSON.parse(fs.readFileSync(f, 'utf8')).result ?? []) as { sura: string; aya: string; translation: string }[])
      if (nonEmpty(r.translation)) have.add(`${Number(r.sura)}:${Number(r.aya)}`)
  }
  const gone = allAyat.filter((k) => !have.has(k))
  const known = gone.filter((k) => SOURCE_GAPS[`mukhtasar ${l.code} ${k}`])
  for (const k of known) sourceGaps.push({ id: `mukhtasar ${l.code} ${k}`, why: SOURCE_GAPS[`mukhtasar ${l.code} ${k}`] })
  rows.push({ area: 'mukhtasar', lang: l.code, expected: 6236, present: have.size, missing: gone.filter((k) => !known.includes(k)), note: `${l.mukhtasar}${known.length ? `; in the source's own file: ${known.join(' ')}` : ''}` })
}

// ---- 4. HadeethEnc rows as served ----
const hadith = [...jsonl(P('data/processed/hadith.jsonl')), ...jsonl(P('data/processed/hadith_weak.jsonl'))]
const arIds = new Set(hadith.filter((r) => r.lang === 'ar').map((r) => String(r.id)))
const byLang = new Map<string, Map<string, any>>()
for (const r of hadith) byLang.set(r.lang, (byLang.get(r.lang) ?? new Map()).set(String(r.id), r))
for (const l of served.langs) {
  const rs = [...(byLang.get(l.code)?.values() ?? [])]
  const missing: string[] = []
  for (const r of rs) {
    for (const k of ['title', 'hadeeth', 'grade', 'attribution']) if (!nonEmpty(r[k])) missing.push(`${r.id}.${k}`)
    if (!arIds.has(String(r.id))) missing.push(`${r.id}: not shown in Arabic`)
  }
  const explained = rs.filter((r) => nonEmpty(r.explanation)).length
  if (rs.length !== l.hadith.rows) missing.push(`rows ${rs.length} ≠ served-langs ${l.hadith.rows}`)
  if (explained !== l.hadith.explained) missing.push(`explained ${explained} ≠ served-langs ${l.hadith.explained}`)
  rows.push({ area: 'hadith', lang: l.code, expected: rs.length, present: rs.length - new Set(missing.map((m) => m.split(/[.:]/)[0])).size, missing, note: `explained ${explained}` })
}

// ---- 5. names and reminders ----
{
  const nd = JSON.parse(fs.readFileSync(P('data/names-daily.json'), 'utf8'))
  const ne = JSON.parse(fs.readFileSync(P('data/names-enriched.json'), 'utf8'))
  const rm = JSON.parse(fs.readFileSync(P('data/reminders.json'), 'utf8'))
  // the readings served: the scholars' quoted words where the card has them (worker/src/names-day.ts quotedOf), else the old
  const nq = JSON.parse(fs.readFileSync(P('data/names-quoted.json'), 'utf8')).entries as Record<string, Record<string, unknown[]>>
  const quotedOk = (n: number) => !!nq[n] && ['meaning', 'easy', 'deep'].every((k) => Array.isArray(nq[n][k]) && nq[n][k].length > 0)
  const noQuote: number[] = []
  const miss: string[] = []
  for (const e of nd.entries) {
    if (!nonEmpty(e.name)) miss.push(`${e.n}.name`)
    if (!Array.isArray(e.names)) miss.push(`${e.n}.names`)
    // no ayah or hadith on the card, the readings alone: decided (scripts/names/add79-duas.mjs NO_QUOTE: المعطي، المنان;
    // scripts/names/add158-pair.mjs: المانع, like المعطي), so not missing when the card's readings are there
    if (!e.ayah && !e.hadith && !e.meaningAyah && !e.duas?.length) (quotedOk(e.n) ? noQuote.push(e.n) : miss.push(`${e.n}: no evidence and no readings`))
    const rd = e.readings
    if (quotedOk(e.n)) continue
    if (!rd || !nonEmpty(rd.meaning) || !nonEmpty(rd.easy) || !Array.isArray(rd.deep) || !rd.deep.length || rd.deep.some((x: unknown) => !nonEmpty(x))) miss.push(`${e.n}.readings`)
  }
  for (const [n, e] of Object.entries(ne.entries as Record<string, any>)) {
    if (!nonEmpty(e.name)) miss.push(`enriched ${n}.name`)
    for (const k of ['meaning', 'salaf']) if (k in e && (!Array.isArray(e[k]) || !e[k].length)) miss.push(`enriched ${n}.${k}`)
    if ('heart' in e && !nonEmpty(e.heart)) miss.push(`enriched ${n}.heart`)
  }
  for (const [i, x] of (rm.names.list as unknown[]).entries()) if (!nonEmpty(x)) miss.push(`reminders.names[${i}]`)
  if (noQuote.length) accepted.push({ area: 'names', lang: 'all', count: noQuote.length, why: 'cards with no ayah or hadith of their own, the scholars\' quoted readings alone (add79 NO_QUOTE, add158 pair)', ids: noQuote.map(String) })
  rows.push({ area: 'names', lang: 'ar (every language)', expected: nd.entries.length + Object.keys(ne.entries).length + rm.names.list.length, present: nd.entries.length + Object.keys(ne.entries).length + rm.names.list.length - miss.length, missing: miss, note: `${nd.entries.length} cards, ${Object.keys(ne.entries).length} enriched, ${rm.names.list.length} in the reminders` })
  // the reminders' hadiths: each language they say is translated has the row and a quote
  for (const [k, h] of Object.entries(rm.hadiths as Record<string, { id: string; quote: Record<string, string>; translated: string[] }>)) {
    const miss2: string[] = []
    for (const lang of ['ar', ...h.translated]) {
      if (!nonEmpty(h.quote[lang])) miss2.push(`${lang}: no quote`)
      if (!byLang.get(lang)?.get(h.id)) miss2.push(`${lang}: no HadeethEnc row ${h.id}`)
    }
    rows.push({ area: 'reminders', lang: `${k} (${h.id})`, expected: h.translated.length + 1, present: h.translated.length + 1 - miss2.length, missing: miss2 })
  }
  // the hadiths on the names' cards: shown in the reader's language where HadeethEnc has it, else in English by rule
  const nameHadith = new Set<string>()
  for (const e of nd.entries) {
    if (e.hadith) nameHadith.add(String(e.hadith))
    for (const d of e.duas ?? []) if (d.kind === 'hadith') nameHadith.add(String(d.id))
  }
  for (const e of Object.values(ne.entries as Record<string, any>)) if (e.meaningHadith) nameHadith.add(String(typeof e.meaningHadith === 'object' ? e.meaningHadith.id : e.meaningHadith))
  for (const code of built) {
    if (code === 'ar' || code === 'en') continue
    const lack = [...nameHadith].filter((id) => !byLang.get(code)?.get(id))
    if (lack.length) accepted.push({ area: 'names-hadith', lang: code, count: lack.length, why: `of ${nameHadith.size} hadiths on the names' cards, HadeethEnc has no ${code} row: shown with its English (sources' rule)`, ids: lack })
  }
  // the lessons' hadiths
  const lessonIds = new Set<string>()
  for (const f of ['wudu-data.json', 'prayer-data.json']) for (const id of Object.keys(JSON.parse(fs.readFileSync(P('web/src/lessons', f), 'utf8')).hadith ?? {})) lessonIds.add(id)
  for (const code of built) {
    if (code === 'ar' || code === 'en') continue
    const inLang = [...lessonIds].filter((id) => byLang.get(code)?.get(id)).length
    accepted.push({ area: 'lesson-hadith', lang: code, count: lessonIds.size, why: `the lessons' ${lessonIds.size} hadiths: Arabic with HadeethEnc's English as published (web/src/lessons/tr.ts); HadeethEnc has ${inLang} of them in ${code}` })
  }
}

// ---- report ----
const table = (area: string, title: string) => {
  const rs = rows.filter((r) => r.area === area)
  const out = [`## ${title}`, '', '| اللغة | المتوقع | الموجود | الناقص | ملاحظة |', '| --- | --- | --- | --- | --- |']
  for (const r of rs) out.push(`| ${r.lang} | ${r.expected} | ${r.present} | ${r.missing.length ? `${r.missing.length}: ${ids(r.missing)}` : '0'} | ${r.note ?? ''} |`)
  return [...out, ''].join('\n')
}
const md = [
  '# صفر نص ناقص (0072-add158 §2.5)',
  '',
  `- **التاريخ:** ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC. **الأمر:** \`cd worker && npx vite-node ../scripts/i18n/content-check.ts\`.`,
  `- **الناقص في كل الجداول:** ${rows.reduce((n, r) => n + r.missing.length, 0)}.`,
  '',
  table('ui', 'نصوص الواجهة (اللغات المبنية)'),
  table('native', 'النصوص الأصلية: أندرويد وiOS'),
  table('meanings', 'معاني الآيات (كل لغة مخدومة)'),
  table('mukhtasar', 'المختصر في التفسير'),
  table('hadith', 'الأحاديث كما تُخدم (HadeethEnc)'),
  table('names', 'الأسماء'),
  table('reminders', 'أحاديث التذكيرات'),
  '## مقبول بقاعدة (ليس ناقصًا)',
  '',
  '| الباب | اللغة | العدد | السبب |',
  '| --- | --- | --- | --- |',
  ...accepted.map((a) => `| ${a.area} | ${a.lang} | ${a.count} | ${a.why}${a.ids ? `: ${ids(a.ids, 8)}` : ''} |`),
  '',
  '## ناقص في المصدر نفسه (لطلال، لا يُستبدل: CLAUDE.md §2)',
  '',
  ...(sourceGaps.length ? sourceGaps.map((g) => `- **${g.id}:** ${g.why}`) : ['لا شيء.']),
  '',
].join('\n')
const i = args.indexOf('--md')
if (i >= 0) fs.writeFileSync(path.resolve(process.cwd(), args[i + 1]), md)
const j = args.indexOf('--json')
if (j >= 0) fs.writeFileSync(path.resolve(process.cwd(), args[j + 1]), JSON.stringify({ rows, accepted, sourceGaps }, null, 1))
console.log(md)
const total = rows.reduce((n, r) => n + r.missing.length, 0)
console.log(`content-check: ${rows.length} rows, ${total} missing`)
process.exit(total ? 1 : 0)
