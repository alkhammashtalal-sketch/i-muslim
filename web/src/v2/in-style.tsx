// A screen in the reader's style, «مزخرف» or «حبر» (relay/w1/topics/design-system-ink.md; all-pages-1224.md), used only in
// a build with VITE_THEME_INK=on: the screen keeps its state, its handlers and its ornate drawing as they are, and gives
// this the two drawings of the same state. Which one shows is the root's own mark (data-style, theme/ink-runtime.ts), so
// a choice in the settings turns the open screen at once, and with «مزخرف» the ornate drawing is what is on the page, with
// nothing round it. In the screen's file, the two lines each screen has:
//   const TimesInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../theme/times/TimesInk')) : null
//   return TimesInk ? <InStyle ink={<TimesInk v={v} />} ornate={ornate} /> : ornate
// (the switch written out in that line, so a build without it folds to `ornate` alone and has neither chunk nor this file).
import { createContext, Suspense, useSyncExternalStore, type ReactNode } from 'react'
import { useI18n } from '../i18n'
import { countsApart, digitsIn } from '../i18n/digits'
import type { fitShelves } from '../library/premium/Shelves'
import type { QuranIndexView } from '../quran/QuranIndex'
import type { FastingDraw, IftarDraw, KhatmaDraw } from './daily/ramadan/parts/RamadanParts'
import type { CalendarPage } from './polish/calendar/CalendarPremium'
import type { MosquesPage } from './polish/mosques/MosquesPremium'
import type { QiblaPage } from './polish/qibla/QiblaPremium'
import type { TasbihView } from './polish/tasbih/TasbihPremium'

const isInk = () => document.documentElement.dataset.style === 'ink'
function subscribe(f: () => void) {
  const mo = new MutationObserver(f)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-style', 'data-ink', 'data-ink-home'] })
  return () => mo.disconnect()
}

/** Whether a page of «حبر» is up by night: its ground is dark there under what every card of «مزخرف» keeps on light paper. */
const isInkNight = () => {
  const d = document.documentElement.dataset
  return d.style === 'ink' && d.ink === 'night' && d.inkHome === undefined
}
export const useInkNight = () => useSyncExternalStore(subscribe, isInkNight, () => false)
/** Whether the reader's style is «حبر» now: for a page that keeps its elements as the style changes in it (the settings). */
export const useInk = () => useSyncExternalStore(subscribe, isInk, isInk)

const isInkPage = () => isInk() && !document.documentElement.hasAttribute('data-ink-home')
/** For a line that a screen composes itself with « · » between its numbers: in «حبر» the comma stands there in the languages where
 *  that dot by a number reads as a zero (i18n/digits.ts countsApart; the council of 24 Dec 2026, item 2); with «مزخرف», and on the
 *  home, the line as it is. In the screen's file:
 *    const apart = import.meta.env.VITE_THEME_INK === 'on' ? useApart() : null
 *    {apart ? apart(line) : line} */
export function useApart(): (line: string) => string {
  const { lang } = useI18n()
  const ink = useSyncExternalStore(subscribe, isInkPage, isInkPage)
  return (line) => (ink ? countsApart(line, lang) : line)
}
/** For the number of a source or of a hadith in a line written in Arabic, as the data has it (its item 12): in «حبر», and in the
 *  Arabic interface alone, its digits are the Arabic ones; no letter changes. Used as useApart is. */
export function useDigits(): (line: string) => string {
  const { lang } = useI18n()
  const ink = useSyncExternalStore(subscribe, isInkPage, isInkPage)
  return (line) => (ink && lang === 'ar' ? digitsIn(line, 'ar') : line)
}

/** `locked`: a screen that is also one of the locked first screens (CLAUDE.md §8), the language picker the welcome opens: it
 *  keeps its look there, where the root carries the home's mark (theme/ink-runtime.ts). */
export function InStyle({ ink, ornate, locked, part }: { ink: ReactNode; ornate: ReactNode; locked?: boolean; part?: boolean }) {
  const shown = locked ? isInkPage : isInk
  // the empty scroller keeps the page's place while «حبر»'s chunk is read, as the adhkar's own frame does; for a part of a page
  // (`part`), its ornate drawing keeps it
  return useSyncExternalStore(subscribe, shown, shown) ? <Suspense fallback={part ? ornate : <div className="dt-screen" />}>{ink}</Suspense> : ornate
}

/** For a screen whose state lives in its ornate component: that component stays the one that keeps the state, and where it is
 *  about to draw it asks for the reader's other drawing of it, which the ink screen (theme/<screen>/) provides:
 *    const draw = import.meta.env.VITE_THEME_INK === 'on' ? useContext(InkDraw).tasbih : undefined
 *    if (import.meta.env.VITE_THEME_INK === 'on' && draw) return draw({ … })
 *  A context, not a prop: without the switch the component keeps no parameter of it, so its build is the one before it. */
export type InkDrawings = {
  tasbih: (v: TasbihView) => ReactNode
  calendar: (v: CalendarPage) => ReactNode
  mosques: (v: MosquesPage) => ReactNode
  qibla: (v: QiblaPage) => ReactNode
  suras: (v: QuranIndexView) => ReactNode
  /** The books' spines sized for their other look (their titles, colours and order the shelves' own). */
  shelves: fitShelves
  /** «رمضان»'s sections, each of which keeps its own state (daily/ramadan/parts/RamadanParts.tsx). */
  iftar: (v: IftarDraw) => ReactNode
  fasting: (v: FastingDraw) => ReactNode
  khatma: (v: KhatmaDraw) => ReactNode
}
export const InkDraw = /* @__PURE__ */ createContext<Partial<InkDrawings>>({})

/** For what the shared parts ask of the style (ink-parts.tsx). */
export { isInk, isInkNight, isInkPage, subscribe }
