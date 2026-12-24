// Android's back button (reply 0066: one step inside the app, never a sudden close), mounted by NativeDevice.tsx in the
// Android app only. Capacitor's own handling goes back in the web view's history, and an ayah or a sheet does not add a
// step there (Quran.tsx replaces the path), so it left the sura with its ayah open. Here, in order:
//   - an open sheet (a <dialog>) closes, as Esc closes it: its own close handler updates the app (Sheet.tsx, V2Sheet);
//   - on the welcome page, the app goes to the background as Android apps do, kept as it is;
//   - «حول» (the bar's About, a #about over the page under it): the page before, or that page when it is the first;
//   - an answer on the home page's address: back to the home page, as its own «سؤال جديد» does (App.tsx, new-chat);
//     before 10 Dec (Testers Community report) the app went to the background from an answer and from «حول»;
//   - on the home page itself, the app goes to the background, with no question asked;
//   - on any other page, the page before, or the home page when the app was opened on this one.
import { App } from '@capacitor/app'
import { navigate } from '../../quran/route'

export function installAndroidBack(): () => void {
  const h = App.addListener('backButton', ({ canGoBack }) => {
    const sheet = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop()
    if (sheet) {
      const ev = new Event('cancel', { cancelable: true })
      sheet.dispatchEvent(ev)
      if (!ev.defaultPrevented) sheet.close()
      return
    }
    if (document.querySelector('.wl')) return void App.minimizeApp()
    if (location.hash) {
      if (canGoBack) return history.back()
      location.hash = ''
      return
    }
    if (location.pathname === '/') {
      const fresh = document.querySelector<HTMLElement>('[data-testid="new-chat"]')
      if (fresh) return fresh.click()
      return void App.minimizeApp()
    }
    if (canGoBack) return history.back()
    navigate('/', { replace: true })
  })
  return () => void h.then((x) => x.remove())
}
