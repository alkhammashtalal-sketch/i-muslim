// The hero's foot (the council, 24 December, item 13 and the second round's first). The app's bar covered what the page says
// first under the belt: on a phone under 700 points high (an SE) the occasion's name with its count or greeting; and on every
// phone, on a day with the line of the next occasion, that line pushed the next prayer under the bar. On the occasion's own day it
// stands in the place of the medallion's hint (mihrab.css data-line); on a day that only counts to it the hint keeps its place (the
// coordinator, 25 December, item 18) and the line stands under it, or under the prayers' table, as in Ramadan, where the phone has no
// room for both (staysLow). And the sky between the horizon and the belt gives way by what still lacks for
// the next prayer's line to stand eight points over the bar, FOOT_MOST units at the most (Hero.tsx heroFoot). A day with no line
// keeps the sky whole, and an occasion's lines take only the few points they may lack between them (occasions-art/occ-air.ts).
import { Component, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { typing } from '../../../components/keyboard-viewport'
import { afterFonts, canvas, fontOf, inkBox, lettersOf, readsInk } from '../../ink-centre'

/** A screen under this height is short. */
export const SHORT = 700
/** The most the foot gives, in the hero's units: the path's ends then lie along the horizon, their names between it and the
 *  belt (Hero.tsx heroFoot). */
export const FOOT_MOST = 76

/** How long a phone's keyboard takes to go down, and the window to be whole again. */
const KEYBOARD_GOES = 500
let [restW, restH] = [0, 0]
/** The window's height with the keyboard down: while a field is typed in and the keyboard has made the window short, the height it had
 *  before, whatever steps it comes in. (A field may keep the focus with the keyboard put away, by Android's Back: the window is then
 *  whole, and is read as it is.) And under two fingers that enlarge the page, on the site in Safari: its window's height follows them. */
export function restHeight(): number {
  const [w, h] = [window.innerWidth, window.innerHeight]
  if (restH && (window.visualViewport?.scale ?? 1) > 1.01) return restH
  if (w === restW && h < restH && typing(document.activeElement)) return restH
  ;[restW, restH] = [w, h]
  return h
}

/** `run`, but not under the keyboard of a field of the page: it makes the window short, and a minute may pass, and the page keeps its
 *  place under the finger (Android 17: the hero went from 574 to 511 and back). Run once when the keyboard is down, whether the field
 *  is left or not; and at once for another width (the phone turned). With what ends it. */
export function notWhileTyping(page: HTMLElement, run: () => void): [again: () => void, end: () => void] {
  let [held, wait, at] = [false, 0, restHeight()]
  const again = () => {
    const rest = restHeight()
    held = window.innerHeight < rest && page.contains(document.activeElement)
    if (held) return
    at = rest
    run()
  }
  // what was measured in a window that is another height now: the iPhone may say it to the visual viewport alone, and a keyboard still
  // going down when its field is left (or its sheet closed) is measured under
  const other = () => {
    if (held || restHeight() !== at) again()
  }
  const left = () => {
    window.clearTimeout(wait)
    wait = window.setTimeout(other, KEYBOARD_GOES)
  }
  const vv = window.visualViewport
  page.addEventListener('focusout', left)
  vv?.addEventListener('resize', other)
  return [
    again,
    () => {
      window.clearTimeout(wait)
      page.removeEventListener('focusout', left)
      vv?.removeEventListener('resize', other)
    },
  ]
}

/** The top of the app's bar on the screen, with the page at its top. */
export function barTop(page: HTMLElement): number {
  const safe = document.createElement('i')
  safe.style.cssText = 'position:absolute;visibility:hidden;width:0;height:env(safe-area-inset-bottom,0px)'
  page.append(safe)
  const h = safe.getBoundingClientRect().height
  safe.remove()
  return restHeight() - h - 22 - (parseFloat(getComputedStyle(page).getPropertyValue('--v2-nav-h')) || 60)
}
/** How far the page's boxes are drawn above where they stand with nothing scrolled. */
export function scrolled(page: HTMLElement): number {
  let y = 0
  for (let p = page.parentElement; p; p = p.parentElement) y += p.scrollTop
  return y
}
/** The page before the lines under its belt are laid anew: its scroller; whether they are over what is seen; and the place on the screen
 *  of what is seen first under them: the prayers' table, or the foot of its section where the table is over it too. */
export type Held = { scroller: HTMLElement; over: boolean; of: HTMLElement; edge: 'top' | 'bottom'; at: number }
/** That place now; none where the page is at its top, or its scroll is never moved by the browser (the iPhone). */
function placeOf(page?: HTMLElement | null): Held | null {
  const scroller = page?.closest<HTMLElement>('.scroll')
  const [line, table] = [page?.querySelector('.mh-next-main, .oh-next'), page?.querySelector<HTMLElement>('.mh-table')]
  if (!scroller || !line || !table || scroller.scrollTop <= 0 || !('overflowAnchor' in scroller.style)) return null
  const top = scroller.getBoundingClientRect().top
  const passed = table.getBoundingClientRect().bottom <= top
  const [of, edge] = [(passed && table.closest<HTMLElement>('.mh-next')) || table, passed ? 'bottom' : 'top'] as const
  return { scroller, over: line.getBoundingClientRect().bottom <= top, of, edge, at: of.getBoundingClientRect()[edge] }
}
/** How far the scroll goes with the lines over what is seen, so that it stays under the finger. Pure. */
export const followed = (over: boolean, was: number, is: number): number => (over ? Math.round(is - was) : 0)
/** The scroll gone with those lines, by them alone. */
function follow({ scroller, over, of, edge, at }: Held) {
  const by = followed(over && of.isConnected, at, of.getBoundingClientRect()[edge])
  if (by) scroller.scrollTop += by
}

/** `measure`, with the page's scroll held still. Chrome (the site, Android) keeps what is under the finger where it is as lines over it
 *  are laid anew, by moving the scroll; and a measure lays them many times over. In the home scrolled 800 points the scroll went to 481
 *  under it, and the next prayer's line, told from two places of the one page, stood 272 points over its own (run 52198739343).
 *  `goes`: and the scroll goes with what the measure changed in the end. For one on a frame of its own, where the browser has done with
 *  the lines as they were (a Malayalam title of two lines, the frame after Maghrib in Ramadan: 12 points on an SE, run 52220230475). */
export function still(page: HTMLElement, measure: () => void, goes = false) {
  const scroller = page.closest<HTMLElement>('.scroll')
  // (held already since before the minute: BeforeMinute, which lets it go)
  const own = scroller && scroller.style.getPropertyValue('overflow-anchor') !== 'none'
  const was = goes && own ? placeOf(page) : null
  if (own) scroller.style.setProperty('overflow-anchor', 'none')
  try {
    measure()
  } finally {
    // laid to its end while the scroll is still held
    void page.offsetHeight
    if (was) follow(was)
    if (own) scroller.style.removeProperty('overflow-anchor')
  }
}

/** The scroll held from before the line's new words are on the page. They are first laid at the size the old ones had, and the hero's own
 *  measure lays them so before useFoot's: «in 2 hours 59 minutes» for «in 3 hours» came to two rows there, Chrome sent the scroll on by a
 *  row, and the line was then brought back to one with the scroll held: what was under the finger went 45 to 68 points up, one hour's turn
 *  in eighteen (run 52210347607). And so in Ramadan at Maghrib and at Fajr, when the count is another's (occ-air.ts lays its lines). */
export class BeforeMinute extends Component<{ of: string; hero: RefObject<HTMLElement | null>; held: RefObject<Held | null> }> {
  getSnapshotBeforeUpdate(was: { of: string }) {
    const at = was.of === this.props.of ? null : placeOf(this.props.hero.current?.closest<HTMLElement>('.mh-page'))
    if (!at) return null
    this.props.held.current = at
    at.scroller.style.setProperty('overflow-anchor', 'none')
    return null
  }
  // (React asks for it beside the other; the page lets go in useFoot, once its lines are measured)
  componentDidUpdate() {}
  render() {
    return null
  }
}
/** The units the foot gives for `lack` points at the page's scale. Pure. */
export const footOf = (lack: number, s: number, most = FOOT_MOST) => Math.max(0, Math.min(most, Math.ceil(lack / (s || 1))))

/** The height of the band «الصلاة القادمة» on such a day on a short screen, an occasion's own there (TitleBand.tsx `tight`), and the
 *  least it stands over the bar: under an SE's line the most of the foot leaves no eight points for it. */
export const BAND_SHORT = 42
const BAND_CLEAR = 3
/** The foot for a day with a line: what brings `next` (the foot of the next prayer's line, by its letters) eight points over the
 *  bar. On a short screen, where the most would not, what brings the band «الصلاة القادمة» whole over it, else the occasion's line
 *  itself. `y`: their feet on the page with the hero whole. Pure. */
export function footFor(y: { line: number; band: number | null; next: number | null }, bar: number, s: number, short: boolean): number {
  const lack = (foot: number) => foot + 8 - bar
  const inReach = (foot: number | null, clear = 8): foot is number => foot !== null && foot + clear - bar <= FOOT_MOST * s
  if (!short) return footOf(lack(y.next ?? y.line), s)
  return footOf(lack(inReach(y.next) ? y.next : inReach(y.band, BAND_CLEAR) ? y.band : y.line), s)
}
/** The size «when» takes beside the prayer's name so the two stand on one row, of its own; under the least it goes to the next
 *  row, and is there as wide as that row at the most (a Tamil one). Pure. (22 of its 28 points: at 0.8 an Indonesian «Magrib» with
 *  its longest wait went to two rows for a hundredth, and took the line of the occasion under the table all day.) */
export const WHEN_LEAST = 0.78
export const WHEN_UNDER = 0.6
export function whenSize(room: number, name: number, gap: number, when: number): number {
  const beside = (room - name - gap) / when
  const k = beside >= WHEN_LEAST ? beside : Math.max(WHEN_UNDER, room / when)
  return k >= 1 ? 1 : Math.floor(k * 1000) / 1000
}
/** The least the prayer's own name is drawn at, of its size, where the foot has no more to give (a Turkish «Öğle», a Malayalam
 *  name: their letters reach far up and down). «When» on a row of its own keeps its proportion to it down to there: at 0.78 of its own
 *  a Russian day («Магриб» over «через 2 часа 59 минут») lacked 1.7 points at 390, and its occasion's line went under the table. */
export const NAME_LEAST = 0.7

/** The air between the medallion's word (its hint, or the compass's) and the occasion's line under it: mihrab.css. */
export const UNDER_WORD = 5
/** Whether the occasion's line stands under the prayers' table, on a day when a word stands under the medallion: with the line under
 *  that word, `foot` (the next prayer's line, its name at its least; on a short screen the band) would not be `clear` points over the
 *  bar with the most the foot gives. `low`: it is there now, and comes back with three points to spare, so it does not go to and fro.
 *  Pure. */
export const staysLow = (foot: number, bar: number, s: number, low: boolean, clear = 8): boolean => foot + clear - bar - FOOT_MOST * s > (low ? -3 : 0.25)

/** The line's place, held after TURNS turns of the same page (`of`: its words, its scale and its window): two places that measure otherwise
 *  would send it to and fro for ever, and React ends a page that draws itself again without rest (in English at the phone's largest text
 *  the whole home was gone: round 51995730940). The third turn is the one under the table, where nothing is behind the app's bar.
 *  Turns with a second's rest between them are the page's own changes, its fonts come or its text made larger, and are not counted
 *  together; a line that is held under the table stays so. Whether it may turn at `now`; pure but for `t`, the page's own count. */
export const TURNS = 3
const REST = 1000
export type Turns = { of: string; n: number; at: number }
export const NO_TURNS: Readonly<Turns> = { of: '', n: 0, at: 0 }
export function mayTurn(t: Turns, of: string, to: boolean, now: number): boolean {
  if (t.of !== of || ((to || t.n < TURNS) && now - t.at > REST)) [t.of, t.n] = [of, 0]
  if (t.n >= TURNS && !to) return false
  t.n++
  t.at = now
  return true
}

/** A text's letters in a line's face: their width, and their reach over the line and under it. */
export type Reach = { wide: number; up: number; down: number }
/** «When» beside a name `name` wide, or on a row of its own, there in proportion to the name's `size`: its size of its own. Pure. */
export function whenLaid(room: number, name: number, gap: number, when: number, size: number): { k: number; own: boolean } {
  const own = (room - name - gap) / when < WHEN_LEAST
  const k = whenSize(room, name, gap, when)
  return { k: own ? Math.min(k, Math.max(NAME_LEAST, size)) : k, own }
}
/** The room a day's next prayer line takes under the band at its most, eight points of air with it: of the five prayers' names at
 *  `size`, each with the longest wait for it, laid as setLine lays this hour's. Pure. */
export const dayLine = (lines: readonly { name: Reach; wait: Reach }[], room: number, gap: number, size: number): number =>
  Math.max(
    ...lines.map(({ name, wait }) => {
      const { k, own } = whenLaid(room, name.wide, gap, wait.wide, size)
      return own ? 16 + name.up + name.down + (wait.up + wait.down) * k : 8 + Math.max(name.up, wait.up * k) + Math.max(name.down, wait.down * k)
    }),
  )
/** The letters of `words` as the element writes them, at `size` of the size it has now. */
function reachOf(el: HTMLElement, words: string, size = 1): Reach | null {
  const g = canvas()
  if (!g || !readsInk(g)) return null
  const cs = getComputedStyle(el)
  const px = parseFloat(cs.fontSize) * size
  const font = fontOf(cs).replace(cs.fontSize, `${px}px`)
  const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr'
  g.font = font
  g.direction = dir
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  const m = g.measureText(words)
  const l = lettersOf(words, font, dir, m, px)
  return { wide: m.width, up: l.ascent, down: l.descent }
}

/** The band «الصلاة القادمة» on the screen: drawn two points under its box's top (TitleBand.tsx). Told by its box and not by its drawing,
 *  whose place the browser rounds to a whole point of the screen: another place of the page gave the line another height, and the hero a
 *  point more or less by how often the page had been measured (the home of «حبر» and of «مزخرف», one point apart: round 51995730940). */
function bandOf(page: HTMLElement): { top: number; bottom: number } | undefined {
  const r = page.querySelector('.mh-next .mh-band-title')?.getBoundingClientRect()
  return r && { top: r.top + 2, bottom: r.bottom + 2 }
}

const LINE_VARS = ['--mh-when', '--mh-main', '--mh-under', '--mh-name'] as const
const clearLine = (page: HTMLElement) => LINE_VARS.forEach((v) => page.style.removeProperty(v))
/** The next prayer's line on such a day, its name at `size` of its own: its name and when on one row where they can be, eight
 *  points by their ink under the band and between two rows. The foot of its letters on the screen, the height that gives with
 *  `size`, and the foot of the day's lowest line (dayLine: MihrabHome.tsx data-day). */
function setLine(page: HTMLElement, size = 1): { foot: number; gives: number; lowest: () => number } | null {
  const main = page.querySelector<HTMLElement>('.mh-next-main')
  const name = main?.querySelector<HTMLElement>('.mh-next-name')
  const when = main?.querySelector<HTMLElement>('.mh-next-in')
  const band = bandOf(page)
  clearLine(page)
  if (!main || !name || !when || !band) return null
  if (size < 1) page.style.setProperty('--mh-name', String(size))
  const wide = when.style.whiteSpace
  when.style.whiteSpace = 'nowrap'
  const row = [main.clientWidth, name.getBoundingClientRect().width, parseFloat(getComputedStyle(main).columnGap) || 0] as const
  const { k } = whenLaid(...row, when.getBoundingClientRect().width, size)
  when.style.whiteSpace = wide
  if (k < 1) page.style.setProperty('--mh-when', String(k))
  const ink = (el: HTMLElement) => inkBox(el) ?? el.getBoundingClientRect()
  const [n, w] = [ink(name), ink(when)]
  const under = when.getBoundingClientRect().top > (n.top + n.bottom) / 2
  page.style.setProperty('--mh-main', `${(8 - (Math.min(n.top, under ? n.top : w.top) - band.bottom)).toFixed(2)}px`)
  if (under) page.style.setProperty('--mh-under', `${(8 - (w.top - n.bottom)).toFixed(2)}px`)
  const foot = Math.max(ink(name).bottom, ink(when).bottom)
  const lowest = () => {
    const lines = (when.dataset.day ?? '').split('\n').flatMap((x) => {
      const [p, w] = x.split('\t')
      const [a, b] = w ? [reachOf(name, p), reachOf(when, w, 1 / Math.min(1, k))] : [null, null]
      return a && b ? [{ name: a, wait: b }] : []
    })
    return lines.length ? band.bottom + dayLine(lines, row[0], row[2], size) : foot
  }
  return { foot, gives: n.bottom - n.top + (under && size > NAME_LEAST ? w.bottom - w.top : 0), lowest }
}

/** The foot on a day of no occasion, and whether the line of the next one stands under the prayers' table. An occasion's own foot is
 *  told by occ-air.ts (`set`). `[low, setLow]`: that place, the page's own state, since the line's words are fitted to it before this
 *  measures them (a long line stands on two rows; measured on one it went to and fro at the usual text size too). `on`: the mihrab's hero, on the page itself and not in a preview. `minute`: the page's `now`; and
 *  the last of what is given back, what BeforeMinute is told. */
export function useFoot(
  hero: RefObject<HTMLElement | null>,
  on: boolean,
  occasion: boolean,
  s: number,
  key: string,
  [low, setLow]: [boolean, (low: boolean) => void],
  minute: Date,
): [number, (n: number) => void, boolean, { of: string; held: RefObject<Held | null> }] {
  const [cut, set] = useState(0)
  // the page (its words, scale and window) that place was last decided for with the fonts in: on any other it is decided anew, with no
  // points to spare asked of it. The home's first measure is at its full size, before its scale is known, and a Malay line went under
  // the table by it and stayed there (premium, 390 by 844, on the way back from an answer: runs 52016213930, 52019756379)
  const held = useRef('')
  const turns = useRef<Turns>({ ...NO_TURNS })
  const before = useRef<Held | null>(null)
  const anew = useRef<(() => void) | null>(null)
  const measured = useRef(false)
  useLayoutEffect(() => {
    if (!on) {
      // the page left, for an answer or another look: it is laid anew when it is back, and its turns are counted from none
      turns.current = { ...NO_TURNS }
      return set(0)
    }
    if (occasion) return
    const page = hero.current?.closest<HTMLElement>('.mh-page')
    if (!page) return
    let alive = true
    const measure = () => {
      if (!alive) return
      const over = [...page.querySelectorAll<HTMLElement>('.mh-body-top > .mh-occ, .mh-body-top > .mh-occ-note')].pop()
      const under = over ? null : page.querySelector<HTMLElement>('.mh-occ-low > .mh-occ')
      const word = page.querySelector<HTMLElement>('.mh-body-top > .mh-qlabel')
      const line = over ?? (under && word)
      // (a page drawn smaller, a look's own card, keeps the style sheet's)
      const small = Math.abs(page.getBoundingClientRect().width - page.offsetWidth) > 1
      if (!line || small) return clearLine(page), set(0)
      const [y, bar, short] = [scrolled(page), barTop(page), restHeight() < SHORT]
      // (the units given now, as the page draws them)
      const given = (parseFloat(getComputedStyle(page).getPropertyValue('--mh-cut')) || 0) * s
      // no city chosen yet: the button that asks for one stands in the place of the next prayer's line
      const city = () => page.querySelector('.mh-next .mh-setcity')?.getBoundingClientRect().bottom
      // the occasion's line with a word over it: under that word, or under the prayers' table (then measured again where it stands)
      if (!word?.getClientRects().length) {
        if (under) return setLow(false)
      } else if (under || over?.matches('.mh-occ')) {
        const least = setLine(page, short ? 1 : NAME_LEAST)
        const end = short ? bandOf(page)?.bottom : least ? least.lowest() : city()
        const of = `${key} ${s} ${window.innerWidth} ${restHeight()}`
        const to = end !== undefined && staysLow(end + y + given + (under ? under.offsetHeight + UNDER_WORD : 0), bar, s, !!under && held.current === of, short ? BAND_CLEAR : 8)
        held.current = document.fonts?.status === 'loading' ? '' : of
        if (to !== !!under && mayTurn(turns.current, of, to, performance.now())) return setLow(to)
      }
      const foot = line.getBoundingClientRect().bottom
      let next = setLine(page)
      // what the most of the foot leaves lacking, the prayer's name gives, and «when» with it
      for (let k = 1; next && !short && k > NAME_LEAST; ) {
        const lack = next.foot + y + given + 8 - bar - FOOT_MOST * s
        if (lack <= 0) break
        k = Math.max(NAME_LEAST, Math.floor((k - Math.max(0.01, (lack * k) / next.gives)) * 1000) / 1000)
        next = setLine(page, k)
      }
      const band = bandOf(page)?.bottom
      const last = next ? next.foot : city()
      set(footFor({ line: foot + y + given, band: band === undefined ? null : band + y + given, next: last === undefined ? null : last + y + given }, bar, s, short))
    }
    const run = () => still(page, measure)
    const [again, end] = notWhileTyping(page, run)
    run()
    anew.current = again
    measured.current = true
    // (with the fonts in, afterFonts would measure again at once, and count each turn twice)
    if (document.fonts?.status === 'loading') afterFonts(again)
    window.addEventListener('resize', again)
    // the next prayer's name, another at each prayer, and when, another at each minute; and the band over them, whose title may come
    // to one line once its face is in (a Russian one)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(again) : null
    for (const el of page.querySelectorAll('.mh-next-name, .mh-next-in, .mh-next .mh-band-title')) ro?.observe(el)
    return () => {
      alive = false
      anew.current = null
      clearLine(page)
      ro?.disconnect()
      window.removeEventListener('resize', again)
      end()
    }
  }, [hero, on, occasion, s, key, low])
  // the line's new words measured before anything is drawn, and the scroll let go: with the lines over what is seen, and by them alone
  // (at every drawing of the page: nothing stays held, and a measure of the effect above is not made twice)
  const of = `${minute.getTime()} ${low} ${key}`
  useLayoutEffect(() => {
    const [was, done] = [before.current, measured.current]
    before.current = null
    measured.current = false
    if (!was) return
    try {
      if (!done) anew.current?.()
      follow(was)
    } finally {
      was.scroller.style.removeProperty('overflow-anchor')
    }
  })
  return [on ? cut : 0, set, on && !occasion && low, { of, held: before }]
}
