import type { Locator } from '@playwright/test'

// Two of the rules of CLAUDE.md §8 («حتى لا يتكرر», 16 December) read on a section as it is drawn; each gives what breaks it.

/** §8: one layer of frame to a section. A frame inside another, the section's own or one within it: a bordered or shadowed box
 *  that holds words and is neither a control nor a badge. A section open on the page's paper, with no frame of its own (the page in
 *  its night mihrab), may hold one layer: the iftar's words in a manuscript's rule. */
export const framesInside = (card: Locator) =>
  card.evaluate((root) => {
    const framed = (e: Element) => {
      const s = getComputedStyle(e)
      const sides = ['top', 'right', 'bottom', 'left'].filter((x) => parseFloat(s.getPropertyValue(`border-${x}-width`)) > 0 && s.getPropertyValue(`border-${x}-style`) !== 'none')
      return sides.length === 4 || s.boxShadow !== 'none'
    }
    const out: string[] = []
    for (const e of root.querySelectorAll<HTMLElement>('*')) {
      if (e.closest('button, a, summary, [role=radiogroup], [role=progressbar], .tool-badge, .tool-badge-tr')) continue
      const r = e.getBoundingClientRect()
      if (r.width < 120 || r.height < 24 || !e.textContent?.trim() || !framed(e)) continue
      let up = e.parentElement
      while (up && up !== root && !framed(up)) up = up.parentElement
      if (up && framed(up)) out.push(`${e.tagName}.${e.className}`)
    }
    return out
  })
/** §8: at least 8 pt between two things that are pressed, side by side or one over the other. A link of words with no
 *  frame of its own is measured by its words (what is seen), and its room for the finger never lies over another's. */
export const tightControls = (root: Locator) =>
  root.evaluate((el) => {
    const box = [...el.querySelectorAll<HTMLElement>('button, a[href]')]
      .filter((b) => b.offsetParent && !b.closest('[role=radiogroup]'))
      .map((b) => {
        const s = getComputedStyle(b)
        const bare = b.matches('a') && s.borderTopWidth === '0px' && s.boxShadow === 'none' && s.backgroundImage === 'none' && s.backgroundColor === 'rgba(0, 0, 0, 0)' && !b.querySelector('svg, img')
        const words = document.createRange()
        words.selectNodeContents(b)
        return { b, touch: b.getBoundingClientRect(), r: bare ? words.getBoundingClientRect() : b.getBoundingClientRect() }
      })
      .filter((x) => x.r.width > 0 && x.r.height > 0)
    // What rolls beside a part that stands (a sheet's head, its buttons at the foot) passes it at every distance, and behind it
    // too: the two are compared where the rolling part stands still, its start by a head and its end by a bar at the foot (as
    // helpers/rules-scan.ts has it).
    const windowOf = (e: Element): Element | null => {
      let sticks = false
      for (let x: Element | null = e; x; x = x.parentElement) {
        const s = getComputedStyle(x)
        if (x !== e && /(auto|scroll)/.test(s.overflowY) && x.scrollHeight > x.clientHeight + 1) {
          if (!sticks) return x
          sticks = false
        }
        if (s.position === 'fixed') return null
        if (s.position === 'sticky') sticks = true
      }
      return null
    }
    const rolls = (p: Element, q: Element) => {
      const [w, o] = [windowOf(p), windowOf(q)]
      if (!w || w === o || (o && w.contains(o))) return false
      const [c, r] = [w.getBoundingClientRect(), q.getBoundingClientRect()]
      return (r.top + r.bottom) / 2 > (c.top + c.bottom) / 2 ? w.scrollHeight - w.clientHeight - w.scrollTop > 1 : w.scrollTop > 0
    }
    const bad: string[] = []
    for (let i = 0; i < box.length; i++)
      for (let j = i + 1; j < box.length; j++) {
        const [a, c] = [box[i], box[j]]
        if (a.b.contains(c.b) || c.b.contains(a.b) || rolls(a.b, c.b) || rolls(c.b, a.b)) continue
        const apart = (p: DOMRect, q: DOMRect) => Math.max(Math.max(p.left, q.left) - Math.min(p.right, q.right), Math.max(p.top, q.top) - Math.min(p.bottom, q.bottom))
        const gap = apart(a.touch, c.touch) < -0.5 ? apart(a.touch, c.touch) : apart(a.r, c.r)
        // rows of one list touch by design (each a full line with its own padding)
        // …as do the sounds' rows, a line between them; the two buttons of one row are measured
        const [ra, rc] = [a.b.closest('.sound-row'), c.b.closest('.sound-row')]
        if (ra && rc && ra !== rc && ra.parentElement === rc.parentElement && gap > -0.5) continue
        if (gap < 7.5 && !(a.b.matches('.dt-mawaqif, .row *, .v2-set-row, .sound-pick') && c.b.matches('.dt-mawaqif, .row *, .v2-set-row, .sound-pick'))) bad.push(`${gap.toFixed(1)} «${a.b.textContent?.trim()}» «${c.b.textContent?.trim()}»`)
      }
    return bad
  })
