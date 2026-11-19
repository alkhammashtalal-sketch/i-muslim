// A signal that aborts after `ms`, by a controller and a timer (iOS 15, the app's target, has no AbortSignal.timeout;
// worker/test/ios15-0072-add152.test.ts). Here, not api/client.ts's timeoutSignal: that module carries build-time
// globals the any-language layer's own modules and their tests do without.
export function afterMs(ms: number): AbortSignal {
  const c = new AbortController()
  setTimeout(() => c.abort(), ms)
  return c.signal
}
