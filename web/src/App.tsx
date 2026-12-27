import { startGpsRefresh } from './daily/location'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AnswerResponse, AskRequest, AskResponse, Quote } from '../../shared/api'
import { ask, awaitAnswer, NetworkError, pendingAsks, USE_MOCK, type DemoKind } from './api/client'
import { prevTurnOf } from './api/followup'
import { Composer, type Draft } from './components/Composer'
import { IconChat, IconChevronBack, IconInfo, IconPen, IconShelf, IconSliders } from './components/Icons'
import { Loading, type AskStage } from './components/Loading'
import { ErrorCard } from './components/ErrorCard'
import { OrnamentDefs, Rose } from './components/Ornaments'
import { I18nContext, langMeta, STRINGS } from './i18n'
import { hasPack, packGeneration } from './i18n/pack-core'
import { loadPack } from './i18n/pack-load'
import { langTag } from '../../shared/langs'
import { useInstall } from './install'
import { SUGGESTIONS } from './config/suggestions'
import { navigate, starterPath, useRoute } from './quran/route'
import { refreshOccasions } from './occasions/occasion-store'
import { useSettings } from './settings'
import { homeLookOf, isNewLook, qiblaOf, variantSkins } from './v2/home/sky/look'
import { isLegacyLook, lookOf, overridesOf, type LookDef } from './v2/home/sections/registry'
import { announceReply, announceStage } from './voice/bus'
import { NextPrayerLine } from './v2/daily/HomeSlots'
import { ShortcutsSlot } from './v2/daily/shortcuts/Shortcuts'
import { AskCard } from './v2/home/AskCard'
import { Home } from './v2/home/Home'
import type { SourceKey } from './v2/answer/sources'
import { goBack, openToday } from './v2/daily/Screen'
import { Welcome } from './v2/welcome/Welcome'
import type { OfflineFound } from './offline-search/client'
import offlineSearch from './config/offline-search.json'
import { useOfflineLineOwned } from './offline-line/own'
import { launchWelcome, markWelcomeSeen, WELCOME_EVENT } from './v2/welcome/seen'
import { followsEnd, keepScrolls, keepSheet, pageReady, restoreScrolls, resumeAfterEnd, sayDrawn } from './native/page-resume'
import { journeyWanted } from './native/defaults-boot'
import { followPhoneTextSize } from './text-size'
import { LangPicker } from './v2/lang/LangPicker'
import { activateWorld, applyRoot, worldDigitsOn } from './anylang/overlay'
import { loadNkoFont } from './styles/load-nko'
import { loadReadyUi, readyUi } from './anylang/ready-ui'
import { dropOthers, progressOf } from './anylang/ui-pack'
import { fetchWorld } from './anylang/pack-client'
import { isPaidWorldLang, isWorldLang, LISTED_WORLD, supportOf, worldLang } from '../../shared/world-langs'
import { IcGlobeSmall } from './v2/lang/icons'
import { isServed, shortNativeName, uiLangFor } from './v2/lang/served'
import { rememberChoice } from './v2/lang/store'
import type { ReportLoc } from './v2/sources/place'
import { SOURCES_PATH } from './v2/sources/paths'
import { isNative } from './native/platform'
import { iosStatusBar } from './native/status-bar'
import { launchReady } from './native/launch'
import { installMediaSession } from './quran/media-session'
import { useBarAutoHide } from './v2/nav/useBarAutoHide'
import { fitBar } from './v2/nav/bar-fit'
import { watchBleed } from './components/bleed'
import { OnceOpened, warmScreens, whenOnline } from './lazy-screens'
import { WORD_MEANINGS_SOURCE } from './v2/daily/flags'
import { useInk } from './v2/use-ink'
import { BAR_INK, PAGE_INK } from './v2/ink-frames-rules8'

// Inside the iOS/Android app only (reply 0033 §ب3): local alerts, a tapped alert's page, the meanings kept offline.
// Everything not on the welcome or the first screen of «يومك» is loaded when first opened (add-on 0072-add160 §ب12;
// docs/PERFORMANCE.md): the library, the daily screens, the hadith page, About, the starting path, the sheets and the
// answer's cards. Each is a file of the app (the native build's own copy, or the service worker's precache on the web),
// so nothing waits for the network; screens.ts warms the likeliest ones once the first screen is up.
const About = lazy(whenOnline(() => import('./components/About').then((m) => ({ default: m.About }))))
const Books = lazy(whenOnline(() => import('./library/Books').then((m) => ({ default: m.Books }))))
const Quran = lazy(whenOnline(() => import('./quran/Quran').then((m) => ({ default: m.Quran }))))
// «المكتبة» in the premium design (B13, relay/w1/topics/library-premium.md), in a build with VITE_POLISH_LIBRARY=on only:
// the Quran's index and the books' shelves in the painted frame (library/premium/LibraryPremium.tsx). Read where the
// bundler folds it: off, the chunk is not in the build and the library is as it was.
const LibraryPremium =
  import.meta.env.VITE_POLISH_LIBRARY === 'on' ? lazy(whenOnline(() => import('./library/premium/LibraryPremium').then((m) => ({ default: m.LibraryPremium })))) : null
// 1.4.0 «كل شيء يعمل من أول فتح» (v2/journey/Journey.tsx): read only when it shows
const JourneyScreen = lazy(() => import('./v2/journey/Journey'))
const HadithPage = lazy(whenOnline(() => import('./v2/hadith/HadithPage').then((m) => ({ default: m.HadithPage }))))
const ToolsView = lazy(whenOnline(() => import('./v2/daily/ToolsView').then((m) => ({ default: m.ToolsView }))))
// The visual polish, batch 1 (design-audit-1 G1), in a build with VITE_POLISH_G1=on only (v2/polish/flag.ts): its style
// sheet, its ink measure and the fade before the bar (start.ts), and the tools' one header row with the app's language
// and settings (head.tsx). The build's value is read here, where the bundler folds it: off, none of it is in the build.
if (import.meta.env.VITE_POLISH_G1 === 'on') void import('./v2/polish/start')
const PolishHeadProvider = import.meta.env.VITE_POLISH_G1 === 'on' ? lazy(() => import('./v2/polish/head').then((m) => ({ default: m.ShellHeadProvider }))) : null
const TodayView = lazy(whenOnline(() => import('./v2/daily/TodayView').then((m) => ({ default: m.TodayView }))))
// «اسأل» in the premium design (B19, relay/w1/topics/ask-premium.md), in a build with VITE_POLISH_ASK=on only: the
// conversation and its start screen at /ask in the painted frame (v2/polish/ask/AskPremium.tsx), with «أسئلتك الأخيرة»
// and «احفظ الإجابة» on the device (ask-store.ts). Read where the bundler folds it: off, every branch below is dead code,
// the chunk is not in the build, and «اسأل» is as it was. The request to /api/ask is the same either way.
const AskPremium = import.meta.env.VITE_POLISH_ASK === 'on' ? lazy(() => import('./v2/polish/ask/AskPremium')) : null
const StarterStep = lazy(whenOnline(() => import('./starter/StarterStep').then((m) => ({ default: m.StarterStep }))))
// «الإعدادات» in the premium design with its search (B21, relay/w1/topics/settings-premium.md), in a build with
// VITE_POLISH_SETTINGS=on only: the same props, the same place (v2/polish/settings/SettingsPremium.tsx). Read where the
// bundler folds it: off, the chunk is not in the build and the settings are SettingsSheet as they were.
const SettingsSheet =
  import.meta.env.VITE_POLISH_SETTINGS === 'on'
    ? lazy(whenOnline(() => import('./v2/polish/settings/SettingsPremium').then((m) => ({ default: m.SettingsPremium }))))
    : lazy(whenOnline(() => import('./components/Sheets').then((m) => ({ default: m.SettingsSheet }))))
const InstallSheet = lazy(whenOnline(() => import('./components/Sheets').then((m) => ({ default: m.InstallSheet }))))
const FullTextSheet = lazy(whenOnline(() => import('./components/Sheets').then((m) => ({ default: m.FullTextSheet }))))
const ReportSheet = lazy(whenOnline(() => import('./components/Sheets').then((m) => ({ default: m.ReportSheet }))))
const SourceSheet = lazy(whenOnline(() => import('./v2/answer/SourceSheets').then((m) => ({ default: m.SourceSheet }))))
const HowFoundSheet = lazy(whenOnline(() => import('./trust/HowFound').then((m) => ({ default: m.HowFoundSheet }))))
const StarterSheet = lazy(whenOnline(() => import('./starter/StarterSheet').then((m) => ({ default: m.StarterSheet }))))
const AnswerCard = lazy(whenOnline(() => import('./components/Cards').then((m) => ({ default: m.AnswerCard }))))
const AbstainCard = lazy(whenOnline(() => import('./components/Cards').then((m) => ({ default: m.AbstainCard }))))
const DisputedCard = lazy(whenOnline(() => import('./components/Cards').then((m) => ({ default: m.DisputedCard }))))
const ReferralCard = lazy(whenOnline(() => import('./components/Cards').then((m) => ({ default: m.ReferralCard }))))
const GradeCard = lazy(whenOnline(() => import('./v2/answer/HadithBox').then((m) => ({ default: m.GradeCard }))))
const OfflineCard = lazy(whenOnline(() => import('./offline-search/OfflineCard').then((m) => ({ default: m.OfflineCard }))))
const NativeDevice = lazy(() => import('./native/NativeDevice').then((m) => ({ default: m.NativeDevice })))
// «يتوفر إصدار جديد» (relay/w1/topics/update-prompt.md §(ب)): the apps only; it asks the server once the home page is at rest.
const UpdatePrompt = lazy(() => import('./v2/update/UpdatePrompt'))
// «أيقونة المناسبات» (native/occasion-icon.ts): the apps only, at rest on the home page. (drawn before UpdatePrompt, so that an update that must be taken stands over its question)
const OccasionIcon = lazy(() => import('./native/OccasionIcon'))
// Its approval shots, in TEST builds only (VITE_UPDATE_SHOT=1; update-shot.tsx): the store's and the web's builds drop it.
const UpdateShot = import.meta.env.VITE_UPDATE_SHOT ? lazy(() => import('./v2/update/update-shot')) : null
// The judges' page (command 17) stays on the web build only: the store app (vite --mode native) does not carry it or
// its data (reply 0042: no challenge leftovers in the app; its report links point to the repository).
// The top of «يومك» for every look but «الأصلي»: «السماء» (the default since add-on 0072-add220 §4), «السماء
// المرسومة» or an instrument, each loaded in its own chunk (HomeSky.tsx); «الأصلي» loads none of it.
const SkyTop = lazy(whenOnline(() => import('./v2/home/sky/HomeSky')))
// «السماء في المحراب» (add-on 0072-add255 §2, the default since 1.3.1) and its sections' skins: its own chunk. With no
// connection on a first visit, the look waits for it to come back (whenOnline): never an empty app, the offline line shown.
const MihrabHome = lazy(whenOnline(() => import('./v2/home/mihrab/MihrabHome')))
// «صمّم صفحتك» (add-on 0072-add256): its own chunk, loaded when opened
const Builder = lazy(whenOnline(() => import('./v2/home/builder/Builder')))
const Verify = import.meta.env.MODE === 'native' ? null : lazy(() => import('./verify/Verify').then((m) => ({ default: m.Verify })))

/** stage: what is under way while loading (add-on 0071-add4 §2): the search, then the texts in review. */
/** prev: a question asked from an abstain's clarify parts (add-ons 0072-add262, 0072-add265) goes with the abstained
 *  question, marked clarify, for one search together; any other question takes the conversation's own (prevTurnOf). */
/** raw and restored (B19, VITE_POLISH_ASK only): a reply opened from the device, its JSON as received; never a follow-up's
 *  earlier question (nothing kept on the device is sent). */
type Turn = { id: number; q: string; demo?: DemoKind; status: 'loading' | 'done' | 'network' | 'offline'; stage?: AskStage; res?: AskResponse; off?: OfflineFound; prev?: AskRequest['prev']; raw?: string; restored?: boolean }

type SheetName = 'settings' | 'install' | 'full' | 'report' | 'starter' | 'howfound' | null

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

/** Go to an app path from anywhere, About included: leave the #about view first (replaceState fires no hashchange). */
function goTo(path: string) {
  if (location.hash) {
    history.replaceState(null, '', location.pathname + location.search)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  navigate(path)
}

/** The question box drawn on the page now (the home's, or the conversation's composer), if any. */
function askField(): HTMLTextAreaElement | null {
  const el = document.querySelector<HTMLTextAreaElement>('textarea#q')
  return el && el.getClientRects().length > 0 && !el.closest('[hidden]') ? el : null
}

/** «اسأل» in the bottom bar (add-on 0072-add286 §2): the question box with the caret in it and the keyboard up, from any
 *  page. Build 40 only went to the home page, whose box is under the top, so the press seemed to do nothing. The
 *  keyboard comes up only for a focus given in the tap itself (WKWebView): where the box is drawn it is focused at once;
 *  elsewhere a field of the moment takes the focus in the tap, the home page is opened, and the focus passes to its box
 *  as soon as it is drawn (a focus moved from one field to another keeps the keyboard up). */
function askFromBar() {
  const now = askField()
  if (now) {
    now.focus({ preventScroll: true })
    now.scrollIntoView({ block: 'center', behavior: 'smooth' })
    return
  }
  const hold = document.createElement('input')
  hold.setAttribute('aria-hidden', 'true')
  hold.tabIndex = -1
  hold.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0'
  document.body.append(hold)
  hold.focus({ preventScroll: true })
  goTo('/')
  const until = performance.now() + 4000
  const pass = () => {
    const el = askField()
    if (el) {
      el.scrollIntoView({ block: 'center' })
      el.focus({ preventScroll: true })
      hold.remove()
    } else if (performance.now() < until) requestAnimationFrame(pass)
    else hold.remove()
  }
  requestAnimationFrame(pass)
}

function useHashView() {
  const read = () => (location.hash === '#about' ? 'about' : 'chat')
  const [view, setView] = useState<'chat' | 'about'>(read)
  useEffect(() => {
    const h = () => setView(read())
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  return view
}

export default function App() {
  const [settings, update] = useSettings()
  const look = homeLookOf(settings.look)
  const { lang, content } = settings
  // A world language as the interface (add-on 0072-add179 §1; anylang/overlay.ts), made so before this render reads a
  // table: English's tables then read its strings. Null for the 32, as before.
  const world = settings.world ?? null
  useEffect(() => {
    if (content === 'nqo' || world === 'nqo') loadNkoFont()
  }, [content, world])
  const layout = useMemo(() => activateWorld(world), [world])
  // The recitation's lock-screen controls (Media Session), reading the interface language at each change.
  const langRef = useRef(lang)
  useEffect(() => {
    langRef.current = lang
  }, [lang])
  useEffect(() => installMediaSession(() => langRef.current), [])
  // Quran Foundation's downloaded recitations and downloaded prints' page words synced again within their week, at
  // start (a few seconds after, never waited for), when the connection returns, and when the app is back on the screen
  // (a phone may keep it suspended for days, online all along; add-on 0072-add71 §1; downloads.ts resyncQf; QUEUE B4ب,
  // RND-06 item 13: packages.ts resyncPrints, which also deletes the page answers builds before 1.4.0 kept). Nothing is
  // asked when none is downloaded, which is always so with the flag off, nor before a copy is six days old.
  useEffect(() => {
    // The modules are read then, not at start (add-on 0072-add160 §ب12).
    const run = () => {
      void import('./quran/downloads').then((m) => m.resyncQf()).catch(() => undefined)
      void import('./quran/mushaf/packages').then((m) => m.resyncPrints()).catch(() => undefined)
    }
    const back = () => document.visibilityState === 'visible' && run()
    const t = window.setTimeout(() => {
      run()
      // And whether «صفحة» may draw the QCF pages (only when their fonts are in this build; never waited for).
      void import('./quran/qcf').then((m) => m.prefetchQcf(), () => undefined)
      document.addEventListener('visibilitychange', back)
    }, 3000)
    window.addEventListener('online', run)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', back)
    }
  }, [])
  // The library and the daily screens read ahead a few seconds after the first screen (lazy-screens.ts).
  useEffect(() => warmScreens(), [])
  // «حسب إعداد الجوال» reads the phone's Text Size (reply 0047 §3).
  useEffect(followPhoneTextSize, [])
  // A located place read again on open, when the permission is already granted (web/src/daily/location.ts; a moment
  // after the first screen, never waited for, never a prompt).
  useEffect(() => startGpsRefresh(), [])
  // A later language's strings (web/src/i18n/pack-load.ts): loaded before the first screen (main.tsx) and before a
  // choice from the picker; should a language come any other way (iCloud's settings), they are loaded here and the
  // page drawn again, English standing in for the moment.
  const [packGen, setPackGen] = useState(packGeneration)
  useEffect(() => {
    if (hasPack(lang)) return
    let live = true
    void loadPack(lang).then(() => live && setPackGen(packGeneration()))
    return () => {
      live = false
    }
  }, [lang])
  // Its pack from the Worker first (anylang/pack-client.ts, add-on 0072-add210 §1: the interface and the short content in
  // one download, no model call), then only the interface parts it lacks, part by part; after the first screen (never
  // waited for), each drawn as it comes.
  useEffect(() => {
    // none for the 16 with the English interface (add-on 0072-add216 §1): no pack, no part, no request
    if (!isPaidWorldLang(world)) {
      // unless the app carries its interface (anylang/ready-ui.ts, release 1.3.1): read once from the build
      if (!world || !readyUi(world)) return
      let on = true
      void loadReadyUi(world).then(() => on && setPackGen(packGeneration()))
      return () => {
        on = false
      }
    }
    let live = true
    dropOthers(world, LISTED_WORLD.map((l) => l.code))
    void fetchWorld(world, () => !live, { onDraw: () => live && setPackGen(packGeneration()) })
    return () => {
      live = false
    }
  }, [world])
  const t = STRINGS[lang]
  // the world language's lang and direction once some of its interface is on the device (before the Worker's deploy of
  // add179 none arrives, and the English stays as English, left to right, with no error)
  const rootLayout = world && layout && ((progressOf(world)?.have ?? 0) > 0 || readyUi(world)) ? layout : null
  // and its digits with it (idempotent; read by this render's numbers)
  if (world) worldDigitsOn(rootLayout)
  const dir = rootLayout?.dir ?? langMeta(lang).dir
  const i18n = useMemo(() => ({ lang, t, content, packGen, world }), [lang, t, content, packGen, world])

  const [turns, setTurns] = useState<Turn[]>([])
  // The conversation as it stands, for a follow-up's earlier question (add-on 0072-add157 §4.3; prevTurnOf).
  const turnsRef = useRef<Turn[]>([])
  useEffect(() => {
    turnsRef.current = turns
  }, [turns])
  // After iOS ended the page's process (Talal 16 Dec §1.3, native/page-resume.ts): the sheet that was open, again.
  const [sheet, setSheet] = useState<SheetName>(() => (resumeAfterEnd()?.sheet as SheetName) ?? null)
  const [building, setBuilding] = useState(false)
  // The welcome page (0048-add2): the first run, until «ابدأ»; and in the app on every launch on its home (Talal, 1
  // November 12:31, add-on 0072-add62 §1; v2/welcome/seen.ts); «صفحة الترحيب» in «عن التطبيق» shows it again. A
  // widget's, an alert's or a link's page opens without it.
  // And the reload that follows an ended process puts back the screen the reader was on, without the welcome over it.
  const [welcome, setWelcome] = useState(() => {
    const l = launchWelcome()
    return l !== 'first' && followsEnd() ? null : l
  })
  // The open sheet and the scrolls kept as the reader goes (this run only), put back after an ended process, and the
  // page's first drawing told to the launch screen that covers that reload (AppViewController.swift).
  useEffect(() => {
    if (isNative()) keepSheet(sheet)
  }, [sheet])
  useEffect(() => {
    if (!isNative()) return
    keepScrolls()
    sayDrawn(pageReady().then(() => restoreScrolls(resumeAfterEnd())))
  }, [])
  // 1.4.0 «كل شيء يعمل من أول فتح»: the journey's own screen after «ابدأ» (v2/journey/Journey.tsx), never in place of the
  // welcome page or the first screen; nothing while DEFAULTS_LIVE is off (native/defaults-boot.ts)
  const [journey, setJourney] = useState(false)
  useEffect(() => {
    const again = () => setWelcome('first')
    window.addEventListener(WELCOME_EVENT, again)
    return () => window.removeEventListener(WELCOME_EVENT, again)
  }, [])
  // A launch's page (not the first run's, which stays until «ابدأ» or a language) gives way to a page the app was opened on.
  const noBrief = useCallback(() => setWelcome((w) => (w === 'brief' || w === 'launch' ? null : w)), [])
  // Without a welcome, the launch screen goes as soon as the app has drawn; the welcome lets it go itself (Welcome.tsx).
  useEffect(() => {
    if (!welcome) launchReady()
  }, [welcome])
  useEffect(() => {
    if (!isNative() || (welcome !== 'brief' && welcome !== 'launch')) return
    // Launched by a widget's or a link's URL: no welcome (appUrlOpen then opens its page).
    void import('@capacitor/app').then(({ App: Cap }) => Cap.getLaunchUrl()).then((r) => r?.url && noBrief(), () => undefined)
    // Only at launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const goNative = useCallback(
    (path: string) => {
      noBrief()
      // From outside the app (a title in the phone's search, a widget, an alert) a path is a whole address: the open
      // page's own ?step= or ?i= does not follow it (navigate keeps location.search). The hash stays for goTo to leave.
      if (location.search) history.replaceState(history.state, '', location.pathname + location.hash)
      goTo(path)
    },
    [noBrief],
  )
  const [fullQuote, setFullQuote] = useState<Quote | null>(null)
  const [reportQuotes, setReportQuotes] = useState<Quote[]>([])
  const [howFound, setHowFound] = useState<AnswerResponse | null>(null)
  const online = useOnline()
  const ownLine = useOfflineLineOwned()
  const view = useHashView()
  const route = useRoute()
  const inLibrary = view === 'chat' && (route.view === 'quran' || route.view === 'books')
  // A sura being read (approved by Talal 24 December 11:36, quran/SuraView.tsx): the reading brings its own bar and its
  // player, in the places given here, instead of the app's header and the floating bar.
  const inReading = inLibrary && route.view === 'quran' && !!route.sura
  const inVerify = view === 'chat' && route.view === 'verify'
  // The daily screens (reply 0032 D) bring their own header (back and title).
  const inToday = view === 'chat' && route.view === 'today'
  // «كلمات القرآن» waiting for the Complex's data, in the premium design (B9 item 4; VITE_POLISH_EMPTY=on only): the page
  // draws its own banner with the back button, as the daily screens, so no app bar over it (WordsEmpty.tsx)
  const premiumWords =
    import.meta.env.VITE_POLISH_EMPTY === 'on' && view === 'chat' && route.view === 'tools' && route.tool === 'words' && WORD_MEANINGS_SOURCE !== 'on' && !(globalThis as { __wordMeaningsTest?: unknown }).__wordMeaningsTest
  // «الأذكار» in the premium design (B10; VITE_POLISH_EMPTY=on only): its home and lists draw their own painted header with
  // the back button (polish/mawaqif/AdhkarPremium.tsx), so no app bar over them
  const premiumAdhkar = import.meta.env.VITE_POLISH_EMPTY === 'on' && view === 'chat' && route.view === 'tools' && route.tool === 'adhkar'
  // «المكتبة»'s two index pages in the premium design (B13; VITE_POLISH_LIBRARY=on only): the painted header with the back
  // button and «المكتبة» (header-safe-area.md), so no app bar over them; a sura, a reader's page and a book stay as they are
  const premiumLibrary =
    import.meta.env.VITE_POLISH_LIBRARY === 'on' &&
    inLibrary &&
    ((route.view === 'quran' && !route.sura && !route.page && !route.mushafPage) || (route.view === 'books' && !route.book))
  // «القرّاء» and «التنزيلات» in the premium design (B22; VITE_POLISH_RECITERS=on only): the painted header with the back
  // button alone at the top, to the screen's edges, as their board has it (final-v2-reciters.png), so no app bar over it
  // and no margin round it
  const premiumReciters = import.meta.env.VITE_POLISH_RECITERS === 'on' && view === 'chat' && route.view === 'quran' && (route.page === 'reciters' || route.page === 'downloads')
  const inHadith = view === 'chat' && route.view === 'hadith'
  // The language picker (reply 0033 §أ1): a full screen with its own back button and title, like the daily screens.
  const inLang = view === 'chat' && route.view === 'lang'
  // A step of the starting path (reply 0036 part ب): a page in the daily screens' frame, with its own back and title.
  const inStarter = view === 'chat' && route.view === 'starter'
  // «المسبحة» in the premium design (B11; VITE_POLISH_TASBIH=on only): it draws its own painted header with the back
  // button (polish/tasbih/TasbihPremium.tsx), so no app bar over it
  const premiumTasbih = import.meta.env.VITE_POLISH_TASBIH === 'on' && view === 'chat' && route.view === 'tools' && route.tool === 'tasbih'
  // The iPhone app launches with no status bar (Info.plist UIStatusBarHidden, 0072-add7 §3.5): shown again on every page
  // but the welcome page, which hides it itself (Welcome.tsx).
  const welcomeUp = Boolean(welcome && !inLang)
  useEffect(() => {
    if (!welcomeUp) iosStatusBar(true)
  }, [welcomeUp])
  const [draft, setDraft] = useState<Draft | null>(null)
  // A full-screen voice session opened from the home page's question box (reply 0032 B): the box stays mounted.
  const [homeVoice, setHomeVoice] = useState(false)
  // «اسأل» in the premium design (B19; VITE_POLISH_ASK=on only): a conversation, or its start screen at /ask, in the
  // painted frame with its own header (no app bar over it). A voice session from the home's box keeps the home as before.
  const askPath = import.meta.env.VITE_POLISH_ASK === 'on' && /^\/ask\/?$/.test(location.pathname)
  const premiumAsk = import.meta.env.VITE_POLISH_ASK === 'on' && view === 'chat' && route.view === 'chat' && !homeVoice && (turns.length > 0 || askPath)
  const install = useInstall()
  const nextId = useRef(1)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = document.documentElement
    // the tag that names the script where the code alone does not (zh-Hans, uz-Cyrl: shared/langs.ts)
    applyRoot(root, rootLayout, { tag: langTag(lang), dir })
    root.dataset.font = settings.fontSize
    document.title = t.appName
  }, [lang, dir, rootLayout, packGen, settings.fontSize, t.appName])

  const run = useCallback(
    async (id: number, q: string, demo?: DemoKind, clarifyPrev?: AskRequest['prev']) => {
      setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, status: 'loading', stage: 'search', res: undefined, off: undefined } : x)))
      // No connection, or the request cut by it: a search by words in what the app carries, never an answer (reply
      // 0056 ب), when config/offline-search.json turns it on (off in the first version, 0057-add1); else, and for a
      // failure the search cannot stand in for, the connection error as before.
      const byWords = async () => {
        try {
          const { searchOffline } = await import('./offline-search/client')
          const off = await searchOffline(q, content)
          setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, status: 'offline', off } : x)))
        } catch {
          setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, status: 'network' } : x)))
        }
        announceReply({ type: 'network' })
      }
      if (offlineSearch.enabled && !demo && typeof navigator !== 'undefined' && !navigator.onLine) return void (await byWords())
      try {
        // The ayat's meanings in the content language when it is not the interface's (reply 0033 §أ1).
        // The search done and the texts in review: the line says so (the server's word, not a timer).
        const review = () => {
          setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, stage: 'review' } : x)))
          announceStage('review')
        }
        // A question in the same conversation goes with the one before it and the texts its card showed (add-on
        // 0072-add157 §4.3): the server reads it in their light when it leans on them; nothing else is sent.
        const prev = clarifyPrev ?? prevTurnOf(import.meta.env.VITE_POLISH_ASK === 'on' ? turnsRef.current.filter((x) => !x.restored) : turnsRef.current, id)
        const res = await ask({ q, lang, simple: settings.simple, ...(content !== lang ? { ml: content } : {}), ...(prev ? { prev } : {}) }, demo, review)
        // «أسئلتك الأخيرة» (B19 item ب): the reply beside its question on the device, as received; only أ and ب kept
        if (import.meta.env.VITE_POLISH_ASK === 'on' && !demo) void import('./v2/polish/ask/ask-store').then((m) => m.noteAnswer(q, lang, res))
        setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, status: 'done', res } : x)))
        announceReply(res)
      } catch (e) {
        if (!(e instanceof NetworkError)) console.warn(e)
        if (offlineSearch.enabled && e instanceof NetworkError && !demo) return void (await byWords())
        setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, status: 'network' } : x)))
        announceReply({ type: 'network' })
      }
    },
    [lang, content, settings.simple],
  )

  const submit = useCallback(
    (q: string, demo?: DemoKind, prev?: AskRequest['prev']) => {
      const id = nextId.current++
      // «أسئلتك الأخيرة» (B19 item ب): the question first in the device's list, while the switch is on
      if (import.meta.env.VITE_POLISH_ASK === 'on' && !demo) void import('./v2/polish/ask/ask-store').then((m) => m.noteAsked(q, langRef.current))
      setTurns((ts) => [...ts, { id, q, demo, status: 'loading', stage: 'search', ...(prev ? { prev } : {}) }])
      if (location.hash) history.replaceState(null, '', location.pathname + location.search)
      void run(id, q, demo, prev)
    },
    [run],
  )

  // Demo questions exist only in local development (VITE_ASK_MODE=mock); the production build drops this branch.
  const runDemo = __ASK_MOCK__
    ? async (kind: DemoKind) => {
        const m = await import('./mock/client')
        setSheet(null)
        submit(m.demoQuestion(kind, lang, t), kind)
      }
    : undefined

  // ?q=... opens the app on a question (used by the share button).
  const autoAsked = useRef(false)
  useEffect(() => {
    if (autoAsked.current) return
    autoAsked.current = true
    const q = new URLSearchParams(location.search).get('q')?.trim()
    if (q) submit(q.slice(0, 500))
  }, [submit])

  useEffect(() => {
    const last = scrollRef.current?.querySelector('.turn:last-child')
    // No glide with reduced motion (add-on 0072-add34 §ب3, Apple's «Reduced Motion»): the answer is simply there.
    last?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [turns.length])

  // «عن المصدر» for the reader's source lines (part C sends 'muslim:about-source'): the app-wide sheet of part B opens
  // for the sources it documents; any other key (the recitation) keeps the reader's own inline facts.
  // The ayah's place comes with it, for «أبلغ عن خطأ» at the sheet's foot (reply 0033 §أ3).
  const [aboutSource, setAboutSource] = useState<{ key: SourceKey; name?: string; url?: string; loc?: ReportLoc } | null>(null)
  useEffect(() => {
    const known: SourceKey[] = ['mushaf', 'muyassar', 'saadi', 'katheer', 'hadeethenc']
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ key: string; name?: string; url?: string; loc?: ReportLoc }>).detail
      if (!known.includes(d?.key as SourceKey)) return
      e.preventDefault()
      setAboutSource({ key: d.key as SourceKey, name: d.name, url: d.url, loc: d.loc })
    }
    window.addEventListener('muslim:about-source', on)
    return () => window.removeEventListener('muslim:about-source', on)
  }, [])

  // «المناسبات» (occasions-148, occasions/engine.ts): the app turns by itself when an occasion begins and back after,
  // never under a reading or a prayer: a new state shows at the launch, at a screen change, or on the way back to the
  // foreground when the home page is at rest (as «يتوفر إصدار جديد» takes it below), outside the prayers' quiet windows.
  const atRest = !welcome && view === 'chat' && route.view === 'chat' && turns.length === 0 && !draft && !homeVoice && sheet === null && !building && aboutSource === null
  // The welcome page is no reading and no prayer, and what an occasion hangs there comes in softly over a page that does not
  // move (WelcomeOccasion.tsx): the server's answer shows there too, so an Eid announced since the phone was last opened is
  // on the first page of its morning, and the home behind it is in the same look before it is seen.
  const atRestRef = useRef(atRest)
  atRestRef.current = atRest || welcomeUp
  const screenKey = `${view}|${location.pathname}|${sheet ?? ''}|${welcome ? 'w' : ''}`
  const firstScreen = useRef(true)
  useEffect(() => {
    void refreshOccasions(firstScreen.current ? 'launch' : 'screen', atRestRef.current)
    firstScreen.current = false
  }, [screenKey])
  useEffect(() => {
    const back = () => document.visibilityState === 'visible' && void refreshOccasions('resume', atRestRef.current)
    document.addEventListener('visibilitychange', back)
    document.addEventListener('resume', back)
    return () => {
      document.removeEventListener('visibilitychange', back)
      document.removeEventListener('resume', back)
    }
  }, [])

  // The ayah sheet outside the reader (the adhkar's ayat, add-on 0072-add76 §4): «اسأل عن هذه الآية» puts its draft in
  // the question box, as the reader does, and «أبلغ عن خطأ» opens the report sheet.
  useEffect(() => {
    const ask = (e: Event) => {
      const text = (e as CustomEvent<{ text?: string }>).detail?.text
      if (!text) return
      navigate('/')
      setDraft({ text, n: Date.now() })
    }
    const report = (e: Event) => {
      const q = (e as CustomEvent<{ quote?: Quote }>).detail?.quote
      if (!q) return
      setReportQuotes([q])
      setSheet('report')
    }
    // Android's back button on an answer (native/android/back.ts ANSWER_BACK): cleared, as «سؤال جديد»
    const answerBack = () => setTurns([])
    window.addEventListener('muslim:answer-back', answerBack)
    window.addEventListener('muslim:ask-draft', ask)
    window.addEventListener('muslim:report', report)
    return () => {
      window.removeEventListener('muslim:answer-back', answerBack)
      window.removeEventListener('muslim:ask-draft', ask)
      window.removeEventListener('muslim:report', report)
    }
  }, [])

  // A question in review does not hold the box: another may be asked meanwhile, and waits its own turn.
  const busy = turns.some((x) => x.status === 'loading' && x.stage !== 'review')

  // Questions still in review when the app was left or closed (add-on 0071-add4 §3): shown again with their line, and
  // their answers come by their ids (api/client.ts). Once, when the app opens.
  const resumed = useRef(false)
  useEffect(() => {
    if (resumed.current || USE_MOCK) return
    resumed.current = true
    for (const p of pendingAsks()) {
      const id = nextId.current++
      setTurns((ts) => [...ts, { id, q: p.q, status: 'loading', stage: 'review' }])
      void awaitAnswer(p.id).then((res) => setTurns((ts) => ts.map((x) => (x.id === id ? { ...x, status: 'done', res } : x))))
    }
  }, [])

  // A language from the picker: one of the ten sets the interface too; any other goes with the English interface.
  // The language is kept in the settings (the storage layer and iCloud), and the welcome comes in it the next time.
  // Picked from the welcome page, it also ends the first run as «ابدأ» does (v2/welcome/seen.ts). The page comes back
  // in the chosen language, as in build 17, where «ابدأ» goes on to «يومك» (Talal, 1 November 12:31).
  const pickLang = useCallback(
    (code: string) => {
      markWelcomeSeen()
      rememberChoice(content, code)
      // a later language's strings first (a file of the app, at once), so the page comes back whole in it
      // a world language (add-on 0072-add179 §1): English's frame with its strings, its support language as content
      if (isWorldLang(code)) {
        update({ lang: 'en', world: code, content: isServed(code) ? code : supportOf(code) })
        goBack()
        return
      }
      void loadPack(uiLangFor(code)).then(() => {
        update({ lang: uiLangFor(code), content: code, world: undefined })
        goBack()
      })
    },
    [content, update],
  )
  const openLang = useCallback(() => {
    setSheet(null)
    openToday('/language')
  }, [])
  // the bar's language button centred by its ink (CLAUDE.md §8; ink-frames-rules8.ts): its header watched
  const barInk = useInk(true, BAR_INK)
  // the grades, the badges and the reader's choices on every page (PAGE_INK): the shell watched
  const pageInk = useInk(false, PAGE_INK)

  const suggestionChips = (
    <div className="suggestions">
      <h2>{t.suggestionsTitle}</h2>
      {SUGGESTIONS[lang].map((s) => (
        <button key={s} type="button" className="chip" onClick={() => submit(s)} disabled={busy}>
          <Rose size={25} />
          <span>{s}</span>
        </button>
      ))}
    </div>
  )

  const renderRes = (turn: Turn) => {
    if (turn.status === 'loading') return <Loading stage={turn.stage ?? 'search'} />
    if (turn.status === 'offline' && turn.off) return <OfflineCard found={turn.off} onRetry={() => run(turn.id, turn.q, turn.demo, turn.prev)} />
    if (turn.status === 'network') return <ErrorCard code="network" onRetry={() => run(turn.id, turn.q, turn.demo, turn.prev)} />
    const res = turn.res!
    switch (res.type) {
      case 'answer':
        // A disputed matter with all its texts (add-on 0072-add157 §4.1): the fixed sentence, the texts, the fatwas.
        if (res.disputed) return <DisputedCard res={res} />
        return (
          <AnswerCard
            res={res}
            question={turn.q}
            anchor={`t${turn.id}-q`}
            onFullText={(q) => {
              setFullQuote(q)
              setSheet('full')
            }}
            onReport={(qs) => {
              setReportQuotes(qs)
              setSheet('report')
            }}
            onHowFound={() => {
              setHowFound(res)
              setSheet('howfound')
            }}
          />
        )
      case 'referral':
        return <ReferralCard res={res} />
      case 'abstain':
        // A chip or a clarification from its clarify parts: a new question with this one kept (Clarify.tsx).
        return <AbstainCard link={res.link} res={res} onAsk={(q, prev) => submit(q, undefined, prev)} busy={busy} />
      case 'grade':
        return <GradeCard res={res} />
      case 'error':
        return <ErrorCard code={res.code} onRetry={() => run(turn.id, turn.q, turn.demo, turn.prev)} suggestions={suggestionChips} />
    }
  }

  const showInstallLink = !install.installed && (install.ios || install.canPrompt)
  // The bottom bar (V2) on the home page, the library and About; a conversation keeps the composer at the bottom instead.
  // The daily screens and the hadith page are detail pages with their own back button and title (boards).
  const showNav = !inReading && !inVerify && !inToday && !inHadith && !inLang && !inStarter && (view === 'about' || inLibrary || turns.length === 0)
  // The floating bar's own height as --v2-nav-h on the shell (add-on 0072-add151 §1.2): the pages under it keep that much
  // room and more at their end (v2-shell.css), so nothing to press at a page's end stays under the bar, also when its
  // labels wrap at a large text size (French at 200% made it 89 px, past the fixed 104 px of room).
  const navRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const nav = navRef.current
    const shell = nav?.closest<HTMLElement>('.shell')
    if (!nav || !shell || typeof ResizeObserver !== 'function') return
    const set = () => {
      // Each label on one line (add-on 0072-add226 §2): when the three do not fit, they shrink together (v2/nav/bar-fit.ts).
      fitBar(nav)
      const h = Math.ceil(nav.getBoundingClientRect().height)
      if (h > 0 && shell.style.getPropertyValue('--v2-nav-h') !== `${h}px`) shell.style.setProperty('--v2-nav-h', `${h}px`)
    }
    set()
    const ro = new ResizeObserver(set)
    ro.observe(nav)
    return () => {
      ro.disconnect()
      shell.style.removeProperty('--v2-nav-h')
    }
  }, [showNav])
  // The ornament bands to the screen's edges where the page is a column (the iPad; Talal's decision 4, 26 November):
  // the gaps beside the column, measured (components/bleed.ts).
  useEffect(() => {
    const col = document.querySelector<HTMLElement>('.shell > .column')
    return col ? watchBleed(col) : undefined
  }, [])
  // It hides while a page is read downwards and comes back when wanted (add-on 0072-add152 §2, v2/nav/bar-hide.ts).
  // A conversation's turns change the page too: each new page starts with the bar shown.
  // The home's look as sections with skins (add-on 0072-add255 §1): any skin per section from the address
  // (?skin.<section>=<skin>, registry.ts overridesOf), for the tests and the coming «صمّم صفحتك».
  // «تصميمي» (add-on 0072-add256 §5), while it is the look: the reader's own skins
  // (MihrabHome draws it from the design, builder/model.ts defOf, so the main bundle does not carry the builder's model)
  const mine = settings.mineOn ? (settings.mine ?? null) : null
  const homeDef = useMemo(() => lookOf(look, { ...variantSkins(look, settings.arch, settings.crest), ...overridesOf(location.search) }), [look, settings.arch, settings.crest])
  const legacyHome = !mine && isLegacyLook(homeDef)
  const mhHeader = {
    onLang: openLang,
    onSettings: () => setSheet('settings'),
    langLabel: world ? <bdi lang={layout?.tag ?? world}>{worldLang(world)?.native ?? world}</bdi> : <bdi lang={content}>{shortNativeName(content)}</bdi>,
    langAria: `${t.language}: ${world ? (worldLang(world)?.native ?? world) : shortNativeName(content)}`,
    settingsAria: t.settings,
    appName: t.appName,
  }
  /** «صمّم صفحتك»'s preview (add-on 0072-add256 §2): the home's own page with the design's skins, inert */
  const previewPage = (def: LookDef) => (
    <MihrabHome preview def={def} home header={mhHeader} legacy={{ hero: null, next: null }} onAsk={() => undefined} ask={<AskCard onSubmit={() => undefined} busy={false} />} body={homeBody} />
  )
  const homeBody = (
    <Home onStarter={() => setSheet('starter')}>
      <div className="home-links">
        {USE_MOCK && (
          <button type="button" className="text-link" onClick={() => setSheet('settings')}>
            {t.demoTitle}
          </button>
        )}
        {showInstallLink && (
          <button type="button" className="text-link" onClick={() => setSheet('install')}>
            {t.install}
          </button>
        )}
      </div>
    </Home>
  )
  const barHidden = useBarAutoHide(navRef, showNav, `${view}|${JSON.stringify(route)}|${turns.length === 0}`)

  return (
    <I18nContext.Provider value={i18n}>
      {/* While the welcome is up (a modal over everything), the page behind it takes no focus nor touch (0055 ب). */}
      <div ref={pageInk} className={`shell${showNav ? ' has-v2-nav' : ''}${inHadith ? ' is-hadith' : ''}`} inert={Boolean(welcome && !inLang) || journey} data-answer={turns.length > 0 || undefined}>
        <aside className="aside" aria-hidden="true">
          <p className="aside-name wordmark" lang="ar">
            مسلم
          </p>
          <p className="aside-tag">{t.footer}</p>
        </aside>

        <div className="column">
          <OrnamentDefs />
          {/* The sky behind the header (V2): tall on the home page, short elsewhere; the reading's own ground. */}
          {inReading ? <div id="reading-ground" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 0, pointerEvents: 'none' }} aria-hidden="true" /> : <div className={`v2-sky${view === 'chat' && !inLibrary && !inVerify && !inToday && !inHadith && !inLang && !inStarter && route.view !== 'tools' && turns.length === 0 ? '' : ' is-short'}`} aria-hidden="true" />}
          {/* the daily tools draw their own one header row with the language and the settings (design-audit-1 G1 #6) */}
          {!inReading && !inToday && !inLang && !inStarter && !premiumWords && !premiumAdhkar && !premiumTasbih && !premiumLibrary && !premiumReciters && !premiumAsk && !(import.meta.env.VITE_POLISH_G1 === 'on' && view === 'chat' && route.view === 'tools') && (
          <header className="topbar v2">
            {view === 'about' ? (
              <button type="button" className="v2-icon-btn" onClick={() => (location.hash = '')} aria-label={t.back}>
                <IconChevronBack />
              </button>
            ) : (
              // «مسلم» stays Arabic in every language (identity); its name is read in the interface language. No «i» here:
              // CLAUDE.md §8 keeps the «i» mark to the welcome page's footer alone.
              <h1 className="v2-brand">
                <span className="wordmark" lang="ar" aria-hidden={lang !== 'ar' || undefined}>
                  مسلم
                </span>
                {lang !== 'ar' && <span className="sr-only">{t.appName}</span>}
              </h1>
            )}
            {/* The language button between «مسلم» and the settings (reply 0045 ب, Talal: «شيله من تحت وحطه فوق»): the
                globe and the content language by its own name; it opens the same picker as the settings' «اللغة» row. */}
            <button type="button" className="v2-lang-pill" ref={barInk} onClick={openLang} aria-label={`${t.language}: ${world ? (worldLang(world)?.native ?? world) : shortNativeName(content)}`}>
              <IcGlobeSmall />
              {world ? <bdi lang={layout?.tag ?? world}>{worldLang(world)?.native ?? world}</bdi> : <bdi lang={content}>{shortNativeName(content)}</bdi>}
            </button>
            <div className="v2-actions">
              {view === 'chat' && !inLibrary && !inVerify && turns.length > 0 && (
                <button type="button" className="v2-icon-btn" onClick={() => setTurns([])} aria-label={t.newChat} data-testid="new-chat">
                  <IconPen />
                </button>
              )}
              <button type="button" className="v2-icon-btn" onClick={() => setSheet('settings')} aria-label={t.settings} aria-haspopup="dialog">
                <IconSliders />
              </button>
            </div>
          </header>
          )}

          {/* (in a sura being read it is the reading's own, under its bar: ReaderParts.tsx; a page with its own head to the screen's
              top says it under that head: offline-line/own.ts) */}
          {!online && !premiumAsk && !inReading && !ownLine && (
            <div className="banner banner-offline" role="status">
              {t.offline}
            </div>
          )}
          {USE_MOCK && !inLibrary && <div className="banner banner-demo">{t.demoBanner}</div>}

          {inReading && <div id="reading-top" className="reading-slot" style={{ zIndex: 3 }} />}
          {view === 'about' ? (
            <Suspense fallback={null}>
              <About />
            </Suspense>
          ) : view === 'chat' && route.view === 'tools' ? (
            <Suspense fallback={null}>
              {import.meta.env.VITE_POLISH_G1 === 'on' && PolishHeadProvider ? (
                <PolishHeadProvider value={mhHeader}>
                  <ToolsView tool={route.tool} />
                </PolishHeadProvider>
              ) : (
                <ToolsView tool={route.tool} />
              )}
            </Suspense>
          ) : inLang ? (
            <LangPicker content={world ?? content} onPick={pickLang} />
          ) : inToday && route.view === 'today' ? (
            <Suspense fallback={null}>
              <TodayView tool={route.tool} />
            </Suspense>
          ) : inStarter && route.view === 'starter' ? (
            <Suspense fallback={null}>
              <StarterStep
                id={route.step}
                onAsk={(q) => {
                  navigate('/')
                  submit(q)
                }}
              />
            </Suspense>
          ) : inVerify && Verify ? (
            <Suspense fallback={null}>
              <Verify
                onTry={(text) => {
                  navigate('/')
                  setDraft({ text, n: Date.now() })
                }}
              />
            </Suspense>
          ) : inHadith && route.view === 'hadith' ? (
            <main id="main" className="scroll">
              <Suspense fallback={null}>
                <HadithPage id={route.id} />
              </Suspense>
            </main>
          ) : premiumLibrary && LibraryPremium ? (
            <Suspense fallback={null}>
              <LibraryPremium tab={route.view === 'books' ? 'books' : 'quran'} entry={route.view === 'books' ? route.entry : undefined} />
            </Suspense>
          ) : premiumReciters ? (
            <Suspense fallback={null}>
              {/* the two pages ask and report nothing: those are a sura's */}
              <Quran onAsk={() => undefined} onReport={() => undefined} />
            </Suspense>
          ) : inLibrary ? (
            <main id="main" className={`scroll reader${inReading ? ' is-reading' : ''}`}>
              <Suspense fallback={null}>
              {route.view === 'books' ? (
                <Books
                  book={route.book}
                  seg={route.seg}
                  entry={route.entry}
                  onAsk={(text) => {
                    navigate('/')
                    setDraft({ text, n: Date.now() })
                  }}
                />
              ) : (
                <Quran
                  sura={route.view === 'quran' ? route.sura : undefined}
                  aya={route.view === 'quran' ? route.aya : undefined}
                  onAsk={(text) => {
                    navigate('/')
                    setDraft({ text, n: Date.now() })
                  }}
                  onReport={(q) => {
                    setReportQuotes([q])
                    setSheet('report')
                  }}
                />
              )}
              </Suspense>
            </main>
          ) : premiumAsk && AskPremium ? (
            <Suspense fallback={null}>
              <AskPremium
                turns={turns}
                renderRes={(x) => renderRes(x as Turn)}
                online={online}
                busy={busy}
                onAsk={(q) => submit(q)}
                onOpen={(q, raw, res) => {
                  const id = nextId.current++
                  setTurns([{ id, q, status: 'done', res, raw, restored: true }])
                  if (!askPath) navigate('/ask')
                }}
                onRetry={(x) => run(x.id, x.q, x.demo as DemoKind | undefined, (x as Turn).prev)}
                onNewChat={() => {
                  setTurns([])
                  if (!askPath) navigate('/ask')
                }}
                onSettings={() => setSheet('settings')}
                onLang={openLang}
                langLabel={mhHeader.langLabel}
                langAria={mhHeader.langAria}
                composer={<Composer key={draft?.n ?? 0} onSubmit={(q) => submit(q)} busy={busy} draft={draft} />}
              />
            </Suspense>
          ) : (
            <>
              <main id="main" className={`scroll${turns.length === 0 ? ' is-home' : ''}`} ref={scrollRef}>
                {/* The second version's home page (reply 0032 B, c01): «اسأل» first, the day card, the sections. The
                    question box keeps its place in both states (the slots stay put), so a voice session started on the
                    home page goes on in the conversation: it stays mounted, hidden, while that session is open. */}
                {/* The home as sections with skins (add-on 0072-add255 §1, v2/home/sections/registry.ts): today's looks
                    render exactly as before (the branch below); a look with a skin of its own goes through its chunk. */}
                {!legacyHome ? (
                  <Suspense fallback={<div style={{ height: 640, flex: 'none' }} aria-hidden="true" data-testid="mihrab-wait" />}>
                    <MihrabHome
                      def={homeDef}
                      mine={mine}
                      home={turns.length === 0}
                      header={mhHeader}
                      legacy={{
                        hero:
                          !isNewLook(look) ? (
                            <Suspense fallback={<div style={{ height: look === 'zaman' ? 336 : 372, flex: 'none' }} aria-hidden="true" />}>
                              <SkyTop instrument={look} qibla={qiblaOf(settings.qibla)} />
                            </Suspense>
                          ) : (
                            <Suspense fallback={<div style={{ height: 372, flex: 'none' }} aria-hidden="true" />}>
                              <SkyTop instrument="sky" qibla={qiblaOf(settings.qibla)} />
                            </Suspense>
                          ),
                        next: (
                          <>
                            <NextPrayerLine />
                            <ShortcutsSlot at="times" />
                          </>
                        ),
                      }}
                      onAsk={(q) => submit(q)}
                      ask={(turns.length === 0 || homeVoice) && <AskCard onSubmit={(q) => submit(q)} busy={busy} draft={draft} dormant={turns.length > 0} onVoiceSession={setHomeVoice} />}
                      body={homeBody}
                    />
                  </Suspense>
                ) : (
                  <>
                    {turns.length === 0 && !isNewLook(look) && (
                      <Suspense fallback={<div style={{ height: look === 'zaman' ? 336 : 372, flex: 'none' }} aria-hidden="true" />}>
                        <SkyTop instrument={look} qibla={qiblaOf(settings.qibla)} />
                      </Suspense>
                    )}
                    {turns.length === 0 && <NextPrayerLine />}
                    {turns.length === 0 && <ShortcutsSlot at="times" />}
                    {(turns.length === 0 || homeVoice) && (
                      <AskCard onSubmit={(q) => submit(q)} busy={busy} draft={draft} dormant={turns.length > 0} onVoiceSession={setHomeVoice} />
                    )}
                  </>
                )}
                {turns.length === 0 ? (
                  legacyHome && homeBody
                ) : (
                  <div className="turns" role="log" aria-live="polite" aria-relevant="additions">
                    {turns.map((turn) => (
                      <div key={turn.id} className="turn">
                        <p className="bubble" dir="auto">
                          <span className="sr-only">{t.you}: </span>
                          {turn.q}
                        </p>
                        {/* The answer's card waits on its own file, the line «يبحث…» standing in (Loading). */}
                        <Suspense fallback={<Loading stage={turn.stage ?? 'search'} />}>{renderRes(turn)}</Suspense>
                      </div>
                    ))}
                  </div>
                )}
              </main>
              {turns.length > 0 && <Composer key={draft?.n ?? 0} onSubmit={(q) => submit(q)} busy={busy} draft={draft} />}
            </>
          )}
          {inReading && <div id="reading-foot" className="reading-slot" style={{ zIndex: 3 }} />}
          {showNav && (
            <nav className={`v2-nav${barHidden ? ' is-hidden' : ''}`} aria-label={t.navLabel} ref={navRef}>
              {/* lit where the reader is and nowhere else: a page of «اليوم» lights none of the three (the council of 24 Dec 2026, item 4) */}
              <a href="/" aria-current={view === 'chat' && route.view === 'chat' ? 'page' : undefined} onClick={(e) => (e.preventDefault(), askFromBar())} data-testid="nav-ask">
                <IconChat />
                {t.navAsk}
              </a>
              <a href="/quran" aria-current={inLibrary ? 'page' : undefined} onClick={(e) => (e.preventDefault(), goTo('/quran'))}>
                <IconShelf />
                {t.navLibrary}
              </a>
              <a href="#about" aria-current={view === 'about' ? 'page' : undefined}>
                <IconInfo />
                {t.about}
              </a>
            </nav>
          )}
        </div>
      </div>

      {/* Over everything, except the language picker it opens (which comes back here after a choice). */}
      {welcome && !inLang && (
        <Welcome
          key={welcome}
          mode={welcome === 'brief' ? 'brief' : 'first'}
          onDone={() => setWelcome(null)}
          onStart={() => {
            markWelcomeSeen()
            setWelcome(null)
            goTo('/')
            if (journeyWanted()) setJourney(true)
          }}
          onLanguage={openLang}
        />
      )}
      {journey && (
        <Suspense fallback={null}>
          <JourneyScreen lang={lang} onDone={() => setJourney(false)} />
        </Suspense>
      )}
      <OnceOpened open={sheet === 'settings'}>
      <SettingsSheet
        open={sheet === 'settings'}
        onClose={() => setSheet(null)}
        settings={settings}
        update={update}
        onClear={() => {
          setTurns([])
          setSheet(null)
        }}
        onSources={() => {
          setSheet(null)
          openToday(SOURCES_PATH)
        }}
        onAbout={() => {
          setSheet(null)
          location.hash = 'about'
        }}
        onInstall={() => setSheet('install')}
        onLanguage={openLang}
        onReciters={() => {
          setSheet(null)
          openToday('/quran/reciters')
        }}
        onDownloads={() => {
          setSheet(null)
          openToday('/quran/downloads')
        }}
        onDemo={runDemo}
        onBuild={() => {
          setSheet(null)
          setBuilding(true)
        }}
        thumbPage={previewPage}
      />
      </OnceOpened>
      {building && (
        <Suspense fallback={null}>
          <Builder
            settings={settings}
            update={update}
            page={previewPage}
            onClose={() => setBuilding(false)}
            onDone={() => {
              setBuilding(false)
              setSheet(null)
              navigate('/')
            }}
          />
        </Suspense>
      )}
      <OnceOpened open={aboutSource !== null}>
        <SourceSheet open={aboutSource !== null} onClose={() => setAboutSource(null)} source={aboutSource?.key ?? null} name={aboutSource?.name} url={aboutSource?.url} loc={aboutSource?.loc} />
      </OnceOpened>
      <OnceOpened open={sheet === 'install'}>
        <InstallSheet open={sheet === 'install'} onClose={() => setSheet(null)} />
      </OnceOpened>
      <OnceOpened open={sheet === 'full'}>
        <FullTextSheet open={sheet === 'full'} onClose={() => setSheet(null)} quote={fullQuote} />
      </OnceOpened>
      <OnceOpened open={sheet === 'report'}>
        <ReportSheet open={sheet === 'report'} onClose={() => setSheet(null)} quotes={reportQuotes} />
      </OnceOpened>
      <OnceOpened open={sheet === 'howfound'}>
        <HowFoundSheet open={sheet === 'howfound'} onClose={() => setSheet(null)} res={howFound} />
      </OnceOpened>
      <OnceOpened open={sheet === 'starter'}>
        <StarterSheet
          open={sheet === 'starter'}
          onClose={() => setSheet(null)}
          onOpen={(step) => {
            setSheet(null)
            openToday(starterPath(step))
          }}
        />
      </OnceOpened>
      {isNative() && (
        <Suspense fallback={null}>
          <NativeDevice lang={lang} content={content} go={goNative} welcomeUp={welcomeUp} />
        </Suspense>
      )}
      {isNative() && (
        <Suspense fallback={null}>
          <OccasionIcon lang={lang} atRest={atRest} />
        </Suspense>
      )}
      {isNative() && (
        <Suspense fallback={null}>
          {/* at rest: the home page past the welcome, no question asked, no sheet, no reading open (§(ب)5) */}
          <UpdatePrompt
            lang={lang}
            online={online}
            atRest={atRest}
          />
        </Suspense>
      )}
      {UpdateShot && (
        <Suspense fallback={null}>
          <UpdateShot />
        </Suspense>
      )}
    </I18nContext.Provider>
  )
}
