// The Android app's status and navigation bars (reply 0066), set by the welcome page as it opens and closes. The app
// draws edge to edge on every Android version (MainActivity.java, as Android 15+ does anyway):
//   - a web view of 140 or newer (what phones that update it from Google Play have) gets the bars' heights as
//     env(safe-area-inset-*) from Capacitor's SystemBars, and the page goes under the transparent bars as on the iPhone;
//   - an older web view gets the page between the bars instead (Capacitor pads around it), so the bars show the window's
//     background, which AndroidBarsPlugin.java sets: the welcome page's sky on that page, elsewhere the sky's first
//     colour at the top (tokens.css --sky) and the paper at the bottom (--bg), as the pages themselves are.
// The bars' icons follow: light over the dark (the welcome page's painting, the night, lapis), dark over the paper; the status
// bar's by the clock's one owner (native/status-bar.ts), as on the iPhone, which calls this for the navigation bar's and
// for the two colours. The iPhone app and the browser never call this.
import { registerPlugin, SystemBars, SystemBarsStyle, SystemBarType } from '@capacitor/core'
import { isAndroid } from '../platform'
import type { Ends, Ground } from '../status-bar'

/** web/android …/values/colors.xml launch_welcome_sky, the first stop of --sky, and --bg (tokens.css). */
export const WELCOME_SKY = '#182C57'
export const SKY_TOP = '#9FC0E8'
export const PAPER = '#F6F4EF'

type Box = { x: number; y: number; w: number; h: number }
const AndroidBars = registerPlugin<{
  setBehind(o: { top: string; bottom: string }): Promise<void>
  cutout(): Promise<{ rects: Box[]; width: number; height: number }>
}>('AndroidBars')

/** The bars for what is at the screen's top and at its foot: each its own colour where the page gives it (the home's lapis),
 *  else the night's or the paper's; nothing outside the Android app. */
export async function androidBars({ ground, foot = ground, top, bottom }: Ends & { ground: Ground }): Promise<void> {
  if (!isAndroid()) return
  // The styles first: Capacitor's SystemBars.setStyle puts the theme's window background back (SystemBars.java). The status
  // bar's with the navigation bar's, though its owner has told StatusBar: at every change of the configuration (the phone
  // turned, its dark theme come at sunset, the screen split) SystemBars puts back the last style IT was told, after
  // StatusBar's own; that was the theme's at the launch, and the clock was black on the lapis until the page's top changed.
  const icons = (g: Ground, bar: SystemBarType) => SystemBars.setStyle({ style: g === 'night' ? SystemBarsStyle.Dark : SystemBarsStyle.Light, bar }).catch(() => undefined)
  // Sent together, in this order, and the phone does them in it: with the colours sent only once it had answered for the letters, a
  // busy phone had the clock white on the paper of the page before until then (2.7 s on the emulator of 27 December 2026).
  await Promise.all([
    icons(ground, SystemBarType.StatusBar),
    icons(foot, SystemBarType.NavigationBar),
    AndroidBars.setBehind({ top: top ?? (ground === 'night' ? WELCOME_SKY : SKY_TOP), bottom: bottom ?? (foot === 'night' ? WELCOME_SKY : PAPER) }).catch(() => undefined),
  ])
}

/** The display's cutouts (B8, relay/w1/topics/welcome-flower-arch.md item 3): the system's DisplayCutout bounding rects in
 *  the web view's CSS px (AndroidBarsPlugin.java cutout()), and the web view's size; none outside the Android app, on
 *  Android before 9, or when the call fails. The welcome page hangs its lantern's chain from a punch hole in the middle. */
export async function androidCutouts(): Promise<{ rects: Box[]; width: number; height: number }> {
  const none = { rects: [], width: 0, height: 0 }
  if (!isAndroid()) return none
  return AndroidBars.cutout().catch(() => none)
}
