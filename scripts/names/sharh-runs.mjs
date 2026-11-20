// Add-on 0072-add178 §3.4 (tier 3 of the Beautiful Names): finds, in a scholar's Arabic sentence, the runs of three
// words or more that are the words of an ayah (data/processed/quran.jsonl) or of a hadith (data/processed/hadith.jsonl,
// the Arabic rows), by decisions-1.3 #114 / #133 rule A: such a run is never translated by us; it is quoted in its human
// translation (a whole ayah: the app's ayah-meaning data in the language) or kept in Arabic between « ».
//
//   node scripts/names/sharh-runs.mjs            prints how many unique texts have runs
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const P = (...p) => path.join(ROOT, ...p)
export const RUN_MIN = 3
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭ​-‏ـ]/g
/** A word without vowel marks, hamza forms folded, no punctuation. */
export const norm = (w) =>
  w.normalize('NFD').replace(MARKS, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^ء-ي]/g, '')
/** The words of a text with their offsets: [{ w, s, e }]; punctuation-only tokens are skipped. */
export function tokens(text) {
  const out = []
  const re = /\S+/g
  let m
  while ((m = re.exec(text))) {
    const w = norm(m[0])
    if (w) out.push({ w, s: m.index, e: m.index + m[0].length })
  }
  return out
}
/** Strip the trailing/leading marks that are not letters (a comma, a brace) from a span's ends. */
function trimSpan(text, s, e) {
  while (s < e && !/[ء-يٱ-ۓ]/.test(text[s])) s++
  while (e > s && !/[ء-يؐ-ًؚ-ٰٟۖ-ۭ]/.test(text[e - 1])) e--
  return [s, e]
}

/** Function words and pious formulas: a run made of them alone (على أن لا، الله عز وجل، صلى الله عليه وسلم) is common Arabic, not
 *  the words of an ayah or a hadith. A run counts as an ayah's or a hadith's words (rule A, decisions-1.3 #114) when it has at
 *  least CONTENT_MIN content words, and, for a hadith, at least HADITH_MIN words in all (measured on the 1,128 texts:
 *  the three-word hadith hits are all common collocations). */
export const CONTENT_MIN = 2
export const HADITH_MIN = 4
const STOP = new Set(
  ('من في علي الي عن ان ان ما لا لم لن لما هو هي هم هن هذا هذه ذلك تلك الذي التي الذين اذا اذ او ثم كل قد كان كانت يكون تكون ليس ليست بعض غير ' +
    'بل حتي مع بين عند عندما بها به له لها لهم عليه عليها عليهم منه منها فيه فيها عنه عنها اي ايضا وقد كما انه انها لان لكن الا ' +
    'الله عز وجل سبحانه وتعالي تعالي النبي رسول صلي وسلم رضي عنه عنهما عنها قال قالت يقول وقال انا انت نحن ابن عباس عكرمه ابراهيم السلام قالها').split(' '),
)
const isStop = (w) => STOP.has(w) || STOP.has(w.replace(/^[وفبكل]/, '')) || STOP.has(w.replace(/^(ال)/, ''))
export const contentWords = (ws) => ws.filter((w) => !isStop(w)).length

/** The Opus review of batch 1 (19 Nov, decisions-1.3 #114, #133): wording of an ayah or a hadith that the numbers above miss or
 *  cut, made one run wherever this exact Arabic occurs. A hadith said again with its person changed («ليس قبله شيء» for «فليس
 *  قبلك شيء»: #114, «ولا يقطع التتابع … تغيّر الزمن أو الشخص»; the short meaning of 15, 16, 17, 85 and 93 quotes the same words
 *  in HadeethEnc's text), a three-word hadith run with HADITH_MIN above it («يحب الحياء والستر»), a tafsir's ayah before «أي:» or
 *  a report («أخبر أنه …») whose content words are under CONTENT_MIN, and a quote the finder cuts or runs past (#114: «ولا يكمَّل
 *  المحفوظ المقطوع بترجمة»). `source` is the ayah or the hadith whose human text a span is taken from. */
export const FORCE = [
  ['ليس قبله شيء', 'hadith:6335'],
  ['ليس بعده شيء', 'hadith:6335'],
  ['ليس فوقه شيء', 'hadith:6335'],
  ['ليس دونه شيء', 'hadith:6335'],
  ['يحب الحياء والستر', 'hadith:8292'],
  ['لا مانع لما أعطى، ولا معطي لما منع', 'hadith:65102'],
  ['لا معطي لما منع', 'hadith:65102'],
  ['ولا مانع لما أعطى', 'hadith:65102'],
  ['ولا معطي لما منعت', 'hadith:65102'],
  ['ومن ستر مسلما ستر الله عليه في الدنيا، والآخرة', 'hadith:4801'],
  ['سبحان ربي العظيم', 'hadith:3727'],
  // two runs: HadeethEnc gives the hadith's two clauses the other way round
  ['إذا دعي الله به أجاب', 'hadith:5486'],
  ['وإذا سئل به أعطى', 'hadith:5486'],
  ['ما نقص ذلك من ملكه شيئًا', 'hadith:4810'],
  ['فيصبح يكشف ستر الله عليه', 'hadith:3756'],
  ['إلى أضعاف كثيرة', 'hadith:4322'],
  ['أنَّ الله طيب', 'hadith:4316'],
  ['ولا حول ولا قوة إلا به', 'hadith:3504'],
  // decision 190: 85.easy.2 «ويستحي ممن مدّ يديه إليه أن يردّهما خائبتين» retells HadeethEnc 5499 («يستحيي من عبده إذا رفع
  // يديه إليه أن يردهما صفرا»); «خائبتين» is as-Saʿdī's synonym for «صفرا», not the hadith's word, so the run stops before it
  // and the word is translated as the scholar's (#114: the synonyms the scholar puts in are ours to translate)
  ['يديه إليه أن يردّهما', 'hadith:5499'],
  ['لا يقبل من العمل إلا ما كان خالصًا له', 'hadith:65107'],
  ['إذا أراد شيئا قال له: كن، فيكون', 'quran:36:82'],
  ['إذا أراد شيئًا قال له: كن، فيكون', 'quran:36:82'],
  ['إذا أراد شيئاً قال له: كن فيكون', 'quran:36:82'],
  ['يرث الأرض ومن عليها وإليه يرجعون', 'quran:19:40'],
  ['الذي لا إله إلا هو', 'quran:59:22', 'فأخبر أنه الله المألوه المعبود، الذي لا إله إلا هو'],
  ['إن الله هو الرزاق', 'quran:51:58'],
  ['بأن الله هو الحق', 'quran:22:6'],
  ['وكان الله واسعا', 'quran:4:130'],
  ['هو الله أحد', 'quran:112:1'],
  ['إنه هو التواب', 'quran:2:37'],
  ['هو الله الخالق', 'quran:59:24'],
  ['أن الله هو الحق', 'quran:24:25', 'ويعلمون يومئذ أن الله هو الحق'],
  ['أن الله هو الحق', 'quran:24:25', 'أن الله هو الحق الذي يبين'],
  ['من نعمة فمن الله', 'quran:16:53'],
  ['من نعمة، فمن الله', 'quran:16:53'],
  ['ولا يسأل سبحانه عما يفعل', 'quran:21:23'],
  ['علمهم ما لم يكونوا يعلمون', 'quran:2:239'], // decision 181: not 2:151 «ويعلمكم ما لم تكونوا تعلمون» (the teacher there is the Messenger ﷺ); in 2:239 «كما علمكم ما لم تكونوا تعلمون» the teacher is Allah, as in the scholar's «فهو الذي علمهم»
  ['لا يعلمها إلا هو', 'quran:6:59'],
  ['لم يتخذ صاحباً ولا ولداً', 'quran:72:3'],
  ['لم يكونوا شيئا مذكورا', 'quran:76:1'],
  ['من نعمة فمنه', 'quran:16:53'],
  ['إذا مسهم الضر فإليه', 'quran:16:53'],
  ['فلايظلم مثقال ذرة', 'quran:4:40'],
  ['ولا شريكاً في الملك، ولا ولياً من الذل', 'quran:17:111'],
  ['علّم الإنسان ما لم يكن يعلم', 'quran:96:5'],
  ['وهو بكل شيء عليم', 'quran:57:3', 'والباطن الذي ليس دونه شيء. وهو بكل شيء عليم'],
  ['ما من دابة في الأرض', 'quran:11:6'],
  ['ولا يضيع أجر من أحسن عملا', 'quran:18:30'],
  ['ولا يضيع أجر من أحسن عمله', 'quran:18:30'],
  ['يريد بهم اليسر ولا يريد بهم العسر', 'quran:2:185'],
  ['يريد بهم اليسر', 'quran:2:185'],
  ['فيخرجهم من الظلمات إلى النور', 'quran:2:257'],
  // an ayah the scholar quotes by «قال:», at any length (decisions-1.3, the Muyassar's «بقوله:»)
  // «بل المعنى في هذه الآية»: 82:6 quoted with the scholar's «يا ابن آدم» inside it
  ['ما غرك', 'quran:82:6', 'ما غرك يا ابن آدم بربك الكريم'],
  ['بربك الكريم', 'quran:82:6', 'ما غرك يا ابن آدم بربك الكريم'],
  ['فَادْعُوهُ بِهَا', 'quran:7:180', 'ولذلك قال: فَادْعُوهُ بِهَا'],
  // the review of batch 2: «no one other than Him possesses benefit or harm» is 13:16's «لا يملكون لأنفسهم نفعا ولا ضرا», not
  // 7:188's first person «لا أملك لنفسي نفعا ولا ضرا», whose Turkish span cannot stand in a sentence about Him
  ['نفعًا ولا ضرًّا', 'quran:13:16', 'ولا أحد غيره يملك نفعًا ولا ضرًّا'],
  // «الراسخون في العلم» who ask Him for mercy: 3:7's, whose supplication is 3:8 «وهب لنا من لدنك رحمة» (the item's basis), not
  // 4:162's, whose Turkish has only a converb («ilimde derinleşip»)
  ['الراسخون في العلم', 'quran:3:7', 'ويسأله الراسخون في العلم'],
  // Saleh's «فاستغفروه ثم توبوا إليه إن ربي قريب مجيب» (11:61, card 9's verse), not Hud's 11:3, which has no «then» in English
  ['ثم توبوا إليه', 'quran:11:61', 'وأقلعوا عنها، ثم توبوا إليه'],
  // decisions-1.3 #114 and #158 (45.easy.1's basis): as-Saʿdī tells HadeethEnc 4810's «إنكم لن تبلغوا ضري فتضروني، ولن تبلغوا نفعي
  // فتنفعوني» in the third person («ولا يبلغ العباد ضره فيضرونه، ولا نفعه فينفعونه»). A change of person does not cut a run (#114),
  // but the finder misses it as the verbs' forms differ: the clause is the hadith's words, quoted in HadeethEnc's human text
  ['ولا يبلغ العباد ضرة فيضرونه، ولا نفعه فينفعونه', 'hadith:4810'],
  // decisions-1.3 #158 (53.deep.3): as-Saʿdī's «انظر كيف نصرف الآيات» is on 6:65 (the item's link); the finder takes the first ayah
  // with these words, 6:46, whose human text says it in other words
  ['انظر كيف نصرف الآيات', 'quran:6:65'],
  // the Hindi review (flag 8, card 89): «السيدُ الله» is the Prophet's whole answer in HadeethEnc 3389 («فقال: «السيد الله»»),
  // quoted as his speech («فقال لهم ﷺ:»). Two words are under RUN_MIN and HADITH_MIN, so the finder misses it, but it is the
  // hadith's own wording, not a shared collocation, and a hadith's words are never translated by us (CLAUDE.md §1, §4). Every
  // language's 89.meaning.0 quotes HadeethEnc's human text of 3389 (en «The Master is Allah»), or keeps the Arabic with the
  // English beside it where the language has no row (decision 135 (ب))
  ['السيدُ الله', 'hadith:3389', 'فقال لهم صلى الله عليه وسلم: السيدُ الله'],
  // the Russian review (as-Saʿdī's «الرحيم الذي وسعت رحمته كل شيء», 1.deep.2, 66.meaning.1, 66.easy.1's basis): 7:156's «ورحمتي
  // وسعت كل شيء» said again with its person changed and its subject after the verb. A change of person does not cut a run
  // (#114), and the one word between «وسعت» and «كل شيء» is the ayah's own subject naming its referent (#115 (ب)); the finder
  // misses it as no three words stand in a row. The plain sentence of 66 («ورحمته وسعت كل شيء») is already 7:156's run
  ['وسعت رحمته كل شيء', 'quran:7:156'],
  // the same review (59.deep.1): «أن كرسيه وسع السماوات والأرض» is 2:255's «وسع كرسيه السماوات والأرض», its subject before the verb
  ['كرسيه وسع السماوات والأرض', 'quran:2:255'],
  // decision 166 (the German review, 95.meaning.0 and 95.easy.1): «وهو وتر يحب الوتر» closes the hadith of the Names (HadeethEnc
  // 10416, Abu Hurayrah), the hadith whose explanation card 95 quotes («شرح الحديث 10416»; data/names.json maps the card to 10416
  // by these words). Its scholar quotes the two clauses one by one, each with his gloss: «وهو وتر» أي: … «يحب الوتر» يعني: ….
  // Each is two words, under RUN_MIN and HADITH_MIN, but a hadith's words are never translated by us, short or not (decisions
  // 161 and 166, CLAUDE.md §1, §4), so both are forced, from 10416 (the Opus review of force4: 11271's «فإن الله وتر، يحب الوتر»
  // is the witr-prayer hadith, another one, kept as ALSO for «يحب الوتر» alone). The ctxs fire where the scholar quotes and
  // glosses each clause (95.meaning.0 and 95.easy.1's basis) and on the plain sentence of 95.easy.1, «ويحب الوتر في
  // كثير من الأعمال والطاعات.»: it says the hadith's own verb and object of Allah again («يحب»), not the scholar's gloss
  // («يفضله»), so it is the hadith's clause re-said with the gloss's scope after it (#114: no frame, no follow-up takes it out)
  ['وهو وتر', 'hadith:10416', 'وهو وتر أي'],
  ['يحب الوتر', 'hadith:10416', 'يحب الوتر يعني'],
  ['يحب الوتر', 'hadith:10416', 'ويحب الوتر في كثير'],
  // decision 168 (the scan of data/names-quoted.json for ayah wording under the finder's minimum that the scholar presents as an
  // ayah): as-Saʿdī and Ibn Kathir open a tafsir with the ayah's own words, then «أي:» and their gloss. Two or three words are
  // under RUN_MIN or CONTENT_MIN, but they are the ayah's words, and an ayah's words are never translated by us, short or not,
  // nor said in the first person by us (CLAUDE.md §1, §4; decisions 114, 161, 166, 168). Each ctx fires the entry only where
  // the scholar says the words and glosses them (or, 15:23, quotes the ayah that explains them), not where the same words are
  // common speech elsewhere. The Names themselves (a list or a single Name lemma: «الجبار المتكبر», «القدوس السلام»,
  // «الحي القيوم», «الرحمن الرحيم») stay names, written as the pronunciation column writes them (#114, first case); so does
  // a Name the scholar builds into his own sentence with no gloss marker («وهو السميع لجميع الأصوات», «وهو العلي بذاته»: #114,
  // third case)
  // 20:82, card 50: «وإني لغفار» (Taha 82, the ayah speaks as «I»; 50.meaning.0 and the basis of 50.easy.0)
  ['وإني لغفار', 'quran:20:82', 'وإني لغفار أي'],
  // 15:23, card 77: «ونحن الوارثون» (al-Hijr 23, the ayah speaks as «We»; 77.meaning.0, followed by the scholar's «كقوله» ayah)
  ['ونحن الوارثون', 'quran:15:23', 'ونحن الوارثون كقوله'],
  // 112:2, card 1 (1.meaning.2): the whole ayah «الله الصمد», one content word
  ['الله الصمد', 'quran:112:2', 'الله الصمد أي'],
  // 35:30, card 6 (6.meaning.2, Ibn Kathir): «إنه غفور» of «إنه غفور شكور», cut where he glosses each Name
  ['إنه غفور', 'quran:35:30', 'إنه غفور أي'],
  // 2:163, card 14 (14.meaning.1): «إله واحد» of «وإلهكم إله واحد»
  ['إله واحد', 'quran:2:163', 'إله واحد أي'],
  // 2:37, card 22 (22.deep.3): «فتلقى آدم» of «فتلقى آدم من ربه كلمات», whose second half is already a run
  ['فتلقى آدم', 'quran:2:37', 'فتلقى آدم أي'],
  // 1:2, card 86 (86.meaning.2, the Opus review of force5): as-Saʿdī's «رب العالمين» heads his tafsir of al-Fatiha 2 and stands
  // outside his sentence («الرب، هو المربي…» is whole without it), as «إله واحد أي:» does: the ayah's words as a lemma. It is
  // not one of the Names (the card's Name is «الرب», the word his gloss opens with), so the Names exception does not reach it.
  // The ctx leaves 31.deep.2's «اتصف بها رب العالمين», the scholar's own epithet inside his sentence
  ['رب العالمين', 'quran:1:2', 'رب العالمين الرب'],
  // decisions-1.3 #183 (the Swahili review, 78.meaning.0): as-Saʿdī's «لا يحصى أحد ثناء عليه، بل هو كما اثنى على نفسه» retells the
  // hadith «لا أحصي ثناء عليك، أنت كما أثنيت على نفسك» (HadeethEnc 3566, Aisha; 65729, Ali, has no translation) in the third
  // person, which decision 114 counts as a run (no change of person cuts it); the finder misses it as the verbs' forms differ
  ['لا يحصى أحد ثناء عليه، بل هو كما اثنى على نفسه', 'hadith:3566'],
  // decision 211 (أ) (the Pashto review, 78.easy.0): the basis of 78.easy.0 cuts as-Saʿdī's sentence before «بل», so it holds
  // only the first clause, «لا يحصى أحد ثناء عليه», 3566's «لا أحصي ثناء عليك» in the third person (decisions 114, 183); the
  // longer run above does not reach it. The plain sentence of 78.easy.0 says it again with «ال» («لا يحصي أحد الثناء عليه»),
  // which cuts no run either (#114). Written with the card's letters, as the ctx is matched byte for byte; in 78.meaning.0 the
  // longer run above holds these words and keeps them
  ['لا يحصى أحد ثناء عليه', 'hadith:3566'],
  ['لا يحصي أحد الثناء عليه', 'hadith:3566'],
  // decision 199 (ب) (the Uzbek review, 25.deep.2): HadeethEnc's explanation of 8285 opens on «وقولُك الحقُّ», two words of the
  // night prayer's supplication in 8285 («أنت الحقُّ، وقولُك الحقُّ، ووعدُك الحقُّ…»), letter for letter once the vowel marks
  // are stripped. Two words are under RUN_MIN and HADITH_MIN, but they are the hadith's words and carry card 25's own Name
  // («الحق»), as «يحب الوتر» carries card 95's (decision 166): a hadith's words are never translated by us, short or not
  // (decisions 161, 166; CLAUDE.md §1, §4). Written with the card's marks, as the ctx is matched byte for byte
  ['وقولُك الحقُّ', 'hadith:8285'],
].map(([text, source, ctx]) => ({ text, source, ctx: ctx ?? text }))
/** Runs the finder takes that are not the words of that ayah or hadith (the same review): common words that happen to stand in
 *  one (7:191 is the idols «لا يخلق شيئًا», 11:278's «خاف أن لا يقوم» the witr), a list of the Names (written as the names
 *  screens pronounce them, #114's first case), an adverbial phrase of time or place («في الدنيا والآخرة», #114 «ظروف»), and a
 *  scholar's own sentence in the words of a supplication (#114's third case). */
export const NOT_QUOTE = new Set([
  'خاف أن لا يقوم', 'دعوه في الدنيا', 'لا يخلق شيئًا', 'فلا يخلق شيئاً', 'على شيء مما', 'إله غيره ولا', 'السماوات والأرض، ومن', 'معه على أمر',
  'الأول والآخر والظاهر والباطن', 'الخالق، البارئ، المصور',
  'في الدنيا والآخرة', 'في الدنيا، والآخرة', 'في الأولى، والآخرة',
  // the scholar's own example of a supplication by the Names (#114's third case: the words in his own argument); 65461, the
  // only hadith with them, has no human translation
  'وارحمني، إنك أنت الغفور الرحيم', 'واغفر لنا ذنوبنا',
  // his own sentence that breaks the formula with his words («فلا حول ولا قوة لأحد من المخلوقين إلا به»)
  'فلا حول ولا قوة',
  // the review of batch 2: the scholar's own words on the punishment lifted from this community, from above and from beneath
  // (6:65's wording turned to «them»): 29:55's punishment of the Day and 5:66's provision would put another verse's meaning
  // into his sentence
  'العذاب من فوقهم', 'ومن تحت أرجلهم',
  // «وعمل صالحا من أعمال القلب»: his «من» is «of (the deeds)»; 16:97's «من» is «whoever», another sentence
  'وعمل صالحا من',
  // an adverbial of place and count (#114 «ظروف») around the scholar's own verb «كان يستغفر»: the Companion's count in 65925,
  // which has no translation in any language
  'في المجلس الواحد مائة مرة',
  // decision 152 (the Spanish review, 6.easy.0): «ويعفو عن كثير» is the scholar's own words, matching 5:15 (and 42:30) by chance
  'ويعفو عن كثير',
])
/** The same words in another HadeethEnc hadith (the review of batch 2): where the run's own hadith has no translation of them in
 *  a language, or one that misleads out of its sentence, a span may come from one of these, written `{k|@<id>:<span>}`, and the
 *  quote then carries that hadith. 65102's Turkish only transliterates the supplication; 10924 (the same words after the
 *  bowing) translates them. 3008's Turkish «yalnız O vardır» («only He is») reads, out of its sentence, as «only He exists»;
 *  6203 and 6112 say «one, with no partner». Run text -> hadith ids. */
export const ALSO = new Map([
  ['لا مانع لما أعطى، ولا معطي لما منع', ['10924']],
  ['لا معطي لما منع', ['10924']],
  ['ولا مانع لما أعطى', ['10924']],
  ['ولا معطي لما منعت', ['10924']],
  ['وحده لا شريك له', ['6203', '6112', '3417']], // decision 181: 3417's Arabic holds «وحده لا شريك له»
  // decision 166 (10.deep.3): the scholar's «لا إله إلا الله، وحده لا شريك له» is the whole of 3008's words and of every hadith
  // below, whose human text in a language may translate it where 3008's does not (6203 first: the one decision 166 names)
  ['لا إله إلا الله، وحده لا شريك له', ['6203', '6112', '3417', '5517', '6003', '6272', '6273', '10622', '10948', '65102', '65725']],
  // decision 166: 10416's «يحب الوتر» (card 95) is also the close of 11271, «فإن الله وتر، يحب الوتر»
  ['يحب الوتر', ['11271']],
  // the Urdu review (batch 3): HadeethEnc's Urdu of 3095 and 3504 keeps these words Arabic; 65101 translates «سمع الله لمن
  // حمده» and 6203 the hawqala, so Urdu quotes them in Urdu, not Arabic with the English beside (decision 135 (ب) is the
  // last resort, CLAUDE.md §1)
  ['سمع الله لمن حمده', ['65101']],
  // decision 183: 6112 («لا حول ولا قوة إلا بالله العزيز الحكيم») is added as decision 183 orders; its «إلا بالله» is the
  // same words as 3504's and 6203's (the run's «إلا به» is the scholar's pronoun for Allah). It changes no item today: every
  // language with 6112 has 6203 too, its Thai adds «by Allah's permission» as 6203's does, and its Vietnamese transliterates
  ['ولا حول ولا قوة إلا به', ['6203', '6112']],
  // the Bengali review: HadeethEnc's Bengali of 5471 gives «তুমি আদি, তুমিই অন্ত» (You are the First, the Last) for «أنت المقدم
  // وأنت المؤخر», another meaning; 8280 (the same supplication of Ali, Muslim) and 5483 (Abu Musa) translate the words
  ['أنت المقدم وأنت المؤخر', ['8280', '5483']],
])
const SENTENCE_END = /[.؟!]$/

let idx = null
/** The 3-gram indexes of the Quran and of the hadith text (built once). */
export async function index() {
  if (idx) return idx
  const quran = new Map() // 3-gram -> [{ id, i }]
  const ayat = new Map() // id -> normalized words
  for (const l of fs.readFileSync(P('data/processed/quran.jsonl'), 'utf8').split('\n')) {
    if (!l.trim()) continue
    const d = JSON.parse(l)
    if (d.kind !== 'ayah' || !d.text) continue
    const ws = tokens(d.text).map((t) => t.w)
    ayat.set(d.id, { ws, sura: d.sura, aya: d.aya, text: d.text, text_en: d.text_en })
    for (let i = 0; i + RUN_MIN <= ws.length; i++) {
      const k = ws.slice(i, i + RUN_MIN).join(' ')
      if (!quran.has(k)) quran.set(k, [])
      quran.get(k).push({ id: d.id, i })
    }
  }
  const hadith = new Map()
  const hws = new Map()
  const rl = readline.createInterface({ input: fs.createReadStream(P('data/processed/hadith.jsonl')), crlfDelay: Infinity })
  for await (const l of rl) {
    if (!l.includes('"lang": "ar"') && !l.includes('"lang":"ar"')) continue
    const d = JSON.parse(l)
    if (d.lang !== 'ar' || !d.hadeeth) continue
    const ws = tokens(d.hadeeth).map((t) => t.w)
    hws.set(d.id, ws)
    for (let i = 0; i + RUN_MIN <= ws.length; i++) {
      const k = ws.slice(i, i + RUN_MIN).join(' ')
      if (!hadith.has(k)) hadith.set(k, [])
      hadith.get(k).push({ id: d.id, i })
    }
  }
  idx = { quran, ayat, hadith, hws }
  return idx
}

/** Longest common run starting at word a of A and b of B. */
const ext = (A, a, B, b) => {
  let n = 0
  while (a + n < A.length && b + n < B.length && A[a + n] === B[b + n]) n++
  return n
}

/** The runs of an Arabic sentence: [{ s, e, text, kind: 'ayah'|'hadith', id, whole?: bool }], non-overlapping, longest first. */
export async function runsOf(text) {
  const { quran, ayat, hadith, hws } = await index()
  const T = tokens(text)
  const W = T.map((t) => t.w)
  // a run never runs over the end of a sentence (the review of batch 1: «ليس دونه شيء. وهو بكل شيء عليم» took the hadith's
  // «شيء» into 6:101)
  const room = (a) => {
    let n = 1
    while (a + n < T.length && !SENTENCE_END.test(text.slice(T[a + n - 1].s, T[a + n - 1].e))) n++
    return n
  }
  const found = []
  for (let a = 0; a + RUN_MIN <= W.length; a++) {
    const max = room(a)
    if (max < RUN_MIN) continue
    // the first word also without a «و» or «ف» before it (#114: «ولا يقطع التتابع … و/ف»; the review of batch 1: «فليس كمثله
    // شيء» is 42:11)
    const first = [W[a]]
    if (/^[وف]/.test(W[a]) && W[a].length > 2) first.push(W[a].slice(1))
    for (const w0 of first) {
      const k = [w0, ...W.slice(a + 1, a + RUN_MIN)].join(' ')
      const len = (B, b) => (w0 === W[a] ? ext(W, a, B, b) : 1 + ext(W, a + 1, B, b + 1))
      for (const h of quran.get(k) ?? []) {
        const B = ayat.get(h.id).ws
        found.push({ a, n: Math.min(max, len(B, h.i)), kind: 'ayah', id: h.id, b: h.i, blen: B.length })
      }
      for (const h of hadith.get(k) ?? []) {
        const B = hws.get(h.id)
        found.push({ a, n: Math.min(max, len(B, h.i)), kind: 'hadith', id: h.id, b: h.i, blen: B.length })
      }
    }
  }
  const isWhole = (f) => f.kind === 'ayah' && f.b === 0 && f.n === f.blen
  // longest first; at one length a whole ayah first (26:220 «إنه هو السميع العليم» after 26:218-219, not 8:61), then an ayah
  found.sort((x, y) => y.n - x.n || Number(isWhole(y)) - Number(isWhole(x)) || (x.kind === 'ayah' ? -1 : 1) - (y.kind === 'ayah' ? -1 : 1) || x.a - y.a)
  const taken = new Array(W.length).fill(false)
  const out = []
  for (const f of found) {
    let ok = true
    for (let i = f.a; i < f.a + f.n; i++) if (taken[i]) ok = false
    if (!ok) continue
    const [s, e] = trimSpan(text, T[f.a].s, T[f.a + f.n - 1].e)
    const ws = W.slice(f.a, f.a + f.n)
    // a run the numbers drop takes no words, so a shorter run inside it still counts (the review of batch 1: 22:6's «وأنه على
    // كل شيء» hid 6:102's «على كل شيء وكيل»); a NOT_QUOTE one takes its words, nothing inside it is a quote either
    if (contentWords(ws) < CONTENT_MIN || (f.kind === 'hadith' && f.n < HADITH_MIN)) continue
    for (let i = f.a; i < f.a + f.n; i++) taken[i] = true
    if (NOT_QUOTE.has(text.slice(s, e))) continue
    out.push({ s, e, text: text.slice(s, e), kind: f.kind, id: f.id, words: f.n, whole: isWhole(f) })
  }
  // the forced runs, longest first; one a found run strictly holds stays inside it, any other overlap gives way to the forced
  const forced = []
  for (const F of [...FORCE].sort((x, y) => y.text.length - x.text.length)) {
    for (let at = text.indexOf(F.ctx); at >= 0; at = text.indexOf(F.ctx, at + 1)) {
      const s = at + F.ctx.indexOf(F.text)
      const e = s + F.text.length
      if (forced.some((r) => r.s < e && s < r.e)) continue
      if (out.some((r) => r.s <= s && e <= r.e && r.e - r.s > e - s)) continue
      const [kind, ...rest] = F.source.split(':')
      forced.push({ s, e, text: F.text, kind: kind === 'quran' ? 'ayah' : 'hadith', id: kind === 'quran' ? F.source : rest.join(':'), words: tokens(F.text).length, whole: false, forced: true })
    }
  }
  const kept = out.filter((r) => !forced.some((f) => f.s < r.e && r.s < f.e))
  return [...kept, ...forced].sort((x, y) => x.s - y.s).map((r) => (r.kind === 'hadith' && ALSO.has(r.text) ? { ...r, also: ALSO.get(r.text) } : r))
}
export const ayahOf = async (id) => (await index()).ayat.get(id)

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const q = JSON.parse(fs.readFileSync(P('data/names-quoted.json'), 'utf8')).entries
  const texts = new Set()
  for (const v of Object.values(q)) for (const t of ['meaning', 'easy', 'deep']) for (const it of v[t]) {
    if (it.kind === 'simple') { texts.add(it.text); for (const x of it.quotes ?? []) texts.add(x.text) }
    if (it.kind === 'quote') for (const x of it.quotes) texts.add(x.text)
  }
  let withRuns = 0, runs = 0, whole = 0, hd = 0
  for (const t of texts) { const r = await runsOf(t); if (r.length) withRuns++; runs += r.length; whole += r.filter((x) => x.whole).length; hd += r.filter((x) => x.kind === 'hadith').length }
  console.log(`${texts.size} unique texts, ${withRuns} with runs, ${runs} runs (${whole} whole ayat, ${hd} hadith)`)
}
