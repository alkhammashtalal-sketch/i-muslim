// The way into «المسلم الجديد» (add-on 0072-add160 §ج2): its one line on the starting path's sheet and under «شرح مبسّط
// للجديد على الإسلام» in the settings, kept apart from ./strings.ts so the main bundle carries this line alone (the
// rest is read with the page). ar and en written for the app, the others machine translations.
import { withPacks } from '../../i18n/pack-core'

export const NM_ENTRY = withPacks<{ entry: string }>('web/src/starter/new-muslim/entry.ts#NM_ENTRY', {
  ar: { entry: "المسلم الجديد: خطوات قصيرة وخطة لأول {n} يومًا" },
  en: { entry: "The new Muslim: short steps and a plan for the first {n} days" },
  ur: { entry: "نیا مسلمان: مختصر قدم اور پہلے {n} دنوں کا منصوبہ" },
  id: { entry: "Muslim baru: langkah singkat dan rencana untuk {n} hari pertama" },
  ms: { entry: "Muslim baharu: langkah ringkas dan pelan untuk {n} hari pertama" },
  tr: { entry: "Yeni Müslüman: kısa adımlar ve ilk {n} gün için bir plan" },
  fr: { entry: "Le nouveau musulman : de courtes étapes et un plan pour les {n} premiers jours" },
  es: { entry: "El nuevo musulmán: pasos cortos y un plan para los primeros {n} días" },
  bn: { entry: "নতুন মুসলিম: ছোট ধাপ এবং প্রথম {n} দিনের পরিকল্পনা" },
  hi: { entry: "नया मुसलमान: छोटे क़दम और पहले {n} दिनों की योजना" },
})
