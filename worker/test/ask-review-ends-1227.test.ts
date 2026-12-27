// «أراجع النصوص المطابقة…» ends (the independent review of 27 December 2026): a question whose model call failed each time was run
// again for good, and its reader left on that line for a week with no word and no button. The queue gives it TRIES_MAX turns
// (src/queue.ts), and the app stops waiting after REVIEW_MAX_MS whatever server answers it (web/src/api/client.ts); both end as
// the app's own error with «أعد المحاولة» (components/ErrorCard.tsx).
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AskDeps } from '../src/ask'
import type { Env } from '../src/index'
import { backoffMs, Jobs, schema, TRIES_MAX, type JobView, type Sql } from '../src/queue'
import { AskQueue } from '../src/queue-do'
import type { RetrieveResult } from '../src/retrieve'

const ROOT = path.resolve(import.meta.dirname, '../..')
function sqlOf(db = new DatabaseSync(':memory:')): Sql {
  return {
    exec(query, ...b) {
      if (!b.length && !/^\s*(SELECT|INSERT|UPDATE|DELETE)/i.test(query)) return (db.exec(query), { toArray: () => [] })
      const st = db.prepare(query)
      if (/^\s*SELECT/i.test(query)) {
        const rows = st.all(...b) as Record<string, unknown>[]
        return { toArray: () => rows }
      }
      st.run(...b)
      return { toArray: () => [] }
    },
  }
}
const found = { passages: [{ id: 'quran:2:183', score: 1, foundBy: {} }], ranked: [], abstain: false, topVectorScore: 1, topics: [], rowsRead: 0 } as unknown as RetrieveResult

describe('the queue: a question whose model never answers', () => {
  const sql = () => {
    const s = sqlOf()
    schema(s)
    return s
  }
  beforeEach(() => {
    vi.useFakeTimers({ now: Date.parse('2027-02-10T12:00:00Z') })
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('is kept for twenty minutes and more, and ends inside the app’s half hour as an error every version knows; its words are gone, and no more is paid for it', async () => {
    const s = sql()
    let alarm: number | null = null
    let calls = 0
    const deps = { retrieve: async () => found, callLlm: async () => (calls++, { raw: null, usage: { in: 0, out: 0 }, mode: 'live', error: 'ai_error: 5028: deprecated' }) } as unknown as AskDeps
    const row = { id: 'quran:2:183', kind: 'ayah', ref: 'r', url: 'u', text: 't', text_en: null, extra: '{}' }
    const stmt = { bind: () => stmt, first: async () => null, all: async () => ({ results: [row], meta: {} }), run: async () => ({}) }
    const env = { DB: { prepare: () => stmt }, IP_SALT: 'x', LLM_MODE: 'live' } as unknown as Env
    const q = new AskQueue({ storage: { sql: s, getAlarm: async () => alarm, setAlarm: async (t: number) => void (alarm = t) } }, env, deps)
    const { id } = (await (await q.fetch(new Request('https://queue/enqueue', { method: 'POST', body: JSON.stringify({ body: { q: 'سؤال', lang: 'ar' }, isEval: false, base: null, retrieved: found }) }))).json()) as { id: string }
    const began = Date.now()
    const view = async () => (await (await q.fetch(new Request(`https://queue/job/${id}`))).json()) as JobView
    // («ما يرفض أي سؤال، ما يتراجع»: a model away for twenty minutes has lost nobody's question)
    let lost = Infinity
    for (let i = 0; i < 80 && (await view()).state !== 'done'; i++) {
      vi.setSystemTime(Math.max(Date.now(), alarm ?? 0))
      alarm = null
      await q.alarm()
      if ((await view()).state === 'done') lost = Date.now() - began
    }
    const v = await view()
    expect(v).toMatchObject({ state: 'done', status: 500 })
    expect(JSON.parse(v.result!)).toEqual({ type: 'error', code: 'server', message: '' })
    expect(calls).toBe(TRIES_MAX)
    expect(lost).toBeGreaterThan(20 * 60_000)
    expect(lost).toBeLessThan(28 * 60_000)
    expect(s.exec('SELECT input FROM jobs WHERE id = ?', id).toArray()[0].input).toBeNull()
    alarm = null
    vi.setSystemTime(Date.now() + 3_600_000)
    await q.alarm()
    expect(calls).toBe(TRIES_MAX)
    expect(alarm).toBeNull()
  })
  it('the same for one that resets the object at each turn; and one with turns left goes on', () => {
    const s = sql()
    const jobs = new Jobs(s)
    const input = { body: { q: 'س' }, isEval: false, base: null, retrieved: null }
    const [a, b] = [jobs.add(input), jobs.add(input)]
    for (let i = 0; i < TRIES_MAX; i++) {
      jobs.start(a)
      if (i === TRIES_MAX - 1) jobs.start(b)
      jobs.recover()
    }
    expect(jobs.view(a)).toMatchObject({ state: 'done', status: 500 })
    expect(jobs.view(b)).toEqual({ state: 'waiting' })
    vi.setSystemTime(Date.now() + backoffMs(1))
    expect(jobs.next()!.id).toBe(b)
  })
})

describe('the app: what it does when the answer does not come, with the server of today too', () => {
  const kept = new Map<string, string>()
  let answer: () => Promise<Response>
  let polls: number
  let nav: { onLine: boolean }
  const pending = async () => {
    await new Promise((r) => setTimeout(r, 20_000)) // the server holds the poll
    return new Response(JSON.stringify({ type: 'pending', id: 'j', stage: 'review' }), { headers: { 'content-type': 'application/json' } })
  }
  const ERROR = { type: 'error', code: 'server', message: '' }
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers({ now: Date.parse('2027-02-10T12:00:00Z') })
    kept.clear()
    polls = 0
    nav = { onLine: true }
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) })
    vi.stubGlobal('navigator', nav)
    vi.stubGlobal('__ASK_MOCK__', false)
    vi.stubGlobal('fetch', () => (polls++, answer()))
    kept.set('ask.pending', JSON.stringify([{ id: 'j', q: 'سؤال', at: Date.now() }]))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  /** The answer of the question kept, after `ms`: null while it is still asked for. */
  const after = async (ms: number) => {
    const { awaitAnswer } = await import('../../web/src/api/client')
    let got: unknown = null
    void awaitAnswer('j').then((r) => (got = r))
    return async (more = ms) => {
      await vi.advanceTimersByTimeAsync(more)
      return got
    }
  }

  it('a server that says «in review» and nothing else: the error and its button after half an hour, and the question is not asked for at the next opening', async () => {
    answer = pending
    const at = await after(29 * 60_000)
    expect(await at()).toBeNull()
    expect(await at(90_000)).toEqual(ERROR)
    expect(kept.has('ask.pending')).toBe(false)
    const n = polls
    await vi.advanceTimersByTimeAsync(1_800_000)
    expect(polls).toBe(n)
  })
  it('opened again the next day with no answer made: said after one poll', async () => {
    answer = pending
    kept.set('ask.pending', JSON.stringify([{ id: 'j', q: 'سؤال', at: Date.now() - 86_400_000 }]))
    expect(await (await after(21_000))()).toEqual(ERROR)
    expect(polls).toBe(1)
  })
  it('opened again the next day with the answer made: it comes, however late', async () => {
    answer = async () => new Response(JSON.stringify({ type: 'abstain', message: 'm', link: 'l' }))
    kept.set('ask.pending', JSON.stringify([{ id: 'j', q: 'سؤال', at: Date.now() - 86_400_000 }]))
    expect(await (await after(10))()).toMatchObject({ type: 'abstain' })
  })
  it('a server that answers with a page, or that cannot be reached, with a connection: the same after half an hour', async () => {
    for (const a of [async () => new Response('<html>', { status: 502 }), () => Promise.reject(new TypeError('unreachable'))]) {
      vi.resetModules()
      kept.set('ask.pending', JSON.stringify([{ id: 'j', q: 'سؤال', at: Date.now() }]))
      answer = a
      const at = await after(29 * 60_000)
      expect(await at()).toBeNull()
      expect(await at(120_000)).toEqual(ERROR)
    }
  })
  it('with no connection the question waits, and is answered when it is back', async () => {
    nav.onLine = false
    answer = () => Promise.reject(new TypeError('offline'))
    const at = await after(3 * 3_600_000)
    expect(await at()).toBeNull()
    expect(kept.has('ask.pending')).toBe(true)
    nav.onLine = true
    answer = async () => new Response(JSON.stringify({ type: 'abstain', message: 'm', link: 'l' }))
    expect(await at(20_000)).toMatchObject({ type: 'abstain' })
  })
  it('its error has the button to ask again, in the ordinary build and in the other', () => {
    const app = fs.readFileSync(path.join(ROOT, 'web/src/App.tsx'), 'utf8')
    expect(app).toMatch(/case 'error':\s*return <ErrorCard code=\{res\.code\} onRetry=/)
    expect(app).toMatch(/void awaitAnswer\(p\.id\)\.then\(\(res\) => setTurns\(.*status: 'done', res/)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/components/ErrorCard.tsx'), 'utf8')).toMatch(/code === 'network' \|\| code === 'server'\) && onRetry/)
  })
})
