// The air between the lines under the home's belt while an occasion is shown (the medallion's label, the band, the count or
// the greeting, its meaning, the next prayer's line), by their ink, in every language (CLAUDE.md §8: two lines never touch).
// A Hindi or a Thai line, and the mark over «الله», reach further from their line's middle than a Latin one, so no one
// line-height serves them all. Between every two lines there are eight points of air by their ink, always (the council,
// 24 December, item 14). The room from the medallion's foot to the app's bar, less the lines' ink, is shared among them alike;
// where it is short of that, the hero's foot gives the points that lack (home/mihrab/foot.ts, `onFoot`), then the greeting up to
// a fifth of its size. On a short screen what must be over the bar is the band and the large line. The band's title is set in
// the middle of its cartouche by its ink in the same pass. Until this has run, and where the page is a scaled copy, the style
// sheet's own air stands (home-occasion.ts occGap).
import { barTop, footOf, notWhileTyping, restHeight, scrolled, SHORT, still } from '../home/mihrab/foot'
import { refit } from '../home/mihrab/fit'
import { afterFonts, inkBox } from '../ink-centre'

/** A line: its ink's distance from its box's top, the ink's height, its distance from the box's foot (less than 0 where the
 *  letters reach out of the box). */
export type Line = { top: number; ink: number; foot: number }
/** The least air between two lines' ink and the most; and what stays between the last of them and the bar. The least is the
 *  eight points and half of one: where a browser gives the letters' measures in whole points (Chrome on Linux) the drawn
 *  letters stand up to that much nearer than reckoned (7.42 for 8.08 at 390, 25 December). On a short screen the first line
 *  may stand nearer the medallion, which is no line, and the last nearer the bar. */
export const AIR = { least: 8.5, most: 10, end: 4, short: { first: 4, end: 1 } } as const
/** The least the large line is drawn at, of its size; on a short screen, after the foot has given all it has: 20 px, where
 *  Malayalam's title takes two lines of the band. */
export const GIVE = 0.8
export const GIVE_SHORT = 0.65

const inks = (lines: Line[]) => lines.reduce((n, l) => n + l.ink, 0)
/** The points `lines` lack in `room`, each with the least air over it (0 or less: they fit). Pure. */
export const lackOf = (room: number, lines: Line[], short = false): number =>
  inks(lines) + AIR.least * (lines.length - 1) + (short ? AIR.short.first + AIR.short.end : AIR.least + AIR.end) - room
/** The air over each line, in `room`. Pure. */
export function airOf(room: number, lines: Line[]): number {
  return Math.max(AIR.least, Math.min(AIR.most, (room - AIR.end - inks(lines)) / lines.length))
}
/** The size the large line takes for the least air, of its own (1: as it is). Pure. */
export function giveOf(room: number, lines: Line[], large: number, short = false): number {
  const lack = lackOf(room, lines, short)
  return lack <= 0 ? 1 : Math.max(short ? GIVE_SHORT : GIVE, Math.floor((1 - lack / lines[large].ink) * 1000) / 1000)
}
/** The largest size from `k`, which will do, to 1 that `fits`, in five halvings. Pure. */
export function mostOf(k: number, fits: (k: number) => boolean): number {
  let [lo, hi] = [k, 1]
  for (let i = 0; i < 5; i++) {
    const mid = Math.floor(((lo + hi) / 2) * 1000) / 1000
    if (fits(mid)) lo = mid
    else hi = mid
  }
  return lo
}
/** Each line's margin above it, so the air is `gap` from ink to ink (`first`: over the first). Pure. */
export const marginsOf = (gap: number, lines: Line[], first = gap): number[] => lines.map((l, i) => (i ? gap - lines[i - 1].foot : first) - l.top)

const LINES = [
  ['label', '.mh-qlabel'],
  ['band', '.mh-next .mh-band-title'],
  ['big', '.oh-big'],
  ['meaning', '.oh-meaning'],
  ['next', '.oh-next'],
] as const

/** Sets the page's air now, once its fonts are in, and when its size or the band's changes; `onFoot` is told the units the
 *  hero's foot gives. Returns the clean-up. */
export function watchAir(page: HTMLElement, onFoot?: (cut: number) => void): () => void {
  const put = (name: string, v: string | null) => (v == null ? page.style.removeProperty(`--oa-${name}`) : page.style.setProperty(`--oa-${name}`, v))
  const clear = () => ['k', 'title', ...LINES.map(([n]) => n)].forEach((n) => put(n, null))
  const quarter = (v: number) => `${Math.round(v * 4) / 4}px`
  const measure = () => {
    const medal = page.querySelector('.mh-medal-svg')
    const at = page.getBoundingClientRect()
    if (!medal || Math.abs(at.width - page.offsetWidth) > 1) return clear()
    const shown = LINES.map(([name, q]) => [name, page.querySelector<HTMLElement>(q)] as const).filter((x): x is readonly [(typeof x)[0], HTMLElement] => !!x[1]?.getClientRects().length)
    const big = shown.findIndex(([n]) => n === 'big')
    if (big < 0) return clear()
    const read = () =>
      shown.map(([name, el]): Line => {
        const r = el.getBoundingClientRect()
        // the band as it is drawn, 2 px under its box's top (TitleBand.tsx), told by the box as foot.ts bandOf; the others by their letters
        if (name === 'band') return { top: 2, ink: r.height, foot: -2 }
        const i = inkBox(el) ?? r
        return { top: i.top - r.top, ink: i.bottom - i.top, foot: r.bottom - i.bottom }
      })
    // the room, with the page at its top and the hero whole: from the medallion's foot to the app's bar
    const css = getComputedStyle(page)
    const s = parseFloat(css.getPropertyValue('--s')) || 1
    const cut = parseFloat(css.getPropertyValue('--mh-cut')) || 0
    const whole = barTop(page) - (medal.getBoundingClientRect().bottom + scrolled(page) + cut * s)
    // what must be over the bar: every line, or on a short screen as far as the large one
    const short = restHeight() < SHORT
    const must = (l: Line[]) => (short ? l.slice(0, big + 1) : l)
    // the large line at `k` of its size, its words fitted to it there and then: a Tamil count is two rows at its whole size and one at
    // less, and with the one told on this frame and the other on the next it went to and fro between them (an SE after Maghrib in
    // Ramadan, the next prayer's line 44 points under its place: run 52217621214)
    const words = [...shown[big][1].querySelectorAll<HTMLElement>('.mh-fit')]
    const sized = (k: number | null) => {
      put('k', k === null ? null : String(k))
      words.forEach(refit)
      return read()
    }
    const rows = () => words.some((w) => w.dataset.wrap !== undefined)
    let lines = sized(null)
    const two = rows()
    const give = onFoot ? footOf(lackOf(whole, must(lines), short), s) : 0
    onFoot?.(give)
    const room = whole + give * s
    // then the large line gives, by what the drawn letters still lack; where a fifth of its size is not enough it keeps its own,
    // but on a short screen, where every point of it is a point out of the bar
    const end = short ? GIVE_SHORT : GIVE
    for (let k = giveOf(room, must(lines), big, short); k < 1; ) {
      const less = sized(k)
      const still = lackOf(room, must(less), short)
      if (still <= 0.5 || (k <= end && short)) {
        lines = less
        // what was reckoned for two rows is one here: as large as that one may be
        if (two && !rows()) lines = sized(mostOf(k, (x) => lackOf(room, must(sized(x)), short) <= 0.5))
      } else if (k <= end) sized(null)
      else {
        k = Math.max(end, Math.floor((k - Math.max(0.01, still / less[big].ink)) * 1000) / 1000)
        continue
      }
      break
    }
    // on a short screen what is still lacking then comes from the air over the first line, down to a point: the medallion there
    // is no line
    const first = short ? Math.max(1, AIR.short.first - Math.max(0, lackOf(room, must(lines), short))) : undefined
    // the label's own air none where it is not shown (on a short screen)
    put('label', '0px')
    marginsOf(short ? AIR.least : airOf(room, lines), lines, first).forEach((m, i) => put(shown[i][0], quarter(m)))
    // the title in the middle of the cartouche as drawn
    const title = page.querySelector<HTMLElement>('.mh-next .mh-band-h')
    const f = page.querySelector('.mh-next .mh-band-svg [data-frame]')?.getBoundingClientRect()
    const ink = title && inkBox(title)
    if (!ink || !f) return put('title', null)
    put('title', quarter((parseFloat(page.style.getPropertyValue('--oa-title')) || 0) + (f.top + f.bottom - ink.top - ink.bottom) / 2))
  }
  const run = (goes = false) => still(page, measure, goes)
  let raf = 0
  let alive = true
  const soon = () => {
    if (alive && !raf) raf = requestAnimationFrame(() => ((raf = 0), run(true)))
  }
  const [again, end] = notWhileTyping(page, soon)
  // now, so nothing is seen to move; and on the next frame, once the band has taken the size its title asked for
  run()
  soon()
  afterFonts(again)
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(again) : null
  for (const el of page.querySelectorAll('.mh-next .mh-band-title, .mh-next .mh-band-h')) ro?.observe(el)
  window.addEventListener('resize', again)
  return () => {
    alive = false
    if (raf) cancelAnimationFrame(raf)
    ro?.disconnect()
    window.removeEventListener('resize', again)
    end()
    clear()
  }
}
