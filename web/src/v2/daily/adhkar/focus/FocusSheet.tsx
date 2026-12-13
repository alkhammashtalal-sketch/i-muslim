// The reading mode's sheet (relay/w1/topics/adhkar-focus.md G3.3, G4.3): «فضله وشرحه» from the bottom, over the dhikr
// dimmed. A modal dialog (the system's top layer: the focus stays in it, Esc closes it, the page under it is inert), named
// by its button's words. It follows the finger: dragged down by its handle, or by its words when they are at their top,
// it moves with the finger and closes past a quarter of its height or on a flick, else it settles back. It comes in and
// goes out on the motion tokens; with «تقليل الحركة» it fades and does not follow the finger.
import { useEffect, useRef, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react'
import { stopUp } from '../../../../components/Sheet'
import { MOTION, reduced } from '../../../motion/tokens'
import { closesAt } from './focus-model'

type Props = { open: boolean; onClose: () => void; label: string; children: ReactNode; returnTo?: RefObject<HTMLElement | null> }

export function FocusSheet({ open, onClose, label, children, returnTo }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      closing.current = false
      d.style.transition = ''
      d.style.transform = ''
      d.removeAttribute('data-closing')
      d.showModal()
      d.focus({ preventScroll: true })
    }
    if (!open && d.open) {
      d.close()
      returnTo?.current?.focus({ preventScroll: true })
    }
  }, [open, returnTo])

  /** Out with the motion (down, or a fade with less motion), then the page closes it. */
  const close = () => {
    const d = ref.current
    if (!d || closing.current) return
    closing.current = true
    const calm = reduced()
    d.setAttribute('data-closing', calm ? 'fade' : 'slide')
    if (!calm) {
      d.style.transition = `transform ${MOTION.slow}ms var(--ease-exit)`
      d.style.transform = 'translateY(100%)'
    }
    window.setTimeout(() => onCloseRef.current(), calm ? MOTION.fast : MOTION.slow)
  }
  const follow = (dy: number) => {
    const d = ref.current
    if (!d || reduced()) return
    d.style.transition = 'none'
    d.style.transform = `translate3d(0, ${Math.max(0, dy).toFixed(1)}px, 0)`
  }
  const release = (dy: number, ms: number) => {
    const d = ref.current
    if (!d) return
    if (closesAt(dy, ms, d.offsetHeight)) return close()
    d.style.transition = `transform ${MOTION.base}ms var(--ease-enter)`
    d.style.transform = ''
  }

  // the handle: the pointer (finger or mouse), held by the handle while it moves
  const grab = useRef<{ id: number; y: number; t: number } | null>(null)
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return
    grab.current = { id: e.pointerId, y: e.clientY, t: performance.now() }
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId)
    } catch {
      // no capture: the drag goes on while the finger stays over the handle
    }
  }
  const onMove = (e: RPointerEvent) => {
    const g = grab.current
    if (g && g.id === e.pointerId) follow(e.clientY - g.y)
  }
  const onUp = (e: RPointerEvent) => {
    const g = grab.current
    grab.current = null
    if (!g || g.id !== e.pointerId) return
    const dy = e.clientY - g.y
    // a tap on the handle closes, as on the system's sheets
    if (Math.abs(dy) < 4) return close()
    release(dy, performance.now() - g.t)
  }

  // the words: a pull down while they are at their top moves the sheet instead of the page (touch, not passive)
  useEffect(() => {
    const b = body.current
    if (!open || !b) return
    let y0 = 0
    let t0 = 0
    let dy = 0
    let pulling = false
    const start = (e: TouchEvent) => {
      y0 = e.touches[0]?.clientY ?? 0
      t0 = performance.now()
      dy = 0
      pulling = false
    }
    const move = (e: TouchEvent) => {
      const d = (e.touches[0]?.clientY ?? y0) - y0
      if (!pulling && b.scrollTop <= 0 && d > 6) pulling = true
      if (!pulling) return
      e.preventDefault()
      dy = Math.max(0, d)
      follow(dy)
    }
    const end = () => {
      if (pulling) release(dy, performance.now() - t0)
      pulling = false
    }
    b.addEventListener('touchstart', start, { passive: true })
    b.addEventListener('touchmove', move, { passive: false })
    b.addEventListener('touchend', end)
    b.addEventListener('touchcancel', end)
    return () => {
      b.removeEventListener('touchstart', start)
      b.removeEventListener('touchmove', move)
      b.removeEventListener('touchend', end)
      b.removeEventListener('touchcancel', end)
    }
    // follow and release read the dialog through its ref
  }, [open])

  return (
    <dialog
      ref={ref}
      className="fx-sheet"
      aria-label={label}
      tabIndex={-1}
      data-testid="focus-sheet"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      // closed by the browser itself (a second Esc, the system's back): the page knows it, so it opens again next time
      onClose={() => {
        if (open) onCloseRef.current()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      // its touches are its own, as the app's sheets' (components/Sheet.tsx): none reaches the page's swipe
      onTouchStart={stopUp}
      onTouchMove={stopUp}
      onTouchEnd={stopUp}
      onPointerDown={stopUp}
      onPointerMove={stopUp}
      onPointerUp={stopUp}
    >
      {open && (
        <>
          <div className="fx-grab-zone" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => release(0, 0)} data-testid="focus-sheet-grab">
            <span className="fx-grab" />
          </div>
          <div className="fx-sheet-body" ref={body}>
            {children}
          </div>
        </>
      )}
    </dialog>
  )
}
