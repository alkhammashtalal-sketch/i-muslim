// «المسلم الجديد» in the premium design (relay/w1/topics/newmuslim-premium.md B17), behind VITE_POLISH_NEWMUSLIM: what is
// pure in its two screens, read from the page's own data (../path.json through ../data.ts, the reader's state in
// ../store.ts), nothing computed anew and nothing left out:
//   - the six steps as a path: the step opened («فُتح»), the one where the reader is («أنت هنا»), the others by their
//     number; the line under each name, from path.json: what texts it holds and the lesson or screen it leads to;
//   - the plan's thirty days as dots with no number (CLAUDE.md §11: no count, no points, no streak): the days opened,
//     today, the review days a little taller;
//   - the name of a plan day (the title of its first item, as the current page's list names it);
//   - when «استمع» shows: the chosen reciter has the ayah's sura timed, and it can play now (online, or the sura on the
//     phone), exactly as the Quran reader's own button (v2/reading/ListenSection.tsx).
// worker/test/newmuslim-premium-140.test.ts.
import type { Lang } from '../../../../../shared/api'
import { fill } from '../../../v2/daily/format'
import { hasLesson, lessonPath, LESSONS } from '../../../lessons/registry'
import { STEPS as STARTER } from '../../progress'
import { NM_PLAN, NM_STEPS, nmStepPath, SCREENS, stepById, type Link, type NmStep } from '../data'
import { starterPath } from '../../../quran/route'
import type { Plan } from '../store'
import { NM } from '../strings'
import { NM_PREMIUM } from './strings-nm-premium'

export type StepState = 'open' | 'here' | 'next'

/** The step the reader is at: today's step of the plan when the plan is on and today opens one, else the first step
 *  not opened yet; null when every step is opened and the plan names none. */
export function hereStep(opened: readonly string[], plan: Pick<Plan, 'on' | 'paused' | 'day'>): string | null {
  if (plan.on && !plan.paused) {
    const today = NM_PLAN[plan.day - 1]?.do.find((k) => k.startsWith('nm:'))?.slice(3)
    if (today && stepById(today)) return today
  }
  return NM_STEPS.find((s) => !opened.includes(s.id))?.id ?? null
}

/** Each step's state on the path, in its order. */
export const stepStates = (opened: readonly string[], here: string | null): StepState[] => NM_STEPS.map((s) => (s.id === here ? 'here' : opened.includes(s.id) ? 'open' : 'next'))

const upFirst = (s: string, lang: Lang) => (s ? s.charAt(0).toLocaleUpperCase(lang) + s.slice(1) : s)

/** «آيتان وحديث», «حديث وآيتان»: the kinds of a step's texts in the order they come, each with its number in words. */
export function textsLine(step: NmStep, lang: Lang): string {
  const P = NM_PREMIUM[lang]
  const order: ('ayah' | 'hadith')[] = []
  const n = { ayah: 0, hadith: 0 }
  for (const id of step.texts) {
    const k = id.startsWith('quran:') ? 'ayah' : 'hadith'
    if (!n[k]) order.push(k)
    n[k]++
  }
  const word = (k: 'ayah' | 'hadith') => (n[k] === 1 ? P[`${k}1`] : n[k] === 2 ? P[`${k}2`] : P[`${k}N`])
  return upFirst(order.length === 2 ? fill(P.and, { a: word(order[0]), b: word(order[1]) }) : order.length ? word(order[0]) : '', lang)
}

const LESSON_WORD = { wudu: 'lessonWudu', prayer: 'lessonPrayer', hajj: 'lessonHajj' } as const

/** «مع درس الوضوء», «مع مواقيت الصلاة»: the first lesson or screen a step leads to (path.json `links`), or nothing. */
export function linkLine(step: NmStep, lang: Lang): string {
  const P = NM_PREMIUM[lang]
  for (const l of step.links) {
    if (l.lesson && hasLesson(l.lesson) && l.lesson in LESSON_WORD) return fill(P.withX, { x: P[LESSON_WORD[l.lesson as keyof typeof LESSON_WORD]] })
    if (l.screen && SCREENS[l.screen]) return fill(P.withX, { x: NM[lang][l.screen as 'times' | 'names' | 'adhkar' | 'fatiha'] })
  }
  return ''
}

/** The line under a step's name on the path. */
export const stepLine = (step: NmStep, lang: Lang) => [textsLine(step, lang), linkLine(step, lang)].filter(Boolean).join(' · ')

/** A link of a step or a plan day, as the current page has it (NewMuslim.tsx itemOf): a step, a question of the
 *  starting path (its title, and its question under it), a lesson, a screen of the app. */
export type NmItem = { key: string; kind: 'nm' | 'starter' | 'lesson' | 'screen'; title: string; sub?: string; href: string }
export function nmItem(key: string, lang: Lang): NmItem | null {
  const [kind, id] = key.split(':')
  if (kind === 'nm') {
    const s = stepById(id)
    return s ? { key, kind, title: s.title[lang] ?? s.title.en, href: nmStepPath(id) } : null
  }
  if (kind === 'starter') {
    const s = STARTER.find((x) => x.id === id)
    return s ? { key, kind, title: s.title[lang] ?? s.title.en, sub: s.q[lang] ?? s.q.en, href: starterPath(id) } : null
  }
  if (kind === 'lesson') return hasLesson(id) ? { key, kind, title: LESSONS[id].title[lang] ?? LESSONS[id].title.en, href: lessonPath(id) } : null
  if (kind === 'screen' && SCREENS[id]) return { key, kind, title: NM[lang][id as 'times' | 'names' | 'adhkar' | 'fatiha'], href: SCREENS[id] }
  return null
}
export const linkKey = (l: Link) => (l.lesson ? `lesson:${l.lesson}` : l.starter ? `starter:${l.starter}` : `screen:${l.screen}`)
const items = (keys: string[], lang: Lang) => keys.map((k) => nmItem(k, lang)).filter((x): x is NmItem => !!x)

/** A plan day's items, in order. */
export const dayItems = (day: number, lang: Lang): NmItem[] => items(NM_PLAN[day - 1]?.do ?? [], lang)

/** A step's links, every one of path.json: the starting path's questions («في مسار البداية»), and the lessons and screens
 *  («تعلّم أكثر»), each group in path.json's order. */
export function stepLinks(step: NmStep, lang: Lang): { starter: NmItem[]; more: NmItem[] } {
  const all = items(step.links.map(linkKey), lang)
  return { starter: all.filter((x) => x.kind === 'starter'), more: all.filter((x) => x.kind !== 'starter') }
}

/** The name of a plan day: its first item's title. */
export const dayName = (day: number, lang: Lang): string => dayItems(day, lang)[0]?.title ?? ''

/** The daily reminder's whole text: «اليوم {n}: {اسم الخطوة}», nothing more. */
export const reminderText = (dayLabel: string, name: string) => `${dayLabel}: ${name}`

export type Dot = { day: number; seen: boolean; today: boolean; review: boolean }
/** The thirty days as dots, in order: no number on any. */
export const dayDots = (plan: Pick<Plan, 'day' | 'seen'>): Dot[] => NM_PLAN.map((d) => ({ day: d.day, seen: plan.seen.includes(d.day), today: d.day === plan.day, review: !!d.review }))

/** «استمع» under an ayah: only where the Quran reader's own button would play it now. */
export function listenShown(o: { timed: boolean; online: boolean; onPhone: boolean; playing: boolean }): boolean {
  return o.timed && (o.online || o.onPhone || o.playing)
}

/** What the two screens never say (CLAUDE.md §11: «لا عدد ولا نقاط ولا أيام متتالية»): progress as a number or a
 *  share, points, a score, a streak, days in a row, a level. The e2e reads every text of the screens against it, and the
 *  unit test reads the new words in all 32 languages. */
export const NO_COUNT: RegExp[] = [
  /[%٪]/,
  /\b(streak|points?|score|xp|badges?|level \d|in a row|completed \d|\d+\s*\/\s*\d+)\b/i,
  /(نقاط|نقطة|متتالي|متتالية|سلسلة|إنجاز|أنجزت|نسبة|مستوى \d|درجاتك)/,
  /\d+\s*(?:من|of)\s*\d+\s*(?:أيام|days)/i,
]
export const countFree = (text: string) => NO_COUNT.every((r) => !r.test(text))
