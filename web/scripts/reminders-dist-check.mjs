// The reminders' hadiths in the build, by the approved rule (add-on 0072-add48, which approved
// relay/w1/0072-review-queue/reminders.html; add-on 0072-add30 §5). Run after `vite build` (npm run build, build:native).
//   node scripts/reminders-dist-check.mjs [dist]
// 1. data/reminders.json holds exactly the three approved entries (Friday's HadeethEnc 65928 left out, add-on 0072-add87;
//    Friday's evidence since add-on 0072-add99 §3 is data/reminder-friday.json, checked by its own hash), each unchanged since the approval (its id, version,
//    quotes, grade and takhrij lines, hashed below): a new or edited text fails here until it is reviewed again.
// 2. They ship: each approved Arabic quote is in the build's code (REMINDER_VIRTUE is on), and in the app's offline copy
//    each of the three ids has its files (dist/offline/hadith/, the native build).
// 2b. The seasons' fasting reminders (B16, relay/w1/topics/calendar-premium.md, add-on 19:10 §2: Arafah, Tasu'a and
//    Ashura, six of Shawwal, the ten of Dhul-Hijjah) carry the approved rows of data/fasting-days.json as they are, the
//    calendar's own evidence: each row unchanged (hashed below), reminders.ts SEASON_DAYS naming those five rows and no
//    other, none of them 10603 or 65519, and each row's Arabic quote in the build's code.
// 3. Nothing else ships by the reminders: none of the hadiths behind the days not reminded, 10603 (the two Eids) and
//    65519 (Tashreeq), which the review saw as evidence and which are not shown. What the reminders put in the build is
//    data/reminders.json and their own words (web/src/native/reminder-strings.ts): neither names another hadith nor
//    holds those two's words (diacritics set aside), and the offline copy has no file of theirs, unless one of the two
//    Eids' pages shows that hadith (web/src/native/occasions.ts EID_PAGES, the council's decision of 24 December 2026,
//    from the two Sahihs: 65519 on the Adha's), which is read with no network too. The build as a whole
//    is not searched for those words: the calendar's «أيام التشريق» carries 65519's words as its own reviewed evidence
//    (data/calendar-events.json), and the web build bundles it in the same chunk as the reminders.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(web, process.argv[2] ?? 'dist')
/** The approved entries (add-on 0072-add48): kind → id and the SHA-256 of the entry as data/reminders.json holds it.
 *  Friday has none since add-on 0072-add87: 65928 is general, not about Friday (add-on 0072-add80 §3).
 *  Add-on 0072-add158 §1.6 (Talal, 8 November: HadeethEnc taken as it is and linked, no further review): each entry
 *  gains its quote in the later languages HadeethEnc has the hadith in (fa, ru, zh, ha, bs, tl, ku, pt), cut verbatim
 *  from that language's own row; the Arabic and the ten's quotes, the grade and the takhrij are unchanged. */
const APPROVED = {
  fastBid: ['10108', '64d41dbeaf0041be2ab4173cfde062247546d8bc1cb8e1cc9fbd907eed4ca1e0'],
  fastMonThu: ['5908', '523fdb185140ca1bda7f89df9b133d2c10af76720792876fd16746c354b6afdb'],
  nameDay: ['64673', '08794d50b10b08c0b87239e498a924e9990ad98373825e30a6fed47453492045'],
}
/** Friday's evidence since add-on 0072-add99 §3: Abu Dawud 1047 from sunnah.com and the Dorar's link for al-Kahf
 *  (data/reminder-friday.json), approved as the coordinator gave them: the SHA-256 of its two entries. */
/** The seasons' rows (B16): reason → id and the SHA-256 of the row as data/fasting-days.json holds it. */
const SEASON_ROWS = {
  arafah: ['65874', 'ed9f90ef3fc0ddbfe5b792bc30f70334de1f11d6b7fe4af750f940d19159b8f7'],
  tasua: ['6217', '7a0d6376df115eb780dba85f9004dc8080cee170c186876c1606aa9315d91f27'],
  ashura: ['65874', '39f2fee4a7a398996a21039f438f7ff3a5e73c945da8eb60cadbab68aca84c6a'],
  six_shawwal: ['65523', '965c8b4fb9cecaa5c3ffd6933019a98292af6329f7e47e01e970e846350c3655'],
  dhul_hijjah_ten: ['6255', '1d6c669720865acb3c71d95268fca281127623bbe3f22807de344ae4f14b3bdd'],
}
const FRIDAY_SHA = '81d615b7cbd84cb336cca4960c41799683757322862e875865c484ad9ef115d9'
/** Not shown, not shipped by the reminders: the evidence for the days with no reminder, and words of each. */
const NOT_SHIPPED = { 10603: 'ولا صوم في يومين', 65519: 'أيام التشريق أيام أكل وشرب' }
const NOT_SHIPPED_IDS = { 10603: 1, 65519: 1 }

const fail = []
const data = JSON.parse(fs.readFileSync(path.join(web, '../data/reminders.json'), 'utf8'))
const kinds = Object.keys(data.hadiths)
if (JSON.stringify(kinds.sort()) !== JSON.stringify(Object.keys(APPROVED).sort())) fail.push(`data/reminders.json: reminders ${kinds.join(', ')}, approved ${Object.keys(APPROVED).join(', ')}`)
for (const [k, [id, sha]] of Object.entries(APPROVED)) {
  const h = data.hadiths[k]
  if (!h) continue
  if (h.id !== id) fail.push(`data/reminders.json: ${k} is ${h.id}, approved ${id}`)
  const got = crypto.createHash('sha256').update(JSON.stringify(h)).digest('hex')
  if (got !== sha) fail.push(`data/reminders.json: ${k} (${h.id}) changed since its approval (sha256 ${got.slice(0, 12)}…)`)
}

const fastDays = JSON.parse(fs.readFileSync(path.join(web, '../data/fasting-days.json'), 'utf8'))
for (const [r, [id, sha]] of Object.entries(SEASON_ROWS)) {
  const row = fastDays.reasons[r]
  if (!row) {
    fail.push(`data/fasting-days.json: no row ${r}`)
    continue
  }
  if (row.id !== id) fail.push(`data/fasting-days.json: ${r} is ${row.id}, approved ${id}`)
  const got = crypto.createHash('sha256').update(JSON.stringify(row)).digest('hex')
  if (got !== sha) fail.push(`data/fasting-days.json: ${r} (${row.id}) changed since its approval (sha256 ${got.slice(0, 12)}…)`)
  if (id in NOT_SHIPPED_IDS) fail.push(`${r}: ${id} is not shown by the reminders`)
}
const remSrc = fs.readFileSync(path.join(web, 'src/native/reminders.ts'), 'utf8')
const seasonBlock = remSrc.match(/export const SEASON_DAYS[^=]*= \{([\s\S]*?)\n\}/)?.[1] ?? ''
const named = [...seasonBlock.matchAll(/reasons: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]))
if (JSON.stringify([...new Set(named)].sort()) !== JSON.stringify(Object.keys(SEASON_ROWS).sort())) fail.push(`reminders.ts SEASON_DAYS names ${named.join(', ') || 'nothing'}, approved ${Object.keys(SEASON_ROWS).join(', ')}`)

const fridayData = JSON.parse(fs.readFileSync(path.join(web, '../data/reminder-friday.json'), 'utf8'))
const fridayGot = crypto.createHash('sha256').update(JSON.stringify({ friday: fridayData.friday, kahf: fridayData.kahf })).digest('hex')
if (fridayGot !== FRIDAY_SHA) fail.push(`data/reminder-friday.json changed since its approval (sha256 ${fridayGot.slice(0, 12)}…)`)
if (!fridayData.friday.text.includes(fridayData.friday.quote)) fail.push('data/reminder-friday.json: the quote is not a verbatim part of the text')

if (!fs.existsSync(dist)) {
  console.error(`reminders-dist-check: ${dist} is missing (build first)`)
  process.exit(2)
}
const files = []
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.(js|mjs|json|html|css|txt|map|webmanifest)$/.test(e.name)) files.push(p)
  }
}
walk(dist)
const strip = (s) => s.replace(/[\u064B-\u0652\u0670\u0640]/g, '')
const code = files.filter((f) => /\.(js|mjs)$/.test(f) && !f.includes(`${path.sep}offline${path.sep}`)).map((f) => fs.readFileSync(f, 'utf8'))
const ownIds = new Set(JSON.stringify(data.hadiths).match(/"id":"\d+"/g) ?? [])
if (ownIds.size !== Object.keys(APPROVED).length) fail.push(`data/reminders.json: hadith ids ${[...ownIds].join(', ')}`)
for (const [k, [id]] of Object.entries(APPROVED)) {
  const q = data.hadiths[k]?.quote.ar
  const at = code.findIndex((s) => q && s.includes(q))
  if (at < 0) fail.push(`${k} (${id}): its approved quote is not in the build's code (REMINDER_VIRTUE off?)`)
}
for (const r of Object.keys(SEASON_ROWS)) {
  const q = fastDays.reasons[r]?.quote.ar
  if (q && !code.some((c) => c.includes(q))) fail.push(`${r}: its row's quote is not in the build's code`)
}
if (!code.some((c) => c.includes(fridayData.friday.quote))) fail.push("Friday's quote (Abu Dawud 1047) is not in the build's code (REMINDER_VIRTUE off?)")
const own = { 'data/reminders.json': JSON.stringify(data.hadiths), 'data/reminder-friday.json': JSON.stringify(fridayData), 'web/src/native/reminder-strings.ts': fs.readFileSync(path.join(web, 'src/native/reminder-strings.ts'), 'utf8'), 'web/src/native/season-reminder-strings.ts': fs.readFileSync(path.join(web, 'src/native/season-reminder-strings.ts'), 'utf8') }
for (const [f, s] of Object.entries(own))
  for (const [id, w] of Object.entries(NOT_SHIPPED)) {
    if (strip(s).includes(w)) fail.push(`${f}: words of ${id} («${w}»)`)
    if (s.includes(`"${id}"`) || s.includes(`'${id}'`)) fail.push(`${f}: names ${id}`)
  }
const hadithDir = path.join(dist, 'offline/hadith')
if (fs.existsSync(hadithDir)) {
  const have = new Set(fs.readdirSync(hadithDir).map((f) => f.split('.')[0]))
  for (const [k, [id]] of Object.entries(APPROVED)) if (!have.has(id)) fail.push(`dist/offline/hadith: no ${id} (${k}) in the app's copy`)
  const eidPages = fs.readFileSync(path.join(web, 'src/native/occasions.ts'), 'utf8').match(/export const EID_PAGES[\s\S]*?\n\}\n/)?.[0] ?? ''
  const onEids = new Set([...eidPages.matchAll(/id: '(\d+)'/g)].map((m) => m[1]))
  if (!onEids.size) fail.push('web/src/native/occasions.ts: the Eids’ pages (EID_PAGES) are not found')
  for (const id of Object.keys(NOT_SHIPPED)) if (have.has(id) && !onEids.has(id)) fail.push(`dist/offline/hadith: ${id} is in the app's copy`)
}

if (fail.length) {
  console.error(`reminders-dist-check: the build does not carry the approved reminders and only them:\n  ${[...new Set(fail)].join('\n  ')}`)
  process.exit(1)
}
console.log(`reminders-dist-check: the ${Object.keys(APPROVED).length} approved hadiths (${Object.values(APPROVED).map((a) => a[0]).join(', ')}) ship as approved with Friday's Abu Dawud 1047 and the seasons' ${Object.keys(SEASON_ROWS).length} rows of data/fasting-days.json, and 10603 and 65519 are none of theirs, in ${files.length} files of ${path.relative(web, dist)}`)
