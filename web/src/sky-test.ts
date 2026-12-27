// The iOS simulator's approval shots of the date card's sky (add-on 0071-add16), in TEST builds only: built in when
// VITE_SKY_TEST=1 (never set for the store or the web; main.tsx imports this file behind that switch, so other builds
// do not contain it). Before the first paint it reads /sky-test.json, which web/scripts/sky-sim-shots.sh writes into
// the installed app's own folder for each shot, and then:
//   - saves the place, the interface language and «welcomed», as a user who chose them would have;
//   - moves the page's clock to the shot's moment (Date and Date.now shifted by a fixed offset, so time still runs,
//     as Playwright's clock does in the browser tests), so the next-prayer line, the date and the sky agree;
//   - with `before`, draws no sky (the card's layers and the page's time sky off): the board's «before»;
//   - with `settings`, those settings too (the look and the qibla mark, sky-0072 v11), and with `probe`, the device
//     measurements of sky-probe.ts once the app has started, each step logged as «SKYPROBE <mark> <json>»;
//   - with `scroll`, the screen moved down that many pixels once its page has drawn (add-on 0072-add283: the paper of
//     «هو الله» further down the page, as the reader sees it scrolling);
//   - with `path`, the app opened on that page (a link's way, so no welcome), and with `focus`, the adhkar's reading
//     mode's shots and measures (focus-probe.ts; relay/w1/topics/adhkar-focus.md);
//   - with `thumbs`, the memory gate of the looks' previews (thumbs-probe.ts; scripts/ios-memory-gate.sh);
//   - with `store`, those keys saved as they are (the «اسأل» start screen's recent questions, ask-tabbar-140);
//   - with `screen`, a screen's shot: its first frame's time, a press (a sheet opened), the texts' contrast, and «shown»
//     (screen-probe.ts; scripts/ink-sim-shots.sh, «حبر» on the simulator).
import type { ProbeOpts } from './sky-probe'
import type { FocusProbeOpts } from './focus-probe'
import type { ThumbsProbeOpts } from './thumbs-probe'
import { screenProbe, type ScreenProbeOpts } from './screen-probe'
import { deviceStorage } from './storage/device'
type SkyTest = { at: string; lang?: string; place?: unknown; textScale?: string; before?: boolean; settings?: Record<string, unknown>; probe?: ProbeOpts; scroll?: number; path?: string; focus?: FocusProbeOpts; thumbs?: ThumbsProbeOpts; store?: Record<string, string>; screen?: ScreenProbeOpts }

export async function applySkyTest() {
  let t: SkyTest
  try {
    const r = await fetch('/sky-test.json', { cache: 'no-store' })
    if (!r.ok) return
    t = (await r.json()) as SkyTest
  } catch {
    return
  }
  try {
    deviceStorage.setItem('muslim.welcome.v1', '1')
    // and past what the first opening tells is newly on (v2/journey): over the home it would be the thing measured and pictured
    deviceStorage.setItem('muslim.journey.v1', JSON.stringify({ v: 1, asked: {}, dismissed: {}, done: { at: '2026-12-01T00:00:00.000Z', how: 'later', kind: 'upgrade' } }))
    if (t.place) deviceStorage.setItem('muslim.place.v1', JSON.stringify(t.place))
    // the reading mode's shots each from a fresh day: no place kept, nothing counted
    if (t.focus) for (const k of ['muslim.adhkar.focus.v1', 'muslim.adhkar.v1']) deviceStorage.removeItem(k)
    if (t.lang || t.settings) {
      const lang = t.lang ?? 'ar'
      deviceStorage.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang, fontSize: 'md', simple: false, ...t.settings }))
    }
    if (t.store) for (const [k, v] of Object.entries(t.store)) deviceStorage.setItem(k, v)
  } catch {
    // no storage: the shot shows the first run
  }
  if (t.probe) {
    const probe = t.probe
    setTimeout(() => {
      void import('./sky-probe').then((m) => m.skyProbe((mark, data) => console.log(`SKYPROBE ${mark} ${JSON.stringify(data)}`), probe))
    }, 0)
  }
  // the observer of the first frame set now, before the page is drawn
  if (t.screen) void screenProbe((mark, data) => console.log(`SKYPROBE ${mark} ${JSON.stringify(data)}`), t.screen)
  if (t.path) history.replaceState(null, '', t.path)
  if (t.focus) {
    const focus = t.focus
    setTimeout(() => {
      void import('./focus-probe').then((m) => m.focusProbe((mark, data) => console.log(`SKYPROBE ${mark} ${JSON.stringify(data)}`), focus))
    }, 0)
  }
  if (t.thumbs) {
    // the memory gate of «التصاميم الجاهزة» (thumbs-probe.ts, scripts/ios-memory-gate.sh; Talal 16 Dec §1)
    const thumbs = t.thumbs
    setTimeout(() => {
      void import('./thumbs-probe').then((m) => m.thumbsProbe((mark, data) => console.log(`SKYPROBE ${mark} ${JSON.stringify(data)}`), thumbs))
    }, 0)
  }
  if (t.textScale) document.documentElement.style.setProperty('font-size', t.textScale)
  if (t.scroll) {
    const y = t.scroll
    // the page's own scroller once it is there and long enough (its texts load after the first paint)
    let tries = 0
    const go = () => {
      const sc = document.querySelector<HTMLElement>('.dt-screen')
      if (sc && sc.scrollHeight > sc.clientHeight + y) sc.scrollTop = y
      else if (++tries < 40) setTimeout(go, 150)
    }
    setTimeout(go, 1500)
  }
  if (t.before) {
    const off = document.createElement('style')
    off.textContent = '.sky-l { display: none !important; } :root[data-sky] .v2-sky:not(.is-short) { background: var(--sky) !important; }'
    document.head.append(off)
  }
  const at = new Date(t.at).getTime()
  if (!Number.isFinite(at)) return
  const Real = Date
  const offset = at - Real.now()
  class Shifted extends Real {
    constructor(...a: unknown[]) {
      if (a.length) super(...(a as [number]))
      else super(Real.now() + offset)
    }
    static now() {
      return Real.now() + offset
    }
  }
  globalThis.Date = Shifted as DateConstructor
}
