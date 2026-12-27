// What the phone itself answers each time the occasions' icon is read or changed (cloud.sh iconwhy puts this beside web/src/sky-test.ts, in a
// TEST build alone; no other build holds it). On GitHub's iPhone simulator Ramadan's icon came and never left (52121863849, 52135848696), and
// the UI test could not say why: here every call of the plugin is told with its answer or its refusal, and every two seconds what the rule
// of web/src/native/OccasionIcon.tsx waits for. The page's own buttons are pressed by the page, so no UI test is needed.
import { registerPlugin } from '@capacitor/core'
import { quietNow, shownOccasions } from './occasions/occasion-store'
import { deviceStorage } from './storage/device'

type Why = { set?: string | null; yes?: boolean; secs?: number }
type Bridge = { nativePromise: (plugin: string, method: string, o?: unknown) => Promise<unknown> }

export function iconWhy(o: Why) {
  const t0 = performance.now()
  const say = (mark: string, data: unknown) => console.log(`ICONWHY ${mark} ${Math.round(performance.now() - t0)} ${JSON.stringify(data)}`)
  window.addEventListener('error', (e) => say('error', String(e.message)))
  window.addEventListener('unhandledrejection', (e) => say('unhandled', String(e.reason)))
  const cap = (window as unknown as { Capacitor: Bridge }).Capacitor
  const was = cap.nativePromise
  cap.nativePromise = (plugin, method, a) => {
    const r = was.call(cap, plugin, method, a)
    if (plugin === 'AppIcon') {
      say('call', { method, a })
      r.then(
        (v) => say('answer', { method, v }),
        (e: { message?: string; code?: string }) => say('refused', { method, why: String(e?.message ?? e), code: e?.code }),
      )
    }
    return r
  }
  const icon = registerPlugin<{ get(): Promise<unknown>; set(o: { name: string | null }): Promise<unknown> }>('AppIcon')
  let entered = false
  let answered = false
  let n = 0
  const tick = setInterval(() => {
    n++
    const enter = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'ابدأ')
    if (enter && !entered && n > 2) {
      entered = true
      enter.click()
      say('entered', {})
      if (o.set !== undefined) setTimeout(() => void icon.set({ name: o.set ?? null }).catch(() => {}), 4000)
    }
    const yes = document.querySelector<HTMLElement>('[data-testid="occasion-icon-yes"]')
    if (yes && o.yes && !answered) {
      answered = true
      yes.click()
      say('yes', {})
    }
    say('state', {
      at: new Date().toISOString(),
      path: location.pathname,
      seen: document.visibilityState,
      over: [...document.querySelectorAll('[aria-modal="true"]')].map((e) => e.getAttribute('data-testid') || e.className.slice(0, 60)),
      asked: !!yes,
      quiet: quietNow(),
      shown: shownOccasions(),
      kept: deviceStorage.getItem('muslim.occasions.icon.v1'),
    })
    // the icon itself, read apart from the rule
    if (n % 5 === 0) void icon.get().catch(() => {})
  }, 2000)
  setTimeout(() => {
    clearInterval(tick)
    say('end', {})
  }, (o.secs ?? 60) * 1000)
}
