import { describe, expect, it } from 'vitest'
import { fetchParts, packOf, progressOf, readStored, storeParts, type PackStore } from '../../web/src/anylang/ui-pack'

// Review 9.1 of the server, finding 8: a deploy that changes the interface's strings gives them a new version. A world
// language kept half on the phone (40 parts of 59) dropped the old strings at the first new part and went on from
// there, so its reader saw an interface that was whole turn partly English until the next opening. Now the old strings
// stay beneath the new until all of these have come, and the parts before are asked in the same opening.

const T = 'web/src/i18n#STRINGS'
const store = (): PackStore & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}
const strings = (v: string, n: number) => ({ [T]: { [`k${n}`]: `${v}-${n}` } })
const parts = (v: string, from: number, to: number) => Object.fromEntries(Array.from({ length: to - from }, (_, i) => [String(from + i), strings(v, from + i)]))
/** The Worker with `total` parts; `versionOf` says which strings answer the nth request, `end` the status past a cap. */
const server = (total: number, versionOf: (nth: number) => string, cap = Infinity) => {
  const asked: number[] = []
  const get = (async (url: string) => {
    const part = Number(new URL(url, 'https://x.test').searchParams.get('part'))
    asked.push(part)
    const version = versionOf(asked.length)
    const body = { lang: 'km', version, part, parts: total, status: asked.length > cap ? 'capped' : 'stored', strings: asked.length > cap ? {} : strings(version, part) }
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
  }) as unknown as typeof fetch
  return { asked, get }
}
const shown = (s: PackStore) => packOf(readStored('km', s))[T] as Record<string, string>

describe('new strings on the Worker, a world language kept on the phone', () => {
  it('kept in part: every string that was there stays, and all the new come in the same opening', async () => {
    const s = store()
    storeParts('km', 'v1', 6, parts('v1', 0, 4), s)
    const { asked, get } = server(6, () => 'v2')
    const least: number[] = []
    await fetchParts('km', () => false, { get, s, onPart: () => least.push(Object.keys(shown(s)).length) })
    expect(Math.min(...least)).toBeGreaterThanOrEqual(5)
    expect(asked).toEqual([4, 0, 1, 2, 3, 5])
    expect(progressOf('km', s)).toEqual({ have: 6, total: 6 })
    expect(shown(s)).toEqual({ k0: 'v2-0', k1: 'v2-1', k2: 'v2-2', k3: 'v2-3', k4: 'v2-4', k5: 'v2-5' })
    // nothing of the old is kept once the new are all here
    expect(s.data.get('anylang.ui.km.v1')).not.toContain('v1-')
  })
  it('stopped on the way (a cap, no connection): what has not come yet shows the old, not English, and goes on next time', async () => {
    const s = store()
    storeParts('km', 'v1', 6, parts('v1', 0, 4), s)
    await fetchParts('km', () => false, { get: server(6, () => 'v2', 2).get, s })
    expect(shown(s)).toEqual({ k0: 'v2-0', k1: 'v1-1', k2: 'v1-2', k3: 'v1-3', k4: 'v2-4' })
    const { asked, get } = server(6, () => 'v2')
    await fetchParts('km', () => false, { get, s })
    expect(asked).toEqual([1, 2, 3, 5])
    expect(Object.values(shown(s)).every((x) => x.startsWith('v2-'))).toBe(true)
  })
  it('the language’s pack with the new strings in part, or with none: the old stay beneath', () => {
    const s = store()
    storeParts('km', 'v1', 3, parts('v1', 0, 3), s)
    storeParts('km', 'v2', 3, {}, s)
    expect(shown(s)).toEqual({ k0: 'v1-0', k1: 'v1-1', k2: 'v1-2' })
    storeParts('km', 'v2', 3, parts('v2', 0, 1), s)
    expect(shown(s)).toEqual({ k0: 'v2-0', k1: 'v1-1', k2: 'v1-2' })
    storeParts('km', 'v2', 3, parts('v2', 1, 3), s)
    expect(readStored('km', s)).toEqual({ version: 'v2', total: 3, parts: parts('v2', 0, 3) })
  })
  it('two versions answering in turn during a deploy: it ends', async () => {
    const s = store()
    storeParts('km', 'v1', 6, parts('v1', 0, 4), s)
    const { asked, get } = server(6, (n) => (n % 2 ? 'v2' : 'v3'))
    await fetchParts('km', () => false, { get, s })
    expect(asked.length).toBeLessThanOrEqual(12)
    expect(Object.keys(shown(s))).toHaveLength(6)
  })
})
