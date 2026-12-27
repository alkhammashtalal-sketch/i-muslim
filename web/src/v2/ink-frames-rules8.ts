// The framed texts and icons the audits on ramadan-148 found off their frame's middle (CLAUDE.md §8 «التوسيط البصري»,
// Talal 3 Dec 09:43; item rules8-1224: relay/w1/0072-review-queue/occasions-boards/README.md and
// design-audit/design-system/impl/after-merge/ink-rules.txt), centred by their ink with the app's own measure
// (ink-nudge.ts watchNudge through use-ink.ts, read lazily, so nothing of it is read before the first screen). Each
// frame by its letters as drawn in the reader's language, so no constant in a style sheet is needed for any of the 32.
// The e2e is web/e2e/rules8-1224.spec.ts (ar, en, ur, fr).
import type { InkAxes } from './ink-centre'

/** «يومك»'s header over the lapis: «العربية» (its words, 2.5 px low), both ways. The settings' icon is in its circle's
 *  middle already (13.7 / 13.7 px by the e2e's measure), so the first screen moves no more than it must. */
export const HEAD_INK: Record<string, InkAxes> = { '.mh-lang': 'both' }
/** The occasion's line under the date («✦ عيد الفطر بعد ٢٢ يومًا», 2–3 px low), both ways. */
export const OCC_INK: Record<string, InkAxes> = { '.mh-occ': 'both' }
/** A section's title in its band's cartouche («الصلاة القادمة», 4.4 px high in Amiri), up and down. */
export const BAND_INK: Record<string, InkAxes> = { '.mh-band-h': 'y' }
/** The bar's language button on every page under the short sky (the globe and «العربية», 2 px low). */
export const BAR_INK: Record<string, InkAxes> = { '.v2-lang-pill': 'both' }
/** On every page inside the app's shell (the mushaf's reader, the ayah's sheet and the other sheets on the body have lists of their own or none): a hadith's grade, «مطابق للمصدر», the translation's name, and the choices and buttons with no list of
 *  their own, 1 to 4 px off as the Mac's rules check found them (rules-screens-1225, 27 December 2026). One watch, on the app's shell. An
 *  element that a page's own list names too has the same axes in both (worker/test/rules8-1224.test.ts). A grade or a badge drawn as a plain
 *  word is left on its line (ink-nudge.ts FRAMED). */
export const PAGE_INK: Record<string, InkAxes> = {
  '.grade-badge': 'y',
  '.tool-badge': 'y',
  '.badge': 'y',
  '.v2-pill': 'y',
  '.tool-btn': 'both',
  '.segmented button': 'both',
  // «حبر» has its own for these (theme/kit/frames.ts, theme/reader/SheetFrames.tsx), and its home stands aside
  ...Object.fromEntries(
    (
      [
        ['.rdd-mushaf', 'y'],
        ['.ms-row', 'y'],
        ['.btn-quiet', 'both'],
        ['.rd-primary', 'both'],
        ['.rd-secondary', 'both'],
        ['.rd-source', 'y'],
        ['.rd-chip', 'both'],
        ['.rd-tabs > button', 'both'],
        ['.v2-chip', 'both'],
        ['.dt-chip', 'both'],
        ['.tool-chip', 'both'],
        ['.tool-badge-tr', 'y'],
        ['.dt-linkrow > span:not(.wd-seal)', 'y'],
        ['.rmh-seg button', 'both'],
        ['.nm-list a', 'y'],
        ['.lsn-frame .stepper .btn', 'both'],
      ] as const
    ).map(([sel, axes]) => [`:root:not([data-style='ink']) ${sel}`, axes]),
  ),
}
/** «اللغة», in both styles: a row's name with its line (every script stands otherwise in its line: Assamese 6.8 px high, Spanish 3.6 low) and
 *  its badges, up and down. A locked first screen: the coordinator's yes of 27 December 2026 11:40 (item 37), the size, the colours and the
 *  order as they were; its references are taken with the others. */
export const LANG_INK: Record<string, InkAxes> = { '.lp-text': 'y', '.lp-badge': 'y' }
/** «المكتبة»: «اقرأ» and «افتح المصدر» with their icons (3.5 px off, low in Arabic and high in Latin letters). */
export const LIB_INK: Record<string, InkAxes> = { '.lib-actions .sr-btn': 'both' }
/** «المصادر»: each row's name and line together in the row (3 to 6 px low), up and down (their start kept). */
export const SOURCES_INK: Record<string, InkAxes> = { '.sr-row': 'y' }
/** The day's screens (Screen.tsx: the prayer times, the qibla, the calendar, the goals, the mosques…): every button
 *  both ways («شغّل البوصلة» 1.3 to 1.5 px low in Urdu and French), «الآن» in its tag (French 0.9 px low) and the
 *  sources' lines under the prayer times, up and down («سنتِ مؤکدہ» 1.5 px low). */
export const DAILY_INK: Record<string, InkAxes> = { '.dt-btn': 'both', '.dt-now-tag': 'both', '.dt-source': 'y' }
/** «المصحف»'s shortcuts, each an icon over its words: the two moved together (ink-centre.ts watchInk, the tile's padding
 *  reading --ink-y in quran/quran-ink.css), so the icon stays over its words («Saved», «Reciters» 2 to 4 px high). */
export const QURAN_INK: Record<string, InkAxes> = { '.rd-shortcut': 'y' }
