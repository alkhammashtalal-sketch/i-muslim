// A screen's shot on the iOS simulator, in TEST builds only (VITE_SKY_TEST=1; sky-test.ts calls it with /sky-test.json's
// `screen`), for «حبر»'s simulator shots and its launch measure (web/scripts/ink-sim-shots.sh; review of 21 Dec 2026).
// It writes its marks to the app's console («SKYPROBE <mark> <json>»):
//   - `paint`: the page's first frame after the launch, in ms from the page's start (performance.now());
//   - with `click`, that element pressed once it is there (the settings' sheet), then the screen left to settle;
//   - with `contrast`, every visible text against what is under it, its own colour on the first painted ground of its
//     ancestors (each partly clear ground laid over the next, the page's root last): WCAG's 4.5:1, or 3:1 for a large
//     text (24 px, or 18.66 px bold); a text over a picture or a gradient is counted apart (its ground is not one colour);
//   - `shown`: the screen ready for its shot.
export type ScreenProbeOpts = { click?: string; contrast?: boolean; settle?: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise<number>((r) => requestAnimationFrame(r))

/** Waits for the page's first child of #root, then its frame: the launch's paint. */
export function firstPaint(log: (mark: string, data: unknown) => void): Promise<void> {
  return new Promise((done) => {
    const root = document.getElementById('root')
    const seen = async () => {
      await frame()
      log('paint', { ms: Math.round(performance.now()) })
      done()
    }
    if (!root) return done()
    if (root.firstElementChild) return void seen()
    const mo = new MutationObserver(() => {
      if (!root.firstElementChild) return
      mo.disconnect()
      void seen()
    })
    mo.observe(root, { childList: true })
  })
}

type Rgba = [number, number, number, number]
const rgba = (c: string): Rgba | null => {
  const m = c.match(/rgba?\(([^)]+)\)/)
  if (!m) return null
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
  return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]
}
const over = (top: Rgba, under: Rgba): Rgba => {
  const a = top[3] + under[3] * (1 - top[3])
  if (a === 0) return [0, 0, 0, 0]
  const mix = (i: number) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a
  return [mix(0), mix(1), mix(2), a]
}
const lum = ([r, g, b]: Rgba) => {
  const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a: Rgba, b: Rgba) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

export function contrastScan() {
  const scope: Element = document.querySelector('dialog[open]') ?? document.body
  const page = rgba(getComputedStyle(document.documentElement).backgroundColor) ?? [255, 255, 255, 1]
  const base: Rgba = page[3] > 0 ? over(page, [255, 255, 255, 1]) : (rgba(getComputedStyle(document.body).backgroundColor) ?? [255, 255, 255, 1])
  const low: string[] = []
  let texts = 0
  let pictured = 0
  const done = new Set<Element>()
  const w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    const el = t.parentElement
    if (!el || done.has(el) || !t.textContent?.trim()) continue
    done.add(el)
    const s = getComputedStyle(el)
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height || s.visibility === 'hidden' || el.closest('[aria-hidden="true"], .sr-only, [inert]')) continue
    if (r.bottom < 0 || r.top > innerHeight) continue
    // the ground: each ancestor's own, partly clear ones laid over the next
    const layers: Rgba[] = []
    let picture = false
    for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
      const as = getComputedStyle(a)
      if (as.backgroundImage !== 'none') {
        picture = true
        break
      }
      const c = rgba(as.backgroundColor)
      if (c && c[3] > 0) {
        layers.push(c)
        if (c[3] >= 1) break
      }
    }
    if (picture) {
      pictured++
      continue
    }
    let ground = layers.length && layers[layers.length - 1][3] >= 1 ? layers[layers.length - 1] : base
    for (let i = layers.length - 1; i >= 0; i--) if (layers[i] !== ground) ground = over(layers[i], ground)
    const fg0 = rgba(s.color)
    if (!fg0) continue
    const fg = over([fg0[0], fg0[1], fg0[2], fg0[3] * Number(s.opacity || 1)], ground)
    const size = parseFloat(s.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700)
    const k = ratio(fg, ground)
    texts++
    if (k < (large ? 3 : 4.5)) {
      const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
      low.push(`${el.tagName.toLowerCase()}${c ? `.${c}` : ''} «${t.textContent.trim().slice(0, 30)}» ${k.toFixed(2)}:1 rgb(${fg.slice(0, 3).map(Math.round)}) on rgb(${ground.slice(0, 3).map(Math.round)})`)
    }
  }
  return { texts, pictured, low }
}

export async function screenProbe(log: (mark: string, data: unknown) => void, o: ScreenProbeOpts) {
  await firstPaint(log)
  await sleep(o.settle ?? 1800)
  if (o.click) {
    const end = performance.now() + 8000
    let el: HTMLElement | null = null
    while (!el && performance.now() < end) {
      el = [...document.querySelectorAll<HTMLElement>(o.click)].filter((e) => e.getClientRects().length > 0).at(-1) ?? null
      if (!el) await sleep(150)
    }
    el?.click()
    // the sheet comes from its own chunk the first time: its dialog awaited, then its slide in
    const end2 = performance.now() + 10_000
    while (el && !document.querySelector('dialog[open]') && performance.now() < end2) await sleep(150)
    log('click', { found: !!el, open: !!document.querySelector('dialog[open]') })
    await sleep(900)
  }
  if (o.contrast) log('contrast', { style: document.documentElement.dataset.style ?? null, ink: document.documentElement.dataset.ink ?? null, ...contrastScan() })
  log('shown', { w: innerWidth, h: innerHeight })
}
