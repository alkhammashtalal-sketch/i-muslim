// The ayah round the shamsa in the welcome painting (add-on 0072-add257 §1, §2.3, §2.4): the last 17 words of Ar-Ra'd
// 13:17, exactly as data/processed/quran.jsonl has them (source أ; relay/w1/0072-review-queue/welcome-lamp/ring-ayah.txt),
// and the sura's name as the same file has it (its sura_name). The words are painted in the picture (welcome-B5.webp);
// here only its sura and number are used, for the reference under the ring and for the screen reader (which reads the
// reference, not the words: CLAUDE.md §11, pending Talal's answer to decision 379). In the premium welcome (design.ts) the
// words are drawn live in the cloud from `text` below (AyahCloud.tsx), letter for letter. The text is kept, never typed or changed:
// worker/test/welcome-0048.test.ts checks them byte for byte against ring-ayah.txt and quran.jsonl.
export const RING_AYAH = {
  sura: 13,
  aya: 17,
  suraName: 'الرعد',
  text: 'فَأَمَّا الزَّبَدُ فَيَذْهَبُ جُفَاءً ۖ وَأَمَّا مَا يَنفَعُ النَّاسَ فَيَمْكُثُ فِي الْأَرْضِ ۚ كَذَٰلِكَ يَضْرِبُ اللَّهُ الْأَمْثَالَ',
} as const
