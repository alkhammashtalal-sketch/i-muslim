// Whose turn it is in «اسأل»'s queue (the independent review of 27 December 2026): one device's sixty questions sent at once kept
// everyone after them six minutes and a half and more, first come first served. What is past a device's six in a minute stands
// behind the others' questions, and so does a question that keeps failing (src/queue.ts). None is refused, and the queue keeps
// nothing of the device.
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PendingResponse } from '../../shared/api'
import { handleAsk, type AskDeps } from '../src/ask'
import type { Env } from '../src/index'
import { backoffMs, BEHIND_AFTER, Jobs, schema, type JobInput, type Sql } from '../src/queue'
import { AskQueue } from '../src/queue-do'
import type { RetrieveResult } from '../src/retrieve'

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
const input = (n: number, behind = false): JobInput => ({ body: { q: `س${n}` }, isEval: false, base: null, retrieved: null, ...(behind ? { behind: true } : {}) })

describe('the order of the questions', () => {
  it('those behind after all the others, each in the order they came', () => {
    const sql = sqlOf()
    schema(sql)
    const jobs = new Jobs(sql)
    const ids = [jobs.add(input(1)), jobs.add(input(2, true)), jobs.add(input(3, true)), jobs.add(input(4))]
    const got: string[] = []
    for (let j = jobs.next(); j; j = jobs.next()) {
      got.push(j.id)
      jobs.start(j.id)
      jobs.finish(j.id, 200, '{}')
    }
    expect(got).toEqual([ids[0], ids[3], ids[1], ids[2]])
    expect(sql.exec('SELECT count(*) AS n FROM behind').toArray()[0].n).toBe(0)
  })
  it('one that has failed three times lets the others go first; once or twice, it keeps its place', () => {
    let t = 1_000_000
    const sql = sqlOf()
    schema(sql)
    const jobs = new Jobs(sql, () => t)
    const bad = jobs.add(input(1))
    const good = jobs.add(input(2))
    for (let i = 1; i <= BEHIND_AFTER; i++) {
      expect(jobs.next()!.id, `after ${i - 1} failures`).toBe(bad)
      jobs.start(bad)
      jobs.fail(bad, 'timeout_or_network')
      t += backoffMs(i)
    }
    expect(jobs.next()!.id).toBe(good)
  })
  it('an object made before this has its questions as they were', () => {
    const db = new DatabaseSync(':memory:')
    const sql = sqlOf(db)
    schema(sql)
    db.exec('DROP TABLE behind')
    db.exec("INSERT INTO jobs (id, input, state, next_at, created_at) VALUES ('old', '{}', 'waiting', 0, 0)")
    schema(sql)
    expect(new Jobs(sql).next()!.id).toBe('old')
  })
})

describe('sixty questions from one device, then one from another', () => {
  beforeEach(() => void vi.spyOn(console, 'log').mockImplementation(() => undefined))
  afterEach(() => void vi.restoreAllMocks())

  it('the other’s is the seventh answered, not the sixty-first; the sixty are all answered, and nothing of either device is kept', async () => {
    const sql = sqlOf()
    const order: string[] = []
    const found = { passages: [{ id: 'quran:2:183', score: 1, foundBy: {} }], ranked: [], abstain: false, topVectorScore: 1, topics: [], rowsRead: 0 } as unknown as RetrieveResult
    const deps = {
      retrieve: async () => found,
      callLlm: async (_e: unknown, m: { content: string }[]) => {
        order.push(/سؤال ([^\s<]+)/.exec(m.at(-1)!.content)![1])
        return { raw: { level: 'A', answerable: false, disputed: false, answer_lang: 'ar', used_passages: [] }, usage: { in: 0, out: 0 }, mode: 'live' }
      },
    } as unknown as AskDeps
    const row = { id: 'quran:2:183', kind: 'ayah', ref: 'r', url: 'u', text: 't', text_en: null, extra: '{}' }
    const stmt = (q: string) => {
      const s = { bind: () => s, first: async () => (/usage_daily/.test(q) ? { count: 1 } : null), all: async () => ({ results: [row], meta: {} }), run: async () => ({}) }
      return s
    }
    const seen = new Map<string, number>()
    const env = {
      DB: { prepare: stmt },
      IP_SALT: 'salt',
      LLM_MODE: 'live',
      EXPLAIN_MODE: 'on_demand',
      ASK_QUEUE: 'on',
      BURST: { limit: async ({ key }: { key: string }) => (seen.set(key, (seen.get(key) ?? 0) + 1), { success: seen.get(key)! <= 6 }) },
    } as unknown as Env
    const queue = new AskQueue({ storage: { sql, getAlarm: async () => 1, setAlarm: async () => undefined } }, env, deps)
    ;(env as { ASK_JOBS?: unknown }).ASK_JOBS = { idFromName: () => ({}), get: () => ({ fetch: (u: string, i?: RequestInit) => queue.fetch(new Request(u, i)) }) }
    const ask = async (q: string, ip: string) =>
      (await (await handleAsk(new Request('https://x/api/ask', { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify({ q, lang: 'ar', canWait: true, v: 2 }) }), env, deps)).json()) as PendingResponse
    for (let i = 1; i <= 60; i++) expect((await ask(`سؤال أ${i}`, '203.0.113.7')).type).toBe('pending')
    expect((await ask('سؤال ب', '198.51.100.9')).type).toBe('pending')
    const kept = JSON.stringify(sql.exec('SELECT * FROM jobs').toArray()) + JSON.stringify(sql.exec('SELECT * FROM behind').toArray())
    for (const x of ['203.0.113.7', '198.51.100.9', ...seen.keys(), ...[...seen.keys()].map((k) => k.slice(4))]) expect(kept).not.toContain(x)
    await queue.alarm()
    expect(order.indexOf('ب')).toBe(6)
    expect(order).toHaveLength(61)
    expect(new Set(order).size).toBe(61)
  })
})
