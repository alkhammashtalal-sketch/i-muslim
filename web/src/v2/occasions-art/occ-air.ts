// The air between the lines under the home's belt while an occasion is shown (the medallion's label, the band, the count or
// the greeting, its meaning, the next prayer's line), by their ink, in every language (CLAUDE.md §8: two lines never touch).
// A Hindi or a Thai line, and the mark over «الله», reach further from their line's middle than a Latin one, so no one
// line-height serves them all. The room from the medallion's foot to the app's bar, less the lines' ink, is shared among them
// alike; where that is too little the greeting gives up to a fifth of its size. The band's title is set in the middle of its
// cartouche by its ink in the same pass. Only what is under the belt is moved (custom properties on the page, --oa-*); the
// mihrab, its texts and the belt stay where they are. Until this has run, and where the page is a scaled copy, the style
// sheet's own air stands (home-occasion.ts occGap).
import { afterFonts, inkBox } from '../ink-centre'

/** A line: its ink's distance from its box's top, the ink's height, its distance from the box's foot (less than 0 where the
 *  letters reach out of the box). */
export type Line = { top: number; ink: number; foot: number }
/** The least air (Pashto on an Eid, 390 × 844: its letters are the tallest), the air asked for, the most, and the usual where
 *  the phone has no room for the lines over its bar. */
export const AIR = { least: 1.2, want: 3, most: 9, usual: 6 } as const
/** The least the greeting is drawn at, of its size. */
export const GIVE = 0.8

const inks = (lines: Line[]) => lines.reduce((n, l) => n + l.ink, 0)
/** The air between every two lines, before the first and after the last, in `room`. Pure. */
export function airOf(room: number, lines: Line[]): number {
  const free = (room - inks(lines)) / (lines.length + 1)
  return free < AIR.least ? AIR.usual : Math.min(AIR.most, free)
}
/** The size the large line takes for the air asked for, of its own (1: as it is). Pure. */
export function giveOf(room: number, lines: Line[], large: number): number {
  const lack = inks(lines) + AIR.want * (lines.length + 1) - room
  return lack <= 0 ? 1 : Math.max(GIVE, Math.floor((1 - lack / lines[large].ink) * 1000) / 1000)
}
/** Each line's margin above it, so the air is `gap` from ink to ink. Pure. */
export const marginsOf = (gap: number, lines: Line[]): number[] => lines.map((l, i) => gap - l.top - (i ? lines[i - 1].foot : 0))

const LINES = [
  ['label', '.mh-qlabel'],
  ['band', '.mh-next .mh-band-title'],
  ['big', '.oh-big'],
  ['meaning', '.oh-meaning'],
  ['next', '.oh-next'],
] as const

/** Sets the page's air now, once its fonts are in, and when its size or the band's changes. Returns the clean-up. */
export function watchAir(page: HTMLElement): () => void {
  const put = (name: string, v: string | null) => (v == null ? page.style.removeProperty(`--oa-${name}`) : page.style.setProperty(`--oa-${name}`, v))
  const clear = () => ['k', 'title', ...LINES.map(([n]) => n)].forEach((n) => put(n, null))
  const quarter = (v: number) => `${Math.round(v * 4) / 4}px`
  const run = () => {
    const medal = page.querySelector('.mh-medal-svg')
    const at = page.getBoundingClientRect()
    if (!medal || Math.abs(at.width - page.offsetWidth) > 1) return clear()
    const shown = LINES.map(([name, q]) => [name, page.querySelector<HTMLElement>(q)] as const).filter((x): x is readonly [(typeof x)[0], HTMLElement] => !!x[1])
    const big = shown.findIndex(([n]) => n === 'big')
    if (big < 0) return clear()
    const read = () =>
      shown.map(([name, el]): Line => {
        const r = el.getBoundingClientRect()
        // the band by its drawn edges (its picture stands 2 px under its box's top: TitleBand.tsx); the others by their letters
        const i = (name === 'band' ? el.querySelector('.mh-band-svg > rect')?.getBoundingClientRect() : inkBox(el)) ?? r
        return { top: i.top - r.top, ink: i.bottom - i.top, foot: r.bottom - i.bottom }
      })
    // the room, with the page at its top: from the medallion's foot to the app's bar
    let y = at.top
    for (let p = page.parentElement; p; p = p.parentElement) y += p.scrollTop
    const foot = medal.getBoundingClientRect().bottom - at.top + y
    const safe = document.createElement('i')
    safe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:env(safe-area-inset-bottom,0px)'
    page.append(safe)
    const bar = window.innerHeight - safe.getBoundingClientRect().height - 22 - (parseFloat(getComputedStyle(page).getPropertyValue('--v2-nav-h')) || 60)
    safe.remove()
    const room = bar - foot
    put('k', null)
    let lines = read()
    const k = giveOf(room, lines, big)
    if (k < 1) {
      put('k', String(k))
      const less = read()
      // smaller only where that brings the last line over the bar
      if ((room - inks(less)) / (less.length + 1) >= AIR.least) lines = less
      else put('k', null)
    }
    marginsOf(airOf(room, lines), lines).forEach((m, i) => put(shown[i][0], quarter(m)))
    // the title in the middle of the cartouche as drawn
    const title = page.querySelector<HTMLElement>('.mh-next .mh-band-h')
    const f = page.querySelector('.mh-next .mh-band-svg [data-frame]')?.getBoundingClientRect()
    const ink = title && inkBox(title)
    if (!ink || !f) return put('title', null)
    put('title', quarter((parseFloat(page.style.getPropertyValue('--oa-title')) || 0) + (f.top + f.bottom - ink.top - ink.bottom) / 2))
  }
  let raf = 0
  let alive = true
  const soon = () => {
    if (alive && !raf) raf = requestAnimationFrame(() => ((raf = 0), run()))
  }
  // now, so nothing is seen to move; and on the next frame, once the band has taken the size its title asked for
  run()
  soon()
  afterFonts(soon)
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null
  for (const el of page.querySelectorAll('.mh-next .mh-band-title, .mh-next .mh-band-h')) ro?.observe(el)
  window.addEventListener('resize', soon)
  return () => {
    alive = false
    if (raf) cancelAnimationFrame(raf)
    ro?.disconnect()
    window.removeEventListener('resize', soon)
    clear()
  }
}
