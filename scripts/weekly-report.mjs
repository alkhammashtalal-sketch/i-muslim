#!/usr/bin/env node
// Weekly report for «مسلم» (Talal 6 Dec 10:24, relay/w1/topics/weekly-report.md): downloads, crashes, ratings and return,
// from Apple's and Google's own data, with no tracking in the app. READ-ONLY, with one exception the spec allows: a single
// ONGOING Analytics Reports request for the app (it changes no store page and no version).
// Keys: the App Manager key only through relay/w1/0072-store/asc-write-1.3.1.mjs; the Play service account key is read in
// this process to sign its own token. Neither is printed, written or committed.
// node scripts/weekly-report.mjs   -> relay/w1/reports/weekly-<YYYY-MM-DD>.md
import { createSign } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { apiTry } from '../relay/w1/0072-store/asc-write-1.3.1.mjs'

const APP = '6822315551'
const PKG = 'com.alkhammashtalal.imuslim'
const VENDOR = '94605338' // App Store Connect vendor number (Talal 6 Dec 12:14: not a secret, kept in the script's settings)
const ROOT = new URL('../', import.meta.url)
const DAY = 86400000
const now = new Date()
const today = now.toISOString().slice(0, 10)
const wkStart = new Date(now - 7 * DAY), prevStart = new Date(now - 14 * DAY)
const inWeek = (d) => d >= wkStart && d < now, inPrev = (d) => d >= prevStart && d < wkStart
const out = []
const missing = []
const P = (s = '') => out.push(s)
const fmtN = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'))
const delta = (a, b) => (a == null || b == null ? '' : b === 0 ? '' : ` (${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%)`)

P(`# التقرير الأسبوعي — «مسلم» — ${today}`)
P()
P(`الأسبوع: ${wkStart.toISOString().slice(0, 10)} إلى ${today}، والأسبوع الذي قبله: ${prevStart.toISOString().slice(0, 10)} إلى ${wkStart.toISOString().slice(0, 10)}. المصدر بيانات أبل وجوجل نفسها، بلا أي تتبّع داخل التطبيق.`)
P()

// ---------- App Store: versions ----------
const vers = await apiTry('GET', `/v1/apps/${APP}/appStoreVersions?fields[appStoreVersions]=versionString,appStoreState,releaseType,createdDate&limit=4`)
if (vers.ok) {
  P('## آب ستور: الإصدارات')
  for (const d of vers.json.data) P(`- ${d.attributes.versionString}: ${d.attributes.appStoreState}`)
  P()
}

// ---------- App Store: ratings and reviews ----------
P('## آب ستور: التقييمات والمراجعات')
const reviews = []
{
  let next = `/v1/apps/${APP}/customerReviews?sort=-createdDate&limit=200`
  let pages = 0, failed = null
  while (next && pages < 5) {
    const r = await apiTry('GET', next)
    if (!r.ok) { failed = `${r.status} ${r.errors.join('; ')}`; break }
    reviews.push(...r.json.data)
    const last = r.json.data.at(-1)
    if (!last || new Date(last.attributes.createdDate) < prevStart) break
    next = r.json.links?.next ? r.json.links.next.replace('https://api.appstoreconnect.apple.com', '') : null
    pages++
  }
  if (failed) { P(`- تعذّرت القراءة: ${failed}`); missing.push(`مراجعات آب ستور: ${failed}`) }
  else {
    const wk = reviews.filter((x) => inWeek(new Date(x.attributes.createdDate)))
    const pv = reviews.filter((x) => inPrev(new Date(x.attributes.createdDate)))
    const avg = (a) => (a.length ? (a.reduce((s, x) => s + x.attributes.rating, 0) / a.length).toFixed(2) : '—')
    const all = reviews.length
    P(`- مراجعات مكتوبة هذا الأسبوع: ${wk.length} (متوسطها ${avg(wk)} نجوم)، والأسبوع الذي قبله: ${pv.length} (متوسطها ${avg(pv)}).`)
    P(`- كل المراجعات المكتوبة المقروءة: ${all} (متوسطها ${avg(reviews)}).`)
    P('- ملاحظة: واجهة أبل تعطي المراجعات المكتوبة وحدها؛ التقييم بالنجوم بلا نص ومتوسط المتجر لا يُقرآن منها.')
    if (wk.length) {
      P()
      P('### مراجعات هذا الأسبوع بنصها')
      for (const x of wk) {
        const a = x.attributes
        P(`- ${'★'.repeat(a.rating)}${'☆'.repeat(5 - a.rating)} · ${a.territory} · ${a.createdDate.slice(0, 10)} — **${(a.title || '').replace(/\n/g, ' ')}**: ${(a.body || '').replace(/\n+/g, ' ')}`)
      }
    }
  }
}
P()

// ---------- App Store: Analytics Reports (downloads, sessions, active devices, crashes) ----------
P('## آب ستور: التنزيلات والرجوع والتعطّلات (Analytics Reports)')
let reqId = null
{
  const r = await apiTry('GET', `/v1/apps/${APP}/analyticsReportRequests?limit=20`)
  if (!r.ok) { P(`- تعذّرت قراءة طلبات التقارير: ${r.status} ${r.errors.join('; ')}`); missing.push(`Analytics Reports: ${r.status} ${r.errors.join('; ')}`) }
  else {
    const ongoing = r.json.data.find((d) => d.attributes.accessType === 'ONGOING' && !d.attributes.stoppedDueToInactivity)
    if (ongoing) reqId = ongoing.id
    else {
      const c = await apiTry('POST', '/v1/analyticsReportRequests', { data: { type: 'analyticsReportRequests', attributes: { accessType: 'ONGOING' }, relationships: { app: { data: { type: 'apps', id: APP } } } } })
      if (c.ok) { reqId = c.json.data.id; P(`- أُنشئ طلب التقرير الدوري الآن (ONGOING، ${reqId}). أبل تولّد التقارير الأولى خلال يوم أو يومين، فتظهر الأرقام في التشغيل القادم.`) }
      else { P(`- تعذّر إنشاء طلب التقرير الدوري: ${c.status} ${c.errors.join('; ')}`); missing.push(`إنشاء طلب Analytics: ${c.status} ${c.errors.join('; ')}`) }
    }
  }
}
const WANT = [
  ['App Downloads Standard', 'التنزيلات', ['Counts']],
  ['App Sessions Standard', 'الجلسات والأجهزة النشطة', ['Sessions', 'Unique Devices']],
  ['App Crashes', 'التعطّلات', ['Crashes', 'Unique Devices']],
  ['App Store Installation and Deletion Standard', 'التثبيت والحذف', ['Counts']],
]
async function csvOf(url) {
  const r = await fetch(url)
  if (!r.ok) return null
  let buf = Buffer.from(await r.arrayBuffer())
  try { buf = gunzipSync(buf) } catch {}
  const lines = buf.toString('utf8').split(/\r?\n/).filter(Boolean)
  const head = lines.shift()?.split('\t') || []
  return lines.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [head[i], v])))
}
async function weeklyRows(reportId) {
  const inst = await apiTry('GET', `/v1/analyticsReports/${reportId}/instances?filter[granularity]=DAILY&limit=200`)
  if (!inst.ok) return { err: `${inst.status} ${inst.errors.join('; ')}` }
  const rows = []
  for (const i of inst.json.data) {
    const d = new Date(i.attributes.processingDate)
    if (d < prevStart) continue
    const seg = await apiTry('GET', `/v1/analyticsReportInstances/${i.id}/segments?limit=50`)
    if (!seg.ok) continue
    for (const s of seg.json.data) { const c = await csvOf(s.attributes.url); if (c) rows.push(...c) }
  }
  return { rows, instances: inst.json.data.length }
}
if (reqId) {
  const reps = await apiTry('GET', `/v1/analyticsReportRequests/${reqId}/reports?limit=200`)
  if (!reps.ok) { P(`- تعذّرت قراءة التقارير: ${reps.status} ${reps.errors.join('; ')}`); missing.push(`قائمة تقارير Analytics: ${reps.status}`) }
  else {
    for (const [name, label, cols] of WANT) {
      const rep = reps.json.data.find((d) => d.attributes.name === name)
      if (!rep) { P(`- ${label}: التقرير «${name}» لم يظهر بعد في الطلب.`); continue }
      const w = await weeklyRows(rep.id)
      if (w.err) { P(`- ${label}: ${w.err}`); continue }
      if (!w.rows.length) { P(`- ${label}: لا بيانات بعد (نسخ التقرير: ${w.instances}).`); continue }
      const sum = (rows, col) => rows.reduce((s, x) => s + (Number(x[col]) || 0), 0)
      const wk = w.rows.filter((x) => inWeek(new Date(x.Date))), pv = w.rows.filter((x) => inPrev(new Date(x.Date)))
      P(`- ${label}: ` + cols.map((c) => `${c} ${fmtN(sum(wk, c))}${delta(sum(wk, c), sum(pv, c))} (قبله ${fmtN(sum(pv, c))})`).join('، '))
      if (name === 'App Downloads Standard' && wk[0]?.Territory !== undefined) {
        const by = {}
        for (const x of wk) by[x.Territory] = (by[x.Territory] || 0) + (Number(x.Counts) || 0)
        const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5)
        P(`  - الدول الخمس الأعلى: ${top.map(([t, n]) => `${t} ${fmtN(n)}`).join('، ') || '—'}`)
      }
      if (name === 'App Sessions Standard') P('  - «الأجهزة النشطة» مجموع يومي للأجهزة الفريدة (ليس عددًا فريدًا للأسبوع)؛ ونسبة الرجوع الدقيقة لا تعطيها هذه التقارير مباشرة.')
    }
  }
}
{
  // Apple's own on-device metrics and diagnostics (readable with the App Manager key): hangs, launches, terminations, disk
  // writes. Crash counts themselves are in Xcode Organizer and the Analytics «App Crashes» report, not in this endpoint.
  const m = await apiTry('GET', `/v1/apps/${APP}/perfPowerMetrics`, null, 'application/vnd.apple.xcode-metrics+json')
  const cats = (m.json?.productData || []).flatMap((p) => (p.metricCategories || []).map((c) => c.identifier))
  P(`- مقاييس أبل من أجهزة المستخدمين (Xcode Metrics): ${m.ok ? (cats.length ? cats.join('، ') : 'لا بيانات بعد (أبل لا تعرضها قبل عدد كافٍ من الأجهزة)') : `${m.status} ${m.errors.join('; ')}`}.`)
  const live = vers.ok ? vers.json.data.find((d) => d.attributes.appStoreState === 'READY_FOR_SALE') : null
  if (live) {
    const b = await apiTry('GET', `/v1/appStoreVersions/${live.id}/build`)
    const bid = b.json?.data?.id
    if (bid) {
      const s = await apiTry('GET', `/v1/builds/${bid}/diagnosticSignatures?limit=50`)
      const sig = s.json?.data || []
      P(`- تشخيصات أبل للبناء المنشور ${b.json.data.attributes.version} (${live.attributes.versionString}): ${s.ok ? (sig.length ? sig.map((x) => `${x.attributes.diagnosticType} ${x.attributes.weight}`).join('، ') : 'لا توقيعات (لا تعليق ولا بطء إقلاع ولا كتابة قرص مسجّلة)') : `${s.status} ${s.errors.join('; ')}`}.`)
    }
  }
}
{
  // Sales and Trends (vendor number from Talal 6 Dec 12:14; not a secret). Daily SUMMARY reports; first downloads are the
  // product types 1, 1F, 1T, F1 (Apple's Product Type Identifiers); 3* re-downloads and 7* updates are counted apart.
  const day = (d) => d.toISOString().slice(0, 10)
  const tally = { wk: { first: 0, re: 0, upd: 0, by: {} }, pv: { first: 0, re: 0, upd: 0, by: {} } }
  let got = 0, err = null
  for (let i = 1; i <= 14; i++) {
    const d = new Date(now - i * DAY)
    const r = await apiTry('GET', `/v1/salesReports?filter[frequency]=DAILY&filter[reportType]=SALES&filter[reportSubType]=SUMMARY&filter[vendorNumber]=${VENDOR}&filter[reportDate]=${day(d)}&filter[version]=1_1`, null, 'application/a-gzip')
    if (r.status === 404) continue
    if (!r.ok) { err = `${r.status} ${r.errors.join('; ')}`; continue }
    got++
    let buf = r.buf; try { buf = gunzipSync(buf) } catch {}
    const lines = buf.toString('utf8').split(/\r?\n/).filter(Boolean)
    const head = lines.shift().split('\t')
    const t = i <= 7 ? tally.wk : tally.pv
    for (const l of lines) {
      const x = Object.fromEntries(l.split('\t').map((v, k) => [head[k], v]))
      if (x['Apple Identifier'] !== APP) continue
      const u = Number(x.Units) || 0, pt = x['Product Type Identifier'] || ''
      if (['1', '1F', '1T', 'F1'].includes(pt)) { t.first += u; t.by[x['Country Code']] = (t.by[x['Country Code']] || 0) + u }
      else if (pt.startsWith('3')) t.re += u
      else if (pt.startsWith('7')) t.upd += u
    }
  }
  if (!got) { P(`- التنزيلات (Sales and Trends): لا تقارير مقروءة${err ? ` (${err})` : ''}.`); missing.push(`Sales and Trends: ${err || 'لا تقارير'} (يحتاج مفتاحًا بدور Sales and Reports: relay/w1/0072-review-queue/weekly/analytics-key-steps.md)`) }
  else {
    const { wk, pv } = tally
    P(`- التنزيلات الأولى (Sales and Trends، ${got} تقريرًا يوميًا): ${fmtN(wk.first)}${delta(wk.first, pv.first)} (قبله ${fmtN(pv.first)})؛ وإعادة التنزيل ${fmtN(wk.re)} (قبله ${fmtN(pv.re)})؛ والتحديثات ${fmtN(wk.upd)} (قبله ${fmtN(pv.upd)}).`)
    const top = Object.entries(wk.by).sort((a, b) => b[1] - a[1]).slice(0, 5)
    P(`  - الدول الخمس الأعلى هذا الأسبوع: ${top.map(([c, n]) => `${c} ${fmtN(n)}`).join('، ') || '—'}`)
    P('  - تقرير أبل اليومي يتأخر يومًا تقريبًا، فآخر يوم قد لا يكون فيه.')
  }
}
P()

// ---------- Google Play ----------
P('## بلاي')
const keyPath = `${homedir()}/.config/play/imuslim-play.json`
async function googleToken(scope) {
  const k = JSON.parse(readFileSync(keyPath, 'utf8'))
  const b64u = (b) => Buffer.from(b).toString('base64url')
  const t = Math.floor(Date.now() / 1000)
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const body = b64u(JSON.stringify({ iss: k.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 600 }))
  const s = createSign('RSA-SHA256'); s.update(`${head}.${body}`)
  const jwt = `${head}.${body}.${b64u(s.sign(k.private_key))}`
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}` })
  const j = await r.json().catch(() => ({}))
  return j.access_token || null
}
async function gget(token, url) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  const j = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, json: j, err: j.error ? `${j.error.status || ''} ${j.error.message || ''}`.trim() : '' }
}
if (!existsSync(keyPath)) { P('- مفتاح الحساب الخدمي غير موجود.'); missing.push('بلاي: لا مفتاح') }
else {
  const pub = await googleToken('https://www.googleapis.com/auth/androidpublisher')
  if (!pub) { P('- تعذّر الحصول على رمز الدخول.'); missing.push('بلاي: رمز الدخول') }
  else {
    const rv = await gget(pub, `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}/reviews?maxResults=100`)
    if (!rv.ok) { P(`- المراجعات: تعذّرت (${rv.status} ${rv.err}).`); missing.push(`بلاي المراجعات: ${rv.status} ${rv.err} — صلاحية الحساب الخدمي الحالية CAN_MANAGE_TRACK_APKS وحدها؛ لم تُطلب صلاحية.`) }
    else {
      const list = rv.json.reviews || []
      const wk = list.filter((x) => { const c = x.comments?.[0]?.userComment; return c && inWeek(new Date(Number(c.lastModified.seconds) * 1000)) })
      P(`- المراجعات (آخر أسبوعين حسب واجهة جوجل): ${list.length}، منها هذا الأسبوع ${wk.length}.`)
      for (const x of wk) { const c = x.comments[0].userComment; P(`  - ${'★'.repeat(c.starRating)} · ${c.reviewerLanguage || ''} · ${(c.text || '').replace(/\s+/g, ' ').trim()}`) }
    }
  }
  const rep = await googleToken('https://www.googleapis.com/auth/playdeveloperreporting')
  if (rep) {
    const ymd = (d) => ({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() })
    const meta = await gget(rep, `https://playdeveloperreporting.googleapis.com/v1beta1/apps/${PKG}/crashRateMetricSet`)
    if (!meta.ok) { P(`- التعطّلات (Play Developer Reporting): تعذّرت (${meta.status} ${meta.err}).`); missing.push(`بلاي التعطّلات: ${meta.status} ${meta.err}`) }
    else {
      const fr = meta.json.freshnessInfo?.freshnesses?.find((f) => f.aggregationPeriod === 'DAILY')?.latestEndTime
      const end = fr ? new Date(Date.UTC(fr.year, fr.month - 1, fr.day)) : new Date(now - DAY)
      const start = new Date(end - 14 * DAY)
      const q = async (set, metrics) => {
        const r = await fetch(`https://playdeveloperreporting.googleapis.com/v1beta1/apps/${PKG}/${set}:query`, { method: 'POST', headers: { Authorization: `Bearer ${rep}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ timelineSpec: { aggregationPeriod: 'DAILY', startTime: { ...ymd(start), timeZone: { id: 'America/Los_Angeles' } }, endTime: { ...ymd(end), timeZone: { id: 'America/Los_Angeles' } } }, metrics, pageSize: 100 }) })
        const j = await r.json().catch(() => ({}))
        return r.ok ? { rows: j.rows || [] } : { err: `${r.status} ${j.error?.status || ''} ${j.error?.message || ''}`.trim() }
      }
      const val = (row, m) => Number(row.metrics?.find((x) => x.metric === m)?.decimalValue?.value ?? NaN)
      const split = (rows) => { const mid = new Date(end - 7 * DAY); const d = (r) => new Date(Date.UTC(r.startTime.year, r.startTime.month - 1, r.startTime.day)); return [rows.filter((r) => d(r) >= mid), rows.filter((r) => d(r) < mid)] }
      const crash = await q('crashRateMetricSet', ['crashRate', 'userPerceivedCrashRate', 'distinctUsers'])
      const anr = await q('anrRateMetricSet', ['anrRate', 'distinctUsers'])
      const avg = (rows, m) => { const v = rows.map((r) => val(r, m)).filter((x) => !Number.isNaN(x)); return v.length ? `${(100 * v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)}%` : '—' }
      const users = (rows) => { const v = rows.map((r) => val(r, 'distinctUsers')).filter((x) => !Number.isNaN(x)); return v.length ? fmtN(v.reduce((a, b) => a + b, 0)) : '—' }
      if (crash.err) { P(`- التعطّلات: ${crash.err}`); missing.push(`بلاي التعطّلات: ${crash.err}`) }
      else { const [w, p] = split(crash.rows); P(`- التعطّلات (حتى ${end.toISOString().slice(0, 10)}): نسبة التعطّل ${avg(w, 'crashRate')} (قبله ${avg(p, 'crashRate')})، والتي لاحظها المستخدم ${avg(w, 'userPerceivedCrashRate')}، ومستخدمون يوميًا مجموعهم ${users(w)} (قبله ${users(p)})${crash.rows.length ? '' : '؛ لا صفوف بعد (جوجل لا تعرض تحت حدّ أدنى من المستخدمين)'}.`) }
      if (anr.err) P(`- عدم الاستجابة (ANR): ${anr.err}`)
      else { const [w, p] = split(anr.rows); P(`- عدم الاستجابة (ANR): ${avg(w, 'anrRate')} (قبله ${avg(p, 'anrRate')})${anr.rows.length ? '' : '؛ لا صفوف بعد'}.`) }
    }
  }
  P('- التنزيلات في بلاي لا تعطيها واجهة برمجية؛ تُقرأ من تقارير Play Console الشهرية في حاوية التخزين، ولا وصول لنا إليها.')
  missing.push('بلاي التنزيلات: لا واجهة برمجية لها (تقارير الحاوية في Play Console فقط).')
}
P()

P('## ما لم يُتح')
for (const m of missing) P(`- ${m}`)
P()
P('لا SDK ولا تتبّع داخل التطبيق، وتسمية الخصوصية لم تتغير. المفاتيح لم تُطبع ولم تُكتب.')

const dir = new URL('relay/w1/reports/', ROOT)
mkdirSync(dir, { recursive: true })
const file = new URL(`weekly-${today}.md`, dir)
writeFileSync(file, out.join('\n') + '\n')
console.log('written', file.pathname, 'lines', out.length, 'missing', missing.length)
