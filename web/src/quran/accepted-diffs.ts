// The 36 letter differences between Quran Foundation's words and the King Fahd Complex's Uthmanic text on the 28
// pages that did not match (add-on 0072-add144 §3, Talal 5 Nov 2026), each decided against its print's own official
// reference, and nothing else (the report: relay/w1/0072-review-queue/verify-1.2/pages-28-decided-ar.md):
//   1439 (v4): the Complex's PDF of the print, data/sources/qurancomplex-tarif/standard39-2.pdf (its page = ours + 3);
//   1422 (v2): the Complex's own QCF2 page fonts and text, in its «مصحف المدينة النبوية للنشر الحاسوبي» of 25 Feb 2015
//              (nashr.qurancomplex.gov.sa/download/Al_Madinah_Mushaf_Win_Setup_25-2-2015.rar, Wayback 20170701115804);
//   1405 (v1): the Complex's own QCF_P page fonts and text of 2005 (qurancomplex.gov.sa/Downloads/Fonts/Data.zip,
//              Wayback 20150323013918).
// Only a difference decided (أ), «we match the reference», is here. Each row names QF's exact words (the quarter mark
// taken off and the open tanween unified, as checkPrintPage compares them) and the Complex's exact words at the same
// place; a row applies only where both are exactly so (qcf-match.ts alignPage), so a change in either fails the page
// again. Nothing here changes a glyph, a font or a word of the Complex: it says which of QF's words stand for which of
// the Complex's, and how their glyphs are set:
//   'as-is'  QF's glyphs as QF gives them (one word for two of the Complex's, or two for one);
//   'join'   two QF words drawn as one word, their glyphs touching (15:7 «لوما» in 1439: one word in the print);
//   'split'  one QF word drawn as two, one glyph each, QF's space between them dropped (1439: two words in the print).
// 1439 13:37 (page 254): the print ends line 6 with «بعد» and starts line 7 with «ما»; QF's one word holds the two
// glyphs at the end of line 6. Split here, and the print's lines (add144 §1, mushaf/lines-1439.ts) put «ما» on line 7.
// 1422 89:17, 89:21 (page 593): the Complex's QCF2593.ttf in that archive did not open with libarchive; read with the
// official 7-Zip 23.01 (Talal, add-on 0072-add150 §6; sha256 601c7e86…dcf0d, 364,108 bytes), its 145 glyphs of the page
// are pixel for pixel QF's, at the same widths (relay/w1/0072-review-queue/verify-1.2/p593/), so the two rows are (أ).
export type PrintKey = 'v4' | 'v2' | 'v1'
export type Draw = 'as-is' | 'join' | 'split'
export type AcceptedDiff = { print: PrintKey; row: number; page: number; key: string; at: number; qf: string[]; complex: string[]; draw: Draw }

/** [row of the report, page, sura:ayah, QF's position of the first word, QF's words, the Complex's words]. */
const ROWS: [number, number, string, number, string[], string[]][] = [
  [1, 27, '2:181', 3, ['\u0628\u064E\u0639\u06E1\u062F\u064E \u0645\u064E\u0627'], ['\u0628\u064E\u0639\u06E1\u062F\u064E', '\u0645\u064E\u0627']],
  [2, 177, '8:6', 4, ['\u0628\u064E\u0639\u06E1\u062F\u064E \u0645\u064E\u0627'], ['\u0628\u064E\u0639\u06E1\u062F\u064E', '\u0645\u064E\u0627']],
  [3, 226, '11:41', 6, ['\u0645\u064E\u062C\u06E1\u0631\u06EA\u0649\u0670\u0647\u064E\u0627'], ['\u0645\u064E\u062C\u06E1\u0631\u065C\u0649\u0670\u0647\u064E\u0627']],
  [4, 254, '13:37', 8, ['\u0628\u064E\u0639\u06E1\u062F\u064E \u0645\u064E\u0627'], ['\u0628\u064E\u0639\u06E1\u062F\u064E', '\u0645\u064E\u0627']],
  [5, 262, '15:7', 1, ['\u0644\u0651\u064E\u0648\u06E1', '\u0645\u064E\u0627'], ['\u0644\u0651\u064E\u0648\u06E1\u0645\u064E\u0627']],
  [6, 293, '17:109', 5, ['\u062E\u064F\u0634\u064F\u0648\u0639\u08F0\u0627 \u06E9'], ['\u062E\u064F\u0634\u064F\u0648\u0639\u08F0\u0627\u06E9']],
  [7, 309, '19:58', 29, ['\u0648\u064E\u0628\u064F\u0643\u0650\u064A\u0651\u08F0\u0627 \u06E9'], ['\u0648\u064E\u0628\u064F\u0643\u0650\u064A\u0651\u08F0\u0627\u06E9']],
  [8, 311, '19:79', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06DA'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06DA']],
  [9, 311, '19:82', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06DA'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06DA']],
  [10, 334, '22:18', 37, ['\u064A\u064E\u0634\u064E\u0627\u0653\u0621\u064F \u06E9'], ['\u064A\u064E\u0634\u064E\u0627\u0653\u0621\u064F\u06E9']],
  [11, 341, '22:77', 11, ['\u062A\u064F\u0641\u06E1\u0644\u0650\u062D\u064F\u0648\u0646\u064E \u06E9'], ['\u062A\u064F\u0641\u06E1\u0644\u0650\u062D\u064F\u0648\u0646\u064E\u06E9']],
  [12, 348, '23:100', 6, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653\u06DA'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653\u06DA']],
  [13, 365, '25:60', 13, ['\u0646\u064F\u0641\u064F\u0648\u0631\u08F0\u0627 \u06E9'], ['\u0646\u064F\u0641\u064F\u0648\u0631\u08F0\u0627\u06E9']],
  [14, 367, '26:15', 2, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06D6']],
  [15, 370, '26:62', 2, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653\u06D6']],
  [16, 416, '32:15', 15, ['\u064A\u064E\u0633\u06E1\u062A\u064E\u0643\u06E1\u0628\u0650\u0631\u064F\u0648\u0646\u064E \u06E9'], ['\u064A\u064E\u0633\u06E1\u062A\u064E\u0643\u06E1\u0628\u0650\u0631\u064F\u0648\u0646\u064E\u06E9']],
  [17, 431, '34:27', 7, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06DA'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06DA']],
  [18, 439, '35:43', 9, ['\u0671\u0644\u0633\u0651\u064E\u064A\u0651\u0650\u0626\u064F'], ['\u0671\u0644\u0633\u0651\u064E\u064A\u0651\u0650\u064A\u0654\u064F']],
  [19, 451, '37:130', 3, ['\u0625\u0650\u0644\u06E1 \u064A\u064E\u0627\u0633\u0650\u064A\u0646\u064E'], ['\u0625\u0650\u0644\u06E1', '\u064A\u064E\u0627\u0633\u0650\u064A\u0646\u064E']],
  [20, 454, '38:24', 32, ['\u0648\u064E\u0623\u064E\u0646\u064E\u0627\u0628\u064E \u06E9'], ['\u0648\u064E\u0623\u064E\u0646\u064E\u0627\u0628\u064E\u06E9']],
  [21, 480, '41:38', 12, ['\u064A\u064E\u0633\u06E1\u0640\u0654\u064E\u0645\u064F\u0648\u0646\u064E \u06E9'], ['\u064A\u064E\u0633\u06E1\u0640\u0654\u064E\u0645\u064F\u0648\u0646\u064E\u06E9']],
  [22, 525, '52:37', 7, ['\u0671\u0644\u06E1\u0645\u064F\u0635\u06DC\u064E\u064A\u06E1\u0637\u0650\u0631\u064F\u0648\u0646\u064E'], ['\u0671\u0644\u06E1\u0645\u064F\u0635\u06E3\u064E\u064A\u06E1\u0637\u0650\u0631\u064F\u0648\u0646\u064E']],
  [23, 569, '70:15', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653\u06D6']],
  [24, 569, '70:39', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653\u06D6']],
  [25, 575, '74:16', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653\u06D6']],
  [26, 577, '74:53', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06D6']],
  [27, 577, '74:54', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653']],
  [28, 577, '75:11', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627'], ['\u0643\u064E\u0644\u0651\u064E\u0627']],
  [29, 588, '83:7', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653']],
  [30, 588, '83:14', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06D6']],
  [31, 588, '83:15', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653']],
  [32, 588, '83:18', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653']],
  [33, 589, '84:21', 6, ['\u064A\u064E\u0633\u06E1\u062C\u064F\u062F\u064F\u0648\u0646\u064E\u06E4 \u06E9'], ['\u064A\u064E\u0633\u06E1\u062C\u064F\u062F\u064F\u0648\u0646\u064E\u06E4\u06E9']],
  [34, 593, '89:17', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06D6']],
  [35, 593, '89:21', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u0653\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u0653\u06D6']],
  [36, 601, '104:4', 1, ['\u0643\u0640\u064E\u0644\u0651\u064E\u0627\u06D6'], ['\u0643\u064E\u0644\u0651\u064E\u0627\u06D6']],
]

/** 1439: verdict (أ) for every row; how the glyphs are set where QF's words and the print's differ in number (row 4,
 *  13:37, with the print's lines of add144 §1: «بعد» ends line 6, «ما» starts line 7). */
const V4: Record<number, Draw> = { 1: 'split', 2: 'split', 4: 'split', 5: 'join', 19: 'split' }
const V4_OUT = new Set<number>()
const V2_OUT = new Set<number>()

export const ACCEPTED: AcceptedDiff[] = (['v4', 'v2', 'v1'] as const).flatMap((print) =>
  ROWS.filter(([row]) => !(print === 'v4' ? V4_OUT : print === 'v2' ? V2_OUT : new Set<number>()).has(row)).map(([row, page, key, at, qf, complex]) => ({
    print,
    row,
    page,
    key,
    at,
    qf,
    complex,
    draw: print === 'v4' ? (V4[row] ?? 'as-is') : 'as-is',
  })),
)

/** The accepted differences of one print's page. */
export const acceptedFor = (print: PrintKey, page: number) => ACCEPTED.filter((x) => x.print === print && x.page === page)
