// Where a widget's tap lands (add-on 0072-add247 §1.1): every widget, and every area inside it, opens the item it shows,
// with the page it was on (…?wp=<page>, 1-based), never just the app. The links are built by the widgets
// (web/ios/App/MuslimWidgets/Paging.swift MWLink, PagedViews.swift) from the app's file (widget-data.ts, widget-more.ts,
// widget-names.ts, widget-adhkar.ts); NativeDevice.tsx opens them, and the pages read their part:
//   imuslim://today/qudsi/12?wp=2              the qudsi of the day, whole, on its own page
//   imuslim://today/name/5?part=meaning&wp=3   this name, at the part the widget showed
//   imuslim://hadith/5503?wp=2                 this hadith
//   imuslim://quran/2/255?wp=1                 this ayah
//   imuslim://today/salaf/7?wp=1               this saying
//   imuslim://mawaqif/travel?i=3&wp=5          this category of adhkar, at this dhikr
//   imuslim://card/shareAjr                    a card of «يومك», opened in place (open-card.ts)
import { parseRoute, type Route } from '../quran/route'

export type WidgetTarget =
  | { kind: 'qudsi'; n: number }
  | { kind: 'name'; n: number; part: string | null }
  | { kind: 'hadith'; id: string }
  | { kind: 'ayah'; sura: number; aya: number }
  | { kind: 'salaf'; n: number }
  | { kind: 'mawaqif'; id: string; item: number | null }
  | { kind: 'card'; id: string }
  | { kind: 'page'; path: string }

/** The parts of the name's page a widget page may show, and the element of the page that holds each (NameCard.tsx). */
export const NAME_PART_SELECTOR: Record<string, string> = {
  ayah: '[data-part="ayah"]',
  hadith: '[data-part="hadith"], [data-part="meaning-hadith"]',
  meaning: '[data-part="tafsir"], [data-part^="quoted-"], [data-part="quote"]',
  reading: '[data-testid="name-day-readings"]',
}

const int = (x: string | null) => (x && /^\d{1,4}$/.test(x) ? Number(x) : null)

/** The widget page a link carries (1-based), or null. */
export const widgetPageOf = (search: string) => int(new URLSearchParams(search).get('wp'))

/** The name's part a link asks for, when it is one the page has. */
export function namePartOf(search: string): string | null {
  const p = new URLSearchParams(search).get('part')
  return p && p in NAME_PART_SELECTOR ? p : null
}

/** The dhikr of a category a link asks for (0-based), or null. */
export const mawaqifItemOf = (search: string) => int(new URLSearchParams(search).get('i'))

/** A widget's link → the item it opens, with its page. Pure; null for a link that is not the app's. */
export function widgetTarget(url: string): { target: WidgetTarget; route: Route; path: string; page: number | null } | null {
  const m = /^imuslim:\/\/([^?#]*)(\?[^#]*)?/.exec(url)
  if (!m) return null
  const pathname = `/${m[1].replace(/^\/+/, '')}`.replace(/\/+$/, '') || '/'
  const search = m[2] ?? ''
  const route = parseRoute(pathname)
  const page = widgetPageOf(search)
  const path = pathname + search
  let x: RegExpExecArray | null
  let target: WidgetTarget
  if ((x = /^\/today\/qudsi\/(\d{1,3})$/.exec(pathname))) target = { kind: 'qudsi', n: Number(x[1]) }
  else if ((x = /^\/today\/name\/(\d{1,3})$/.exec(pathname))) target = { kind: 'name', n: Number(x[1]), part: namePartOf(search) }
  else if ((x = /^\/today\/salaf\/(\d{1,3})$/.exec(pathname))) target = { kind: 'salaf', n: Number(x[1]) }
  else if ((x = /^\/hadith\/(\d{1,7})$/.exec(pathname))) target = { kind: 'hadith', id: x[1] }
  else if ((x = /^\/quran\/(\d{1,3})\/(\d{1,3})$/.exec(pathname))) target = { kind: 'ayah', sura: Number(x[1]), aya: Number(x[2]) }
  else if ((x = /^\/mawaqif\/([a-z_]+)$/.exec(pathname)) && x[1] !== 'auto') target = { kind: 'mawaqif', id: x[1], item: mawaqifItemOf(search) }
  else if ((x = /^\/card\/([A-Za-z]+)$/.exec(pathname))) target = { kind: 'card', id: x[1] }
  else target = { kind: 'page', path: pathname }
  return { target, route, path, page }
}

/** The name's page: once its content is drawn, the part the widget showed comes into view (a closed fold opens). */
export function showNamePart(search: string, root: ParentNode = document): boolean {
  const part = namePartOf(search)
  if (!part) return false
  const el = root.querySelector(NAME_PART_SELECTOR[part])
  if (!el) return false
  if (typeof HTMLDetailsElement !== 'undefined' && el instanceof HTMLDetailsElement) el.open = true
  el.scrollIntoView?.({ block: 'start' })
  return true
}
