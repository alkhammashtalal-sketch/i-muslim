import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Quote } from '../../../../shared/api'
import { useI18n } from '../../i18n'
import { fmt, numFmt } from '../format'
import { AyahSheet, type WordStart } from '../AyahSheet'
import { OVER, useClockOver } from '../../native/status-bar'
import { navigate, mushafPagePath } from '../route'
import { openPlace, placeAsked } from '../read/open-place'
import { loadPrefs, savePrefs } from '../prefs'
import { useSuras } from '../../v2/reading/useSuraNames'
import { juzOf, PAGES, pageOf, SURA_AYAT, firstWords } from '../../v2/reading/meta'
import { useReadingStrings } from '../../v2/reading/ui'
import { isBookmarked, toggleBookmark, useReading } from '../../v2/reading/store'
import { IcBookmark, IcPause, IcPlay, IcRepeat, IcSearch, IcStop } from '../../v2/reading/icons'
import { IconChevronBack } from '../../components/Icons'
import { IcAyat, IcDrop, IcHide, IcMushaf, IcNext, IcPaper, IcPrev } from './icons'
import { RepeatSheet } from '../../v2/reading/RepeatSheet'
import { loadQfReciters, muallimReciter, pause, play, resume, setReciter, stop, useMuallim, useRecitation, useRecitedWord, useReciter } from '../recitation'
import { edition, type Edition } from './editions'
import { useMushafPrefs } from './editions'
import { MushafPage, type Mark } from './MushafPage'
import { spreadFits, spreadOf } from './layout'
import { MUSHAF } from './strings'
import { MasahifSheet, TajweedSheet, AboutSheet, PaperSheet } from './MushafSheets'
import { HifzBar, DueLine } from './HifzViews'
import type { HideLevel } from './hifz-store'
import { drawPage } from './pages'
import { useLit } from './search'
import { ReportErrorSheet } from '../../v2/sources/ReportError'
import { PKG } from './package-strings'
import { IP_PAGES, ipWordKeys, useIpPages } from './indopak'
import { IP_STRINGS } from './indopak-strings'
import { IndopakPage } from './IndopakPage'
import { WORD } from '../word-strings'
import { usePageTurn } from '../../paging/usePageTurn'
import { useInkNight } from '../../v2/in-style'
import './mushaf.css'
import './spread.css'

// The mushaf reader (add-on 0072-add129 §6–§7, add132 §3): the page alone on clean paper, with its thin head line and
// number; a tap on the paper shows the two bars («مسلم»'s own, in its colours) and hides the head line; a tap on a word
// opens its ayah's panel (CLAUDE.md §11); a swipe or the arrow keys turn the page as a printed mushaf turns (from the
// right). On a wide screen in landscape the two facing pages show together (add130 §1.5, add174 #11): the odd page on
// the right and the even on the left, each with its own number, turned two at a time; the recitation, the selection,
// a tap and the bookmarks work on either page, and a screen reader walks the right page before the left.

type Props = {
  page: number
  /** An ayah to show selected when the reader opens (a link to /quran/2/255). */
  focus?: Mark | null
  onAsk: (draft: string) => void
  onReport: (q: Quote) => void
}

export function MushafReader({ page: start, focus, onAsk, onReport }: Props) {
  const { lang, t } = useI18n()
  const s = MUSHAF[lang]
  const r = useReadingStrings()
  const num = numFmt(lang)
  const prefs = useMushafPrefs()
  // in «حبر» the first of the papers is the style's own, and its night's by night; one the reader chose stays, and the clock with it
  // eslint-disable-next-line react-hooks/rules-of-hooks -- the condition is the build's constant, the same on every render
  const inkNight = import.meta.env.VITE_THEME_INK === 'on' ? useInkNight() : undefined
  // the phone's clock over the paper the reader chose: the page covers the app's own chrome
  useClockOver(prefs.paper === 'night' || (inkNight && prefs.paper === 'cream') ? 'night' : 'paper', OVER.layer)
  // The Indo-Pak mushaf (add-on 0072-add147 §4): its own 610 pages. The route and «last page» stay in the Madinah
  // numbering (the page of the ayah at the top), so links, bookmarks and the other prints are unchanged.
  const ip = prefs.edition === 'indopak'
  const e: Edition = edition(prefs.edition === 'text' || prefs.edition === 'indopak' ? 'v4' : prefs.edition)
  const ipPages = useIpPages(ip)
  const ipx = ip && ipPages ? ipPages.index : null
  const total = ip ? IP_PAGES : 604
  const firstOf = useCallback((p: number): [number, number] => (ipx ? (ipx.first[p - 1] ?? [1, 1]) : ((PAGES[p - 1] as [number, number] | undefined) ?? [1, 1])), [ipx])
  const pageOfAyah = useCallback((ss: number, aa: number) => (ipx ? ipx.pageOf(ss, aa) : pageOf(ss, aa)), [ipx])
  // The Madinah page written for an Indo-Pak page: the first Madinah page whose opening ayah lies on it, so the route
  // opens this same page again (a reload, the app's next start, a shared link). The page of its top ayah alone did
  // not: that ayah's Madinah page often begins on the Indo-Pak page before, so each reload went one page back
  // (SE 2 and im29, add148: /quran/page/300 → 299 → 298). Where no Madinah page begins on it, the top ayah's page.
  const routeOf = useCallback(
    (p: number) => {
      const top = pageOf(...firstOf(p))
      if (!ipx) return top
      for (let m = top; m <= Math.min(604, top + 3); m++) {
        const f = PAGES[m - 1] as [number, number] | undefined
        if (f && ipx.pageOf(f[0], f[1]) === p) return m
      }
      return top
    },
    [ipx, firstOf],
  )
  const [page, setPage] = useState(start)
  const [bars, setBars] = useState(false)
  const [sheet, setSheet] = useState<null | 'masahif' | 'tajweed' | 'about' | 'paper' | 'repeat' | 'muallim-note'>(null)
  // A link to an ayah (/quran/2/255) opens its panel, as the reader always did (CLAUDE.md §11).
  const [open, setOpen] = useState<Mark | null>(focus ?? null)
  const [selected, setSelected] = useState<Mark | null>(focus ?? null)
  const [wordStart, setWordStart] = useState<WordStart | null>(null)
  const [aboutKey, setAboutKey] = useState('hafs')
  const [hifz, setHifz] = useState<{ level: HideLevel; revealed: Set<string> } | null>(null)
  const suras = useSuras()
  useReading()
  const lit = useLit(page)

  // The page box, measured (the pages' width and height); and the reader's whole box less its safe areas, which decides
  // one page or two, so showing or hiding the bars never turns one page into two or back (add174 #11).
  const box = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 390, h: 760 })
  const [whole, setWhole] = useState({ w: 390, h: 760 })
  useLayoutEffect(() => {
    const el = box.current
    const r = root.current
    if (!el || !r) return
    const f = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight })
      const cs = getComputedStyle(r)
      const px = (v: string) => parseFloat(v) || 0
      setWhole({ w: r.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight), h: r.clientHeight - px(cs.paddingTop) - px(cs.paddingBottom) })
    }
    f()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(f)
    ro?.observe(el)
    ro?.observe(r)
    return () => ro?.disconnect()
  }, [])
  const spread = !ip && spreadFits(whole.w, whole.h)
  const pageW = spread ? Math.min(Math.floor(size.w / 2), Math.floor(size.h * 0.68)) : size.w
  const pages = spread ? spreadOf(page).filter((x): x is number => x !== null) : [page]
  // The spread's right page leads it (its title, «استمع» and «المعلّم» from its first ayah); one page: that page.
  const lead = pages[0]

  useEffect(() => {
    if (!ip) setPage(start)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, ip])
  // The Indo-Pak page of the ayah the reader opens at (its link's ayah, the place asked for, or the Madinah page's first); not when the
  // route changed because this reader followed its own page (one Madinah page can lie on two Indo-Pak pages).
  const followed = useRef<number | null>(null)
  const asked = useMemo(() => placeAsked(start), [start])
  useEffect(() => {
    if (!ipx || followed.current === start) return
    const [fs, fa] = focus ? [focus.sura, focus.aya] : (asked ?? (PAGES[start - 1] as [number, number] | undefined) ?? [1, 1])
    setPage(ipx.pageOf(fs, fa))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ipx, start])
  // The route and the last page follow the page (replace: the back button leaves the reader, not each page).
  // When the route itself moves while the reader stays open (a link, a widget's deep link, back or forward to
  // another page), the page follows the route: the render that still holds the old page must not write it back,
  // or the two chase each other until WebKit refuses replaceState and the app goes blank (found on the SE 2
  // simulator, add146: /quran/page/50 → 60, 100 replaceState calls in under a second).
  // The reader covers the app's page (a portal on the body), so a screen reader must not walk the page under it: its
  // header and tab bar were read after the mushaf's own bars, at the same places on the screen (TalkBack on Android
  // 10, add146). The app's sheets (#root's dialogs) stay reachable.
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>('#root > .shell')
    if (!shell || shell.hasAttribute('aria-hidden')) return
    shell.setAttribute('aria-hidden', 'true')
    return () => shell.removeAttribute('aria-hidden')
  }, [])
  const routeStart = useRef(start)
  useEffect(() => {
    // The route moved on its own: the render still holding the old page writes nothing back (in the Indo-Pak mushaf,
    // compared in the Madinah numbering), unless the route moved because this reader followed its own page.
    const moved = routeStart.current !== start
    if (moved) routeStart.current = start
    if (ip) {
      if (!ipx) return
      // The route and the last page in the Madinah numbering: the page of the ayah at the top.
      const mp = routeOf(page)
      if (moved && followed.current !== start && mp !== start) return
      savePrefs({ lastPage: mp })
      const to = mushafPagePath(mp)
      if (mp !== start && location.pathname !== to && /^\/quran\/(page\/\d+|\d+(\/\d+)?)\/?$/.test(location.pathname)) {
        followed.current = mp
        navigate(to, { replace: true })
      }
      return
    }
    if (moved && page !== start) return
    savePrefs({ lastPage: page })
    // The link it opened from stays until the page is turned.
    const path = mushafPagePath(page)
    if (page !== start && location.pathname !== path && /^\/quran\/(page\/\d+|\d+(\/\d+)?)\/?$/.test(location.pathname)) navigate(path, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, e, start, ip, ipx, routeOf])
  // The next and previous pages are asked for ahead, so the turn shows them at once: on a spread, the next spread's
  // two and the previous spread's two.
  useEffect(() => {
    if (ip) return
    for (const p of spread ? [lead + 2, lead + 3, lead - 2, lead - 1] : [page + 1, page - 1]) if (p >= 1 && p <= 604) void drawPage(e, p)
  }, [page, lead, spread, e, ip])

  const step = spread ? 2 : 1
  const go = useCallback((n: number) => setPage(Math.max(1, Math.min(total, n))), [total])
  // Nothing past the ends: at 603–604 or 1–2 the page (and the route) stays as it is.
  const turn = (n: number) => n >= 1 && n <= total && go(n)
  const next = () => turn(spread ? lead + 2 : page + 1)
  const prev = () => turn(spread ? lead - 2 : page - 1)

  // The recitation follows its ayah onto the next page.
  const rec = useRecitation()
  const word = useRecitedWord()
  const reciting = rec.status === 'playing' || rec.status === 'paused' ? { sura: rec.sura, aya: rec.aya, word: word.sura === rec.sura && word.aya === rec.aya ? word.word : 0 } : undefined
  // From two pages to one (or back), the page shown is the one holding the ayah recited, else the ayah selected.
  const wasSpread = useRef(spread)
  useEffect(() => {
    const turned = wasSpread.current !== spread
    wasSpread.current = spread
    const at = reciting ?? (turned ? selected : null)
    if (!at) return
    const p = pageOfAyah(at.sura, at.aya)
    if (!pages.includes(p)) go(p)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reciting?.sura, reciting?.aya, spread])

  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      if (sheet || open || (ev.target as HTMLElement)?.closest?.('input, textarea, dialog')) return
      // The mushaf opens from the right: the left arrow is the next page, in either interface direction.
      if (ev.key === 'ArrowLeft') next()
      else if (ev.key === 'ArrowRight') prev()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })

  // The finger turns the page as a printed mushaf turns (from the right): the finger to the right brings the next page
  // (it lies to the left), in every language. The page goes with the finger and the next comes in from the side (Talal
  // 26 Nov 23:03, paging/usePageTurn.ts); a spread turns two at a time. The buttons and the keys turn at once.
  const turnRef = useRef<HTMLDivElement>(null)
  usePageTurn(box, {
    page: `${ip ? 'ip' : e.key}:${page}`,
    can: (k) => {
      const n = k > 0 ? (spread ? lead + 2 : page + 1) : spread ? lead - 2 : page - 1
      return n >= 1 && n <= total
    },
    turn: (k) => (k > 0 ? next() : prev()),
    nextSide: () => 1,
    moving: turnRef,
    mouse: true,
  })

  const suraName = useCallback(
    (n: number) => {
      const name = suras?.find((x) => x.n === n)?.name
      if (lang === 'ar') return name ? `سورة ${name.replace(/^سورة /, '')}` : fmt(t.suraNum, { n: num(n) })
      return fmt(t.suraNum, { n: num(n) })
    },
    [suras, lang, t, num],
  )
  const juzName = useCallback((p: number) => fmt(r.juzN, { n: num(juzOf(...firstOf(p))) }), [r, num, firstOf])

  const first = firstOf(lead)
  const marked = isBookmarked(first[0], first[1])
  const openAyah = (sura: number, aya: number) => {
    setWordStart(null)
    setSelected({ sura, aya })
    setOpen({ sura, aya })
  }
  const listen = () => {
    if (rec.status === 'playing' && pages.includes(pageOfAyah(rec.sura, rec.aya))) return pause()
    if (rec.status === 'paused' && pages.includes(pageOfAyah(rec.sura, rec.aya))) return resume()
    const [ss, aa] = first
    play(ss, aa, SURA_AYAT[ss] ?? aa)
  }
  // «المعلّم»: al-Husary's Muallim from the page's first ayah, once our server lists him (his timings checked: the
  // worker's qf-extras `passed`); until then the ayah repetition, as before.
  const muallim = useMuallim(bars)
  const teach = async () => {
    // A press before the list arrived waits for it (on im29 the first press opened the repetition: add150's check).
    const m = muallim ?? (await loadQfReciters().then(muallimReciter))
    if (!m) return setSheet('repeat')
    setReciter(m.read)
    const [ss, aa] = first
    play(ss, aa, SURA_AYAT[ss] ?? aa)
  }
  // A note on «المعلّم» (Talal, 5 Nov 2026: «a clear way for users to send feedback»): while he is heard, a quiet line
  // under the tools opens the app's own «أبلغ عن خطأ» form (POST /api/report: the kind, the ayah heard, the source
  // «qf», an optional note; no identifier, nothing else), with the ayah being recited as its place.
  const current = useReciter()
  const teaching = !!muallim && current.read === muallim.read && rec.status !== 'idle'
  const heard = teaching && 'aya' in rec ? { sura: rec.sura, aya: rec.aya } : null
  const hiddenOf = (p: number) => (hifz ? hiddenKeys(p) : undefined)
  const [hiddenMap, setHiddenMap] = useState<Map<number, Set<string>>>(new Map())
  function hiddenKeys(p: number) {
    return hiddenMap.get(p)
  }
  useEffect(() => {
    if (!hifz) return
    if (ip) {
      if (ipPages) setHiddenMap(new Map(pages.map((p) => [p, new Set(ipWordKeys(ipPages.data.pages[p - 1] ?? []))])))
      return
    }
    let alive = true
    Promise.all(pages.map((p) => drawPage(e, p))).then((ds) => {
      if (!alive) return
      const m = new Map<number, Set<string>>()
      for (const d of ds) if (d.ok) m.set(d.page, new Set(d.words.filter((w) => w.t === 'word').map((w) => `${w.s}:${w.a}:${w.p}`)))
      setHiddenMap(m)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hifz?.level, page, e, spread, ip, ipPages])

  const pageTitle = suraName(first[0])
  // The head line's page and juz: on a spread both pages («صفحة ٤٩–٥٠»), and both juz where the spread opens a new one.
  const pagesText = fmt(s.pageN, { n: pages.map((p) => num(p)).join('–') })
  const juzOfPage = (p: number) => juzOf(...firstOf(p))
  const spreadJuz = pages.length > 1 && juzOfPage(pages[0]) !== juzOfPage(pages[1]) ? fmt(r.juzN, { n: pages.map((p) => num(juzOfPage(p))).join('–') }) : juzName(lead)
  const reveal = (keys: string[]) => setHifz((h) => (h ? { ...h, revealed: new Set([...h.revealed, ...keys]) } : h))

  // On the body, over the app's own chrome (its column is a stacking context of its own).
  return createPortal(
    <div ref={root} className={`mr paper-${import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream' ? 'night' : prefs.paper}${bars ? ' has-bars' : ''}`} data-testid="mushaf-reader" data-edition={ip ? 'indopak' : e.key}>
      {/* For screen readers only (add-on 0072-add150 §3): the Quran's words are not read by the machine voice (CLAUDE.md
          §11), so the human recitation's «استمع» is named first; and while the tools are hidden (the page alone, as it
          opens), a way to them that needs no tap on the paper. Nothing changes on the screen (seen only with the
          keyboard's focus on it). */}
      <p className="sr-only" data-testid="listen-hint">
        {fmt(WORD[lang].listenHint, { listen: s.listen })}
      </p>
      {!bars && (
        <button type="button" className="sr-only mr-sr-tools" onClick={() => {
          setBars(true)
          requestAnimationFrame(() => document.querySelector<HTMLElement>('.mr-tools .mr-tool')?.focus())
        }} data-testid="mr-show-tools">
          {s.showTools}
        </button>
      )}
      {bars && (
        <header className="mr-top">
          <button type="button" className="icon-btn" aria-label={s.back} onClick={() => navigate('/quran')}>
            <IconChevronBack />
          </button>
          <div className="mr-title">
            <b>{pageTitle}</b>
            <span>
              {pagesText}
              {lang === 'ar' || lang === 'ur' ? '، ' : ', '}
              {spreadJuz}
            </span>
          </div>
          <div className="mr-top-acts">
            <button type="button" className="icon-btn plain" aria-label={s.search} onClick={() => navigate('/quran/search')}>
              <IcSearch size={20} />
            </button>
            <button type="button" className="icon-btn plain" aria-label={s.modeAyah} onClick={() => {
              savePrefs({ mode: 'ayah' })
              openPlace(lang, first[0], first[1])
            }}>
              <IcAyat size={20} />
            </button>
            <button type="button" className="icon-btn plain" aria-label={s.paper} onClick={() => setSheet('paper')}>
              <IcPaper size={20} />
            </button>
            {spread ? (
              // One bookmark for each page, laid as the pages are (the right page's on the right, in any interface
              // direction) and read in that order; each named with its page's number (no new words).
              <span className="mr-bms" dir="rtl">
                {pages.map((p, i) => {
                  const [fs, fa] = firstOf(p)
                  const on = isBookmarked(fs, fa)
                  return (
                    <button key={i} type="button" className="icon-btn plain mr-bm" aria-pressed={on} aria-label={fmt(on ? s.unbookmarkPage : s.bookmarkPage, { n: num(p) })} onClick={() => toggleBookmark(fs, fa, firstWords(''))} data-testid={`bookmark-${p}`}>
                      <IcBookmark filled={on} />
                      <span className="mr-bm-n" aria-hidden="true">
                        {num(p)}
                      </span>
                    </button>
                  )
                })}
              </span>
            ) : (
              <button type="button" className="icon-btn plain" aria-pressed={marked} aria-label={fmt(marked ? s.unbookmarkPage : s.bookmarkPage, { n: num(page) })} onClick={() => toggleBookmark(first[0], first[1], firstWords(''))}>
                <IcBookmark filled={marked} />
              </button>
            )}
          </div>
        </header>
      )}
      {!bars && <DueLine onOpen={(p) => go(p)} />}
      <div className="mr-pages" ref={box} data-spread={spread || undefined}>
        <div className="mr-turn pg-turn" ref={turnRef} data-testid="mushaf-turn">
          {ip ? (
            ipPages === undefined || (ipPages && !ipx) ? (
              <p className="mp-loading small" role="status">
                {s.loading}
              </p>
            ) : ipPages ? (
              <IndopakPage
                key={`indopak-${page}`}
                page={page}
                lines={ipPages.data.pages[page - 1] ?? []}
                index={ipPages.index}
                width={pageW}
                height={size.h}
                head={!bars}
                suraName={suraName}
                juzName={juzName}
                paper={import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream' ? 'night' : prefs.paper}
                selected={selected}
                reciting={reciting}
                hidden={hiddenOf(page)}
                revealed={hifz?.revealed}
                hideLevel={hifz?.level}
                onReveal={reveal}
                onAyah={openAyah}
                onPaper={() => setBars((b) => !b)}
                onWordLong={(ss, aa, w) => {
                  openAyah(ss, aa)
                  setWordStart({ kind: 'complex', i: w })
                }}
              />
            ) : (
              <p className="mp-loading small" role="alert">
                {IP_STRINGS[lang].failed}
              </p>
            )
          ) : pages.map((p) => (
            <MushafPage
              key={`${e.key}-${p}`}
              e={e}
              page={p}
              width={pageW}
              height={size.h}
              head={!bars}
              suraName={suraName}
              juzName={juzName}
              tajweed={e.tajweed ? prefs.tajweed : 'off'}
              paper={import.meta.env.VITE_THEME_INK === 'on' && inkNight && prefs.paper === 'cream' ? 'night' : prefs.paper}
              selected={selected}
              reciting={reciting}
              hidden={hiddenOf(p)}
              revealed={hifz?.revealed}
              hideLevel={hifz?.level}
              onReveal={reveal}
              lit={lit}
              onAyah={openAyah}
              onPaper={() => setBars((b) => !b)}
              onWordLong={(ss, aa, w) => {
                openAyah(ss, aa)
                setWordStart({ kind: 'complex', i: w })
              }}
            />
          ))}
        </div>
      </div>
      {ip && !ipPages && ipPages !== undefined && (
        <button type="button" className="btn mr-ip-masahif" onClick={() => setSheet('masahif')}>
          {s.masahif}
        </button>
      )}
      {hifz && <HifzBar pages={ip ? [pageOf(...firstOf(page))] : pages} level={hifz.level} onLevel={(level) => setHifz({ level, revealed: new Set() })} onShowAll={() => setHifz((h) => (h ? { ...h, revealed: new Set(pages.flatMap((p) => [...(hiddenMap.get(p) ?? [])])) } : h))} onDone={() => setHifz(null)} />}
      {bars && !hifz && (
        <footer className="mr-bottom">
          <div className="mr-slider">
            <button type="button" className="icon-btn plain" aria-label={s.prevPage} onClick={prev} disabled={page - step < 1}>
              <IcPrev />
            </button>
            <input type="range" min={1} max={total} value={page} aria-label={s.goToPage} aria-valuetext={pagesText} onChange={(ev) => go(Number(ev.target.value))} />
            <button type="button" className="icon-btn plain" aria-label={s.nextPage} onClick={next} disabled={page + step > total}>
              <IcNext />
            </button>
          </div>
          <div className="mr-tools">
            <Tool label={rec.status === 'playing' ? s.pause : s.listen} icon={rec.status === 'playing' ? <IcPause size={22} /> : <IcPlay size={22} />} onClick={listen} pressed={rec.status === 'playing'} />
            {rec.status !== 'idle' && <Tool label={s.stopListen} icon={<IcStop size={22} />} onClick={() => stop()} />}
            <Tool label={s.masahif} icon={<IcMushaf />} onClick={() => setSheet('masahif')} />
            {!ip && e.tajweed && <Tool label={s.tajweed} icon={<IcDrop />} onClick={() => setSheet('tajweed')} />}
            <Tool label={s.memorize} icon={<IcHide />} onClick={() => setHifz({ level: 'word', revealed: new Set() })} />
            <Tool label={s.teaching} icon={<IcRepeat size={22} />} onClick={teach} />
          </div>
          {heard && (
            <button type="button" className="btn btn-quiet mr-note" onClick={() => setSheet('muallim-note')} data-testid="muallim-note">
              {PKG[lang].muallimNote}
            </button>
          )}
        </footer>
      )}
      <MasahifSheet open={sheet === 'masahif'} onClose={() => setSheet(null)} onAbout={(k) => {
          setAboutKey(k)
          setSheet('about')
        }} onTajweed={() => setSheet('tajweed')} page={page} />
      <TajweedSheet open={sheet === 'tajweed'} onClose={() => setSheet(null)} />
      <AboutSheet open={sheet === 'about'} onClose={() => setSheet(null)} about={aboutKey} />
      <PaperSheet open={sheet === 'paper'} onClose={() => setSheet(null)} />
      <ReportErrorSheet
        open={sheet === 'muallim-note'}
        onClose={() => setSheet(null)}
        loc={heard ? { type: 'ayah', id: `${heard.sura}:${heard.aya}`, lang, source: 'qf', label: fmt(PKG[lang].muallimLabel, { aya: num(heard.aya), sura: suraName(heard.sura) }) } : null}
        kind="other"
      />
      {sheet === 'repeat' && (
        <RepeatSheet open onClose={() => setSheet(null)} sura={first[0]} aya={first[1]} suraName={suraName(first[0])} suraAyat={SURA_AYAT[first[0]] ?? 1} />
      )}
      {open && (
        <AyahSheet
          open
          sura={open.sura}
          aya={open.aya}
          suraName={suraName(open.sura).replace(/^سورة /, '')}
          suraAyat={SURA_AYAT[open.sura] ?? 1}
          onClose={() => {
            setOpen(null)
            setSelected(null)
          }}
          onNav={(a) => {
            setOpen({ sura: open.sura, aya: a })
            setSelected({ sura: open.sura, aya: a })
            const p = pageOfAyah(open.sura, a)
            if (!pages.includes(p)) go(p)
          }}
          onAsk={onAsk}
          onReport={onReport}
          wordStart={wordStart}
          onWordStartUsed={() => setWordStart(null)}
        />
      )}
    </div>,
    document.body,
  )
}

function Tool({ label, icon, onClick, pressed }: { label: string; icon: ReactNode; onClick: () => void; pressed?: boolean }) {
  return (
    <button type="button" className="mr-tool" onClick={onClick} aria-pressed={pressed}>
      <span aria-hidden="true" className="mr-tool-ic">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  )
}

/** The page to open for a link: the ayah's page, or the last page read, or 1. */
export const startPage = (sura?: number, aya?: number) => (sura ? pageOf(sura, aya ?? 1) : (loadPrefs().lastPage ?? 1))
