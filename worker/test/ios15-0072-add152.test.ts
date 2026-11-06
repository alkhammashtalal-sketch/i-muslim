// The iOS app's target is 15.0 (add-on 0072-add152 §4): nothing the app runs may need a newer engine without a fallback.
// Found by building the native bundle for Safari 15 and scanning it: AbortSignal.timeout (Safari 16) in «اسأل», and
// Object.hasOwn (Safari 15.4) in the iCloud keys.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

const WEB = path.resolve(import.meta.dirname, '../../web/src')
const read = (p: string) => fs.readFileSync(path.join(WEB, p), 'utf8')
const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [path.join(d, e.name)] : []))

describe('iOS 15: no newer API without a fallback', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  it('AbortSignal.timeout only inside timeoutSignal (and the Android polyfill); Object.hasOwn nowhere', () => {
    for (const f of walk(WEB)) {
      const s = fs.readFileSync(f, 'utf8')
      const rel = path.relative(WEB, f)
      if (rel !== path.join('api', 'client.ts')) expect(s.includes('AbortSignal.timeout('), rel).toBe(false)
      expect(s.includes('Object.hasOwn('), rel).toBe(false)
    }
    expect(read('api/client.ts').match(/AbortSignal\.timeout\(/g)).toHaveLength(1)
  })
  it('timeoutSignal aborts after its time where AbortSignal.timeout is missing', async () => {
    vi.stubGlobal('__ASK_MOCK__', false) // the build's constant (vite.config.ts define)
    const { timeoutSignal } = await import('../../web/src/api/client')
    const orig = AbortSignal.timeout
    ;(AbortSignal as { timeout?: unknown }).timeout = undefined
    vi.useFakeTimers()
    try {
      const s = timeoutSignal(1000)
      expect(s.aborted).toBe(false)
      vi.advanceTimersByTime(1000)
      expect(s.aborted).toBe(true)
      expect((s.reason as DOMException).name).toBe('TimeoutError')
    } finally {
      vi.useRealTimers()
      ;(AbortSignal as { timeout?: unknown }).timeout = orig
    }
  })
})
