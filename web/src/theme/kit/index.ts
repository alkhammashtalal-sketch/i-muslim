// «العدّة»: every piece a screen of «حبر» is made of (design-system-ink.md §4; all-pages-1224.md §1), in the style's own lazy
// chunks alone: a screen under web/src/theme/ imports them from here, and the rest of the app reaches that screen by
// one lazy import behind VITE_THEME_INK (v2/in-style.tsx). Off the switch, none of it is in the build.
//   <InkPage title testId end? onBack? frames? foot? pinned?>   the head, the page's scroller, and what stays at the
//   screen's foot or at the scroller's top
//   <InkHeadpiece>, <InkDivider/>, <InkFrame small?>, <InkRing size?>, <InkStar size? now?>, <InkMark/>   the five
//   pieces' places; <InkFramed of> the frame round texts a part of the page draws by itself, <InkMarks of> the small star
//   before its sections' names
//   <InkSection count?>, <InkList>, <InkRow title sub? value? lead? onClick?>, <InkSub>, <InkTime full bare>
//   <InkSegments>, <InkTabs> (the same, each a page), <InkTabList> (words over a hairline, a gold line under the one shown), <InkChips>/<InkChip on>, <InkButton kind? gold?>, <InkIconButton label ring?>, <InkSwitch>, <InkSearch>
//   dayArc() and <InkDayArc>   the arc of the day or the night
//   useInkVariant()   'day' | 'night', as the root shows it now
//   useWholeShell()   a reader's page given the whole screen, with <InkPage inMain>
//   <InkBar value>    a thin bar, how much of something is done; <InkTick>, <InkBell>, <InkLock> …   the line icons
//   <InkLink href?>, <InkCheck on>, <InkPrivacy>   a text link, a row's round check, the privacy line
//   <InkPrayer p>     a prayer's small drawing
//   <InkSettings/>    the settings at the head's end, for a page that takes the whole shell
//   inkUndo(said, undo, lang)   what a press did at once, and «تراجع» beside it for five seconds
//   useInitials()     the first letters of the reciters with no photo, each in the middle of its circle by its ink
export { InkPage } from './Page'
export { InkDivider, InkFrame, InkFramed, InkHeadpiece, InkMark, InkMarks, InkRing, InkStar } from './art'
export { InkButton, InkChevron, InkChip, InkChips, InkIconButton, InkList, InkRow, InkSearch, InkSearchBox, InkSection, InkSegments, InkSub, InkSwitch, InkTabList, InkTabs, InkTime } from './parts'
export { InkDayArc } from './DayArc'
export { dayArc, type ArcDay, type ArcKey, type DayArc } from './day-arc'
export { useInkVariant } from './use-variant'
export { KIT_FRAMES } from './frames'
export { useWholeShell } from './shell'
export { InkBell, InkBook, InkCross, InkLock, InkOut, InkPause, InkPlay, InkPlus, InkTick } from './icons'
export { InkBar } from './bar'
export { InkNum } from './num'
export { placeInitials, useInitials } from './initials'
export { InkCheck, InkLink, InkPrivacy } from './links'
export { InkPrayer } from './prayer-icons'
export { InkSettings } from './settings'
export { inkUndo } from './undo'
