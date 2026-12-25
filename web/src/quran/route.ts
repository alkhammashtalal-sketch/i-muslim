import { useEffect, useState } from 'react'

// Path routing for the library: /quran, /quran/2, /quran/2/255; /books, /book/usul, /book/usul/aqeedah:usul:003.
// /verify is the judges' page (command 17). Everything else is the chat.
// The reader's own pages (reply 0032 C): saved bookmarks and notes, the daily portion, the reciters.
// 'display': the font and sizes (add-on 0072-add60 §5).
export type ReaderPage = 'saved' | 'ward' | 'reciters' | 'downloads' | 'display' | 'search' | 'hifz'
export type Route =
  | { view: 'chat' }
  | { view: 'quran'; sura?: number; aya?: number; page?: ReaderPage; mushafPage?: number }
  | { view: 'books'; book?: string; seg?: string; entry?: string }
  | { view: 'verify' }
  | { view: 'tools'; tool: 'adhkar' | 'tasbih' | 'names' | 'words' } // reply 0032 D-5, D-6, D-8, D-11
  | { view: 'today'; tool: string }
  | { view: 'hadith'; id: string }
  | { view: 'lang' } // the language picker (reply 0033 §أ1)
  | { view: 'starter'; step: string } // a step of the starting path (reply 0036 part ب)

export function parseRoute(rawPath: string): Route {
  // Shared links may arrive with the colons of a segment id percent-encoded (aqeedah%3Ausul%3A004).
  let pathname = rawPath
  try {
    pathname = decodeURIComponent(rawPath)
  } catch {
    // malformed escape: match the raw path
  }
  // Not in the store app (reply 0042): there /verify is the home page.
  if (/^\/verify\/?$/.test(pathname)) return import.meta.env.MODE === 'native' ? { view: 'chat' } : { view: 'verify' }
  if (/^\/language\/?$/.test(pathname)) return { view: 'lang' }
  // «المصادر والشكر» (reply 0033 §أ3): a screen in the daily screens' frame (web/src/v2/daily/TodayView.tsx).
  if (/^\/sources\/?$/.test(pathname)) return { view: 'today', tool: 'sources' }
  // «أذكار المواقف» (reply 0050): /mawaqif, /mawaqif/auto, /mawaqif/<situation> (the app's link imuslim://mawaqif/…).
  if (/^\/mawaqif(\/[a-z_]+)?\/?$/.test(pathname)) return { view: 'today', tool: 'mawaqif' }
  // «اسم من أسماء الله»: the name's page (add-on 0072-add1), /today/name for the day's, /today/name/<n> for entry n.
  // …and /today/name/<n>/share, that page with its share image open (the widget's «شارك», add-on 0072-add10 §1).
  if (/^\/today\/name\/\d{1,3}(\/share)?\/?$/.test(pathname)) return { view: 'today', tool: 'name' }
  // «من أقوال السلف»: /today/salaf/<n>/share, the saying with its share image open (the widget's «شارك», 0072-add10 §2);
  // /today/salaf/<n>, the saying alone (a «قصة وفائدة» notification's tap, add-on 0072-add246 §4.3).
  if (/^\/today\/salaf\/\d{1,3}(\/share)?\/?$/.test(pathname)) return { view: 'today', tool: 'salaf' }
  // «الحديث القدسي»: /today/qudsi/<n>, the book's hadith n whole (a «قصة وفائدة» notification's tap, add-on 0072-add246 §4.3).
  if (/^\/today\/qudsi\/\d{1,3}\/?$/.test(pathname)) return { view: 'today', tool: 'qudsi' }
  // An optional reminder's page (add-on 0072-add30 §5): /today/reminder/friday, …/fastBid, …/fastMonThu, …/nameDay.
  if (/^\/today\/reminder\/[a-zA-Z]{3,12}\/?$/.test(pathname)) return { view: 'today', tool: 'reminder' }
  // «علّمني» lessons (add-on 0072): /today/lesson/prayer, /today/lesson/wudu (web/src/lessons/registry.ts).
  if (/^\/today\/lesson\/[a-z]{2,20}\/?$/.test(pathname)) return { view: 'today', tool: 'lesson' }
  // «رياض الصالحين» in the library (decision 420): /today/riyad/<bab> and /today/riyad/<bab>/<n> (web/src/v2/riyad).
  if (/^\/today\/riyad\/\d{1,3}(\/\d{1,4})?\/?$/.test(pathname)) return { view: 'today', tool: 'riyad' }
  // «المسلم الجديد» (add-on 0072-add160 §ج2): /today/newmuslim/<step> (web/src/starter/new-muslim/data.ts).
  if (/^\/today\/newmuslim\/[a-z]{2,20}\/?$/.test(pathname)) return { view: 'today', tool: 'newmuslim' }
  const tool = pathname.match(/^\/today\/(adhkar|tasbih|names|words)\/?$/)
  if (tool) return { view: 'tools', tool: tool[1] as 'adhkar' | 'tasbih' | 'names' | 'words' }
  // The daily screens (reply 0032 D): /today/times, /today/qibla, … (web/src/v2/daily/TodayView.tsx).
  const td = pathname.match(/^\/today\/([a-z]{2,20})\/?$/)
  if (td) return { view: 'today', tool: td[1] }
  if (/^\/books\/?$/.test(pathname)) return { view: 'books' }
  // «المكتبة» at a book's entry (Talal 1 Dec 10:33, item 4): /books/<id>, an id of data/library.json.
  const le = pathname.match(/^\/books\/([a-z0-9-]{2,30})\/?$/)
  if (le) return { view: 'books', entry: le[1] }
  // A step of the starting path (reply 0036 part ب): /start/salah, the step's id in web/src/config/starter-path.json.
  const st = pathname.match(/^\/start\/([a-z]{2,20})\/?$/)
  if (st) return { view: 'starter', step: st[1] }
  // The hadith page (reply 0032 B): /hadith/4196, HadeethEnc's own id.
  const h = pathname.match(/^\/hadith\/(\d{1,7})\/?$/)
  if (h) return { view: 'hadith', id: h[1] }
  // Any segment part opens the book; an unknown id then shows «not found» in its sheet instead of the chat.
  const b = pathname.match(/^\/book\/([a-z]{1,20})(?:\/([^/]{1,64}))?\/?$/)
  if (b) return { view: 'books', book: b[1], seg: b[2] }
  // A page of the mushaf (add-on 0072-add129 §7): /quran/page/50.
  const mp = pathname.match(/^\/quran\/page\/(\d{1,3})\/?$/)
  if (mp) {
    const n = Number(mp[1])
    return n >= 1 && n <= 604 ? { view: 'quran', mushafPage: n } : { view: 'quran' }
  }
  // 'search': by word and root (add130 §1.6); 'hifz': the memorisation plan (add130 §1.1).
  const rp = pathname.match(/^\/quran\/(saved|ward|reciters|downloads|display|search|hifz)\/?$/)
  if (rp) return { view: 'quran', page: rp[1] as ReaderPage }
  const m = pathname.match(/^\/quran(?:\/(\d{1,3})(?:\/(\d{1,3}))?)?\/?$/)
  if (!m) return { view: 'chat' }
  const sura = m[1] ? Number(m[1]) : undefined
  const aya = m[2] ? Number(m[2]) : undefined
  if (sura !== undefined && (sura < 1 || sura > 114)) return { view: 'quran' }
  return { view: 'quran', sura, aya }
}

export const mushafPagePath = (page: number) => `/quran/page/${page}`

export const bookPath = (book?: string, seg?: string) => (!book ? '/books' : seg ? `/book/${book}/${seg}` : `/book/${book}`)

export const hadithPath = (id: string) => `/hadith/${id}`

export const starterPath = (step: string) => `/start/${step}`

export const quranPath = (sura?: number, aya?: number) =>
  sura === undefined ? '/quran' : aya === undefined ? `/quran/${sura}` : `/quran/${sura}/${aya}`

/** True when the current URL already points at `path` (ignoring percent-encoding). */
export function isCurrentPath(path: string) {
  try {
    return decodeURIComponent(location.pathname) === path
  } catch {
    return location.pathname === path
  }
}

export const EVENT = 'imuslim:navigate'

/** pushState (or replaceState) and tell useRoute listeners. Keeps ?lang/?theme overrides. `state` goes with the history's entry. */
export function navigate(path: string, { replace = false, state = null as unknown } = {}) {
  const url = path + location.search
  if (replace) history.replaceState(state, '', url)
  else history.pushState(state, '', url)
  window.dispatchEvent(new Event(EVENT))
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(location.pathname))
  useEffect(() => {
    const h = () => setRoute(parseRoute(location.pathname))
    window.addEventListener('popstate', h)
    window.addEventListener(EVENT, h)
    return () => {
      window.removeEventListener('popstate', h)
      window.removeEventListener(EVENT, h)
    }
  }, [])
  return route
}
