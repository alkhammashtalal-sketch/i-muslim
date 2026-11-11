// «المسلم الجديد» (add-on 0072-add160 §ج2, with research idea #5 «أول 30 يومًا», add-on 0072-add163 §٥): the steps in
// their order (the two testimonies, purity, wudu, prayer, the five prayers, the pillars), each with our short words, the
// ids of the texts that ground it (./texts/, copied from data/processed by scripts/new-muslim/build-texts.mjs) and its
// links into what the app already has (the lessons, the starting path's questions, a screen); the thirty days of the
// plan, made only of those; and the questions that wait for the coordinator (./flag.ts).
import type { Lang } from '../../../../shared/api'
import raw from './path.json'
import { localizeData } from '../../i18n/pack-core'

export type TextId = string // 'quran:S:A' | 'hadith:<HadeethEnc id>'
export type Link = { lesson?: string; starter?: string; screen?: string }
export type NmStep = { id: string; title: Record<Lang, string>; body: Record<Lang, string>; texts: TextId[]; links: Link[] }
export type NmQuestion = { id: string; step: string; answer: TextId; review: string; q: Record<Lang, string> }
/** A day: the items it opens ('nm:<step>', 'starter:<step>', 'lesson:<id>', 'screen:<id>'); a review day says so. */
export type PlanDay = { day: number; do: string[]; review?: boolean }
type PathData = { steps: NmStep[]; questions: NmQuestion[]; plan: PlanDay[] }

const data = localizeData('web/src/starter/new-muslim/path.json', raw) as unknown as PathData

export const NM_STEPS: NmStep[] = data.steps
export const NM_QUESTIONS: NmQuestion[] = data.questions
export const NM_PLAN: PlanDay[] = data.plan
export const PLAN_DAYS = NM_PLAN.length

export { NM_PATH, nmStepOfPath, nmStepPath } from './route'

export const stepById = (id: string) => NM_STEPS.find((s) => s.id === id)
export const questionsOf = (step: string) => NM_QUESTIONS.filter((q) => q.step === step)

/** The app's own screens a day may open. */
export const SCREENS: Record<string, string> = { times: '/today/times', names: '/today/names', adhkar: '/today/adhkar', fatiha: '/quran/1' }
