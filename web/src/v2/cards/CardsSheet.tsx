// «اصنع كروت» (add-on 0072-add30 §1): the builder sheet the button under a text opens (the button: ./MakeCardsButton.tsx;
// this sheet is loaded when first opened, through ./LazyCardsSheet.tsx). Before saving, the person
// keeps or leaves out each section and moves it up or down, picks the shape (an Instagram post 3:4, «قصة إنستغرام»,
// «سناب», a square), the font size and, for Urdu, its face, and the design (twenty, each its kit: add-on 0072-add163
// §٤), sees every card, then «احفظ الكل» (Photos) or «شارك» (the system sheet with all the cards at once). Made on the device by code (./model.ts, ./draw.ts): no network, no model.
// No limit to the cards (add-on 0072-add162 §2): over Instagram's 20 a post (a post or a square), the set is made as
// several posts, each with its cover and closing card, listed «المنشور ١ (١–٢٠)»; «احفظ الكل» saves them all; a story
// is one run. No section is left out: a design whose frame cannot hold a chosen section at the least sizes (./legible.ts)
// is shown with that line and not taken; the set is drawn in the first design that holds it.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { withPageFaces } from './page-face'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { isNative } from '../../native/platform'
import { deviceStorage } from '../../storage/device'
import { saveImages, shareImages } from '../../native/photos'
import { storeMark, APP_NAME_ON_IMAGE } from '../reading/store-mark'
import { IcDownload, IcShare } from '../reading/icons'
import { Tabs, useToast } from '../reading/ui'
import { DEFAULT_OPTS, defaultChoice, postRanges, setReady, STYLES, unfitIn, type CardOpts, type Deck, type FontSize, type Shape, type Style, type UrduFace } from './model'
import { drawCards, drawCover, layoutFor, loadFonts, loadKit, makeFiles, measureFor } from './draw'
import { cardsStrings, countLine, fill } from './strings'
import './cards.css'
import { numberLocale } from '../../i18n/digits'

/** The app's name on the cards' foot, per interface language (CLAUDE.md §8: «مسلم», never the letter i), as the share
 *  images write it (../reading/store-mark.ts). */
export const appNameOn = (lang: string) => APP_NAME_ON_IMAGE[lang as keyof typeof APP_NAME_ON_IMAGE] ?? APP_NAME_ON_IMAGE.ar

/** The last design chosen, kept with the person's other choices (storage/device.ts; without it, «المخطوطة»). */
const STYLE_KEY = 'muslim.cards.style.v1'
/** «حجم الخط في الكروت» and «خط الأردو» (add-ons 0072-add163 §٤, 0072-add165 §٣), kept the same way (without them:
 *  «عادي», «نسخ»). */
const SIZE_KEY = 'muslim.cards.size.v1'
const URDU_KEY = 'muslim.cards.urdu.v1'
const SIZES_OF: FontSize[] = ['normal', 'large', 'larger']
const URDU_OF: UrduFace[] = ['naskh', 'nastaliq']
function saved<T extends string>(key: string, all: T[], fallback: T): T {
  try {
    const v = deviceStorage.getItem(key)
    return all.includes(v as T) ? (v as T) : fallback
  } catch {
    return fallback
  }
}
function keep(key: string, v: string) {
  try {
    deviceStorage.setItem(key, v)
  } catch {
    // storage blocked: the choice holds while the sheet is open
  }
}
/** The designs a set is drawn in when the chosen one cannot hold a section (the last resort, add-on 0072-add163 §٤),
 *  their faces loaded with the sheet. */
const FALLBACK: Style[] = ['manuscript', 'paper', 'geometry']
/** The designs not offered in the square (decision 72, the review of add-on 0072-add171): their windows, the arch and the
 *  lobed oval at their cover's composition, hold no set there, so choosing one gave «المخطوطة» every time. */
const NOT_SQUARE: Style[] = ['zellige', 'iznik']
/** The designs measured first for their swatch's line: the six whose text cards are their cover's window (decision 72). */
const WINDOWS: Style[] = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik']
/** Whether a set has Urdu text: the toggle «خط الأردو» is shown only then. */
const hasUrdu = (d: Deck) => d.lang === 'ur' || d.sections.some((x) => x.blocks.some((b) => (b.kind === 'ayah' ? b.meaning?.lang === 'ur' : b.lang === 'ur')))
function savedStyle(): Style {
  try {
    const v = deviceStorage.getItem(STYLE_KEY)
    return STYLES.includes(v as Style) ? (v as Style) : 'manuscript'
  } catch {
    return 'manuscript'
  }
}
function saveStyle(v: Style) {
  try {
    deviceStorage.setItem(STYLE_KEY, v)
  } catch {
    // storage blocked: the choice holds while the sheet is open
  }
}

type Props = {
  open: boolean
  onClose: () => void
  /** The set, or a promise of it (the whole lesson reads each step's texts first); null: nothing to make. */
  deck: Deck | Promise<Deck | null> | null
}

const PREVIEW = 0.3

/** A drawn card as a picture for the sheet: its PNG made off the main thread (toBlob), not in it (toDataURL froze the
 *  sheet at each design, add-on 0072-add134), then read as a data: URL. Not a blob: URL: the app's CSP (img-src 'self'
 *  data:, worker/src/security.ts, carried into the iOS and Android builds) refuses those, and every preview came out
 *  blank (sim-r2). The files saved and shared are made apart (draw.ts makeFiles). */
const pictureOf = (c: HTMLCanvasElement) =>
  new Promise<string>((ok) =>
    c.toBlob((b) => {
      if (!b) return ok(c.toDataURL('image/png'))
      const r = new FileReader()
      r.onload = () => ok(String(r.result))
      r.onerror = () => ok(c.toDataURL('image/png'))
      r.readAsDataURL(b)
    }, 'image/png'),
  )

export function CardsSheet({ open, onClose, deck: given }: Props) {
  const { lang } = useI18n()
  const s = cardsStrings(lang)
  const [deck, setDeck] = useState<Deck | null>(null)
  const [order, setOrder] = useState<string[]>([])
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [shape, setShape] = useState<Shape>('post')
  const [style, setStyleState] = useState<Style>(savedStyle)
  const setStyle = (v: Style) => {
    setStyleState(v)
    saveStyle(v)
  }
  const [size, setSizeState] = useState<FontSize>(() => saved(SIZE_KEY, SIZES_OF, DEFAULT_OPTS.size))
  const [urdu, setUrduState] = useState<UrduFace>(() => saved(URDU_KEY, URDU_OF, DEFAULT_OPTS.urdu))
  const setSize = (v: FontSize) => (setSizeState(v), keep(SIZE_KEY, v))
  const setUrdu = (v: UrduFace) => (setUrduState(v), keep(URDU_KEY, v))
  const opt = useMemo<CardOpts>(() => ({ size, urdu }), [size, urdu])
  // The chosen design's faces (its kit, ./styles: loaded only now), for this set and these options: no measure before.
  const kitKey = `${style}|${size}|${urdu}`
  const [kitFor, setKitFor] = useState<{ deck: Deck; key: string } | null>(null)
  const [covers, setCovers] = useState<{ deck: Deck; shape: Shape; urls: Record<Style, string> } | null>(null)
  const [preview, setPreview] = useState<{ key: string; urls: string[]; scale: string[]; single: string[]; fits: string[] } | null>(null)
  const [busy, setBusy] = useState(false)
  // The making's progress (add-on 0072-add90 §2): the share done, and the way to stop it.
  const [made, setMade] = useState(0)
  const stop = useRef<AbortController | null>(null)
  // No measure before the faces are loaded: a measure in a fallback face lays the cards out wrong.
  const [fontsFor, setFontsFor] = useState<Deck | null>(null)
  const [toast, say] = useToast()

  // The set: when it comes, every section in its order, all kept (add-on 0072-add162 §2).
  useEffect(() => {
    if (!open) return
    let alive = true
    setPreview(null)
    void Promise.resolve(given).then(async (g) => {
      // its ayat in their pages' font where the reader has it (add-on 0072-add167), not waited for long
      const d = g ? await withPageFaces(g) : g
      if (!alive) return
      setDeck(d ?? null)
      if (!d) return
      await loadFonts(d, '', 'manuscript') // before any measure (the other designs' faces when chosen)
      // the designs the set falls back to, the last resort (their faces with the sheet)
      await Promise.all(FALLBACK.map((st) => loadKit(st, d, { size: 'normal', urdu: 'nastaliq' })))
      if (!alive) return
      setFontsFor(d)
      setOrder(d.sections.map((x) => x.id))
      setKept(new Set(defaultChoice(d.sections)))
    })
    return () => {
      alive = false
    }
  }, [open, given])

  // The development server only: the set the screen gave, for the illuminated designs' measures (e2e/cards-ill-check.ts).
  useEffect(() => {
    if (import.meta.env.DEV && deck) (globalThis as { __cardsDeck?: Deck }).__cardsDeck = deck
  }, [deck])

  // the chosen design's kit, with these options
  useEffect(() => {
    if (!open || !deck || fontsFor !== deck) return
    let alive = true
    void Promise.all([loadKit(style, deck, opt), ...FALLBACK.map((st) => loadKit(st, deck, opt))]).then(() => {
      if (alive) setKitFor({ deck, key: kitKey })
    })
    return () => {
      alive = false
    }
  }, [open, deck, fontsFor, style, opt, kitKey])
  const kitReady = !!deck && kitFor?.deck === deck && kitFor.key === kitKey

  const chosen = useMemo(() => (deck ? order.map((id) => deck.sections.find((x) => x.id === id)!).filter((x) => x && kept.has(x.id)) : []), [deck, order, kept])
  // The chosen sections the person's design cannot hold at this size (a unit longer than its frame holds at the least
  // sizes, with no cut the rules allow): never left out (add-on 0072-add162 §2). That design is shown with the line, and
  // the set is drawn in the first design, in their order, that holds every chosen section; the person's own choice is
  // kept for the next set. Measured only for the design chosen, and for the next ones only when it cannot.
  const { drawn, unfit } = useMemo(() => {
    const none = { drawn: style, unfit: [] as string[] }
    if (!deck || fontsFor !== deck || !kitReady || !chosen.length) return none
    const mine = unfitIn(chosen, measureFor(deck, shape, style, opt))
    if (!mine.length) return none
    // the last resort only (add-on 0072-add163 §٤): every design holds the sets the app makes at the comfortable sizes
    const other = FALLBACK.find((st) => st !== style && !unfitIn(chosen, measureFor(deck, shape, st, opt)).length)
    return { drawn: other ?? style, unfit: mine }
  }, [deck, fontsFor, kitReady, shape, style, opt, chosen])
  const pages = useMemo(() => (deck && fontsFor === deck && kitReady && chosen.length ? layoutFor(deck, shape, chosen, drawn, opt) : []), [deck, fontsFor, kitReady, shape, chosen, drawn, opt])
  // The designs offered at this shape (decision 72: not «زليج» and «إزنيق» in the square). A design chosen at another
  // shape and not offered here is kept for the next set; its cards are drawn in «المخطوطة» with the line, as ever.
  const offered = useMemo(() => (shape === 'square' ? STYLES.filter((st) => !NOT_SQUARE.includes(st)) : STYLES), [shape])
  const picked = offered.includes(style) ? style : drawn
  // The designs whose frame does not hold this set at this shape and size (decision 72): said on each one's swatch
  // before it is chosen («لا يسع هذه المجموعة»), measured after the covers, one design at a time (its faces loaded
  // first: no measure before them), the six window designs first; the chosen one's own as the builder measured it.
  const fitKey = deck && chosen.length ? `${shape}|${size}|${urdu}|${chosen.map((x) => x.id).join(',')}` : ''
  const [noFit, setNoFit] = useState<{ key: string; deck: Deck; styles: Style[]; done: boolean } | null>(null)
  const nofitId = useId()
  const coversIn = covers?.deck === deck && covers?.shape === shape
  useEffect(() => {
    if (!open || !deck || fontsFor !== deck || !fitKey || !coversIn) return
    let alive = true
    const out: Style[] = []
    const todo = [...WINDOWS, ...offered.filter((st) => !WINDOWS.includes(st))].filter((st) => offered.includes(st))
    void (async () => {
      for (const [k, st] of todo.entries()) {
        await loadKit(st, deck, opt)
        await new Promise((ok) => setTimeout(ok, 0))
        if (!alive) return
        if (unfitIn(chosen, measureFor(deck, shape, st, opt)).length) out.push(st)
        setNoFit({ key: fitKey, deck, styles: out.slice(), done: k === todo.length - 1 })
      }
    })()
    return () => {
      alive = false
    }
  }, [open, deck, fontsFor, fitKey, coversIn, shape, offered, chosen, opt])
  const unfitStyles = new Set<Style>(noFit?.key === fitKey && noFit.deck === deck ? noFit.styles : [])
  if (unfit.length) unfitStyles.add(style)
  const posts = useMemo(() => postRanges(pages), [pages])
  const opts = useMemo(
    () => (deck ? { deck, shape, style: drawn, pages, corner: s.of, appName: appNameOn(lang), storeLine: storeMark(lang).line, storeUrl: storeMark(lang).url, scanHint: s.scanHint, partOf: s.partOf, opt } : null),
    [deck, shape, drawn, pages, s.of, s.scanHint, s.partOf, lang, opt],
  )
  const key = `${shape}|${drawn}|${size}|${urdu}|${chosen.map((x) => x.id).join(',')}`

  useEffect(() => {
    if (!open || !opts || !pages.length) return
    let alive = true
    void drawCards(opts, PREVIEW).then(async (cs) => {
      if (!alive) return
      const urls = await Promise.all(cs.map(pictureOf))
      if (alive) setPreview({ key, urls, scale: cs.map((c) => c.dataset.scale ?? '1'), single: cs.map((c) => c.dataset.single ?? 'false'), fits: cs.map((c) => c.dataset.fits ?? 'false') })
    })
    return () => {
      alive = false
    }
  }, [open, opts, pages.length, key])

  // Each design's cover, small, for its choice (the set's own cover at the size chosen).
  useEffect(() => {
    if (!open || !deck || fontsFor !== deck) return
    let alive = true
    const base = { deck, shape, corner: s.of, appName: appNameOn(lang), storeLine: storeMark(lang).line, storeUrl: storeMark(lang).url, scanHint: s.scanHint, partOf: s.partOf, opt }
    void Promise.all(STYLES.map((st) => drawCover({ ...base, style: st, pages: pages.length ? pages : undefined }, 0.16))).then(async (cs) => {
      if (!alive) return
      const urls = await Promise.all(cs.map(pictureOf))
      if (alive) setCovers({ deck, shape, urls: Object.fromEntries(STYLES.map((st, k) => [st, urls[k]])) as Record<Style, string> })
    })
    return () => {
      alive = false
    }
  }, [open, deck, fontsFor, shape, pages, s.of, s.scanHint, s.partOf, lang, opt])

  const files = async (signal: AbortSignal) => {
    const blobs = await makeFiles(opts!, { signal, progress: (p) => {
        setMade(p.fraction)
        // The development server only: each stage's time, for the weights' measurement (cards-progress.md).
        if (import.meta.env.DEV) (globalThis as { __cardsMakeMs?: unknown }).__cardsMakeMs = p.ms
      } })
    // As many digits as the set's count needs (no limit, add-on 0072-add162 §2): the files sort in the set's order.
    const w = Math.max(2, String(blobs.length).length)
    return blobs.map((blob, i) => ({ blob, name: `${deck!.fileBase}-${shape}-${drawn}-${String(i + 1).padStart(w, '0')}.png` }))
  }
  const run = async (what: 'save' | 'share') => {
    if (!opts || busy) return
    setBusy(true)
    setMade(0)
    const ctl = new AbortController()
    stop.current = ctl
    try {
      const f = await files(ctl.signal)
      const r = what === 'save' ? await saveImages(f, deck!.title) : await shareImages(f, deck!.title)
      if (r === 'saved') say(s.saved)
      else if (r === 'none' && what === 'share') await saveImages(f, deck!.title)
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') throw e
    } finally {
      stop.current = null
      setBusy(false)
    }
  }

  const move = (id: string, by: number) =>
    setOrder((o) => {
      const i = o.indexOf(id)
      const j = i + by
      if (i < 0 || j < 0 || j >= o.length) return o
      const n = o.slice()
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  const toggle = (id: string) => {
    setKept((k) => {
      const n = new Set(k)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }

  const shown = preview?.key === key ? preview.urls : null
  // «السابق» and «التالي» under the strip (add-on 0072-add54): the card in the middle of the strip is the one shown;
  // the buttons bring the one before or after it to the middle, and the strip still scrolls by the finger.
  const strip = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  // The card a button asked for, while the strip glides to it: the cards it passes on the way are not «shown».
  const asked = useRef<number | null>(null)
  const total = shown ? shown.length : pages.length
  const cur = Math.max(0, Math.min(at, total - 1))
  const nf = new Intl.NumberFormat(numberLocale(lang))
  const pct = new Intl.NumberFormat(numberLocale(lang), { style: 'percent' })
  const onStripScroll = () => {
    const el = strip.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const mid = box.left + box.width / 2
    let best = 0
    let gap = Infinity
    Array.from(el.children).forEach((c, i) => {
      const r = c.getBoundingClientRect()
      const d = Math.abs(r.left + r.width / 2 - mid)
      if (d < gap) [gap, best] = [d, i]
    })
    if (asked.current != null && best !== asked.current) return
    asked.current = null
    setAt(best)
  }
  const turnTo = (i: number) => {
    const to = Math.max(0, Math.min(i, total - 1))
    const c = strip.current?.children[to] as HTMLElement | undefined
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    asked.current = c ? to : null
    c?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', inline: 'center', block: 'nearest' })
    setAt(to)
    // The glide is over by then, or there was none (the last card cannot come to the middle).
    window.setTimeout(() => {
      if (asked.current === to) asked.current = null
    }, 800)
  }
  // The finger takes the strip again: what it shows is what counts.
  const onStripTouch = () => (asked.current = null)
  // The arrows along the designs (right-to-left: the right arrow goes back), Home and End to the first and last.
  const onStyleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = offered.indexOf(picked)
    const n = offered.length
    const back = document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
    const fwd = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const to = e.key === fwd || e.key === 'ArrowDown' ? (i + 1) % n : e.key === back || e.key === 'ArrowUp' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    setStyle(offered[to])
    ;(e.currentTarget.querySelector(`[data-style="${offered[to]}"]`) as HTMLButtonElement | null)?.focus()
  }
  // the chosen design in view in the picker when its covers come (the twenty scroll sideways)
  const stylesRef = useRef<HTMLDivElement>(null)
  const coversShown = covers?.deck === deck && covers?.shape === shape
  useEffect(() => {
    if (!coversShown) return
    const el = stylesRef.current?.querySelector('[aria-checked="true"]') as HTMLElement | null
    const box = stylesRef.current
    if (el && box) box.scrollLeft += el.getBoundingClientRect().left + el.offsetWidth / 2 - (box.getBoundingClientRect().left + box.clientWidth / 2)
  }, [coversShown])
  const turnLabel = (b: string, to: number) => fill(s.navCard, { b, card: fill(s.cardAlt, { i: nf.format(to + 1), n: nf.format(total) }) })
  let body: ReactNode
  if (!setReady(deck, fontsFor))
    body = (
      <p className="small" role="status">
        {s.making}
      </p>
    )
  else
    body = (
      <>
        <div ref={strip} onScroll={onStripScroll} onTouchStart={onStripTouch} onWheel={onStripTouch} className="cd-strip" role="list" data-testid="cards-preview" data-count={pages.length} data-shape={shape} data-style={drawn} data-ready={shown ? 'true' : 'false'}>
          {shown
            ? shown.map((u, i) => (
                <img key={i} role="listitem" className="cd-thumb" src={u} alt={fill(s.cardAlt, { i: i + 1, n: shown.length })} data-shape={shape} data-scale={preview!.scale[i]} data-single={preview!.single[i]} data-fits={preview!.fits[i]} />
              ))
            : pages.map((_, i) => <span key={i} role="listitem" className="cd-thumb is-wait" data-shape={shape} />)}
        </div>
        {total > 1 && (
          <div className="cd-pager" data-testid="cards-pager" data-at={cur}>
            <button type="button" className="cd-turn" onClick={() => turnTo(cur - 1)} disabled={cur === 0} aria-label={cur === 0 ? s.prev : turnLabel(s.prev, cur - 1)} data-testid="cards-prev">
              <Chevron back />
              <span>{s.prev}</span>
            </button>
            {total <= 12 && (
              <span className="cd-dots" aria-hidden="true">
                {Array.from({ length: total }, (_, i) => (
                  <i key={i} className={i === cur ? 'on' : undefined} />
                ))}
              </span>
            )}
            <button type="button" className="cd-turn" onClick={() => turnTo(cur + 1)} disabled={cur === total - 1} aria-label={cur === total - 1 ? s.next : turnLabel(s.next, cur + 1)} data-testid="cards-next">
              <span>{s.next}</span>
              <Chevron />
            </button>
          </div>
        )}
        <p className="cd-count" role="status" data-testid="cards-count">
          {chosen.length ? countLine(lang, pages.length, new Intl.NumberFormat(numberLocale(lang)).format(pages.length)) : s.none}
        </p>
        {/* Over 20 cards a post (add-on 0072-add162 §2): the posts it is made as, each its cover and closing card;
            «احفظ الكل» saves them all. A story is posted card by card: one run. */}
        {posts.length > 1 && (
          <div className="cd-posts" role="note" data-testid="cards-posts" data-count={posts.length}>
            <p>{fill(s.postsNote, { n: nf.format(posts.length) })}</p>
            <ol>
              {posts.map((x) => (
                <li key={x.post} data-testid="cards-post" data-from={x.from} data-to={x.to}>
                  {fill(s.postGroup, { k: nf.format(x.post), a: nf.format(x.from), b: nf.format(x.to) })}
                </li>
              ))}
            </ol>
          </div>
        )}
        {unfit.length > 0 && (
          <p className="cd-warn" role="note" data-testid="cards-style-unfit" data-drawn={drawn}>
            {drawn !== style ? fill(s.styleTooSmall, { name: s[style], other: s[drawn] }) : s.noStyleHolds}
          </p>
        )}
        <fieldset className="cd-sections">
          <legend>{s.sections}</legend>
          <ol>
            {order.map((id, i) => {
              const sec = deck.sections.find((x) => x.id === id)!
              return (
                <li key={id} className="cd-row" data-section={id} data-fits={unfit.includes(id) ? 'false' : 'true'}>
                  <label>
                    <input type="checkbox" checked={kept.has(id)} onChange={() => toggle(id)} />
                    <span>{sec.label}</span>
                  </label>
                  <button type="button" className="cd-move" aria-label={fill(s.moveUp, { name: sec.label })} disabled={i === 0} onClick={() => move(id, -1)}>
                    <Arrow up />
                  </button>
                  <button type="button" className="cd-move" aria-label={fill(s.moveDown, { name: sec.label })} disabled={i === order.length - 1} onClick={() => move(id, 1)}>
                    <Arrow />
                  </button>
                </li>
              )
            })}
          </ol>
        </fieldset>
        <div className="cd-pick">
          <Tabs
            label={s.shape}
            value={shape}
            onChange={setShape}
            options={[
              { value: 'post', label: s.post },
              { value: 'story', label: s.story },
              { value: 'snap', label: s.snap },
              { value: 'square', label: s.square },
            ]}
          />
          {/* «حجم الخط في الكروت» (add-on 0072-add163 §٤): the body 52, 60 or 68 px, never under the least sizes */}
          <div className="cd-opt" data-testid="cards-size">
            <span className="cd-opt-name">{s.fontSize}</span>
            <Tabs
              label={s.fontSize}
              value={size}
              onChange={setSize}
              options={[
                { value: 'normal', label: s.sizeNormal },
                { value: 'large', label: s.sizeLarge },
                { value: 'larger', label: s.sizeLarger },
              ]}
            />
          </div>
          {hasUrdu(deck) && (
            <div className="cd-opt" data-testid="cards-urdu">
              <span className="cd-opt-name">{s.urduFace}</span>
              <Tabs
                label={s.urduFace}
                value={urdu}
                onChange={setUrdu}
                options={[
                  { value: 'naskh', label: s.urduNaskh },
                  { value: 'nastaliq', label: s.urduNastaliq },
                ]}
              />
            </div>
          )}
          {/* The twenty designs (add-on 0072-add163 §٤): a grid of their real covers with this set's text, in two rows
              that scroll sideways, each its name under it. A radio group: one stop in the tab order, the arrows move the
              choice (and the focus) along the designs, and the chosen one is brought into view. */}
          <div ref={stylesRef} className="cd-styles" role="radiogroup" aria-label={s.style} data-testid="cards-styles" data-count={offered.length} data-measured={noFit?.key === fitKey && noFit.deck === deck && noFit.done ? 'true' : 'false'} onKeyDown={onStyleKey}>
            {offered.map((st) => (
              <button key={st} type="button" role="radio" aria-checked={picked === st} tabIndex={picked === st ? 0 : -1} className="cd-style" data-style={st} data-drawn={st === drawn ? 'true' : undefined} data-fits={unfitStyles.has(st) ? 'false' : undefined} aria-label={s[st]} aria-describedby={unfitStyles.has(st) ? `${nofitId}-${st}` : undefined} onClick={() => setStyle(st)}>
                {covers?.deck === deck && covers.shape === shape ? <img src={covers.urls[st]} alt="" data-shape={shape} /> : <span className="cd-style-wait" data-shape={shape} />}
                <span className="cd-style-name">{s[st]}</span>
                {unfitStyles.has(st) && (
                  <span className="cd-style-unfit" id={`${nofitId}-${st}`} data-testid="cards-style-nofit">
                    {s.styleNoFit}
                  </span>
                )}
              </button>
            ))}
          </div>
          {/* The chosen design larger, the card now shown in the strip, before «احفظ الكل» or «شارك». */}
          <figure className="cd-chosen" data-testid="cards-style-preview" data-style={drawn} data-shape={shape}>
            {shown?.[cur] ? <img src={shown[cur]} alt={fill(s.cardAlt, { i: cur + 1, n: shown.length })} data-shape={shape} /> : <span className="cd-chosen-wait" data-shape={shape} />}
            <figcaption>{fill(s.stylePreview, { name: s[drawn] })}</figcaption>
          </figure>
        </div>
        <div className="rd-share-buttons">
          <button type="button" className="rd-primary" onClick={() => void run('save')} disabled={!pages.length || busy} data-testid="cards-save">
            <IcDownload />
            {s.saveAll}
          </button>
          <button type="button" className="rd-secondary" onClick={() => void run('share')} disabled={!pages.length || busy} data-testid="cards-share">
            <IcShare />
            {s.share}
          </button>
        </div>
        {busy && (
          <div className="cd-making" data-testid="cards-making">
            <div className="cd-bar" role="progressbar" aria-label={fill(s.makingFiles, { p: pct.format(made) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(made * 100)}>
              <span className="cd-bar-fill" style={{ transform: `scaleX(${made})` }} />
            </div>
            <span className="rd-status" aria-hidden="true">
              {fill(s.makingFiles, { p: pct.format(made) })}
            </span>
            <button type="button" className="rd-secondary" onClick={() => stop.current?.abort()} data-testid="cards-cancel">
              {s.cancel}
            </button>
          </div>
        )}
        {isNative() && <p className="rd-status">{s.instagram}</p>}
      </>
    )
  return (
    <Sheet open={open} onClose={onClose} title={s.sheetTitle} sub={s.sheetSub}>
      <div className="cd-sheet" data-testid="cards-sheet">
        {body}
      </div>
      {toast}
    </Sheet>
  )
}

/** «السابق»'s arrow points to the reading's start (the right in Arabic), «التالي»'s to its end; mirrored in LTR (cards.css). */
const Chevron = ({ back }: { back?: boolean }) => (
  <svg className="cd-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={back ? 'm9.5 6 6 6-6 6' : 'm14.5 6-6 6 6 6'} />
  </svg>
)

const Arrow = ({ up }: { up?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={up ? 'm6 14.5 6-6 6 6' : 'm6 9.5 6 6 6-6'} />
  </svg>
)
