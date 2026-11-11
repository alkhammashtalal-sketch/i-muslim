// The reciters the reader lacks (add-on 0072-add160 §ب3; decision rule 0072-add163: the most options that are lawful,
// licensed and break nothing for whoever changes nothing). Built only from what scripts/ingest/recitation-more-fetch.mjs
// kept of mp3quran.net's official API (source و) under data/sources/mp3quran/reciters-1.3/, never from memory.
//
//   node scripts/ingest/recitation-more.mjs
//
// 1. Every timed read of /ayat_timing/reads is put in one row of the inventory:
//    - already offered (web/src/config/recitation.json, untouched here): its committed timing files checked again;
//    - on hold: al-Husary («الحصري محجوز حتى جواب QF», STATUS.md), not added and his timings not read;
//    - another narration than Hafs, or «المصحف المجود» with no narration named: not offered (the reader's text is Hafs,
//      and no narration is guessed, as in recitation-timing.mjs);
//    - a Hafs read not offered yet: each sura checked as recitation-timing.mjs checks it (as many timed ayat as the
//      sura has, ayat in order, start < end, starts increasing, no negative gap). The suras that pass are heard ayah
//      by ayah; those with audio that do not are offered as a whole sura only, labelled, with no ayah lit. None is
//      mended by us.
// 2. Every Hafs recording of all 114 suras in /reciters that has no timing at all is offered as whole suras only.
// 3. The added reciters go after the 87 already offered (the default and their order stay as they are), al-Shuraim
//    and al-Minshawi first (add-on 0072-add160 §ب3 names them; command 20's order), then mp3quran's own order.
// Output: web/public/recitation/<read>/<sura>.json and index.json for the suras that pass (the same files as
// recitation-timing.mjs writes), web/src/config/recitation-more.json, and the inventory for review in
// relay/w1/0072-review-queue/reciters-1.3/inventory.{json,md} when that folder exists.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SRC = path.join(ROOT, 'data/sources/mp3quran/reciters-1.3')
const REVIEW = path.resolve(ROOT, process.env.REVIEW_DIR ?? 'relay/w1/0072-review-queue/reciters-1.3')
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const fold = (s) => s.replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/\s+/g, '')
const HOLD = ['محمود خليل الحصري'].map(fold)
const FIRST = ['سعود الشريم', 'محمد صديق المنشاوي'].map(fold)
// The sample of ten suras the inventory reports for each read (long and short, with and without a basmala).
const SAMPLE = [1, 2, 9, 18, 36, 55, 67, 78, 112, 114]
const ORIGIN = 'https://cdn.mp3quran.net/'

const reads = read(path.join(SRC, 'ayat_timing-reads.json'))
const recAr = read(path.join(SRC, 'reciters-ar.json')).reciters
const recEn = read(path.join(SRC, 'reciters-eng.json')).reciters
const fetched = fs
  .readFileSync(path.join(SRC, 'MANIFEST.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l))
  .find((m) => m.file === 'ayat_timing-reads.json').fetched.slice(0, 10)
const counts = new Map()
for (const line of fs.readFileSync(path.join(ROOT, 'data/processed/quran.jsonl'), 'utf8').trim().split('\n')) {
  const r = JSON.parse(line)
  counts.set(r.sura, Math.max(counts.get(r.sura) ?? 0, r.aya))
}
const offered = read(path.join(ROOT, 'web/src/config/recitation.json')).reciters
const offeredIds = new Set(offered.map((r) => r.read))
const moshafs = new Map(recAr.flatMap((x) => x.moshaf.map((m) => [m.id, { m, reciter: x }])))
const enName = (reciterId) => recEn.find((x) => x.id === reciterId)?.name.trim() ?? null

/** The checks of recitation-timing.mjs, on one sura's timing as mp3quran gave it: [] when it passes. */
function problemsOf(t, n) {
  if (!Array.isArray(t) || !t.length) return ['no timing']
  const ayat = t.filter((x) => Number(x.ayah) > 0).map((x) => [Number(x.ayah), Number(x.start_time), Number(x.end_time)])
  const problems = []
  if (ayat.length !== counts.get(n)) problems.push(`${ayat.length} timed ayat, the sura has ${counts.get(n)}`)
  ayat.forEach(([a, s, e], i) => {
    if (a !== i + 1) problems.push(`ayah ${a} at position ${i + 1}`)
    if (!(s < e)) problems.push(`ayah ${a}: start ${s} ≥ end ${e}`)
    if (i && s < ayat[i - 1][1]) problems.push(`ayah ${a}: start before the previous ayah's`)
    if (i && s < ayat[i - 1][2]) problems.push(`ayah ${a}: negative gap ${s - ayat[i - 1][2]} ms`)
  })
  return problems.slice(0, 3)
}
const timingFile = (id, n) => path.join(SRC, 'timing', `t-${id}-${n}.json`)

const rows = []
const added = []
const writeTimed = (id, server, suras) => {
  const out = path.join(ROOT, 'web/public/recitation', String(id))
  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(out, { recursive: true })
  for (const n of suras) {
    const t = read(timingFile(id, n))
    const basmala = t.find((x) => Number(x.ayah) === 0)
    const file = { sura: n, read: id, audio: `${server}${String(n).padStart(3, '0')}.mp3`, ayat: t.filter((x) => Number(x.ayah) > 0).map((x) => [Number(x.ayah), Number(x.start_time), Number(x.end_time)]) }
    if (basmala) file.basmala = [Number(basmala.start_time), Number(basmala.end_time)]
    fs.writeFileSync(path.join(out, `${n}.json`), JSON.stringify(file))
  }
  return out
}

// 1. The timed reads.
for (const x of reads) {
  const base = { read: x.id, name: x.name, rewaya: x.rewaya, soar_count: Number(x.soar_count) }
  if (offeredIds.has(x.id)) {
    // Already offered: its committed files, every sura, checked again.
    const bad = []
    for (let n = 1; n <= 114; n++) {
      const f = path.join(ROOT, 'web/public/recitation', String(x.id), `${n}.json`)
      const t = fs.existsSync(f) ? read(f) : null
      const p = t ? problemsOf(t.ayat.map(([ayah, start_time, end_time]) => ({ ayah, start_time, end_time })), n) : ['no file']
      if (p.length) bad.push({ sura: n, problems: p })
    }
    rows.push({ ...base, status: 'offered', mode: 'ayah', checked: 114, failed: bad })
    continue
  }
  if (HOLD.includes(fold(x.name))) {
    rows.push({ ...base, status: 'hold', note: 'الحصري محجوز حتى جواب QF (STATUS.md): not added, timings not read' })
    continue
  }
  if (!/حفص/.test(x.rewaya)) {
    rows.push({ ...base, status: /المجود/.test(x.rewaya) ? 'no-narration' : 'other-riwaya' })
    continue
  }
  const mm = moshafs.get(x.id)
  if (!mm) {
    rows.push({ ...base, status: 'no-moshaf', note: 'no recording with this id in /reciters' })
    continue
  }
  if (!mm.m.server.startsWith(ORIGIN)) {
    rows.push({ ...base, status: 'other-origin', server: mm.m.server })
    continue
  }
  const audio = String(mm.m.surah_list).split(',').map(Number).filter(Boolean)
  const pass = []
  const fail = []
  for (const n of audio) {
    const f = timingFile(x.id, n)
    const p = fs.existsSync(f) ? problemsOf(read(f), n) : ['not fetched']
    if (p.length) fail.push({ sura: n, problems: p })
    else pass.push(n)
  }
  // A read whose timings fail in most suras (al-Hudhaifi's: one ayah short or long in 112 of 114) is not trusted in the
  // few that happen to pass: all his suras are heard whole.
  if (pass.length < audio.length / 2) {
    fail.push(...pass.map((n) => ({ sura: n, problems: ['the read fails in most suras: not trusted ayah by ayah'] })))
    fail.sort((a, b) => a.sura - b.sura)
    pass.length = 0
  }
  const sample = SAMPLE.map((n) => ({ sura: n, ok: pass.includes(n) }))
  const server = mm.m.server.endsWith('/') ? mm.m.server : `${mm.m.server}/`
  const [riwaya, ...rest] = mm.m.name.split(' - ').map((s) => s.trim())
  const style = rest.join(' - ')
  const entry = { read: x.id, name: { ar: mm.reciter.name.trim(), en: enName(mm.reciter.id) }, server, suras: pass, whole: fail.map((f) => f.sura), riwaya, style }
  added.push({ entry, first: FIRST.indexOf(fold(x.name)) })
  rows.push({ ...base, status: 'added', mode: pass.length ? 'ayah' : 'whole', audio: audio.length, passed: pass.length, whole: fail.map((f) => f.sura), failed: fail, sample, server })
}

// 2. Hafs recordings of the 114 suras with no timing at all.
const timedIds = new Set(reads.map((x) => x.id))
const wholeOnly = []
for (const x of recAr)
  for (const m of x.moshaf) {
    if (timedIds.has(m.id) || !/^حفص عن عاصم/.test(m.name)) continue
    const audio = String(m.surah_list).split(',').map(Number).filter(Boolean)
    const base = { read: m.id, name: x.name.trim(), moshaf: m.name, surah_total: Number(m.surah_total) }
    if (HOLD.includes(fold(x.name))) rows.push({ ...base, status: 'hold', untimed: true })
    else if (audio.length !== 114) rows.push({ ...base, status: 'partial', untimed: true, note: `${audio.length} suras: not offered` })
    // The app plays audio from https://cdn.mp3quran.net only (CSP media-src, worker/src/security.ts): a recording on
    // another of mp3quran's servers is listed for review, not offered.
    else if (!m.server.startsWith(ORIGIN)) rows.push({ ...base, status: 'other-origin', untimed: true, server: m.server })
    else {
      const [riwaya, ...rest] = m.name.split(' - ').map((s) => s.trim())
      const style = rest.join(' - ')
      const server = m.server.endsWith('/') ? m.server : `${m.server}/`
      wholeOnly.push({ read: m.id, name: { ar: x.name.trim(), en: enName(x.id) }, server, suras: [], whole: audio, riwaya, style })
      rows.push({ ...base, status: 'added', untimed: true, mode: 'whole', server })
    }
  }

// 3. The order, the timing files, the config.
const firsts = added.filter((a) => a.first >= 0).sort((a, b) => a.first - b.first)
const timed = [...firsts, ...added.filter((a) => a.first < 0)].map((a) => a.entry)
for (const r of timed) if (r.suras.length) writeTimed(r.read, r.server, r.suras)
// Folders of timed reads no longer added are removed (the 86 of recitation.json are never touched here).
const keep = new Set([...offeredIds, ...timed.filter((r) => r.suras.length).map((r) => r.read)])
for (const d of fs.readdirSync(path.join(ROOT, 'web/public/recitation')))
  if (/^\d+$/.test(d) && !keep.has(Number(d))) fs.rmSync(path.join(ROOT, 'web/public/recitation', d), { recursive: true, force: true })
for (const r of timed.filter((r) => r.suras.length)) {
  const index = { about: 'Generated by scripts/ingest/recitation-more.mjs from mp3quran.net (audio only; played from their servers).', fetched, read: r.read, reciter: r.name, moshaf: `${r.riwaya} - ${r.style}`, server: r.server, source: 'https://www.mp3quran.net', suras: r.suras, whole: r.whole }
  fs.writeFileSync(path.join(ROOT, 'web/public/recitation', String(r.read), 'index.json'), JSON.stringify(index, null, 1) + '\n')
}
// `like`: another recording of the same reciter that the app already offers (or adds here with timings), so his photo
// is the same in every row; by mp3quran's own reciter id, never by name.
const ownerOf = (id) => moshafs.get(id)?.reciter.id
const firstOf = new Map()
for (const id of [...offered.map((r) => r.read), ...timed.map((r) => r.read)]) if (ownerOf(id) && !firstOf.has(ownerOf(id))) firstOf.set(ownerOf(id), id)
const reciters = [...timed, ...wholeOnly].map((r) => {
  const like = firstOf.get(ownerOf(r.read))
  return like && like !== r.read ? { ...r, like } : r
})
const origins = [...new Set(reciters.map((r) => new URL(r.server).origin))]
fs.writeFileSync(
  path.join(ROOT, 'web/src/config/recitation-more.json'),
  JSON.stringify(
    {
      about:
        'Generated by scripts/ingest/recitation-more.mjs from mp3quran.net (source و; audio only, played from their servers), fetched ' +
        fetched +
        ' (data/sources/mp3quran/reciters-1.3/MANIFEST.jsonl). The reciters added after those of recitation.json (add-on 0072-add160 §ب3): `suras` heard ayah by ayah (timings that pass the checks), `whole` heard as a whole sura only, with no ayah lit.',
      site: 'https://www.mp3quran.net',
      origins,
      reciters,
    },
    null,
    1,
  ) + '\n',
)
if (fs.existsSync(REVIEW)) {
  fs.writeFileSync(path.join(REVIEW, 'inventory.json'), JSON.stringify({ fetched, source: 'https://www.mp3quran.net/api/v3', sample: SAMPLE, rows }, null, 1) + '\n')
  const ok = (r) => (r.sample ? `${r.sample.filter((s) => s.ok).length}/10` : '')
  const md = [
    `# جرد القرّاء من mp3quran (قُرئ ${fetched})`,
    '',
    'مولَّد من `scripts/ingest/recitation-more.mjs`. «آية آية»: سور تجتاز فحص التوقيت كله. «سورة كاملة»: صوت بلا توقيت مجتاز، يُسمع من أول السورة إلى آخرها بلا تظليل آية.',
    '',
    '## الموقوتة في mp3quran',
    '',
    '| الرقم | القارئ | الرواية | الحال | آية آية | سورة كاملة فقط | العينة العشر | ما فشل (أول ثلاث) |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows
      .filter((r) => !r.untimed)
      .map((r) => {
        const st = { offered: 'موجود من قبل', hold: 'محجوز (الحصري)', 'other-riwaya': 'رواية غير حفص: لا يُضاف', 'no-narration': '«المصحف المجود» بلا رواية مسمّاة: لا يُضاف', 'no-moshaf': 'لا تسجيل بهذا الرقم', 'other-origin': 'على خادم غير cdn.mp3quran.net: لا يُضاف', added: r.mode === 'ayah' ? 'أُضيف' : 'أُضيف سورًا كاملة' }[r.status]
        const ayah = r.status === 'offered' ? `${114 - r.failed.length}` : r.status === 'added' ? String(r.passed) : ''
        const whole = r.status === 'added' ? (r.whole.length ? r.whole.join('، ') : '—') : ''
        const fails = (r.failed ?? []).slice(0, 3).map((f) => `${f.sura}: ${f.problems[0]}`).join('؛ ')
        return `| ${r.read} | ${r.name} | ${r.rewaya} | ${st} | ${ayah} | ${whole} | ${r.status === 'offered' ? '10/10' : ok(r)} | ${fails} |`
      }),
    '',
    '## تسجيلات حفص بلا توقيت (سورة كاملة فقط)',
    '',
    '| الرقم | القارئ | المصحف | الحال |',
    '| --- | --- | --- | --- |',
    ...rows.filter((r) => r.untimed).map((r) => `| ${r.read} | ${r.name} | ${r.moshaf} | ${{ added: 'أُضيف سورًا كاملة', hold: 'محجوز (الحصري)', partial: `ناقص (${r.surah_total} سورة): لا يُضاف`, 'other-origin': 'على خادم غير cdn.mp3quran.net: لا يُضاف' }[r.status]} |`),
    '',
  ].join('\n')
  fs.writeFileSync(path.join(REVIEW, 'inventory.md'), md)
}
const n = (f) => rows.filter(f).length
console.log(
  `timed reads ${reads.length}: offered ${n((r) => r.status === 'offered' && !r.untimed)}, added ayah-by-ayah ${timed.filter((r) => r.suras.length).length} (${timed.map((r) => `${r.read}:${r.suras.length}+${r.whole.length}`).join(' ')}), hold ${n((r) => r.status === 'hold')}, other narration ${n((r) => r.status === 'other-riwaya')}, no narration ${n((r) => r.status === 'no-narration')}; untimed Hafs 114 added whole ${wholeOnly.length}, partial not added ${n((r) => r.status === 'partial')}; origins ${origins.join(', ')}`,
)
