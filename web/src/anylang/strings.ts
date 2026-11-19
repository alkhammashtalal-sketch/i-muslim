// The any-language layer's own strings (add-on 0072-add179 §1, add-on 0072-add181): shown in a world language alone
// (never in the 32, whose screens do not draw them), so they are not a table of the 32's packs. Arabic is ours and
// English the source the Worker translates them from, with the rest of the interface, into the reader's language
// (scripts/anylang/ui-source-build.ts puts them first, worker/src/anylang/ui.ts translates them); the app reads them
// through anyText() (overlay.ts), the world language's own words where its pack has them, else English.
export const ANYLANG_TABLE_ID = 'web/src/anylang/strings.ts#ANYLANG'

export const ANYLANG_AR = {
  mtReport: 'ترجمة آلية — بلّغنا عن خطأ',
  mark: 'ترجمة آلية',
  supportLang: 'لغة مساندة',
  supportHelp: 'اللغة التي تظهر بها الترجمة البشرية لمعاني القرآن والأحاديث بجانب النص العربي.',
  sacredLine: 'نص الآية والحديث لا يُترجم آليًا أبدًا: يظهر بالعربية، ومعه أقرب ترجمة بشرية بلغة {lang}.',
  inMyLang: 'اعرضه بلغتي',
  translating: 'يُترجم الآن',
  laterEnglish: 'تُعرض الإنجليزية الآن، وتصل لغتك قريبًا.',
  uiArriving: 'واجهة لغتك تُترجم الآن، والإنجليزية تظهر حتى تصل.',
  tier: 'الدرجة: {tier}',
} as const
export type AnyKey = keyof typeof ANYLANG_AR

export const ANYLANG_EN: Record<AnyKey, string> = {
  mtReport: 'Machine translation — tell us about a mistake',
  mark: 'Machine translation',
  supportLang: 'Support language',
  supportHelp: 'The language of the human translation of the meanings of the Quran and of the hadiths shown beside the Arabic text.',
  sacredLine: 'The text of an ayah or a hadith is never machine translated: it shows in Arabic, with the nearest human translation, in {lang}.',
  inMyLang: 'Show it in my language',
  translating: 'Translating now',
  laterEnglish: 'English is shown for now; your language will follow soon.',
  uiArriving: "Your language's interface is being translated; English shows until it arrives.",
  tier: 'Level: {tier}',
}
