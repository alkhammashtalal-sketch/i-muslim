// The device measurements of «سماء» (sky-0072 v11), in TEST builds only: sky-test.ts calls it in the iOS simulator
// (VITE_SKY_TEST=1, never the store's or the web's build), and scripts/sky/android-measure.mjs runs the same function
// in the Android emulator's web view over its DevTools socket. Nothing here is in a build people get.
//
// What it does, once the first screen is drawn:
//   - passes the welcome with «ابدأ», as a person does;
//   - reads the first screen: the sky's fit, the temperature's box, the next prayer's line and the tab bar's top;
//   - the scroll protocol of v10: from the top, 700 ms still, then 6 px per animation frame for 100 frames (600 px),
//     each frame's gap recorded; `runs` times;
//   - whether anything still moves (running CSS animations, and the sky's canvases drawn again over a second) and
//     whether what the page shows is shown (the temperature, the next prayer, the marks): for reduced motion;
//   - then the top again (`top` mark) and 420 px down (`scrolled` mark), for the pictures.
// Each step is reported through `say` (console.log in the simulator, a return value over DevTools).

type Box = { x: number; y: number; w: number; h: number; bottom: number; right: number } | null
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise<number>((r) => requestAnimationFrame(r))
const box = (e: Element | null): Box => {
  if (!e) return null
  const r = e.getBoundingClientRect()
  return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom), right: Math.round(r.right) }
}
const shown = (e: Element | null) => {
  if (!e) return false
  const r = e.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return false
  for (let n: Element | null = e; n; n = n.parentElement) {
    const s = getComputedStyle(n)
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false
  }
  return true
}

/** A cheap fingerprint of the sky's canvases: a 16×16 sample of each. */
function canvasPrint(): string {
  const out: number[] = []
  for (const c of Array.from(document.querySelectorAll<HTMLCanvasElement>('[data-testid=sky-top] canvas'))) {
    try {
      if (!c.width || !c.height) continue
      const t = document.createElement('canvas')
      t.width = t.height = 16
      const g = t.getContext('2d')
      if (!g) continue
      g.drawImage(c, 0, 0, 16, 16)
      const d = g.getImageData(0, 0, 16, 16).data
      let h = 0
      for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0
      out.push(h)
    } catch {
      out.push(-1)
    }
  }
  return out.join(',')
}

export type ProbeOpts = { runs?: number; settle?: number; scrolledTo?: number; holdMs?: number }

export async function skyProbe(say: (mark: string, data: unknown) => void, o: ProbeOpts = {}) {
  const runs = o.runs ?? 4
  const t0 = performance.now()
  // the welcome: «ابدأ», as a person passes it
  for (let i = 0; i < 300; i++) {
    const start = document.querySelector<HTMLButtonElement>('[data-testid=welcome-start]')
    if (start) {
      start.click()
      break
    }
    if (document.querySelector('.dt-nextline') && i > 20) break
    await sleep(100)
  }
  for (let i = 0; i < 300 && document.querySelector('.wl'); i++) await sleep(100)
  for (let i = 0; i < 300 && !document.querySelector('.dt-nextline'); i++) await sleep(100)
  await sleep(o.settle ?? 4000)
  const sc = document.querySelector<HTMLElement>('.scroll')
  const sky = document.querySelector('[data-testid=sky-top]')
  const nav = document.querySelector('.v2-nav')
  const next = document.querySelector('.dt-nextline')
  const temp = document.querySelector('[data-testid=sky-temp]')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const first = {
    vw: innerWidth,
    vh: innerHeight,
    dpr: devicePixelRatio,
    ua: navigator.userAgent,
    look: sky ? sky.className : 'original',
    weather: sky?.getAttribute('data-weather') ?? null,
    time: sky?.getAttribute('data-time') ?? null,
    fit: Number(document.querySelector('.sky-fit')?.getAttribute('data-fit') ?? 1),
    temp: box(temp),
    tempText: temp?.textContent ?? null,
    next: box(next),
    navTop: box(nav)?.y ?? null,
    nextWhole: !!next && !!nav && next.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top && next.getBoundingClientRect().top >= 0,
    qiblaMarks: document.querySelectorAll('[data-dir=q]').length,
    reduce,
    sinceStart: Math.round(performance.now() - t0),
  }
  say('first', first)
  // the scroll protocol
  const gaps: number[] = []
  if (sc) {
    for (let r = 0; r < runs; r++) {
      sc.scrollTop = 0
      await sleep(700)
      let last = await frame()
      for (let f = 0; f < 100; f++) {
        sc.scrollTop += 6
        const now = await frame()
        gaps.push(now - last)
        last = now
      }
    }
    sc.scrollTop = 0
  }
  const sorted = [...gaps].sort((a, b) => a - b)
  const p = (q: number) => (sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] * 10) / 10 : null)
  say('scroll', { frames: gaps.length, p50: p(0.5), p95: p(0.95), max: p(1), over20: gaps.filter((g) => g > 20).length, gaps: gaps.map((g) => Math.round(g * 10) / 10) })
  await sleep(700)
  // what still moves, and what is shown
  const a = canvasPrint()
  await sleep(1200)
  const b = canvasPrint()
  const running = (document.getAnimations?.() ?? []).filter((x) => x.playState === 'running')
  // the same by the computed style, for a web view with no getAnimations (Chrome 74): the elements shown with a CSS
  // animation that is not paused
  const animated = Array.from(document.querySelectorAll('.shell *')).filter((e) => {
    const st = getComputedStyle(e)
    return st.animationName && st.animationName !== 'none' && st.animationPlayState !== 'paused' && st.display !== 'none' && shown(e)
  })
  const mem = (performance as Performance & { memory?: { usedJSHeapSize: number; totalJSHeapSize: number } }).memory
  say('motion', {
    reduce,
    canvasesChanged: a !== b,
    canvases: a.split(',').filter(Boolean).length,
    runningAnimations: 'getAnimations' in document ? running.length : null,
    animatedElements: animated.length,
    animatedNames: animated.slice(0, 12).map((e) => getComputedStyle(e).animationName),
    runningNames: running.slice(0, 12).map((x) => (x as CSSAnimation).animationName ?? x.constructor.name),
    stillClass: !!document.querySelector('.sky-top.is-still'),
    shown: { temp: shown(temp), next: shown(next), qibla: shown(document.querySelector('[data-dir=q]')), sky: shown(sky), nav: shown(nav) },
    jsHeapMB: mem ? Math.round(mem.usedJSHeapSize / 1e5) / 10 : null,
  })
  say('top', { scrollTop: sc?.scrollTop ?? 0 })
  await sleep(o.holdMs ?? 4000)
  if (sc) sc.scrollTop = o.scrolledTo ?? 420
  await sleep(600)
  say('scrolled', { scrollTop: sc?.scrollTop ?? 0, next: box(document.querySelector('.dt-nextline')), navTop: box(nav)?.y ?? null })
}
