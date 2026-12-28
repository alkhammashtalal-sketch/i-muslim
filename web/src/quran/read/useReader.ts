// The reading screen's state and words, for whichever look draws it (approved by Talal 24 December 11:36; relay
// brief-reader-1224.md): the ayah at the top of the screen, the last place, the two bars, the player and the options'
// rows. Nothing is drawn here (ReaderParts.tsx draws the present look over it). What moves with each scroll is kept out
// of React's state for the page (a `Live` of its own, read by the bars alone), so a scroll never draws 286 ayat again
// (the device pass of add-on 0072-add158 §2.2).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { numberLocale, useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { hasSuraRecitation, isAddedReciter, litAyah, pause, play, playableOffline, prime, reciterLabel, resume, stop, useOnline, useRecitation, useReciter, wholeOnly } from '../recitation'
import { useDownloads } from '../downloads'
import { RECITATION } from '../recitation-strings'
import { useReaderDisplay } from '../reader-display'
import { navigate, quranPath } from '../route'
import { mushafInfo, type MushafKey } from '../uthmani'
import { edition, useMushafPrefs } from '../mushaf/editions'
import { MORE, MUSHAF } from '../mushaf/strings'
import { IP_STRINGS } from '../mushaf/indopak-strings'
import { QIRAAT } from '../qiraat-strings'
import { DISPLAY } from '../../v2/reading/display-strings'
import { PLAYER, timesText } from '../../v2/reading/player-strings'
import { useReadingStrings } from '../../v2/reading/ui'
import { useRepeat } from '../../v2/reading/repeat'
import { firstWords } from '../../v2/reading/meta'
import { isBookmarked, toggleBookmark, useReading } from '../../v2/reading/store'
import type { ReadMode } from '../prefs'
import { optionRows, OWN, ownMoves, playerState, readBars, topAyah, whereOf, type OptionRow, type PlayerState } from './model'
import { rememberPlace } from './places'
import { READ } from './strings'

export type LiveState = { aya: number; hidden: boolean }
export type Live = { get: () => LiveState; set: (p: Partial<LiveState>) => void; subscribe: (f: () => void) => () => void }
function createLive(first: LiveState): Live {
  let v = first
  const subs = new Set<() => void>()
  return {
    get: () => v,
    set: (p) => {
      const next = { ...v, ...p }
      if (next.aya === v.aya && next.hidden === v.hidden) return
      v = next
      for (const f of subs) f()
    },
    subscribe: (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
  }
}
export const useLive = (live: Live): LiveState => useSyncExternalStore(live.subscribe, live.get, live.get)

/** The page's scrolling column (App.tsx): the reading is what scrolls in it. */
const column = () => document.getElementById('main')
/** px over the top line of the reading: the bar with the fade under it, or the fade alone (read.css gives the column's
 *  `scroll-padding-top` for both, so an ayah brought to the top stands under them). */
const roomOver = (el: HTMLElement) => parseFloat(getComputedStyle(el).scrollPaddingTop) || 20
/** ms with no scrolling after which the place is written. */
const REST_MS = 1200

type Aim = { aya: number; how: 'top' | 'centre' }
export type ReadingPlace = {
  live: Live
  bars: ReturnType<typeof readBars>
  /** Goes to an ayah: its first line at the top of the reading, or the ayah in the middle (a link's). */
  goTo: (aim: Aim) => void
  /** «من أول السورة». */
  toStart: () => void
  /** Keeps the ayah at the top of the screen through the page's next drawing (the page for the ayat, a print). */
  hold: () => void
  /** The top bar grew or shrank by so much: what is being read stays where it is on the screen. */
  shift: (by: number) => void
}

/** Follows the reading: which ayah is at the top, the bars, the last place. `shown`: the ayat are on the page; `drawn`
 *  changes when they are drawn another way; `tracked`: they are the reader's own ayat (another riwaya counts its own).
 *  `link`: the ayah the address names; `last`: the place kept, for an address that names none. */
export function useReadingPlace({ sura, ayat, shown, drawn, tracked, link, last, selected }: { sura: number; ayat: number; shown: boolean; drawn: string; tracked: boolean; link?: number; last: number; selected?: number }): ReadingPlace {
  const [live] = useState(() => createLive({ aya: link ?? last, hidden: false }))
  const [bars] = useState(() => readBars((hidden) => live.set({ hidden })))
  const [own] = useState(() => ownMoves(() => performance.now()))
  const rec = useRecitation()
  // `held`: the aim kept while nothing has been scrolled since; `put`: where the page itself last put the column.
  const c = useRef({ dirty: false, finished: false, held: null as Aim | null, next: null as Aim | null, put: NaN })
  const now = useRef({ ayat, tracked, shown })
  now.current = { ayat, tracked, shown }

  const track = useCallback(() => {
    const el = column()
    if (!el || !now.current.tracked || !now.current.ayat) return
    const y = el.getBoundingClientRect().top + roomOver(el)
    const start = (i: number) => {
      const r = document.getElementById(`a-${i + 1}`)?.getClientRects()[0]
      return r ? { top: r.top, height: r.height } : null
    }
    live.set({ aya: el.scrollTop < 1 ? 1 : topAyah(now.current.ayat, start, y) })
    const max = el.scrollHeight - el.clientHeight
    c.current.finished = max > 8 && el.scrollTop >= max - 8
  }, [live])

  const save = useCallback(() => {
    if (!c.current.dirty || !now.current.tracked) return
    c.current.dirty = false
    rememberPlace(sura, live.get().aya, c.current.finished)
  }, [live, sura])

  const goTo = useCallback(
    (aim: Aim) => {
      const el = column()
      if (!el) return
      own.begin(400)
      if (aim.how === 'top' && aim.aya <= 1) el.scrollTop = 0
      else document.getElementById(`a-${aim.aya}`)?.scrollIntoView({ block: aim.how === 'top' ? 'start' : 'center' })
      bars.step({ kind: 'jump', y: (c.current.put = el.scrollTop) })
      c.current.held = aim
      track()
    },
    [bars, own, track],
  )

  // The scrolling column's own events: the bars, the ayah at the top, the place at rest; a tap on the paper. A layout
  // effect, so that they are taken off in the very drawing that takes the ayat off the page: when an alert, a widget or
  // the recitation changes the page, React's later clean-up can come after a frame, and that frame's scroll (the column
  // is short again) was read as the reader's and wrote the sura's place as its start.
  useLayoutEffect(() => {
    const el = column()
    if (!el) return
    let frame = 0
    let rest = 0
    const onScroll = () => {
      const y = el.scrollTop
      // The page's own move is known by its place as well as by the time: a slow phone tells of it late (955 ms at a first
      // opening on the simulator, 28 December), and it was taken for the reader's. The ayah was let go, the text moved
      // as its font came in, and the place kept went some ayat on at each opening with nothing read.
      // The same where the text grew shorter since and the browser took the column back to its new end (near a sura's end: its place was written
      // as the sura's start); and while the ayat are not on the page yet, or are and it has still to go to its place: nobody reads then.
      const end = c.current.put > y && y >= el.scrollHeight - el.clientHeight - 1
      if (own.step() || Math.abs(y - c.current.put) < 1 || end || !now.current.shown || c.current.next) bars.step({ kind: 'jump', y })
      else {
        c.current.put = NaN
        c.current.held = null
        c.current.dirty = true
        bars.step({ kind: 'scroll', y, max: el.scrollHeight - el.clientHeight })
      }
      frame ||= requestAnimationFrame(() => {
        frame = 0
        track()
      })
      clearTimeout(rest)
      rest = window.setTimeout(save, REST_MS)
    }
    // The paper: anywhere that is not an ayah (its panel), a control or a sheet.
    const onTap = (e: MouseEvent) => {
      const t = e.target as Element | null
      if (e.defaultPrevented || t?.closest('dialog, a, button, input, label, select, summary, [role="button"], .ayah')) return
      bars.step({ kind: 'tap' })
    }
    const away = () => document.visibilityState === 'hidden' && (track(), save())
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('touchmove', own.end, { passive: true })
    el.addEventListener('wheel', own.end, { passive: true })
    el.addEventListener('click', onTap)
    document.addEventListener('visibilitychange', away)
    window.addEventListener('pagehide', save)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(rest)
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('touchmove', own.end)
      el.removeEventListener('wheel', own.end)
      el.removeEventListener('click', onTap)
      document.removeEventListener('visibilitychange', away)
      window.removeEventListener('pagehide', save)
      save()
    }
  }, [bars, own, save, track])
  // For the style sheet: what fades under the top bar and before the player, while they are there.
  useEffect(() => {
    const el = column()
    if (!el) return
    const put = () => {
      el.dataset.bars = live.get().hidden ? 'off' : 'on'
    }
    put()
    const off = live.subscribe(put)
    return () => {
      off()
      delete el.dataset.bars
    }
  }, [live])

  // Where the sura opens: at its link's ayah (in the middle, as before), else at its last place; not while it is being
  // recited (the page follows the recitation). And the ayah at the top kept when the ayat are drawn another way.
  const opened = useRef<number | undefined | null>(null)
  if (opened.current === null || (link && opened.current !== link)) {
    const reciting = rec.status !== 'idle' && rec.status !== 'error' && rec.sura === sura
    c.current.next = link ? { aya: link, how: 'centre' } : last > 1 && !reciting ? { aya: last, how: 'top' } : null
    opened.current = link
  }
  useEffect(() => {
    if (!shown) return
    const aim = c.current.next
    c.current.next = null
    if (aim) goTo(aim)
    else track()
  }, [shown, drawn, link, goTo, track])
  const hold = useCallback(() => {
    const el = column()
    if (el && el.scrollTop > 0) c.current.next = { aya: live.get().aya, how: 'top' }
  }, [live])
  const shift = useCallback(
    (by: number) => {
      const el = column()
      if (!el || el.scrollTop <= 0) return
      own.begin(100)
      el.scrollTop += by
      c.current.put = el.scrollTop
    },
    [own],
  )
  // A phone turned or unfolded: its wider text is shorter, and past the middle of a sura the browser takes the page back to
  // what it now has, and tells of that scroll before it tells of the text's new width (below). The ayah being read is held
  // from the turn's first word, and that scroll is nobody's reading.
  useEffect(() => {
    let wide = window.innerWidth
    const onTurn = () => {
      if (window.innerWidth === wide) return
      wide = window.innerWidth
      const el = column()
      if (!el || el.scrollTop <= 0 || !now.current.tracked) return
      own.begin(400)
      c.current.put = el.scrollTop
      c.current.held ??= { aya: live.get().aya, how: 'top' }
    }
    window.addEventListener('resize', onTurn)
    return () => window.removeEventListener('resize', onTurn)
  }, [live, own])
  // The text grows as its font comes in, and as the size is changed in a sheet over it, and takes another width as an
  // Android phone is turned or unfolded: the same ayah stays at the top. The first word of its size comes a frame after the page has gone to its
  // place; where the font came in that frame it is the only one, so the ayah held is gone to then too.
  useEffect(() => {
    const text = column()?.firstElementChild
    if (!shown || !text || typeof ResizeObserver !== 'function') return
    let width = 0
    const ro = new ResizeObserver(([e]) => {
      const was = width
      width = e.contentRect.width
      const el = column()
      if (!el) return
      if (c.current.held) goTo(c.current.held)
      else if (!was) return
      else if (el.scrollTop > 0 && (Math.abs(width - was) > 1 || document.querySelector('dialog[open]'))) goTo({ aya: live.get().aya, how: 'top' })
      else track()
    })
    ro.observe(text)
    return () => ro.disconnect()
  }, [shown, drawn, goTo, live, track])

  // The recitation brings its ayah to the middle, and the ayah's panel its next one: the page moves, the bars stay. Told
  // as the ayah is lit, which is when the page moves (useRecitationHighlight): the recording can be seconds in coming.
  const aya = tracked ? litAyah(rec, sura) : 0
  useLayoutEffect(() => {
    if (!aya) return
    own.begin(OWN.late)
    c.current.held = null
    c.current.dirty = true
  }, [aya, own])
  useLayoutEffect(() => {
    if (!selected) return
    own.begin(400)
    c.current.put = column()?.scrollTop ?? NaN
    if (c.current.held?.aya !== selected) c.current.held = null
  }, [selected, own])

  const toStart = useCallback(() => {
    goTo({ aya: 1, how: 'top' })
    bars.step({ kind: 'reset' })
    c.current.dirty = true
    c.current.finished = false
    save()
  }, [bars, goTo, save])
  return { live, bars, goTo, toStart, hold, shift }
}

/** The top bar's words: the sura's name, and «الجزء س • صفحة ص» of the ayah at the top (another riwaya, whose ayat are
 *  its own: its name). */
export function useReadingTitle({ sura, live, riwaya }: { sura: number; live: Live; riwaya: MushafKey | null }) {
  const { lang } = useI18n()
  const r = useReadingStrings()
  const num = numFmt(lang)
  const { aya } = useLive(live)
  if (riwaya) {
    const w = mushafInfo(riwaya).riwaya
    return { juz: null, page: null, riwaya: lang === 'ar' || lang === 'ur' ? w.ar : w.latn }
  }
  const at = whereOf(sura, aya)
  return { juz: fmt(r.juzN, { n: num(at.juz) }), page: fmt(r.page, { n: num(at.page) }), riwaya: null }
}

export type Player = PlayerState & {
  /** The button's name for a screen reader. */
  label: string
  reciter: string
  text: string
  /** «تعذّر…» and «تحتاج اتصالًا» are said when they come. */
  alert: boolean
  press: () => void
  stop: () => void
  stopLabel: string
  marked: boolean
  mark: () => void
  markLabel: string
  said: string
}
/** The player at the foot: the sura's recitation from the ayah at the top of the screen, its line, and the bookmark. */
export function usePlayer({ sura, ayat, live }: { sura: number; ayat: { aya: number; text: string }[]; live: Live }): Player {
  const { lang } = useI18n()
  const num = numFmt(lang)
  const t = RECITATION[lang]
  const s = READ[lang]
  const r = useReadingStrings()
  const { aya } = useLive(live)
  const rec = useRecitation()
  const reciter = useReciter()
  const online = useOnline()
  useDownloads() // a sura downloaded or deleted changes what plays with no connection
  useReading() // and a bookmark, its mark
  const here = playableOffline(sura)
  const has = hasSuraRecitation(sura)
  // Our own timing file only (same origin): a press can then start the audio at once.
  useEffect(() => {
    if (has && (online || here)) prime(sura).catch(() => undefined)
  }, [has, online, here, sura, reciter.read])
  // When a whole sura ends and goes on to the next («بعد السورة»), its own page follows it; a reader who went on to another
  // sura while listening is left where they read.
  useEffect(() => {
    const go = (e: Event) => {
      const next = (e as CustomEvent<{ sura: number }>).detail.sura
      if (next === sura + 1) navigate(quranPath(next))
    }
    window.addEventListener('recitation-next-sura', go)
    return () => window.removeEventListener('recitation-next-sura', go)
  }, [sura])
  const p = playerState({ sura, ayat: ayat.length, top: aya, has, whole: wholeOnly(sura), offline: !online && !here, rec })
  const text = {
    from: () => fmt(s.fromAyah, { n: num(p.at) }),
    now: () => (p.line.kind === 'now' ? fmt(PLAYER[lang].ayahOf, { n: num(p.line.n), m: num(p.line.of) }) : ''),
    whole: () => t.wholeOnly,
    offline: () => t.offline,
    failed: () => t.failed,
    none: () => r.repeatNoRecitation,
  }[p.line.kind]()
  const marked = isBookmarked(sura, aya)
  const [said, setSaid] = useState('')
  return {
    ...p,
    label: p.action === 'pause' ? t.pause : p.action === 'resume' ? t.resume : t.listen,
    reciter: reciterLabel(reciter, lang),
    text,
    alert: p.line.kind === 'offline' || p.line.kind === 'failed' || p.line.kind === 'none',
    press: () => (p.action === 'pause' ? pause() : p.action === 'resume' ? resume() : play(sura, 1, ayat.length, false, p.at)),
    stop,
    stopLabel: MUSHAF[lang].stopListen,
    marked,
    mark: () => setSaid(toggleBookmark(sura, aya, firstWords(ayat[aya - 1]?.text ?? '')) ? r.bookmarkAdded : r.bookmarkRemoved),
    markLabel: `${marked ? r.removeBookmark : r.actBookmark}: ${fmt(t.nowAyah, { n: num(aya) })}`,
    said,
  }
}

/** The rows of «…»: one to an option, with its present value (model.ts optionRows gives their order). */
export function useOptions({ sura, mode, mushaf, otherRiwaya, translit }: { sura: number; mode: ReadMode; mushaf: MushafKey; otherRiwaya: boolean; translit: boolean }): OptionRow[] {
  const { t, lang } = useI18n()
  const num = numFmt(lang)
  const s = READ[lang]
  const p = PLAYER[lang]
  const reciter = useReciter()
  const rep = useRepeat()
  const display = useReaderDisplay()
  const { edition: ed } = useMushafPrefs()
  const m = MUSHAF[lang]
  const w = mushafInfo(mushaf).riwaya
  return optionRows({
    mode,
    recitation: !otherRiwaya,
    byAyah: hasSuraRecitation(sura) && !wholeOnly(sura),
    // A reciter added in 1.3 is heard by streaming only (SuraDownload): nothing to offer, so no row.
    download: hasSuraRecitation(sura) && !isAddedReciter(reciter),
    translit,
    words: { reciter: RECITATION[lang].reciter, mode: t.modeLabel, translit: MORE[lang].translit, masahif: m.masahif, qiraat: QIRAAT[lang].open, display: DISPLAY[lang].open, repeat: s.repeatAyat, download: s.downloadSura, start: s.fromStart, about: s.about },
    values: {
      reciter: reciterLabel(reciter, lang),
      mode: mode === 'mushaf' ? t.modeMushaf : t.modeAyah,
      // (in Arabic the text's own owner, as its row in the sheet says it: «بلا صفحات» under «طريقة القراءة: صفحة» denied it)
      masahif: ed === 'text' ? (lang === 'ar' ? 'نص المجمع' : m.textMode) : ed === 'indopak' ? IP_STRINGS[lang].name : edition(ed).name(m),
      qiraat: lang === 'ar' || lang === 'ur' ? w.ar : w.latn,
      display: new Intl.NumberFormat(numberLocale(lang), { style: 'percent', maximumFractionDigits: 0 }).format(display.quran),
      repeat: rep.active && rep.sura === sura ? (rep.total === null ? p.repeatEndless : timesText(rep.total, lang, num)) : p.repeatOff,
    },
    subs: {
      // what else the same sheet holds, by its own names
      repeat: [p.speed, p.after, p.sleep].join(' · '),
      download: s.downloadSub,
    },
  })
}
