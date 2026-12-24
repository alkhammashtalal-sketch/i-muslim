// «اسم من أسماء الله»: the name's own page (add-ons 0072-add1, 0072-add11 §1), at /today/name/<n> (1–96), or /today/name
// for the day's entry: the luxury card (NameCard.tsx) open whole, the same design as the home's. Its footer holds
// «شارك», the name in «القواعد المثلى» (its sheet on the one names page, sourced as there), «الاسم السابق / التالي» in
// the daily order (round from the last to the first), also by a swipe either way (add-on 0072-add54) that follows the finger (Talal's decision of 26 Nov 23:03,
// paging/usePageTurn.ts), and «كل الأسماء». The page stays for the widgets and links.
import { showNamePart } from '../../../native/widget-links'
import { lazy, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useI18n } from '../../../i18n'
import { navigate } from '../../../quran/route'
import { usePageTurn } from '../../../paging/usePageTurn'
import { coveredBySheet } from '../../../paging/covered'
import { Screen } from '../Screen'
import { Failed, Loading } from '../ToolParts'
import { getNameDay, getNameEntry, isNameShare, nameOfPath, namePath, NAMES_PATH, riyadhDate, type NameEntryDay } from './name-day-api'
import { NameCard } from './NameCard'
import { NameShareSheet } from './NameShare'
import { loadMeaningHadith, loadParts, type Loaded } from './NameEntry'
import type { ToolHadith } from '../api'
import { NAME_DAY } from './strings-name-day'
import { InStyle } from '../../in-style'
import './name-day.css'

// The page in «حبر» (theme/names/NameInk.tsx), in a build with VITE_THEME_INK=on only; in any other it is null
// (v2/in-style.tsx).
const NameInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../../theme/names/NameInk')) : null

const goTo = (path: string) => (e: MouseEvent) => {
  e.preventDefault()
  navigate(path)
  window.scrollTo?.(0, 0)
  document.querySelector('.dt-main')?.scrollTo?.(0, 0)
}

type Got = { key: string; d: NameEntryDay | null; parts: Loaded[]; today: string | null; sunnah: ToolHadith | null } | { key: string; error: true }

async function load(asked: number | null, lang: string, content: string): Promise<{ d: NameEntryDay | null; parts: Loaded[]; today: string | null; sunnah: ToolHadith | null }> {
  // No number: the day's entry, by the Riyadh date, as the home card. The header carries the date only for that name.
  const day = riyadhDate()
  const todayN = await getNameDay(day, lang).then((x) => x?.entry?.n ?? null, () => null)
  const n = asked ?? todayN
  const d = n ? await getNameEntry(n) : null
  // The share image says «اسم الله لليوم» with the date only for the name of this Riyadh day.
  const [parts, sunnah] = d?.entry ? await Promise.all([loadParts(d.entry, lang, content), loadMeaningHadith(d, content)]) : [[], null]
  return { d, parts, sunnah, today: d && d.entry.n === todayN ? day : null }
}

export function NamePage() {
  const { lang, content } = useI18n()
  const s = NAME_DAY[lang]
  const asked = nameOfPath(location.pathname)
  const key = `${asked ?? 'day'}|${lang}|${content}`
  const [got, setGot] = useState<Got | null>(null)
  const [retry, setRetry] = useState(0)
  // The widget's «شارك» opens the page at …/share with the image already open (add-on 0072-add10 §1).
  const [sharing, setSharing] = useState(() => isNameShare(location.pathname))
  const path = location.pathname
  useEffect(() => {
    if (isNameShare(path)) setSharing(true)
  }, [path])
  const closeShare = () => {
    setSharing(false)
    if (isNameShare(location.pathname) && asked) navigate(namePath(asked), { replace: true })
  }
  useEffect(() => {
    let alive = true
    load(asked, lang, content).then(
      (r) => alive && setGot({ key, ...r }),
      () => alive && setGot({ key, error: true }),
    )
    return () => {
      alive = false
    }
  }, [asked, lang, content, key, retry])
  // The page in sight: the one asked for once it has come; while a finger's turn waits for it, the one turned from (out
  // of sight), so the new page comes in from the side and not after «جارٍ التحميل».
  const held = useRef<Got | null>(null)
  const ready = got?.key === key ? got : null
  if (ready) held.current = ready
  // A widget's tap (add-on 0072-add247 §1.1, ?part=meaning): the part the widget showed comes into view, once drawn.
  const shownPart = useRef(false)
  useEffect(() => {
    if (!ready || 'error' in ready || !ready.d || shownPart.current) return
    shownPart.current = true
    requestAnimationFrame(() => showNamePart(location.search))
  }, [ready])
  // The finger turns to the previous or the next name, as its buttons (add-on 0072-add54; Talal 26 Nov 23:03: it follows
  // the finger); not while the share sheet is open. In Arabic and Urdu the finger to the right brings the next name.
  const last = held.current
  const shown = last && !('error' in last) ? last.d : null
  const pageRef = useRef<HTMLDivElement>(null)
  const { turning } = usePageTurn(pageRef, {
    page: ready && !('error' in ready) && ready.d ? ready.d.entry.n : null,
    // no turn under any open sheet or dialog (Talal 2 December 18:55, add-on 0072-add273 §4: the cards sheet's strip turned
    // the name behind it), nor under the share sheet
    can: (k) => !sharing && !coveredBySheet(pageRef.current) && !!(k > 0 ? shown?.next : shown?.prev),
    turn: (k) => {
      const to = k > 0 ? shown?.next : shown?.prev
      if (!to) return
      navigate(namePath(to.n))
      window.scrollTo?.(0, 0)
      document.querySelector('.dt-main')?.scrollTo?.(0, 0)
    },
    nextSide: () => (document.documentElement.dir === 'rtl' ? 1 : -1),
    on: !!shown,
  })
  const cur = ready ?? (turning ? held.current : null)
  // The card's data, one object while the page is the same (add-on 0072-add273 §4): a new one at each render made the card's
  // set of cards anew (NameCard's deck), and the cards sheet open over it started again with every render of this page.
  const data = useMemo(() => (cur && !('error' in cur) && cur.d ? { ...cur.d, sunnah: cur.sunnah } : null), [cur])
  // The names either side asked for ahead, once this one is drawn and the page is idle, so a turn finds them here.
  useEffect(() => {
    const d = ready && !('error' in ready) ? ready.d : null
    if (!d) return
    const ahead = () => {
      for (const to of [d.next, d.prev]) if (to) void load(to.n, lang, content).catch(() => null)
    }
    const g = globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (h: number) => void }
    if (g.requestIdleCallback && g.cancelIdleCallback) {
      const h = g.requestIdleCallback(ahead, { timeout: 1500 })
      return () => g.cancelIdleCallback!(h)
    }
    const h = window.setTimeout(ahead, 400)
    return () => window.clearTimeout(h)
  }, [ready, lang, content])
  const page = (
    <Screen title={s.title}>
      {!cur ? (
        <Loading />
      ) : 'error' in cur ? (
        <Failed onRetry={() => setRetry((x) => x + 1)} />
      ) : !cur.d ? (
        <p className="tool-note">
          <a className="text-link" href={NAMES_PATH} onClick={goTo(NAMES_PATH)}>
            {s.allNames}
          </a>
        </p>
      ) : (
        <div className="pg-view">
          <div className="nd-page pg-turn" data-testid="name-page" data-n={cur.d.entry.n} ref={pageRef}>
            <NameCard mode="page" day={cur.today} parts={cur.parts} data={data ?? { ...cur.d, sunnah: cur.sunnah }} />
            <NameShareSheet open={sharing} onClose={closeShare} entry={cur.d.entry} parts={cur.parts} day={cur.today} />
          </div>
        </div>
      )}
    </Screen>
  )
  return NameInk ? (
    <InStyle
      ink={
        <NameInk title={s.title} at={cur && !('error' in cur) && cur.d ? String(cur.d.entry.n) : ''}>
          {page.props.children}
        </NameInk>
      }
      ornate={page}
    />
  ) : (
    page
  )
}
