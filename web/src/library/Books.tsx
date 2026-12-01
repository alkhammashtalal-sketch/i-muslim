import { useEffect, useRef, useState } from 'react'
import { bookPath, isCurrentPath, navigate } from '../quran/route'
import '../quran/quran.css'
import { BookView } from './BookView'
import { Library } from './Library'
import './library.css'
import { SegmentSheet } from './SegmentSheet'

type Props = { book?: string; seg?: string; entry?: string; onAsk: (draft: string) => void }

/** The «الكتب» tab: every book the app quotes (Library.tsx), one aqeedah book, and a segment sheet. */
export function Books({ book, seg, entry, onAsk }: Props) {
  const [name, setName] = useState<{ key: string; name: string } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [scrollTo, setScrollTo] = useState<string | undefined>(seg)
  const internal = useRef(false)

  // A route change we did not cause (deep link, back/forward) scrolls to and opens the segment.
  useEffect(() => {
    if (internal.current) {
      internal.current = false
      return
    }
    setScrollTo(seg)
    setOpen(seg ?? null)
  }, [book, seg])

  if (!book) return <Library entry={entry} />

  const select = (id: string | null) => {
    setOpen(id)
    const path = bookPath(book, id ?? undefined)
    if (isCurrentPath(path)) return
    internal.current = true
    navigate(path, { replace: true })
  }

  return (
    <>
      <BookView key={book} book={book} selected={open ?? undefined} scrollTo={scrollTo} onOpen={(s) => select(s.id)} onLoaded={(b) => setName({ key: b.key, name: b.name })} />
      {open && <SegmentSheet open id={open} bookName={name?.key === book ? name.name : ''} onClose={() => select(null)} onAsk={onAsk} />}
    </>
  )
}
