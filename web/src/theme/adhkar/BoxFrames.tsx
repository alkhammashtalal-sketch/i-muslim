// The manuscript's frame laid round the sacred words a page draws itself: a situation's words to say (Words.tsx .mq-box), and
// the ayat of a dhikr that is reading the Quran (QuranBox.tsx), there and in the reading mode, whichever dhikr shows. The box
// is the page's and holds the words alone: how to read them and what they mean outside Arabic come after it, so out of the
// frame. Its room is kept by the style sheet (adhkar-ink.css), so the words stand where they are with or without the picture.
import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { TextFrame } from '../../v2/ornament'

export function BoxFrames({ root, of }: { root: RefObject<HTMLElement | null>; /** The boxes, as a selector under `root`. */ of: string }) {
  const [boxes, setBoxes] = useState<Element[]>([])
  useEffect(() => {
    const el = root.current
    if (!el) return
    const look = () => {
      // (in a build with VITE_ART_KIT=on a page has a frame of its own round the box, ornament/ArtKit.tsx: one is enough)
      const now = [...el.querySelectorAll(of)].filter((b) => !b.closest('[data-testid="ilm-frame"]'))
      setBoxes((was) => (was.length === now.length && was.every((b, i) => b === now[i]) ? was : now))
    }
    look()
    const mo = new MutationObserver(look)
    mo.observe(el, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [root, of])
  return <>{boxes.map((b, i) => createPortal(<TextFrame />, b, String(i)))}</>
}
