// «حجم الخط: حسب إعداد الجوال» (reply 0047 §3). On the iPhone the WebView's system font style -apple-system-body
// follows the phone's Text Size (Dynamic Type), 17 px at the default. The middle step («حسب إعداد الجوال») sets the
// root size to that ratio, kept between 100% and 200%: Apple's «Larger Text» label asks for text that grows to 200%
// (add-on 0072-add34 §ب3; it was 135% before), reached at the accessibility size AX3 (40 px), and the clipping test
// passes up to it (v2-fit-sweep, 100%–200%). «صغير» and «كبير» stay fixed steps. Where the style is unknown (not WebKit) the ratio is 1, and the browser's own root size holds.
// Read again when the app comes back to the front, since the setting is changed outside it.
// On Android the app's own part says the phone's size (native/android/phone-text.ts), and it is given to the page the same way; and
// there «صغير» and «كبير» grow with the phone too (--phone-step), for its web view multiplied them from the start, and a choice kept on
// the phone must not shrink by an update. «كبير» stops at 200%, the largest the pages are tried at.
import { androidTextScale } from './native/android/phone-text'

/** -apple-system-body at the phone's default Text Size («Large»). */
export const BODY_DEFAULT_PX = 17
export const PHONE_SCALE_MIN = 1
export const PHONE_SCALE_MAX = 2
/** What «كبير» may still be multiplied by: 118.75% × it is 200%. */
export const PHONE_STEP_MAX = 1.684

/** The root size ratio for a body size in px: the phone's ratio to its default, within 100%–200%. */
export function phoneScale(px: number | null): number {
  if (px === null || !Number.isFinite(px) || px <= 0) return 1
  const r = Math.round((px / BODY_DEFAULT_PX) * 1000) / 1000
  return Math.min(PHONE_SCALE_MAX, Math.max(PHONE_SCALE_MIN, r))
}

/** The phone's body text size in px from a hidden probe in -apple-system-body, or null where that style is unknown. */
export function readBodyPx(doc: Document = document): number | null {
  if (typeof CSS === 'undefined' || !CSS.supports?.('font', '-apple-system-body') || !doc.body) return null
  const el = doc.createElement('span')
  el.dataset.textProbe = ''
  el.setAttribute('aria-hidden', 'true')
  el.style.cssText = 'font: -apple-system-body; position: absolute; visibility: hidden; pointer-events: none'
  el.textContent = 'م'
  doc.body.appendChild(el)
  const px = parseFloat(getComputedStyle(el).fontSize)
  el.remove()
  return Number.isFinite(px) ? px : null
}

/** Sets --phone-scale on the root (tokens.css: the middle step is 100% × it) and returns it; in the Android app --phone-step also, of
 *  the two other steps. */
export function applyPhoneScale(doc: Document = document): number {
  const told = androidTextScale()
  const s = phoneScale(told === null ? readBodyPx(doc) : told * BODY_DEFAULT_PX)
  const root = doc.documentElement.style
  // Only on a change: the same value again would still restyle the page on each return to the front.
  const put = (name: string, v: number) => {
    if (root.getPropertyValue(name) !== String(v)) root.setProperty(name, String(v))
  }
  put('--phone-scale', s)
  if (told !== null) put('--phone-step', Math.min(s, PHONE_STEP_MAX))
  return s
}

/** A text's size reckoned from sizes the page was read for (getComputedStyle), as it is written back: in rem. The Android
 *  web view puts the phone's text size on every size written, px and rem alike, and has it in every size read, the root's
 *  too (16 px read as 20.8 at 130 %, relay/w1/0066-report.md): written in px it was on it twice. So in the apps before 1.4.0, whose web
 *  view did that by itself (PhoneTextPlugin.java). The same size elsewhere. */
export const inRem = (px: number, root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) => `${px / root}rem`

/** Follows the phone's Text Size: now, and each time the app is shown again. Returns the stop. */
export function followPhoneTextSize(): () => void {
  applyPhoneScale()
  const again = () => {
    if (document.visibilityState === 'visible') applyPhoneScale()
  }
  document.addEventListener('visibilitychange', again)
  window.addEventListener('pageshow', again)
  window.addEventListener('focus', again)
  return () => {
    document.removeEventListener('visibilitychange', again)
    window.removeEventListener('pageshow', again)
    window.removeEventListener('focus', again)
  }
}
