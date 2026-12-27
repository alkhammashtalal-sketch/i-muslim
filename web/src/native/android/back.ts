// Android's back button (reply 0066: one step inside the app, never a sudden close), mounted by NativeDevice.tsx in the
// Android app only. Capacitor's own handling goes back in the web view's history, and an ayah or a sheet does not add a
// step there (Quran.tsx replaces the path), so it left the sura with its ayah open. Here, in order:
//   - an open sheet (a <dialog>) closes, as Esc closes it: its own close handler updates the app (Sheet.tsx, V2Sheet);
//   - on «يتوفر إصدار جديد», which stands over whatever else is open, the button is its «لاحقًا» (before 25 Dec the app went
//     to the background and the page stood there at the return); the update that must be taken has none, and the app goes to
//     the background, on whatever page it stands: nothing under it closes or goes back unseen;
//   - what covers the page and is no <dialog> (the sky opened whole and a star's card, the looks' builder, the tasbih's
//     focus, the tip under a tafsir) closes by its own Esc: each carries data-back. Before 24 Dec the app went to the
//     background over an open sky, and the tasbih's focus was left with its page. The welcome and the first journey have no
//     Esc and no such mark;
//   - on the welcome page, the app goes to the background as Android apps do, kept as it is;
//   - «حول» (the bar's About, a #about over the page under it): the page before, or that page when it is the first;
//   - an answer, on the home page's address or on /ask («اسأل» in the premium design): the conversation is cleared, as
//     its own «سؤال جديد» does, and the page under it shows (the home page, or the start screen of «اسأل»). App.tsx marks
//     it on the shell (data-answer) in both designs and clears it on ANSWER_BACK; before 24 Dec this pressed the first
//     design's button, which the premium header does not have. Before 10 Dec (Testers Community report) the app went to
//     the background from an answer and from «حول»;
//   - on the home page itself, the app goes to the background, with no question asked;
//   - on any other page, the page before, or the home page when the app was opened on this one.
import { App } from '@capacitor/app'
import { navigate } from '../../quran/route'

/** Asks App.tsx to clear the open conversation (its «سؤال جديد»). */
export const ANSWER_BACK = 'muslim:answer-back'

export function installAndroidBack(): () => void {
  const h = App.addListener('backButton', ({ canGoBack }) => {
    const sheet = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop()
    if (sheet) {
      const ev = new Event('cancel', { cancelable: true })
      sheet.dispatchEvent(ev)
      if (!ev.defaultPrevented) sheet.close()
      return
    }
    // the last drawn is the one seen: an update's page may stand over the question of the occasion's icon (App.tsx)
    const update = [...document.querySelectorAll<HTMLElement>('.up-page')].pop()
    if (update) {
      const later = update.querySelector<HTMLElement>('.up-later')
      return later ? later.click() : void App.minimizeApp()
    }
    const over = [...document.querySelectorAll<HTMLElement>('[data-back]')].pop()
    // a layer of several steps names its own arrow in the mark (the builder past its first step): the button does as it
    const arrow = over?.dataset?.back?.startsWith('.') ? over.querySelector<HTMLElement>(over.dataset.back) : null
    if (arrow) return arrow.click()
    if (over) return void over.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    if (document.querySelector('.wl')) return void App.minimizeApp()
    if (location.hash) {
      if (canGoBack) return history.back()
      // the first entry: replaced, not pushed, or the next back would open «حول» again without end
      navigate(location.pathname, { replace: true })
      window.dispatchEvent(new Event('hashchange'))
      return
    }
    if (/^\/(ask\/?)?$/.test(location.pathname) && document.querySelector('.shell[data-answer]'))
      return void window.dispatchEvent(new Event(ANSWER_BACK))
    if (location.pathname === '/') return void App.minimizeApp()
    if (canGoBack) return history.back()
    navigate('/', { replace: true })
  })
  return () => void h.then((x) => x.remove())
}
