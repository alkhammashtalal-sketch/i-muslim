// «الحج والعمرة خطوة خطوة» (add-on 0072-add160 §ب5): writes web/src/lessons/hajj-data.json, the lesson's data in the
// shape of the wudu lesson's (web/src/lessons/wudu-data.json): its steps, each with our own words (title, «what to do»,
// Arabic and English, written here) and the texts it rests on, the HadeethEnc rows it names, its ayat and the licences.
//   - HadeethEnc (source ب): positions in a row of data/processed/hadith.jsonl and the first 16 hex digits of the
//     SHA-256 of the slice, as scripts/lessons/prayer-texts-2.mjs writes them; no hadith text is kept in the app
//     (CLAUDE.md §7, §3 rule 4). Sahih and hasan only: any other class stops the script. Each row keeps its class,
//     version, link and the hashes of the fields the page shows whole (text, explanation, grade, attribution).
//   - The Quran (source أ): an ayah by its id with the hashes of its text, Sahih International and al-Muyassar
//     (data/processed/quran.jsonl), as scripts/lessons/build.mjs keeps them.
//   - Ibn Baz (binbaz.org.sa, source د): exact slices of the fatwa's answer as our index holds it
//     (data/processed/fatwas.jsonl), with its link and title.
// A slice is found by two anchors, its first and its last words, typed without diacritics and found in the stored text
// with its diacritics (and zero-width non-joiners) ignored; what is cut is always the stored text. An anchor not found,
// or found twice where it should be once, stops the script. Offsets are in code points (../../web/src/lessons/texts.js).
// What our data cannot evidence is not written here: relay/w1/0072-review-queue/hajj-1.3/README.md lists it.
//
//   node scripts/lessons/hajj.mjs           writes web/src/lessons/hajj-data.json
//   node scripts/lessons/hajj.mjs --check   exits 1 when the file is not what this script would write
//   node scripts/lessons/hajj.mjs --show    prints every excerpt's text (for the review page)
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = path.join(ROOT, 'data/processed')
const OUT = path.join(ROOT, 'web/src/lessons/hajj-data.json')
const cps = (s) => Array.from(s)
const sha16 = (t) => crypto.createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex').slice(0, 16)
// diacritics, Quranic marks, tatweel, and the zero-width non-joiner some rows carry between words
const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C]/

/** The text without its marks, and for each kept character its index in the text (UTF-16). */
function loose(text) {
  let s = ''
  const at = []
  for (let i = 0; i < text.length; i++) {
    if (MARK.test(text[i])) continue
    s += text[i]
    at.push(i)
  }
  return { s, at }
}
const bare = (p) => p.split('').filter((c) => !MARK.test(c)).join('')

/** Where phrase `from` … `to` is in `text` (marks ignored), the `nth` time `from` is there: [i, j) in UTF-16. */
function span(text, from, to, nth = 0, where = '', once = !to) {
  const L = loose(text)
  const f = bare(from)
  let k = -1
  for (let n = 0; n <= nth; n++) {
    k = L.s.indexOf(f, k + 1)
    if (k < 0) throw new Error(`${where}: «${from}» not there ${nth + 1} times`)
  }
  if (once && nth === 0 && L.s.indexOf(f, k + 1) >= 0) throw new Error(`${where}: «${from}» twice, give the nth`)
  const t = to ? bare(to) : f
  const e = to ? L.s.indexOf(t, k) : k
  if (e < 0) throw new Error(`${where}: «${to}» not after «${from}»`)
  const i = L.at[k]
  let j = L.at[e + t.length - 1] + 1
  while (j < text.length && MARK.test(text[j]) && text[j] !== '\u200C') j++
  return { i, j }
}
const toCp = (text, { i, j }) => {
  const start = cps(text.slice(0, i)).length
  return { start, end: start + cps(text.slice(i, j)).length }
}

// ---- whose words an excerpt is, where they are not the Prophet's ﷺ (the speaker rule of tools/check_qala.py) ----
const SPEAKER = {
  jabir: { ar: 'من وصف جابر رضي الله عنه لحجة النبي ﷺ', en: 'Jabir describing the Hajj of the Prophet ﷺ (may Allah be pleased with him)' },
  umar: { ar: 'من فعل عمر رضي الله عنه وكلامه', en: 'What ‘Umar did and said (may Allah be pleased with him)' },
  jafar_father: { ar: 'من كلام محمد بن علي، والد جعفر، في روايته عن جابر رضي الله عنه', en: 'The words of Muhammad ibn ‘Ali, Ja‘far’s father, in his report from Jabir (may Allah be pleased with him)' },
  abdurrahman: { ar: 'من وصف عبد الرحمن بن يزيد لرمي ابن مسعود رضي الله عنه', en: '‘Abdur-Rahman ibn Yazid describing Ibn Mas‘ud’s stoning (may Allah be pleased with him)' },
  ibn_umar: { ar: 'من فعل ابن عمر رضي الله عنهما وكلامه', en: 'What Ibn ‘Umar did and said (may Allah be pleased with him and his father)' },
  abu_ayyub: { ar: 'من وصف عبد الله بن حنين لغسل أبي أيوب رضي الله عنه', en: '‘Abdullah ibn Hunayn describing Abu Ayyub’s washing (may Allah be pleased with him)' },
}

// ---- HadeethEnc excerpts by name: [id, field, from, to, opts] ----
// field 'hadeeth', 'explanation' or 'hints' (opts.hint: words of the benefit, to find its index; the benefit whole);
// opts.en: 'whole' (the English row's text whole), [from, to] in the English row's same field, or null (none);
// opts.nth; opts.to === true: to the end of the field; opts.speaker: a key of SPEAKER.
const W = 'whole'
const X = {
  // --- before we begin ---
  in_pillars: ['65000', 'hadeeth', 'بني الإسلام على خمس', 'وصوم رمضان', { en: ['Islam is built on five', 'and fasting Ramadān.'] }],
  in_mabrur: ['2758', 'hadeeth', 'من حج لله فلم يرفث', 'رجع كيوم ولدته أمه', { en: ['Whoever performs Hajj', 'the day his mother gave birth to him.'] }],
  in_jannah: ['65626', 'hadeeth', 'العمرة إلى العمرة كفارة لما بينهما', 'ليس له جزاء إلا الجنة', { en: null }],
  // --- umrah ---
  uw_shape: ['3309', 'hadeeth', 'ومن لم يكن أهدى فليطف بالبيت', 'وليقصر وليحلل', { en: ['And whoever among you has not brought', 'and end his Ihrām.'] }],
  uw_ramadan: ['2753', 'hadeeth', 'فإذا جاء رمضان فاعتمري', 'فإن عمرة فيه تعدل حجة', { en: ['Perform ‘Umrah when Ramadan comes', 'is equivalent to Hajj.'] }],
  mq_hadith: ['65628', 'hadeeth', 'إن النبي صلى الله عليه وسلم وقت لأهل المدينة', 'حتى أهل مكة من مكة', { en: null }],
  mq_dun: ['65628', 'hints', null, null, { hint: 'من كان بين الميقات ومكة', en: null }],
  mq_umra: ['65628', 'explanation', 'وهذا خاص بالحج، أما العمرة فمن أدنى الحل', 'كالتنعيم والجعرانة وعرفة', { en: null }],
  rd_ghusl: ['10622', 'hadeeth', 'اغتسلي، واستثفري بثوب وأحرمي', null, { en: ['Take a bath', 'assume Ihrām (ritual state of consecration).'] }],
  rd_ghusl_h: ['10622', 'hints', null, null, { hint: 'استحباب اغتسال الحائض والنفساء للإحرام', en: null }],
  rd_tib: ['65631', 'hadeeth', 'كنت أطيب رسول الله صلى الله عليه وسلم لإحرامه', 'قبل أن يطوف بالبيت', { en: null }],
  rd_tib_body: ['65631', 'hints', null, null, { hint: 'المراد بالتطيب هو تطييب البدن لا الثياب', en: null }],
  rd_tib_keep: ['65631', 'hints', null, null, { hint: 'استحباب التطيب عند إرادة الإحرام', en: null }],
  rd_izar: ['3180', 'explanation', 'ويكفنوه في إزاره وردائه، اللذين أحرم بهما', null, { en: null }],
  rd_sirwal: ['4532', 'hadeeth', 'من لم يجد نعلين فليلبس الخفين', 'فليلبس السراويل', { en: ['Whoever does not find slippers', 'may wear pants (Sirwāl).'] }],
  rd_women_h: ['4544', 'hints', null, null, { hint: 'تحريم هذه الأشياء الملبوسة خاصة بالرجل', en: null }],
  bx_tib_h: ['10844', 'hints', null, null, { hint: 'تحريم التطيب عند الإحرام بالنسبة إلى الثياب', en: null }],
  bx_tib_wabis: ['65632', 'hadeeth', 'كأني أنظر إلى وبيص الطيب', 'وهو محرم', { en: null }],
  ih_talbiya: ['4535', 'hadeeth', 'لبيك اللهم، لبيك، لبيك لا شريك لك لبيك', 'والملك لا شريك لك', { en: ['Labbayka Allāhumma labbayk', 'belong to You; You have no partner)'] }],
  ih_ihlal: ['65640', 'hadeeth', 'من أحب أن يهل بعمرة فليهل', 'ومن أحب أن يهل بحجة فليهل', { en: null }],
  ih_jabir: ['10622', 'hadeeth', 'فأهل بالتوحيد', 'ولزم رسول الله صلى الله عليه وسلم تلبيته', { en: ['raised his voice, declaring Allah’s unity', 'continued his Talbiyah.'], speaker: 'jabir' }],
  ih_voice: ['65639', 'hadeeth', 'مر أصحابك فليرفعوا أصواتهم بالتلبية', 'فإنها من شعار الحج', { en: null }],
  ih_voice_h: ['4535', 'hints', null, null, { hint: 'استحباب رفع الصوت بالتلبية، وهذا في حق الرجل', en: null }],
  ih_sunna_h: ['65639', 'hints', null, null, { hint: 'التلبية سنة ولو تركها لا يلزمه دم', en: null }],
  bx_salat_h: ['10622', 'hints', null, null, { hint: 'إذا كان الإحرام وقت فريضة أو بعد نافلة لها سبب', en: null }],
  bx_salat_dhuhr: ['65635', 'hadeeth', 'صلى رسول الله صلى الله عليه وسلم الظهر بذي الحليفة', 'أهل بالحج', { en: null }],
  hr_clothes: ['4544', 'hadeeth', 'لا يلبس القميص', 'ولا تلبس القفازين', { en: ['He should not wear a shirt', 'a face cover or gloves.'] }],
  hr_head_h: ['4544', 'hints', null, null, { hint: 'نبه عليه الصلاة والسلام بالقميص والسراويل على كل مخيط', en: null }],
  hr_tib: ['10844', 'hadeeth', 'اغسل الطيب الذي بك ثلاث مرات', 'واصنع في عمرتك كما تصنع في حجتك', { en: ['Wash the perfume off your body thrice', 'do in ‘Umrah as you do in Hajj.'] }],
  hr_tib_h: ['3180', 'hints', null, null, { hint: 'تحريم الطيب على المحرم', en: null }],
  hr_halq_h: ['4536', 'hints', null, null, { hint: 'تحريم حلق المحرم رأسه من غير عذر', en: null }],
  hr_sayd: ['5772', 'hadeeth', 'إنا لم نرده عليك إلا لأنا حرم', null, { en: ['We only refused it because', 'in a state of Ihrām.'] }],
  hr_nikah: ['65944', 'hadeeth', 'لا ينكح المحرم، ولا ينكح، ولا يخطب', null, { en: null }],
  hr_rafath: ['2758', 'explanation', 'والرفث الجماع ومقدماته', 'ويطلق أيضا على القول الفاحش', { en: null }],
  bx_khuff_cut: ['4544', 'hints', null, null, { hint: 'جواز لبس الخفين لعادم النعلين، إذا قطعهما', en: null }],
  bx_khuff_nocut: ['4532', 'hints', null, null, { hint: 'جواز لبس الخفين لمن لم يجد النعلين ولو سترا الكعبين', en: null }],
  bx_khuff_ex: ['4532', 'explanation', 'فأباح لهم لبس الخفين في حال عدم وجود النعلين', 'ولم يذكر قطعهما أسفل من الكعبين', { en: null }],
  tw_start: ['10622', 'hadeeth', 'حتى إذا أتينا البيت معه، استلم الركن فرمل ثلاثا ومشى أربعا', null, { en: ['when we came with him to the House', 'walking ordinarily in four.'], speaker: 'jabir' }],
  tw_seven: ['3309', 'hadeeth', 'فطاف رسول الله صلى الله عليه وسلم حين قدم مكة', 'ومشى أربعة', { en: ['performed Tawāf around the Ka‘bah on his arrival', 'normally during the last four ones.'] }],
  tw_hajar_h: ['10622', 'hints', null, null, { hint: 'شرط الطواف البدء من الركن الذي فيه الحجر الأسود', en: null }],
  tw_kiss: ['3024', 'hadeeth', 'أنه جاء إلى الحجر الأسود فقبله', 'ما قبلتك', { en: W, speaker: 'umar' }],
  tw_kiss_h: ['3024', 'hints', null, null, { hint: 'مشروعية تقبيل الحجر الأسود للطائفين', en: null }],
  tw_point: ['65648', 'hadeeth', 'طاف بالبيت وهو على بعير', 'وكبر', { en: null }],
  tw_raml_h: ['3020', 'hints', null, null, { hint: 'الرمل مختص بالرجال دون النساء', en: null }],
  tw_idtiba: ['65645', 'hadeeth', 'اعتمروا من الجعرانة، فرملوا بالبيت', 'على عواتقهم اليسرى', { en: null }],
  tw_idtiba_ex: ['65645', 'explanation', 'وجعلوا أرديتهم التي أحرموا بها تحت آباطهم اليمنى', 'فيكون الكتف الأيمن كله مكشوفا', { en: null }],
  tw_idtiba_h: ['65645', 'hints', null, null, { hint: 'استحباب الاضطباع في طواف العمرة', en: null }],
  tw_pure_h: ['10010', 'hints', null, null, { hint: 'اشتراط الطهارة من الحدث الأكبر للطواف', en: null }],
  tw_yamani: ['3026', 'hadeeth', 'لم أر النبي', 'إلا الركنين اليمانيين', { en: W }],
  tw_yamani_ex: ['3026', 'explanation', 'فإنه يشرع استلام الحجر الأسود وتقبيله', 'ولا يشرع في حق الركنين الباقيين استلام ولا تقبيل', { en: null }],
  tw_dua: ['65646', 'hadeeth', 'ربنا آتنا في الدنيا حسنة', 'وقنا عذاب النار', { en: null }],
  tw_dua_free_h: ['65646', 'hints', null, null, { hint: 'ليس هناك أدعية مقيدة للأشواط', en: null }],
  tw_dhikr_h: ['65646', 'hints', null, null, { hint: 'مشروعية الدعاء في الطواف وذكر الله', en: null }],
  rk_maqam: ['10622', 'hadeeth', 'ثم نفذ إلى مقام إبراهيم عليه السلام', 'فجعل المقام بينه وبين البيت', { en: ['Then going forward to the station of Ibrahīm', 'he kept the station between him and the House.'], speaker: 'jabir' }],
  rk_read: ['10622', 'hadeeth', 'كان يقرأ في الركعتين', 'وقل يا أيها الكافرون', { en: ['used to recite in the two Rak‘ahs', '[Sūrat al-Kāfirūn]'], speaker: 'jafar_father' }],
  rk_3309: ['3309', 'hadeeth', 'وركع حين قضى طوافه بالبيت عند المقام ركعتين', null, { en: ['he offered a two-Rak‘ah prayer at the Station of Ibrahīm', 'at the Station of Ibrahīm'] }],
  rk_maqam_h: ['10622', 'hints', null, null, { hint: 'استحباب صلاة ركعتي الطواف خلف مقام إبراهيم', en: null }],
  rk_zamzam: ['65647', 'hadeeth', 'ثم ذهب إلى زمزم فشرب منها، وصب على رأسه', null, { en: null }],
  rk_fadl: ['65676', 'hadeeth', 'من طاف بالبيت وصلى ركعتين كان كعتق رقبة', null, { en: null }],
  sy_safa: ['10622', 'hadeeth', 'ثم خرج من الباب إلى الصفا', 'فوحد الله وكبره', { en: ['he went out by the gate to As-Safa', 'proclaimed his Unity.'], speaker: 'jabir' }],
  sy_dhikr: ['10622', 'hadeeth', 'لا إله إلا الله وحده لا شريك له، له الملك', 'وهزم الأحزاب وحده', { en: ['There is no god but Allah, Who alone', 'routed the confederates.'] }],
  sy_walk: ['10622', 'hadeeth', 'ثم دعا بين ذلك', 'ففعل على المروة كما فعل على الصفا', { en: ['He then supplicated in the course of that', 'as he had done at As-Safa'], speaker: 'jabir' }],
  sy_last: ['10622', 'hadeeth', 'حتى إذا كان آخر طوافه على المروة', null, { en: ['when he came to Al-Marwah for the last time', 'for the last time'], speaker: 'jabir' }],
  sy_seven: ['3309', 'hadeeth', 'ثم انصرف فأتى الصفا، وطاف بالصفا والمروة سبعة أطواف', null, { en: ['after which he went to Safa and Marwah', 'between them.'] }],
  sy_shadd: ['65650', 'hadeeth', 'يسعى في بطن المسيل، ويقول', 'إلا شدا', { en: null }],
  sy_safa_h: ['10622', 'hints', null, null, { hint: 'البداءة بالسعي من الصفا', en: null }],
  sy_alam_h: ['10622', 'hints', null, null, { hint: 'إذا حاذى الحاج العلم الأخضر', en: null }],
  sy_tahara_h: ['10622', 'hints', null, null, { hint: 'لا تشترط الطهارة للسعي', en: null }],
  sy_rukn_h: ['3309', 'hints', null, null, { hint: 'السعي بين الصفا والمروة بعد طواف القدوم سبعا', en: null }],
  hl_rahm: ['7185', 'hadeeth', 'اللهم ارحم المحلقين', null, { to: true, en: W }],
  hl_wajib_h: ['7185', 'hints', null, null, { hint: 'مشروعية الحلق أو التقصير، وهو واجب', en: null }],
  hl_women: ['65663', 'hadeeth', 'ليس على النساء الحلق', 'التقصير', { en: null }],
  hl_women_ex: ['65663', 'explanation', 'وشرحه أهل العلم بأنها تجمع شعرها', 'فمن كل ضفيرة قدر أنملة', { en: null }],
  hl_tamattu: ['7185', 'explanation', 'هذا ما لم يكن في عمرة التمتع', 'لأنه سيحلق بعد ذلك', { en: null }],
  hl_hill: ['4537', 'hadeeth', 'فأمرهم أن يجعلوها عمرة', 'الحل كله', { en: ['ordered them to assume', 'Lift the restrictions of Ihrām completely.'] }],
  // --- the days of Hajj ---
  ty_choice: ['65640', 'hadeeth', 'من أحب أن يهل بعمرة فليهل', 'ولولا أني أهديت لأهللت بعمرة', { en: null }],
  ty_three_h: ['3309', 'hints', null, null, { hint: 'جواز أنواع الحج الثلاثة', en: null }],
  ty_three_ex: ['3309', 'explanation', 'فبعضهم أحرم بالنسكين جميعا', 'وبعضهم أفرد الحج فقط', { en: null }],
  ty_tamattu: ['3309', 'hadeeth', 'من كان منكم أهدى', 'وسبعة إذا رجع إلى أهله', { en: ['Whoever among you has brought', 'seven days when he returns home'] }],
  ty_qiran: ['65638', 'hadeeth', 'ثم أهل بحج وعمرة، وأهل الناس بهما', null, { en: null }],
  ty_ifrad: ['65644', 'hadeeth', 'أهللنا مع رسول الله', 'مفردا', { en: null }],
  ty_qarin_h: ['3309', 'hints', null, null, { hint: 'أن القارن يكفيه طواف واحد وسعي واحد', en: null }],
  ty_hady_h: ['10010', 'hints', null, null, { hint: 'وجوب الهدي على القارن', en: null }],
  tr_mina: ['10622', 'hadeeth', 'فلما كان يوم التروية توجهوا إلى منى', 'والعشاء والفجر', { en: ['When the 8th of Dhu alHijjah came', 'and Fajr prayers at Mina.'], speaker: 'jabir' }],
  tr_mina_h: ['10622', 'hints', null, null, { hint: 'استحباب التوجه إلى منى للحج يوم التروية', en: null }],
  tr_qasr: ['65539', 'hadeeth', 'صليت مع النبي صلى الله عليه وسلم بمنى ركعتين', null, { to: true, en: null }],
  tr_makka: ['65628', 'explanation', 'حتى أهل مكة وغيرهم ممن هو بها يهلون من مكة', null, { en: null }],
  tr_best_h: ['10010', 'hints', null, null, { hint: 'أن الأفضل في حق من كان بمكة أن يحرم بالحج يوم التروية', en: null }],
  af_namira: ['10622', 'hadeeth', 'ثم مكث قليلا حتى طلعت الشمس', 'فنزل بها', { en: ['he waited a little till the sun rose', 'There he dismounted'], speaker: 'jabir' }],
  af_khutba: ['10622', 'hadeeth', 'حتى إذا زاغت الشمس أمر بالقصواء', 'فخطب الناس', { en: ['when the sun had passed the meridian', 'addressed the people'], speaker: 'jabir' }],
  af_wuquf: ['10622', 'hadeeth', 'ثم أذن، ثم أقام فصلى الظهر', 'حتى غربت الشمس', { en: ['Bilāl then uttered the call to prayer', 'He remained standing till sunset'], speaker: 'jabir' }],
  af_jam_h: ['10622', 'hints', null, null, { hint: 'بعد الزوال يذهب إلى مسجد نمرة', en: null }],
  af_mawqif: ['65510', 'hadeeth', 'وكل عرفة موقف', null, { en: null }],
  af_rukn_h: ['65652', 'hints', null, null, { hint: 'وجوب الوقوف بعرفة، وأن الحج لا يتم إلا به', en: null }],
  af_sunset_h: ['10622', 'hints', null, null, { hint: 'من وقف بعرفة نهارا فيجب عليه الاستمرار فيها', en: null }],
  af_dua_h: ['10622', 'hints', null, null, { hint: 'لعرفة دعاء خاصا', en: null }],
  af_fadl: ['8288', 'hadeeth', 'ما من يوم أكثر من أن يعتق الله فيه عبدا من النار', 'ما أراد هؤلاء', { en: W }],
  af_fitr: ['65654', 'hadeeth', 'فأرسلت إليه', 'فشربه', { en: null }],
  af_fitr_h: ['65654', 'hints', null, null, { hint: 'استحباب فطر يوم عرفة للحاج', en: null }],
  af_time: ['65653', 'hadeeth', 'من أدرك معنا هذه الصلاة', 'وقضى تفثه', { en: null }],
  mz_sakina: ['10622', 'hadeeth', 'ودفع رسول الله صلى الله عليه وسلم وقد شنق للقصواء الزمام', 'السكينة السكينة', { en: ['severely picked the reins', 'Calmness, O people.'], speaker: 'jabir' }],
  mz_3034: ['3034', 'hadeeth', 'يا أيها الناس، عليكم بالسكينة', 'ليس بالإيضاع', { en: ['O people, proceed calmly', 'not attained by rushing.'] }],
  mz_jam: ['10622', 'hadeeth', 'حتى أتى المزدلفة، فصلى بها المغرب والعشاء بأذان واحد وإقامتين', 'حين تبين له الصبح، بأذان وإقامة', { en: ['He then came to Al-Muzdalifah', 'when the morning light was clear.'], speaker: 'jabir' }],
  mz_isha2: ['10623', 'hadeeth', 'صلى المغرب ثلاثا، والعشاء ركعتين', null, { en: ['He prayed three Rak‘ahs for Maghrib', "two Rak‘ahs for Ishā'"] }],
  mz_fajr: ['65657', 'hadeeth', 'ما رأيت النبي صلى الله عليه وسلم صلى صلاة بغير', 'قبل ميقاتها', { en: null }],
  mz_fajr_ex: ['65657', 'explanation', 'وليس المراد أنه صلاها قبل الفجر', 'غير جائز بالاتفاق', { en: null }],
  mz_mashar: ['10622', 'hadeeth', 'ثم ركب القصواء، حتى أتى المشعر الحرام', 'فدفع قبل أن تطلع الشمس', { en: ['He then mounted Al-Qaswa’ and came to Al-Mash‘ar al-Harām', 'quickly went before the sun rose'], speaker: 'jabir' }],
  mz_mawqif: ['65510', 'hadeeth', 'وكل جمع موقف', null, { en: null }],
  mz_weak: ['65659', 'hadeeth', 'أنا ممن قدم النبي صلى الله عليه وسلم ليلة المزدلفة', 'أهله', { en: null }],
  mz_weak_h: ['65658', 'hints', null, null, { hint: 'ترخيص النبي صلى الله عليه وسلم للضعفاء في الحج', en: null }],
  mz_mabit_h: ['65658', 'hints', null, null, { hint: 'عدم الترخص في المبيت بمزدلفة على غير الضعفة', en: null }],
  aq_jabir: ['10622', 'hadeeth', 'حتى أتى الجمرة التي عند الشجرة', 'رمى من بطن الوادي', { en: ['he came to the Jamrah (pillar) that is beside the tree', 'He threw them from the bottom of the valley.'], speaker: 'jabir' }],
  aq_masud: ['4448', 'hadeeth', 'أنه حج مع ابن مسعود فرآه يرمي الجمرة الكبرى', 'أنزلت عليه سورة البقرة صلى الله عليه وسلم', { en: W, speaker: 'abdurrahman' }],
  aq_time: ['65661', 'hadeeth', 'رمى رسول الله صلى الله عليه وسلم الجمرة يوم النحر ضحى', null, { en: null }],
  aq_size: ['65662', 'hadeeth', 'أمرنا رسول الله صلى الله عليه وسلم في حجة الوداع', 'بمثل حصى الخذف', { en: null }],
  aq_alone_h: ['4448', 'hints', null, null, { hint: 'مشروعية رمي جمرة العقبة وحدها يوم النحر', en: null }],
  aq_seven_h: ['4448', 'hints', null, null, { hint: 'وجوب الرمي بسبع حصيات متعاقبات', en: null }],
  aq_tasi_h: ['4448', 'hints', null, null, { hint: 'شرع الرمي للتأسي به', en: null }],
  aq_noqiyam_h: ['4448', 'hints', null, null, { hint: 'عدم مشروعية الوقوف للدعاء بعد رمي جمرة العقبة', en: null }],
  nh_jabir: ['10622', 'hadeeth', 'ثم انصرف إلى المنحر', 'وشربا من مرقها', { en: ['then went to the place of the sacrifice', 'drank some of its broth.'], speaker: 'jabir' }],
  nh_mina: ['65510', 'hadeeth', 'وكل منى منحر', 'وكل فجاج مكة منحر', { en: null }],
  nh_seven: ['64665', 'hadeeth', 'نحرنا مع رسول الله', 'والبقرة عن سبعة', { en: W }],
  nh_butcher: ['3065', 'hadeeth', 'أمرني رسول الله', 'منها شيئا', { en: W }],
  nh_wujub_h: ['10622', 'hints', null, null, { hint: 'وجوب النحر على الآفاقي', en: null }],
  nh_eat_h: ['3065', 'hints', null, null, { hint: 'الأفضل أن يتصدق بها', en: null }],
  nh_nohady: ['3309', 'hadeeth', 'فمن لم يجد هديا فليصم ثلاثة أيام في الحج', 'وسبعة إذا رجع إلى أهله', { en: ['If anyone cannot afford a sacrificial animal', 'seven days when he returns home'] }],
  hq_3052: ['3052', 'hadeeth', 'أن رسول الله صلى الله عليه وسلم أتى منى، فأتى الجمرة فرماها', 'ثم جعل يعطيه الناس', { en: ['when Messenger of Allah', 'he distributed his hair among the people.'] }],
  hq_right_h: ['3052', 'hints', null, null, { hint: 'استحباب البدء بيمين المحلوق', en: null }],
  hq_tahallul: ['3309', 'explanation', 'فلما خلص من حجه ورمى جمرة العقبة', 'وهذا هو التحلل الأول', { en: null }],
  hq_tib_h: ['65631', 'hints', null, null, { hint: 'استحباب التطيب بعد التحلل الأول قبل الطواف', en: null }],
  if_jabir: ['10622', 'hadeeth', 'ثم ركب رسول الله صلى الله عليه وسلم فأفاض إلى البيت', 'فصلى بمكة الظهر', { en: ['Afterwards, the Messenger of Allah', 'prayed the Zhuhr prayer in Makkah.'], speaker: 'jabir' }],
  if_rukn_h: ['10622', 'hints', 'يعني طاف طواف الإفاضة، وهو ركن لا يتم الحج إلا به', 'لم يحل له أن ينفر حتى يطوف', { hint: 'يعني طاف طواف الإفاضة', en: null }],
  if_safiyya_h: ['5208', 'hints', null, null, { hint: 'أن طواف الإفاضة ركن من أركان الحج', en: null }],
  if_noraml: ['65668', 'hadeeth', 'أن النبي صلى الله عليه وسلم لم يرمل في', 'أفاض فيه', { en: null }],
  if_qarin: ['65649', 'hadeeth', 'لم يطف النبي صلى الله عليه وسلم ولا أصحابه بين الصفا والمروة', 'طوافا واحدا', { en: null }],
  if_mutamatti: ['65649', 'explanation', 'وأما الذين تمتعوا فإنهم سعوا سعيين', 'لحجهم يوم النحر', { en: null }],
  if_hill: ['3309', 'explanation', 'أفاض في ضحوته إلى البيت', 'حتى النساء', { en: null }],
  if_second_h: ['5208', 'hints', null, null, { hint: 'التحلل الثاني يستباح به جميع محظورات الإحرام', en: null }],
  if_early_h: ['10010', 'hints', null, null, { hint: 'استحباب المبادرة بطواف الإفاضة يوم النحر', en: null }],
  or_haraj: ['65664', 'hadeeth', 'وقف في حجة الوداع بمنى للناس يسألونه', 'افعل ولا حرج', { en: null }],
  or_order_h: ['65664', 'hints', null, null, { hint: 'ترتيب الأعمال يوم النحر', en: null }],
  or_any_h: ['65664', 'hints', null, null, { hint: 'بيان جواز تقديم الذبح على الرمي', en: null }],
  ts_mabit: ['3108', 'hadeeth', 'استأذن العباس بن عبد المطلب', 'فأذن له', { en: W }],
  ts_mabit_ex: ['3108', 'explanation', 'المبيت بمنى ليالي التشريق أحد واجبات الحج', 'التي فعلها النبي صلى الله عليه وسلم', { en: null }],
  ts_need_h: ['3108', 'hints', null, null, { hint: 'الرخصة في ترك المبيت لسقاة الحاج', en: null }],
  ts_zawal: ['65661', 'hadeeth', 'وأما بعد فإذا', 'الشمس', { en: null }],
  ts_three: ['65660', 'hadeeth', 'أنه كان يرمي الجمرة الدنيا بسبع حصيات', 'هكذا رأيت النبي صلى الله عليه وسلم يفعله', { en: null, speaker: 'ibn_umar' }],
  ts_dua_h: ['65660', 'hints', null, null, { hint: 'أن المشروع لمن رمى الجمرتين الأوليين', en: null }],
  ts_eat: ['65519', 'hadeeth', 'أيام التشريق أيام أكل وشرب', null, { en: null }],
  ts_dhikr_h: ['65519', 'hints', null, null, { hint: 'استحباب ذكر الله عز وجل في هذه الأيام', en: null }],
  ts_fast: ['65518', 'hadeeth', 'لم يرخص في أيام التشريق أن يصمن، إلا لمن لم يجد الهدي', null, { en: null }],
  wd_3229: ['3229', 'hadeeth', 'أمر الناس أن يكون آخر عهدهم بالبيت', 'عن المرأة الحائض', { en: W }],
  wd_last_h: ['3229', 'hints', null, null, { hint: 'أن طواف الوداع يكون آخر شئون الحاج', en: null }],
  wd_haid_h: ['3229', 'hints', null, null, { hint: 'أن الحائض ليس عليها طواف للوداع', en: null }],
  wd_safiyya: ['5208', 'hadeeth', 'أحابستنا هي', 'اخرجوا', { en: ['Is she going to detain us', 'Then (you can) depart.'] }],
  // --- rulings for you ---
  wm_niqab: ['4544', 'hadeeth', 'ولا تنتقب المرأة، ولا تلبس القفازين', null, { en: ['and a woman should not wear', 'a face cover or gloves.'] }],
  wm_face_h: ['4544', 'hints', null, null, { hint: 'تحريم تغطية المرأة وجهها', en: null }],
  wm_haid: ['10010', 'hadeeth', 'هذا شيء كتبه الله على بنات آدم', 'حتى تطهري', { en: ['This is something that Allah has ordained', 'until you are pure.'] }],
  wm_all_h: ['10010', 'hints', null, null, { hint: 'صحة جميع أعمال الحج من الحائض والنفساء', en: null }],
  wm_qiran_h: ['65640', 'hints', null, null, { hint: 'أن المرأة المعتمرة إذا حاضت', en: null }],
  bx_mahram: ['4521', 'hadeeth', 'لا يحل لامرأة مسلمة', 'ذو حرمة منها', { en: W }],
  bx_mahram_h: ['4521', 'hints', null, null, { hint: 'قال ابن حجر: عدم جواز السفر للمرأة بلا محرم', en: null }],
  bx_mahram_ex: ['65672', 'explanation', 'ولكن الشرط أن يكون معها زوج أو محرم', 'ليس لها من يحج بها', { en: null }],
  ot_mother: ['65674', 'hadeeth', 'إن أمي نذرت أن تحج', 'فإن الله أحق بالوفاء', { en: null }],
  ot_self: ['65675', 'hadeeth', 'سمع رجلا يقول: لبيك عن شبرمة', 'ثم حج عن شبرمة', { en: null }],
  ot_self_h: ['65675', 'hints', null, null, { hint: 'الدلالة على أن الإنسان لا يحج عن غيره إلا إذا كان قد حج عن نفسه', en: null }],
  ot_name_h: ['65675', 'hints', null, null, { hint: 'يظهر في التلبية اسم المحجوج عنه', en: null }],
  ot_child: ['65673', 'hadeeth', 'فرفعت إليه امرأة صبيا', 'ولك أجر', { en: null }],
  al_wash: ['4528', 'hadeeth', 'فوضع أبو أيوب يده على الثوب', 'هكذا رأيته صلى الله عليه وسلم يغتسل', { en: ['Abu Ayyūb put his hand on the cloth', 'washing it like this.'], speaker: 'abu_ayyub' }],
  al_wash_h: ['4528', 'hints', null, null, { hint: 'جواز غسل المحرم رأسه', en: null }],
  al_hijama: ['65634', 'hadeeth', 'احتجم رسول الله صلى الله عليه وسلم وهو محرم', null, { en: null }],
  al_eye_h: ['65629', 'hints', null, null, { hint: 'جواز مداواة المحرم عينيه بالصبر', en: null }],
  al_five: ['4543', 'hadeeth', 'خمس من الدواب كلهن فاسق', 'والكلب العقور', { en: ['Five animals are vicious', 'the mordacious dog.'] }],
  al_forget_h: ['10844', 'hints', null, null, { hint: 'من لبس مخيطا أو أصاب طيبا وهو محرم ناسيا أو جاهلا', en: null }],
  al_fidya: ['4536', 'hadeeth', 'صم ثلاثة أيام، أو أطعم ستة مساكين', 'لكل مسكين نصف صاع', { en: ['Fast three days, or feed six poor people', 'feed six poor people'] }],
  al_fidya_h: ['4536', 'hints', null, null, { hint: 'فدية الحلق على التخيير بين ثلاثة أشياء', en: null }],
  ix_shart: ['65630', 'hadeeth', 'اللهم محلي حيث حبستني', null, { en: null }],
  ix_hadith: ['65630', 'hadeeth', 'لعلك أردت الحج', 'اللهم محلي حيث حبستني', { en: null }],
  ix_shart_h: ['65630', 'hints', null, null, { hint: 'جواز الاشتراط في الحج وطريقته', en: null }],
  ix_hudaybiya: ['65794', 'hadeeth', 'خرج معتمرا فحال كفار قريش بينه وبين البيت', 'وحلق رأسه بالحديبية', { en: null }],
  bx_ihsar: ['65671', 'hadeeth', 'من كسر أو عرج فقد حل', 'وعليه الحج من قابل', { en: null }],
  bx_ihsar_ex: ['65671', 'explanation', 'ويكون عليه حج في السنة المقبلة', 'على خلاف بين العلماء', { en: null }],
  bx_ihsar_h: ['65671', 'hints', null, null, { hint: 'إعادة الحج من السنة المقبلة للمحصر', en: null }],
}

// ---- Ibn Baz (binbaz.org.sa), as our index holds his fatwa's answer: [number, from, to] ----
const F = {
  b_16698_ramadan: ['16698', 'أفضل زمان تؤدى فيه العمرة شهر رمضان', null],
  b_16698_qada: ['16698', 'ثم بعد ذلك العمرة في ذي القعدة', 'وقعت في ذي القعدة'],
  b_22522: ['22522', 'الطواف مثل الصلاة، إذا أحدث ينقطع', 'يذهب يتوضأ ويعيده من أوله'],
  b_7378: ['7378', 'الحج ما يكون إلا عن واحد', 'وإن نواه عن أبيه فهو لأبيه'],
}

// ---- the ayat (source أ), whole ----
const QURAN = ['quran:3:97', 'quran:2:196', 'quran:2:197', 'quran:5:95', 'quran:2:203']

// the words of a step's parts: what a box is about (rule 11), Arabic and English, ours
const BOX = {
  tib: { ar: 'الطيب في البدن عند الإحرام', en: 'Perfume on the body when entering ihram' },
  salat: { ar: 'صلاة خاصة للإحرام', en: 'A prayer of its own for ihram' },
  khuff: { ar: 'قطع الخفين لمن لم يجد نعلين', en: 'Cutting the leather socks for one who finds no sandals' },
  mahram: { ar: 'سفر المرأة للحج بغير محرم', en: 'A woman travelling for Hajj without a mahram' },
  ihsar: { ar: 'قضاء الحج على من أُحصر', en: 'Making up the Hajj for one who was prevented' },
}

const LINK_PRAYER = { key: 'prayer', ar: 'درس الصلاة', en: 'The prayer lesson', href: '/today/lesson/prayer' }
const LINK_WUDU = { key: 'wudu', ar: 'درس الوضوء', en: 'The ablution lesson', href: '/today/lesson/wudu' }

// ---- the steps: our words, and their texts by name ----
// kicker: 0 before we begin, 1 umrah, 2 the days of Hajj, 3 rulings for you. how: the evidence (X names, F names,
// quran ids) in its order; say: a hadith excerpt said as it is; rulings: Ibn Baz's words under «حكمه»; boxes: BOX keys
// with their texts.
const STEPS = [
  {
    key: 'intro', kicker: 0, pose: 'ready',
    title: { ar: 'قبل أن نبدأ', en: 'Before we begin' },
    do: { ar: 'الحج ركن من أركان الإسلام، يجب على المسلم المستطيع، وفضله عظيم.', en: 'Hajj is one of the pillars of Islam. It is due on the Muslim who is able, and its reward is great.' },
    how: ['in_pillars', 'quran:3:97', 'in_mabrur', 'in_jannah'],
  },
  {
    key: 'u_what', kicker: 1, pose: 'ready',
    title: { ar: 'العمرة', en: 'Umrah' },
    do: { ar: 'العمرة: إحرام، ثم طواف بالبيت، ثم سعي بين الصفا والمروة، ثم حلق أو تقصير. ولمتابعة العمرة فضل، ولعمرة رمضان فضل خاص، تجد نصوصهما أدناه.', en: 'Umrah is: entering ihram, then tawaf around the House, then sa‘y between Safa and Marwa, then shaving or shortening the hair. Repeating umrah has merit, and an umrah in Ramadan has a merit of its own; their texts are below.' },
    how: ['uw_shape', 'in_jannah', 'uw_ramadan'],
    rulings: ['b_16698_ramadan', 'b_16698_qada'],
  },
  {
    key: 'u_miqat', kicker: 1, pose: 'ready',
    title: { ar: 'الميقات', en: 'The miqat' },
    do: { ar: 'تُحرم من الميقات الذي تمرّ به في طريقك. ومن كان بيته دون المواقيت أحرم من مكانه. ومن كان في مكة وأراد العمرة خرج إلى أدنى الحِلّ فأحرم منه.', en: 'You enter ihram at the miqat you pass on your way. Whoever lives closer than the miqats enters ihram from where he is. Whoever is in Makkah and wants umrah goes out to the nearest point outside the sanctuary and enters ihram there.' },
    how: ['mq_hadith', 'mq_dun', 'mq_umra'],
  },
  {
    key: 'u_ready', kicker: 1, pose: 'ready',
    title: { ar: 'قبل الإحرام', en: 'Before ihram' },
    do: { ar: 'تغتسل، ثم يلبس الرجل إزارًا ورداءً ونعلين، وتلبس المرأة ثيابها الساترة. ولا طيب في ثياب الإحرام، وفي الطيب في البدن عند الإحرام أكثر من قول، تجده في الصندوق أدناه.', en: 'You bathe. Then a man wears a waist sheet, an upper sheet and sandals, and a woman wears her own covering clothes. No perfume goes on the clothes of ihram; on perfume on the body when entering ihram there is more than one view, in the box below.' },
    how: ['rd_ghusl', 'rd_ghusl_h', 'rd_tib', 'rd_tib_body', 'rd_izar', 'rd_sirwal', 'rd_women_h'],
    boxes: { tib: ['bx_tib_h', 'rd_tib_keep', 'bx_tib_wabis'] },
  },
  {
    key: 'u_ihram', kicker: 1, pose: 'ready',
    title: { ar: 'الإحرام والتلبية', en: 'Ihram and the talbiya' },
    do: { ar: 'تنوي بقلبك الدخول في العمرة وتُهلّ بها، ثم تلبّي بتلبية النبي ﷺ. يرفع الرجل بها صوته، وتخفض المرأة صوتها.', en: 'You intend in your heart to enter umrah and declare it, then you say the talbiya of the Prophet ﷺ. A man raises his voice with it, and a woman keeps hers low.' },
    say: 'ih_talbiya',
    how: ['ih_ihlal', 'ih_jabir', 'ih_voice', 'ih_voice_h', 'ih_sunna_h'],
    boxes: { salat: ['bx_salat_h', 'bx_salat_dhuhr'] },
  },
  {
    key: 'u_haram', kicker: 1, pose: 'ready',
    title: { ar: 'ما يجتنبه المحرم', en: 'What one in ihram avoids' },
    do: { ar: 'إذا أحرمت فلا يلبس الرجل القميص ولا العمامة ولا السراويل ولا البرنس ولا الخفين، ولا يغطي رأسه. ولا تنتقب المرأة ولا تلبس القفازين. ولا تتطيّب، ولا تحلق شعرك، ولا تصيد، ولا تعقد نكاحًا ولا تخطب، وتجتنب الجماع ومقدماته، والمعاصي، والجدال.', en: 'Once in ihram, a man does not wear a shirt, a turban, trousers, a hooded cloak or leather socks, and does not cover his head. A woman does not wear a face cover or gloves. You do not put on perfume, shave your hair, hunt, contract a marriage or propose one, and you keep away from marital relations and what leads to them, from sins and from quarrelling.' },
    how: ['hr_clothes', 'hr_head_h', 'hr_tib', 'hr_tib_h', 'hr_halq_h', 'hr_sayd', 'quran:5:95', 'hr_nikah', 'quran:2:197', 'hr_rafath'],
    boxes: { khuff: ['bx_khuff_cut', 'bx_khuff_nocut', 'bx_khuff_ex'] },
  },
  {
    key: 'u_tawaf', kicker: 1, pose: 'ready',
    title: { ar: 'الطواف', en: 'Tawaf' },
    do: { ar: 'إذا بلغت البيت طفت به سبعة أشواط، تبدأ من الحجر الأسود، فتستلمه وتقبّله إن تيسّر لك، ولك أن تشير إليه وتكبّر. ويرمل الرجل في الأشواط الثلاثة الأولى ويمشي في الأربعة، ويضطبع في هذا الطواف. وتطوف على طهارة.', en: 'When you reach the House you go round it seven times, starting at the Black Stone: you touch it and kiss it if that is easy for you, and you may point to it and say Allahu akbar. A man walks briskly in the first three rounds and normally in the last four, and wears his upper sheet under the right arm in this tawaf. You perform tawaf in a state of purity.' },
    how: ['tw_start', 'tw_seven', 'tw_hajar_h', 'tw_kiss', 'tw_kiss_h', 'tw_point', 'tw_raml_h', 'tw_idtiba', 'tw_idtiba_ex', 'tw_idtiba_h', 'tw_pure_h'],
    rulings: ['b_22522'],
    links: [LINK_WUDU],
  },
  {
    key: 'u_tawaf2', kicker: 1, pose: 'ready',
    title: { ar: 'في أثناء الطواف', en: 'During the tawaf' },
    do: { ar: 'تستلم الركن اليماني بيدك ولا تقبّله، ولا تستلم غير الركنين. وتقول بين الركنين الدعاء الذي تراه في «ماذا تقول». وتذكر الله وتدعوه بما شئت، فليس لكل شوط دعاء مخصوص.', en: 'You touch the Yemeni corner with your hand without kissing it, and touch no corner but these two. Between the two corners you say the supplication under “What to say”. You remember Allah and ask Him for what you wish; no round has a supplication of its own.' },
    say: 'tw_dua',
    how: ['tw_yamani', 'tw_yamani_ex', 'tw_dua_free_h', 'tw_dhikr_h'],
  },
  {
    key: 'u_rakatain', kicker: 1, pose: 'stand',
    title: { ar: 'ركعتا الطواف', en: 'The two rakahs of tawaf' },
    do: { ar: 'ثم تصلي ركعتين خلف مقام إبراهيم، تقرأ فيهما بعد الفاتحة سورتي الإخلاص والكافرون. ثم تشرب من زمزم.', en: 'Then you pray two rakahs behind the Station of Ibrahim, reciting after al-Fatiha the surahs al-Ikhlas and al-Kafirun. Then you drink from Zamzam.' },
    how: ['rk_maqam', 'rk_read', 'rk_3309', 'rk_maqam_h', 'rk_zamzam', 'rk_fadl'],
    links: [LINK_PRAYER],
  },
  {
    key: 'u_say', kicker: 1, pose: 'ready',
    title: { ar: 'السعي بين الصفا والمروة', en: 'Sa‘y between Safa and Marwa' },
    do: { ar: 'تبدأ بالصفا، فترقى عليه حتى ترى البيت، وتستقبل القبلة فتوحّد الله وتكبّره، وتقول هذا الذكر ثلاثًا وتدعو بينها. ثم تمشي إلى المروة، ويسعى الرجل سعيًا شديدًا بين العلمين الأخضرين، وتفعل على المروة كما فعلت على الصفا. سبعة أشواط، تختمها بالمروة.', en: 'You begin at Safa: you climb it until you see the House, face the qibla, declare Allah’s oneness and greatness, and say this remembrance three times with supplication between. Then you walk to Marwa; a man runs between the two green markers. On Marwa you do as you did on Safa. Seven rounds, ending at Marwa.' },
    say: 'sy_dhikr',
    how: ['sy_safa', 'sy_walk', 'sy_last', 'sy_seven', 'sy_shadd', 'sy_safa_h', 'sy_alam_h', 'sy_tahara_h', 'sy_rukn_h'],
  },
  {
    key: 'u_halq', kicker: 1, pose: 'ready',
    title: { ar: 'الحلق أو التقصير', en: 'Shaving or shortening' },
    do: { ar: 'ثم يحلق الرجل رأسه أو يقصّر منه، والحلق أفضل، وتقصّر المرأة من شعرها قدر أنملة. وبهذا تمّت عمرتك، وحلّ لك ما حرم عليك بالإحرام.', en: 'Then a man shaves his head or shortens his hair, and shaving is better; a woman shortens her hair by a fingertip’s length. With this your umrah is complete, and what ihram forbade you is allowed again.' },
    how: ['hl_rahm', 'hl_wajib_h', 'hl_women', 'hl_women_ex', 'hl_tamattu', 'hl_hill'],
  },
  {
    key: 'h_types', kicker: 2, pose: 'ready',
    title: { ar: 'أنواع النسك الثلاثة', en: 'The three ways of Hajj' },
    do: { ar: 'يُحرم الحاج بواحد من ثلاثة أنساك. التمتع: يعتمر ويحلّ، ثم يحرم بالحج، وعليه هدي. والقِران: يحرم بالعمرة والحج معًا، ويكفيه طواف واحد وسعي واحد، وعليه هدي. والإفراد: يحرم بالحج وحده.', en: 'The pilgrim enters ihram for one of three ways. Tamattu‘: he performs umrah and leaves ihram, then enters ihram for Hajj, and owes a sacrifice. Qiran: he enters ihram for umrah and Hajj together; one tawaf and one sa‘y suffice him, and he owes a sacrifice. Ifrad: he enters ihram for Hajj alone.' },
    how: ['ty_choice', 'ty_three_h', 'ty_three_ex', 'ty_tamattu', 'quran:2:196', 'ty_qiran', 'ty_qarin_h', 'ty_hady_h', 'ty_ifrad'],
  },
  {
    key: 'h_tarwiya', kicker: 2, pose: 'ready',
    title: { ar: 'اليوم الثامن: يوم التروية', en: 'The 8th: the day of Tarwiya' },
    do: { ar: 'في اليوم الثامن من ذي الحجة يحرم بالحج من حلّ من عمرته، من مكانه في مكة، ويتوجّه الحجاج إلى منى، فيصلّون بها الظهر والعصر والمغرب والعشاء والفجر، ويقصرون الرباعية ركعتين.', en: 'On the 8th of Dhu al-Hijjah, whoever left ihram after umrah enters ihram for Hajj from where he is in Makkah, and the pilgrims go to Mina. There they pray Dhuhr, Asr, Maghrib, Isha and Fajr, shortening the four-rakah prayers to two.' },
    how: ['tr_mina', 'tr_mina_h', 'tr_makka', 'tr_best_h', 'tr_qasr'],
  },
  {
    key: 'h_arafa', kicker: 2, pose: 'ready',
    title: { ar: 'اليوم التاسع: يوم عرفة', en: 'The 9th: the day of Arafah' },
    do: { ar: 'بعد طلوع الشمس تسير إلى عرفة. فإذا زالت الشمس سمعت الخطبة، وصلّيت الظهر والعصر جمعًا وقصرًا بأذان واحد وإقامتين. ثم تقف بعرفة مستقبل القبلة، تذكر الله وتدعوه حتى تغرب الشمس. وعرفة كلها موقف، والوقوف بها لا يتم الحج إلا به.', en: 'After sunrise you go to Arafah. When the sun passes its height you hear the sermon and pray Dhuhr and Asr together and shortened, with one call to prayer and two iqamas. Then you stand at Arafah facing the qibla, remembering Allah and asking Him, until the sun sets. All of Arafah is a place to stand, and Hajj is not complete without standing there.' },
    how: ['af_namira', 'af_khutba', 'af_wuquf', 'af_jam_h', 'af_mawqif', 'af_rukn_h', 'af_sunset_h', 'af_dua_h', 'af_fadl', 'af_fitr', 'af_fitr_h', 'af_time'],
  },
  {
    key: 'h_muzdalifa', kicker: 2, pose: 'ready',
    title: { ar: 'ليلة مزدلفة', en: 'The night at Muzdalifah' },
    do: { ar: 'إذا غربت الشمس دفعت إلى مزدلفة بسكينة. فإذا بلغتها صلّيت المغرب والعشاء جمعًا، والعشاء ركعتين، بأذان واحد وإقامتين، ثم تبيت بها، وتصلي الفجر أول وقته. ثم تقف عند المشعر الحرام تذكر الله وتدعوه حتى يُسفر جدًّا، وتدفع إلى منى قبل طلوع الشمس. وقد رخّص النبي ﷺ للضعفة أن يدفعوا بليل.', en: 'When the sun sets you move on to Muzdalifah calmly. There you pray Maghrib and Isha together, Isha as two rakahs, with one call to prayer and two iqamas, then spend the night, and pray Fajr at the start of its time. Then you stand at al-Mash‘ar al-Haram remembering Allah and asking Him until the light is full, and move on to Mina before sunrise. The Prophet ﷺ allowed the weak to leave at night.' },
    how: ['mz_sakina', 'mz_3034', 'mz_jam', 'mz_isha2', 'mz_fajr', 'mz_fajr_ex', 'mz_mashar', 'mz_mawqif', 'mz_weak', 'mz_weak_h', 'mz_mabit_h'],
  },
  {
    key: 'h_aqaba', kicker: 2, pose: 'ready',
    title: { ar: 'اليوم العاشر: رمي جمرة العقبة', en: 'The 10th: stoning Jamrat al-Aqabah' },
    do: { ar: 'يوم النحر تبدأ برمي جمرة العقبة وحدها بسبع حصيات صغار، واحدةً بعد واحدة، تكبّر مع كل حصاة، ولا تقف بعدها للدعاء. والرمي اتباعٌ للنبي ﷺ.', en: 'On the Day of Sacrifice you begin by stoning Jamrat al-Aqabah alone with seven small pebbles, one after another, saying Allahu akbar with each, and you do not stop after it to supplicate. The stoning is following the Prophet ﷺ.' },
    how: ['aq_jabir', 'aq_masud', 'aq_time', 'aq_size', 'aq_alone_h', 'aq_seven_h', 'aq_noqiyam_h', 'aq_tasi_h'],
  },
  {
    key: 'h_nahr', kicker: 2, pose: 'ready',
    title: { ar: 'النحر', en: 'The sacrifice' },
    do: { ar: 'ثم ينحر المتمتع والقارن هديه، ومنى كلها منحر، وتجزئ البدنة أو البقرة عن سبعة. ويأكل منه ويتصدّق، ولا يعطي الجزار منه أجرته. ومن لم يجد هديًا صام ثلاثة أيام في الحج وسبعة إذا رجع.', en: 'Then the one doing tamattu‘ or qiran sacrifices his animal; all of Mina is a place of sacrifice, and a camel or a cow suffices for seven. He eats from it and gives in charity, and does not pay the butcher from it. Whoever finds no animal fasts three days during Hajj and seven when he returns.' },
    how: ['nh_jabir', 'nh_mina', 'nh_seven', 'nh_butcher', 'nh_wujub_h', 'nh_eat_h', 'nh_nohady', 'ts_fast'],
  },
  {
    key: 'h_halq', kicker: 2, pose: 'ready',
    title: { ar: 'الحلق والتحلل الأول', en: 'Shaving and the first release' },
    do: { ar: 'ثم تحلق رأسك أو تقصّر، وتبدأ بالشقّ الأيمن. وبالرمي والحلق تحلّ التحلل الأول، فلك أن تتطيّب، ويبقى عليك اجتناب النساء حتى تطوف طواف الإفاضة.', en: 'Then you shave your head or shorten your hair, beginning with the right side. With the stoning and the shaving comes the first release: you may put on perfume, and you keep away from your spouse until you have made tawaf al-ifadah.' },
    how: ['hq_3052', 'hq_right_h', 'hl_rahm', 'hl_women', 'hq_tahallul', 'hq_tib_h', 'if_second_h'],
  },
  {
    key: 'h_ifada', kicker: 2, pose: 'ready',
    title: { ar: 'طواف الإفاضة والسعي', en: 'Tawaf al-ifadah and sa‘y' },
    do: { ar: 'ثم تنزل إلى مكة فتطوف طواف الإفاضة، ولا يتم الحج إلا به، ولا رمل فيه. ثم يسعى المتمتع بين الصفا والمروة لحجه، ويكفي القارنَ سعيُه الأول. وبه تحلّ من كل شيء.', en: 'Then you go down to Makkah and make tawaf al-ifadah; Hajj is not complete without it, and there is no brisk walking in it. Then the one doing tamattu‘ makes sa‘y between Safa and Marwa for his Hajj, while the one doing qiran is sufficed by his first sa‘y. With it everything becomes allowed to you.' },
    how: ['if_jabir', 'if_rukn_h', 'if_safiyya_h', 'if_early_h', 'if_noraml', 'if_mutamatti', 'if_qarin', 'if_hill', 'if_second_h'],
  },
  {
    key: 'h_order', kicker: 2, pose: 'ready',
    title: { ar: 'إن قدّمت أو أخّرت', en: 'If you do one before another' },
    do: { ar: 'أعمال يوم النحر بالترتيب: الرمي، ثم النحر، ثم الحلق، ثم الطواف. وإن قدّمت منها شيئًا على شيء فلا حرج عليك.', en: 'The acts of the Day of Sacrifice in order are: the stoning, then the sacrifice, then the shaving, then the tawaf. If you do one of them before another, there is no harm on you.' },
    how: ['or_haraj', 'or_order_h', 'or_any_h'],
  },
  {
    key: 'h_tashriq', kicker: 2, pose: 'ready',
    title: { ar: 'أيام التشريق', en: 'The days of Tashriq' },
    do: { ar: 'تبيت بمنى ليالي أيام التشريق، وترمي كل يوم بعد زوال الشمس الجمرات الثلاث: الصغرى ثم الوسطى ثم جمرة العقبة، كل واحدة بسبع حصيات تكبّر مع كل حصاة. وبعد الصغرى والوسطى تقف مستقبل القبلة وتدعو طويلًا رافعًا يديك. ولا تُصام هذه الأيام إلا لمن لم يجد الهدي، ويُكثر فيها ذكر الله. ولك أن تتعجّل فتنفر بعد يومين، أو تتأخّر إلى الثالث.', en: 'You spend the nights of the days of Tashriq at Mina, and each day after the sun passes its height you stone the three jamarat: the small, then the middle, then Jamrat al-Aqabah, each with seven pebbles, saying Allahu akbar with each. After the small and the middle you stand facing the qibla and supplicate at length with your hands raised. These days are not fasted, except by one who found no sacrificial animal, and Allah is remembered much in them. You may hurry and leave after two days, or stay on to the third.' },
    how: ['ts_mabit', 'ts_mabit_ex', 'ts_need_h', 'ts_zawal', 'ts_three', 'ts_dua_h', 'ts_eat', 'ts_fast', 'ts_dhikr_h', 'quran:2:203'],
  },
  {
    key: 'h_wada', kicker: 2, pose: 'ready',
    title: { ar: 'طواف الوداع', en: 'The farewell tawaf' },
    do: { ar: 'إذا أردت السفر من مكة جعلت آخر عهدك بالبيت طوافًا به، وهو طواف الوداع. وخُفّف عن الحائض فلا وداع عليها.', en: 'When you are about to leave Makkah, you make your last act at the House a tawaf around it: the farewell tawaf. A menstruating woman is excused from it.' },
    how: ['wd_3229', 'wd_last_h', 'wd_haid_h', 'wd_safiyya'],
  },
  {
    key: 'a_women', kicker: 3, pose: 'ready',
    title: { ar: 'للمرأة في حجها', en: 'For a woman in her Hajj' },
    do: { ar: 'تُحرم المرأة في ثيابها الساترة، ولا تنتقب ولا تلبس القفازين، وتخفض صوتها بالتلبية، ولا ترمل في الطواف ولا تسعى سعيًا شديدًا. وإن حاضت فعلت ما يفعل الحاج غير ألا تطوف بالبيت حتى تطهر، ولا وداع عليها. وتقصّر من شعرها ولا تحلق. وفي سفرها للحج بغير محرم أكثر من قول، تجده في الصندوق أدناه.', en: 'A woman enters ihram in her covering clothes, without a face cover or gloves; she keeps her voice low in the talbiya, and does not walk briskly in tawaf or run in sa‘y. If her period comes, she does all that the pilgrim does except tawaf of the House until she is pure, and owes no farewell tawaf. She shortens her hair and does not shave. On her travelling for Hajj without a mahram there is more than one view, in the box below.' },
    how: ['wm_niqab', 'wm_face_h', 'rd_women_h', 'ih_voice_h', 'tw_raml_h', 'sy_alam_h', 'wm_haid', 'wm_all_h', 'wm_qiran_h', 'wd_haid_h', 'hl_women'],
    boxes: { mahram: ['bx_mahram', 'bx_mahram_h', 'bx_mahram_ex'] },
  },
  {
    key: 'a_others', kicker: 3, pose: 'ready',
    title: { ar: 'الحج عن غيرك', en: 'Hajj on behalf of another' },
    do: { ar: 'يجوز أن تحج عن غيرك، كمن مات وعليه حج، بعد أن تكون قد حججت عن نفسك. والحجة الواحدة لا تكون إلا عن واحد، ولك أن تسمّيه في تلبيتك. ويصحّ حج الصغير، ولمن حجّ به أجر.', en: 'You may perform Hajj on behalf of another, such as one who died owing a Hajj, once you have performed Hajj for yourself. One Hajj is for one person only, and you may name him in your talbiya. A child’s Hajj is valid, and whoever takes him has a reward.' },
    how: ['ot_mother', 'ot_self', 'ot_self_h', 'ot_name_h', 'ot_child'],
    rulings: ['b_7378'],
  },
  {
    key: 'a_allowed', kicker: 3, pose: 'ready',
    title: { ar: 'ما لا حرج فيه وأنت محرم', en: 'What is fine while in ihram' },
    do: { ar: 'لا حرج أن تغتسل وتغسل رأسك، وأن تحتجم، وأن تداوي عينيك بما ليس فيه طيب، وأن تقتل الدواب المؤذية الخمس. ومن لبس أو تطيّب ناسيًا أو جاهلًا ثم أزاله فلا فدية عليه. ومن احتاج إلى حلق رأسه لأذى حلقه، وعليه فدية: صيام ثلاثة أيام، أو إطعام ستة مساكين، أو ذبح شاة.', en: 'There is no harm in bathing and washing your head, in cupping, in treating your eyes with what has no perfume, and in killing the five harmful creatures. Whoever wears clothes or perfume forgetting or not knowing, then removes it, owes no ransom. Whoever needs to shave his head because of an ailment shaves it and owes a ransom: fasting three days, feeding six poor people, or slaughtering a sheep.' },
    how: ['al_wash', 'al_wash_h', 'al_hijama', 'al_eye_h', 'al_five', 'al_forget_h', 'al_fidya', 'al_fidya_h'],
  },
  {
    key: 'a_ihsar', kicker: 3, pose: 'ready',
    title: { ar: 'إن حُبست عن إتمام نسكك', en: 'If you are held back from completing it' },
    do: { ar: 'إن خفت مرضًا يحبسك فلك أن تشترط عند إحرامك بهذه الكلمة، فإن حُبست حللت. ومن مُنع من البيت نحر هديه وحلق وحلّ، كما فعل النبي ﷺ عام الحديبية. وفي قضاء الحج عليه أكثر من قول.', en: 'If you fear an illness may hold you back, you may make a condition when you enter ihram with these words; if you are held back, you leave ihram. Whoever is prevented from reaching the House sacrifices his animal, shaves and leaves ihram, as the Prophet ﷺ did in the year of al-Hudaybiyah. On whether he must make up the Hajj there is more than one view.' },
    say: 'ix_shart',
    how: ['ix_hadith', 'ix_shart_h', 'ix_hudaybiya'],
    boxes: { ihsar: ['bx_ihsar', 'bx_ihsar_ex', 'bx_ihsar_h'] },
  },
]

// ---- read the rows ----
const ids = new Set(Object.values(X).map((x) => x[0]))
const rows = {}
for (const line of fs.readFileSync(path.join(PROCESSED, 'hadith.jsonl'), 'utf8').split('\n')) {
  const m = line.slice(0, 200).match(/"id": ?"(\d+)"/)
  if (!m || !ids.has(m[1])) continue
  const r = JSON.parse(line)
  if (r.lang === 'ar' || r.lang === 'en') rows[`${r.id}:${r.lang}`] = r
}
const fatwas = {}
for (const line of fs.readFileSync(path.join(PROCESSED, 'fatwas.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (r.site === 'binbaz.org.sa') fatwas[r.number] = r
}
const ayat = {}
for (const line of fs.readFileSync(path.join(PROCESSED, 'quran.jsonl'), 'utf8').split('\n')) {
  const m = line.match(/^\{"id": ?"(quran:\d+:\d+)"/)
  if (m && QURAN.includes(m[1])) ayat[m[1]] = JSON.parse(line)
}

const fieldOf = (row, field, idx) => {
  const v = row?.[field]
  return typeof idx === 'number' ? (Array.isArray(v) ? v[idx] : undefined) : v
}

const ex = {}
const used = new Set()
for (const [name, [id, field, from, to, o = {}]] of Object.entries(X)) {
  const ar = rows[`${id}:ar`]
  if (!ar) throw new Error(`${name}: no Arabic row ${id}`)
  if (!['sahih', 'hasan'].includes(ar.class)) throw new Error(`${name}: ${id} is ${ar.class}`)
  let idx = null
  if (field === 'hints') {
    const found = ar.hints.map((h, i) => (bare(h).includes(bare(o.hint)) ? i : -1)).filter((i) => i >= 0)
    if (found.length !== 1) throw new Error(`${name}: benefit «${o.hint}» found ${found.length} times in ${id}`)
    idx = found[0]
  }
  const text = fieldOf(ar, field, idx)
  let a
  if (field === 'hints' && from == null) a = { start: 0, end: cps(text).length }
  else {
    const sp = span(text, from, o.to === true ? null : to, o.nth ?? 0, `${name} ${id} ar`, o.to !== true && !to)
    if (o.to === true) sp.j = text.length
    a = toCp(text, sp)
  }
  const arPos = { start: a.start, end: a.end, field, ...(idx != null ? { idx } : {}), sha: sha16(cps(text).slice(a.start, a.end).join('')) }
  let enPos = null
  const en = rows[`${id}:en`]
  if (o.en) {
    if (!en) throw new Error(`${name}: no English row ${id}`)
    const t = fieldOf(en, field, null)
    if (o.en === W) enPos = { start: 0, end: cps(t).length, field, sha: sha16(t) }
    else {
      const e = span(t, o.en[0], o.en[1], 0, `${name} ${id} en`)
      const p = toCp(t, e)
      enPos = { start: p.start, end: p.end, field, sha: sha16(cps(t).slice(p.start, p.end).join('')) }
    }
  }
  ex[name] = { id, field, idx, en_field: field, en_idx: null, ar: arPos, en: enPos, topic: null, label: null, nofull: false, speaker: o.speaker ? SPEAKER[o.speaker] : null }
  used.add(id)
}

const slices = {}
for (const [name, [num, from, to]] of Object.entries(F)) {
  const r = fatwas[num]
  if (!r) throw new Error(`${name}: no fatwa ${num}`)
  const sp = span(r.answer, from, to, 0, `${name} binbaz ${num}`)
  const text = r.answer.slice(sp.i, sp.j)
  if (/[\uE000-\uF8FF]/.test(text)) throw new Error(`${name}: a private-use glyph in the slice`)
  const p = toCp(r.answer, sp)
  slices[name] = { src: 'binbaz', id: String(r.number), url: r.url, title: r.title, start: p.start, end: p.end, text, topic: null }
}

const quran = {}
for (const q of QURAN) {
  const A = ayat[q]
  if (!A) throw new Error(`${q}: not in quran.jsonl`)
  const sha = {}
  for (const f of ['text', 'text_en', 'muyassar']) if (typeof A[f] === 'string') sha[f] = sha16(A[f])
  quran[q] = { id: q, sura: A.sura, aya: A.aya, sura_name: A.sura_name, ref: A.ref, url: A.url, url_en: A.url_en, url_muyassar: `https://quran.ksu.edu.sa/tafseer/muyassar/sura${A.sura}-aya${A.aya}.html`, sha }
}

const item = (ref, where) => {
  if (ref.startsWith('quran:')) {
    if (!quran[ref]) throw new Error(`${where}: ${ref} is not in QURAN`)
    return { src: 'quran', id: ref, topic: null }
  }
  if (ex[ref]) return ex[ref]
  if (slices[ref]) return slices[ref]
  throw new Error(`${where}: no text named ${ref}`)
}

const hadith = {}
for (const id of [...used].sort((a, b) => Number(a) - Number(b))) {
  const out = { id, class: rows[`${id}:ar`].class }
  for (const l of ['ar', 'en']) {
    const r = rows[`${id}:${l}`]
    if (!r) continue
    const sha = {}
    for (const f of ['hadeeth', 'explanation', 'grade', 'attribution']) if (typeof r[f] === 'string') sha[f] = sha16(r[f])
    out[l] = { version: r.version, url: `https://hadeethenc.com/${l}/browse/hadith/${id}`, sha }
  }
  hadith[id] = out
}

const steps = STEPS.map((s, n) => {
  const where = `step ${s.key}`
  const say = s.say ? { kind: 'hadith', ...item(s.say, where) } : null
  return {
    n,
    key: s.key,
    pose: s.pose,
    title: s.title,
    kicker: s.kicker,
    do: s.do,
    how: s.how.map((r) => item(r, where)),
    say,
    notice: [],
    notes: [],
    rulings: (s.rulings ?? []).map((r) => item(r, where)),
    links: s.links ?? [],
    sunnah: [],
    pron: [],
    khilafs: Object.entries(s.boxes ?? {}).map(([k, refs]) => ({ topic: BOX[k], texts: refs.map((r) => item(r, where)) })),
  }
})

// every excerpt named is used by a step, and every row named is a row of a step
const usedNames = new Set(STEPS.flatMap((s) => [...s.how, ...(s.rulings ?? []), ...(s.say ? [s.say] : []), ...Object.values(s.boxes ?? {}).flat()]))
for (const k of [...Object.keys(X), ...Object.keys(F), ...QURAN]) if (!usedNames.has(k)) throw new Error(`${k}: named but not used by any step`)

const licenses = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/lessons/wudu-data.json'), 'utf8')).licenses
const data = {
  _generated: {
    by: 'scripts/lessons/hajj.mjs',
    from: 'data/processed/hadith.jsonl (HadeethEnc ar v1.7.0, en v1.25.0); data/processed/quran.jsonl (quran.ksu.edu.sa); data/processed/fatwas.jsonl (binbaz.org.sa)',
    addon: '0072-add160 §ب5',
  },
  steps,
  hadith,
  quran,
  licenses,
}
const json = JSON.stringify(data, null, 1) + '\n'
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''
  if (cur !== json) {
    console.error('web/src/lessons/hajj-data.json is not what scripts/lessons/hajj.mjs writes')
    process.exit(1)
  }
  console.log('hajj-data.json is up to date')
} else fs.writeFileSync(OUT, json)
if (process.argv.includes('--show')) {
  for (const [k, v] of Object.entries(ex)) {
    const t = cps(fieldOf(rows[`${v.id}:ar`], v.field, v.idx ?? undefined)).slice(v.ar.start, v.ar.end).join('')
    const e = v.en ? cps(fieldOf(rows[`${v.id}:en`], v.field, undefined)).slice(v.en.start, v.en.end).join('') : '-'
    console.log(`H ${k} ${v.id}.${v.field}${v.idx != null ? `[${v.idx}]` : ''} «${t}»\n   EN «${e.slice(0, 200)}${e.length > 200 ? '…' : ''}»`)
  }
  for (const [k, v] of Object.entries(slices)) console.log(`F ${k} ${v.id} «${v.text}»`)
}
console.log(`${steps.length} steps; ${Object.keys(ex).length} HadeethEnc excerpts from ${Object.keys(hadith).length} rows; ${Object.keys(slices).length} fatwa slices; ${QURAN.length} ayat; ${steps.reduce((n, s) => n + s.khilafs.length, 0)} boxes`)
