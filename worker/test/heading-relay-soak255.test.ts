// The soak of add255 (soak255): the iOS bridge keeps a listener's callback for the app's life, so the compass must hand
// it a relay that lets go of the screen's handler when the readings stop (web/src/native/heading.ts). Before, each home
// that started the compass stayed in memory with its whole page (WebContent 127 → 566 MB in 45 minutes).
import { describe, expect, it, vi } from 'vitest'

// a stand-in bridge that, like Capacitor's native-bridge.js, never forgets a listener's callback
const kept: ((r: unknown) => void)[] = []
let available = true
const calls: string[] = []
vi.mock('../../web/node_modules/@capacitor/core', () => ({
  registerPlugin: () => ({
    addListener: async (_e: string, f: (r: unknown) => void) => {
      kept.push(f)
      calls.push('addListener')
      return { remove: async () => void calls.push('remove') }
    },
    start: async () => (calls.push('start'), { available }),
    stop: async () => void calls.push('stop'),
  }),
}))

const { relay, startNativeHeading } = await import('../../web/src/native/heading')
const R = { trueHeading: 10, magneticHeading: 12, accuracy: 5 }

describe('native heading: the bridge keeps only a relay (soak255)', () => {
  it('the relay passes readings until cut, then holds nothing', () => {
    const seen: number[] = []
    const r = relay((x) => seen.push(x.trueHeading))
    r.listener(R)
    r.cut()
    r.listener(R)
    expect(seen).toEqual([10])
  })

  it('after stop, the callback the bridge kept no longer reaches the screen', async () => {
    kept.length = 0
    available = true
    const seen: number[] = []
    const stop = await startNativeHeading((x) => seen.push(x.trueHeading))
    expect(stop).toBeTypeOf('function')
    kept[0](R)
    stop!()
    kept[0](R)
    expect(seen).toEqual([10])
    expect(calls.slice(-2)).toEqual(['remove', 'stop'])
  })

  it('no compass: null, and the kept callback is cut at once', async () => {
    kept.length = 0
    available = false
    const seen: number[] = []
    expect(await startNativeHeading((x) => seen.push(x.trueHeading))).toBeNull()
    kept[0](R)
    expect(seen).toEqual([])
  })

  it('the bridge is never given the screen handler itself', async () => {
    kept.length = 0
    available = true
    const handler = () => undefined
    const stop = await startNativeHeading(handler)
    expect(kept[0]).not.toBe(handler)
    stop!()
  })
})
