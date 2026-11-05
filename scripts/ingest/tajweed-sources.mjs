// The tajweed lessons' sources, as approved (add-ons 0072-add122 §3, 0072-add127 §3-§4) and listed in the inventory
// relay/w1/0072-review-queue/reader-qf/tajweed-islamhouse.md (3 November 2026). Nothing is added here that is not in
// those files.

/** [ج] shamela.ws: «تحفة الأطفال والغلمان في تجويد القرآن» with al-Dabbaa's commentary (add127 §3). */
export const SHAMELA_TUHFA = { bookId: 9632 }

/**
 * IslamHouse, for human translations only (add127 §4): per language, the inventory's books.
 * kind 'book': a tajweed book in the category «قواعد التلاوة» (152181); kind 'chapter': «تفسير العشر الأخير…», whose
 * second part has a chapter on tajweed (the inventory's second table). The inventory's ms 2837844 is left out: the
 * inventory says it teaches reading, not tajweed, and is outside the category.
 */
export const ISLAMHOUSE_BOOKS = [
  { lang: 'en', id: 2828018, kind: 'book' },
  { lang: 'en', id: 396784, kind: 'book' },
  { lang: 'en', id: 178975, kind: 'chapter' },
  { lang: 'ur', id: 252115, kind: 'chapter' },
  { lang: 'id', id: 99489, kind: 'chapter' },
  { lang: 'ms', id: 2829096, kind: 'chapter' },
  { lang: 'tr', id: 144106, kind: 'chapter' },
  { lang: 'fr', id: 377519, kind: 'book' },
  { lang: 'fr', id: 327124, kind: 'chapter' },
  { lang: 'es', id: 2843491, kind: 'book' },
  { lang: 'es', id: 314960, kind: 'chapter' },
  { lang: 'bn', id: 899830, kind: 'book' },
  { lang: 'bn', id: 2828614, kind: 'book' },
  { lang: 'bn', id: 373482, kind: 'book' },
  { lang: 'bn', id: 172432, kind: 'chapter' },
  { lang: 'hi', id: 340030, kind: 'chapter' },
]
