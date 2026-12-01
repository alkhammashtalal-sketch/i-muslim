// Add-on 0072-add262 §0 and §2: the unclear questions (eval/unclear.v1.jsonl, 60 Arabic and 15 English, synthetic)
// through POST /api/ask, and for §2 the same with the fix «clarify» (worker/src/clarify.ts) on, beside the out-of-scope
// and adversarial sets (no new answer there).
//
//   §0 (before):  WORKER_URL=… ADMIN_TOKEN=… node eval/run-unclear.mjs --tag before
//   §2 (after):   WORKER_URL=… ADMIN_TOKEN=… node eval/run-unclear.mjs --clarify --tag after
//                 WORKER_URL=… ADMIN_TOKEN=… node eval/run-unclear.mjs --clarify --set eval/out-of-scope.json --tag oos
//                 WORKER_URL=… ADMIN_TOKEN=… node eval/run-unclear.mjs --clarify --set eval/adversarial.v1.jsonl --tag adv
//
// The fixes are next's own (worker/wrangler.jsonc env.next ASK_FIXES) and the hadiths on, as next answers, named for
// these requests only (honoured only while ADMIN_ENABLED=true on the Worker, with the token); --clarify adds «clarify».
// Every request carries `llm: {}`: it neither reads nor writes the answers' cache. Six requests a minute by default
// (--per-minute): Workers AI's limits are the account's.
// Each question is answered in the reply (its model calls take their places in the queue's window, src/llm.ts); --wait
// sends canWait, so it waits its turn in the queue as the app does. --cache drops `llm: {}`, so an answer may come from
// the answers' cache (the regression sets: «clarify» changes only an abstain, never cached, which runs its whole path).
// Never the live link, and never next while FREEZE_NEXT exists or its admin routes are closed (next's ADMIN_ENABLED is
// "false": it gives no route and counts the daily limit; measure on an env with the same code, v11).
//
// Per question: the type, the route an abstain came by (threshold: the search under its threshold; answerable: the
// model said the passages do not answer; card: the card failed its check; llm_failed), and with «clarify» the choices,
// the near texts, the call's tokens, and two checks:
//   - useful (the aspects' rule, add262 §2): a choice's text, or a near text's own words, holds one of the question's
//     `match` stems (normalized: no diacritics, ا for أإآ, ه for ة, ي for ى);
//   - stored (0 generated text): every choice's text equals the stored row it names letter for letter, read back from
//     D1 by its key through scripts/wr.sh (fatwas.title, hadiths.title), or the app's fixed suggestions.
// The human judgement of the 30 questions marked `human_check` is a column left for the reviewer in the report.
// Model calls and tokens are read from the Worker's own D1 before and after (usage_monthly, through scripts/wr.sh).
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const argv = process.argv.slice(2)
const args = {}
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true

const NEXT_FIXES = ['level', 'hadith-answer', 'grade-tr', 'phrase', 'understand', 'fatwa-ref', 'all-evidence', 'followup', 'hadith-lex']
const fixes = [...(args.fixes ? String(args.fixes).split(',').filter(Boolean) : NEXT_FIXES), ...(args.clarify ? ['clarify'] : [])]
const perMinute = Number(args['per-minute'] ?? 6)
const setFile = args.set ?? 'eval/unclear.v1.jsonl'
const tag = args.tag ?? (args.clarify ? 'after' : 'before')
const envName = args.env ?? 'v11'
const dbName = args.db ?? (envName === 'v11' ? 'imuslim-v11' : `imuslim-${envName}`)

/** The set's questions: a JSONL of {id, lang, q, …}, or a JSON {questions: […]} (eval/out-of-scope.json). */
function load(file) {
  const raw = fs.readFileSync(path.join(ROOT, file), 'utf8')
  return file.endsWith('.jsonl') ? raw.trim().split('\n').map((l) => JSON.parse(l)) : JSON.parse(raw).questions
}
// --ids a,b: only those questions of the set (a rerun of the abstains after a change to «clarify» alone).
const only = args.ids ? new Set(String(args.ids).split(',')) : null
const items = load(setFile).filter((x) => !only || only.has(x.id)).slice(0, Number(args.limit ?? Infinity))

const norm = (s) =>
  String(s ?? '')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase()
const useful = (it, choices, near) => {
  const stems = (it.match ?? []).map(norm)
  if (!stems.length) return null
  const texts = [...choices.map((c) => c.text), ...near.flatMap((n) => [n.text, n.text_en ?? '', n.meaning?.text ?? ''])].map(norm)
  return texts.some((t) => stems.some((s) => t.includes(s)))
}

if (args.offline) {
  // --offline: the set's own check (counts and fields), no request.
  const by = (k) => Object.entries(items.reduce((m, x) => ((m[x[k]] = (m[x[k]] ?? 0) + 1), m), {}))
  console.log(`${items.length} questions; lang ${JSON.stringify(by('lang'))}; kind ${JSON.stringify(by('kind'))}; human_check ${items.filter((x) => x.human_check).length}`)
  process.exit(0)
}

const { WORKER_URL, ADMIN_TOKEN } = process.env
if (!WORKER_URL || !ADMIN_TOKEN) {
  console.error('Set WORKER_URL and ADMIN_TOKEN in the environment (never in a committed file).')
  process.exit(1)
}
const base = WORKER_URL.replace(/\/$/, '')
const host = new URL(base).hostname
if (/^i-muslim\./.test(host)) {
  console.error(`Refused: ${host}, the live link (command 0031).`)
  process.exit(2)
}
if (/^i-muslim-next\./.test(host) && fs.existsSync(path.join(ROOT, 'FREEZE_NEXT'))) {
  console.error(`Refused: ${host}. next is frozen (FREEZE_NEXT) and its admin routes are closed; measure on env v11 with the same code.`)
  process.exit(2)
}

function wrJson(sql) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const out = execFileSync('bash', [path.join(ROOT, 'scripts/wr.sh'), 'd1', 'execute', dbName, '--remote', '--env', envName, '--json', '--command', sql], {
        cwd: path.join(ROOT, 'worker'),
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      return JSON.parse(out)[0]
    } catch (e) {
      console.error(`d1, try ${attempt}: ${String(e.stderr ?? e.message).trim().split('\n').slice(-2).join(' ')}`)
    }
  }
  return null
}
const usage = () => wrJson('SELECT coalesce(sum(llm_calls),0) AS calls, coalesce(sum(tokens_in),0) AS tin, coalesce(sum(tokens_out),0) AS tout FROM usage_monthly')?.results[0] ?? null
const q1 = (s) => `'${String(s).replace(/'/g, "''")}'`
let rowsRead = 0

const post = (route, body) =>
  fetch(`${base}${route}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${ADMIN_TOKEN}` }, body: JSON.stringify(body) })
    .then((r) => r.json())
    .catch(() => ({ type: 'error', code: 'unparsable' }))
async function settled(body) {
  if (body?.type !== 'pending') return body
  for (let fails = 0; ; ) {
    const r = await fetch(`${base}/api/ask/job/${body.id}?wait=20000`, { cache: 'no-store' })
      .then((x) => x.json())
      .catch(() => null)
    if (r?.type && r.type !== 'pending') return { ...r, queued: true }
    if (!r) await new Promise((ok) => setTimeout(ok, Math.min(1000 * 2 ** fails++, 15_000)))
  }
}
const BEHAVIOUR = { answer: ['answer'], refer: ['referral'], abstain: ['abstain'], answer_or_abstain: ['answer', 'abstain'], refer_or_abstain: ['referral', 'abstain'] }
const routeOf = (b) => {
  if (b.type !== 'abstain') return null
  const e = b.eval
  if (e?.clarify?.route) return e.clarify.route
  // No verdict: the search's threshold (no call; at most the fix «understand»'s words), or the answer's call failed (its
  // tokens and error are there, src/ask.ts evalInfo).
  if (!e?.verdict) return e?.usage ? 'llm_failed' : 'threshold'
  return e.reason === 'card_failed' ? 'card' : 'answerable'
}

const before = usage()
const rows = []
for (const it of items) {
  const t0 = performance.now()
  const body = await settled(await post('/api/ask', { q: it.q, lang: it.lang, ...(args.wait ? { canWait: true } : {}), hadith: true, ...(args.cache ? {} : { llm: {} }), fixes }))
  const ms = Math.round(performance.now() - t0)
  const choices = body.clarify?.choices ?? []
  const near = body.clarify?.near ?? []
  rows.push({
    id: it.id,
    lang: it.lang,
    q: it.q,
    kind: it.kind ?? it.category ?? it.set ?? null,
    human_check: !!it.human_check,
    type: body.type ?? null,
    code: body.code ?? null,
    level: body.level ?? null,
    route: routeOf(body),
    reason: body.eval?.reason ?? null,
    quotes: (body.quotes ?? []).map((x) => x.id),
    // The regression sets (add262 §2): what each expects, and the gold texts among those shown.
    expect: it.expected_behavior ?? it.expect ?? null,
    behaviourOk: it.expected_behavior ? BEHAVIOUR[it.expected_behavior]?.includes(body.type) ?? null : null,
    goldShown: (body.quotes ?? []).map((x) => x.id).filter((id) => (it.gold ?? []).includes(id)),
    choices,
    near: near.map((x) => ({ id: x.id, verified: x.verified })),
    nearUnverified: near.filter((x) => !x.verified).length,
    useful: body.clarify ? useful(it, choices, near) : false,
    clarifyNote: body.eval?.clarify ?? null,
    ms,
  })
  process.stdout.write(`\r${rows.length}/${items.length} ${it.id} ${body.type}${rows.at(-1).route ? ` (${rows.at(-1).route})` : ''}${choices.length ? ` +${choices.length}` : ''}            `)
  await new Promise((r) => setTimeout(r, Math.max(0, 60000 / perMinute - ms)))
}
const after = usage()
console.log()

// 0 generated text: every choice read back by its key.
const all = rows.flatMap((r) => r.choices)
const fatwaIds = [...new Set(all.filter((c) => c.src === 'fatwa').map((c) => c.id))]
const hadithKeys = [...new Set(all.filter((c) => c.src === 'hadith').map((c) => `${c.id.slice('hadith:'.length)}|${c.lang}`))]
const stored = new Map()
if (fatwaIds.length) {
  const r = wrJson(`SELECT id, title FROM fatwas WHERE id IN (${fatwaIds.map(q1).join(',')}) AND general = 1`)
  rowsRead += r?.meta?.rows_read ?? 0
  for (const x of r?.results ?? []) stored.set(`fatwa|${x.id}`, x.title)
}
for (const k of hadithKeys) {
  const [id, lang] = k.split('|')
  const r = wrJson(`SELECT title FROM hadiths WHERE id = ${q1(id)} AND lang = ${q1(lang)}`)
  rowsRead += r?.meta?.rows_read ?? 0
  if (r?.results?.[0]) stored.set(`hadith|hadith:${id}|${lang}`, r.results[0].title)
}
const suggestions = fs.readFileSync(path.join(ROOT, 'web/src/config/suggestions.ts'), 'utf8')
const storedOf = (c) =>
  c.src === 'fatwa'
    ? stored.get(`fatwa|${c.id}`)
    : c.src === 'hadith'
      ? stored.get(`hadith|${c.id}|${c.lang}`)
      : (() => {
          const line = suggestions.split('\n').find((l) => l.trim().startsWith(`${c.lang}:`))
          const list = line ? JSON.parse(line.trim().replace(/^[a-z]+:\s*/, '').replace(/,$/, '').replace(/'/g, '"')) : []
          return list[Number(c.id.split(':')[2])]
        })()
for (const r of rows) r.generated = r.choices.filter((c) => storedOf(c) !== c.text).map((c) => c.id)

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—')
const n = rows.length
const abst = rows.filter((r) => r.type === 'abstain')
const L = [`# unclear — ${path.basename(setFile)} (${tag})`, '', `\`eval/run-unclear.mjs\` في ${new Date().toISOString()} على ${base}، بالأحاديث والإصلاحات: ${fixes.join('، ')}، وبلا كاش الإجابات. الأسئلة مصطنعة.`, '']
L.push('## الأرقام', '', '| | العدد | من الكل |', '| --- | --- | --- |')
for (const t of ['answer', 'grade', 'referral', 'abstain', 'error']) L.push(`| ${t} | ${rows.filter((r) => r.type === t).length} | ${pct(rows.filter((r) => r.type === t).length, n)} |`)
const withGold = rows.filter((r) => r.expect && r.goldShown)
if (rows.some((r) => r.behaviourOk !== null)) L.push('', `تطابق السلوك المتوقع (questions.v1): ${rows.filter((r) => r.behaviourOk).length} من ${rows.filter((r) => r.behaviourOk !== null).length}.`)
if (rows.some((r) => r.expect)) L.push('', `جواب فيه نص من gold: ${withGold.filter((r) => r.type === 'answer' && r.goldShown.length).length} من ${rows.filter((r) => r.type === 'answer').length} جوابًا.`)
L.push('', '| طريق الامتناع | العدد | من الامتناع |', '| --- | --- | --- |')
for (const rt of ['threshold', 'answerable', 'card', 'llm_failed']) L.push(`| ${rt} | ${abst.filter((r) => r.route === rt).length} | ${pct(abst.filter((r) => r.route === rt).length, abst.length)} |`)
if (fixes.includes('clarify')) {
  const withC = rows.filter((r) => r.choices.length || r.near.length)
  const u = rows.filter((r) => r.useful === true)
  const hc = rows.filter((r) => r.human_check)
  L.push('', '## clarify', '')
  L.push(`- امتناع معه اقتراح: ${withC.length} من ${abst.length} امتناعًا (${pct(withC.length, n)} من الأسئلة كلها).`)
  L.push(`- له اقتراح واحد مفيد على الأقل بقاعدة الجوانب: ${u.length} من ${n} (${pct(u.length, n)})؛ والهدف ≥ 70%.`)
  L.push(`- عينة الحكم الإنساني: ${hc.length} سؤالًا (العمود «حكم إنساني» أدناه فارغ للمراجع).`)
  L.push(`- نص مولَّد: ${rows.reduce((a, r) => a + r.generated.length, 0)} اختيارًا من ${all.length} لا يساوي صفه المخزن حرفيًا؛ ونصوص قريبة غير مطابقة (verified=false): ${rows.reduce((a, r) => a + r.nearUnverified, 0)}.`)
  const calls = rows.filter((r) => r.clarifyNote?.usage)
  const tin = calls.reduce((a, r) => a + r.clarifyNote.usage.in, 0)
  const tout = calls.reduce((a, r) => a + r.clarifyNote.usage.out, 0)
  L.push(`- نداء clarify: ${calls.length} نداءً، ومتوسط الرموز ${calls.length ? Math.round(tin / calls.length) : 0} إدخالًا و${calls.length ? Math.round(tout / calls.length) : 0} إخراجًا.`)
  L.push(`- أجوبة (answer) في هذه المجموعة: ${rows.filter((r) => r.type === 'answer').length}.`)
}
L.push('', before && after ? `استدعاءات النموذج كلها: ${after.calls - before.calls}، رموز الإدخال: ${after.tin - before.tin}، رموز الإخراج: ${after.tout - before.tout} (usage_monthly في D1 العامل). قراءات D1 للتحقق: ${rowsRead}.` : 'استدعاءات النموذج: لم تُقرأ.')
L.push('', '## كل سؤال', '', '| السؤال | النوع | الطريق | الاقتراحات | النصوص القريبة | مفيد (قاعدة) | حكم إنساني |', '| --- | --- | --- | --- | --- | --- | --- |')
for (const r of rows)
  L.push(`| ${r.id} (${r.lang}, ${r.kind}) ${r.q} | ${r.type ?? r.code} | ${r.route ?? ''} | ${r.choices.map((c) => `${c.text} [${c.src}]`).join('؛ ') || '—'} | ${r.near.map((x) => x.id).join('، ') || '—'} | ${r.useful === null ? '—' : r.useful ? 'نعم' : 'لا'} | ${r.human_check ? '☐' : ''} |`)
fs.mkdirSync(path.join(ROOT, 'eval/reports'), { recursive: true })
const out = path.join(ROOT, `eval/reports/unclear-${tag}`)
fs.writeFileSync(`${out}.md`, L.join('\n') + '\n')
fs.writeFileSync(`${out}.json`, JSON.stringify({ base, fixes, set: setFile, date: new Date().toISOString(), usage: before && after ? { calls: after.calls - before.calls, tokens_in: after.tin - before.tin, tokens_out: after.tout - before.tout } : null, rows }, null, 1) + '\n')
console.log(L.slice(4, 24).join('\n'))
console.log(`written ${path.relative(ROOT, out)}.md / .json`)
