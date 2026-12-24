// «الكتب» on shelves (relay/w1/topics/library-premium.md B13, add-on 23:00 for the behaviour, 23:25 for the look; the
// board design-audit/library/models_shelves.html and its shots shelf-1..4): every book of data/library.json a leather
// spine on a dark wooden shelf, its title from the file in gold leaf down the spine, the red silk ribbon on a book the app
// holds (`reader`), a brass plate under each group and a gold bookend between two groups on one shelf. A shelf slides
// sideways when its books are wider than the screen. Pressing a spine lifts it from the shelf with a gold edge and opens
// the book's sheet (BookSheet.tsx); the bar steps away while it is open. The title, the introduction and «المواقع
// والخدمات والشكر» stay as «الكتب» has them (strings-library.ts); the shelf model is shelf-model.ts.
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import data from '../../../../data/library.json'
import type { Lang } from '../../../../shared/api'
import { useI18n } from '../../i18n'
import { feel } from '../../v2/daily/adhkar/focus/haptics'
import { openToday } from '../../v2/daily/Screen'
import { SOURCES_PATH } from '../../v2/sources/paths'
import { IconChevronEnd } from '../../v2/answer/icons'
import { InkDraw } from '../../v2/in-style'
import { LIB } from '../strings-library'
import { BookSheet, type SheetBook } from './BookSheet'
import { shelfModel, type Group, type Measure } from './shelf-model'
import { dirOf, SpineArt, spineStyle } from './Spine'
import { LBP_TEXT } from './strings-library-premium'

const BOOKS = data.books as unknown as SheetBook[]
const GROUPS = data.groups as Group[]
/** The shelves with their spines' sizes, as «حبر» sizes them (theme/library/spines.ts): the same books, titles, colours and order. */
export type fitShelves = (books: readonly SheetBook[], groups: readonly Group[], lang: Lang, measure?: Measure) => ReturnType<typeof shelfModel<SheetBook>>

/** The browser's own measure of the titles in the spines' font (library-premium.css .lbp-spt), once its two subsets are
 *  in (and the Bengali face): before that (and in the tests) the model's estimate, which is never short. 6% to spare for the tooled edge. */
function useMeasure(): Measure | undefined {
  const [m, setM] = useState<Measure>()
  useEffect(() => {
    let alive = true
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined
    if (!fonts) return
    void Promise.all([fonts.load("700 13px 'Amiri Arabic'", 'كتاب'), fonts.load("700 13px 'Amiri Latin'", 'Book'), fonts.load("600 13px 'Noto Sans Bengali'", 'দুআ')])
      .catch(() => undefined)
      .then(() => {
        const g = alive ? document.createElement('canvas').getContext('2d') : null
        if (!g) return
        // the spine's own stack (library-premium.css .lbp-spt > span)
        const family = `'Amiri Arabic', 'Amiri Latin', 'Noto Sans Bengali', 'Noto Sans Devanagari', serif`
        const seen = new Map<string, number>()
        setM(() => (text: string, px: number) => {
          const k = `${px}|${text}`
          let v = seen.get(k)
          if (v === undefined) {
            g.font = `700 ${px}px ${family}`
            v = g.measureText(text).width * 1.06
            seen.set(k, v)
          }
          return v
        })
      })
    return () => {
      alive = false
    }
  }, [])
  return m
}

export function Shelves({ entry }: { entry?: string }) {
  const { lang } = useI18n()
  const s = LIB[lang]
  const P = LBP_TEXT[lang]
  const comma = dirOf(lang) === 'rtl' ? '، ' : ', '
  const root = useRef<HTMLDivElement>(null)
  const measure = useMeasure()
  const fit = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).shelves : undefined
  const shelves = useMemo(() => (import.meta.env.VITE_THEME_INK === 'on' && fit ? fit(BOOKS, GROUPS, lang, measure) : shelfModel(BOOKS, GROUPS, lang, measure)), [lang, measure])
  const [open, setOpen] = useState<string | null>(entry && BOOKS.some((b) => b.id === entry) ? entry : null)
  // a book's entry (/books/<id>, every source line's link): its spine brought into view, lifted, and its sheet open
  useEffect(() => {
    if (!entry || !root.current) return
    root.current.querySelector<HTMLElement>(`[data-book="${CSS.escape(entry)}"]`)?.scrollIntoView({ block: 'center', inline: 'center' })
  }, [entry])
  const cur = open ? shelves.flat().flatMap((g) => g.books.map((x) => ({ ...x, group: g.group }))).find((x) => x.book.id === open) : undefined
  const close = () => {
    const id = open
    setOpen(null)
    // the focus back on the spine that opened the sheet
    if (id) requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-book="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }))
  }
  return (
    <div className="lbp-books" ref={root} data-testid="library-shelves">
      <h2 className="lbp-bti">{s.title}</h2>
      <p className="lbp-bin">{s.intro}</p>
      <p className="lbp-lgd">
        <span className="lbp-rbx" aria-hidden="true">
          <i className="lbp-rib is-small" />
        </span>
        <span>{P.legend}</span>
      </p>
      {shelves.map((shelf) => (
        <section key={shelf.map((g) => g.group).join('-')} className="lbp-shelf" aria-label={shelf.map((g) => s.groups[g.group]).join(comma)} data-testid="library-shelf">
          <div className="lbp-scroll" data-testid="library-shelf-scroll">
            <div className="lbp-inner">
              <div className="lbp-row">
                {shelf.map((g, gi) => (
                  <div key={g.group} className="lbp-seg-wrap">
                    {gi > 0 && <i className="lbp-bookend" aria-hidden="true" />}
                    <div className="lbp-seg" data-group={g.group}>
                      <div className="lbp-seg-books" role="list" aria-labelledby={`lbp-g-${g.group}`}>
                        {g.books.map(({ book: b, spine: sp }) => (
                          <span key={b.id} role="listitem" className="lbp-li">
                            <button
                              type="button"
                              className="lbp-sp"
                              style={spineStyle(sp)}
                              data-testid="library-spine"
                              data-book={b.id}
                              data-group={g.group}
                              data-leather={sp.leather}
                              data-reader={b.reader ? '1' : '0'}
                              data-lines={sp.lines}
                              aria-haspopup="dialog"
                              aria-expanded={open === b.id}
                              aria-label={`${sp.text}${comma}${b.reader ? P.readsHere : P.opensOnSite}`}
                              onClick={() => {
                                feel('tap')
                                setOpen(b.id)
                              }}
                            >
                              <SpineArt s={sp} />
                            </button>
                          </span>
                        ))}
                      </div>
                      <span className="lbp-plate" id={`lbp-g-${g.group}`}>
                        <span className="lbp-plate-in">{s.groups[g.group]}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="lbp-plank" aria-hidden="true" />
            </div>
          </div>
        </section>
      ))}
      <a
        className="lbp-link"
        href={SOURCES_PATH}
        data-testid="library-sources"
        onClick={(e) => {
          e.preventDefault()
          openToday(SOURCES_PATH)
        }}
      >
        <span>{s.sitesThanks}</span>
        <IconChevronEnd />
      </a>
      {cur && <BookSheet book={cur.book} spine={cur.spine} group={cur.group} onClose={close} />}
    </div>
  )
}
