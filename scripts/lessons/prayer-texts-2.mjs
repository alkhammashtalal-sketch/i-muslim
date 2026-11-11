// Writes the texts of «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6): the rawatib, the witr, the night prayer and
// tarawih, duha, tahiyyat al-masjid, istikhara, Jumu'a, the two Eids, the funeral prayer, the eclipse prayer, istisqa',
// the traveller's prayer and the missed prayer → web/src/lessons/prayer/prayers-2-texts.json.
//   - HadeethEnc (source ب): positions in a row of data/processed/hadith.jsonl and the first 16 hex digits of the
//     SHA-256 of the slice, as scripts/lessons/prayer-texts.mjs writes them for batch 1; no hadith text is kept in the
//     app (CLAUDE.md §7, §3 rule 4). Each row named keeps its class (sahih or hasan only), version, link and the hashes
//     of the fields the page shows whole (text, grade, attribution), as scripts/lessons/build.mjs keeps them.
//   - Ibn Baz (binbaz.org.sa) and Ibn Uthaymeen (binothaimeen.net), source د: exact slices of the fatwa's answer as our
//     index holds it (data/processed/fatwas.jsonl, read from the sites by scripts/ingest), with its link and title.
// A slice is found by two anchors, its first and its last words, typed without diacritics and found in the stored text
// with its diacritics ignored (both sides); what is cut is always the stored text. An anchor not found, or found twice
// where it should be once, stops the script; so does a hadith that is not sahih or hasan, and a fatwa slice holding a
// private-use glyph. Offsets are in code points (../../web/src/lessons/texts.js cut).
//   node scripts/lessons/prayer-texts-2.mjs
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PROCESSED = path.join(ROOT, 'data/processed')
const cps = (s) => Array.from(s)
const sha16 = (t) => crypto.createHash('sha256').update(Buffer.from(t, 'utf8')).digest('hex').slice(0, 16)
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/

/** The text without its diacritics, and for each kept character its index in the text (UTF-16). */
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

/** Where phrase `from` … `to` is in `text` (diacritics ignored), the `nth` time `from` is there (0 = the first): the
 *  slice [i, j) in UTF-16, ending after the last letter of `to` and the marks on it. */
function span(text, from, to, nth = 0, where = '') {
  const L = loose(text)
  const f = bare(from)
  let k = -1
  for (let n = 0; n <= nth; n++) {
    k = L.s.indexOf(f, k + 1)
    if (k < 0) throw new Error(`${where}: «${from}» not there ${nth + 1} times`)
  }
  if (nth === 0 && L.s.indexOf(f, k + 1) >= 0 && !to) throw new Error(`${where}: «${from}» twice, give the nth`)
  const t = to ? bare(to) : f
  const e = to ? L.s.indexOf(t, k) : k
  if (e < 0) throw new Error(`${where}: «${to}» not after «${from}»`)
  const i = L.at[k]
  let j = L.at[e + t.length - 1] + 1
  while (j < text.length && MARK.test(text[j])) j++
  return { i, j }
}
const toCp = (text, { i, j }) => {
  const start = cps(text.slice(0, i)).length
  return { start, end: start + cps(text.slice(i, j)).length }
}

// ---- HadeethEnc: the excerpts, by their names (the template's refs) ----
// [id, field, from, to, opts]: field 'hadeeth', 'explanation' or 'hints' (opts.idx: the benefit's index);
// opts.en: 'whole' (the English row's text whole, as HadeethEnc publishes it), [from, to] in the English row's same
// field (opts.eidx for a benefit), or null; opts.nth; opts.speaker: whose words, where they are not the Prophet's ﷺ
// (the speaker rule); opts.label: the part's label key when not the field's own.
const W = 'whole'
const H = {
  // --- the regular sunnahs ---
  rw_twelve: ['65715', 'hadeeth', 'ما من عبد مسلم يصلي لله كل يوم', 'أو إلا بني له بيت في الجنة', { en: null }],
  rw_list: ['65715', 'explanation', 'والرواتب ركعتان قبل الفجر', 'وركعتان بعد العشاء.', { en: null }],
  rw_four: ['11249', 'hadeeth', 'أن النبي صلى الله عليه وسلم كان لا يدع', 'وركعتين قبل الغداة', { en: W }],
  rw_ten: ['3062', 'hadeeth', 'حفظت من النبي', 'وركعتين قبل صلاة الصبح', { en: ['I memorized from the Prophet', 'two Rak‘ahs before the Fajr prayer'] }],
  rw_twos: ['11260', 'hadeeth', 'صلاة الليل والنهار مثنى مثنى', null, { en: W }],
  rw_fajr_most: ['3440', 'hadeeth', 'لم يكن النبي صلى الله عليه وسلم على شيء من النوافل', 'على ركعتي الفجر', { en: W }],
  rw_fajr_light: ['11257', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم إذا سكت المؤذن', 'بعد أن يستبين الفجر', { en: W }],
  rw_fajr_read: ['11256', 'hadeeth', 'أن رسول الله صلى الله عليه وسلم قرأ في ركعتي الفجر', null, { en: W, to: true }],
  rw_home: ['11292', 'hadeeth', 'فصلوا أيها الناس في بيوتكم', 'إلا الصلاة المكتوبة', { en: ['O people, pray at your homes', 'except the obligatory prayer'] }],
  rw_home2: ['65716', 'hadeeth', 'إذا قضى أحدكم الصلاة في مسجده', 'من صلاته خيرا', { en: null }],
  // --- the witr ---
  wt_sunna: ['11263', 'hadeeth', 'الوتر ليس بحتم', 'سنها رسول الله صلى الله عليه وسلم', { en: W }],
  wt_time: ['11266', 'hadeeth', 'إن الله عز وجل زادكم صلاة', 'الوتر الوتر', { en: ["Indeed, Allah, the Almighty, has added a prayer for you", "(it is) the Witr, (it is) the Witr."], nth: 0 }],
  wt_last: ['11259', 'hadeeth', 'مثنى مثنى، فإذا خشي الصبح', 'اجعلوا آخر صلاتكم وترا', { en: ['Two by two', 'Make the last of your prayers at night Witr'] }],
  wt_count: ['11262', 'hadeeth', 'الوتر حق', 'ومن شاء أوتر بواحدة', { en: W }],
  wt_night: ['5218', 'hadeeth', 'من كل الليل أوتر رسول الله', 'وانتهى وتره إلى السحر', { en: W }],
  wt_late: ['11278', 'hadeeth', 'من خاف أن لا يقوم من آخر الليل', 'وذلك أفضل', { en: W }],
  wt_missed: ['4829', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم إذا فاتته الصلاة', 'ثنتي عشرة ركعة', { en: W }],
  // --- the night prayer and tarawih ---
  qy_best: ['11261', 'hadeeth', 'وأفضل الصلاة', 'صلاة الليل', { en: W }],
  qy_eleven: ['11268', 'hadeeth', 'ما كان رسول الله صلى الله عليه وسلم يزيد في رمضان', 'ثم يصلي ثلاثا', { en: ['Neither in Ramadan', 'then he would pray three'] }],
  qy_open: ['65723', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم إذا قام من الليل', 'بركعتين خفيفتين', { en: null }],
  qy_ramadan: ['65512', 'hadeeth', 'من قام رمضان إيمانا واحتسابا', 'غفر له ما تقدم من ذنبه', { en: null }],
  qy_jamaa: ['65513', 'hadeeth', 'خرج ذات ليلة من جوف الليل', 'فتعجزوا عنها', { en: null }],
  qy_eight: ['11264', 'hadeeth', 'صلى بنا رسول الله صلى الله عليه وسلم في رمضان', 'ثمان ركعات والوتر', { en: ['led us in prayer during the month of Ramadan', 'eight Rak‘ahs as well as the Witr'] }],
  // --- duha ---
  dh_wasiyya: ['4538', 'hadeeth', 'أوصاني خليلي', null, { en: W, to: true }],
  dh_four: ['11280', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم يصلي الضحى أربعا', 'ويزيد ما شاء الله', { en: W }],
  dh_time: ['11283', 'hadeeth', 'صلاة الأوابين حين ترمض الفصال', null, { en: W }],
  dh_hint_time: ['4538', 'hints', 'وقت صلاة الضحى', null, { to: true, en: null, hint: 'وقت صلاة الضحى' }],
  // --- tahiyyat al-masjid ---
  th_two: ['65091', 'hadeeth', 'إذا دخل أحدكم المسجد', 'قبل أن يجلس', { en: W }],
  th_khutba: ['5205', 'hadeeth', 'جاء رجل والنبي صلى الله عليه وسلم يخطب', 'فاركع ركعتين', { en: W }],
  // --- istikhara ---
  is_when: ['3293', 'hadeeth', 'إذا هم أحدكم بالأمر', 'ثم ليقل', { en: ['When one of you intends to do something', 'and then say'] }],
  is_dua: ['3293', 'hadeeth', 'اللهم إني أستخيرك بعلمك', 'ثم أرضني', { en: ['(O Allah, I consult You for Your knowledge', 'and make me content)'] }],
  is_name: ['3293', 'hadeeth', 'ويسمي حاجته', null, { en: ['And let him name his need', null] }],
  // --- Jumu'a ---
  jm_due: ['65769', 'hadeeth', 'الجمعة حق واجب على كل مسلم في جماعة', 'أو مريض', { en: null }],
  jm_time: ['65757', 'hadeeth', 'أن النبي صلى الله عليه وسلم كان يصلي الجمعة حين تميل الشمس', null, { en: null }],
  jm_ghusl: ['10036', 'hadeeth', 'الغسل يوم الجمعة واجب على كل محتلم', 'وأن يمس طيبا إن وجد', { en: W }],
  jm_early: ['5393', 'hadeeth', 'من اغتسل يوم الجمعة غسل الجنابة ثم راح', 'فكأنما قرب بدنة', { en: ['Whoever takes a bath on Friday', 'offers a camel as a sacrifice'] }],
  jm_listen: ['5433', 'hadeeth', 'من توضأ فأحسن الوضوء ثم أتى الجمعة', 'وزيادة ثلاثة أيام', { en: W }],
  jm_quiet: ['3107', 'hadeeth', 'إذا قلت لصاحبك', 'فقد لغوت', { en: W }],
  jm_two: ['5399', 'hadeeth', 'كان النبي صلى الله عليه وسلم يخطب خطبتين يقعد بينهما', null, { en: ['The Prophet', 'between which he used to sit']  }],
  jm_order: ['65761', 'hadeeth', 'من اغتسل ثم أتى الجمعة', 'ثم يصلي معه', { en: null }],
  jm_enter: ['65762', 'hadeeth', 'إذا جاء أحدكم والإمام يخطب', 'فليصل ركعتين', { en: null }],
  jm_read: ['65763', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم يقرأ في العيدين وفي الجمعة', 'وهل أتاك حديث الغاشية', { en: null }],
  jm_jahr: ['65763', 'hints', 'جواز تكرار بعض السور في الصلوات الجهرية', null, { to: true, en: null, hint: 'جواز تكرار بعض السور' }],
  jm_after4: ['65764', 'hadeeth', 'إذا صليتم بعد الجمعة فصلوا أربعا', 'وركعتين إذا رجعت', { en: null }],
  jm_after2: ['3062', 'hadeeth', 'وفي لفظ: أن النبي', 'يصلي بعد الجمعة ركعتين', { en: ['Another wording reads', 'two Rak‘ahs after the Friday prayer'] }],
  // --- the two Eids ---
  ed_before: ['5322', 'hadeeth', 'كان النبي صلى الله عليه وسلم وأبو بكر وعمر يصلون العيدين قبل الخطبة', null, { en: W }],
  ed_none: ['65771', 'hadeeth', 'أن النبي صلى الله عليه وسلم صلى يوم الفطر ركعتين', 'لم يصل قبلها ولا بعدها', { en: null }],
  ed_fitr: ['65481', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم لا يغدو يوم الفطر', 'ويأكلهن وترا', { en: null }],
  ed_adha: ['65482', 'hadeeth', 'كان النبي صلى الله عليه وسلم لا يخرج يوم الفطر', 'حتى يصلي', { en: null }],
  ed_women: ['7200', 'hadeeth', 'أمرنا رسول الله صلى الله عليه وسلم أن نخرج في العيدين', 'مصلى المسلمين', { en: ['The Messenger of Allah', 'praying area of the Muslims'] }],
  ed_jahr: ['65480', 'explanation', 'وفيه دليل على سنية الجهر بالقراءة', 'في صلاتي العيد.', { en: null }],
  ed_read: ['65480', 'hadeeth', 'كان يقرأ فيهما ب', 'اقتربت الساعة وانشق القمر)', { en: null }],
  ed_follow: ['6075', 'hadeeth', 'إنما جعل الإمام ليؤتم به', 'فقولوا: ربنا لك الحمد', { en: ['Verily, the Imām is appointed in order to be followed', "you should say: 'Our Lord, all praise is due to You.'"] }],
  // --- the funeral prayer ---
  jz_reward: ['5397', 'hadeeth', 'من شهد الجنازة حتى يصلى عليها فله قيراط', 'مثل الجبلين العظيمين', { en: ['Whoever attends a funeral', 'Like two huge mountains.'] }],
  jz_kifaya: ['65560', 'hints', 'الصلاة على الجنازة فرض كفاية', null, { to: true, en: null, hint: 'الصلاة على الجنازة فرض كفاية' }],
  jz_stand: ['65561', 'hadeeth', 'فقام حيال رأسه', 'وقام من المرأة مقامك من المرأة؟ قال: نعم', { en: null, speaker: 'abu_ghalib' }],
  jz_four: ['5396', 'hadeeth', 'نعى النبي صلى الله عليه وسلم النجاشي', 'وكبر أربعا', { en: W }],
  jz_fatiha: ['65559', 'hadeeth', 'صليت خلف ابن عباس رضي الله عنهما على جنازة', 'ليعلموا أنها سنة', { en: null, speaker: 'talha' }],
  jz_order1: ['8872', 'explanation', 'أنه يكبر للدخول في الصلاة، ثم يقرأ الفاتحة', null, { to: 'ثم يقرأ الفاتحة', en: null }],
  jz_order2: ['8872', 'explanation', 'ثم يكبر التكبيرة الثانية', 'ثم يصلي على النبي صلى الله عليه وسلم', { en: null }],
  jz_order3: ['8872', 'explanation', 'ثم يكبر التكبيرة الثالثة', 'ثم يدعو للميت', { en: null }],
  jz_dua: ['65560', 'hadeeth', 'اللهم اغفر له وارحمه', 'أو من عذاب النار-', { en: null }],
  jz_dua2: ['5021', 'hadeeth', 'اللهم اغفر لحينا وميتنا', 'ولا تفتنا بعده', { en: ['O Allah, forgive those of us who are living', 'subject us not to temptation after his death.'] }],
  jz_after4: ['8872', 'hadeeth', 'أنه كبر على جنازة ابنة له أربع تكبيرات', 'كان رسول الله صلى الله عليه وسلم يصنع هكذا', { en: ['while offering the funeral prayer', 'The Messenger of Allah used to do so."'], speaker: 'ibn_abi_awfa', enNth: 0 }],
  jz_salam: ['8872', 'hints', 'مشروعية التسليم من صلاة الجنازة', null, { to: true, en: null, hint: 'مشروعية التسليم' }],
  jz_five: ['65556', 'hadeeth', 'كان زيد -أي ابن أرقم- يكبر على جنائزنا أربعا', 'كان رسول الله صلى الله عليه وسلم يكبرها', { en: null, speaker: 'ibn_abi_layla' }],
  jz_five_hint: ['65556', 'hints', 'جواز التكبير خمسا في الجنازة', null, { to: true, en: null, hint: 'جواز التكبير خمسا' }],
  jz_four_hint: ['65556', 'hints', 'الأصل في عدد التكبيرات أنها أربع', null, { to: true, en: null, hint: 'الأصل في عدد التكبيرات' }],
  // --- the eclipse prayer ---
  ks_signs: ['3101', 'hadeeth', 'إن الشمس والقمر آيتان من آيات الله', 'حتى ينكشف ما بكم', { en: W }],
  ks_dhikr: ['3102', 'hadeeth', 'فإذا رأيتم منها شيئا فافزعوا', 'واستغفاره', { en: ['So when you see any such thing', 'beg pardon from Him."'] }],
  ks_call: ['5214', 'hadeeth', 'أن الشمس خسفت على عهد رسول الله صلى الله عليه وسلم فبعث مناديا', 'وأربع سجدات', { en: W }],
  ks_form: ['5215', 'hadeeth', 'فأطال القيام، ثم ركع، فأطال الركوع', 'ثم فعل في الركعة الأخرى مثل ما فعل في الركعة الأولى', { en: ['He stood for a long time', 'He did the same in the second Rak‘ah'] }],
  ks_read2: ['5215', 'hadeeth', 'ثم قام، فأطال القيام -وهو دون القيام الأول-', null, { en: ['He stood again for a long time', 'shorter than the first time.'], to: 'وهو دون القيام الأول-' }],
  ks_khutba: ['5215', 'hadeeth', 'ثم انصرف، وقد تجلت الشمس، فخطب الناس', 'وأثنى عليه', { en: ['and then finished the prayer', 'after praising and glorifying Allah'] }],
  // --- istisqa' ---
  sq_how: ['5274', 'hadeeth', 'خرج النبي صلى الله عليه وسلم يستسقي', 'جهر فيهما بالقراءة', { en: W }],
  sq_hands: ['65488', 'hadeeth', 'كان النبي صلى الله عليه وسلم لا يرفع يديه في شيء من دعائه إلا في الاستسقاء', 'حتى يرى بياض إبطيه', { en: null }],
  sq_dua: ['65873', 'hadeeth', 'اللهم اسقنا غيثا مغيثا', 'عاجلا غير آجل', { en: null }],
  sq_dua2: ['65490', 'hadeeth', 'اللهم اسق عبادك وبهائمك', 'وأحي بلدك الميت', { en: null }],
  // --- the traveller ---
  sf_two: ['5207', 'hadeeth', 'صحبت رسول الله صلى الله عليه وسلم فكان لا يزيد في السفر على ركعتين', 'كذلك', { en: W }],
  sf_kept: ['65532', 'hadeeth', 'فرض الله الصلاة حين فرضها ركعتين ركعتين', 'وزيد في صلاة الحضر', { en: null }],
  sf_sadaqa: ['65536', 'hadeeth', 'صدقة تصدق الله بها عليكم', 'فاقبلوا صدقته', { en: null }],
  sf_maghrib: ['10623', 'hadeeth', 'جمع رسول الله صلى الله عليه وسلم بين المغرب والعشاء بجمع', 'بإقامة واحدة', { en: W }],
  sf_start: ['65533', 'hadeeth', 'أن رسول الله صلى الله عليه وسلم صلى الظهر بالمدينة أربعا', null, { to: true, en: null }],
  sf_back: ['65537', 'hadeeth', 'خرجنا مع النبي صلى الله عليه وسلم من المدينة إلى مكة', 'أقمنا بها عشرا', { en: null }],
  sf_19: ['65538', 'hadeeth', 'أقام النبي صلى الله عليه وسلم تسعة عشر يقصر', 'وإن زدنا أتممنا', { en: null, speaker: 'ibn_abbas' }],
  sf_jam: ['5323', 'hadeeth', 'كان رسول الله صلى الله عليه وسلم يجمع في السفر', 'ويجمع بين المغرب والعشاء', { en: W }],
  sf_tabuk: ['65541', 'hadeeth', 'خرجنا مع رسول الله صلى الله عليه وسلم في غزوة تبوك', 'والمغرب والعشاء جميعا', { en: null }],
  sf_madina: ['65542', 'hadeeth', 'صلى رسول الله صلى الله عليه وسلم الظهر والعصر جميعا بالمدينة', 'في غير خوف ولا سفر', { en: null }],
  // --- the missed prayer ---
  qd_remember: ['65088', 'hadeeth', 'من نسي صلاة فليصل إذا ذكرها', 'لا كفارة لها إلا ذلك', { en: W }],
  qd_order: ['3450', 'hadeeth', 'فقمنا إلى بطحان', 'ثم صلى بعدها المغرب', { en: ['So we went to But-hān', 'then followed it with the Maghrib prayer.'] }],
}

// whose words an excerpt is, where they are not the Prophet's ﷺ (the speaker rule of tools/check_qala.py)
const SPEAKER = {
  ibn_abbas: { ar: 'من كلام ابن عباس رضي الله عنهما', en: 'The words of Ibn ‘Abbās (may Allah be pleased with him and his father)' },
  abu_ghalib: { ar: 'من رواية أبي غالب عن أنس رضي الله عنه', en: 'As Abu Ghālib reports Anas (may Allah be pleased with him)' },
  talha: { ar: 'من كلام طلحة بن عبد الله بن عوف', en: 'The words of Talhah ibn ‘Abdullah ibn ‘Awf' },
  ibn_abi_awfa: { ar: 'من كلام عبد الله بن أبي أوفى رضي الله عنهما', en: 'The words of ‘Abdullah ibn Abi Awfa (may Allah be pleased with him)' },
  ibn_abi_layla: { ar: 'من كلام عبد الرحمن بن أبي ليلى، عن زيد بن أرقم رضي الله عنه', en: 'The words of ‘Abdur-Rahmān ibn Abi Layla, of Zayd ibn Arqam (may Allah be pleased with him)' },
}

// ---- Ibn Baz and Ibn Uthaymeen: [site, number or lesson id, from, to] ----
const F = {
  // the regular sunnahs
  b_1432_dhuhr: ['binbaz', '1432', 'أما الظهر فالرواتب في الظهر ست', 'وثنتين بعدها'],
  b_1431_istiftah: ['binbaz', '1431', 'مستحب الدعاء، مستحب في السنن، والفرائض', null],
  // the witr
  b_2622_sunna: ['binbaz', '2622', 'الوتر سنة مؤكدة في الحضر، والسفر', 'هو نافلة، تطوع، ليس بواجب'],
  b_5273_qunut: ['binbaz', '5273', 'ليس من اللوازم القنوت، مستحب القنوت', 'فهو مستحب وليس بفرض'],
  b_5894_qunut: ['binbaz', '5894', 'لا حرج في ذلك، دعاء القنوت سنة', 'فإذا قرأت في كل ليلة فلا بأس'],
  b_3304_hands: ['binbaz', '3304', 'أما القنوت؛ مشروع، رفع اليدين في القنوت مشروع', 'والقنوت في الوتر مثله، مثل القنوت في النوازل'],
  u_742542fd_place: ['binothaimeen', '742542fd', 'القنوت يجوز قبل الركوع وبعده', null],
  b_1643_missed: ['binbaz', '1643', 'وإذا فاته الوتر؛ يسن له أن يصلي في الضحى ما يقابل ذلك', 'لكن يشفع صلاته، ولا يوتر'],
  u_863d39ba_missed: ['binothaimeen', '863d39ba', 'إذا نام عن الوتر، فإنه يقضيه شفعا', 'وإن كانت عادته أن يصلي خمسا يصلي ستا'],
  // the night prayer and tarawih
  b_7225_tarawih: ['binbaz', '7225', 'لا ريب أن صلاة التراويح قربة وعبادة عظيمة ومشروعة', null],
  b_7225_jamaa: ['binbaz', '7225', 'فدل ذلك على شرعية القيام جماعة في رمضان', 'وسنة خلفائه بعده عمر الفاروق ومن بعده'],
  // tahiyyat al-masjid
  b_2772_views: ['binbaz', '2772', 'لا بأس أن تؤدى في وقت النهي، وهو أفضل، وقد اختلف العلماء في ذلك', null],
  b_2772_jumhur: ['binbaz', '2772', 'ذهب جمهور أهل العلم إلى منع الصلاة في هذين الوقت ولو تحية المسجد', null],
  b_2772_sawab: ['binbaz', '2772', 'وذهب آخرون إلى جواز تحية المسجد، وذوات الأسباب', 'بل يستحب؛ لأنها غير داخلة في النهي'],
  b_2772_wide: ['binbaz', '2772', 'من جلس في وقت النهي ولو لم يصل التحية؛ فلا بأس', 'ومن صلى التحية؛ فهو أفضل'],
  // istikhara
  b_1327_sunna: ['binbaz', '1327', 'سنة، الاستخارة سنة', null],
  // Jumu'a
  b_3805_ghusl: ['binbaz', '3805', 'الغسل يوم الجمعة سنة مؤكدة', null],
  u_ca9aa7e7_ghusl: ['binothaimeen', 'ca9aa7e7', 'هذا أمر واضح أنه واجب', null],
  u_2db5c30b_views: ['binothaimeen', '2db5c30b', 'فمن العلماء من قال: إنه يصلي أربعا سواء في بيته أو في المسجد', 'وإن صلى في المسجد صلى أربعا تأسيا بقوله'],
  u_2db5c30b_own: ['binothaimeen', '2db5c30b', 'والذي يرجح عندي أنه يصلي أربعا سواء في بيته أم في المسجد', null],
  // the two Eids
  u_e96e1736_views: ['binothaimeen', 'e96e1736', 'صلاة العيد فيها أقوال ثلاثة للعلماء', null],
  u_e96e1736_sunna: ['binothaimeen', 'e96e1736', 'أنها سنة', null],
  u_e96e1736_kifaya: ['binothaimeen', 'e96e1736', 'ومنهم من قال: إنها فرض كفاية', null],
  u_e96e1736_ayn: ['binothaimeen', 'e96e1736', 'وهذا القول أقرب الأقوال', 'أنها فرض عين'],
  u_8ab7bc7a_two: ['binothaimeen', '8ab7bc7a', 'إذا دخلت مصلى العيد، فلا تجلس حتى تصلي ركعتين', null],
  u_8ab7bc7a_views: ['binothaimeen', '8ab7bc7a', 'وهناك من العلماء من يقول: صل ركعتين، وهناك من يقول: لا تصل', 'لكن نرى أنه يصلي'],
  u_8e258391_takbir: ['binothaimeen', '8e258391', 'التكبير في عشر ذي الحجة كلها', 'ويجهرون بذلك هذا هو السنة'],
  // the funeral prayer
  b_1159_no: ['binbaz', '1159', 'فذكر العلماء أنه لا يستفتح فيها يبدأ بالتعوذ، والبسملة، ويقرأ الفاتحة', null],
  b_1159_views: ['binbaz', '1159', 'وبعض أهل العلم يرى فيها استفتاح', 'ليست ذات ركوع، ولا سجود'],
  b_1159_noruku: ['binbaz', '1159', 'لأنها صلاة مخففة، ليست ذات ركوع، ولا سجود', null],
  // the eclipse prayer
  b_5211_sunna: ['binbaz', '5211', 'صلاة الكسوف سنة مؤكدة', null],
  b_5213_form: ['binbaz', '5213', 'وأصح ما ورد في ذلك في صفتها', 'وتكون القراءة الأولى أطول من الثانية، والركوع الأول أطول من الركوع الثاني'],
  b_5213_after: ['binbaz', '5213', 'ثم بعد الصلاة يشرع للإمام إذا كان لديه علم أن يعظ الناس ويذكرهم', null],
  u_4e3504ab_third: ['binothaimeen', '4e3504ab', 'ولكن يجوز أن يزيد ركوعا ثالثا لكل ركعة', 'لكن الأفضل ما جاءت به السنة'],
  // istisqa'
  b_5237_rida: ['binbaz', '5237', 'الظاهر من الأحاديث الواردة عن النبي', 'عندما يحول الإمام رداءه'],
  u_ffcfe9e0_when: ['binothaimeen', 'ffcfe9e0', 'أما صلاة الاستسقاء فإنها تشرع إذا تأخر المطر وتضرر الناس بذلك', null],
  u_ffcfe9e0_humble: ['binothaimeen', 'ffcfe9e0', 'وينبغي أن يخرج بخشوع وخضوع وتضرع', 'فإن ذلك أقرب إلى الإجابة'],
  // the traveller
  b_3136_stay: ['binbaz', '3136', 'وهكذا إذا قام أربعة أيام أو أكثر', 'وجب عليه أن يتم أربعا'],
  u_bf5f3ae2_home: ['binothaimeen', 'bf5f3ae2', 'ولكم أيضا أن تترخصوا برخص السفر الأخرى كالقصر، والجمع', 'لأن السفر لا ينقطع إلا بوصولكم إلى وطنكم'],
  u_d252dab2_khilaf: ['binothaimeen', 'd252dab2', 'المسألة هذه فيها خلاف', 'هل السفر مقدر بالمسافة، أو بالزمن، أو بالعرف'],
  u_d252dab2_jumhur: ['binothaimeen', 'd252dab2', 'وجمهور العلماء: على أنه مقدر بالمسافة', 'فما بلغ نحو واحد وثمانين كيلو فهو سفر'],
  u_d252dab2_urf: ['binothaimeen', 'd252dab2', 'وأنا أقول لكم: إن الصواب مع من يقول: إن العبرة بالعرف', null],
  b_1080_jam: ['binbaz', '1080', 'يجوز إذا وجد السبب، والمطر يشق على الناس', 'وبين المغرب والعشاء'],
  b_1080_some: ['binbaz', '1080', 'وقال بعض أهل العلم: يجوز المغرب والعشاء فقط', 'ولكن ليس هذا بجيد'],
  b_1080_kinds: ['binbaz', '1080', 'جمع تقديم، وجمع تأخير', null],
  u_47361488_haraj: ['binothaimeen', '47361488', 'فيؤخذ من هذا الحديث أن الجمع إذا كان في تركه مشقة، وحرج فإنه يكون جائزا', null],
  // the missed prayer
  b_2774_now: ['binbaz', '2774', 'إذا نام الإنسان عن صلاة، ثم استيقظ؛ فإنه يصليها حال استيقاظه مع سنتها', null],
  b_3903_as: ['binbaz', '3903', 'إن كانت جهرية قضاها جهرا', 'يقضيها كما يؤديها في وقتها'],
  u_c5b1107c_all: ['binothaimeen', 'c5b1107c', 'يصليها جميعا في آن واحد', 'قضاها قبل المغرب'],
  b_3904_amd: ['binbaz', '3904', 'لا يلزمه القضاء إذا تركها عمدا في أصح قولي العلماء', null],
  u_e3172d70_amd: ['binothaimeen', 'e3172d70', 'ليس عليه قضاء للصلوات الفائتة بعد بلوغه', 'ومن صلاة النافلة'],
}

// ---- read the rows ----
const want = new Set(Object.values(H).map((x) => x[0]))
const rows = {}
for (const line of fs.readFileSync(path.join(PROCESSED, 'hadith.jsonl'), 'utf8').split('\n')) {
  const m = line.slice(0, 200).match(/"id": ?"(\d+)"/)
  if (!m || !want.has(m[1])) continue
  const r = JSON.parse(line)
  if (r.lang === 'ar' || r.lang === 'en') rows[`${r.id}:${r.lang}`] = r
}
const fatwas = {}
for (const line of fs.readFileSync(path.join(PROCESSED, 'fatwas.jsonl'), 'utf8').split('\n')) {
  if (!line.trim()) continue
  const r = JSON.parse(line)
  if (r.site === 'binbaz.org.sa') fatwas[`binbaz:${r.number}`] = r
  else fatwas[`binothaimeen:${r.id.split(':').pop().slice(0, 8)}`] = r
}

const fieldOf = (row, field, idx) => {
  const v = row?.[field]
  return typeof idx === 'number' ? (Array.isArray(v) ? v[idx] : undefined) : v
}

const hadith = {}
const used = new Map()
for (const [name, [id, field, from, to, o = {}]] of Object.entries(H)) {
  const ar = rows[`${id}:ar`]
  if (!ar) throw new Error(`${name}: no Arabic row ${id}`)
  if (!['sahih', 'hasan'].includes(ar.class)) throw new Error(`${name}: ${id} is ${ar.class}`)
  let idx = null
  if (field === 'hints') {
    idx = ar.hints.findIndex((h) => bare(h).includes(bare(o.hint)))
    if (idx < 0) throw new Error(`${name}: no benefit «${o.hint}» in ${id}`)
  }
  const text = fieldOf(ar, field, idx)
  const toA = o.to === true ? null : typeof o.to === 'string' ? o.to : to
  const sp = span(text, from, toA, o.nth ?? 0, `${name} ${id} ar`)
  // «to: true»: the slice runs to the end of the field
  if (o.to === true) sp.j = text.length
  const a = toCp(text, sp)
  const arPos = { start: a.start, end: a.end, field, ...(idx != null ? { idx } : {}), sha: sha16(cps(text).slice(a.start, a.end).join('')) }
  let enPos = null
  const en = rows[`${id}:en`]
  if (o.en && en) {
    const t = fieldOf(en, field, null)
    if (o.en === 'whole') enPos = { start: 0, end: cps(t).length, field, sha: sha16(t) }
    else {
      const e = span(t, o.en[0], o.en[1] ?? null, o.enNth ?? 0, `${name} ${id} en`)
      if (o.en[1] == null) e.j = t.length
      const p = toCp(t, e)
      enPos = { start: p.start, end: p.end, field, sha: sha16(cps(t).slice(p.start, p.end).join('')) }
    }
  }
  hadith[name] = {
    id,
    field,
    idx,
    en_field: field,
    en_idx: null,
    ar: arPos,
    en: enPos,
    topic: null,
    label: null,
    speaker: o.speaker ? SPEAKER[o.speaker] : null,
  }
  used.set(id, true)
}

// the rows: class, version, link and the hashes of the fields shown whole
const hrows = {}
for (const id of [...used.keys()].sort((a, b) => Number(a) - Number(b))) {
  const out = { id, class: rows[`${id}:ar`].class }
  for (const l of ['ar', 'en']) {
    const r = rows[`${id}:${l}`]
    if (!r) continue
    const sha = {}
    for (const f of ['hadeeth', 'grade', 'attribution']) if (typeof r[f] === 'string') sha[f] = sha16(r[f])
    out[l] = { version: r.version, url: `https://hadeethenc.com/${l}/browse/hadith/${id}`, sha }
  }
  hrows[id] = out
}

const PUA = /[-]/
const bb = {}
for (const [name, [site, key, from, to]] of Object.entries(F)) {
  const r = fatwas[`${site}:${key}`]
  if (!r) throw new Error(`${name}: no fatwa ${site} ${key}`)
  const sp = span(r.answer, from, to, 0, `${name} ${site} ${key}`)
  const text = r.answer.slice(sp.i, sp.j)
  if (PUA.test(text)) throw new Error(`${name}: a private-use glyph in the slice`)
  const p = toCp(r.answer, sp)
  const id = site === 'binbaz' ? String(r.number) : r.id.split(':').pop()
  bb[name] = {
    src: site,
    id,
    url: r.url,
    title: r.title,
    ...(site === 'binothaimeen' ? { series: r.series } : {}),
    start: p.start,
    end: p.end,
    text,
    topic: null,
  }
}

const out = {
  _generated: {
    by: 'scripts/lessons/prayer-texts-2.mjs',
    from: 'data/processed/hadith.jsonl (HadeethEnc ar v1.7.0, en v1.25.0); data/processed/fatwas.jsonl (binbaz.org.sa, binothaimeen.net)',
    addon: '0072-add160 §ب6',
  },
  hadith,
  rows: hrows,
  bb,
}
fs.writeFileSync(path.join(ROOT, 'web/src/lessons/prayer/prayers-2-texts.json'), JSON.stringify(out, null, 1) + '\n')
if (process.argv.includes('--show')) {
  for (const [k, v] of Object.entries(hadith)) {
    const t = cps(fieldOf(rows[`${v.id}:ar`], v.field, v.idx ?? undefined)).slice(v.ar.start, v.ar.end).join('')
    const e = v.en ? cps(fieldOf(rows[`${v.id}:en`], v.field, undefined)).slice(v.en.start, v.en.end).join('') : '-'
    console.log(`H ${k} ${v.id}.${v.field}${v.idx != null ? `[${v.idx}]` : ''} «${t}»\n   EN «${e.slice(0, 160)}${e.length > 160 ? '…' : ''}»`)
  }
  for (const [k, v] of Object.entries(bb)) console.log(`F ${k} ${v.src} ${v.id} «${v.text}»`)
}
console.log(`${Object.keys(hadith).length} HadeethEnc excerpts from ${Object.keys(hrows).length} rows; ${Object.keys(bb).length} fatwa slices`)
