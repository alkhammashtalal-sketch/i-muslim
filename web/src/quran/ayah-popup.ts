// The ayah-end marks' «opens a panel» hint, left out in the Android app (morning-1.2 §6 item 6; device report
// relay/w1/0072-review-queue/integration-1.2/README.md, item 3). Android 10's WebView 74 turns `role="button"` with
// `aria-haspopup` into a pop-up button, which TalkBack announces as «Spinner» (a drop-down list), not a button; TalkBack
// says nothing for «dialog» on the newer engines either. iOS and the browser keep the hint exactly as before (CLAUDE.md §14).
import { isAndroid } from '../native/platform'

/** `aria-haspopup` for a control that opens the ayah's panel: 'dialog', or nothing in the Android app. */
export const ayahPopup = (): 'dialog' | undefined => (isAndroid() ? undefined : 'dialog')
