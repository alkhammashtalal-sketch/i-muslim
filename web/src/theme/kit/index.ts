// «العدّة»: every piece a screen of «حبر» is made of (design-system-ink.md §4; all-pages-1224.md §1), in the style's own lazy
// chunks alone: a screen under web/src/theme/ imports them from here, and the rest of the app reaches that screen by
// one lazy import behind VITE_THEME_INK (v2/in-style.tsx). Off the switch, none of it is in the build.
//   <InkPage title testId end? onBack? frames? foot? pinned?>   the head, the page's scroller, and what stays at the
//   screen's foot or at the scroller's top
//   <InkHeadpiece>, <InkDivider/>, <InkFrame small?>, <InkStar size? now?>, <InkMark/>   the five pieces' places
//   <InkSection count?>, <InkList>, <InkRow title sub? value? lead? onClick?>, <InkSub>, <InkTime full bare>
//   <InkSegments>, <InkChips>/<InkChip on>, <InkButton kind? gold?>, <InkIconButton label>, <InkSwitch>, <InkSearch>
//   dayArc() and <InkDayArc>   the arc of the day or the night
//   useInkVariant()   'day' | 'night', as the root shows it now
//   useWholeShell()   a reader's page given the whole screen, with <InkPage inMain>
//   <InkBar value>    a thin bar, how much of something is done; <InkTick>, <InkBell>, <InkLock> …   the line icons
//   <InkLink href?>, <InkCheck on>, <InkPrivacy>   a text link, a row's round check, the privacy line
//   <InkPrayer p>     a prayer's small drawing
export { InkPage } from './Page'
export { InkDivider, InkFrame, InkHeadpiece, InkMark, InkStar } from './art'
export { InkButton, InkChevron, InkChip, InkChips, InkIconButton, InkList, InkRow, InkSearch, InkSection, InkSegments, InkSub, InkSwitch, InkTime } from './parts'
export { InkDayArc } from './DayArc'
export { dayArc, type ArcDay, type ArcKey, type DayArc } from './day-arc'
export { useInkVariant } from './use-variant'
export { KIT_FRAMES } from './frames'
export { useWholeShell } from './shell'
export { InkBell, InkBook, InkCross, InkLock, InkOut, InkPlus, InkTick } from './icons'
export { InkBar } from './bar'
export { InkCheck, InkLink, InkPrivacy } from './links'
export { InkPrayer } from './prayer-icons'
