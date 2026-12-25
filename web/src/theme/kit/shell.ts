// A reader's page (/quran/ward and its sisters) stands in the shell's own scroller, under the app's bar (App.tsx), where a
// daily screen has the whole column. While a page of «حبر» is on it, the bar goes out of sight and that scroller gives the
// page its whole room (kit.css .ik-out, .ik-host), so the head stands under the clock and the words move in the kit's own
// scroller, as on every other page; both are put back as the page is left. Two classes on the shell's elements, nothing
// more: React writes their `class` once and never again. The page is given `inMain` (Page.tsx), being inside a main already.
import { useLayoutEffect } from 'react'

export function useWholeShell() {
  useLayoutEffect(() => {
    const host = document.querySelector('.column > main.scroll')
    const bar = document.querySelector('.column > .topbar')
    host?.classList.add('ik-host')
    bar?.classList.add('ik-out')
    return () => {
      host?.classList.remove('ik-host')
      bar?.classList.remove('ik-out')
    }
  }, [])
}
