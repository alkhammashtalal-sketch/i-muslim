// The launch screen held until the first view is drawn (0049 ب): on iOS the launch screen is the welcome page's painting
// without its words (LaunchScreen.storyboard), and @capacitor/splash-screen keeps it over the web view until the app
// says it is ready, so the painting does not give way to a bare sky before the welcome page comes over it. Hidden at
// once, no fade: the page under it is the same painting with the words. capacitor.config.ts hides it by itself after a
// few seconds should this never be called.
import { isNative } from './platform'

let done = false
/** The fixed limit (add-on 0072-add29 §4): the launch screen goes after this, whatever else fails or waits (a font, an
 *  image, the network). Native too: capacitor.config.ts launchShowDuration 4000 with launchAutoHide. */
export const LAUNCH_LIMIT_MS = 3800
if (isNative() && typeof window !== 'undefined') window.setTimeout(() => launchReady(), LAUNCH_LIMIT_MS)
export function launchReady() {
  if (done || !isNative()) return
  done = true
  // For the launch screen that stands under the splash's on iOS (AppViewController.swift launchCover): it goes now too.
  ;(window as unknown as { __muslimLaunched?: boolean }).__muslimLaunched = true
  void import('@capacitor/splash-screen').then(({ SplashScreen }) => SplashScreen.hide({ fadeOutDuration: 0 })).catch(() => undefined)
}
