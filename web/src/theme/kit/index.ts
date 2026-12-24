// «العدّة»: every piece a screen of «حبر» is made of (design-system-ink.md §4; all-pages-1224.md §1), in the style's own lazy
// chunks alone: a screen under web/src/theme/ imports them from here, and the rest of the app reaches that screen by
// one lazy import behind VITE_THEME_INK (v2/in-style.tsx). Off the switch, none of it is in the build.
//   <InkPage title testId end? onBack? frames? foot? pinned?>   the head, the page's scroller, and what stays at the
//   screen's foot or at the scroller's top
//   <InkHeadpiece>, <InkDivider/>, <InkFrame small?>, <InkRing size?>, <InkStar size? now?>, <InkMark/>   the five
//   pieces' places
//   <InkSection count?>, <InkList>, <InkRow title sub? value? lead? onClick?>, <InkSub>, <InkTime full bare>
//   <InkSegments>, <InkChips>/<InkChip on>, <InkButton kind? gold?>, <InkIconButton label ring?>, <InkSwitch>, <InkSearch>
//   dayArc() and <InkDayArc>   the arc of the day or the night
//   useInkVariant()   'day' | 'night', as the root shows it now
export { InkPage } from './Page'
export { InkDivider, InkFrame, InkHeadpiece, InkMark, InkRing, InkStar } from './art'
export { InkButton, InkChevron, InkChip, InkChips, InkIconButton, InkList, InkRow, InkSearch, InkSection, InkSegments, InkSub, InkSwitch, InkTime } from './parts'
export { InkDayArc } from './DayArc'
export { dayArc, type ArcDay, type ArcKey, type DayArc } from './day-arc'
export { useInkVariant } from './use-variant'
export { KIT_FRAMES } from './frames'
