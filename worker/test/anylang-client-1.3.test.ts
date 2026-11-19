// The device side of a world language's interface (web/src/anylang/ui-pack.ts, add-on 0072-add179 §1): the parts asked
// one at a time and kept on the device; before the Worker's deploy (a 404), a cap or a failure, nothing is kept and
// nothing throws, so the app stays in English with no error; a new version of the strings starts afresh.
import { describe, expect, it } from 'vitest'
import { fetchParts, packOf, progressOf, readStored, type PackStore } from '../../web/src/anylang/ui-pack'
import { askText } from '../../web/src/anylang/text-client'

function store(): PackStore & { data: Map<string, string> } {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const part = (n: number, parts: number, status = 'made', version = 'v1') => ({ lang: 'km', version, part: n, parts, status, strings: { 'web/src/i18n#STRINGS': { [`k${n}`]: `ខ${n}` } } })

describe('fetchParts', () => {
  it('asks each part once, in order, keeps it, and reports each', async () => {
    const s = store()
    const asked: number[] = []
    let drawn = 0
    const get = (async (url: string) => {
      const n = Number(new URL(url, 'https://x.test').searchParams.get('part'))
      asked.push(n)
      return reply(part(n, 3))
    }) as unknown as typeof fetch
    expect(await fetchParts('km', () => false, { get, s, onPart: () => drawn++ })).toBe(3)
    expect(asked).toEqual([0, 1, 2])
    expect(drawn).toBe(3)
    expect(progressOf('km', s)).toEqual({ have: 3, total: 3 })
    expect(packOf(readStored('km', s))['web/src/i18n#STRINGS']).toEqual({ k0: 'ខ0', k1: 'ខ1', k2: 'ខ2' })
    // the next launch asks nothing it has
    asked.length = 0
    expect(await fetchParts('km', () => false, { get, s })).toBe(0)
    expect(asked).toEqual([])
  })
  it('before the deploy (404), at a cap, or when the models failed: nothing kept, nothing thrown', async () => {
    for (const r of [reply({ ok: false, error: 'not_found' }, 404), reply(part(0, 3, 'capped')), reply(part(0, 3, 'failed'))]) {
      const s = store()
      const get = (async () => r.clone()) as unknown as typeof fetch
      await expect(fetchParts('km', () => false, { get, s })).resolves.toBe(0)
      expect(readStored('km', s)).toBeNull()
    }
    const offline = (async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    await expect(fetchParts('km', () => false, { get: offline, s: store() })).resolves.toBe(0)
  })
  it('another reader’s part under way: waits, then takes it; a new version of the strings starts afresh', async () => {
    const s = store()
    let calls = 0
    const get = (async () => reply(calls++ === 0 ? part(0, 1, 'pending') : part(0, 1, 'stored', 'v2'))) as unknown as typeof fetch
    s.setItem('anylang.ui.km.v1', JSON.stringify({ version: 'v1', total: 2, parts: { '1': { t: { a: 'old' } } } }))
    await fetchParts('km', () => false, { get, s, wait: async () => undefined })
    const st = readStored('km', s)!
    expect(st.version).toBe('v2')
    expect(Object.keys(st.parts)).toEqual(['0'])
  })
  it('stops when another language is chosen', async () => {
    const s = store()
    let stop = false
    const get = (async (url: string) => {
      stop = true
      return reply(part(Number(new URL(url, 'https://x.test').searchParams.get('part')), 5))
    }) as unknown as typeof fetch
    await fetchParts('km', () => stop, { get, s })
    expect(progressOf('km', s)!.have).toBeLessThanOrEqual(1)
  })
})

describe('askText (text-client.ts)', () => {
  it('a 404 before the deploy, or no connection, is «none», never thrown', async () => {
    expect(await askText('salaf', '46', 'km', (async () => reply({ error: 'not_found' }, 404)) as unknown as typeof fetch)).toEqual({ status: 'none' })
    expect(
      await askText('salaf', '47', 'km', (async () => {
        throw new TypeError('offline')
      }) as unknown as typeof fetch),
    ).toEqual({ status: 'none' })
  })
})
