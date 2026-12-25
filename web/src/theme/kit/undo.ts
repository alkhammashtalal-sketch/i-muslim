// What a press did at once, and «تراجع» beside it for five seconds (all-pages-1224.md §4 6: no question before): the app's own toast
// (v2/home/sky/look-toast.ts) drawn as «حبر»'s (kit.css .ik-toast). The plan of the new Muslim, a bookmark taken off, a count begun
// again.
import type { Lang } from '../../../../shared/api'
import { langDir } from '../../../../shared/langs'
import { showLookToast } from '../../v2/home/sky/look-toast'
import { SKY_TEXT } from '../../v2/home/sky/strings'

const UNDO_MS = 5000

/** `said`: what was done, in the page's language; `undo`: puts it back. `over`: what stands at the page's foot in place of the app's
 *  floating bar, for the toast to stand over it and cover none of its buttons. */
export function inkUndo(said: string, undo: () => void, lang: Lang, over = '.v2-nav') {
  showLookToast({ text: said, undo: SKY_TEXT[lang].undo, onUndo: undo, dir: langDir(lang), lang, ms: UNDO_MS, className: 'ik-toast' })
  const foot = document.querySelector(over)?.getBoundingClientRect()
  if (foot?.height && foot.top < innerHeight - 8) document.querySelector<HTMLElement>('.ik-toast')?.style.setProperty('bottom', `${Math.round(innerHeight - foot.top) + 12}px`)
}
