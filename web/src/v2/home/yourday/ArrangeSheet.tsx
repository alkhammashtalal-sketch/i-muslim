// «رتّب يومك» (add-on 0072-add161 §2, boards H4 and H5): the cards that show and the hidden ones, each dragged by its
// handle (pointer or touch), or moved with «أعلى» and «أسفل», or with the arrow keys on its handle; the new place is
// announced. A switch shows or hides it (hidden is never deleted), «مختصر / موسّع» sets its size, and «اختصر الكل /
// وسّع الكل» all of them; «إعادة الترتيب الافتراضي» brings back the page as it was. The welcome and the first screen
// down to the date card are not in the list (a fixed line says so). Kept as soon as it changes (store.ts).
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Sheet } from '../../../components/Sheet'
import { useI18n } from '../../../i18n'
import { fill } from '../../daily/format'
import { IcLock } from '../../daily/icons'
import { IcDown, IcGrip, IcUp } from '../../daily/shortcuts/icons'
import { shortcutsLook, TILES_EVENT } from '../../daily/shortcuts/Shortcuts'
import { SHORTCUTS } from '../../daily/shortcuts/strings-shortcuts'
import { isDefault, knownCards, moveBy, resetLayout, setAllSizes, setOn, setSize, type CardId, type Size } from './model'
import { getLayout, setLayout, useLayout } from './store'
import { HOME_CARDS } from './strings'
import { cardAvailable, cardName, cardNote } from './names'

type Group = 'shown' | 'hidden'

export function ArrangeSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { lang, content } = useI18n()
  const H = HOME_CARDS[lang]
  const S = SHORTCUTS[lang]
  const layout = useLayout()
  const [say, setSay] = useState('')
  const [dragId, setDragId] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: CardId; group: Group; grabY: number; y: number; dy: number; raf: number; up: () => void } | null>(null)

  const cards = knownCards(layout).filter((c) => cardAvailable(c.id, lang, content))
  const groupOf = (on: boolean): Group => (on ? 'shown' : 'hidden')
  /** The ids of one list as the layout stands now (read afresh: a drag moves the rows while it runs). */
  const viewOf = (g: Group) =>
    knownCards(getLayout())
      .filter((c) => cardAvailable(c.id, lang, content) && groupOf(c.on) === g)
      .map((c) => c.id)

  const announce = (id: CardId, g: Group) => {
    const v = viewOf(g)
    setSay(fill(S.position, { name: cardName(id, lang), n: v.indexOf(id) + 1, total: v.length }))
  }
  const rowOf = (id: string) => bodyRef.current?.querySelector<HTMLElement>(`.yd-row[data-id="${id}"]`) ?? null

  // ---- «أعلى» and «أسفل», and the arrow keys on the handle
  const step = (id: CardId, g: Group, by: number) => {
    setLayout((l) => moveBy(l, id, by, viewOf(g)))
    announce(id, g)
  }
  const onArrow = (id: CardId, g: Group, by: number) => {
    step(id, g, by)
    // At an end its own arrow is disabled and would drop the focus: hand it to the other arrow of the same row.
    requestAnimationFrame(() => {
      const row = rowOf(id)
      const mine = row?.querySelector<HTMLButtonElement>(by < 0 ? '.yd-up' : '.yd-down')
      if (mine?.disabled) row?.querySelector<HTMLButtonElement>(by < 0 ? '.yd-down' : '.yd-up')?.focus()
    })
  }
  const onHandleKey = (id: CardId, g: Group) => (e: KeyboardEvent) => {
    const by = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : e.key === 'Home' ? -99 : e.key === 'End' ? 99 : 0
    if (!by) return
    e.preventDefault()
    step(id, g, by)
  }

  // ---- the drag: the row follows the finger; it takes the place of the row whose middle it passes.
  const offset = () => {
    const d = drag.current
    const me = d && rowOf(d.id)
    if (!d || !me) return
    const natural = me.getBoundingClientRect().top - d.dy
    d.dy = d.y - d.grabY - natural
    me.style.transform = `translateY(${d.dy}px)`
  }
  const place = () => {
    const d = drag.current
    const me = d && rowOf(d.id)
    if (!d || !me) return
    const list = me.parentElement
    const others = [...(list?.querySelectorAll<HTMLElement>('.yd-row') ?? [])].filter((r) => r !== me)
    const target = others.filter((r) => {
      const b = r.getBoundingClientRect()
      return (b.top + b.bottom) / 2 < d.y
    }).length
    const v = viewOf(d.group)
    const cur = v.indexOf(d.id)
    if (cur >= 0 && target !== cur) {
      setLayout((l) => moveBy(l, d.id, target - cur, v))
      return // the layout effect sets the offset once the row is in its new place
    }
    offset()
  }
  useLayoutEffect(() => {
    if (drag.current) offset()
  }, [layout])
  const autoScroll = () => {
    const d = drag.current
    const sc = bodyRef.current?.closest<HTMLElement>('.sheet-body') ?? null
    if (!d || !sc) return
    const box = sc.getBoundingClientRect()
    const stepY = d.y < box.top + 56 ? -8 : d.y > box.bottom - 56 ? 8 : 0
    if (stepY) {
      const before = sc.scrollTop
      sc.scrollTop += stepY
      if (sc.scrollTop !== before) place()
    }
    d.raf = requestAnimationFrame(autoScroll)
  }
  // Window listeners, not pointer capture: React moves the rows' nodes as the order changes, which would drop a capture.
  // They take the event on its way down (`true`): the sheet stops React's pointer events at its dialog (add-on
  // 0072-add273 §4), and React stops the event itself with them at the app's root, so none climbs back to the window.
  // The handle has touch-action: none, so a finger on it drags and does not scroll the sheet.
  const onDown = (id: CardId, g: Group) => (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || drag.current) return
    const me = rowOf(id)
    if (!me) return
    e.preventDefault()
    const move = (ev: globalThis.PointerEvent) => {
      if (!drag.current) return
      ev.preventDefault()
      drag.current.y = ev.clientY
      place()
    }
    const up = () => {
      const d = drag.current
      if (!d) return
      cancelAnimationFrame(d.raf)
      removeEventListener('pointermove', move, true)
      removeEventListener('pointerup', up, true)
      removeEventListener('pointercancel', up, true)
      const row = rowOf(d.id)
      if (row) row.style.transform = ''
      drag.current = null
      setDragId(null)
      announce(d.id, d.group)
    }
    drag.current = { id, group: g, grabY: e.clientY - me.getBoundingClientRect().top, y: e.clientY, dy: 0, raf: 0, up }
    setDragId(id)
    addEventListener('pointermove', move, { capture: true, passive: false })
    addEventListener('pointerup', up, true)
    addEventListener('pointercancel', up, true)
    drag.current.raf = requestAnimationFrame(autoScroll)
  }
  useEffect(() => () => drag.current?.up(), [])

  const close = () => {
    setSay('')
    onClose()
  }
  const toggle = (id: CardId, on: boolean) => {
    setLayout((l) => setOn(l, id, on))
    // the row moves to the other list: the focus goes with it
    requestAnimationFrame(() => rowOf(id)?.querySelector<HTMLElement>('.yd-switch')?.focus())
  }
  const all = (size: Size) => setLayout((l) => setAllSizes(l, size, cards.map((c) => c.id)))
  const reset = () => {
    setLayout((l) => resetLayout(l))
    setSay(H.resetDone)
  }
  const tilesShown = shortcutsLook() !== 'off' && cards.some((c) => c.id === 'shortcuts' && c.on)

  const list = (g: Group) => {
    const rows = cards.filter((c) => groupOf(c.on) === g)
    if (!rows.length) return null
    return (
      <section className="yd-group" aria-labelledby={`yd-g-${g}`}>
        <h3 id={`yd-g-${g}`} className="yd-group-h">
          {g === 'shown' ? H.shown : H.hidden}
        </h3>
        <ol className="yd-rows" data-group={g}>
          {rows.map((c, i) => {
            const name = cardName(c.id, lang)
            const note = cardNote(c.id, lang)
            return (
              <li key={c.id} className={`yd-row${dragId === c.id ? ' is-drag' : ''}${c.on ? '' : ' is-off'}`} data-id={c.id}>
                <div className="yd-row-1">
                  <button type="button" className="yd-handle" aria-label={fill(S.handle, { name })} onPointerDown={onDown(c.id, g)} onKeyDown={onHandleKey(c.id, g)}>
                    <IcGrip />
                  </button>
                  <span className="yd-row-name">
                    {name}
                    {note && <small>{note}</small>}
                  </span>
                  <button type="button" role="switch" className="yd-switch" aria-checked={c.on} aria-label={fill(H.showOf, { name })} onClick={() => toggle(c.id, !c.on)}>
                    <span className="yd-switch-knob" aria-hidden="true" />
                  </button>
                </div>
                <div className="yd-row-2">
                  <div className="yd-seg" role="group" aria-label={fill(H.sizeOf, { name })}>
                    {(['compact', 'expanded'] as const).map((z) => (
                      <button key={z} type="button" aria-pressed={c.size === z} className={c.size === z ? 'is-on' : ''} onClick={() => setLayout((l) => setSize(l, c.id, z))}>
                        {z === 'compact' ? H.compact : H.expanded}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="yd-move yd-up" aria-label={fill(H.up, { name })} disabled={i === 0} onClick={() => onArrow(c.id, g, -1)}>
                    <IcUp />
                  </button>
                  <button type="button" className="yd-move yd-down" aria-label={fill(H.down, { name })} disabled={i === rows.length - 1} onClick={() => onArrow(c.id, g, 1)}>
                    <IcDown />
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
      </section>
    )
  }

  return (
    <Sheet open={open} onClose={close} title={H.arrange}>
      <div className="yd-arrange" ref={bodyRef} data-testid="yd-arrange">
        <p className="yd-hint">{H.arrangeHint}</p>
        <p className="yd-fixed">
          <IcLock />
          <span>{H.fixed}</span>
        </p>
        <div className="yd-alls">
          <button type="button" className="yd-btn" onClick={() => all('compact')}>
            {H.compactAll}
          </button>
          <button type="button" className="yd-btn" onClick={() => all('expanded')}>
            {H.expandAll}
          </button>
        </div>
        {list('shown')}
        {list('hidden')}
        {tilesShown && (
          <button
            type="button"
            className="yd-btn is-wide"
            onClick={() => {
              close()
              requestAnimationFrame(() => dispatchEvent(new Event(TILES_EVENT)))
            }}
          >
            <IcGrip />
            <span>{H.tiles}</span>
          </button>
        )}
        {!isDefault(layout) && (
          <button type="button" className="yd-btn is-wide" onClick={reset} data-testid="yd-reset">
            {H.reset}
          </button>
        )}
        <button type="button" className="yd-btn is-primary is-wide" onClick={close}>
          {S.done}
        </button>
        <p className="sr-only" aria-live="polite" data-testid="yd-arrange-live">
          {say}
        </p>
      </div>
    </Sheet>
  )
}
