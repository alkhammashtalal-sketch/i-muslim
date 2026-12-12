// The adhkar's reading mode on the iOS simulator (relay/w1/topics/adhkar-focus.md, the shots and the numbers), in TEST
// builds only: sky-test.ts calls it with /sky-test.json's `focus` (VITE_SKY_TEST=1, never the store's or the web's
// build), and web/scripts/adhkar-focus-sim.sh reads its marks from the app's console («SKYPROBE <mark> <json>»):
//   - `show`: the screen of the shot: the first (the dhikr the address names), the sheet open, or the closing screen;
//   - `ink`: the framed texts' boxes, then the same screen with their letters and icons made transparent, so the script
//     finds their ink by the difference of the two screenshots (the e2e's measure, e2e/helpers/ink.ts);
//   - `perf`: the frames in the app's WKWebView: three presses on the counter (from the press to the next frame and to
//     the frame after it, i.e. drawn), the pause and the move to the next dhikr, the next by its button, a drag that
//     follows the finger and its swipe, and the sheet in and out; each as its frames' count, rate, longest gap and gaps
//     over 20 ms (a frame missed at 60 Hz) and 34 ms (two).
export type FocusProbeOpts = { show?: 'first' | 'sheet' | 'end'; ink?: boolean; perf?: boolean; hold?: number }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise<number>((r) => requestAnimationFrame(r))
const q = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)
async function until(sel: string, ms = 20_000) {
  const end = performance.now() + ms
  while (performance.now() < end) {
    const el = q(sel)
    if (el) return el
    await sleep(100)
  }
  return null
}
const BOTH = '.fx-ib, .fx-pill-in, .fx-nav, .fx-count-in, .fx-end-btn'
const Y = '.fx-more, .fx .dhikr-box, .fx-again, .fx-full, .fx-sheet .dhikr-virtue .src a'
const seen = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.width > 1 && r.height > 8 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden'
}

async function gaps(ms: number) {
  const out: number[] = []
  let last = await frame()
  const end = last + ms
  for (;;) {
    const t = await frame()
    out.push(t - last)
    last = t
    if (t > end) return out
  }
}
const stats = (g: number[]) => {
  const sum = g.reduce((a, b) => a + b, 0)
  return { frames: g.length, fps: +(g.length / (sum / 1000)).toFixed(1), max: +Math.max(...g).toFixed(1), over20: g.filter((x) => x > 20).length, over34: g.filter((x) => x > 34).length }
}
const pointer = (type: string, x: number, y: number) => new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 9, isPrimary: true, pointerType: 'touch', button: 0 })

export async function focusProbe(say: (mark: string, data: unknown) => void, o: FocusProbeOpts) {
  const root = await until('[data-testid=adhkar-focus]')
  if (!root || !(await until('[data-testid=focus-card]'))) return say('failed', { root: !!root })
  // the fonts, the meanings, the ayat and the stars
  await document.fonts?.ready
  await sleep(1800)
  if (o.show === 'sheet') {
    q('[data-testid=focus-more]')?.click()
    await sleep(900)
  }
  if (o.show === 'end') {
    for (let i = 0; i < 12 && !q('[data-testid=focus-end]'); i++) {
      q<HTMLButtonElement>('[data-testid=focus-next]')?.click()
      await sleep(420)
    }
    await sleep(900)
  }
  say('shown', { show: o.show ?? 'first', light: root.dataset.light, id: q('[data-testid=focus-card]')?.getAttribute('data-hadith') ?? null, w: innerWidth, h: innerHeight, dpr: devicePixelRatio })
  if (o.ink) {
    const frames = [
      ...[...document.querySelectorAll(BOTH)].filter(seen).map((el) => ({ el, axes: 'both' })),
      ...[...document.querySelectorAll(Y)].filter(seen).map((el) => ({ el, axes: 'y' })),
    ]
    const list = frames.map(({ el, axes }) => {
      const r = el.getBoundingClientRect()
      return { label: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24) || el.className, axes, x: r.left, y: r.top, w: r.width, h: r.height }
    })
    say('ink-on', { frames: list })
    await sleep(o.hold ?? 3000)
    const st = document.createElement('style')
    st.textContent = '[data-ink-off], [data-ink-off] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }'
    for (const { el } of frames) el.setAttribute('data-ink-off', '')
    document.head.append(st)
    await frame()
    await frame()
    say('ink-off', {})
    await sleep(o.hold ?? 3000)
    st.remove()
    for (const { el } of frames) el.removeAttribute('data-ink-off')
  }
  if (o.perf) {
    const out: Record<string, unknown> = {}
    // the counter: each press to its frame and to the frame after (drawn); the third completes it
    const taps: { toFrame: number; drawn: number }[] = []
    for (let i = 0; i < 3; i++) {
      const b = q<HTMLButtonElement>('[data-testid=focus-count]')
      if (!b) break
      const t0 = performance.now()
      b.click()
      const t1 = await frame()
      const t2 = await frame()
      taps.push({ toFrame: +(t1 - t0).toFixed(1), drawn: +(t2 - t0).toFixed(1) })
      if (i < 2) await sleep(350)
    }
    out.taps = taps
    // the pause (0.6 s) and the move to the next dhikr
    out.advance = stats(await gaps(1300))
    out.advancedTo = q('[data-testid=focus-card]')?.getAttribute('data-hadith') ?? null
    await sleep(500)
    // the next by its button
    q<HTMLButtonElement>('[data-testid=focus-next]')?.click()
    out.next = stats(await gaps(500))
    await sleep(500)
    // a drag that follows the finger, then its swipe
    const stage = q('.fx-stage')
    if (stage) {
      const r = stage.getBoundingClientRect()
      const y = r.top + r.height / 2
      const rtl = getComputedStyle(root).direction === 'rtl'
      const x0 = rtl ? r.left + r.width * 0.2 : r.right - r.width * 0.2
      const step = rtl ? 8 : -8
      stage.dispatchEvent(pointer('pointerdown', x0, y))
      const g: number[] = []
      let last = await frame()
      for (let i = 1; i <= 30; i++) {
        stage.dispatchEvent(pointer('pointermove', x0 + step * i, y))
        const t = await frame()
        g.push(t - last)
        last = t
      }
      out.drag = stats(g)
      stage.dispatchEvent(pointer('pointerup', x0 + step * 30, y))
      out.swipe = stats(await gaps(500))
      out.swipedTo = q('[data-testid=focus-card]')?.getAttribute('data-hadith') ?? null
    }
    await sleep(500)
    // the sheet in, and out by its backdrop
    q<HTMLButtonElement>('[data-testid=focus-more]')?.click()
    out.sheetIn = stats(await gaps(500))
    const d = q<HTMLDialogElement>('[data-testid=focus-sheet]')
    d?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    out.sheetOut = stats(await gaps(500))
    out.sheetClosed = !d?.open
    say('perf', out)
  }
  say('done', {})
}
