// The memory gate of «التصاميم الجاهزة» (Talal 16 Dec, relay/w1/topics/talal-1216-review.md §1), in TEST builds only:
// sky-test.ts calls it in the iOS simulator (VITE_SKY_TEST=1, never the store's or the web's build) when the shot's JSON
// carries `thumbs`; scripts/ios-memory-gate.sh reads its marks and the WebKit processes' memory beside them. Nothing here
// is in a build people get.
//
// What it does, as a reader would:
//   - passes the welcome with «ابدأ» and waits for the home page;
//   - opens the settings and «مظهر يومك» (the premium settings: its card opens the looks' sheet);
//   - scrolls the looks' grid from its first row to its last and back, `passes` times, 14 px a frame;
//   - picks `looks` other looks one after another (the toast and the home behind change, the settings stay);
// and all along it follows every preview (.bd-thumb): how long each is blank once on screen, and whether one that was
// drawn shows blank again. Each step is reported through `say` (console.log: «SKYPROBE <mark> <json>»).

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise<number>((r) => requestAnimationFrame(r))

export type ThumbsProbeOpts = { passes?: number; looks?: number; settle?: number; step?: number; hold?: boolean }

async function until<T>(get: () => T | null | undefined | false, ms = 20_000): Promise<T | null> {
  const end = performance.now() + ms
  for (;;) {
    const v = get()
    if (v) return v
    if (performance.now() > end) return null
    await sleep(100)
  }
}

function scroller(el: Element): HTMLElement | null {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const s = getComputedStyle(n)
    if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 4) return n
  }
  return null
}

/** The previews now: how many, how many drawn, their nodes and the area their stills lay out (unscaled, CSS px²). */
export function thumbStats() {
  const all = [...document.querySelectorAll<HTMLElement>('.bd-thumb')]
  let nodes = 0
  let area = 0
  for (const t of all) {
    const still = t.querySelector<HTMLElement>('.bd-thumb-in')
    if (!still) continue
    nodes += still.getElementsByTagName('*').length
    area += still.scrollWidth * still.scrollHeight
  }
  return {
    thumbs: all.length,
    ready: all.filter((t) => t.dataset.thumb === 'ready').length,
    imgs: all.filter((t) => t.querySelector('img.bd-thumb-img')).length,
    thumbNodes: nodes,
    stillArea: Math.round(area),
    docNodes: document.getElementsByTagName('*').length,
    factory: document.querySelectorAll('.bd-factory').length,
  }
}

/** The native layer count (AppViewController.swift LayerCount, debug builds): «LAYERS <mark> {…}» in the app's log. */
const layers = (mark: string) => (window as unknown as { webkit?: { messageHandlers?: { muslimLayers?: { postMessage(m: string): void } } } }).webkit?.messageHandlers?.muslimLayers?.postMessage(mark)

export async function thumbsProbe(say0: (mark: string, data: unknown) => void, o: ThumbsProbeOpts = {}) {
  const say = (mark: string, data: unknown) => {
    say0(mark, data)
    layers(mark)
  }
  // `hold` (the net's test, scripts/ios-page-end-test.sh): the grid opened and scrolled into view, then nothing; the load
  // after the page's process is ended reports what came back (the sheet, its scroll, the welcome) and does nothing
  if (o.hold && sessionStorage.getItem('muslim.probe.held')) {
    const t1 = performance.now()
    await until(() => (window as unknown as { __muslimDrawn?: boolean }).__muslimDrawn, 10_000)
    const drawnMs = Math.round(performance.now() - t1)
    await sleep(1500)
    const sheet = document.querySelector<HTMLElement>('[data-testid=home-look-settings]')
    const sc = sheet && scroller(sheet)
    return say0('back', { drawnMs, pageEnded: (window as unknown as { __muslimPageEnded?: number }).__muslimPageEnded ?? 0, path: location.pathname, settingsOpen: !!sheet, scrollTop: sc ? Math.round(sc.scrollTop) : null, kept: sessionStorage.getItem('muslim.probe.held'), welcome: !!document.querySelector('[data-testid=welcome-start]') })
  }
  const tick = setInterval(() => layers('tick'), 1000)
  const passes = o.passes ?? 30
  const looks = o.looks ?? 5
  const settle = o.settle ?? 1200
  const step = o.step ?? 14
  const t0 = performance.now()
  say('boot', { at: Math.round(t0), href: location.pathname })
  const start = await until(() => document.querySelector<HTMLButtonElement>('[data-testid=welcome-start]'), 15_000)
  if (start) {
    start.click()
    await sleep(900)
  }
  if (!(await until(() => document.querySelector('[data-testid=mihrab-home]:not(.is-loading), .mh-page:not(.is-loading)'), 30_000))) return void (clearInterval(tick), say('fail', { why: 'no home page' }))
  say('home', { ms: Math.round(performance.now() - t0), docNodes: document.getElementsByTagName('*').length })
  await sleep(1500)
  const set = await until(() => document.querySelector<HTMLElement>('[data-testid=mihrab-settings], [data-testid=open-settings]'), 10_000)
  if (!set) return void (clearInterval(tick), say('fail', { why: 'no settings button' }))
  set.click()
  // the premium settings: «مظهر يومك» is a card that opens its sheet
  const sheetOrCard = await until(() => document.querySelector<HTMLElement>('[data-testid=home-look-settings], [data-testid=sp-look-current]'), 15_000)
  if (sheetOrCard?.dataset.testid === 'sp-look-current') sheetOrCard.click()
  const sheet = await until(() => document.querySelector<HTMLElement>('[data-testid=home-look-settings]'), 15_000)
  if (!sheet) return void (clearInterval(tick), say('fail', { why: 'no looks sheet' }))
  const grid = sheet.querySelector<HTMLElement>('.v2-looks') ?? sheet
  const sc = scroller(grid)
  if (!sc) return void (clearInterval(tick), say('fail', { why: 'no scroller' }))

  // every preview's life: blank since (on screen), drawn at, and «blank again» (drawn once, blank later on screen)
  const id = new WeakMap<HTMLElement, string>()
  const keyOf = (t: HTMLElement) => {
    let k = id.get(t)
    if (!k) {
      const host = t.closest<HTMLElement>('[data-testid]')
      const n = host ? [...host.querySelectorAll('.bd-thumb')].indexOf(t) : 0
      k = `${host?.dataset.testid ?? '?'}#${n}`
      id.set(t, k)
    }
    return k
  }
  const blankSince = new Map<string, number>()
  const drawn = new Set<string>()
  const waits: Record<string, number> = {}
  let over1s = 0
  let blankAgain = 0
  const blankAgainKeys = new Set<string>()
  let watching = true
  const view = () => sc.getBoundingClientRect()
  const watch = async () => {
    while (watching) {
      const v = view()
      const now = performance.now()
      for (const t of document.querySelectorAll<HTMLElement>('.bd-thumb')) {
        const r = t.getBoundingClientRect()
        const on = r.bottom > v.top && r.top < v.bottom && r.width > 0
        const k = keyOf(t)
        const ready = t.dataset.thumb === 'ready'
        if (ready) {
          const b = blankSince.get(k)
          if (b !== undefined) {
            const w = Math.round(now - b)
            waits[k] = Math.max(waits[k] ?? 0, w)
            if (w > 1000) over1s++
            blankSince.delete(k)
          }
          drawn.add(k)
        } else if (on) {
          if (!blankSince.has(k)) {
            blankSince.set(k, now)
            if (drawn.has(k)) {
              blankAgain++
              blankAgainKeys.add(k)
            }
          }
        } else blankSince.delete(k)
      }
      await frame()
    }
  }
  void watch()

  const g = () => {
    const v = view()
    const r = grid.getBoundingClientRect()
    const top = sc.scrollTop + (r.top - v.top) - 40
    const bottom = sc.scrollTop + (r.bottom - v.top) - v.height + 40
    return { top: Math.max(0, top), bottom: Math.min(sc.scrollHeight - sc.clientHeight, Math.max(top, bottom)) }
  }
  sc.scrollTop = g().top
  await sleep(settle)
  say('open', { ms: Math.round(performance.now() - t0), ...thumbStats() })
  if (o.hold) {
    clearInterval(tick)
    sc.scrollTop = g().top + 300
    await sleep(800)
    sessionStorage.setItem('muslim.probe.held', String(Math.round(sc.scrollTop)))
    return say0('held', { scrollTop: Math.round(sc.scrollTop) })
  }
  for (let p = 1; p <= passes; p++) {
    const { top, bottom } = g()
    for (let y = top; y <= bottom; y += step) {
      sc.scrollTop = y
      await frame()
    }
    sc.scrollTop = bottom
    await sleep(350)
    for (let y = bottom; y >= top; y -= step) {
      sc.scrollTop = y
      await frame()
    }
    sc.scrollTop = top
    await sleep(350)
    say('pass', { n: p, ms: Math.round(performance.now() - t0), ...thumbStats(), blankAgain, over1s })
  }
  // the looks: `looks` others, each picked from the grid as a reader picks one
  const buttons = [...grid.querySelectorAll<HTMLButtonElement>('button[role=radio][data-testid^=home-look-]')].filter((b) => b.dataset.testid !== 'home-look-mine')
  const order = buttons.filter((b) => b.getAttribute('aria-checked') !== 'true')
  const first = buttons.find((b) => b.getAttribute('aria-checked') === 'true')
  for (let i = 0; i < looks && i < order.length; i++) {
    const b = document.querySelector<HTMLButtonElement>(`[data-testid=${order[i].dataset.testid}]`)
    if (!b) continue
    b.scrollIntoView({ block: 'center' })
    await sleep(300)
    b.click()
    await sleep(settle)
    say('look', { n: i + 1, id: b.dataset.testid, ms: Math.round(performance.now() - t0), ...thumbStats(), blankAgain, over1s })
  }
  // back to the look it had, so the next run starts the same
  if (first) document.querySelector<HTMLButtonElement>(`[data-testid=${first.dataset.testid}]`)?.click()
  await sleep(settle)
  watching = false
  await frame()
  // a preview still blank on screen at the end counts with its wait so far
  for (const [k, b] of blankSince) {
    const w = Math.round(performance.now() - b)
    waits[k] = Math.max(waits[k] ?? 0, w)
    if (w > 1000) over1s++
  }
  const maxWait = Math.max(0, ...Object.values(waits))
  clearInterval(tick)
  say('end', { ms: Math.round(performance.now() - t0), ...thumbStats(), blankAgain, blankAgainKeys: [...blankAgainKeys], over1s, maxWait, waits, stillBlank: [...blankSince.keys()] })
}
