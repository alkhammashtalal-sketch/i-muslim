// The daily screens behind /today/<tool> (reply 0032 D). Each fork registers its own tools here; an unknown tool falls
// back to the home page.
import { useEffect, type ComponentType } from 'react'
import { isAndroid } from '../../native/platform'
import { navigate } from '../../quran/route'
import { Calendar } from './Calendar'
import { Goals } from './Goals'
import { Mosques } from './Mosques'
import { PrayerTimes } from './PrayerTimes'
import { Qibla } from './Qibla'
import { Sources } from '../sources/Sources'
import { AboutTranslationsScreen } from '../sources/about-translations-lazy'
import { Mawaqif } from './mawaqif/Mawaqif'
import { NamePage } from './names/NamePage'
import { SalafPage } from './salaf/SalafPage'
import { LessonScreen } from '../../lessons/LessonScreen'
import { ReminderPage } from './reminders/ReminderPage'
import { RamadanPage } from './ramadan/RamadanPage'
import { MonthScreen } from './month/month-lazy'
import { FiveMinutesScreen, FortyScreen, SelfTestScreen, WirdPlanScreen } from '../wird/wird-lazy'
import { NewMuslimScreen } from '../../starter/new-muslim/lazy'
import { QudsiPage } from '../home/qudsi/QudsiPage'
import { RiyadScreen } from '../riyad/riyad-lazy'

export const TODAY_SCREENS: Record<string, ComponentType> = {
  times: PrayerTimes,
  qibla: Qibla,
  calendar: Calendar,
  goals: Goals,
  mosques: Mosques,
  sources: Sources, // at /sources (reply 0033 §أ3), in the same frame
  translations: AboutTranslationsScreen, // «عن الترجمات» at /today/translations (add-on 0072-add160 §ج5), from «المصادر والشكر»
  mawaqif: Mawaqif, // at /mawaqif… (reply 0050), shown once its table is reviewed
  name: NamePage, // «اسم من أسماء الله» at /today/name and /today/name/<n> (add-on 0072-add1), …/share (0072-add10)
  salaf: SalafPage, // «من أقوال السلف» at /today/salaf/<n>/share (add-on 0072-add10 §2) and /today/salaf/<n> (0072-add246 §4)
  qudsi: QudsiPage, // «الحديث القدسي» at /today/qudsi/<n> (a «قصة وفائدة» notification, add-on 0072-add246 §4)
  lesson: LessonScreen, // «علّمني» lessons at /today/lesson/<id> (add-on 0072; web/src/lessons)
  reminder: ReminderPage, // an optional reminder's page at /today/reminder/<kind> (add-on 0072-add30 §5)
  ramadan: RamadanPage, // «رمضان» at /today/ramadan and imuslim://today/ramadan (add-on 0072-add34 §ب8)
  month: MonthScreen, // «جدول مواقيت الشهر» at /today/month, from the times screen (add-on 0072-add68 §2, scope-1.3.2 row 2.5)
  // «يومك وحفظك» (add-on 0072-add163 §٢; web/src/v2/wird), a chunk of their own
  wird: WirdPlanScreen, // «خطتي»
  wirdfive: FiveMinutesScreen, // «جلسة خمس دقائق»
  selftest: SelfTestScreen, // «اختبر حفظك»
  forty: FortyScreen, // «أحاديث للحفظ: من الأربعين النووية»
  riyad: RiyadScreen, // «رياض الصالحين» in the library at /today/riyad, …/<bab>, …/<bab>/<n> (decision 420; web/src/v2/riyad)
  newmuslim: NewMuslimScreen, // «المسلم الجديد» and «أول 30 يومًا» (add-on 0072-add160 §ج2; web/src/starter/new-muslim)
}

/** The mosques screen is not in the Android app: its tile opens Google Maps instead, and nothing is sent to our server
 *  (add-on 0067-add1, native/android/maps.ts); its path goes home. */
const hiddenHere = (tool: string) => tool === 'mosques' && isAndroid()

export function TodayView({ tool }: { tool: string }) {
  // an address kept outside the app (a title in the phone's search) may name a page a later version no longer has
  const S = hiddenHere(tool) ? undefined : TODAY_SCREENS[tool]
  const none = !S
  useEffect(() => {
    if (none) navigate('/')
  }, [none])
  return S ? <S /> : null
}
