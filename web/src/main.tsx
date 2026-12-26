// First: inside the iOS/Android app, the offline layer must stand before any module reads the API (reply 0033 §ب3).
import './native/boot'
// The first screen's style sheets in their order (styles/boot-css-web.ts; in the app's build, main-native.tsx's list).
import './styles/boot-css-web'
import '@fontsource/ibm-plex-sans-arabic/400.css'
import '@fontsource/ibm-plex-sans-arabic/500.css'
import '@fontsource/ibm-plex-sans-arabic/600.css'
import '@fontsource/ibm-plex-sans-arabic/700.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { loadPack } from './i18n/pack-load'
import { isAndroid, isNative } from './native/platform'
import { watchKeyboardViewport } from './components/keyboard-viewport'
import { PageStands } from './components/PageStands'
import { initialLang, initialWorld } from './settings'
import { langDir } from '../../shared/langs'
import { activateWorld } from './anylang/overlay'
import { loadReadyUi, readyUi } from './anylang/ready-ui'
import './styles/amiri-text.css'
// Bengali and Devanagari shipped with the app, first in the interface stack of bn and hi (add-on 0072-add58 §2).
import './styles/fonts-bnhi.css'
// Amharic, Gujarati, Kannada, Punjabi and N'Ko reach the system's fonts, not system-ui (add-on 0072-add60 §7).
import './styles/fonts-add60.css'
import './styles/tokens.css'
import './styles/app.css'
import './styles/v2-shell.css'
// Last of the global styles: the few boxes widened for text at 200% (add-on 0072-add34 §ب3).
import './styles/larger-text.css'

// No service worker in the iOS/Android app (reply 0033 §ب2): the native build has none (vite.config.ts), and any
// registration the web view might hold is removed.
if (isNative()) void navigator.serviceWorker?.getRegistrations().then((rs) => rs.forEach((r) => void r.unregister()), () => {})
// On the web, a first visit reads the reader's language before the service worker holds anything: its files are read once more
// through it, so the next opening without a connection has them (vite.config.ts, lang-*).
else
  navigator.serviceWorker?.addEventListener(
    'controllerchange',
    () => performance.getEntriesByType('resource').forEach((e) => /\/assets\/lang-[^/]+\.js$/.test(e.name) && void fetch(e.name).catch(() => undefined)),
    { once: true },
  )

// The status area keeps the page's own paper or sky while the keyboard is up (CLAUDE.md §8 «حتى لا يتكرر» 4;
// components/keyboard-viewport.ts): the column follows the visual viewport, the document is never lifted under the clock.
// Not in Android's app, whose window the phone itself makes shorter: its newer web views (Chrome 145 on Android 17) take the keyboard
// off twice for a moment, 242 points of 578, and a page held to that lost the question's field under the keyboard (25 December 2026).
if (!isAndroid()) watchKeyboardViewport()

const start = () => {
  // The interface's faces asked for as the app begins to draw, not once its first words are laid out: in by the first drawing, no
  // line changes its height under the reader («مواقيت الصلاة» on a first visit stood a line lower until they came). Nothing waits for
  // them; and they come after the language's own words, which the first drawing does wait for (a first visit on a slow line).
  for (const w of [400, 500, 600]) void document.fonts?.load(`${w} 16px 'IBM Plex Sans Arabic'`, langDir(initialLang()) === 'rtl' ? 'ا a' : 'a').catch(() => undefined)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PageStands>
        <App />
      </PageStands>
    </StrictMode>,
  )
}
// The iOS simulator's approval shots of the date card's sky, in test builds only (VITE_SKY_TEST=1; sky-test.ts); with
// VITE_THEME_INK=on, «حبر» marked after the shot's day and settings are set, as in the app (the simulator's shots of it).
if (import.meta.env.VITE_SKY_TEST)
  void (
    import.meta.env.VITE_THEME_INK === 'on'
      ? import('./sky-test').then((m) => m.applySkyTest()).then(() => import('./theme/ink-runtime').then((m) => m.startInk(), () => undefined))
      : import('./sky-test').then((m) => m.applySkyTest())
  ).finally(start)
// And the calendar's shots (reply 0062; VITE_CAL_TEST=1; cal-test.ts).
else if (import.meta.env.VITE_CAL_TEST) void import('./cal-test').then((m) => m.applyCalTest()).finally(start)
// A later language's strings before the first screen (a file of the app; web/src/i18n/pack-load.ts).
// A world language (add-on 0072-add179 §1): its stored interface at once, from the device (no network).
else {
  activateWorld(initialWorld())
  const w0 = initialWorld()
  // «حبر» (VITE_THEME_INK=on only; theme/ink-runtime.ts): the reader's style marked on the root before the first render,
  // and «حبر»'s sheets first when it is the choice. Off, this folds to the line as it was.
  void (
    import.meta.env.VITE_THEME_INK === 'on'
      ? Promise.all([loadPack(initialLang()), w0 && readyUi(w0) ? loadReadyUi(w0) : null, import('./theme/ink-runtime').then((m) => m.startInk(), () => undefined)])
      : Promise.all([loadPack(initialLang()), w0 && readyUi(w0) ? loadReadyUi(w0) : null])
  ).finally(start)
}
