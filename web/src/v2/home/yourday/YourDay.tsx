// «يومك» as cards the reader arranges (add-on 0072-add161 §2; the coordinator's choices by Talal's mandate,
// 0072-add163 §1; boards in relay/w1/0072-review-queue/home-cards-1.3/).
// - YourDay: the sections under the locked first screen, in the reader's order. A card drawn expanded is the section
//   exactly as before, in a frame with no box of its own (display: contents), so a reader who never arranges sees the
//   same page. A compact card is the ivory card of Card.tsx; a tap opens it in place (180 ms, none with reduced
//   motion), or opens its page for a tool card. A long press on any card opens its small sheet (H6).
//   Add-on 0072-add177 §0 (Talal, 15 November 20:44): every card compact by default (model.ts); the compact line stays
//   as the opened card's header (aria-expanded, aria-controls on the body), the card drawn under it, a second tap folds
//   it, and the focus never leaves the header.
// - YourDayFoot: «+ أضف كرتًا» at the end of the home page, the one thing a reader who never arranges sees added; its
//   sheet lists the hidden cards, each with its preview, and «رتّب يومك». Also the long press's sheet and the
//   announcements for screen readers.
import { Fragment, lazy, Suspense, useContext, useEffect, useId, useMemo, useRef, useState, type PointerEvent, type ReactNode, type MouseEvent } from 'react'
import { Sheet } from '../../../components/Sheet'
import { useI18n } from '../../../i18n'
import { tapLight } from '../../../native/haptics'
import { MawaqifCard, TodayTools } from '../../daily/HomeSlots'
import { fill } from '../../daily/format'
import { IcPlus } from '../../daily/icons'
import { NameOfDay } from '../../daily/names/NameOfDay'
import { RamadanCard } from '../../daily/ramadan/RamadanCard'
import { SalafCard } from '../../daily/salaf/SalafCard'
import { IcGrip } from '../../daily/shortcuts/icons'
import { shortcutsLook, ShortcutsSlot } from '../../daily/shortcuts/Shortcuts'
import { AyahOfDay, HadithOfDay } from '../DayCard'
import { QudsiOfDay } from '../qudsi/QudsiOfDay'
import { CardViewCtx, type CardView } from './Card'
import { knownCards, setOn, setSize, TOOL_CARDS, type CardId, type Entry } from './model'
import { FastingCard, LessonCard, NextPrayerCard, QiblaCard, WeatherCard } from './NewCards'
import { ShareAjrCard } from './ShareAjrCard'
import { setLayout, useLayout } from './store'
import { HOME_CARDS } from './strings'
import { cardAvailable, cardName } from './names'
import { WirdCard } from '../../wird/WirdCard'
import { OPEN_CARD_EVENT, takeOpenCard } from './open-card'
import './yourday.css'
import { OnceOpened, whenOnline } from '../../../lazy-screens'
import { YourDaySkinCtx } from '../sections/context'

// «رتّب يومك» loads when first opened (add-on 0072-add160 §ب12).
const GoalsCard = lazy(() => import('./GoalsCard'))
const ArrangeSheet = lazy(whenOnline(() => import('./ArrangeSheet').then((m) => ({ default: m.ArrangeSheet }))))

const Ic = ({ children }: { children: ReactNode }) => (
  <svg className="yd-menu-ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)
const IcExpand = () => (
  <Ic>
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </Ic>
)
const IcCompact = () => (
  <Ic>
    <path d="M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7" />
  </Ic>
)
const IcHide = () => (
  <Ic>
    <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M4 20 20 4" />
  </Ic>
)

/** The long press's event (a card → the foot's sheet). */
const MENU_EVENT = 'yourday:menu'
const HOLD_MS = 550

function renderCard(id: CardId): ReactNode {
  switch (id) {
    case 'wird':
      return <WirdCard />
    case 'shortcuts':
      // With ?shortcuts=off the «يومك» grid of eight (and «أذكار المواقف» inside it), as before.
      return shortcutsLook() === 'off' ? <TodayTools /> : <ShortcutsSlot at="date" />
    case 'ayah':
      return <AyahOfDay />
    case 'hadith':
      return <HadithOfDay />
    case 'qudsi':
      return <QudsiOfDay />
    case 'mawaqif':
      return shortcutsLook() === 'off' ? null : <MawaqifCard />
    case 'ramadan':
      return <RamadanCard />
    case 'name':
      return <NameOfDay />
    case 'salaf':
      return <SalafCard />
    case 'shareAjr':
      return <ShareAjrCard />
    case 'nextPrayer':
      return <NextPrayerCard />
    case 'prayerLesson':
      return <LessonCard which="prayer" />
    case 'wuduLesson':
      return <LessonCard which="wudu" />
    case 'fasting':
      return <FastingCard />
    case 'qibla':
      return <QiblaCard />
    case 'weather':
      return <WeatherCard />
    case 'goals':
      return (
        <Suspense fallback={null}>
          <GoalsCard />
        </Suspense>
      )
  }
}

/** A card drawn by itself, compact and inert: the add list's preview. */
export function CardPreview({ id }: { id: CardId }) {
  const view = useMemo<CardView>(() => ({ id, compact: true, open: () => undefined, preview: true }), [id])
  return (
    <div className="yd-preview" inert aria-hidden="true">
      <CardViewCtx.Provider value={view}>{renderCard(id)}</CardViewCtx.Provider>
    </div>
  )
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** The long press: held still for HOLD_MS, the card lifts; on release its sheet opens and the tap is not taken. A
 *  movement (a scroll) cancels it. Never inside a sheet or the grid's own arranging list. */
function useHold(id: CardId) {
  const st = useRef<{ t: number; x: number; y: number; fired: boolean; touch: boolean; el: Element | null } | null>(null)
  const end = (open: boolean) => {
    const s = st.current
    if (!s) return
    clearTimeout(s.t)
    s.el?.classList.remove('yd-held')
    if (s.fired && open) {
      dispatchEvent(new CustomEvent(MENU_EVENT, { detail: id }))
      return // kept until the click that follows the release, which is not taken
    }
    if (!s.fired) st.current = null
  }
  return {
    onPointerDown(e: PointerEvent<HTMLDivElement>) {
      if (e.button !== 0 || !e.isPrimary) return
      const target = e.target as Element
      if (target.closest('dialog, .sc-arranging, input, textarea, select, [data-no-hold]')) return
      if (st.current) clearTimeout(st.current.t)
      const frame = e.currentTarget
      const s = { t: 0, x: e.clientX, y: e.clientY, fired: false, touch: e.pointerType !== 'mouse', el: frame.classList.contains('yd-opened') ? frame : frame.firstElementChild }
      s.t = window.setTimeout(() => {
        s.fired = true
        getSelection()?.removeAllRanges()
        s.el?.classList.add('yd-held')
        tapLight()
      }, HOLD_MS)
      st.current = s
    },
    onPointerMove(e: PointerEvent<HTMLDivElement>) {
      const s = st.current
      if (s && !s.fired && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) end(false)
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(true),
    onClickCapture(e: MouseEvent) {
      if (st.current?.fired) {
        e.preventDefault()
        e.stopPropagation()
        st.current = null
      }
    },
    onContextMenu(e: MouseEvent) {
      // the phone's own long-press menu (a link's preview, the copy bubble) gives way to the card's
      if (st.current?.touch) e.preventDefault()
    },
  }
}

function Frame({ entry }: { entry: Entry & { id: CardId } }) {
  const id = entry.id
  const [opened, setOpened] = useState(false)
  const compact = entry.size === 'compact'
  // A compact card opens in place under its own line, which stays as its header (add-on 0072-add177 §0): a tool card
  // opens its page instead (its compact card is a link), so it is never opened here.
  const inPlace = compact && opened && !TOOL_CARDS.includes(id)
  const bodyId = useId()
  const head = useMemo<CardView>(() => ({ id, compact, open: () => setOpened((o) => !o), expanded: inPlace, controls: bodyId }), [id, compact, inPlace, bodyId])
  const full = useMemo<CardView>(() => ({ id, compact: false, open: () => undefined }), [id])
  const hold = useHold(id)
  // A widget's tap (open-card.ts): this card opens in place and comes into view.
  const frameRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const open = () => {
      if (!takeOpenCard(id)) return
      setOpened(true)
      requestAnimationFrame(() => frameRef.current?.scrollIntoView({ block: 'start' }))
    }
    open()
    addEventListener(OPEN_CARD_EVENT, open)
    return () => removeEventListener(OPEN_CARD_EVENT, open)
  }, [id])
  return (
    <div ref={frameRef} className={`yd-frame${compact ? ' is-compact' : ''}${inPlace ? ' yd-opened' : ''}`} data-card={id} data-size={entry.size} data-open={inPlace ? '' : undefined} {...hold}>
      <CardViewCtx.Provider value={head}>{renderCard(id)}</CardViewCtx.Provider>
      {inPlace && (
        <div className="yd-body" id={bodyId} data-testid="yd-body">
          <CardViewCtx.Provider value={full}>{renderCard(id)}</CardViewCtx.Provider>
        </div>
      )}
    </div>
  )
}

/** The cards in the reader's order (the hidden ones and a later build's are not drawn). */
export function YourDay() {
  const { lang, content } = useI18n()
  const layout = useLayout()
  // a look's skin frames each card (add-on 0072-add255 §1); none for today's looks, drawn as before
  const skin = useContext(YourDaySkinCtx)
  return (
    <>
      {knownCards(layout)
        .filter((c) => c.on && cardAvailable(c.id, lang, content))
        .map((c) =>
          // keyed by the size too: a card set to another size starts closed
          skin ? <Fragment key={`${c.id}:${c.size}`}>{skin.frame(c.id, <Frame entry={c} />)}</Fragment> : <Frame key={`${c.id}:${c.size}`} entry={c} />,
        )}
    </>
  )
}

/** The first thing a card gives focus to (its own control), after it is added or brought into view. */
const cardBox = (id: string) => {
  const f = document.querySelector<HTMLElement>(`.yd-frame[data-card="${id}"]`)
  return (f?.classList.contains('yd-opened') ? f : (f?.firstElementChild as HTMLElement | null)) ?? null
}

export function YourDayFoot() {
  const { lang, content } = useI18n()
  const H = HOME_CARDS[lang]
  const layout = useLayout()
  const [sheet, setSheet] = useState<null | 'add' | 'arrange' | { menu: CardId }>(null)
  const [say, setSay] = useState('')
  const added = useRef<CardId[]>([])
  const addBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const on = (e: Event) => setSheet({ menu: (e as CustomEvent<CardId>).detail })
    addEventListener(MENU_EVENT, on)
    return () => removeEventListener(MENU_EVENT, on)
  }, [])

  const hidden = knownCards(layout).filter((c) => !c.on && cardAvailable(c.id, lang, content))
  const closeAdd = () => {
    setSheet(null)
    const first = added.current[0]
    added.current = []
    if (first)
      requestAnimationFrame(() => {
        const box = cardBox(first)
        box?.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' })
        const focusable = box?.matches('a, button') ? box : box?.querySelector<HTMLElement>('a, button')
        focusable?.focus({ preventScroll: true })
      })
  }
  const add = (id: CardId) => {
    setLayout((l) => setOn(l, id, true))
    added.current.push(id)
    setSay(fill(H.added, { name: cardName(id, lang) }))
  }
  const menu = sheet && typeof sheet === 'object' ? sheet.menu : null
  const menuEntry = menu ? knownCards(layout).find((c) => c.id === menu) : null

  return (
    <>
      <button ref={addBtn} type="button" className="yd-add" onClick={() => setSheet('add')} aria-haspopup="dialog" data-testid="yd-add">
        <IcPlus />
        <span>{H.addCard}</span>
      </button>
      <p className="sr-only" aria-live="polite" data-testid="yd-live">
        {say}
      </p>

      <Sheet open={sheet === 'add'} onClose={closeAdd} title={H.addCard}>
        <div className="yd-addlist" data-testid="yd-addlist">
          <p className="yd-hint">{H.addHint}</p>
          {hidden.length === 0 && <p className="yd-hint">{H.allShown}</p>}
          <ul className="yd-adds">
            {hidden.map((c) => (
              <li key={c.id} className="yd-addrow" data-id={c.id}>
                <CardPreview id={c.id} />
                <button type="button" className="yd-btn" aria-label={fill(H.addNamed, { name: cardName(c.id, lang) })} onClick={() => add(c.id)}>
                  <IcPlus />
                  <span>{H.add}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="yd-btn is-wide"
            onClick={() => {
              added.current = []
              setSheet('arrange')
            }}
            data-testid="yd-open-arrange"
          >
            <IcGrip />
            <span>{H.arrange}</span>
          </button>
          <p className="sr-only" aria-live="polite">
            {say}
          </p>
        </div>
      </Sheet>

      <OnceOpened open={sheet === 'arrange'}>
        <ArrangeSheet open={sheet === 'arrange'} onClose={() => setSheet(null)} />
      </OnceOpened>

      <Sheet open={!!menu} onClose={() => setSheet(null)} title={menu ? cardName(menu, lang) : ''}>
        {menu && menuEntry && (
          <div className="yd-menu" data-testid="yd-menu">
            <button type="button" className="yd-menu-item" onClick={() => setSheet('arrange')}>
              <IcGrip />
              <span>{H.arrange}</span>
            </button>
            <button
              type="button"
              className="yd-menu-item"
              onClick={() => {
                setLayout((l) => setSize(l, menu, menuEntry.size === 'compact' ? 'expanded' : 'compact'))
                setSheet(null)
              }}
            >
              {menuEntry.size === 'compact' ? <IcExpand /> : <IcCompact />}
              <span>{menuEntry.size === 'compact' ? H.makeExpanded : H.makeCompact}</span>
            </button>
            <button
              type="button"
              className="yd-menu-item"
              onClick={() => {
                setLayout((l) => setOn(l, menu, false))
                setSay(fill(H.hiddenSaid, { name: cardName(menu, lang) }))
                setSheet(null)
                requestAnimationFrame(() => addBtn.current?.focus({ preventScroll: true }))
              }}
            >
              <IcHide />
              <span>{H.hideThis}</span>
            </button>
            <p className="yd-hint">{H.menuNote}</p>
          </div>
        )}
      </Sheet>
    </>
  )
}
