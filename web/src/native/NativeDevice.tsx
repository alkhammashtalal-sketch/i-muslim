// What the iOS/Android app does by itself (reply 0033 §ب3), mounted once by App.tsx inside the app only:
//   - the bells and the portion reminder are planned again at launch, at every return to the foreground (Capacitor's
//     «resume» and the page becoming visible), and when the place, the language or the calculation changes;
//   - a tapped alert opens its page (the prayer times, or the portion's page /quran/ward);
//   - the content language's meanings are downloaded once and kept (and checked again at the next resume if a
//     download was cut short), on any network; its quiet line tells the size and the progress, and asks first only
//     above 20 MB (MeaningsStrip, reply 0037 §3.6).
//   - the iOS widgets' data is written again at launch, at each return, and after a change they show (the place, the
//     language, the prayer settings, the tasbih, the adhkar: «muslim:widgets»); a widget's link imuslim://… opens its
//     page (reply 0046, web/src/native/widget-data.ts, @capacitor/app).
//   - never a stale time (add-on 0072-add163 §٥, idea #2; time-watch.ts): the clock, the time zone or the day changing
//     (the native parts' «muslim:timechange», the local midnight, a new zone on return) plans the alerts and writes
//     the widgets' data again;
//   - in the Android app, the back button goes one step back inside it (reply 0066, android/back.ts); a recitation
//     shows on the lock screen through the app's media session (reply 0067, android/media.ts), and the app icon's
//     shortcuts open «سبّح»، «اسأل»، «القبلة»، «أذكار الوقت» in the interface language (android/shortcuts.ts, add-on
//     0072-add30 §3; on iOS the app's own quick actions, QuickActions.swift).
//   - «ترجمة فورية» (add-on 0072-add242 §2): registered in the iPhone app on iOS 18+ (v2/pending/instant-boot.ts).
//   - «صليت» pressed under a prayer's notification (add-on 0072-add278 §1): taken into the log at launch and at every
//     return, iPhone only (prayer-actions.ts).
//   - «تم» pressed under a goal's reminder or alarm (add-on 0072-add280 §3): taken into «أهدافي» at launch and at every
//     return, on both phones (goal-device.ts); the day marked done is then not reminded again.
//   - «بأي صوت ينبّهك وقت الصلاة؟» (add-on 0072-add172 §٣, adhan-sheet.ts): once, when a prayer's alert is first switched
//     on (the times page's event), or at the first open after the update for a person whose alerts were on, never over
//     the welcome page; read from the storage layer alone, so nothing at start waits for it.
// It renders nothing else.
import { App as CapApp } from '@capacitor/app'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { watchAccessibilityPrefs } from './a11y-prefs'
import { endStaleFasting } from './fasting-countdown'
import { refreshAlarmSoundNow } from './fajr-alarm'
import { offline } from './boot'
import { onAlertTap, rescheduleAlerts } from './device'
import { noteAlertTap, noteLaunch, reviewMoment } from './review'
import { MeaningsStrip } from './MeaningsStrip'
import { requestWidgetSync, syncWidgets } from './widget-data'
import { watchTime } from './time-watch'
import { adhanTap } from './android/adhan-tap'
import { installAndroidBack } from './android/back'
import { installAndroidMedia } from './android/media'
import { setIconShortcuts } from './android/shortcuts'
import { isAndroid, platform } from './platform'
import { isLang } from '../i18n'
import { ASK_PATH } from './quick-actions'
import { focusAskSoon } from '../v2/home/focus-ask'
import { cardOfPath, requestOpenCard } from '../v2/home/yourday/open-card'
import { loadPushPrefs } from '../v2/daily/push'
import { forgetGlobalOffset } from '../v2/daily/store'
import { markSoundSheetAsked, soundSheetAsked } from './alert-sounds'
import { SHEET_EVENT, shouldAsk } from './adhan-sheet'
import { bootInstantTranslation } from '../v2/pending/instant-boot'

/** The notifications' «صليت» into the log (prayer-actions.ts), iPhone only. */
const mergePrayed = () => import('./prayer-actions').then((m) => m.mergeInbox()).catch(() => false)
/** The goals' «تم» into «أهدافي» (goal-device.ts); when a goal changed, the alerts are planned again without its day. */
const mergeGoals = (lang: () => string) =>
  import('./goal-device')
    .then((m) => m.mergeGoalInbox())
    .then((changed) => (changed ? rescheduleAlerts(lang()).then(() => true) : false))
    .catch(() => false)

const AdhanSoundSheet = lazy(() => import('./AdhanSoundSheet').then((m) => ({ default: m.AdhanSoundSheet })))

/** imuslim://today/times → /today/times; imuslim://quran/2/32 → /quran/2/32 (the host is the first segment). */
export const widgetPath = (url: string) => {
  const m = /^imuslim:\/\/([^?#]*)(\?[^#]*)?/.exec(url)
  return m ? `/${m[1].replace(/^\/+/, '')}${m[2] ?? ''}` : null
}

/** How long after start the kept reads are read (B11): after the first screen and its own reads. */
const WARM_AFTER_MS = 20_000
const warmKept = async (content: string) => {
  for (const l of new Set([content, 'ar'])) if ((await offline?.ensureKept(l)) === 'partial') return
}

export function NativeDevice({ lang, content, go, welcomeUp = false }: { lang: string; content: string; go: (path: string) => void; welcomeUp?: boolean }) {
  const now = useRef({ lang, content })
  useEffect(() => {
    now.current = { lang, content }
  }, [lang, content])

  // «بأي صوت ينبّهك وقت الصلاة؟» (adhan-sheet.ts): asked once; the mark is set as it opens, so it never comes twice.
  const [soundSheet, setSoundSheet] = useState(false)
  const [soundWanted, setSoundWanted] = useState(() => shouldAsk(loadPushPrefs().bells, soundSheetAsked()))
  useEffect(() => {
    const ask = (e: Event) => {
      const bells = (e as CustomEvent<unknown>).detail
      if (shouldAsk(Array.isArray(bells) ? (bells as string[]) : loadPushPrefs().bells, soundSheetAsked())) setSoundWanted(true)
    }
    window.addEventListener(SHEET_EVENT, ask)
    return () => window.removeEventListener(SHEET_EVENT, ask)
  }, [])
  useEffect(() => {
    if (!soundWanted || welcomeUp) return
    markSoundSheetAsked()
    setSoundWanted(false)
    setSoundSheet(true)
  }, [soundWanted, welcomeUp])

  useEffect(() => {
    void rescheduleAlerts(lang)
  }, [lang])

  // iPhone: «صليت» pressed under a prayer's notification while the app was away (add-on 0072-add278 §1), at launch and
  // at every return (below); never on Android (CLAUDE.md §14).
  useEffect(() => {
    if (platform() === 'ios') void mergePrayed()
    void mergeGoals(() => now.current.lang)
  }, [])

  // An active day for the rating's 7/5 rule, and its check a minute later (add-on 0072-add26 §5, review.ts).
  useEffect(() => {
    noteLaunch()
    reviewMoment('days')
  }, [])

  // iOS's «Reduce Transparency» for the date card's sky (add-on 0071-add16, a11y-prefs.ts).
  useEffect(() => void watchAccessibilityPrefs(), [])

  // «ترجمة فورية»: the iPhone's on-device translation in the row of «الترجمة قيد التنفيذ», iOS 18+ only (add-on
  // 0072-add242 §2; v2/pending/instant-boot.ts). Elsewhere nothing is registered.
  useEffect(() => void bootInstantTranslation(), [])

  // Android's back button: one step inside the app (reply 0066, android/back.ts).
  useEffect(() => (isAndroid() ? installAndroidBack() : undefined), [])

  // Android: the recitation on the lock screen, and the icon's shortcuts in the interface language (reply 0067).
  useEffect(() => {
    if (isAndroid()) installAndroidMedia(() => now.current.lang)
  }, [])
  useEffect(() => {
    if (isAndroid() && isLang(lang)) setIconShortcuts(lang)
  }, [lang])

  useEffect(() => {
    void offline?.ensureMeanings(content)
    // «حديث اليوم» in the language goes with its pack (hadith-day/<lang>.json, kept on the device)
    void offline?.ensureDayFile(content)
  }, [content])

  // «بلا إنترنت» (B11 of 1.3): the hadiths of «أذكار المواقف», the calendar, the lessons and the reminders, and the
  // starting path's stories, read once in the content language and in Arabic (the lessons' own) and kept, a little
  // after start so nothing at start waits for them (offline.ts ensureKept).
  useEffect(() => {
    const t = setTimeout(() => void warmKept(content), WARM_AFTER_MS)
    return () => clearTimeout(t)
  }, [content])

  // iPhone: the suras', the adhkar's and the pages' titles in the phone's own search (title-index.ts), after the start.
  useEffect(() => {
    if (platform() !== 'ios' || !isLang(lang)) return
    const t = setTimeout(() => void import('./title-index').then((m) => m.indexTitles(lang)).catch(() => undefined), WARM_AFTER_MS)
    return () => clearTimeout(t)
  }, [lang])

  useEffect(() => {
    requestWidgetSync()
  }, [lang, content])

  // The time changed under the app: the alerts and the widgets follow it (time-watch.ts).
  useEffect(
    () =>
      watchTime(() => {
        void rescheduleAlerts(now.current.lang)
        void syncWidgets()
      }),
    [],
  )

  useEffect(() => {
    // iOS sends both «resume» and «visibilitychange» on the way back: one run for both.
    let last = 0
    const again = () => {
      if (Date.now() - last < 2000) return
      last = Date.now()
      // The server's Hijri offset read again for this plan (store.ts; fake-clock run F2: an announcement made while the
      // app was away reaches the suhoor's days, the widgets and the reminders now).
      forgetGlobalOffset()
      // Then «منبّه الفجر» with «الأذان مرة» takes a new edition of the short adhan, once (fajr-alarm.ts).
      void rescheduleAlerts(now.current.lang).then(() => refreshAlarmSoundNow(now.current.lang))
      if (platform() === 'ios') void mergePrayed()
      void mergeGoals(() => now.current.lang)
      void offline?.ensureMeanings(now.current.content)
      void offline?.ensureDayFile(now.current.content)
      void warmKept(now.current.content)
      void syncWidgets()
      noteLaunch()
      reviewMoment('days')
      // A Ramadan countdown whose time has passed leaves the Lock Screen (add-on 0072-add34 §ب8).
      endStaleFasting()
    }
    const visible = () => document.visibilityState === 'visible' && again()
    // usePlace (web/src/v2/daily/place.tsx) announces a new place with this event.
    const place = () => {
      void rescheduleAlerts(now.current.lang)
      requestWidgetSync()
    }
    document.addEventListener('resume', again)
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('muslim:place', place)
    // A new Hijri offset moves al-ayyam al-bid (add-on 0072-add30 §5): the reminders are planned again.
    const hijri = () => void rescheduleAlerts(now.current.lang)
    window.addEventListener('muslim:hijri', hijri)
    window.addEventListener('muslim:widgets', requestWidgetSync)
    // An opened alert: no rating asked in the half hour after it (review.ts).
    const off = onAlertTap((path) => {
      noteAlertTap()
      // As a link below: the open page's own query (the evening's adhkar, a lesson's step) does not follow the alert's.
      if (path.includes('?')) history.replaceState(history.state, '', location.pathname + location.hash)
      go(path)
    })
    // A widget's link opens its page.
    const link = CapApp.addListener('appUrlOpen', ({ url }) => {
      const to = widgetPath(url)
      if (!to) return
      // Android: the adhan's own notification, its link carrying the prayer (android/adhan-tap.ts).
      const tapped = isAndroid() ? adhanTap(to) : null
      if (tapped) noteAlertTap()
      const path = tapped ?? to
      // Android: a link is a whole address, so the open page's own query does not follow it (navigate keeps
      // location.search; reply 0067: the icon's shortcuts and NFC tags arrive while any page is open).
      // A widget's link carries its item's part and page (…?part=meaning&wp=3, add-on 0072-add247 §1.1; widget-links.ts):
      // the open page's own query goes, so the link's is the one the page reads.
      // Its #about stays for App.tsx goTo to leave: dropped here, «عن التطبيق» would stay over the page opened.
      if (isAndroid() || path.includes('?')) history.replaceState(history.state, '', location.pathname + location.hash)
      // «اسأل» from the icon's menu (add-on 0072-add30 §3): the home page, its question box focused.
      if (path === ASK_PATH) {
        go('/')
        return focusAskSoon()
      }
      // A widget that opens its card of «يومك» in place (add-on 0072-add246 §2; open-card.ts).
      const card = cardOfPath(path)
      if (card) {
        go('/')
        return requestOpenCard(card)
      }
      go(path)
    })
    return () => {
      document.removeEventListener('resume', again)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('muslim:place', place)
      window.removeEventListener('muslim:hijri', hijri)
      window.removeEventListener('muslim:widgets', requestWidgetSync)
      off()
      void link.then((h) => h.remove())
    }
  }, [go])

  return (
    <>
      {offline && <MeaningsStrip offline={offline} content={content} />}
      {soundSheet && (
        <Suspense fallback={null}>
          <AdhanSoundSheet lang={isLang(lang) ? lang : 'ar'} open onClose={() => setSoundSheet(false)} />
        </Suspense>
      )}
    </>
  )
}
