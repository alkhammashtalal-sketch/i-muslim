import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import source from '../src/config/anylang-ui-source.json'
import { UI_VERSION } from '../src/anylang/ui'
import { applyPack, fetchPack, RECHECK_MS, type LangPack } from '../../web/src/anylang/pack-client'
import { keptPack } from '../../web/src/anylang/pack-store'
import { readStored } from '../../web/src/anylang/ui-pack'

// The look names of Talal's word of 16 December (talal-1216-review.md §3) reach the world languages kept on a phone:
// the interface source's version is the hash of its strings (scripts/anylang/ui-source-lib.ts), so the changed names
// make a new version; the Worker keeps and serves the interface only at that version (anylang/ui.ts), its sealed pack
// carries it, and a phone holding the old one takes the new pack at its weekly check and drops the old parts.

const ROOT = path.resolve(import.meta.dirname, '../..')
const BASE = 'c8f3c5830'
const hashOf = (rows: unknown) => crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 12)
const LOOKS = 'web/src/v2/home/mihrab/strings.ts#LOOKS_TEXT'

describe('the interface source’s version after the look names (talal-1216 §3)', () => {
  it('is the hash of its strings, a new one, and the Worker’s', () => {
    expect(source.version).toBe(hashOf(source.rows))
    const base = JSON.parse(execFileSync('git', ['show', `${BASE}:worker/src/config/anylang-ui-source.json`], { cwd: ROOT, encoding: 'utf8' })) as typeof source
    expect(source.version).not.toBe(base.version)
    expect(UI_VERSION).toBe(source.version)
    // the new names are in it, the removed looks are not
    const en = (k: string) => source.rows.find((r) => r.t === LOOKS && r.k === k)?.en
    expect(en('sky2')).toBe('The sun’s path')
    expect(en('codex1')).toBe('The gilded manuscript')
    expect(en('codex2')).toBeUndefined()
  })
})

describe('a phone holding the old version takes the new one', () => {
  const store = () => {
    const data = new Map<string, string>()
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }
  }
  const T = 'web/src/v2/home/mihrab/strings.ts#LOOKS_TEXT'
  const pack = (version: string, ui: string, sky2: string): LangPack => ({
    v: 1,
    lang: 'km',
    version,
    mark: 'machine',
    label: 'ترجمة آلية',
    support: 'en',
    ui: { version: ui, parts: 1, have: { '0': { [T]: { sky2 } } } },
    text: { salaf: {} },
    rich: { names: {}, lessons: {}, adhkar: {} },
  })
  it('after the week: asked with the old pack’s version, the new pack is applied and the old parts dropped', async () => {
    const s = store()
    const now = 1_000_000_000_000
    applyPack(pack('p-old', 'b94d3bb10588', 'old name'), s, now)
    expect(readStored('km', s)!.version).toBe('b94d3bb10588')
    const asked: string[] = []
    const get = (async (url: string) => {
      asked.push(url)
      return new Response(JSON.stringify(pack('p-new', UI_VERSION, 'new name')), { status: 200, headers: { 'content-type': 'application/json' } })
    }) as unknown as typeof fetch
    expect(await fetchPack('km', { get, s, now: now + RECHECK_MS + 1 })).toBe('applied')
    expect(asked[0]).toContain('have=p-old')
    expect(keptPack('km', s)!.version).toBe('p-new')
    const st = readStored('km', s)!
    expect(st.version).toBe(UI_VERSION)
    expect(JSON.stringify(st.parts)).not.toContain('old name')
    expect(JSON.stringify(st.parts)).toContain('new name')
  })
})
