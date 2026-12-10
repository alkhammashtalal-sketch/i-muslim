// Add-on 0072-add279 §2 and §4 (Talal 3 Dec 10:46): when each list of adhkar is said, and the virtue of each dhikr,
// from the fixed sources alone, letter for letter. Nothing here is written by us or by a model: each text is cut from
// its source by the rule below, and what we choose is only which hint, paragraph or words of the source to show.
//   - The virtue (§4): the words of the dhikr's own hadith that state its reward (`stated`), or those of another sahih
//     or hasan HadeethEnc hadith on the same dhikr (`other`), or none (`none`: the app shows the agreed line, «لم يثبت له
//     فضل خاص، وفضل الذكر عمومًا:», with the general proof below, a sahih hadith of HadeethEnc). With it, its explanation:
//     a whole hint (فائدة) or a whole paragraph of HadeethEnc's explanation of the same hadith.
//   - The time (§2): for each list, what the sources say of its time: whole hints and cut sentences of HadeethEnc, and
//     the answers of Sheikh Ibn Baz on binbaz.org.sa (read 4 Dec 2026; their pages saved in
//     data/adhkar-sources/binbaz-times.json), each with its link.
// The words are found in the source with the diacritics set aside, and written as the source has them (diacritics
// included). Every language's text is HadeethEnc's own row of the same hadith: the hint or paragraph at the same place
// only where that row has as many hints or paragraphs as the Arabic (else none, and the app says so), and a hadith's
// whole text. Nothing is translated here.
//   node scripts/daily/adhkar279-build.mjs           → data/adhkar-virtues.json, data/adhkar-times.json, data/adhkar-notes/*.json
//   node scripts/daily/adhkar279-build.mjs --check   → exit 1 when a file differs from what the sources give
// Reads data/processed/hadith*.jsonl (outside git; PROCESSED_DIR=<dir> for another checkout's) and the saved answers.
// Checked by worker/test/adhkar-virtues-0072-add279.test.ts.
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'

const ROOT = path.resolve(import.meta.dirname, '../..')
const P = (...x) => path.join(ROOT, ...x)
const PROC = process.env.PROCESSED_DIR ? path.resolve(process.env.PROCESSED_DIR) : P('data/processed')
const FILES = ['hadith.jsonl', 'hadith-add216.jsonl', 'hadith-add269.jsonl'].map((f) => path.join(PROC, f)).filter((f) => fs.existsSync(f))
const BINBAZ = P('data/adhkar-sources/binbaz-times.json')
// Batch 2: Sheikh Ibn Uthaymeen's answers, read from binothaimeen.net's own API (its pages are drawn in the browser).
const UTHAYMEEN = P('data/adhkar-sources/binothaimeen-times.json')
export const OUT_VIRTUES = P('data/adhkar-virtues.json')
export const OUT_TIMES = P('data/adhkar-times.json')
export const OUT_NOTES = P('data/adhkar-notes')

/** The app's 32 languages (shared/langs.ts), but Arabic, whose texts are in the two files themselves. */
export const LANGS = ['en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi', 'fa', 'ru', 'zh', 'sw', 'ha', 'de', 'ps', 'uz', 'bs', 'so', 'am', 'yo', 'tl', 'ta', 'ml', 'ku', 'th', 'vi', 'ja', 'pt', 'it', 'az']

// ---- What we choose (§4): by hadith, the words of the reward, found with the diacritics set aside. ----
// `explain`: { field: 'hints' | 'explanation', index } — a whole hint, or a whole paragraph (non-empty line) of the
// explanation. `other`: the hadith whose words are the reward, and its words.
const VIRTUES = [
  { id: '3008', kind: 'none' },
  { id: '5490', kind: 'none' },
  {
    id: '5503',
    kind: 'stated',
    words: ['سيد الاستغفار', 'ومن قالها من النهار موقنا بها، فمات من يومه قبل أن يمسي، فهو من أهل الجنة، ومن قالها من الليل وهو موقن بها، فمات قبل أن يصبح، فهو من أهل الجنة'],
    explain: { field: 'hints', index: 1 },
    // review-1: its own words carry the time («من النهار»، «من الليل»), so no «الوقت» line under them
    noWhen: true,
  },
  // review-1: hint 4 (with its rows in the languages) in place of paragraph 3, which ends on a hanging «:»
  { id: '5508', kind: 'stated', words: ['لو وزنت بما قلت منذ اليوم لوزنتهن'], explain: { field: 'hints', index: 4 } },
  { id: '6082', kind: 'stated', words: ['تكفيك من كل شيء'], explain: { field: 'hints', index: 0 } },
  { id: '6093', kind: 'stated', words: ['لم تصبه فجأة بلاء، حتى يصبح', 'لم تصبه فجأة بلاء حتى يمسي'], explain: { field: 'hints', index: 0 } },
  { id: '66086', kind: 'stated', words: ['لم يضره حمة تلك الليلة'], explain: { field: 'hints', index: 1 } },
  // review-2: its time is its own words' «في ليلة», in every place it is shown (the night list, and «النوم»)
  { id: '6274', kind: 'stated', words: ['كفتاه'], explain: { field: 'explanation', index: 0 }, when: 'night' },
  // The two suras before sleep: their hadith names no reward; al-Mulk's own is hadith 6260 (hasan), of the sura itself.
  { id: '65260', kind: 'other', other: { id: '6260', words: ['من القرآن سورة ثلاثون آية شفعت لرجل حتى غفر له، وهي: تبارك الذي بيده الملك'] } },
  { id: '3006', kind: 'none' },
  { id: '5485', kind: 'none' },
  // Batch 2 (add279 §2–§4): «النوم» and «الاستيقاظ» of «أذكار المواقف» (data/mawaqif.json), by hadith; `at` a situation
  // where the same hadith's dhikr there has its own entry (65913: its sleeping words, and its waking ones).
  { id: '65913', kind: 'none', explain: { field: 'hints', index: 1 } },
  {
    id: '65913',
    at: 'waking',
    kind: 'other',
    other: { id: '3731', words: ['فإن استيقظ فذكر الله، انحلت عقدة'] },
    explain: { from: '3731', field: 'hints', index: 1 },
  },
  { id: '6034', kind: 'none', explain: { field: 'hints', index: 6 } },
  { id: '65911', kind: 'stated', words: ['فإن مت من ليلتك، فأنت على الفطرة', 'واجعلهن آخر ما تتكلم به'], explain: { field: 'hints', index: 0 } },
  { id: '6167', kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '65912', kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5882', kind: 'none', explain: { field: 'hints', index: 1 } },
  // review-2: hint 1 («هذا الذكر لا يقال إلا في نوم الليل») is of this dhikr alone: under it, never at the list's head
  { id: '6076', kind: 'stated', words: ['فهو خير لكما من خادم'], explain: { field: 'hints', index: 4 }, more: [{ field: 'hints', index: 1 }] },
  // 3b fix verification: the Mu'awwidhat before sleep (al-Ikhlas and the two, word for word 5879's second narration):
  // its hadith names no reward; the two suras' own merit is 65448's (sahih, Muslim), as 5879 ← 65448 in batch 3b
  { id: '65060', kind: 'other', other: { id: '65448', words: ['أنزل -أو أنزلت- علي آيات لم ير مثلهن قط، المعوذتين'] }, explain: { field: 'hints', index: 0 } },
  // review-2: its words carry its time («من تعار من الليل»): no «عند الاستيقاظ» line from the situation
  { id: '65725', kind: 'stated', words: ['استجيب له، فإن توضأ وصلى قبلت صلاته'], explain: { field: 'hints', index: 1 }, noWhen: true },
  // proposed to «النوم» (batch 2): HadeethEnc's own sleep dhikr, of category 308, not in the situation before
  { id: '6335', kind: 'none', explain: { field: 'hints', index: 0 } },
  // Batch 3a (add279 §4, ramadan148 10 Dec 2026): the sections of HadeethEnc's categories on the adhkar page — 302 (the
  // general adhkar), 303 (the home), 306 (the mosque), 307 (hardship). `batch: 3`: hidden until the coordinator writes
  // `batch3Status` «reviewed» after the independent review (r140/adhkar-batch3-review-packet.md). Not here: 5511 (its
  // hadith warns of a gathering with no dhikr; it names no dhikr with a reward).
  // 3a review (r140/adhkar-batch3a-review.md): 3037's words with their condition; 5473 («إسناده صحيح», CLAUDE.md §3
  // rule 10) `none`, its reward sentence the explainer's, not the hadith's; 3504's explanation paragraph 0 (18 languages).
  { id: '3567', batch: 3, kind: 'stated', words: ['أفضل الذكر: لا إله إلا الله، وأفضل الدعاء: الحمد لله'], explain: { field: 'hints', index: 0 } },
  { id: '5475', batch: 3, kind: 'stated', words: ['أحب الكلام إلى الله أربع'] },
  { id: '5477', batch: 3, kind: 'stated', words: ['الباقيات الصالحات'], explain: { field: 'hints', index: 1 } },
  { id: '5507', batch: 3, kind: 'stated', words: ['كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن'], explain: { field: 'hints', index: 1 } },
  { id: '6211', batch: 3, kind: 'stated', words: ['أحب إلي مما طلعت عليه الشمس'], explain: { field: 'hints', index: 0 } },
  { id: '6273', batch: 3, kind: 'stated', words: ['صدقه ربه', 'من قالها في مرضه ثم مات لم تطعمه النار'], explain: { field: 'hints', index: 0 } },
  { id: '65906', batch: 3, kind: 'stated', words: ['وجبت له الجنة'], explain: { field: 'hints', index: 0 } },
  { id: '65910', batch: 3, kind: 'stated', words: ['فإن هؤلاء تجمع لك دنياك وآخرتك'], explain: { field: 'hints', index: 0 } },
  { id: '65928', batch: 3, kind: 'stated', words: ['من صلى علي واحدة صلى الله عليه عشرا'], explain: { field: 'hints', index: 0 } },
  { id: '3037', batch: 3, kind: 'stated', words: ['إذا دخل الرجل بيته، فذكر الله عند دخوله وعند طعامه، قال الشيطان: لا مبيت لكم، ولا عشاء'], explain: { field: 'hints', index: 0 } },
  { id: '3504', batch: 3, kind: 'stated', words: ['هديت وكفيت ووقيت، وتنحى عنه الشيطان'], explain: { field: 'explanation', index: 0 } },
  { id: '8294', batch: 3, kind: 'stated', words: ['حفظ مني سائر اليوم'], explain: { field: 'hints', index: 0 } },
  { id: '65092', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '4949', batch: 3, kind: 'none', explain: { field: 'hints', index: 4 } },
  { id: '5024', batch: 3, kind: 'none', explain: { field: 'hints', index: 3 } },
  { id: '5141', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '5473', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  // Batch 3b (add279 §4, ramadan148 10 Dec 2026): HadeethEnc's categories 308 (the occasions), 313 (the prophetic
  // supplications) and 465 (the prayer's adhkar), then «أذكار المواقف» beyond «النوم» and «الاستيقاظ» (data/mawaqif.json).
  // Same marker and switch as 3a (r140/adhkar-batch3b-review-packet.md). A hadith with an entry already (batches 1, 2,
  // 3a) keeps it. Not here, each a warning or a deed rather than a dhikr with a reward: 5403 and 6014 (who hears the
  // Prophet named and does not pray on him), 66069 (do not wish for death; its hint 2: better left), 65525 and 3546
  // («إني صائم»: a reply; 3546's reward is the fast's), 6185 (breaking the fast on dates) and 4498 (the suhoor).
  // 3b review (r140/adhkar-batch3b-review.md §5): where another sahih HadeethEnc hadith states a virtue for the same
  // dhikr, it is shown «من حديث آخر» (batch 1's 65260 ← 6260): 5377 ← 65928 (the salat on the Prophet), 2932 ← 65921
  // (asking for well-being), 65462 and 65188 ← 65915 (asking for Paradise), 6203 and 65102 ← 65905 (its own opening
  // sentence word for word, the reward's «في يوم مائة مرة» kept in the words), 65103 and 5879 ← 65448 (the two suras' own
  // merit), 10930 ← 65910 (the four words its «هؤلاء» names, all in 10930). Each keeps its own hint.
  // 3b review §3: a none entry's hint that itself says «فضل» swapped for a neutral one of the same hadith, the same
  // languages' rows (5329 h0 → h1, 10930 h1 → h0, 10571 h2 → h1, 5212 h3 → h0); 5483 h0 kept, none serves as well.
  // 3b review §2: 66257's and 65772's words without their leading «إلا», so the quote opens on the reward itself
  // Language reach (§1, after the flip): 22 explained entries whose hint had no language row moved to a paragraph of the
  // same hadith's explanation that HadeethEnc's own rows have in more languages, as 3504 in 3a: neutral, no reward claimed
  // in it, a whole paragraph (none ending on «:»). Kept where every such paragraph claims a benefit (5469 «سبباً في شفاء
  // المريض», 6206 «من أسباب الفرج», 8956's last), only glosses a fragment, or ends hanging; or where the rows split the paragraphs differently though their
  // count matches (8956: ur's and fa's paragraph 2 is the Arabic's 1) (r140/adhkar-batch3b-review-packet.md, «language reach»)
  // 3b fix verification: 10930's quote from 65910 also cuts the four words its «هؤلاء» names, from the same narration
  // («قل: اللهم اغفر لي وارحمني وعافني وارزقني» … «فإن هؤلاء…»), so the quote does not open on a word with no referent
  // 308
  { id: '3102', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '3492', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '3578', batch: 3, kind: 'stated', words: ['إني لأعلم كلمة لو قالها ذهب عنه ما يجد'], explain: { field: 'hints', index: 2 } },
  { id: '4828', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '5271', batch: 3, kind: 'stated', words: ['إن ربك تعالى يعجب من عبده إذا قال: اغفر لي ذنوبي، يعلم أنه لا يغفر الذنوب غيري'], explain: { field: 'explanation', index: 0 } },
  { id: '5431', batch: 3, kind: 'stated', words: ['غفر له ما تقدم من ذنبه'], explain: { field: 'hints', index: 1 } },
  { id: '5879', batch: 3, kind: 'other', other: { id: '65448', words: ['أنزل -أو أنزلت- علي آيات لم ير مثلهن قط، المعوذتين'] }, explain: { field: 'explanation', index: 0 } },
  { id: '5932', batch: 3, kind: 'stated', words: ['لم يضره شيء حتى يرتحل من منزله ذلك'], explain: { field: 'hints', index: 3 } },
  { id: '5937', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '5976', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '6177', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '6206', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '8956', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '8957', batch: 3, kind: 'none', explain: { field: 'explanation', index: 3 } },
  { id: '65105', batch: 3, kind: 'stated', words: ['ففعلت ذلك فأذهبه الله عني'], explain: { field: 'hints', index: 1 } },
  { id: '65511', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65527', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65528', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65916', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '65923', batch: 3, kind: 'stated', words: ['إن تكلم بخير كان طابعا عليهن إلى يوم القيامة، وإن تكلم بغير ذلك كان كفارة له'], explain: { field: 'hints', index: 3 } },
  { id: '65952', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '66011', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '66116', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '66243', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '66257', batch: 3, kind: 'stated', words: ['غفر له ما كان في مجلسه ذلك'], explain: { field: 'hints', index: 1 } },
  // 313
  { id: '2932', batch: 3, kind: 'other', other: { id: '65921', words: ['وسلوا الله المعافاة، فإنه لم يؤت أحد بعد اليقين خيرا من المعافاة'] }, explain: { field: 'hints', index: 1 } },
  { id: '3056', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '3057', batch: 3, kind: 'none', explain: { field: 'hints', index: 6 } },
  { id: '3142', batch: 3, kind: 'none', explain: { field: 'hints', index: 3 } },
  { id: '3167', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '3596', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '3598', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '5329', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '5469', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5482', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5483', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5487', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '5488', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '5489', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5491', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '5502', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5878', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5883', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '5884', batch: 3, kind: 'stated', words: ['لو كان عليك مثل جبل صير دينا أداه الله عنك'], explain: { field: 'hints', index: 3 } },
  { id: '5914', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5915', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '6003', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '6040', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '6047', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '6072', batch: 3, kind: 'none', explain: { field: 'hints', index: 4 } },
  { id: '6102', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '6112', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '6163', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '6331', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '10410', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '11206', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '11300', batch: 3, kind: 'none', explain: { field: 'hints', index: 16 } },
  { id: '65188', batch: 3, kind: 'other', other: { id: '65915', words: ['من سأل الله الجنة ثلاث مرات قالت الجنة: اللهم أدخله الجنة، ومن استجار من النار ثلاث مرات قالت النار: اللهم أجره من النار'] }, explain: { field: 'hints', index: 1 } },
  { id: '65304', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '65461', batch: 3, kind: 'none', explain: { field: 'hints', index: 3 } },
  { id: '65873', batch: 3, kind: 'none', explain: { field: 'hints', index: 1 } },
  { id: '65876', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65914', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65915', batch: 3, kind: 'stated', words: ['من سأل الله الجنة ثلاث مرات قالت الجنة: اللهم أدخله الجنة، ومن استجار من النار ثلاث مرات قالت النار: اللهم أجره من النار'], explain: { field: 'hints', index: 0 } },
  { id: '65921', batch: 3, kind: 'stated', words: ['وسلوا الله المعافاة، فإنه لم يؤت أحد بعد اليقين خيرا من المعافاة'], explain: { field: 'hints', index: 2 } },
  { id: '65922', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '66012', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  // 465
  { id: '3103', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '3104', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '3518', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '3566', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '4826', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '5212', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '5377', batch: 3, kind: 'other', other: { id: '65928', words: ['من صلى علي واحدة صلى الله عليه عشرا'] }, explain: { field: 'hints', index: 3 } },
  { id: '6015', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '6203', batch: 3, kind: 'other', other: { id: '65905', words: ['من قال: لا إله إلا الله، وحده لا شريك له، له الملك وله الحمد، وهو على كل شيء قدير، في يوم مائة مرة، كانت له عدل عشر رقاب، وكتبت له مائة حسنة، ومحيت عنه مائة سيئة، وكانت له حرزا من الشيطان يومه ذلك حتى يمسي'] }, explain: { field: 'hints', index: 0 } },
  { id: '6259', batch: 3, kind: 'stated', words: ['معقبات لا يخيب قائلهن -أو فاعلهن- دبر كل صلاة مكتوبة'], explain: { field: 'hints', index: 0 } },
  { id: '8280', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '8281', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '8311', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '10903', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '10904', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '10905', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '10915', batch: 3, kind: 'stated', words: ['أما هذا فقد ملأ يده من الخير'], explain: { field: 'explanation', index: 0 } },
  { id: '10924', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '10930', batch: 3, kind: 'other', other: { id: '65910', words: ['قل: اللهم اغفر لي وارحمني وعافني وارزقني', 'فإن هؤلاء تجمع لك دنياك وآخرتك'] }, explain: { field: 'hints', index: 0 } },
  { id: '10943', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '10947', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '10948', batch: 3, kind: 'stated', words: ['غفرت خطاياه وإن كانت مثل زبد البحر'], explain: { field: 'hints', index: 3 } },
  { id: '10950', batch: 3, kind: 'stated', words: ['من قرأ آية الكرسي في دبر كل صلاة مكتوبة لم يمنعه من دخول الجنة إلا أن يموت'], explain: { field: 'hints', index: 0 } },
  { id: '65101', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65102', batch: 3, kind: 'other', other: { id: '65905', words: ['من قال: لا إله إلا الله، وحده لا شريك له، له الملك وله الحمد، وهو على كل شيء قدير، في يوم مائة مرة، كانت له عدل عشر رقاب، وكتبت له مائة حسنة، ومحيت عنه مائة سيئة، وكانت له حرزا من الشيطان يومه ذلك حتى يمسي'] }, explain: { field: 'hints', index: 0 } },
  { id: '65103', batch: 3, kind: 'other', other: { id: '65448', words: ['أنزل -أو أنزلت- علي آيات لم ير مثلهن قط، المعوذتين'] }, explain: { field: 'hints', index: 1 } },
  { id: '65443', batch: 3, kind: 'stated', words: ['عجبت لها، فتحت لها أبواب السماء'], explain: { field: 'hints', index: 0 } },
  { id: '65462', batch: 3, kind: 'other', other: { id: '65915', words: ['من سأل الله الجنة ثلاث مرات قالت الجنة: اللهم أدخله الجنة، ومن استجار من النار ثلاث مرات قالت النار: اللهم أجره من النار'] }, explain: { field: 'hints', index: 1 } },
  // its three hints are of the imam's facing and the right side, none of its supplication: no explanation
  { id: '65746', batch: 3, kind: 'none' },
  // «أذكار المواقف» (beyond «النوم» and «الاستيقاظ», and the hadiths of the categories above)
  { id: '3058', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '3150', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '10571', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '10046', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65997', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65999', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '66001', batch: 3, kind: 'none', explain: { field: 'hints', index: 6 } },
  { id: '6272', batch: 3, kind: 'stated', words: ['غفر له ذنبه'], explain: { field: 'hints', index: 0 } },
  { id: '10635', batch: 3, kind: 'stated', words: ['حلت له شفاعتي يوم القيامة'], explain: { field: 'hints', index: 2 } },
  // «سنده صحيح» (class `accepted`): shown as «إسناده صحيح» (CLAUDE.md §3 rule 10)
  { id: '10110', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '66058', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65010', batch: 3, kind: 'stated', words: ['فأما من قال: مطرنا بفضل الله ورحمته، فذلك مؤمن بي وكافر بالكوكب'], explain: { field: 'hints', index: 0 } },
  { id: '5337', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65919', batch: 3, kind: 'stated', words: ['فإنه لم يدع بها رجل مسلم في شيء قط إلا استجاب الله له'], explain: { field: 'hints', index: 0 } },
  { id: '3293', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '65772', batch: 3, kind: 'stated', words: ['أخلف الله له خيرا منها'], explain: { field: 'hints', index: 1 } },
  { id: '3290', batch: 3, kind: 'none', explain: { field: 'hints', index: 6 } },
  { id: '6270', batch: 3, kind: 'stated', words: ['من عاد مريضا، لم يحضر أجله', 'إلا عافاه الله من ذلك المرض'], explain: { field: 'hints', index: 1 } },
  { id: '5542', batch: 3, kind: 'none', explain: { field: 'hints', index: 2 } },
  { id: '6018', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '3285', batch: 3, kind: 'stated', words: ['فليستعذ من شرها، ولا يذكرها لأحد، فإنها لن تضره'], explain: { field: 'hints', index: 2 } },
  { id: '66387', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
  { id: '10407', batch: 3, kind: 'none', explain: { field: 'explanation', index: 0 } },
  { id: '65951', batch: 3, kind: 'none', explain: { field: 'hints', index: 0 } },
]
/** The general proof under «لم يُذكر له في هذا الحديث فضلٌ خاص» (3b review; before, «لم يثبت له فضل خاص»): the dhikr of
 *  Allah in general (متفق عليه). */
/** The alignment audit (r140/adhkar-batch3b-review-packet.md, «alignment audit», 10 Dec 2026): a language's row with as
 *  many hints or paragraphs as the Arabic is taken at the same place, but a row may split them differently. Where the
 *  reading showed its item at that place is not the Arabic's, its note is left out: the app shows the Arabic and the line
 *  that there is no approved text yet. Nothing is moved or translated. The build fails when an entry here no longer
 *  matches a note it would have written (the row changed: read it again). */
export const MISALIGNED = {
  // en splits the Arabic paragraph 0 into its 0 (the narration only) and 1 (the gloss), and joins the Arabic 1 and 2
  '6015:explanation:0': { en: 'en paragraph 0 is the narration alone; the Arabic paragraph 0 is en 0 + en 1' },
}

const GENERAL = { id: '4177', words: ['مثل الذي يذكر ربه والذي لا يذكر ربه، مثل الحي والميت'] }

// ---- What we choose (§2): by list, the sources' words on its time. ----
// `hadith`: a whole hint, or the words cut from a paragraph of the explanation (`cut`); `binbaz`: sentences of a saved
// answer, each found in it whole.
// `uthaymeen`: a saved answer, whole (batch 2).
// review-1 (CLAUDE.md §3 rules 4 and 10): a hadith's words inside an answer that are not HadeethEnc's («من قرأ آية الكرسي في
// ليلة…», and «من قرأ في ليلته الآيتين…» in another wording than 6274's) are cut out, each cut shown «…» and marked
// `cutHadith`; the answer's own sentences stay whole.
const IBN_UTHAYMEEN = [
  {
    uthaymeen: 'c7faf621-dbde-45f0-9649-edb2ee3fa17a',
    cut: ['أذكار المساء تكون من مساء النهار، وأول الليل، إلا ما ورد مقيداً بالليل،', 'فإنه يتقيد بما قيد به، وهكذا أذكار الصباح تبتدئ من طلوع الفجر إلى أول النهار بعد طلوع الشمس، إلا ما قيد بالنهار، فإنه يتقيد به حسب ما جاء فيه السنة.'],
  },
  {
    uthaymeen: '5d3a162c-ee6b-4e73-a32d-5341f7fa4860',
    cut: ['الأمر في هذا واسع، فأذكار الصباح من حين يطلع الفجر إلى أن ترتفع الشمس ضحى، وأذكار المساء من حين أن تصفر الشمس إلى منتصف الليل أو قريباً منه، لكن أحياناً تأتي أذكار معينة محددة', 'فما قيد بالليل فهو في الليل. نعم.'],
  },
  {
    uthaymeen: '7a36f583-f293-47d5-acd6-a3a7fa6b8738',
    cut: ['المعروف أن المساء يكون من الزوال إلى منتصف الليل، وأن الصباح يكون من طلوع الفجر إلى الزوال.', 'لكن كلما قرب من الفجر مثلاً فهو أدنى إلى الإصابة، وكلما قرب إلى المساء فهو أدنى إلى الإصابة، لكن هناك أشياء ينص على أنها بعد الغروب،', 'فالمهم ما قيد في الليل فهو بالليل، وما لم يقيد فالمساء واسع.'],
  },
]
const TIMES = {
  morning: [
    { hadith: '5490', field: 'hints', index: 2 },
    { binbaz: '14478', cut: ['وأذكار الصباح تكون في أول النهار قبل الصبح، أو بعد صلاة الصبح، أو بعد طلوع الشمس، كله واسع، والحمد لله، نعم.'] },
    { binbaz: '9949', cut: ['وهكذا في الصباح يأتي بالأذكار الشرعية بعد صلاة الفجر، أو بعد طلوع الشمس، نعم.'] },
    ...IBN_UTHAYMEEN,
  ],
  evening: [
    { hadith: '5490', field: 'hints', index: 2 },
    { binbaz: '11412', cut: ['أذكار المساء يستحب أداؤها بعد العصر، أو بعد المغرب الأمر واسع من حين تزول الشمس، دخل وقت أذكار المساء العشي، العشي، بعد الزوال كله عشي، وإذا أتى بالأذكار في العصر أو في المغرب، أو بعد العشاء كله طيب، والحمد لله، وإذا تيسر في العصر؛ فهو أحسن، نعم.'] },
    { binbaz: '14478', cut: ['إن أتى بها قبل غروب الشمس في العصر فحسن، أو بعد الغروب لا بأس،', 'فالمقصود: أن التسبيح والتهليل والمجيء بالأذكار الشرعية يكون في آخر النهار، ويكون في أول الليل، هذه أذكار المساء.'] },
    { binbaz: '28124', cut: ['بعد العصر وبعد المغرب، كلها، الحمد لله.'] },
    { hadith: '66086', field: 'explanation', index: 0, cut: 'وقت المساء وهو من الزوال إلى نصف الليل' },
    ...IBN_UTHAYMEEN,
  ],
  night: [
    { hadith: '6274', field: 'hints', index: 2 },
    { hadith: '5485', field: 'hints', index: 4 },
    ...IBN_UTHAYMEEN,
  ],
  // batch 2: «النوم» and «الاستيقاظ» (the situations of data/mawaqif.json)
  sleep: [
    { uthaymeen: 'c1a7ee32-aa6a-4d49-ac0a-1f181f6855d5' },
    { hadith: '65260', field: 'explanation', index: 0, cut: 'فهذه من الأذكار المشروعة في الليل، ومن ذلك قبل النوم.' },
  ],
  // review-2: «الاستيقاظ» has no statement on its time in the sources read (65913:1 and 3731:7 say none), so no panel
}
/** The lists whose time the sources state differently (CLAUDE.md §3 rule 11: said, not settled; add279 §2). */
// (the evening: from the sun's decline or from after Asr, and until sunset, after Maghrib and Isha, or half the night)
// review-2 (rule 11): the morning too — its end «بعد طلوع الشمس» (9860), «ضحى» (12621), «إلى الزوال» (5754), and 5490's hint
const DIFFER = { morning: true, evening: true }

// ---- The rule ----
const MARKS = /[ً-ْٰـ‌‍]/
/** The text with the diacritics set aside, and for each of its letters the index of that letter in the text. */
function bare(t) {
  let s = ''
  const at = []
  for (let i = 0; i < t.length; i++) {
    if (MARKS.test(t[i])) continue
    s += t[i]
    at.push(i)
  }
  return { s, at }
}
/** The words as the text writes them (diacritics included, up to the next letter), or throws when they are not there. */
export function cutFrom(text, words, what) {
  const b = bare(text)
  const k = b.s.indexOf(bare(words).s)
  if (k < 0) throw new Error(`${what}: «${words}» not in the source`)
  const end = k + bare(words).s.length
  let j = b.at[end - 1] + 1
  while (j < text.length && MARKS.test(text[j])) j++
  return text.slice(b.at[k], j)
}
const paras = (t) => (t ?? '').split('\n').map((x) => x.trim()).filter(Boolean)
const hintsOf = (r) => (r?.hints ?? []).map((x) => String(x).trim())
/** A row's hint or paragraph at the place, or null. */
const pieceOf = (r, field, index) => (field === 'hints' ? hintsOf(r)[index] : paras(r?.explanation)[index]) ?? null
const countOf = (r, field) => (field === 'hints' ? hintsOf(r).length : paras(r?.explanation).length)

async function readRows(ids) {
  const rows = new Map() // id → lang → row (the first file's row wins, as the Worker's load)
  for (const f of FILES) {
    const rl = readline.createInterface({ input: fs.createReadStream(f, 'utf8'), crlfDelay: Infinity })
    for await (const line of rl) {
      const m = /"id": ?"(\d+)"/.exec(line)
      if (!m || !ids.has(m[1])) continue
      const r = JSON.parse(line)
      if (!rows.has(r.id)) rows.set(r.id, new Map())
      if (!rows.get(r.id).has(r.lang)) rows.get(r.id).set(r.lang, r)
    }
  }
  return rows
}

/** CLAUDE.md §3 rule 10: «إسناده صحيح» and «إسناده حسن» shown as sahih and hasan, «سنده صحيح» as «إسناده صحيح» (HadeethEnc's
 *  class `accepted`, by its grade exactly; 3a review). Weak, fabricated and mawquf rows stay out. */
export const SOUND_ISNAD = ['إسناده صحيح', 'إسناده حسن', 'سنده صحيح']
export const sound = (r) => !r.mawquf && (['sahih', 'hasan'].includes(r.class) || (r.class === 'accepted' && SOUND_ISNAD.includes(String(r.grade ?? '').trim())))

const hdeUrl = (id) => `https://hadeethenc.com/ar/browse/hadith/${id}`

export async function build() {
  const ids = new Set([...VIRTUES.map((v) => v.id), ...VIRTUES.flatMap((v) => (v.other ? [v.other.id] : [])), GENERAL.id, ...Object.values(TIMES).flatMap((l) => l.flatMap((x) => (x.hadith ? [x.hadith] : [])))])
  const uthaymeen = JSON.parse(fs.readFileSync(UTHAYMEEN, 'utf8'))
  const rows = await readRows(ids)
  const ar = (id) => {
    const r = rows.get(id)?.get('ar')
    if (!r) throw new Error(`hadith ${id}: no Arabic row`)
    if (!sound(r)) throw new Error(`hadith ${id}: ${r.class} «${r.grade}»${r.mawquf ? ' mawquf' : ''}, not sahih or hasan marfu'`)
    return r
  }
  const binbaz = JSON.parse(fs.readFileSync(BINBAZ, 'utf8'))
  // Each language's texts by key, only where its row is at the same place as the Arabic.
  const notes = new Map(LANGS.map((l) => [l, {}]))
  const dropped = new Set()
  const keep = (key, id, field, index) => {
    const a = ar(id)
    for (const l of LANGS) {
      const r = rows.get(id)?.get(l)
      if (!r) continue
      if (field === 'text') {
        if (r.hadeeth?.trim()) notes.get(l)[key] = { text: r.hadeeth.trim(), version: r.version ?? null }
        continue
      }
      if (countOf(r, field) !== countOf(a, field)) continue
      const t = pieceOf(r, field, index)
      if (t && MISALIGNED[key]?.[l]) dropped.add(`${key}|${l}`)
      else if (t) notes.get(l)[key] = { text: t, version: r.version ?? null }
    }
  }
  const words = (id, list) => list.map((w) => cutFrom(ar(id).hadeeth, w, `hadith ${id}`))

  const virtues = VIRTUES.map((v) => {
    const a = ar(v.id)
    // `version`: HadeethEnc's release of the row, shown with its words as its terms ask (review-1)
    const out = { id: v.id, ...(v.at ? { at: v.at } : {}), ...(v.batch ? { batch: v.batch } : {}), kind: v.kind, version: a.version ?? null, ...(v.noWhen ? { noWhen: true } : {}), ...(v.when ? { when: v.when } : {}) }
    if (v.kind === 'stated') out.words = words(v.id, v.words)
    if (v.kind === 'other') {
      const o = ar(v.other.id)
      out.other = { id: v.other.id, words: words(v.other.id, v.other.words), grade: o.grade, attribution: o.attribution, url: hdeUrl(v.other.id), version: o.version ?? null }
      keep(`${v.other.id}:text`, v.other.id, 'text')
    }
    if (v.explain) {
      // `from`: the explanation of the other hadith whose words are the reward (batch 2: 3731)
      const by = v.explain.from ?? v.id
      const t = pieceOf(ar(by), v.explain.field, v.explain.index)
      if (!t) throw new Error(`hadith ${by}: no ${v.explain.field} ${v.explain.index}`)
      out.explain = { ...(v.explain.from ? { from: by } : {}), field: v.explain.field, index: v.explain.index, text: t }
      keep(`${by}:${v.explain.field}:${v.explain.index}`, by, v.explain.field, v.explain.index)
    }
    // review-2: a further hint of the same hadith shown under it (6076's time)
    if (v.more)
      out.more = v.more.map((m) => {
        const t = pieceOf(a, m.field, m.index)
        if (!t) throw new Error(`hadith ${v.id}: no ${m.field} ${m.index}`)
        keep(`${v.id}:${m.field}:${m.index}`, v.id, m.field, m.index)
        return { field: m.field, index: m.index, text: t }
      })
    return out
  })
  for (const [key, byLang] of Object.entries(MISALIGNED))
    for (const l of Object.keys(byLang)) if (!dropped.has(`${key}|${l}`)) throw new Error(`MISALIGNED ${key} ${l}: no longer a note it would write (read the row again)`)
  const g = ar(GENERAL.id)
  keep(`${GENERAL.id}:text`, GENERAL.id, 'text')
  const general = { id: GENERAL.id, words: words(GENERAL.id, GENERAL.words), grade: g.grade, attribution: g.attribution, url: hdeUrl(GENERAL.id), version: g.version ?? null }

  const times = {}
  for (const [list, items] of Object.entries(TIMES)) {
    times[list] = {
      ...(DIFFER[list] ? { differ: DIFFER[list] } : {}),
      say: items.map((x) => {
        if (x.uthaymeen) {
          const f = uthaymeen[x.uthaymeen]
          if (!f) throw new Error(`binothaimeen ${x.uthaymeen}: not saved`)
          for (const c of x.cut ?? []) if (!f.answer.includes(c)) throw new Error(`binothaimeen ${f.n}: «${c}» not in the answer`)
          return { source: 'binothaimeen', fatwa: f.n, title: f.title, series: f.series, url: f.url, read: f.read, text: x.cut ?? [f.answer], ...(x.cut ? { cutHadith: true } : {}) }
        }
        if (x.binbaz) {
          const f = binbaz[x.binbaz]
          if (!f) throw new Error(`binbaz ${x.binbaz}: not saved`)
          for (const c of x.cut) if (!f.answer.includes(c)) throw new Error(`binbaz ${x.binbaz}: «${c}» not in the answer`)
          // a fatwa's link always with its slug: the number alone opens another fatwa (review-1)
          if (!/^https:\/\/binbaz\.org\.sa\/fatwas\/\d+\/[^/]+$/.test(f.url)) throw new Error(`binbaz ${x.binbaz}: a link without its slug`)
          return { source: 'binbaz', fatwa: Number(x.binbaz), title: f.title, series: f.series, seriesKind: f.seriesKind, url: f.url, read: f.read, text: x.cut }
        }
        const a = ar(x.hadith)
        const piece = pieceOf(a, x.field, x.index)
        if (!piece) throw new Error(`hadith ${x.hadith}: no ${x.field} ${x.index}`)
        const text = x.cut ? cutFrom(piece, x.cut, `hadith ${x.hadith} ${x.field} ${x.index}`) : piece
        // a cut sentence has no row at its place in another language: Arabic only
        if (!x.cut) keep(`${x.hadith}:${x.field}:${x.index}`, x.hadith, x.field, x.index)
        return { source: 'hadeethenc', hadith: x.hadith, field: x.field, index: x.index, ...(x.cut ? { cut: true } : {}), text: [text], url: hdeUrl(x.hadith), version: a.version }
      }),
    }
  }

  const virtuesDoc = {
    _about:
      'Add-on 0072-add279 §4: each dhikr’s virtue, by its hadith, from the fixed sources alone (scripts/daily/adhkar279-build.mjs). `stated`: the words of the dhikr’s own hadith that state its reward, as HadeethEnc writes them; `other`: those of another sahih or hasan HadeethEnc hadith; `none`: no virtue in its hadith, so the app shows the agreed line with `general` under it. `at`: the entry of that hadith’s dhikr in one situation (batch 2, 65913 on waking); `explain.from`: the other hadith whose explanation it is. `explain`: a whole hint or a whole paragraph of HadeethEnc’s explanation of the same hadith; its translations in data/adhkar-notes/<lang>.json. The conditions (the count, the list) are the dhikr’s own (data/adhkar-counts.json, data/adhkar-split.json). Shown since the coordinator wrote «reviewed» after the independent reviews (add279 §6; review-1 and review-2, 5 Dec 2026).',
    status: 'reviewed',
    // the coordinator's flip of 5 Dec 2026, after the independent reviews review-1 and review-2 (add279 §6)
    reviewedBy: 'coordinator + review-1 + review-2',
    reviewedAt: '2026-12-05',
    reviews: ['relay/w1/0072-review-queue/adhkar279/review-1.md', 'relay/w1/0072-review-queue/adhkar279/review-2.md'],
    // batch 3 (`batch: 3` entries, and «فضله» under the categories' hadiths): the coordinator's flip of 10 Dec 2026, after
    // the independent reviews of 3a and 3b and the 3b fix verification («flip 3a+3b to reviewed»)
    batch3Status: 'reviewed',
    batch3ReviewedBy: 'coordinator + adhkar3a-review',
    batch3ReviewedAt: '2026-12-10',
    batch3Reviews: ['relay/w1/0072-review-queue/r140/adhkar-batch3a-review.md', 'relay/w1/0072-review-queue/r140/adhkar-batch3b-review.md'],
    general,
    virtues,
  }
  const timesDoc = {
    _about:
      'Add-on 0072-add279 §2: when each list is said, in the sources’ words (scripts/daily/adhkar279-build.mjs): HadeethEnc’s hints and sentences of its explanations, Sheikh Ibn Baz’s answers on binbaz.org.sa (Noor ala al-Darb, read 4 Dec 2026) and Sheikh Ibn Uthaymeen’s from binothaimeen.net’s API (read 5 Dec 2026), each with its link; the lists of batch 2 are the situations «النوم» (sleep) and «الاستيقاظ» (waking). `differ`: the sources state the list’s time differently; the app says so and shows them all, settling nothing (CLAUDE.md §3 rule 11). Shown since the coordinator wrote «reviewed» after the independent reviews (add279 §6; review-1 and review-2, 5 Dec 2026).',
    status: 'reviewed',
    // the coordinator's flip of 5 Dec 2026, after the independent reviews review-1 and review-2 (add279 §6)
    reviewedBy: 'coordinator + review-1 + review-2',
    reviewedAt: '2026-12-05',
    reviews: ['relay/w1/0072-review-queue/adhkar279/review-1.md', 'relay/w1/0072-review-queue/adhkar279/review-2.md'],
    lists: times,
  }
  const noteFiles = {}
  for (const l of LANGS) {
    const r = notes.get(l)
    if (!Object.keys(r).length) continue
    noteFiles[l] = {
      _about: 'Add-on 0072-add279: HadeethEnc’s own row in this language for the hints, paragraphs and hadiths data/adhkar-virtues.json and data/adhkar-times.json show, verbatim, only where the row has them at the same place as the Arabic (scripts/daily/adhkar279-build.mjs). Nothing translated.',
      lang: l,
      source: { name: 'HadeethEnc', url: `https://hadeethenc.com/${l}/home` },
      rows: Object.fromEntries(Object.entries(r).sort(([a], [b]) => a.localeCompare(b))),
    }
  }
  return { virtuesDoc, timesDoc, noteFiles }
}

const dump = (o) => `${JSON.stringify(o, null, 1)}\n`

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes('--check')
  const { virtuesDoc, timesDoc, noteFiles } = await build()
  const want = new Map([[OUT_VIRTUES, dump(virtuesDoc)], [OUT_TIMES, dump(timesDoc)], ...Object.entries(noteFiles).map(([l, d]) => [path.join(OUT_NOTES, `${l}.json`), dump(d)])])
  let bad = 0
  for (const [f, body] of want) {
    const has = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null
    // the status is the coordinator's to change: compared apart from it
    const norm = (t) => t?.replace(/"status": "(proposed|reviewed)"/, '"status": ""').replace(/"batch3Status": "(proposed|reviewed)"/, '"batch3Status": ""').replace(/\n "reviewed": \{[^\n]*\},?/, '')
    if (check) {
      if (norm(has) !== norm(body)) (bad++, console.error(`differs: ${path.relative(ROOT, f)}`))
      continue
    }
    fs.mkdirSync(path.dirname(f), { recursive: true })
    // a reviewed file keeps its review
    const out = has && /"status": "reviewed"/.test(has) ? body.replace('"status": "proposed"', '"status": "reviewed"') : body
    const kept = has && /"batch3Status": "reviewed"/.test(has) ? out.replace('"batch3Status": "proposed"', '"batch3Status": "reviewed"') : out
    fs.writeFileSync(f, kept)
  }
  console.log(`${check ? 'checked' : 'wrote'} ${want.size} files: ${virtuesDoc.virtues.length} virtues, ${Object.keys(timesDoc.lists).length} lists' times, ${Object.keys(noteFiles).length} languages`)
  if (bad) process.exit(1)
}
