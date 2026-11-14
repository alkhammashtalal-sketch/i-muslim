// Quote verification through Shamela's MCP service (add-on 0072-add168 §1.4; scripts/salaf/shamela-verify.mjs), on the
// service's own responses recorded on 14 November 2026 (test/fixtures/shamela-mcp-1.3.json): no network here. A text on
// its page passes, a one-letter difference fails, one request every 6 seconds at most (this run and the next), a page
// asked once is never asked again, and every report carries the service's condition «التطابق الآلي لا يثبت صحة النسبة».
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import fixture from './fixtures/shamela-mcp-1.3.json'
import {
  CONDITION,
  ENDPOINT,
  MIN_INTERVAL_MS,
  ShamelaMcp,
  TOOL,
  cachedText,
  formatLines,
  formatMarkdown,
  mcpAfterCheck,
  printedPage,
  sideBySide,
  verifyCard,
  verifyText,
  volPage,
} from '../../scripts/salaf/shamela-verify.mjs'

type Recorded = { status: number; contentType: string; body: Record<string, unknown> | null }
const FX = fixture as unknown as Record<string, Recorded>

// card 32 of data/salaf-daily.json as it stands (al-Zuhd of Ahmad, report 1122), with its one logged punctuation fix
const CARD = {
  n: 32,
  sayer: 'عوف بن مالك',
  text: 'ما من ذنب إلا وأنا أعرف توبته، قال: قيل: يا أبا عبد الرحمن، وما توبته؟ قال: أن تتركه ثم لا تعود إليه',
  url: 'https://shamela.ws/book/8494/1172#p1',
  vol_page: 'ص165',
  punct_fixes: [{ from: 'أعرف، توبته قال: قيل يا أبا عبد الرحمن وما توبته؟', to: 'أعرف توبته، قال: قيل: يا أبا عبد الرحمن، وما توبته؟' }],
}
// the source's words for it, its fix undone, as on the page once the edition's diacritics are dropped
const WORDS = 'ما من ذنب إلا وأنا أعرف، توبته قال: قيل يا أبا عبد الرحمن وما توبته؟ قال: أن تتركه ثم لا تعود إليه'

const made: string[] = []
const tmp = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'shamela-mcp-'))
  made.push(d)
  return d
}
/** A clock that moves only when the client sleeps or the test says so, and a fetch that answers from the recording. */
function harness({ cacheDir = tmp(), start = Date.UTC(2026, 10, 14, 20), sse = false, fail = 0 } = {}) {
  const clock = { t: start }
  const posts: { at: number; method: string; headers: Record<string, string> }[] = []
  const sleeps: number[] = []
  const fetch = vi.fn(async (_url: string, init: { body: string; headers: Record<string, string> }) => {
    const msg = JSON.parse(init.body) as { id?: number; method: string; params?: { name?: string; arguments?: { book_id: number; page_id: number } } }
    posts.push({ at: clock.t, method: msg.method, headers: init.headers })
    if (fail) return new Response('{"error":"rate_limited"}', { status: fail, headers: { 'content-type': 'application/json' } })
    const key = msg.method === 'tools/call' ? `tools/call ${msg.params!.name} ${msg.params!.arguments!.book_id} ${msg.params!.arguments!.page_id}` : msg.method
    const rec = FX[key]
    if (!rec) return new Response('{"error":"not recorded"}', { status: 404 })
    if (rec.body === null) return new Response(null, { status: rec.status, headers: { 'content-type': rec.contentType } })
    const body = JSON.stringify({ ...rec.body, id: msg.id })
    if (sse) return new Response(`event: message\ndata: ${body}\n\n`, { status: rec.status, headers: { 'content-type': 'text/event-stream' } })
    return new Response(body, { status: rec.status, headers: { 'content-type': rec.contentType } })
  })
  const client = new ShamelaMcp({
    fetch: fetch as unknown as typeof globalThis.fetch,
    cacheDir,
    now: () => clock.t,
    sleep: async (ms: number) => {
      sleeps.push(ms)
      clock.t += ms
    },
  })
  return { client, fetch, posts, sleeps, clock, cacheDir }
}

afterEach(() => vi.restoreAllMocks())
afterAll(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })))

describe('Shamela MCP quote check (add-on 0072-add168 §1.4)', () => {
  it('the recording is the service as it answered: four tools, no verification tool by name, so the check opens the page', () => {
    const init = FX.initialize.body as { result: { serverInfo: { name: string; version: string }; protocolVersion: string; capabilities: { tools: unknown } } }
    expect(init.result.serverInfo.name).toBe('shamela')
    expect(init.result.protocolVersion).toBe('2025-06-18')
    expect(init.result.capabilities.tools).toBeTruthy()
    expect(TOOL).toBe('shamela_open')
    expect(ENDPOINT).toBe('https://mcp.shamela.ws/')
    expect(MIN_INTERVAL_MS).toBe(6000)
  })

  it('a text on its page passes: the verdict, the tool and the time, and the printed page is the cited one', async () => {
    const { client, posts } = harness()
    const r = await verifyText(client, { book_id: 8494, page_id: 1172, text: WORDS, ref: CARD.vol_page })
    expect(r.verdict).toBe('match')
    expect(r.tool).toBe('shamela_open (https://mcp.shamela.ws/)')
    expect(r.answered_at).toMatch(/^2026-11-14T\d\d:\d\d:\d\d\.\d{3}Z$/)
    expect(r.checked_at).toMatch(/^2026-11-14T/)
    expect(r.citation).toBe('[الزهد لأحمد بن حنبل (ص ١٦٥)](https://shamela.ws/book/8494/1172)')
    expect(r.page_ref).toBe('same')
    // the handshake, then one call; the protocol header after initialisation
    expect(posts.map((p) => p.method)).toEqual(['initialize', 'notifications/initialized', 'tools/call'])
    expect(posts[2].headers['mcp-protocol-version']).toBe('2025-06-18')
    expect(posts[0].headers.accept).toBe('application/json, text/event-stream')
    // the card itself: its logged fix undone, as salaf-batch.mjs does
    expect((await verifyCard(client, CARD)).verdict).toBe('match')
    // the edition's diacritics are not part of the comparison, on either side
    expect((await verifyText(client, { book_id: 8494, page_id: 1172, text: 'مَا مِنْ ذَنْبٍ إِلَّا' })).verdict).toBe('match')
    // and the verdict is kept with its time
    const log = fs.readFileSync(path.join(client.cacheDir, 'verdicts.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l))
    expect(log[0]).toMatchObject({ book_id: 8494, page_id: 1172, verdict: 'match', tool: 'shamela_open (https://mcp.shamela.ws/)' })
  })

  it('a one-letter difference fails, and against a cached page that holds the words it is a disagreement, not a pass', async () => {
    const { client } = harness()
    const one = WORDS.replace('توبته قال', 'توبتك قال')
    expect(one.length).toBe(WORDS.length)
    const r = await verifyText(client, { book_id: 8494, page_id: 1172, text: one })
    expect(r.verdict).toBe('mismatch')
    expect(r.agreed_chars).toBe(`${WORDS.indexOf('توبته') + 4}/${WORDS.length}`)
    expect(r.agrees_until.endsWith('أعرف، توبت')).toBe(true)
    expect(r.parts_at.startsWith('ك قال')).toBe(true)
    const card = { ...CARD, text: CARD.text.replace('ذنب', 'ذئب'), punct_fixes: CARD.punct_fixes }
    const mcp = await verifyCard(client, card)
    expect(mcp.verdict).toBe('mismatch')
    const row = sideBySide(card, { verdict: 'match' }, mcp, [])
    expect(row.agree).toBe(false)
    expect(row.pass).toBe(false)
    expect(formatLines([row])).toMatch(/DISAGREE: look at it/)
    // a printed page other than the cited one fails too
    const wrong = await verifyCard(client, { ...CARD, vol_page: 'ص166' })
    expect(wrong.page_ref).toBe('differs')
    expect(sideBySide(CARD, { verdict: 'match' }, wrong, []).pass).toBe(false)
  })

  it('at most one request every 6 seconds, the handshake included, and across two runs through the time kept on disk', async () => {
    const h = harness()
    await verifyText(h.client, { book_id: 8494, page_id: 1172, text: WORDS })
    fs.rmSync(path.join(h.cacheDir, TOOL), { recursive: true })
    await verifyText(h.client, { book_id: 8494, page_id: 1172, text: WORDS })
    expect(h.posts).toHaveLength(4)
    for (let i = 1; i < h.posts.length; i++) expect(h.posts[i].at - h.posts[i - 1].at).toBeGreaterThanOrEqual(6000)
    expect(h.sleeps.length).toBe(3)
    // a second run straight after, on the same folder: it waits for the last request of the first
    fs.rmSync(path.join(h.cacheDir, TOOL), { recursive: true })
    const next = harness({ cacheDir: h.cacheDir, start: h.clock.t + 1000 })
    await verifyText(next.client, { book_id: 8494, page_id: 1172, text: WORDS })
    expect(next.posts[0].at - h.posts[3].at).toBeGreaterThanOrEqual(6000)
    expect(next.sleeps[0]).toBe(5000)
  })

  it('a page asked once is never asked again: a second run reads the kept answer and sends nothing', async () => {
    const first = harness()
    await verifyText(first.client, { book_id: 8494, page_id: 1172, text: WORDS })
    expect(fs.existsSync(path.join(first.cacheDir, 'shamela_open', '8494-1172.json'))).toBe(true)
    const second = harness({ cacheDir: first.cacheDir })
    const r = await verifyText(second.client, { book_id: 8494, page_id: 1172, text: WORDS })
    expect(r.verdict).toBe('match')
    expect(r.from_cache).toBe(true)
    // the time is the service's answer, kept with it
    const kept = JSON.parse(fs.readFileSync(path.join(first.cacheDir, 'shamela_open', '8494-1172.json'), 'utf8')) as { at: string; tool: string }
    expect(kept.tool).toBe('shamela_open')
    expect(r.answered_at).toBe(kept.at)
    expect(second.fetch).not.toHaveBeenCalled()
    expect(second.client.requests).toBe(0)
  })

  it('the service refusing (HTTP 429) stops the run with an error verdict, no retry, and nothing kept', async () => {
    const { client, fetch, cacheDir } = harness({ fail: 429 })
    const r = await verifyText(client, { book_id: 8494, page_id: 1172, text: WORDS })
    expect(r.verdict).toBe('error')
    expect(r.fatal).toBe(true)
    expect(r.error).toMatch(/HTTP 429/)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fs.existsSync(path.join(cacheDir, TOOL))).toBe(false)
  })

  it('the same answers as an SSE stream are read too (the transport allows both)', async () => {
    const { client } = harness({ sse: true })
    expect((await verifyText(client, { book_id: 8494, page_id: 1172, text: WORDS })).verdict).toBe('match')
  })

  it('every report carries the condition line: the console lines, the Markdown run, and the salaf-batch --mcp step', async () => {
    const { client } = harness()
    const mcp = await verifyCard(client, CARD)
    const row = sideBySide(CARD, { verdict: 'no-page' }, mcp, [])
    expect(row.agree).toBeNull()
    const lines = formatLines([row]).split('\n')
    expect(lines[0]).toBe(CONDITION)
    expect(lines.at(-1)).toBe(CONDITION)
    expect(CONDITION).toBe('التطابق الآلي لا يثبت صحة النسبة')
    expect(formatMarkdown([row])).toContain(`**${CONDITION}.**`)
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const ok = await mcpAfterCheck([CARD], [[]], { client, dirs: [] })
    expect(ok).toBe(false) // no cached page to set beside it: not a pass
    const printed = log.mock.calls.map((c) => String(c[0])).join('\n')
    expect(printed.split('\n')).toContain(CONDITION)
    expect(printed).toMatch(/32 عوف بن مالك: cached no cached page \| MCP match/)
  })

  it('the cached side asks the same question in the card paragraph; the citation and vol_page read both forms', () => {
    expect(cachedText(CARD, [])).toEqual({ verdict: 'no-page' })
    expect(printedPage('[سير أعلام النبلاء (٥/ ١٣٣)](https://shamela.ws/book/10906/3905)')).toEqual({ vol: 5, page: 133 })
    expect(printedPage('[الزهد لأحمد بن حنبل (ص ١٦٥)](https://shamela.ws/book/8494/1172)')).toEqual({ vol: null, page: 165 })
    expect(volPage('ج5 - ص133')).toEqual({ vol: 5, page: 133 })
    expect(volPage('ص165')).toEqual({ vol: null, page: 165 })
  })
})
