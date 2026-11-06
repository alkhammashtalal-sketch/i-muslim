// «دروس التجويد» (add-ons 0072-add122 §3, 0072-add127 §3-§4, 0072-add147 §4): the lesson's entry in the registry, read
// only when the lessons are on (../tajweed-flag.ts: on by default, add-on 0072-add148; off with VITE_TAJWEED_LESSONS=0).
// Named info.ts, not meta.ts, so the registry's glob of the merged lessons does not take it when they are off.
import { withPacks } from '../../i18n/pack-core'
import type { LessonMeta } from '../registry'

export const TAJWEED_META: LessonMeta = {
  id: 'tajweed',
  // no step of the starting path offers it
  starter: '',
  // ar/en ours; the other eight are machine translations, as the interface marks them
  title: withPacks<string>('web/src/lessons/tajweed/info.ts#TAJWEED_META.title', {
    ar: 'دروس التجويد',
    en: 'Tajweed lessons',
    ur: 'تجوید کے اسباق',
    id: 'Pelajaran tajwid',
    ms: 'Pelajaran tajwid',
    tr: 'Tecvid dersleri',
    fr: 'Leçons de tajwid',
    es: 'Lecciones de tajwid',
    bn: 'তাজবীদের পাঠ',
    hi: 'तजवीद के पाठ',
  }),
}
