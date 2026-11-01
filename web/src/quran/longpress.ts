import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

// The long press on a word in the reading (add-on 0072-add66 §3): its word sheet at once, for those used to it. The
// reading's taps stay exactly as they were (a tap opens the ayah sheet); nothing else is added to the page: the word is
// found from the point pressed (the browser's caret at that point), not from new elements around each word.

export const LONG_PRESS_MS = 500
const MOVE_PX = 10

type Caret = { node: Node; offset: number }
function caretAt(x: number, y: number): Caret | null {
  const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y)
    return p ? { node: p.offsetNode, offset: p.offset } : null
  }
  const r = document.caretRangeFromPoint?.(x, y)
  return r ? { node: r.startContainer, offset: r.startOffset } : null
}

/** The index of the word at a point inside an ayah's element: a coloured word's own index (`data-w`), else the count
 *  of words before the point in the ayah's text (the marker's digits and «۞» left out). Null off the text. */
export function wordAtPoint(x: number, y: number, root: Element): number | null {
  const c = caretAt(x, y)
  if (!c || !root.contains(c.node)) return null
  const own = (c.node.nodeType === Node.ELEMENT_NODE ? (c.node as Element) : c.node.parentElement)?.closest('[data-w]')
  if (own && root.contains(own)) return Number((own as HTMLElement).dataset.w)
  if (c.node.nodeType !== Node.TEXT_NODE) return null
  return wordInText(root, c.node as Text, c.offset)
}

const skip = (n: Node) => !!n.parentElement?.closest('.ayah-num, .mkp, [data-skip-words]')
/** The word index of an offset in a text node of `root`, counting the words of the text nodes before it. */
export function wordInText(root: Element, node: Text, offset: number): number | null {
  if (skip(node)) return null
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let before = ''
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (skip(n)) continue
    if (n === node) {
      before += node.data.slice(0, offset)
      // the word under the point: its start may be in the text before, its rest after
      const head = before.replace(/^[\s ]+/, '').replace(/^۞ +/, '')
      const at = node.data[offset] ?? ''
      if (head === '' && /\s/.test(at)) return 0
      return head === '' ? 0 : head.split(/ +/).length - 1
    }
    before += (n as Text).data
  }
  return null
}

/** A long press on an ayah of the reading calls `onLong(word)` and swallows the tap that ends it; any other press,
 *  move or scroll is left to the page as before. */
export function useLongPress(onLong: (target: Element, x: number, y: number) => boolean) {
  const st = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null)
  const latest = useRef(onLong)
  useEffect(() => {
    latest.current = onLong
  })
  useEffect(() => () => void (st.current && clearTimeout(st.current.timer)), [])
  const stop = () => {
    if (st.current) clearTimeout(st.current.timer)
  }
  return {
    onPointerDown: (e: PointerEvent<Element>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      stop()
      const target = e.currentTarget
      const { clientX: x, clientY: y } = e
      const s = { timer: 0, x, y, fired: false }
      s.timer = window.setTimeout(() => {
        if (latest.current(target, x, y)) s.fired = true
      }, LONG_PRESS_MS)
      st.current = s
    },
    onPointerMove: (e: PointerEvent<Element>) => {
      const s = st.current
      if (s && !s.fired && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) stop()
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onPointerLeave: stop,
    onContextMenu: (e: MouseEvent<Element>) => {
      if (st.current?.fired) e.preventDefault()
    },
    /** True (and forgotten) when the click ends a long press that opened a word: the tap must not act again. A click
     *  with no pointer (Enter or Space on the ayah's marker, VoiceOver's double tap: `detail` 0) never ends a press, so it
     *  acts, and forgets a press whose own click went elsewhere (the sheet covering the finger at its release). */
    swallow: (e?: { detail: number }) => {
      const fired = !!st.current?.fired
      if (fired) st.current = null
      return fired && e?.detail !== 0
    },
  }
}
