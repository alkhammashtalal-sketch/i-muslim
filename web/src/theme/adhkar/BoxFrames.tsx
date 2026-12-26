// The manuscript's frame laid round the sacred words a page draws itself: a situation's words to say (Words.tsx .mq-box), and
// the ayat of a dhikr that is reading the Quran (QuranBox.tsx), there and in the reading mode, whichever dhikr shows. The box
// is the page's and holds the words alone: how to read them and what they mean outside Arabic come after it, so out of the
// frame. Its room is kept by the style sheet (adhkar-ink.css), so the words stand where they are with or without the picture:
// the large frame's, or the small one's round two lines or fewer (`data-short`, written before the page is painted).
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { afterFonts } from '../../v2/ink-centre'
import { TextFrame } from '../../v2/ornament'
import { isShort } from '../kit/lines'
import '../kit/frame-2x.css'

/** `of`: the boxes, as a selector under the page. */
export function BoxFrames({ of }: { of: string }) {
  const here = useRef<HTMLSpanElement>(null)
  const [boxes, setBoxes] = useState<{ at: Element; small: boolean }[]>([])
  useLayoutEffect(() => {
    const el = here.current?.closest('.ik-page')
    if (!el) return
    let alive = true
    const seen = new Set<Element>()
    const look = () => {
      // (in a build with VITE_ART_KIT=on a page has a frame of its own round the box, ornament/ArtKit.tsx: one is enough)
      const now = [...el.querySelectorAll(of)].filter((b) => !b.closest('[data-testid="ilm-frame"]')).map((at) => {
        const small = isShort(at, (on) => at.toggleAttribute('data-short', on))
        at.toggleAttribute('data-short', small)
        if (!seen.has(at)) {
          seen.add(at)
          for (const x of [at, ...at.children]) ro.observe(x)
        }
        return { at, small }
      })
      setBoxes((was) => (was.length === now.length && was.every((b, i) => b.at === now[i].at && b.small === now[i].small) ? was : now))
    }
    const mo = new MutationObserver(look)
    const ro = new ResizeObserver(look)
    mo.observe(el, { childList: true, subtree: true })
    look()
    afterFonts(() => alive && look())
    return () => {
      alive = false
      mo.disconnect()
      ro.disconnect()
    }
  }, [of])
  return (
    <>
      <span ref={here} hidden />
      {boxes.map((b, i) => createPortal(<TextFrame small={b.small} />, b.at, String(i)))}
    </>
  )
}
