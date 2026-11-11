// «الحج والعمرة خطوة خطوة» (add-on 0072-add160 §ب5): its review page is relay/w1/0072-review-queue/hajj-1.3. Read at
// start (registry.ts): the starter path's «الحج» step offers it, beside the prayer lesson on «الصلاة» and the ablution
// lesson on «الطهارة»; the page itself is lesson-hajj.tsx, a lazy chunk.
import { withPacks } from '../../i18n/pack-core'
import type { LessonMeta } from '../registry'

export const META: LessonMeta = {
  id: 'hajj',
  starter: 'hajj',
  // ar/en written for this lesson; the other eight are machine translations
  title: withPacks<string>('web/src/lessons/hajj/meta.ts#META.title', {
    ar: 'علّمني الحج والعمرة',
    en: 'Teach me Hajj and Umrah',
    ur: 'مجھے حج اور عمرہ سکھائیں',
    id: 'Ajari saya haji dan umrah',
    ms: 'Ajar saya haji dan umrah',
    tr: 'Bana haccı ve umreyi öğret',
    fr: 'Apprenez-moi le hajj et la omra',
    es: 'Enséñame el hach y la umra',
    bn: 'আমাকে হজ ও উমরাহ শেখান',
    hi: 'मुझे हज और उमरा सिखाइए',
  }),
}
