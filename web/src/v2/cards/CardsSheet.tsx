// «شارك العلم» with «انشرها» under it (add-ons 0072-add30 §1, 0072-add169 §١, 0072-add172 §١): the builder sheet the
// button under a text opens (the button: ./MakeCardsButton.tsx; this sheet, and the fan with it, loaded when first
// opened, through ./LazyCardsSheet.tsx: nothing of it before the first screen). The set's cards in a fan (the board Talal
// approved, relay/w1/0072-review-queue/cards-fan-1.3/fan-mockup.dc.html): the card shown in the middle, the others
// leaning on either side; it turns by itself every 3.4 s, stops while the finger, the pointer or the focus is on it, a
// card is open, the files are made or the cards turn over; the finger drags it to a card; «تقليل الحركة» stills it.
// A tap on a card opens it on the whole screen (add-on 0072-add276, ./CardViewer.tsx: the very file saved, the next and
// the previous by a move across, «احفظ هذا الكرت» and «شارك هذا الكرت», its mark that keeps it in the set or leaves it
// out; what the card holds is read there to a screen reader, with «افتحه في التطبيق»; it was a sheet with those). Then «احفظ الكل» (Photos), «حفظ فيديو» (the fan as a vertical video made on the device, add-on 0072-add169
// §٢: ./video, loaded when pressed) and «شارك» (the system sheet with all the cards at once). «اختر تصميمك»: the twenty designs (add-on 0072-add163
// §٤), each a small fan of three cards in its colours and frame, a word in its face on the middle one, its name and a
// short line under it; choosing one turns the large cards over to it one after another. Before saving, the person keeps
// or leaves out each section and moves it, picks the shape (an Instagram post 3:4, «قصة إنستغرام», «سناب», a square),
// the font size and, for Urdu, its face. Made on the device by code (./model.ts, ./draw.ts): no network, no model.
// No limit to the cards (add-on 0072-add162 §2): over Instagram's 20 a post (a post or a square), the set is made as
// several posts, each with its cover and closing card, listed «المنشور ١ (١–٢٠)»; «احفظ الكل» saves them all; a story
// is one run. No section is left out: a design whose frame cannot hold a chosen section at the least sizes (./legible.ts)
// is shown with that line and not taken; the set is drawn in the first design that holds it.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject, type ReactNode, type RefObject } from 'react'
import { useDrag } from '@use-gesture/react'
import { lockAcross, releaseTo } from '../../paging/drag'
import { withPageFaces } from './page-face'
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { isNative } from '../../native/platform'
import { deviceStorage } from '../../storage/device'
import { saveImages, shareImages } from '../../native/photos'
import { isCurrentPath, navigate } from '../../quran/route'
import { APP_NAME_ON_IMAGE } from '../reading/store-mark'
import { joinOf } from '../daily/arabic-marks'
import { closingLines } from './closing'
import { IcDownload, IcShare } from '../reading/icons'
import { Tabs, useToast } from '../reading/ui'
import { cardKeys, DEFAULT_OPTS, defaultChoice, drawnIn, keepCards, postRanges, setReady, SIZES, STYLES, unfitIn, type Block, type CardOpts, type Deck, type FontSize, type Page, type Shape, type Style, type UrduFace } from './model'
import { cardDrawer, drawCards, drawCover, layoutFor, loadFonts, loadKit, makeFiles, measureFor, toPng, type DrawOpts } from './draw'
import { CardViewer, type FinalCard } from './CardViewer'
import { cardsStrings, countLine, fill, styleName } from './strings'
import { aboutOf, fanStrings } from './strings-fan'
import './cards.css'
import './cards-fan.css'
import { numberLocale } from '../../i18n/digits'

/** The app's name on the cards' foot, per interface language (CLAUDE.md §8: «مسلم», never the letter i), as the share
 *  images write it (../reading/store-mark.ts). */
export const appNameOn = (lang: string) => APP_NAME_ON_IMAGE[lang as keyof typeof APP_NAME_ON_IMAGE] ?? APP_NAME_ON_IMAGE.ar

/** «حفظ فيديو» (add-on 0072-add169 §٢): the fan as a vertical video 1080 × 1920, made on the device (./video/export.ts:
 *  AVAssetWriter in the iOS app, MediaCodec and MediaMuxer in the Android app, MediaRecorder in a browser). */
export const SAVE_VIDEO = true

/** The fan (add-on 0072-add169 §١, the approved board): each card 62 px further and 9° more turned than the one before
 *  it, 14 px lower and 7% smaller; gone past 2.4 cards from the middle. It turns every 3.4 s. */
export const FAN = { step: 62, turn: 9, drop: 14, shrink: 0.07, gone: 2.4, every: 3400, tap: 8 } as const
/** The fan moved by the person (add-on 0072-add253 §1): «التالي», «السابق», the keys and the finger's release settle in
 *  300 ms (Talal's 250–350), transform and opacity only; its own turning keeps the board's 700 ms. The cards drawn are
 *  those within WINDOW of the middle (gone past 2.4: the rest are not in the page). A release carries on by the finger's
 *  speed over FLING ms, as a flicked page does. */
export const FAN_MOTION = { user: 300, auto: 700, window: 3, fling: 180, flick: 0.3, rubber: 0.35 } as const
const EASE = 'cubic-bezier(.2,.8,.2,1)'

/** The fan in the person's hands (add-on 0072-add253 §1.4): a finger on it, or a turn still moving. The sheet's own work
 *  after it opens (each design's «لا يسع» measure, each design's small cover: 0.3–0.75 s apiece on the main thread)
 *  waits for calm(), so no frame of a drag or a turn waits for it. */
const hands = { down: false, until: 0 }
const handsBusy = (ms: number) => {
  hands.until = Math.max(hands.until, performance.now() + ms)
}
const idle = () =>
  new Promise<void>((ok) => {
    const ric = (globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    if (ric) ric(() => ok(), { timeout: 600 })
    else setTimeout(ok, 32)
  })
/** Resolves at an idle moment when no finger is on the fan and no turn is moving. */
async function calm() {
  for (;;) {
    await idle()
    if (!hands.down && performance.now() >= hands.until) return
  }
}
/** The cards turning over to a design chosen (add-on 0072-add169 §١): the new one drawn first, then each card turned
 *  edge-on (rotateY 90°) 70 ms after the one before it, in 420 ms; the pictures changed at 520 ms; turned back by 1150. */
export const FLIP = { stagger: 70, turn: 420, swap: 520, done: 1150 } as const
/** A card's size in the fan by its shape (css px): the board's 214 px wide for the post. */
const FAN_CARD: Record<Shape, { w: number; h: number }> = { post: { w: 214, h: 285 }, story: { w: 176, h: 313 }, snap: { w: 176, h: 313 }, square: { w: 236, h: 236 } }
/** A design's small card in «اختر تصميمك»: 64 css px wide (the board's), drawn at twice that. */
const SWATCH_W = 64
/** The designs' small covers already drawn (add-on 0072-add173): a design's cover of a set, at a shape and the options,
 *  in a language, drawn once while the app is open, so reopening the builder or going back to a shape draws nothing. */
const COVERS = new Map<string, string>()
const coverKey = (d: Deck, st: Style, shape: Shape, o: CardOpts, lang: string) => `${d.fileBase}|${d.title}|${lang}|${shape}|${o.size}|${o.urdu}|${st}`
/** The fan's place among the cards: the shortest way round (the board's), so the cards before the first show beside it,
 *  as the ones after it do; a set of two lies in a row. */
const offOf = (k: number, at: number, n: number) => {
  if (n < 3) return k - at
  let off = (((k - at) % n) + n) % n
  if (off > n / 2) off -= n
  return off
}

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
/** The designs that do not suit the square (decision 72, the review of add-on 0072-add171): their windows, the arch and
 *  the lobed oval at their cover's composition, hold no set there. Still shown and chosen there, with their line «لا يسع
 *  هذه المجموعة» (add-on 0072-add273 §4: every approved design in every size, none taken away); chosen, the set is drawn
 *  in the last resort, with the line that says so. */
const NOT_SQUARE: Style[] = ['zellige', 'iznik', 'iznik2']
/** The designs measured first for their swatch's line: the six whose text cards are their cover's window (decision 72). */
const WINDOWS: Style[] = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2']
/** Whether a set has Urdu text: the toggle «خط الأردو» is shown only then. */
const hasUrdu = (d: Deck) => d.lang === 'ur' || d.sections.some((x) => x.blocks.some((b) => (b.kind === 'ayah' ? b.meaning?.lang === 'ur' : b.lang === 'ur')))
function savedStyle(): Style {
  try {
    const v = deviceStorage.getItem(STYLE_KEY)
    // «السدو», removed (add-on 0072-add202 §2): its readers move to «الروشان», saved as theirs
    if (v === 'sadu') {
      saveStyle('roshan')
      return 'roshan'
    }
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
const stillQuery = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null)
/** «تقليل الحركة» on the device, followed while the sheet is open: no turning, no turning over. */
function useStill(): boolean {
  const [still, setStill] = useState(() => !!stillQuery()?.matches)
  useEffect(() => {
    const q = stillQuery()
    if (!q) return
    const h = () => setStill(q.matches)
    q.addEventListener?.('change', h)
    return () => q.removeEventListener?.('change', h)
  }, [])
  return still
}

/** «افتحه في التطبيق» (add-on 0072-add169 §١): the card's section's own place, else its ayah's in the Mushaf, else the
 *  set's; none: the builder closes. */
export function placeOf(deck: Deck, page: Page | undefined): string | undefined {
  if (page?.kind === 'body') {
    if (page.section.href) return page.section.href
    const at = page.section.blocks.map((b) => (b.kind === 'ayah' ? b.at : undefined)).find(Boolean)
    if (at) return `/quran/${at[0]}/${at[1]}`
  }
  return deck.href
}

type Props = {
  open: boolean
  onClose: () => void
  /** The set, or a promise of it (the whole lesson reads each step's texts first); null: nothing to make. */
  deck: Deck | Promise<Deck | null> | null
}

const PREVIEW = 0.3
/** Each set of cards drawn, a new key: the whole screen draws its cards again (add-on 0072-add276). */
let renders = 0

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

type Preview = { key: string; style: Style; shape: Shape; urls: string[]; scale: string[]; single: string[]; fits: string[] }

export function CardsSheet({ open, onClose, deck: given }: Props) {
  const { lang, t } = useI18n()
  const s = cardsStrings(lang)
  const f = fanStrings(lang)
  const still = useStill()
  const [deck, setDeck] = useState<Deck | null>(null)
  const [order, setOrder] = useState<string[]>([])
  const [kept, setKept] = useState<Set<string>>(new Set())
  // The cards the person unchecked on the whole screen (add-on 0072-add276 §8), by their keys (model.ts cardKeys): left
  // out of «احفظ الكل», «شارك» and the video. None at first: every card in.
  const [out, setOut] = useState<Set<string>>(new Set())
  const [shape, setShape] = useState<Shape>('post')
  const [style, setStyleState] = useState<Style>(savedStyle)
  const setStyle = (v: Style) => {
    setStyleState(v)
    saveStyle(v)
  }
  // A design chosen down in «اختر تصميمك» (add-on 0072-add173): the sheet brings the whole fan back into view under its
  // head, so the cards are seen turning over to it.
  const fanRef = useRef<HTMLDivElement>(null)
  const pickStyle = (v: Style) => {
    setStyle(v)
    const el = fanRef.current
    const body = el?.closest('.sheet-body') as HTMLElement | null
    if (!el || !body) return
    const r = el.getBoundingClientRect()
    const b = body.getBoundingClientRect()
    const by = r.top < b.top ? r.top - b.top : r.bottom > b.bottom ? Math.min(r.bottom - b.bottom, r.top - b.top) : 0
    if (by) body.scrollBy({ top: by, behavior: stillQuery()?.matches ? 'auto' : 'smooth' })
  }
  const [size, setSizeState] = useState<FontSize>(() => saved(SIZE_KEY, SIZES_OF, DEFAULT_OPTS.size))
  const [urdu, setUrduState] = useState<UrduFace>(() => saved(URDU_KEY, URDU_OF, DEFAULT_OPTS.urdu))
  const setSize = (v: FontSize) => (setSizeState(v), keep(SIZE_KEY, v))
  const setUrdu = (v: UrduFace) => (setUrduState(v), keep(URDU_KEY, v))
  const opt = useMemo<CardOpts>(() => ({ size, urdu }), [size, urdu])
  // The chosen design's faces (its kit, ./styles: loaded only now), for this set and these options: no measure before.
  const kitKey = `${style}|${size}|${urdu}`
  const [kitFor, setKitFor] = useState<{ deck: Deck; key: string } | null>(null)
  const [covers, setCovers] = useState<{ deck: Deck; shape: Shape; urls: Partial<Record<Style, string>> } | null>(null)
  const stylesRef = useRef<HTMLDivElement>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  // The making's progress (add-on 0072-add90 §2): the share done, and the way to stop it.
  const [made, setMade] = useState(0)
  const stop = useRef<AbortController | null>(null)
  // «حفظ فيديو» (add-on 0072-add169 §٢): what is being made, the clips made (to share them after), a calm line on failure.
  const [making, setMaking] = useState<'files' | 'video'>('files')
  const [video, setVideo] = useState<{ key: string; files: import('./video/export').VideoFile[]; saved: import('./video/export').VideoSaved } | null>(null)
  const [videoFailed, setVideoFailed] = useState<string | null>(null)
  // No measure before the faces are loaded: a measure in a fallback face lays the cards out wrong.
  const [fontsFor, setFontsFor] = useState<Deck | null>(null)
  const [toast, say] = useToast()

  // The set the sheet opened with, held while it is open (Talal 2 December 18:54, add-on 0072-add273 §4 on the phone):
  // whatever happens to the page under the sheet (its name turned, its data drawn again), the set, its count and its
  // pictures stay those the person opened; the next opening takes the screen's set as it is then.
  const [held, setHeld] = useState<Props['deck']>(null)
  useEffect(() => {
    if (!open) setHeld(null)
    else if (given) setHeld((h) => h ?? given)
  }, [open, given])

  // The set: when it comes, every section in its order, all kept (add-on 0072-add162 §2).
  useEffect(() => {
    if (!open || !held) return
    let alive = true
    setPreview(null)
    void Promise.resolve(held).then(async (g) => {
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
      setOut(new Set())
    })
    return () => {
      alive = false
    }
  }, [open, held])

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
    // the last resort only (add-on 0072-add163 §٤): every design holds the sets the app makes at the comfortable sizes;
    // a text another last resort holds whole is drawn there whole (decision 83, model.ts drawnIn)
    const measure = (st: Style) => measureFor(deck, shape, st, opt)
    // a design that does not suit the square (decision 72): the set in the last resort, every section said
    if (shape === 'square' && NOT_SQUARE.includes(style)) return { drawn: drawnIn(chosen, FALLBACK[0], FALLBACK, measure).drawn, unfit: chosen.map((x) => x.id) }
    return drawnIn(chosen, style, FALLBACK, measure)
  }, [deck, fontsFor, kitReady, shape, style, opt, chosen])
  const pages = useMemo(() => (deck && fontsFor === deck && kitReady && chosen.length ? layoutFor(deck, shape, chosen, drawn, opt) : []), [deck, fontsFor, kitReady, shape, chosen, drawn, opt])
  // Every approved design at every shape (add-on 0072-add273 §4; the square left out «زليج» and the two «إزنيق», decision
  // 72): one that does not suit this shape is shown with its line, and chosen, the set is drawn in the last resort with
  // the line that says so.
  const offered = STYLES
  const picked = offered.includes(style) ? style : drawn
  // The designs whose frame does not hold this set at this shape and size (decision 72): said on each one's swatch
  // before it is chosen («لا يسع هذه المجموعة»), measured after the fan's own cards, one design at a time (its faces loaded
  // first: no measure before them), the six window designs first; the chosen one's own as the builder measured it.
  const fitKey = deck && chosen.length ? `${shape}|${size}|${urdu}|${chosen.map((x) => x.id).join(',')}` : ''
  const [noFit, setNoFit] = useState<{ key: string; deck: Deck; styles: Style[]; done: boolean } | null>(null)
  const nofitId = useId()
  const coversFor = covers?.deck === deck && covers?.shape === shape ? covers.urls : null
  // measured once the fan's own cards are drawn (they come first)
  const previewIn = !!preview && preview.key === `${shape}|${drawn}|${size}|${urdu}|${chosen.map((x) => x.id).join(',')}`
  useEffect(() => {
    if (!open || !deck || fontsFor !== deck || !fitKey || !previewIn) return
    let alive = true
    const out: Style[] = []
    const todo = [...WINDOWS, ...offered.filter((st) => !WINDOWS.includes(st))].filter((st) => !(shape === 'square' && NOT_SQUARE.includes(st)))
    void (async () => {
      for (const [k, st] of todo.entries()) {
        // one design, then one section, at a time, each when the fan is calm (add-on 0072-add253 §1.4: measured at once,
        // 0.3–0.75 s a design held the main thread for seconds after the sheet opened, and the fan stuck and jumped)
        await calm()
        if (!alive) return
        await loadKit(st, deck, opt)
        let short = false
        for (const sec of chosen) {
          await calm()
          if (!alive) return
          if (unfitIn([sec], measureFor(deck, shape, st, opt), true).length) {
            short = true
            break
          }
        }
        if (!alive) return
        if (short) out.push(st)
        setNoFit({ key: fitKey, deck, styles: out.slice(), done: k === todo.length - 1 })
      }
    })()
    return () => {
      alive = false
    }
  }, [open, deck, fontsFor, fitKey, previewIn, shape, offered, chosen, opt])
  const unfitStyles = new Set<Style>(noFit?.key === fitKey && noFit.deck === deck ? noFit.styles : [])
  if (unfit.length) unfitStyles.add(style)
  if (shape === 'square') for (const st of NOT_SQUARE) unfitStyles.add(st)
  // The set as saved and shared: the cards the person left out taken away, each card numbered again among the rest
  // (model.ts keepCards); the very same pages when none is left out. The fan shows every card, as before.
  const keys = useMemo(() => cardKeys(pages), [pages])
  const keptCard = (i: number) => !out.has(keys[i])
  const final = useMemo(() => keepCards(pages, (i) => !out.has(keys[i])), [pages, keys, out])
  // each card's place in the set saved, -1 when left out
  const finalAt = useMemo(() => {
    let j = 0
    return keys.map((k) => (out.has(k) ? -1 : j++))
  }, [keys, out])
  const posts = useMemo(() => postRanges(final), [final])
  // the video's clips: 20 cards of 3 s to a clip of 60 s at most (./video/timeline.ts clipRanges, its unit test holds
  // this count; not imported, so the video's code stays in its own chunk, loaded when the button is pressed)
  const clips = Math.ceil(final.length / 20)
  const opts = useMemo(
    () => (deck ? { deck, shape, style: drawn, pages, corner: s.of, appName: appNameOn(lang), ...closingLines(lang), partOf: s.partOf, opt } : null),
    [deck, shape, drawn, pages, s.of, f.scanHint, s.partOf, lang, opt],
  )
  // what «احفظ الكل», «شارك» and «حفظ فيديو» make, and the whole screen shows: the kept cards
  const finalOpts = useMemo(() => (opts && final !== pages ? { ...opts, pages: final } : opts), [opts, final, pages])
  const key = `${shape}|${drawn}|${size}|${urdu}|${chosen.map((x) => x.id).join(',')}`
  const outKey = keys.filter((k) => out.has(k)).join(',')

  useEffect(() => {
    if (!open || !opts || !pages.length) return
    let alive = true
    void drawCards(opts, PREVIEW).then(async (cs) => {
      if (!alive) return
      const urls = await Promise.all(cs.map(pictureOf))
      if (alive) setPreview({ key, style: opts.style, shape: opts.shape, urls, scale: cs.map((c) => c.dataset.scale ?? '1'), single: cs.map((c) => c.dataset.single ?? 'false'), fits: cs.map((c) => c.dataset.fits ?? 'false') })
    })
    return () => {
      alive = false
    }
  }, [open, opts, pages.length, key])

  // The cards shown in the fan: the preview as it comes; when the design changes, the new cards drawn first, then the
  // cards turned over to them one after another (add-on 0072-add169 §١), at once under «تقليل الحركة».
  const [shownPv, setShownPv] = useState<Preview | null>(null)
  const shownRef = useRef<Preview | null>(null)
  const [flip, setFlip] = useState<0 | 1 | 2>(0)
  useEffect(() => {
    if (!preview || preview.key !== key || shownRef.current?.key === preview.key) return
    const was = shownRef.current
    const show = () => {
      shownRef.current = preview
      setShownPv(preview)
    }
    if (still || !was || was.style === preview.style || was.shape !== preview.shape) {
      show()
      return
    }
    setFlip(1)
    const t1 = window.setTimeout(() => {
      show()
      setFlip(2)
    }, FLIP.swap)
    const t2 = window.setTimeout(() => setFlip(0), FLIP.done)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      setFlip(0)
    }
  }, [preview, key, still])

  // Each design's small fan in «اختر تصميمك» (add-on 0072-add173): its own cover of this set (drawCover: the set's
  // text, the name of Allah in its shamsa or the ayah's place, in the design's frame and faces), small, the same picture
  // on its three cards. Drawn when the strip comes near the screen, after the fan's cards, one design after another,
  // and kept (COVERS) while the app is open.
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = stylesRef.current
    if (!open || near || !el) return
    if (typeof IntersectionObserver !== 'function') return setNear(true)
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '400px 0px' })
    io.observe(el)
    return () => io.disconnect()
  })
  useEffect(() => {
    if (!open || !near || !deck || fontsFor !== deck || !previewIn) return
    let alive = true
    void (async () => {
      const urls: Partial<Record<Style, string>> = {}
      const sc = (SWATCH_W * 2) / SIZES[shape].w
      const base = { deck, shape, corner: s.of, appName: appNameOn(lang), ...closingLines(lang), partOf: s.partOf, opt }
      for (const st of STYLES) {
        const k = coverKey(deck, st, shape, opt, lang)
        let u = COVERS.get(k)
        if (!u) {
          await calm()
          if (!alive) return
          u = await pictureOf(await drawCover({ ...base, style: st }, sc))
          COVERS.set(k, u)
        }
        if (!alive) return
        urls[st] = u
        setCovers({ deck, shape, urls: { ...urls } })
      }
    })()
    return () => {
      alive = false
    }
  }, [open, near, deck, fontsFor, previewIn, shape, lang, opt, s.of, s.partOf, f.scanHint])

  const files = async (signal: AbortSignal) => {
    const blobs = await makeFiles(finalOpts!, { signal, progress: (p) => {
        setMade(p.fraction)
        // The development server only: each stage's time, for the weights' measurement (cards-progress.md).
        if (import.meta.env.DEV) (globalThis as { __cardsMakeMs?: unknown }).__cardsMakeMs = p.ms
      } })
    // As many digits as the set's count needs (no limit, add-on 0072-add162 §2): the files sort in the set's order.
    const w = Math.max(2, String(blobs.length).length)
    return blobs.map((blob, i) => ({ blob, name: `${deck!.fileBase}-${shape}-${drawn}-${String(i + 1).padStart(w, '0')}.png` }))
  }
  const run = async (what: 'save' | 'share') => {
    if (!finalOpts || !final.length || busy) return
    setBusy(true)
    setMaking('files')
    setMade(0)
    const ctl = new AbortController()
    stop.current = ctl
    try {
      const fl = await files(ctl.signal)
      const r = what === 'save' ? await saveImages(fl, deck!.title) : await shareImages(fl, deck!.title)
      if (r === 'saved') say(s.saved)
      else if (r === 'none' && what === 'share') await saveImages(fl, deck!.title)
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') throw e
    } finally {
      stop.current = null
      setBusy(false)
    }
  }

  // «حفظ فيديو»: the fan as clips of 60 s at most, saved to Photos (a download in a browser); then «شارك» passes the files.
  const runVideo = async () => {
    if (!finalOpts || !final.length || busy) return
    setBusy(true)
    setMaking('video')
    setMade(0)
    setVideo(null)
    setVideoFailed(null)
    const ctl = new AbortController()
    stop.current = ctl
    try {
      const v = await import('./video/export')
      const made = await v.makeVideos({ o: finalOpts, still, side: side as 1 | -1, fan: FAN, css: FAN_CARD[shape], base: `${deck!.fileBase}-${shape}-${drawn}-video`, signal: ctl.signal, progress: setMade })
      const saved = await v.saveVideos(made)
      setVideo({ key: `${key}|${outKey}`, files: made, saved })
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setVideoFailed(`${key}|${outKey}`)
    } finally {
      stop.current = null
      setBusy(false)
    }
  }
  const shareVideo = async () => {
    if (!video || busy) return
    const v = await import('./video/export')
    await v.shareVideos(video.files, deck!.title)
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

  const ready = shownPv?.key === key
  // The fan shows the cards it has (the last design's while the new one is drawn and turned over to).
  const shown = shownPv && shownPv.shape === shape && shownPv.urls.length === pages.length ? shownPv : ready ? shownPv : null
  const total = shown ? shown.urls.length : pages.length
  const [at, setAt] = useState(0)
  const cur = Math.max(0, Math.min(at, total - 1))
  const nf = new Intl.NumberFormat(numberLocale(lang))
  const pct = new Intl.NumberFormat(numberLocale(lang), { style: 'percent' })
  const side = document.documentElement.dir === 'rtl' ? -1 : 1
  // «السابق» and «التالي» under the fan (add-on 0072-add54), with no wrapping; the arrows on the fan the same.
  const turnTo = (i: number) => setAt(Math.max(0, Math.min(i, total - 1)))
  // The fan opens on the set's first text card (add-on 0072-add173, as the approved board: the ayah or the hadith in
  // front, the cover beside it), once for each set; the person's own turning after that is kept.
  const openedOn = useRef<Deck | null>(null)
  useEffect(() => {
    if (!open) openedOn.current = null
    else if (deck && pages.length && openedOn.current !== deck) {
      openedOn.current = deck
      setAt(Math.max(0, pages.findIndex((p) => p.kind === 'body')))
    }
  }, [open, deck, pages])

  // The finger's drag lives in <FanStage> (add-on 0072-add253 §1): only whether a drag is on comes back here, to still
  // the turning by itself.
  const [dragging, setDragging] = useState(false)
  // what moved the fan last: the person (the buttons, the keys, the finger: 300 ms) or its own turning (the board's 700 ms)
  const by = useRef<'user' | 'auto'>('auto')
  const turnBy = (i: number) => {
    by.current = 'user'
    turnTo(i)
  }

  // The card opened (its sheet), and what stills the fan.
  const [card, setCard] = useState<number | null>(null)
  const [hover, setHover] = useState(false)
  const [focusIn, setFocusIn] = useState(false)
  const paused = hover || focusIn || dragging || card != null || busy || flip !== 0
  useEffect(() => {
    if (!open || still || !ready || total < 2 || paused) return
    const t = window.setTimeout(() => {
      by.current = 'auto'
      setAt((a) => (a + 1) % total)
    }, FAN.every)
    return () => window.clearTimeout(t)
  }, [open, still, ready, total, paused, cur])

  const onFanKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const back = side < 0 ? 'ArrowRight' : 'ArrowLeft'
    const fwd = side < 0 ? 'ArrowLeft' : 'ArrowRight'
    const to = e.key === fwd ? cur + 1 : e.key === back ? cur - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? total - 1 : null
    if (to == null) return
    e.preventDefault()
    turnBy(to)
    window.requestAnimationFrame(() => (e.currentTarget?.querySelector(`[data-card="${Math.max(0, Math.min(to, total - 1))}"]`) as HTMLElement | null)?.focus())
  }

  // The arrows along the designs (right-to-left: the right arrow goes back), Home and End to the first and last.
  const onStyleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = offered.indexOf(picked)
    const n = offered.length
    const back = document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
    const fwd = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const to = e.key === fwd || e.key === 'ArrowDown' ? (i + 1) % n : e.key === back || e.key === 'ArrowUp' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1
    if (to < 0) return
    e.preventDefault()
    pickStyle(offered[to])
    const b = e.currentTarget.querySelector(`[data-style="${offered[to]}"]`) as HTMLButtonElement | null
    b?.focus({ preventScroll: true })
    // along the strip only: the sheet itself stays on the fan
    const box = e.currentTarget
    if (b) box.scrollLeft += b.getBoundingClientRect().left + b.offsetWidth / 2 - (box.getBoundingClientRect().left + box.clientWidth / 2)
  }
  // the chosen design in view in the strip when it is first shown (the twenty scroll sideways)
  const coversIn = !!coversFor
  useEffect(() => {
    if (!coversIn) return
    const el = stylesRef.current?.querySelector('[aria-checked="true"]') as HTMLElement | null
    const box = stylesRef.current
    if (el && box) box.scrollLeft += el.getBoundingClientRect().left + el.offsetWidth / 2 - (box.getBoundingClientRect().left + box.clientWidth / 2)
  }, [coversIn])
  const turnLabel = (b: string, to: number) => fill(s.navCard, { b, card: fill(s.cardAlt, { i: nf.format(to + 1), n: nf.format(total) }) })

  const page = card != null ? pages[card] : undefined
  // MARK: the card on the whole screen (add-on 0072-add276)
  const [origin, setOrigin] = useState<DOMRect | null>(null)
  // A card as it is saved: drawn at its full size by the drawing «احفظ الكل» uses (draw.ts cardDrawer is makeFiles'
  // drawPage at scale 1, same faces and pictures), in the set saved (its number among the kept cards), made the PNG that
  // is saved and shared; a card left out, in the whole set, as the fan shows it.
  const drawers = useRef(new WeakMap<DrawOpts, Promise<(i: number) => HTMLCanvasElement>>())
  const imageOf = async (i: number): Promise<FinalCard> => {
    const j = finalAt[i] ?? -1
    const o = (j >= 0 ? finalOpts : opts) as DrawOpts
    const n = j >= 0 ? final.length : pages.length
    let d = drawers.current.get(o)
    if (!d) drawers.current.set(o, (d = cardDrawer(o, 1)))
    const canvas = (await d)(j >= 0 ? j : i)
    const blob = await toPng(canvas)
    canvas.width = canvas.height = 0
    const url = await new Promise<string>((ok, no) => {
      const r = new FileReader()
      r.onload = () => ok(String(r.result))
      r.onerror = () => no(r.error)
      r.readAsDataURL(blob)
    })
    // the name «احفظ الكل» gives the same card (as many digits as the set's count needs)
    return { url, blob, name: `${deck!.fileBase}-${shape}-${drawn}-${String((j >= 0 ? j : i) + 1).padStart(Math.max(2, String(n).length), '0')}.png` }
  }
  const renderKey = useMemo(() => String(++renders), [opts, finalOpts])
  // its own short line: the sheet's toast lies under the whole screen
  const [vStatus, setVStatus] = useState<string | null>(null)
  useEffect(() => {
    if (!vStatus) return
    const h = window.setTimeout(() => setVStatus(null), 1800)
    return () => window.clearTimeout(h)
  }, [vStatus])
  const saveOne = async (c: FinalCard) => {
    const r = await saveImages([{ blob: c.blob, name: c.name }], deck!.title)
    if (r === 'saved') setVStatus(f.savedOne)
  }
  const shareOne = async (c: FinalCard) => {
    const r = await shareImages([{ blob: c.blob, name: c.name }], deck!.title)
    if (r === 'none') await saveImages([{ blob: c.blob, name: c.name }], deck!.title)
  }
  const place = deck ? placeOf(deck, page) : undefined
  const openInApp = () => {
    setCard(null)
    onClose()
    if (place && !isCurrentPath(place)) navigate(place)
  }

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
        <div
          className="cd-fan-wrap"
          // the keyboard's focus stills it (a tap's focus, and the focus a closed card sheet gives back, do not)
          onFocus={(e) => setFocusIn(e.target.matches(':focus-visible'))}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusIn(false)
          }}
        >
          <FanStage
            fanRef={fanRef}
            label={s.sheetTitle}
            count={pages.length}
            shape={shape}
            drawn={drawn}
            ready={ready}
            flip={flip}
            cur={cur}
            total={total}
            turning={!still && ready && total > 1 && !paused}
            still={still}
            side={side}
            by={by}
            urls={shown ? shown.urls : null}
            meta={shown}
            out={keys.map((k) => out.has(k))}
            alt={(k) => fill(s.cardAlt, { i: nf.format(k + 1), n: nf.format(total) })}
            onDragging={setDragging}
            onTurn={turnBy}
            onOpen={(k) => {
              // the whole screen grows from the card where it lies now (add-on 0072-add276 §1)
              setOrigin(fanRef.current?.querySelector(`[data-card="${k}"]`)?.getBoundingClientRect() ?? null)
              setAt(k)
              setCard(k)
            }}
            onHover={setHover}
            onKeyDown={onFanKey}
          />
          {total > 1 && (
            <div className="cd-pager" data-testid="cards-pager" data-at={cur}>
              <button type="button" className="cd-turn" onClick={() => turnBy(cur - 1)} disabled={cur === 0} aria-label={cur === 0 ? s.prev : turnLabel(s.prev, cur - 1)} data-testid="cards-prev">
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
              <button type="button" className="cd-turn" onClick={() => turnBy(cur + 1)} disabled={cur === total - 1} aria-label={cur === total - 1 ? s.next : turnLabel(s.next, cur + 1)} data-testid="cards-next">
                <span>{s.next}</span>
                <Chevron />
              </button>
            </div>
          )}
        </div>
        <p className="cd-count" role="status" data-testid="cards-count">
          {/* never «٠ كرت» while the chosen design's faces load (add-on 0072-add273 §4): «تُصنع الكروت…» until laid out */}
          {/* the cards left out on the whole screen are not counted (add-on 0072-add276 §8) */}
          {!chosen.length ? s.none : !pages.length ? s.making : final.length ? countLine(lang, final.length, nf.format(final.length)) : s.none}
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
            {drawn !== style ? fill(s.styleTooSmall, { name: styleName(s, style, lang), other: styleName(s, drawn, lang) }) : s.noStyleHolds}
          </p>
        )}
        {/* one row under the fan, as the approved board (decision 103): «احفظ الكل»، «حفظ فيديو»، «شارك» the filled one */}
        <div className="rd-share-buttons cd-buttons">
          <button type="button" className="rd-secondary" onClick={() => void run('save')} disabled={!final.length || busy} data-testid="cards-save">
            <IcDownload />
            {s.saveAll}
          </button>
          {SAVE_VIDEO && (
            <button type="button" className="rd-secondary" onClick={() => void runVideo()} disabled={!final.length || busy} data-testid="cards-video">
              <IcVideo />
              {f.saveVideo}
            </button>
          )}
          <button type="button" className="rd-primary" onClick={() => void run('share')} disabled={!final.length || busy} data-testid="cards-share">
            <IcShare />
            {s.share}
          </button>
        </div>
        {busy && (
          <div className="cd-making" data-testid="cards-making">
            <div className="cd-bar" role="progressbar" aria-label={fill(making === 'video' ? f.makingVideo : s.makingFiles, { p: pct.format(made) })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(made * 100)}>
              <span className="cd-bar-fill" style={{ transform: `scaleX(${made})` }} />
            </div>
            <span className="rd-status" aria-hidden="true">
              {fill(making === 'video' ? f.makingVideo : s.makingFiles, { p: pct.format(made) })}
            </span>
            <button type="button" className="rd-secondary" onClick={() => stop.current?.abort()} data-testid="cards-cancel">
              {s.cancel}
            </button>
          </div>
        )}
        {SAVE_VIDEO && clips > 1 && (
          <p className="rd-status" data-testid="cards-video-clips" data-count={clips}>
            {f.videoClips}
          </p>
        )}
        {video?.key === `${key}|${outKey}` && !busy && (
          <div className="cd-video-done" data-testid="cards-video-done" data-saved={video.saved} data-count={video.files.length} data-type={video.files[0]?.type}>
            {(video.saved === 'saved' || video.saved === 'downloaded') && <p className="rd-status" role="status">{video.saved === 'saved' ? f.videoSaved : f.videoDownloaded}</p>}
            <button type="button" className="rd-secondary" onClick={() => void shareVideo()} data-testid="cards-video-share">
              <IcShare />
              {s.share}
            </button>
          </div>
        )}
        {videoFailed === `${key}|${outKey}` && !busy && (
          <p className="rd-status" role="status" data-testid="cards-video-failed">
            {f.videoFailed}
          </p>
        )}
        {isNative() && <p className="rd-status">{s.instagram}</p>}
        <div className="cd-pick">
          {/* «اختر تصميمك» (add-on 0072-add169 §١): the twenty designs (add-on 0072-add163 §٤) in one row that scrolls
              sideways, each a small fan of three of its cards, a word in its face on the middle one, its name and its
              line under it. A radio group: one stop in the tab order, the arrows move the choice (and the focus) along
              the designs, and the chosen one is brought into view. */}
          <h3 className="cd-pick-title" id={`${nofitId}-title`}>
            {f.chooseDesign}
          </h3>
          <div ref={stylesRef} className="cd-styles" role="radiogroup" aria-labelledby={`${nofitId}-title`} data-testid="cards-styles" data-count={offered.length} data-measured={noFit?.key === fitKey && noFit.deck === deck && noFit.done ? 'true' : 'false'} onKeyDown={onStyleKey}>
            {offered.map((st) => (
              <button key={st} type="button" role="radio" aria-checked={picked === st} tabIndex={picked === st ? 0 : -1} className="cd-style" data-style={st} data-drawn={st === drawn ? 'true' : undefined} data-fits={unfitStyles.has(st) ? 'false' : undefined} aria-label={styleName(s, st, lang)} aria-describedby={unfitStyles.has(st) ? `${nofitId}-${st}` : undefined} onClick={() => pickStyle(st)}>
                <span className="cd-minifan" data-shape={shape} aria-hidden="true">
                  {coversFor?.[st] ? (
                    <>
                      <span className="cd-mini is-a" style={{ backgroundImage: `url("${coversFor[st]}")` }} />
                      <span className="cd-mini is-b" style={{ backgroundImage: `url("${coversFor[st]}")` }} />
                      <img className="cd-mini is-mid" src={coversFor[st]} alt="" data-shape={shape} data-kind="cover" />
                    </>
                  ) : (
                    <span className="cd-mini is-mid cd-style-wait" />
                  )}
                </span>
                <span className="cd-style-name">{styleName(s, st, lang)}</span>
                <span className="cd-style-about">{aboutOf(f, st)}</span>
                {unfitStyles.has(st) && (
                  <span className="cd-style-unfit" id={`${nofitId}-${st}`} data-testid="cards-style-nofit">
                    {s.styleNoFit}
                  </span>
                )}
              </button>
            ))}
          </div>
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
        </div>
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
      </>
    )
  return (
    <Sheet open={open} onClose={onClose} title={s.sheetTitle} sub={s.sheetSub}>
      <div className="cd-sheet" data-testid="cards-sheet">
        {body}
      </div>
      {toast}
      {/* The card opened on the whole screen (add-on 0072-add276; it was a sheet with its text and two buttons, add-on
          0072-add169 §١): its own <dialog> in <body>, over this one; the fan waits under it, turned to the card shown. */}
      <CardViewer
        at={card != null && deck && total ? card : null}
        total={total}
        size={SIZES[shape]}
        side={side}
        still={still}
        previews={shown ? shown.urls : null}
        kept={keptCard}
        image={imageOf}
        renderKey={renderKey}
        origin={origin}
        backTo={() => fanRef.current?.querySelector('.cd-card.is-on')?.getBoundingClientRect() ?? null}
        labels={{
          counter: (i) => fill(s.of, { i: nf.format(i + 1), n: nf.format(total) }),
          spoken: (i) => fill(s.cardAlt, { i: nf.format(i + 1), n: nf.format(total) }),
          close: t.close,
          prev: s.prev,
          next: s.next,
          save: f.saveThis,
          share: f.shareThis,
          inSet: f.inSet,
          openInApp: f.openInApp,
        }}
        status={vStatus}
        busy={busy}
        text={
          page && deck ? (
            <>
              <p>{titleOf(page, deck)}</p>
              <CardText page={page} deck={deck} appName={appNameOn(lang)} scanHint={f.scanHint} />
            </>
          ) : null
        }
        onAt={(i) => {
          by.current = 'user'
          setAt(i)
          setCard(i)
        }}
        onClose={() => setCard(null)}
        onToggle={(i) =>
          setOut((o) => {
            const n = new Set(o)
            if (n.has(keys[i])) n.delete(keys[i])
            else n.add(keys[i])
            return n
          })
        }
        onSave={saveOne}
        onShare={shareOne}
        onOpenInApp={place ? openInApp : null}
      />
    </Sheet>
  )
}

/** The card sheet's title: its section's heading, the set's title on the cover, the app's name on the closing card. */
const titleOf = (p: Page, d: Deck) => (p.kind === 'body' ? p.section.heading : p.kind === 'cover' ? d.title : appNameOn(d.lang))

/** What a card holds, as the card writes it: each text of it (the ayah in the Complex's Hafs face, add-on 0072-add162),
 *  then its source; the cover's kicker and title; the closing card's name and hint. Nothing written here that is not
 *  the set's own text. */
function CardText({ page, deck, appName, scanHint }: { page: Page; deck: Deck; appName: string; scanHint: string }) {
  if (page.kind === 'cover')
    return (
      <div className="cd-card-text">
        {deck.kicker && <p className="cd-card-kicker">{deck.kicker}</p>}
        <p className="cd-card-title" dir="auto">
          {deck.title}
        </p>
      </div>
    )
  if (page.kind === 'closing')
    return (
      <div className="cd-card-text">
        <p className="cd-card-title">{appName}</p>
        <p className="cd-card-source">{scanHint}</p>
      </div>
    )
  return (
    <div className="cd-card-text">
      {page.pieces.map((pc, k) => (
        <PieceText key={k} block={pc.block} text={pc.text} last={pc.last} />
      ))}
    </div>
  )
}

function PieceText({ block: b, text, last }: { block: Block; text: string; last: boolean }) {
  if (b.kind === 'ayah')
    return (
      <figure className="cd-card-piece">
        <p className="cd-card-ayah" lang="ar" dir="rtl">
          {text}
        </p>
        {last && b.meaning?.text && (
          <p className="cd-card-meaning" lang={b.meaning.lang} dir="auto">
            {b.meaning.text}
          </p>
        )}
        <figcaption className="cd-card-source" dir="auto">
          {joinOf(b.ref, b.source)}
        </figcaption>
      </figure>
    )
  if (b.kind === 'quote')
    return (
      <figure className="cd-card-piece">
        {b.context && (
          <p className="cd-card-context" dir={b.dir}>
            {b.context}
          </p>
        )}
        <p className="cd-card-quote" lang={b.lang} dir={b.dir}>
          {text}
        </p>
        {last && (
          <figcaption className="cd-card-source" dir="auto">
            {joinOf(b.by, ...b.source.split('\n'))}
          </figcaption>
        )}
      </figure>
    )
  return (
    <figure className="cd-card-piece">
      <p className="cd-card-quote" lang={b.lang} dir={b.dir}>
        {text}
      </p>
      {last && b.note && (
        <figcaption className="cd-card-source" dir="auto">
          {b.note}
        </figcaption>
      )}
    </figure>
  )
}

/** «حفظ فيديو»'s icon: a frame with the play mark (the board's). */
const IcVideo = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M10 9l5 3-5 3z" />
  </svg>
)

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

type FanProps = {
  fanRef: RefObject<HTMLDivElement | null>
  label: string
  count: number
  shape: Shape
  drawn: Style
  ready: boolean
  flip: 0 | 1 | 2
  cur: number
  total: number
  turning: boolean
  still: boolean
  side: number
  by: MutableRefObject<'user' | 'auto'>
  urls: string[] | null
  meta: Preview | null
  /** the cards left out of the set on the whole screen (add-on 0072-add276 §8): dimmed in the fan, nothing else */
  out: boolean[]
  alt: (k: number) => string
  onDragging: (on: boolean) => void
  onTurn: (k: number) => void
  onOpen: (k: number) => void
  onHover: (on: boolean) => void
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void
}

/** A card's place in the fan at the fan's position `p` (a card's index, fractional while the finger drags). */
function placeOf_(k: number, p: number, n: number, side: number, flip: 0 | 1 | 2) {
  const off = offOf(k, p, n)
  const a = Math.abs(off)
  let tf = `translateX(${(side * off * FAN.step).toFixed(1)}px) translateY(${(a * FAN.drop).toFixed(1)}px) rotate(${(side * off * FAN.turn).toFixed(2)}deg) scale(${(1 - a * FAN.shrink).toFixed(3)})`
  if (flip === 1) tf += ' rotateY(90deg)'
  return { tf, a, off }
}

/** The fan itself (add-on 0072-add169 §١, the approved board; its gestures rebuilt by add-on 0072-add253 §1):
 *  - the finger: @use-gesture/react's drag on the x axis (MIT); the cards follow it 1:1 (a card's step, 62 px, for 62 px
 *    of the finger), written straight to the cards' transforms in the frame, with no React render while it moves; let go,
 *    they settle on the nearest card after the finger's speed carries them on;
 *  - a move first across takes the touch: the sheet under it no longer scrolls up and down at the same time (the jump in
 *    Talal's recording of 26 November, 0.80 s); a move first down is the sheet's scroll, as before;
 *  - only the cards within FAN_MOTION.window of the middle are in the page (7 of 71), so a turn moves 5 visible cards;
 *  - the card coming to the front comes over the others half-way, not at the first frame (z-index with the move), and
 *    the front card's shadow fades across with it.
 *  «تقليل الحركة»: every change at once. */
function FanStage(props: FanProps) {
  const { fanRef, cur, total, side, still, flip, shape, by, urls, meta } = props
  const size = FAN_CARD[shape]
  const cards = useRef(new Map<number, HTMLButtonElement>())
  // the position the cards are drawn around: the card in front, or where the finger has them
  const [win, setWin] = useState(cur)
  const winRef = useRef(cur)
  const pos = useRef(cur)
  const drag = useRef<{ from: number; on: boolean; moved: boolean }>({ from: cur, on: false, moved: false })
  const frame = useRef(0)
  const latest = useRef(props)
  latest.current = props

  const place = (p: number, mode: 'drag' | 'user' | 'auto') => {
    if (mode !== 'drag' && !still) handsBusy((latest.current.flip ? FLIP.done : mode === 'user' ? FAN_MOTION.user : FAN_MOTION.auto) + 100)
    const n = latest.current.total
    const fl = latest.current.flip
    for (const [k, el] of cards.current) {
      const { tf, a, off } = placeOf_(k, p, n, side, fl)
      let tr = 'none'
      if (!still && mode !== 'drag') {
        if (fl) tr = `transform ${FLIP.turn}ms cubic-bezier(.4,0,.2,1) ${Math.round(Math.abs(offOf(k, Math.round(p), n)) * FLIP.stagger)}ms`
        else {
          const ms = mode === 'user' ? FAN_MOTION.user : FAN_MOTION.auto
          const fade = mode === 'user' ? FAN_MOTION.user : 600
          tr = `transform ${ms}ms ${EASE}, opacity ${fade}ms ease, z-index ${ms}ms steps(2, jump-none)`
        }
      }
      el.style.transition = tr
      el.style.transform = tf
      el.style.opacity = a > FAN.gone ? '0' : '1'
      el.style.zIndex = String(10 - Math.round(a))
      el.dataset.off = off.toFixed(3)
    }
  }

  // the cards drawn: those near the middle, the shortest way round
  const near: number[] = []
  if (total > 0)
    for (let k = 0; k < total; k++) if (Math.abs(offOf(k, win, total)) <= FAN_MOTION.window) near.push(k)

  // the front card changed (the buttons, the keys, its own turning, a release): drawn around it, then moved to it
  useEffect(() => {
    if (drag.current.on) return
    winRef.current = cur
    setWin(cur)
  }, [cur])
  useLayoutEffect(() => {
    if (drag.current.on) return
    pos.current = cur
    place(cur, by.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, win, total, flip, still, shape, urls])

  const settle = (to: number) => {
    hands.down = false
    handsBusy(FAN_MOTION.user + 200)
    drag.current.on = false
    // the click a release over a card gives is no tap; cleared after it
    window.setTimeout(() => (drag.current.moved = false), 0)
    by.current = 'user'
    pos.current = to
    if (to === latest.current.cur) place(to, 'user')
    else latest.current.onTurn(to)
    latest.current.onDragging(false)
  }

  const bind = useDrag(
    ({ first, last, xy: [x], initial: [x0], velocity: [vx], direction: [dx], tap, canceled }) => {
      // the finger's own distance (use-gesture's `movement` starts after the tap's 8 px: the cards would lag behind it)
      const mx = x - x0
      const n = latest.current.total
      if (n < 2) return
      if (first) {
        hands.down = true
        drag.current = { from: latest.current.cur, on: true, moved: false }
        latest.current.onDragging(true)
      }
      if (!drag.current.on) return
      if (tap) {
        hands.down = false
        drag.current.on = false
        latest.current.onDragging(false)
        return
      }
      drag.current.moved = true
      // 1:1 with the finger, and a little give past the first and the last card
      let p = drag.current.from - (side * mx) / FAN.step
      if (p < 0) p = -Math.min(0.6, -p * FAN_MOTION.rubber)
      else if (p > n - 1) p = n - 1 + Math.min(0.6, (p - (n - 1)) * FAN_MOTION.rubber)
      if (!last) {
        pos.current = p
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => {
          place(pos.current, 'drag')
          const w = Math.round(pos.current)
          if (w !== winRef.current) {
            winRef.current = w
            setWin(w)
          }
        })
        return
      }
      cancelAnimationFrame(frame.current)
      // let go: the finger's speed carries the fan on (cards a millisecond, by the reading's direction), then the nearest card
      const v = canceled ? 0 : (-side * vx * dx) / FAN.step
      settle(Math.max(0, Math.min(n - 1, releaseTo(p, drag.current.from, v, Math.abs(vx)))))
    },
    { axis: 'x', filterTaps: true, tapsThreshold: FAN.tap, pointer: { keys: false } },
  )

  // A move first across takes the touch (iOS scrolled the sheet under the fan with the same finger): the first move's
  // direction decides; across, every move of that touch is the fan's alone (paging/drag.ts). Down first: the sheet's scroll.
  useEffect(() => {
    const el = fanRef.current
    if (!el) return
    const off = lockAcross(el, {
      down: () => (hands.down = true),
      up: () => {
        hands.down = false
        handsBusy(FAN_MOTION.user + 200)
      },
    })
    return () => {
      off()
      hands.down = false
    }
  }, [fanRef])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // One ref callback a card, kept: a card coming into the page takes its place at once, unseen (it comes in past 2.4);
  // a new callback each render would put every card back with no transition, and cut the turn short.
  const refs = useRef(new Map<number, (el: HTMLButtonElement | null) => void>())
  const refFor = (k: number) => {
    let f = refs.current.get(k)
    if (!f) {
      f = (el) => {
        if (!el) {
          cards.current.delete(k)
          return
        }
        cards.current.set(k, el)
        const { tf, a } = placeOf_(k, pos.current, latest.current.total, latest.current.side, latest.current.flip)
        el.style.transition = 'none'
        el.style.transform = tf
        el.style.opacity = a > FAN.gone ? '0' : '1'
        el.style.zIndex = String(10 - Math.round(a))
      }
      refs.current.set(k, f)
    }
    return f
  }

  return (
    <div
      ref={fanRef}
      className="cd-fan"
      role="group"
      aria-label={props.label}
      data-testid="cards-preview"
      data-count={props.count}
      data-shape={shape}
      data-style={props.drawn}
      data-ready={props.ready ? 'true' : 'false'}
      data-flip={flip}
      data-at={cur}
      data-drawn-cards={near.length}
      data-turning={props.turning ? 'true' : 'false'}
      style={{ height: size.h + 84 }}
      {...bind()}
      onPointerEnter={(e) => e.pointerType === 'mouse' && props.onHover(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && props.onHover(false)}
      onKeyDown={props.onKeyDown}
    >
      {near.map((k) => {
        const away = Math.abs(offOf(k, cur, total)) > FAN.gone
        const u = urls?.[k]
        return (
          <button
            key={k}
            ref={refFor(k)}
            type="button"
            className={k === cur ? 'cd-card is-on' : 'cd-card'}
            data-card={k}
            data-out={props.out[k] ? 'true' : undefined}
            tabIndex={k === cur ? 0 : -1}
            aria-hidden={away ? true : undefined}
            style={{ width: size.w, height: size.h, marginInlineStart: -size.w / 2 }}
            onClick={() => {
              if (drag.current.moved) {
                drag.current.moved = false
                return
              }
              props.onOpen(k)
            }}
          >
            {u ? (
              <img className="cd-thumb" src={u} alt={props.alt(k)} data-shape={shape} data-scale={meta!.scale[k]} data-single={meta!.single[k]} data-fits={meta!.fits[k]} draggable={false} decoding="async" />
            ) : (
              <span className="cd-thumb is-wait" data-shape={shape} role="img" aria-label={props.alt(k)} />
            )}
          </button>
        )
      })}
    </div>
  )
}
