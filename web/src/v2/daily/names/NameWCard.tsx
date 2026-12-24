// «اسم الله لليوم» in «يومك» from the large widget's own pieces (add-on 0072-add220 §3; boards «الرئيسية الجديدة» and
// «الكروت مفتوحة»; NameViews.swift NameLargeView):
// - folded: the widget's first page through the card's sky: the shamsa at 146 × s (the widgets' medallion.png, whole,
//   melting into the sky by the widget's mask), the name in its disc shrunk as NameInDisc does (never cut), the stars
//   of seed 21 off the widget's clear places (the oval round the shamsa, the rect of its line), SkyLight by the time of
//   day, the gold band; under it one paper row «الشاهد، <سورة آية>» and the open mark;
// - open: the same sky (its arrow turned), then the widget's large pages one at a time (native/widget-names.ts
//   namePages, the texts the widget shows, read by their ids): «الشاهد» and the whole ayah first, «شارك» (the name's
//   share image), the dots, and «التالي» with its chevron to the reading's end; «المزيد عن هذا الاسم» opens the
//   name's page, where the whole card is (NameCard.tsx, unchanged).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../../../i18n'
import { fmt, numFmt } from '../../../quran/format'
import { WIDGET_STRINGS } from '../../../native/widget-strings'
import { namePages, type WidgetNamePage } from '../../../native/widget-names'
import { BOARD, CardBody, CardButton, ChevronNext, Dots, GoldBand, HeadRow, OpenMark, Pill, ShareIcon, WSky, type WMode } from '../../home/wcard/WCard'
import { nextPage } from '../../home/wcard/wcard-model'
import { openToday } from '../Screen'
import { namePath, numLabel, type NameDay } from './name-day-api'
import { SHAMSA_SRC } from './NameCard'
import { NAME_CARD } from './strings-name-card'
import { NAME_DAY } from './strings-name-day'
import { countSepOf } from '../../../i18n/digits'
import { useDaySky } from '../day-clock'
import { langDir } from '../../../../../shared/langs'
import { lightOf } from '../../home/wcard/wcard-model'
import { TimeLayer } from './time-layers-lazy'

/** The widget's clear places on the first page (NameViews.swift NameLargeView, build.py name_sky). */
const NAME_CLEAR = [
  { x: 0.27, y: -0.02, w: 0.46, h: 0.9, oval: true },
  { x: 0.18, y: 0.8, w: 0.64, h: 0.2 },
]

// One request set per day and language: the folded row and the open pages read the same pages.
const memo = new Map<string, Promise<WidgetNamePage[]>>()
function usePages(d: NameDay, lang: string, content: string) {
  const key = `${d.day}|${d.entry.n}|${lang}|${content}`
  const [got, setGot] = useState<{ key: string; pages: WidgetNamePage[] } | null>(null)
  useEffect(() => {
    let alive = true
    let p = memo.get(key)
    if (!p) {
      p = namePages(d, lang as never, content).catch(() => [])
      memo.set(key, p)
    }
    void p.then((pages) => alive && setGot({ key, pages }))
    return () => {
      alive = false
    }
  }, [key, d, lang, content])
  return got?.key === key ? got.pages : null
}

/** The name in the shamsa's disc as NameInDisc: Amiri bold at 0.36 of the disc (0.27 and two lines for a pair), shrunk
 *  until it fits the square of 0.84 of the disc, to half at most; never cut. */
function NameInDisc({ name }: { name: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const words = name.split(/\s+/).filter(Boolean)
  const pair = words.length > 1
  const half = Math.ceil(words.length / 2)
  const lines = pair ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [name]
  const [size, setSize] = useState<number | null>(null)
  useLayoutEffect(() => {
    const b = box.current
    const t = text.current
    if (!b || !t) return
    const fit = () => {
      const side = b.getBoundingClientRect().width
      if (!(side > 0)) return
      const disc = side / 0.84
      const from = disc * (pair ? 0.27 : 0.36)
      let s = from
      for (; s > from * 0.5; s -= 0.5) {
        t.style.fontSize = `${s}px`
        if (t.scrollWidth <= side + 0.5 && t.getBoundingClientRect().height <= side + 0.5) break
      }
      setSize(s)
    }
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(b)
    let alive = true
    void document.fonts?.ready.then(() => alive && fit())
    return () => {
      alive = false
      ro?.disconnect()
    }
  }, [name, pair])
  return (
    <span className="wc-disc" ref={box}>
      <span ref={text} className="wc-name" lang="ar" dir="rtl" style={size ? { fontSize: `${size}px` } : undefined} data-testid="wc-name">
        {lines.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </span>
    </span>
  )
}

function NameSky({ d, open }: { d: NameDay; open: boolean }) {
  const { lang } = useI18n()
  const c = NAME_CARD[lang] ?? NAME_CARD.ar
  const num = numFmt(lang)
  const place = numLabel(d.entry, num)
  const line = [place && fmt(c.ofCount, { n: place, count: num(d.count) }), (NAME_DAY[lang] ?? NAME_DAY.ar).title].filter(Boolean).join(countSepOf(lang))
  return (
    <WSky as="span" seed={21} clear={NAME_CLEAR} className={`wc-namesky${open ? ' is-open' : ''}`} testId="wc-name-sky">
      <span className="wc-shamsa" aria-hidden="true">
        <img className="wc-shamsa-art" src={SHAMSA_SRC} alt="" width={660} height={660} decoding="async" draggable={false} />
        <NameInDisc name={d.entry.name} />
      </span>
      <span className="wc-skyline">{line}</span>
      {open && (
        <span className="wc-skyfold">
          <OpenMark up sky />
        </span>
      )}
    </WSky>
  )
}

/** The folded card and the open card's top. */
export function NameTop({ d, mode }: { d: NameDay; mode: WMode }) {
  const { lang, content } = useI18n()
  const pages = usePages(d, lang, content)
  const first = pages?.[0]
  const open = mode === 'head'
  const s = NAME_DAY[lang] ?? NAME_DAY.ar
  const c = NAME_CARD[lang] ?? NAME_CARD.ar
  return (
    <CardButton mode={mode} className="wc-namecard" testId="wc-name">
      <span className="sr-only">{fmt(c.cardLabel, { name: d.entry.name })}</span>
      <NameSky d={d} open={open} />
      {!open && (
        <>
          <GoldBand />
          <span className="wc-name-row">
            <HeadRow
              label={first?.label ?? s.evidence}
              meta={first?.kind === 'ayah' ? first.ref : undefined}
            />
            <OpenMark />
          </span>
        </>
      )}
    </CardButton>
  )
}

function PageContent({ page }: { page: WidgetNamePage }) {
  switch (page.kind) {
    case 'ayah':
      return (
        <>
          <span className="wc-h">{page.label}</span>
          {/* The ayah whole (never cut, CLAUDE.md §3 rule 4) in Amiri, its place under it. */}
          {/* The ayah's words are not read by the machine voice (CLAUDE.md §11): a screen reader hears its place. */}
          <span className="wc-ar is-center" lang="ar" dir="rtl" data-testid="wc-name-ayah" aria-hidden="true">
            ﴿{page.text}﴾
          </span>
          <span className="wc-h" style={{ display: 'block', marginTop: 4 }}>
            {page.ref}
          </span>
          {page.meaning && (
            <span className="wc-tr" lang={page.meaning.lang} dir="auto">
              {page.meaning.text}
              <span className="wc-src">{page.meaning.source}</span>
            </span>
          )}
          {page.inArabic && <span className="wc-note">{page.inArabic}</span>}
        </>
      )
    case 'hadith':
      return (
        <>
          <span className="wc-h">{page.label}</span>
          <span className="wc-ar" lang="ar" dir="rtl">
            {page.text}
          </span>
          {(page.grade || page.attribution) && (
            <span className="wc-grade" style={{ marginTop: 10 }}>
              {page.grade && <span className="wc-badge">{page.grade}</span>}
              {page.attribution && (
                <span className="wc-meta" lang="ar" dir="rtl">
                  {page.attribution}
                </span>
              )}
            </span>
          )}
          {page.meaning && (
            <span className="wc-tr" lang={page.meaning.lang} dir="auto">
              {page.meaning.text}
            </span>
          )}
          {page.inArabic && <span className="wc-note">{page.inArabic}</span>}
        </>
      )
    case 'meaning':
      return (
        <>
          <span className="wc-h">{page.label}</span>
          {page.inArabic && <span className="wc-note">{page.inArabic}</span>}
          {page.paragraphs.map((p, i) => (
            <span key={i} className="wc-plain" lang="ar" dir="rtl">
              {p}
            </span>
          ))}
          <span className="wc-src">{page.source}</span>
        </>
      )
    case 'reading':
      return (
        <>
          <span className="wc-h">{page.label}</span>
          {page.inArabic && <span className="wc-note">{page.inArabic}</span>}
          {page.partLabels.map((label, k) => {
            const ss = page.sentences.filter((x) => x.part === k)
            return ss.length ? (
              <span key={k} className="wc-plain" lang="ar" dir="rtl">
                <b>{label}</b> {ss.map((x) => x.text).join(' ')}
              </span>
            ) : null
          })}
        </>
      )
  }
}

/** The open card's pages under its sky. */
export function NamePagesBody({ d }: { d: NameDay }) {
  const { lang, content } = useI18n()
  const pages = usePages(d, lang, content)
  const [cur, setCur] = useState(0)
  const w = WIDGET_STRINGS[lang]
  const s = NAME_DAY[lang] ?? NAME_DAY.ar
  const c = NAME_CARD[lang] ?? NAME_CARD.ar
  const num = numFmt(lang)
  const live = useRef<HTMLSpanElement>(null)
  // «ضوء الوقت» (add-on 0072-add283): the page warms by day and is sky by night, the widget's own state
  const light = lightOf(useDaySky().state)
  const rtl = langDir(lang) === 'rtl'
  if (!pages?.length) return null
  const at = Math.min(cur, pages.length - 1)
  const to = nextPage(at, pages.length)
  const share = `${namePath(d.entry.n)}/share`
  return (
    <CardBody className="wc-namecard" testId="wc-name-body" label={fmt(c.cardLabel, { name: d.entry.name })}>
      <GoldBand />
      <span className="wc-page" data-page={at} data-kind={pages[at].kind} data-light={light}>
        <TimeLayer part="paper" light={light} rtl={rtl} ground />
        {/* the board's night pages: «الشاهد» seed 6, the next 12, … */}
        {light === 'night' && <TimeLayer part="stars" seed={6 * (at + 1)} scale={(w) => w / BOARD} />}
        <span ref={live} tabIndex={-1} style={{ display: 'block', outline: 'none' }}>
          <PageContent page={pages[at]} />
        </span>
        <span className="wc-actions">
          <Pill onClick={() => openToday(share)} label={fmt(c.shareLabel, { name: d.entry.name })} testId="wc-name-share">
            <ShareIcon />
            {w.share}
          </Pill>
          {pages.length > 1 && (
            <span className="wc-actions-end">
              <Dots n={pages.length} cur={at} />
              <Pill
                filled
                onClick={() => {
                  setCur(to)
                  requestAnimationFrame(() => live.current?.focus({ preventScroll: true }))
                }}
                label={fmt(w.navPage, { b: w.nextPage, n: num(to + 1), t: num(pages.length) })}
                testId="wc-name-next"
              >
                <span>{w.nextPage}</span>
                <ChevronNext />
              </Pill>
            </span>
          )}
        </span>
        <span className="wc-src" style={{ textAlign: 'center' }}>
          <a
            className="wc-link"
            href={namePath(d.entry.n)}
            onClick={(e) => {
              e.preventDefault()
              openToday(namePath(d.entry.n))
            }}
          >
            {s.more}
          </a>
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {pages[at].label}
        {countSepOf(lang)}
        {fmt(w.navPage, { b: '', n: num(at + 1), t: num(pages.length) }).replace(/^[\s،,]+/, '')}
      </span>
    </CardBody>
  )
}
