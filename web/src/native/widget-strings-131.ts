// The new widgets' own words in 1.3.1 (add-on 0072-add246 §2–§3): the gallery's names and descriptions of the widgets
// added for every card of «يومك», and the few lines no screen of the app already says. Everything else the widgets
// write comes from the app's reviewed strings (the qudsi's title and count, «وِردي اليوم», the fasting calendar, the
// weather's states, «شاركهم الأجر», the shortcuts' names). Arabic and English here; the other languages are translated
// later by others (relay/w1/0072-review-queue/add246-widget-strings.json), and until then they read English, never
// Arabic (add246 §5).
import type { Lang } from '../../../shared/api'

/** The new widgets (Widgets.swift MuslimKind): «اليوم», the qudsi, the wird, the khatma, the fasting days, «شاركهم
 *  الأجر» and the shortcuts. */
export type MoreKind = 'day' | 'qudsi' | 'wird' | 'khatma' | 'fasting' | 'shareAjr' | 'links'

export type MoreStrings = {
  names: Record<MoreKind, { name: string; desc: string }>
  /** «آخر قراءة {t}»: under the weather when it is not this hour's (no internet), {t} the reading's time. */
  lastReading: string
  /** The fasting widget's list. */
  fastingNext: string
  fastingNone: string
  /** The wird's ring: the memorised days of the plan, «{n} من {t}» beside it. */
  hifz: string
  /** The wird and the khatma widgets with no plan yet. */
  noPlan: string
  noKhatma: string
}

const ar: MoreStrings = {
  names: {
    day: { name: 'اليوم', desc: 'التاريخ الهجري والميلادي والمناسبة، والطقس، والصلاة القادمة.' },
    qudsi: { name: 'الحديث القدسي لليوم', desc: 'حديث قدسي كل يوم، برقمه وراويه.' },
    wird: { name: 'وِردي اليوم', desc: 'حفظك ومراجعتك اليوم، وتقدّم خطتك.' },
    khatma: { name: 'ختمتي', desc: 'ورد الختمة اليوم، وكم مضى منها.' },
    fasting: { name: 'أيام الصيام', desc: 'الأيام القادمة في تقويم الصيام، بحكم كل يوم.' },
    shareAjr: { name: 'شاركهم الأجر', desc: 'شارك تطبيق مسلم ومحتواه مع من تحب.' },
    links: { name: 'اختصارات', desc: 'القبلة، ودروس الصلاة والوضوء، والقرآن، واسأل، بلمسة.' },
  },
  lastReading: 'آخر قراءة {t}',
  fastingNext: 'الأيام القادمة',
  fastingNone: 'لا يوم معلَّم في الشهر القادم',
  hifz: 'الحفظ',
  noPlan: 'اصنع خطة حفظك في التطبيق',
  noKhatma: 'ابدأ ختمتك في التطبيق',
}

const en: MoreStrings = {
  names: {
    day: { name: 'The day', desc: 'The Hijri and Gregorian date and the occasion, the weather, and the next prayer.' },
    qudsi: { name: 'Qudsi hadith of the day', desc: 'A qudsi hadith each day, with its number and narrator.' },
    wird: { name: 'My portion today', desc: 'Today’s memorisation and review, and how far your plan has come.' },
    khatma: { name: 'My khatma', desc: 'Today’s reading portion of your khatma, and how much is done.' },
    fasting: { name: 'Fasting days', desc: 'The coming days of the fasting calendar, with what each one is.' },
    shareAjr: { name: 'Share the reward', desc: 'Share the Muslim app and what it holds with those you love.' },
    links: { name: 'Shortcuts', desc: 'The qibla, the prayer and ablution lessons, the Quran and Ask, in one tap.' },
  },
  lastReading: 'Last reading {t}',
  fastingNext: 'Coming days',
  fastingNone: 'No marked day in the coming month',
  hifz: 'Memorised',
  noPlan: 'Make your memorisation plan in the app',
  noKhatma: 'Start your khatma in the app',
}

export const MORE_STRINGS: Partial<Record<Lang, MoreStrings>> = { ar, en }

/** The words in a language: Arabic in Arabic, English in every other language until its translation comes. */
export const moreStrings = (lang: Lang): MoreStrings => MORE_STRINGS[lang] ?? en
