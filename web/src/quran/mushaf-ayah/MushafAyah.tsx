import { useCallback, useEffect, useState, type ClipboardEvent, type CSSProperties, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { WORD } from '../word-strings'
import { Mkp } from '../../components/Ornaments'
import { AyahEnd } from '../AyahEnd'
import { arabicDigits } from '../format'
import { addMushafFont, mushafFamily, useUthmaniSura } from '../uthmani'
import { paletteName } from '../mushaf/palettes'
import { useInkNight } from '../../v2/in-style'
import { complexText, copyText } from './glyphs'
import type { QcfFace } from './face'
import type { HeadName } from './head'

// An ayah drawn as its page of the Madinah mushaf draws it (add-on 0072-add167, decision 35 of decisions-1.3), in three
// faces, the best this device has, and never blank:
//   1. its page's QCF font (face.ts: a print on this device, or the 1422 glyphs chosen online), its own words only,
//      with the print's own end mark and number; loaded after the ayah shows, never waited for;
//   2. else the King Fahd Complex's Uthmanic text in the Complex's Hafs font, which the app carries (uthmani.ts);
//   3. else, where the Complex's file is not here, the text the place showed before, as it showed it.
// No word is written here: the glyphs are the reader's page data and the text is the Complex's file (or the place's own).
// A copy carries the real text, never the page font's private code points. Screen readers: as each place had it
// (`srHidden`): the ayah's words hidden where they were hidden (CLAUDE.md §11, add-on 0072-add150 §3; ledger row 269
// waits for Talal), and otherwise read from the real text (marked lang="ar"), never from the glyphs.

const lazyFace = () => import('./face')
const lazyHead = () => import('./head')

/** After the page has drawn, when the browser is idle: nothing at start waits for it. */
function later(f: () => void): () => void {
  const w = typeof window === 'undefined' ? null : (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (n: number) => void })
  if (w?.requestIdleCallback) {
    const id = w.requestIdleCallback(f, { timeout: 2500 })
    return () => w.cancelIdleCallback?.(id)
  }
  const id = setTimeout(f, 600)
  return () => clearTimeout(id)
}

/** The ayah in its page's font, once it has come (null until then, and where it cannot). */
export function useQcfFace(sura: number, aya: number, on = true): QcfFace | null {
  const [v, setV] = useState<{ k: string; f: QcfFace | null } | null>(null)
  const k = `${sura}:${aya}`
  useEffect(() => {
    if (!on) return
    let alive = true
    const stop = later(() => {
      void lazyFace()
        .then((m) => m.qcfFace(sura, aya))
        .then((f) => alive && setV({ k, f }))
        .catch(() => undefined)
    })
    return () => {
      alive = false
      stop()
    }
  }, [sura, aya, on, k])
  return v && v.k === k ? v.f : null
}

/** The sura frame and the names font where this device has them (head.ts), each as soon as it comes. */
export function useHeadAssets(on = true): { frame: string | null; name: HeadName | null } {
  const [frame, setFrame] = useState<string | null>(null)
  const [name, setName] = useState<HeadName | null>(null)
  useEffect(() => {
    if (!on) return
    let alive = true
    const stop = later(() => {
      void lazyHead()
        .then((m) => {
          void m.headFrame().then((u) => alive && setFrame(u))
          void m.headName().then((n) => alive && setName(n))
        })
        .catch(() => undefined)
    })
    return () => {
      alive = false
      stop()
    }
  }, [on])
  return { frame, name }
}

type AyahProps = {
  sura: number
  aya: number
  /** The text the place showed before (source أ), for a device without the Complex's file. */
  fallback?: string
  /** Hidden from screen readers where the place hid the ayah's words before (CLAUDE.md §11, add150 §3). */
  srHidden?: boolean
  /** The place's own class for the paragraph (its size and colour). */
  className?: string
  /** The end mark of the Complex's text (face 2) and of the fallback (face 3): the place's own ornament. */
  mark?: (n: string) => ReactNode
  /** Told which face is drawn (the page font, the Complex's Hafs, or the place's own text). */
  onFace?: (face: 'qcf' | 'hafs' | 'text') => void
  /** The passage id («quran:14:37»), kept on the paragraph as `data-ayah` as the places had it. */
  id?: string
  /** What a screen reader reads where the place let it read the ayah: the text the place read before (source أ), in
   *  place of the drawn words; left out, the drawn text itself. */
  srText?: string
  /** A span (shown as a block) where a paragraph cannot stand (inside a lesson's ayah button). */
  /** 'p' under a sura's head (the day's card, the answers); 'span' where there is none (a lesson's ayah button). */
  as?: 'p' | 'span'
  /** Under the ayah where it is drawn from the Complex's file (its Hafs text, or its page's glyphs matched to it): the
   *  Complex's source line, where the place's own source line names (أ). */
  complexSource?: boolean
}

/** The room above an ayah drawn in the text font (Amiri) under a sura's head (SuraFrameHead): its waqf marks stand 1.815em
 *  over the baseline (all the Quran's 20,002 words measured), 0.47em to 0.57em of it above the first line's box, and lay on
 *  «آياتها ٢٨٦» (2:5, 2:255; final-review-1224 أ4.3). 8 px stay between them. The Complex's fonts keep their marks inside
 *  the line and need none. Written here, not in a style sheet: the first screen's has no byte left (budget-0072-add160). */
export const UNDER_HEAD: CSSProperties = { paddingTop: 'calc(0.57em + 2px)' }

const defaultMark = (n: string) => <Mkp n={n} size={26} />

/** Whether the Complex's text of an ayah is known here: undefined while its file loads (four seconds at most). */
export function useComplexAyah(sura: number, aya: number) {
  const u = useUthmaniSura(sura, 'hafs')
  return u === undefined ? undefined : (u?.ayat[aya - 1] ?? null)
}

export function MushafAyah(props: AyahProps) {
  const { lang } = useI18n()
  const [kind, setKind] = useState<'qcf' | 'hafs' | 'text'>('text')
  const { onFace, complexSource } = props
  const face = useCallback(
    (k: 'qcf' | 'hafs' | 'text') => {
      setKind(k)
      onFace?.(k)
    },
    [onFace],
  )
  const ayah = <AyahFace {...props} onFace={face} />
  if (!complexSource || kind === 'text') return ayah
  return (
    <>
      {ayah}
      <span className="word-source ma-source" lang={lang}>
        {WORD[lang].source}
      </span>
    </>
  )
}

function AyahFace({ sura, aya, fallback, srHidden, className = '', mark = defaultMark, onFace, id, srText, as: Tag = 'p' }: AyahProps) {
  const ua = useComplexAyah(sura, aya)
  const face = useQcfFace(sura, aya, !!ua)
  useEffect(() => {
    if (ua) addMushafFont('hafs')
  }, [ua])
  const kind = face ? 'qcf' : ua ? 'hafs' : 'text'
  useEffect(() => onFace?.(kind), [kind, onFace])
  const n = arabicDigits(aya)
  const text = ua ? complexText(ua) : (fallback ?? '')
  const attrs = { ...(srHidden ? { 'aria-hidden': true as const } : {}), 'data-ayah': id }
  if (!text.trim() && !face) return null
  if (face) return <QcfAyah face={face} text={text} srText={srText} aya={aya} className={className} srHidden={srHidden} id={id} as={Tag} />
  // The place's own reading for the screen reader: the drawn words hidden from it, that text beside them.
  const own = srText && !srHidden
  const sr = own ? (
    <span className="sr-only" lang="ar">
      {srText} {n}
    </span>
  ) : null
  if (ua)
    return (
      <Tag className={`ma ma-hafs ${className}`.trim()} lang="ar" dir="rtl" data-face="hafs" style={{ fontFamily: `'${mushafFamily('hafs')}'` }} {...attrs}>
        <AyahEnd text={text} hidden={srHidden || !!own}>
          {own ? <span aria-hidden="true">{mark(n)}</span> : mark(n)}
        </AyahEnd>
        {sr}
      </Tag>
    )
  return (
    <Tag className={`ma ma-text ${className}`.trim()} lang="ar" dir="rtl" data-face="text" style={Tag === 'p' ? UNDER_HEAD : undefined} {...attrs}>
      <AyahEnd text={text} hidden={srHidden || !!own}>
        {own ? <span aria-hidden="true">{mark(n)}</span> : mark(n)}
      </AyahEnd>
      {sr}
    </Tag>
  )
}

type QcfProps = {
  face: QcfFace
  /** The ayah's real text (the Complex's): what a copy carries and what a screen reader may read. */
  text: string
  /** The place's own text for the screen reader (MushafAyah srText), in place of `text`. */
  srText?: string
  aya: number
  className?: string
  srHidden?: boolean
  id?: string
  /** Each word a button that opens its word sheet (the ayah panel, add-on 0072-add66), by its place in the Complex's
   *  ayah from 0; the button is named by `wordLabel`, never by the word, as AyahWords names it. */
  onWord?: (w: number) => void
  wordLabel?: (w: number) => string
  testId?: string
  as?: 'p' | 'span'
}

/** The ayah in its page's font (face 1 of MushafAyah), drawn from the face's words alone. */
export function QcfAyah({ face, text, srText, aya, className = '', srHidden, id, onWord, wordLabel, testId, as: Tag = 'p' }: QcfProps) {
  const n = arabicDigits(aya)
  // «حبر» by night: the 1439 print's letters are drawn for light paper (its plain palette); on the page's dark ground, the
  // print's own palette for it
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const night = import.meta.env.VITE_THEME_INK === 'on' ? useInkNight() : false
  const words = face.parts.flatMap((p) => p.words.map((w, i) => ({ w, i, p })))
  // The last word and the end mark never wrap apart (as AyahEnd keeps the ornament on the last word's line).
  const tail = words.slice(-2)
  const head = words.slice(0, -2)
  const glyph = (x: (typeof words)[number]) => {
    const style = { fontFamily: `'${x.p.family}'`, fontPalette: import.meta.env.VITE_THEME_INK === 'on' && night && x.p.palette ? paletteName(x.p.family, 'off', 'night') : x.p.palette } as CSSProperties
    if (x.w.t !== 'word' || !onWord)
      return (
        <span key={`${x.p.page}:${x.i}`} className={x.w.t === 'end' ? 'ma-end' : 'ma-w'} style={style} aria-hidden="true">
          {x.w.c}
        </span>
      )
    const w = x.w.p - 1
    return (
      <span
        key={`${x.p.page}:${x.i}`}
        className="ma-w ayw"
        style={style}
        role="button"
        tabIndex={0}
        data-w={w}
        aria-label={wordLabel?.(w)}
        onClick={(e) => {
          e.stopPropagation()
          onWord(w)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onWord(w)
          }
        }}
      >
        {x.w.c}
      </span>
    )
  }
  const onCopy = (e: ClipboardEvent) => {
    e.clipboardData.setData('text/plain', copyText(text, aya))
    e.preventDefault()
  }
  const attrs = { ...(srHidden ? { 'aria-hidden': true as const } : {}), 'data-ayah': id, 'data-testid': testId }
  return (
    <Tag className={`ma ma-qcf ${className}`.trim()} lang="ar" dir="rtl" data-face="qcf" data-edition={face.edition} data-pages={face.parts.map((p) => p.page).join(',')} onCopy={onCopy} {...attrs}>
      <span className="ma-glyphs" aria-hidden={onWord ? undefined : true}>
        {head.flatMap((x) => [glyph(x), ' '])}
        <span className="ma-tail">
          {glyph(tail[0])} {glyph(tail[1])}
        </span>
      </span>
      {/* The real text, for a screen reader where the place lets it read the ayah (not where its words are buttons
          named by their place, as AyahWords), and what a copy carries. */}
      {!onWord && (
        <span className="sr-only" lang="ar">
          {srText ?? text} {n}
        </span>
      )}
    </Tag>
  )
}

type HeadProps = {
  sura: number
  /** The sura's name in the reader's language, for the screen reader and the cartouche (the Complex's title in the
   *  frame and the cartouche where its file is here). */
  label: string
  /** «ترتيبها ٢» and «آياتها ٢٨٦» (in the reader's language): either may be left out. */
  order?: string
  count?: string
  /** The Complex's own title of the sura («سُورَةُ إِبۡرَاهِيمَ»), drawn in its Hafs font where no names font is here. */
  title?: string | null
}

/** The sura's head over the ayah: the Complex's frame with the name in a names font where this device has them, else
 *  the app's own cartouche; the sura's order and count on either side, under it. */
export function SuraFrameHead({ sura, label, order, count, title }: HeadProps) {
  const a = useHeadAssets()
  useEffect(() => {
    if (title) addMushafFont('hafs')
  }, [title])
  const nameFace = a.name
  const name = nameFace ? (
    <span className={`ma-name is-${nameFace.kind}`} style={{ fontFamily: `'${nameFace.family}'` }} dir={nameFace.kind === 'names' ? 'ltr' : 'rtl'}>
      {nameFace.kind === 'qbsml' ? String.fromCodePoint(0xf100 + sura - 1) : `${String(sura).padStart(3, '0')} surah`}
    </span>
  ) : title ? (
    <span className="ma-name is-title" style={{ fontFamily: `'${mushafFamily('hafs')}'` }} lang="ar" dir="rtl">
      {title}
    </span>
  ) : (
    <span className="ma-name is-text" lang="ar" dir="rtl">
      {label}
    </span>
  )
  return (
    <div className="ma-head" data-frame={a.frame ? 'nashr' : 'app'} data-name={nameFace?.kind ?? (title ? 'title' : 'text')}>
      <div className={a.frame ? 'ma-frame' : 'ma-cartouche'} role="img" aria-label={label} style={a.frame ? { backgroundImage: `url(${a.frame})` } : undefined}>
        <span aria-hidden="true">{name}</span>
      </div>
      {(order || count) && (
        <div className="ma-fields">
          <span>{order}</span>
          <span>{count}</span>
        </div>
      )}
    </div>
  )
}

/** The sura's head and the ayah under it, for a place that shows one ayah in a frame of its own (the answers). */
export function AyahMushaf(props: AyahProps & { label: string; order?: string; count?: string }) {
  const u = useUthmaniSura(props.sura, 'hafs')
  const { label, order, count, ...ayah } = props
  return (
    <>
      <SuraFrameHead sura={props.sura} label={label} order={order} count={count} title={u?.title ?? null} />
      <MushafAyah {...ayah} />
    </>
  )
}
