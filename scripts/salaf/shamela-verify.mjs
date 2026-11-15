// Quote verification through al-Maktaba al-Shamila's official MCP service (https://mcp.shamela.ws), add-on 0072-add168
// §1.4: is a text we show on the Shamela page we cite? For every salaf saying and every text we take from shamela.ws.
// It is a checking tool, not a source: it never adds a text to the app, and nothing it reads is written outside
// data/raw (outside git).
//
// The service's terms (https://shamela.ws/page/terms, 19 September 2026; relay/w1/0072-salaf/README.md §1): public and
// read-only; no attempt to exceed the request limits or to rebuild the index; the rights stay with their owners; and
// «التحقق الآلي من تطابق الألفاظ لا يثبت صحة النسبة أو المعنى أو الحكم العلمي». So:
//   - at most one request every 6 seconds (every HTTP request counts, the handshake too, and the last one's time is
//     kept on disk so two runs back to back keep the gap), and the first error stops the run: no retry;
//   - every answer is kept under data/raw/staging-1.3/shamela-mcp/, and a page asked once is never asked again;
//   - one page per text, the cited one: no search, no crawl;
//   - every report carries the line CONDITION below.
//
// What the service offers (tools/list on 14 November 2026, relay/w1/0072-review-queue/shamela-mcp-1.3/tools.json):
// shamela_find, shamela_find_scoped, shamela_open and shamela_open_many, and one resource template (source_page). None
// is a quote-verification tool by name, so, as add-on 0072-add168 §1.4 asks then, the page is opened with
// shamela_open (their terms: search previews are not citable «حتى تُفتح صفحة المصدر») and compared after the same
// normalisation scripts/salaf/salaf-batch.mjs uses: the edition's diacritics dropped, the card's logged fixes undone,
// and the words then found letter for letter. The printed page in the service's citation is set against the card's
// vol_page too.
//
// The client speaks MCP's JSON-RPC over the Streamable HTTP transport with fetch, as the specification documents it
// (https://modelcontextprotocol.io/specification/2025-06-18/basic/transports and .../basic/lifecycle): no SDK, no new
// dependency (the official TypeScript SDK is not in node_modules).
//
//   node scripts/salaf/shamela-verify.mjs <book_id> <page_id> <text>       is the text on that page?
//   node scripts/salaf/shamela-verify.mjs --cards <salaf-daily.json | ref:path> [--cards …] [--pages <dir>]…
//        [--checker <salaf-batch.mjs | ref:path>] [--report <out.md>] [--note <line>]…   every card, both checks side by side
//   node scripts/salaf/shamela-verify.mjs --tools <out.json>                 the service's own listing of its tools
//   node scripts/salaf/salaf-batch.mjs <batch.json> --check --mcp            a batch, the MCP check after the cached one
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CACHE, cachedPage, ROOT, stripDiacritics, unfixed } from './salaf-batch.mjs'

export const ENDPOINT = 'https://mcp.shamela.ws/'
export const PROTOCOL = '2025-06-18'
/** The service's own condition (its terms, §4), on every report this tool prints. */
export const CONDITION = 'التطابق الآلي لا يثبت صحة النسبة'
export const TERMS = 'https://shamela.ws/page/terms'
export const MCP_CACHE = path.join(ROOT, 'data/raw/staging-1.3/shamela-mcp')
export const MIN_INTERVAL_MS = 6000
/** The tool the check uses: there is no verification tool by name (see the header). */
export const TOOL = 'shamela_open'
const UA = 'muslim-app/1.3 quote-check (read-only, one request every 6 s)'
const MAX_CHARS = 16000
const MAX_PARTS = 5

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16)
const fromArabicDigits = (s) => String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))

/** A minimal MCP client for the service: initialise once (lazily), call a tool, keep every tool answer on disk. */
export class ShamelaMcp {
  constructor({ endpoint = ENDPOINT, fetch = globalThis.fetch, cacheDir = MCP_CACHE, interval = MIN_INTERVAL_MS, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), log = () => {} } = {}) {
    Object.assign(this, { endpoint, fetchImpl: fetch, cacheDir, interval, now, sleep, log })
    this.server = null
    this.protocol = null
    this.session = null
    this.requests = 0
    this.nextId = 1
    this.last = 0
  }

  /** The time of the last request to the service, this run's or a previous run's (kept in the cache folder). */
  lastRequest() {
    let disk = 0
    try {
      disk = Number(fs.readFileSync(path.join(this.cacheDir, '.last-request'), 'utf8')) || 0
    } catch {}
    return Math.max(this.last, disk)
  }

  /** One HTTP POST of one JSON-RPC message, never sooner than `interval` after the previous one. */
  async post(message) {
    const wait = this.lastRequest() + this.interval - this.now()
    if (wait > 0) await this.sleep(wait)
    this.last = this.now()
    fs.mkdirSync(this.cacheDir, { recursive: true })
    fs.writeFileSync(path.join(this.cacheDir, '.last-request'), String(this.last))
    this.requests++
    const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'user-agent': UA }
    if (this.protocol) headers['mcp-protocol-version'] = this.protocol
    if (this.session) headers['mcp-session-id'] = this.session
    const res = await this.fetchImpl(this.endpoint, { method: 'POST', headers, body: JSON.stringify(message), signal: AbortSignal.timeout(60_000) })
    const sid = res.headers.get('mcp-session-id')
    if (sid) this.session = sid
    const body = await res.text()
    if (!res.ok) throw new Error(`${this.endpoint} answered HTTP ${res.status} to ${message.method}: ${body.slice(0, 300)}`)
    if (message.id === undefined) return null
    const type = res.headers.get('content-type') ?? ''
    // the transport allows one JSON object or an SSE stream that carries the response among other messages
    const messages = type.includes('text/event-stream')
      ? body
          .split(/\r?\n\r?\n/)
          .map((ev) => ev.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n'))
          .filter(Boolean)
          .map((d) => JSON.parse(d))
      : [JSON.parse(body)]
    const reply = messages.find((m) => m.id === message.id)
    if (!reply) throw new Error(`no answer to ${message.method} in the service's response`)
    if (reply.error) throw new Error(`${message.method}: ${reply.error.code} ${reply.error.message}`)
    return reply.result
  }

  async request(method, params = {}) {
    await this.init()
    return this.post({ jsonrpc: '2.0', id: this.nextId++, method, params })
  }

  /** The lifecycle's handshake: initialize, then notifications/initialized. */
  async init() {
    if (this.server) return
    const r = await this.post({ jsonrpc: '2.0', id: this.nextId++, method: 'initialize', params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'muslim-shamela-verify', version: '1.3.0' } } })
    this.server = r
    this.protocol = r.protocolVersion
    await this.post({ jsonrpc: '2.0', method: 'notifications/initialized' })
    this.log(`connected: ${r.serverInfo?.name} ${r.serverInfo?.version}, protocol ${r.protocolVersion}`)
  }

  cacheFile(name, args) {
    const { book_id, page_id, cursor } = args
    const base = book_id && page_id ? `${book_id}-${page_id}${cursor ? `-${sha(cursor)}` : ''}` : sha(JSON.stringify(args))
    return path.join(this.cacheDir, name, `${base}.json`)
  }

  /** A tool's answer, from the cache when it was asked before; otherwise from the service, then kept. */
  async callTool(name, args) {
    const file = this.cacheFile(name, args)
    if (fs.existsSync(file)) return { ...JSON.parse(fs.readFileSync(file, 'utf8')), cached: true }
    const r = await this.request('tools/call', { name, arguments: args })
    const result = r.structuredContent ?? JSON.parse(r.content?.find((c) => c.type === 'text')?.text ?? 'null')
    const entry = { tool: name, arguments: args, at: new Date(this.now()).toISOString(), server: this.server?.serverInfo ? `${this.server.serverInfo.name} ${this.server.serverInfo.version}` : null, isError: Boolean(r.isError), result }
    // an error is not kept, so a later run may ask again
    if (!r.isError && result && result.ok !== false) {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, JSON.stringify(entry, null, 1) + '\n')
    }
    return { ...entry, cached: false }
  }

  /** One page's body as the service gives it, its continuations joined (one request each, cached each). */
  async openPage(book_id, page_id) {
    let text = ''
    let cursor = null
    let first = null
    for (let i = 0; i < MAX_PARTS; i++) {
      const e = await this.callTool(TOOL, { book_id, page_id, max_chars: MAX_CHARS, ...(cursor ? { cursor } : {}) })
      if (e.isError || !e.result || e.result.ok === false) return { error: e.result?.message ?? e.result?.error ?? 'the tool returned an error', entry: e }
      first ??= e
      text += e.result.text ?? ''
      cursor = e.result.next_cursor
      if (!cursor) break
    }
    return { text, citation: first.result.citation?.markdown ?? null, at: first.at, cached: first.cached, server: first.server, complete: !cursor }
  }
}

/** The printed volume and page in the service's citation, «[الزهد لأحمد بن حنبل (ص ١٦٥)](…)» or «(٣/ ٣٠١)». */
export function printedPage(citation) {
  const m = citation?.match(/\((?:([٠-٩0-9]+)\s*\/\s*)?(?:ص\s*)?([٠-٩0-9]+)\)\]\(/)
  return m ? { vol: m[1] ? Number(fromArabicDigits(m[1])) : null, page: Number(fromArabicDigits(m[2])) } : null
}
/** A card's vol_page, «ص165» or «ج3 - ص301». */
export function volPage(vp) {
  const m = vp?.match(/^(?:ج(\d+)\s*-\s*)?ص(\d+)$/)
  return m ? { vol: m[1] ? Number(m[1]) : null, page: Number(m[2]) } : null
}

/** The comparison salaf-batch.mjs makes: the page without the edition's diacritics holds the words letter for letter. */
export const onPage = (pageText, words) => stripDiacritics(pageText).includes(stripDiacritics(words))
/** Where the words part from the page: the longest opening of them that the page holds (for the report only). */
export function agreedUpTo(pageText, words) {
  const p = stripDiacritics(pageText)
  const w = stripDiacritics(words)
  let lo = 0
  let hi = w.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (p.includes(w.slice(0, mid))) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** Is `text` on page `page_id` of book `book_id`? The verdict, the tool used and the time, also kept in verdicts.jsonl. */
export async function verifyText(client, { book_id, page_id, text, ref = null, label = null }) {
  const out = { book_id, page_id, label, tool: `${TOOL} (${client.endpoint})`, checked_at: new Date(client.now()).toISOString() }
  let pg
  try {
    pg = await client.openPage(book_id, page_id)
  } catch (e) {
    return record(client, { ...out, verdict: 'error', error: e.message, fatal: true })
  }
  if (pg.error) return record(client, { ...out, verdict: 'error', error: pg.error })
  const found = onPage(pg.text, text)
  const r = { ...out, verdict: found ? 'match' : 'mismatch', answered_at: pg.at, from_cache: pg.cached, server: pg.server, citation: pg.citation, complete: pg.complete }
  if (!found) {
    // where the words part from the page: what agrees just before, and the words from there on
    const w = stripDiacritics(text)
    const k = agreedUpTo(pg.text, text)
    Object.assign(r, { agreed_chars: `${k}/${w.length}`, agrees_until: w.slice(Math.max(0, k - 20), k), parts_at: w.slice(k, k + 20) })
  }
  // the printed page, where the caller gives the one it cites
  if (ref) {
    const a = volPage(ref)
    const b = printedPage(pg.citation)
    r.page_ref = !a || !b ? 'unknown' : a.page === b.page && (a.vol ?? b.vol) === (b.vol ?? a.vol) ? 'same' : 'differs'
  }
  return record(client, r)
}
function record(client, r) {
  try {
    fs.mkdirSync(client.cacheDir, { recursive: true })
    fs.appendFileSync(path.join(client.cacheDir, 'verdicts.jsonl'), JSON.stringify(r) + '\n')
  } catch {}
  return r
}

const PAGE_URL = /^https:\/\/shamela\.ws\/book\/(\d+)\/(\d+)(?:#p\d+)?$/
/** A salaf card on its page: the source's words (the logged fixes undone, as salaf-batch.mjs does) on the cited page. */
export async function verifyCard(client, c) {
  const m = c.url?.match(PAGE_URL)
  if (!m) return { verdict: 'error', error: `not a shamela.ws page: ${c.url}`, tool: TOOL }
  let words
  try {
    words = unfixed(c)
  } catch (e) {
    return { verdict: 'error', error: e.message, tool: TOOL }
  }
  return verifyText(client, { book_id: Number(m[1]), page_id: Number(m[2]), text: words, ref: c.vol_page, label: `card ${c.n}` })
}

/** The cached-page side of the same question, exactly as checkCandidate asks it: the words in the card's paragraph. */
export function cachedText(c, dirs = [CACHE]) {
  for (const dir of dirs) {
    const pg = cachedPage(c.url, dir)
    if (!pg) continue
    const para = pg.paras?.[pg.anchor]
    if (!para) return { verdict: 'mismatch', why: `no paragraph ${pg.anchor}`, file: pg.file }
    try {
      return { verdict: stripDiacritics(para).includes(unfixed(c)) ? 'match' : 'mismatch', file: pg.file, printed: pg.pageNum }
    } catch (e) {
      return { verdict: 'mismatch', why: e.message, file: pg.file }
    }
  }
  return { verdict: 'no-page' }
}

/** Both checks of one card side by side. A card passes only when the cached page and the service agree that the words
 *  are there and the printed page is the cited one; a disagreement between the two is a failure to look at. */
export function sideBySide(c, cached, mcp, errors = null) {
  const mcpOk = mcp.verdict === 'match' && mcp.page_ref !== 'differs'
  const agree = cached.verdict === 'no-page' || mcp.verdict === 'error' ? null : cached.verdict === mcp.verdict
  const pass = cached.verdict === 'match' && mcpOk && (errors ?? []).length === 0
  return { n: c.n, sayer: c.sayer, url: c.url, vol_page: c.vol_page, cached, errors, mcp, agree, pass }
}

const mark = (ok) => (ok ? '✓' : '✗')
const mcpWord = (m) => (m.verdict === 'error' ? `error: ${m.error}` : `${m.verdict}${m.agreed_chars ? ` (agrees up to ${m.agreed_chars})` : ''}${m.page_ref && m.page_ref !== 'same' ? `, printed page ${m.page_ref}` : ''}`)
const cachedAr = (c) => (c.verdict === 'no-page' ? 'لا صفحة محفوظة' : c.verdict === 'match' ? 'مطابق' : `غير مطابق${c.why ? ` (${c.why})` : ''}`)
const mcpAr = (m) => (m.verdict === 'match' ? 'مطابق' : m.verdict === 'mismatch' ? `غير مطابق (يتفق ${m.agreed_chars} حرفًا)` : `خطأ: ${m.error}`)
const cachedWord = (c) => (c.verdict === 'no-page' ? 'no cached page' : `${c.verdict}${c.why ? ` (${c.why})` : ''}`)

/** The console report: the condition line first, then one line per card, then the count. */
export function formatLines(rows, { server = null } = {}) {
  const out = [CONDITION, `Shamela MCP${server ? ` (${server})` : ''}, ${ENDPOINT}, tool ${TOOL}, at most one request every ${MIN_INTERVAL_MS / 1000} s: an extra check after the cached pages, never in their place (${TERMS})`]
  for (const r of rows) {
    const note = r.agree === false ? ' | DISAGREE: look at it' : r.agree === null ? ' | no comparison' : ''
    const rest = r.errors?.length ? ` | other cached-check errors: ${r.errors.join('; ')}` : ''
    out.push(`${mark(r.pass)} ${r.n} ${r.sayer}: cached ${cachedWord(r.cached)} | MCP ${mcpWord(r.mcp)} ${r.mcp.answered_at ?? ''}${r.mcp.from_cache ? ' (kept answer)' : ''}${note}${rest}`)
  }
  const agreeN = rows.filter((r) => r.agree === true).length
  const dis = rows.filter((r) => r.agree === false).length
  out.push(`${rows.filter((r) => r.mcp.verdict === 'match').length} of ${rows.length} on their page through the service; ${agreeN} agree with the cached page, ${dis} disagree, ${rows.filter((r) => r.agree === null).length} without a comparison`)
  out.push(CONDITION)
  return out.join('\n')
}

/** The salaf-batch.mjs --check --mcp step: the service asked for every candidate after its cached check. */
export async function mcpAfterCheck(candidates, cachedErrors, { client = new ShamelaMcp({ log: console.log }), dirs = [CACHE] } = {}) {
  const rows = []
  for (const [i, c] of candidates.entries()) {
    const mcp = await verifyCard(client, c)
    rows.push(sideBySide(c, cachedText(c, dirs), mcp, cachedErrors[i] ?? null))
    if (mcp.fatal) break
  }
  console.log(formatLines(rows, { server: client.server?.serverInfo?.version ? `${client.server.serverInfo.name} ${client.server.serverInfo.version}` : null }))
  return rows.length === candidates.length && rows.every((r) => r.pass)
}

/** The run over a card list, as a Markdown report (relay/w1/0072-review-queue/shamela-mcp-1.3/salaf-run.md). */
export function formatMarkdown(rows, { title, lists = [], requests = 0 } = {}) {
  const esc = (s) => String(s ?? '').replace(/\|/g, '\\|')
  const L = [`# ${title ?? 'التحقق من أقوال السلف بخدمة الشاملة MCP'}`, '', `> **${CONDITION}.** (شروط خدمة الشاملة MCP، البند 4: ${TERMS})`, '']
  L.push(`- الخدمة: ${ENDPOINT}، والأداة: \`${TOOL}\` (لا أداة تحقق باسمها في الخدمة)، وطلب واحد كل ${MIN_INTERVAL_MS / 1000} ثوانٍ على الأكثر.`)
  for (const l of lists) L.push(`- ${l}`)
  L.push(`- طلبات هذا التشغيل إلى الخدمة: ${requests}.`, '')
  const agree = rows.filter((r) => r.agree === true)
  const dis = rows.filter((r) => r.agree === false)
  const none = rows.filter((r) => r.agree === null)
  L.push(`**الحاصل:** ${rows.length} بطاقة؛ النص في صفحته عند الخدمة في ${rows.filter((r) => r.mcp.verdict === 'match').length}، ويتفق الفحصان في ${agree.length}، ويختلفان في ${dis.length}، وبلا مقارنة ${none.length} (لا صفحة محفوظة أو خطأ من الخدمة).`, '')
  L.push('| البطاقة | القائل | الصفحة | الصفحة المحفوظة | الخدمة (MCP) | الصفحة المطبوعة | وقت جواب الخدمة | الحكم |', '| --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const r of rows) {
    const mcpFailed = r.mcp.verdict !== 'match' || r.mcp.page_ref === 'differs'
    const verdict = r.agree === false ? '**اختلاف: يُنظر فيه**' : r.agree === null ? (mcpFailed ? '**لم يطابق عند الخدمة: يُنظر فيه**' : 'بلا مقارنة (الخدمة وحدها)') : r.cached.verdict === 'match' ? 'متفقان: النص في صفحته' : 'متفقان: النص ليس في صفحته'
    const cached = esc(cachedAr(r.cached))
    const mcp = esc(mcpAr(r.mcp))
    const pr = { same: `نفسها (${esc(r.vol_page)})`, differs: `**تختلف**: ${esc(r.vol_page)} / ${esc(r.mcp.citation)}`, unknown: 'غير معروفة' }[r.mcp.page_ref] ?? '—'
    L.push(`| ${r.n} | ${esc(r.sayer)} | [${esc(r.url.replace('https://shamela.ws/book/', ''))}](${r.url}) | ${cached} | ${mcp} | ${pr} | ${r.mcp.answered_at ?? '—'} | ${verdict} |`)
  }
  const other = rows.filter((r) => r.errors?.length)
  if (other.length) {
    L.push('', '## ما قاله الفحص المحفوظ في غير النص (`checkCandidate`)', '', 'خارج سؤال الأداة (النص في صفحته)، ويُنقل كما هو للنظر:', '')
    for (const r of other) L.push(`- ${r.n} ${esc(r.sayer)}: ${r.errors.map(esc).join('؛ ')}`)
  }
  const failed = rows.filter((r) => r.mcp.verdict !== 'match' || r.mcp.page_ref === 'differs')
  if (failed.length) {
    L.push('', '## ما لم يطابق عند الخدمة (يُنظر فيه)', '')
    for (const r of failed) {
      const where = r.mcp.verdict === 'mismatch' ? `: يتفق النص والصفحة إلى «…${esc(r.mcp.agrees_until)}»، ثم في النص «${esc(r.mcp.parts_at)}…» وليس في الصفحة` : ''
      L.push(`- ${r.n} ${esc(r.sayer)} (${r.url}): الخدمة «${esc(mcpAr(r.mcp))}»${where}؛ والصفحة المحفوظة: «${esc(cachedAr(r.cached))}».`)
    }
  }
  if (none.length) {
    L.push('', '## بلا مقارنة', '', 'لا صفحة محفوظة لها، فالخدمة وحدها فحصتها:', '')
    for (const r of none) L.push(`- ${r.n} ${esc(r.sayer)}: الخدمة «${esc(mcpAr(r.mcp))}» (${r.url}).`)
  }
  if (dis.length) {
    L.push('', '## الاختلافات', '')
    for (const r of dis) L.push(`- ${r.n} ${esc(r.sayer)}: المحفوظة «${esc(cachedAr(r.cached))}»، والخدمة «${esc(mcpAr(r.mcp))}» (${r.url}).`)
  }
  L.push('', `> **${CONDITION}.**`, '')
  return L.join('\n')
}

/** A file, or <ref>:<path> read from git (another branch's list or checker, as it stands there). */
function readSource(f) {
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8')
  if (/^[\w./-]+:[\w./-]+$/.test(f)) return execFileSync('git', ['show', f], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })
  throw new Error(`no such file: ${f}`)
}

async function main() {
  const argv = process.argv.slice(2)
  const many = (flag) => argv.flatMap((a, i) => (argv[i - 1] === flag ? [a] : []))
  const one = (flag) => many(flag)[0]
  const client = new ShamelaMcp({ log: (s) => console.error(s) })
  if (argv[0] === '--tools') {
    const out = argv[1]
    if (!out) throw new Error('usage: --tools <out.json>')
    const tools = await client.request('tools/list')
    const templates = await client.request('resources/templates/list').catch((e) => ({ error: e.message }))
    const prompts = await client.request('prompts/list').catch((e) => ({ error: e.message }))
    const listing = { endpoint: ENDPOINT, fetched_at: new Date().toISOString(), transport: 'Streamable HTTP (JSON-RPC over POST, fetch)', protocolVersion: client.protocol, serverInfo: client.server.serverInfo, capabilities: client.server.capabilities, instructions: client.server.instructions, tools: tools.tools, resourceTemplates: templates.resourceTemplates ?? templates, prompts, condition: CONDITION, terms: TERMS }
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, JSON.stringify(listing, null, 1) + '\n')
    console.log(`${out}: ${tools.tools.length} tools (${tools.tools.map((t) => t.name).join(', ')}); ${client.requests} requests`)
    console.log(CONDITION)
    return
  }
  if (argv.includes('--cards')) {
    const seen = new Set()
    const cards = []
    const lists = [...many('--note')]
    for (const f of many('--cards')) {
      const d = JSON.parse(readSource(f))
      const added = d.cards.filter((c) => !seen.has(`${c.url}|${c.text}`))
      added.forEach((c) => seen.add(`${c.url}|${c.text}`))
      cards.push(...added)
      lists.push(`\`${f}\`: ${d.cards.length} بطاقة، منها ${added.length} جديدة على ما قبلها`)
    }
    // another branch's checker (its books and rules) when the cards come from that branch: a file, or <ref>:<path>
    let checker = await import('./salaf-batch.mjs')
    if (one('--checker')) {
      let f = path.resolve(one('--checker'))
      if (!fs.existsSync(f)) {
        f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'salaf-checker-')), 'salaf-batch.mjs')
        fs.writeFileSync(f, readSource(one('--checker')))
      }
      checker = await import(pathToFileURL(f).href)
    }
    const dirs = [CACHE, ...many('--pages').map((d) => path.resolve(d))]
    const rows = []
    for (const c of cards) {
      const dir = dirs.find((d) => cachedPage(c.url, d))
      const errors = dir ? checker.checkCandidate(c, dir) : ['page not cached']
      const cached = cachedText(c, dirs)
      // the other errors of the cached check, beside the text one the two checks share
      const textErr = /^(page not cached|no paragraph|text is not in its paragraph|card \d+: fix)/
      const mcp = await verifyCard(client, c)
      rows.push(sideBySide(c, cached, mcp, errors.filter((e) => !textErr.test(e))))
      console.error(`${c.n}: cached ${cached.verdict}, MCP ${mcp.verdict}${mcp.from_cache ? ' (cache)' : ''}`)
      if (mcp.fatal) break
    }
    console.log(formatLines(rows, { server: client.server?.serverInfo ? `${client.server.serverInfo.name} ${client.server.serverInfo.version}` : null }))
    if (one('--report')) {
      lists.push(`الفحص المحفوظ: \`checkCandidate\` من \`${one('--checker') ?? 'scripts/salaf/salaf-batch.mjs'}\`، والصفحات المحفوظة من: ${dirs.map((d) => `\`${path.relative(ROOT, d) || d}\``).join('، ')}`)
      fs.writeFileSync(one('--report'), formatMarkdown(rows, { lists, requests: client.requests }))
      console.log(`${one('--report')}: ${rows.length} cards; ${client.requests} requests`)
    }
    process.exitCode = rows.length === cards.length && rows.every((r) => r.agree !== false && r.mcp.verdict === 'match') ? 0 : 1
    return
  }
  const [book, page, ...words] = argv
  if (!/^\d+$/.test(book ?? '') || !/^\d+$/.test(page ?? '') || !words.length) throw new Error('usage: node scripts/salaf/shamela-verify.mjs <book_id> <page_id> <text> | --cards <salaf-daily.json> … | --tools <out.json>')
  const r = await verifyText(client, { book_id: Number(book), page_id: Number(page), text: words.join(' ') })
  console.log(CONDITION)
  console.log(`${mark(r.verdict === 'match')} book ${book} page ${page}: ${mcpWord(r)} | tool ${r.tool} | answered ${r.answered_at ?? '—'}${r.from_cache ? ' (from the cache)' : ''} | checked ${r.checked_at}${r.citation ? ` | ${r.citation}` : ''}`)
  console.log(CONDITION)
  process.exitCode = r.verdict === 'match' ? 0 : 1
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch((e) => {
    console.error(e.message)
    console.error(CONDITION)
    process.exit(1)
  })
