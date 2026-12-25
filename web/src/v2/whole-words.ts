// The words of a premium page whole at the phone's larger text sizes (CLAUDE.md §8 «لا تلاصق ولا قص»; the council's
// point 6): no word broken into two lines where smaller letters would hold it. The page's own layout gives the words
// their room first (a row's control goes under its words when the two do not fit side by side: the pages' style
// sheets); what is still wider than its whole line is drawn here at the largest size at which it fits, the same for every
// text of its kind on the page (a list of names keeps one size), and never smaller than at the phone's usual text size.
// A text that runs past what cuts it (the screen, its card) the same. A word still broken at its least size (a compound of
// German longer than a card on the smallest phones) breaks where its language breaks it, with a hyphen.
// At the usual size nothing is measured and nothing changes.
// At every size, the cartouche's words stand in its clear window (premium-empty.css .pe-cart): on more than its one line
// the cartouche is drawn taller round them (.is-tall), so no line lies on its pattern; and the header's tag stands whole
// beside its back button (polish/header; the header's title fits itself, PaintedHeader.tsx); and a field's hint stands
// whole in its field (fit-hint.ts).
// Before the paint, and again when the page's width or the text's size changes, the fonts arrive, or the page's content
// changes; a text that only ticks (a countdown) is looked at alone.
import { useLayoutEffect, type RefObject } from 'react'
import { inRem } from '../text-size'
import { fitHint } from './fit-hint'
import { longestWord } from './longest-word'

/** A word with the marks that stand against it: no line ends before its comma, nor after its opening quote. */
const WORD = /[(«„“"]*[\p{L}\p{M}\p{N}\u0640'’ʼ]+[),.;:!?،؛؟…»”"]*/gu
/** Written without spaces: such a text breaks between its letters by right. */
const NO_SPACES = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u
/** Written with letters a language breaks by a hyphen. */
const HYPHENED = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}]/u
/** What fits its own words (the painted header, the cartouche), or is not drawn as text of the page. */
const LEAVE = '.ph, .pe-cart, .sr-only, svg, select, textarea, script, style'
/** The smallest letters of these pages, px. */
const LEAST = 13
/** The cartouche's window at its usual height (58 px, art/cartouche.png clear from 27 % to 73 %): one usual line. */
const WINDOW = 27

type Boxed = { top: number; height: number; width: number }
/** On how many lines these boxes stand; a line in pieces (a mark drawn in another font) is one. */
export function linesOf(boxes: ArrayLike<Boxed>): number {
  const lines: { mid: number; h: number }[] = []
  for (let i = 0; i < boxes.length; i++) {
    const { top, height: h, width } = boxes[i]
    if (width <= 0.5) continue
    const mid = top + h / 2
    if (!lines.some((l) => Math.abs(l.mid - mid) < 0.6 * Math.min(l.h, h))) lines.push({ mid, h })
  }
  return lines.length
}

const px = (el: Element) => parseFloat(getComputedStyle(el).fontSize) || 16
/** The text's size against the phone's usual one (src/text-size.ts, and «كبير» in the settings). */
const scaleNow = () => px(document.documentElement) / 16
/** An element's letters drawn at `size` px, as `px` reads them. */
const draw = (el: HTMLElement, size: number, scale: number) => void (el.style.fontSize = inRem(size, 16 * scale))
/** A box's width for its text. */
const roomOf = (el: HTMLElement) => {
  const st = getComputedStyle(el)
  return el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight)
}

/** The words of a text that must stand on one line each: where they begin, and as they are written. */
export const wordsOf = (text: string) => [...text.matchAll(WORD)].filter((m) => m[0].length > 1 && !NO_SPACES.test(m[0])).map((m) => ({ at: m.index ?? 0, word: m[0] }))

type Edge = { left: number; right: number }
/** What cuts the content of a box at its sides: the page, and every box that hides what leaves it; null in a row that
 *  scrolls across, or whose lines end with «…». */
function edgeOf(el: HTMLElement, root: HTMLElement, seen: Map<Element, Edge | null>): Edge | null {
  const had = seen.get(el)
  if (had !== undefined) return had
  const st = getComputedStyle(el)
  let edge = el === root || !el.parentElement ? { left: -Infinity, right: Infinity } : edgeOf(el.parentElement, root, seen)
  if (st.textOverflow === 'ellipsis' || (el !== root && /auto|scroll/.test(st.overflowX) && el.scrollWidth > el.clientWidth + 1)) edge = null
  else if (edge && (el === root || /hidden|clip/.test(st.overflowX))) {
    const box = el.getBoundingClientRect()
    edge = { left: Math.max(edge.left, box.left), right: Math.min(edge.right, box.right) }
  }
  seen.set(el, edge)
  return edge
}

/** A word on two lines: how wide whole, and its widest piece; or (`over`) a text that runs so far past what cuts it. */
type Wrong = { el: HTMLElement; word: string; wide: number; piece: number; over: number }
function wrongIn(within: Element, root: HTMLElement): Wrong[] {
  const out: Wrong[] = []
  const seen = new Map<Element, Edge | null>()
  const range = document.createRange()
  const walk = document.createTreeWalker(within, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    const text = n.nodeValue ?? ''
    if (!el || !text.trim() || el.closest(LEAVE)) continue
    range.selectNodeContents(n)
    const all = [...range.getClientRects()].filter((r) => r.width > 0.5)
    if (!all.length) continue
    const edge = edgeOf(el, root, seen)
    const over = edge ? Math.max(edge.left - Math.min(...all.map((r) => r.left)), Math.max(...all.map((r) => r.right)) - edge.right) : 0
    const wide = Math.max(...all.map((r) => r.width))
    // (half of it and more outside is a text put aside, not one too large)
    if (over > 0.5 && over < wide / 2) {
      out.push({ el, word: text, wide, piece: wide, over })
      continue
    }
    if (linesOf(all) < 2 || getComputedStyle(el).hyphens === 'auto') continue
    for (const { at, word } of wordsOf(text)) {
      range.setStart(n, at)
      range.setEnd(n, at + word.length)
      const boxes = [...range.getClientRects()].filter((r) => r.width > 0.5)
      if (linesOf(boxes) > 1) out.push({ el, word, wide: boxes.reduce((a, r) => a + r.width, 0), piece: Math.max(...boxes.map((r) => r.width)), over: 0 })
    }
  }
  return out
}

/** The room of a text cut at an edge: what every box round it, up to the one that cuts it, has for its content. */
function roomIn(box: HTMLElement, root: HTMLElement, most: number): number {
  let room = most
  for (let up: HTMLElement | null = box; up; up = up.parentElement) {
    const own = roomOf(up)
    if (own > most / 2) room = Math.min(room, own)
    if (up === root || /hidden|clip/.test(getComputedStyle(up).overflowX)) break
  }
  return room
}

/** The box a text's lines stand in, and the element that gives the text its size: that box, or a run in it with a size
 *  of its own. */
function sizedBy(el: HTMLElement, root: HTMLElement) {
  let box = el
  while (box !== root && box.parentElement && /^(inline|contents)$/.test(getComputedStyle(box).display)) box = box.parentElement
  const size = px(el)
  let at = el
  while (at !== box && at.parentElement && px(at.parentElement) === size) at = at.parentElement
  return { at, box, size }
}

/** The texts of its kind on the page: by its first class, or by its place under the nearest one that has a class. */
export function kindOf(el: Element, root: Element): string {
  if (el.classList[0]) return `.${CSS.escape(el.classList[0])}`
  const up = el.parentElement
  return up && up !== root ? `${kindOf(up, root)} > ${el.localName}` : el.localName
}

/** The size a broken word needs, px, in quarters: as much smaller as its line is narrower than the word, and always a
 *  step (a line shared with an icon is known only by the piece that fills it). */
export const sizeFor = (size: number, wide: number, room: number) => Math.floor(size * Math.min(room / wide, 0.975) * 4) / 4
/** No smaller than the text at the phone's usual size, nor than the page's smallest letters (a text smaller than those
 *  keeps its own). */
export const leastOf = (own: number, scale: number) => Math.min(own, Math.max(LEAST, own / scale))

/** Every text of one kind at `size`, or at its least; whether one moved. Read all, then written all. */
function put(root: HTMLElement, kind: string, size: number, scale: number, own: Map<HTMLElement, number>): boolean {
  const list = [...root.querySelectorAll<HTMLElement>(kind)].filter((el) => !el.closest(LEAVE))
  const now = list.map(px)
  let moved = false
  list.forEach((el, i) => {
    const was = own.get(el) ?? now[i]
    const to = Math.max(size, leastOf(was, scale))
    if (to > now[i] - 0.2) return
    own.set(el, was)
    draw(el, to, scale)
    moved = true
  })
  return moved
}

/** Until every word is whole, or at its least. `kinds`, what was fitted before: first on what came to the page since;
 *  `cut`, the words left to their language's hyphens. */
function fit(root: HTMLElement, scale: number, own: Map<HTMLElement, number>, kinds: Map<string, number>, cut: Set<HTMLElement>) {
  for (const [kind, size] of kinds) put(root, kind, size, scale, own)
  for (let pass = 0; pass < 8; pass++) {
    const want = new Map<string, number>()
    for (const { el, wide, piece, over } of wrongIn(root, root)) {
      const { at, box, size } = sizedBy(el, root)
      const to = sizeFor(size, wide, over ? roomIn(box, root, wide - over) : Math.min(roomOf(box), piece + size))
      const kind = kindOf(at, root)
      want.set(kind, Math.min(want.get(kind) ?? Infinity, to))
    }
    let moved = false
    for (const [kind, size] of want) {
      kinds.set(kind, Math.min(kinds.get(kind) ?? Infinity, size))
      if (put(root, kind, size, scale, own)) moved = true
    }
    if (!moved) break
  }
  for (const { el, word, over } of wrongIn(root, root))
    if (!over && HYPHENED.test(word)) {
      cut.add(el)
      hyphens(el, 'auto')
    }
}
const hyphens = (el: HTMLElement, how: 'auto' | '') => ['hyphens', '-webkit-hyphens'].forEach((p) => el.style.setProperty(p, how))

/** The cartouche's words: the longest whole across its window, on two lines at most where letters no smaller than the
 *  usual ones allow it, and the cartouche taller round them when they are taller than its window. */
function fitCart(el: HTMLElement, scale: number) {
  el.style.removeProperty('font-size')
  const own = px(el)
  const room = roomOf(el)
  if (room <= 0 || !el.textContent?.trim()) return
  const range = document.createRange()
  range.selectNodeContents(el)
  const least = leastOf(own, scale)
  let size = Math.max(least, Math.min(own, (own * room) / longestWord(el)))
  const set = () => {
    if (size < own) draw(el, Math.floor(size * 4) / 4, scale)
    return linesOf(range.getClientRects())
  }
  let lines = set()
  while (lines > 2 && size > least) {
    size = Math.max(least, size * 0.94)
    lines = set()
  }
  const tall = lines * (parseFloat(getComputedStyle(el).lineHeight) || size * 1.5) > WINDOW
  // (only when it changes: the class is watched below)
  if (tall !== el.classList.contains('is-tall')) el.classList.toggle('is-tall', tall)
}

/** The painted header's bar: its tag, count or language on one line beside the buttons, as large as the bar has room for,
 *  never smaller than at the phone's usual text size. */
function fitBar(bar: HTMLElement, scale: number) {
  const words = [...bar.querySelectorAll<HTMLElement>('.pe-pill, .pe-tag, .ak-pill')]
  for (const el of words) el.style.removeProperty('font-size')
  const st = getComputedStyle(bar)
  const kids = [...bar.children].map((k) => k.getBoundingClientRect().width).filter((w) => w > 0)
  const over = kids.reduce((a, w) => a + w, 0) + (parseFloat(st.columnGap) || 0) * (kids.length - 1) - roomOf(bar)
  if (over <= 0.5) return
  const range = document.createRange()
  const wide = words.map((el) => {
    let w = 0
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      range.selectNodeContents(n)
      w += range.getBoundingClientRect().width
    }
    return w
  })
  const all = wide.reduce((a, w) => a + w, 0)
  if (!all) return
  const own = words.map(px)
  words.forEach((el, i) => draw(el, Math.max(leastOf(own[i], scale), Math.floor(own[i] * (1 - over / all) * 4) / 4), scale))
}

export function keepWords(root: HTMLElement): () => void {
  let alive = true
  let raf = 0
  let was = ''
  /** The size of every text fitted, before it was; the kinds fitted; and the words left to their hyphens. */
  const own = new Map<HTMLElement, number>()
  const kinds = new Map<string, number>()
  const cut = new Set<HTMLElement>()
  const ticked = new Set<Element>()
  let changed = false

  const look = () => `${root.clientWidth} ${scaleNow()}`
  const run = (all: boolean) => {
    const scale = scaleNow()
    if (all) {
      for (const el of own.keys()) el.style.removeProperty('font-size')
      for (const el of cut) hyphens(el, '')
      own.clear()
      kinds.clear()
      cut.clear()
      was = look()
    }
    for (const el of root.querySelectorAll<HTMLElement>('.pe-cart')) fitCart(el, scale)
    for (const el of root.querySelectorAll<HTMLElement>('.ph-bar')) fitBar(el, scale)
    // (the library's search fits its own: quran/index-fit.ts)
    for (const el of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[placeholder], textarea[placeholder]')) if (!el.closest('.reader-search')) fitHint(el)
    if (scale > 1.02) fit(root, scale, own, kinds, cut)
  }
  const frame = () => {
    raf = 0
    if (!alive) return
    const all = look() !== was
    const texts = [...ticked]
    ticked.clear()
    const more = changed
    changed = false
    if (all || more || texts.some((el) => el.isConnected && (el.closest('.ph-bar, .pe-cart') || (scaleNow() > 1.02 && wrongIn(el, root).length)))) run(all)
  }
  const soon = () => {
    if (alive && !raf) raf = requestAnimationFrame(frame)
  }
  run(true)
  void document.fonts?.ready.then(() => {
    if (alive) run(true)
  })
  const mo = new MutationObserver((list) => {
    for (const r of list)
      if (r.type === 'characterData') {
        if (r.target.parentElement) ticked.add(r.target.parentElement)
      } else changed = true
    soon()
  })
  mo.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'open', 'aria-expanded'] })
  // the page's width, and its content's height, which the text's size changes
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null
  ro?.observe(root)
  const main = root.querySelector('main')
  if (main) ro?.observe(main)
  return () => {
    alive = false
    cancelAnimationFrame(raf)
    mo.disconnect()
    ro?.disconnect()
  }
}

/** On a page's frame, for as long as it is open. */
export function useWholeWords(root: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => (root.current ? keepWords(root.current) : undefined), [root])
}
