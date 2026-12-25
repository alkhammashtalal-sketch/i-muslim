// «علّمني الصلاة», batch 2 (add-on 0072-add160 §ب6): the rawatib, the witr, the night prayer and tarawih, duha,
// tahiyyat al-masjid, istikhara, Jumu'a, the two Eids, the funeral prayer, the eclipse prayer, istisqa', the
// traveller's prayer and the missed prayer, each step by step in batch 1's style and pipeline (template.js, prayers.js).
//
// What a batch-2 prayer is made of:
//   - the approved lesson's own steps (web/src/lessons/prayer-data.json), every rakah written out by batch 1's own
//     sequence() (template.js), its recitation line said only as our texts say it: aloud where a text says so (Jumu'a,
//     the Eids, istisqa'), quietly in the traveller's Dhuhr (as batch 1's Dhuhr), and elsewhere neither (a voluntary
//     prayer: «الفاتحة وما تيسر من القرآن», with no claim of aloud or quiet that our texts do not make);
//   - new steps (set.steps, key b2_…): what the prayer is, when, and what is particular to it (the qunut, the eclipse's
//     second recitation and bowing, the funeral prayer's four takbirs, the istikhara supplication …), each with its
//     texts: HadeethEnc excerpts by position and hash (sahih and hasan only), and Ibn Baz's and Ibn Uthaymeen's words as
//     exact slices of their fatwas in our index — all from prayers-2-texts.json (scripts/lessons/prayer-texts-2.mjs);
//   - where scholars hold more than one view, a «فيها أكثر من قول» box (CLAUDE.md §3 rule 11): the fixed sentence, the
//     texts as they are, the views with who held them and their links (data/disputed-views.json, keyed by the box's
//     Arabic topic), no choice of ours, and the referral.
// What our data does not evidence is not written (relay/w1/0072-review-queue/prayers-1.3/README.md lists it).
//
// It runs at build time (scripts/lessons/prayers-2.mjs writes prayers-batch-2.json) and in the tests
// (worker/test/prayers-2-0072.test.ts), which hold the file to it. The app renders the definitions (prayers.js).
import { sequence, TEXTS_KEY } from './template.js'

export const TEXTS2_KEY = 'pm2_texts'
const TH = (name, id) => `${TEXTS2_KEY}/hadith/${name}#${id}`
const TB = (name, id) => `${TEXTS2_KEY}/bb/${name}#${id}`
// batch 1's own texts (template.js): what is said before al-Fatiha, as 10166 words it
const BB1 = { sayTaawwudh: `${TEXTS_KEY}/bb/say_taawwudh#10166`, sirrBasmala: `${TEXTS_KEY}/bb/sirr_basmala#2465` }

/** Every word batch 2 adds outside its new steps, Arabic and English. */
export const WORDS2 = {
  'intro.b2': {
    ar: 'أهلًا بك. هذا الدرس يمرّ معك على صلاة {name} خطوةً خطوة، ومع كل خطوة النص الذي تقوم عليه. تقدّم بزر «التالي» حين تكون مستعدًا.',
    en: 'Welcome. This lesson goes with you through the {name} prayer step by step, each step with the text it rests on. Move on with “Next” when you are ready.',
  },
  'pos.about': { ar: 'عن هذه الصلاة', en: 'About this prayer' },
  'pos.qunut': { ar: 'القنوت', en: 'The qunut' },
  'pos.read2': { ar: 'القراءة الثانية', en: 'The second recitation' },
  'pos.ruku2': { ar: 'الركوع الثاني', en: 'The second bowing' },
  'pos.dua': { ar: 'الدعاء', en: 'The supplication' },
  // the recitation where our texts say neither aloud nor quietly (a voluntary prayer)
  'cue.nafl1': { ar: 'تتعوّذ وتبسمل سرًّا، ثم تقرأ الفاتحة وما تيسر من القرآن', en: 'Seek refuge and say the basmala quietly, then recite al-Fatiha and what is easy of the Quran.' },
  'cue.nafl2': { ar: 'تبسمل سرًّا، ثم تقرأ الفاتحة وما تيسر من القرآن', en: 'Say the basmala quietly, then recite al-Fatiha and what is easy of the Quran.' },
  'do.fatiha.nafl1': { ar: 'تتعوّذ وتبسمل سرًّا، ثم تقرأ الفاتحة وأنت قائم، ثم تقول: آمين.', en: 'You seek refuge and say the basmala quietly, in Ibn Baz’s words below, then recite al-Fatiha standing, then say: Amin.' },
  'do.fatiha.nafl2': { ar: 'تبسمل سرًّا، ثم تقرأ الفاتحة وأنت قائم، ثم تقول: آمين.', en: 'You say the basmala quietly, in Ibn Baz’s words below, then recite al-Fatiha standing, then say: Amin.' },
  // the witr's one rakah
  'cue.last1': { ar: 'بعد السجدة الثانية من الركعة الأولى لا تقم، بل ارفع رأسك مكبّرًا واجلس للتشهد الأخير', en: 'After the second prostration of the first rakah, do not stand up: raise your head saying the takbir and sit for the last tashahhud.' },
  // the intentions
  'do.intro.imam': { ar: 'تتوضأ، ثم تقف مع الناس خلف الإمام مستقبل القبلة، ناويًا صلاة {name} بقلبك.', en: 'You make ablution, then stand with the people behind the imam facing the qibla, intending the {name} prayer in your heart.' },
  'do.intro.janazah': { ar: 'تتوضأ، ثم تقف مع الناس خلف الإمام مستقبل القبلة، والجنازة أمامه، ناويًا الصلاة عليها بقلبك.', en: 'You make ablution, then stand with the people behind the imam facing the qibla, the deceased in front of him, intending the prayer over them in your heart.' },
  'do.intro.rawatib': { ar: 'تتوضأ، ثم تقف مستقبل القبلة ناويًا السنة التي تصليها بقلبك، كسنة الفجر.', en: 'You make ablution, then stand facing the qibla, intending in your heart the sunnah you are praying, such as the sunnah of Fajr.' },
  'do.intro.qiyam': { ar: 'تتوضأ، ثم تقف مستقبل القبلة ناويًا قيام الليل بقلبك.', en: 'You make ablution, then stand facing the qibla, intending the night prayer in your heart.' },
  'do.intro.qasr': { ar: 'تتوضأ، ثم تقف مستقبل القبلة ناويًا صلاة الظهر ركعتين قصرًا بقلبك.', en: 'You make ablution, then stand facing the qibla, intending in your heart the Dhuhr prayer shortened to two rakahs.' },
  'do.intro.qada': { ar: 'تتوضأ، ثم تقف مستقبل القبلة ناويًا الصلاة التي فاتتك بعينها، بقلبك.', en: 'You make ablution, then stand facing the qibla, intending in your heart the very prayer you missed.' },
  // the funeral prayer's places (its steps have no rakah)
  'jan.t1': { ar: 'التكبيرة الأولى', en: 'The first takbir' },
  'jan.t2': { ar: 'التكبيرة الثانية', en: 'The second takbir' },
  'jan.t3': { ar: 'التكبيرة الثالثة', en: 'The third takbir' },
  'jan.t4': { ar: 'التكبيرة الرابعة', en: 'The fourth takbir' },
  'title.jan.t2': { ar: 'التكبيرة الثانية، ثم الصلاة على النبي ﷺ', en: 'The second takbir, then blessings upon the Prophet' },
  'do.jan.t2': { ar: 'تكبّر وأنت قائم، ثم تصلّي على النبي ﷺ بالصلاة الإبراهيمية.', en: 'You say the takbir standing, then send blessings upon the Prophet with the Ibrahimi blessing.' },
  // the boxes of more than one view (rule 11), each keyed in data/disputed-views.json by its Arabic
  'box.tahiyya': { ar: 'تحية المسجد في أوقات النهي', en: 'Greeting the mosque at the times prayer is discouraged' },
  'box.ghusl': { ar: 'حكم غسل الجمعة', en: 'The ruling on the bath for Jumu‘a' },
  'box.jumua_after': { ar: 'السنة بعد الجمعة', en: 'The sunnah after Jumu‘a' },
  'box.eid': { ar: 'حكم صلاة العيد', en: 'The ruling on the Eid prayer' },
  'box.eid_two': { ar: 'الركعتان عند دخول مصلى العيد', en: 'Two rakahs on entering the Eid prayer ground' },
  'box.istiftah': { ar: 'الاستفتاح في صلاة الجنازة', en: 'The opening supplication in the funeral prayer' },
  'box.kusuf': { ar: 'عدد الركوع في كل ركعة من صلاة الكسوف', en: 'How many bowings in each rakah of the eclipse prayer' },
  'box.distance': { ar: 'مسافة السفر التي تُقصر فيها الصلاة', en: 'The distance of travel for shortening the prayer' },
  'box.stay': { ar: 'مدة الإقامة التي يُتمّ بعدها المسافر', en: 'How long a traveller stays before praying in full' },
  'box.rain': { ar: 'الجمع بين الظهر والعصر في المطر', en: 'Joining Dhuhr and Asr in rain' },
  'box.qada': { ar: 'قضاء الصلوات المتروكة عمدًا', en: 'Making up prayers left on purpose' },
}

// the boxes: texts by their refs into the batch's texts step
const BOXES2 = {
  tahiyya: { kind: 'khilaf', topic: 'box.tahiyya', texts: [TB('b_2772_views', '2772'), TB('b_2772_jumhur', '2772'), TB('b_2772_sawab', '2772'), TB('b_2772_wide', '2772')] },
  ghusl: { kind: 'khilaf', topic: 'box.ghusl', texts: [TH('jm_ghusl', '10036'), TB('b_3805_ghusl', '3805'), TB('u_ca9aa7e7_ghusl', 'ca9aa7e7-d8ba-4eb1-914b-f9990d992113')] },
  jumua_after: { kind: 'khilaf', topic: 'box.jumua_after', texts: [TH('jm_after4', '65764'), TH('jm_after2', '3062'), TB('u_2db5c30b_views', '2db5c30b-5ad2-4e27-9d9c-7da849523a7e'), TB('u_2db5c30b_own', '2db5c30b-5ad2-4e27-9d9c-7da849523a7e')] },
  eid: { kind: 'khilaf', topic: 'box.eid', texts: [TB('u_e96e1736_views', 'e96e1736-ae52-4ad6-a972-9488455c07d3'), TB('u_e96e1736_ayn', 'e96e1736-ae52-4ad6-a972-9488455c07d3')] },
  eid_two: { kind: 'khilaf', topic: 'box.eid_two', texts: [TH('ed_none', '65771'), TB('u_8ab7bc7a_two', '8ab7bc7a-dfff-423a-be3b-6fa0a161e246'), TB('u_8ab7bc7a_views', '8ab7bc7a-dfff-423a-be3b-6fa0a161e246')] },
  istiftah: { kind: 'khilaf', topic: 'box.istiftah', texts: [TB('b_1159_no', '1159'), TB('b_1159_views', '1159')] },
  kusuf: { kind: 'khilaf', topic: 'box.kusuf', texts: [TB('b_5213_form', '5213'), TB('u_4e3504ab_third', '4e3504ab-e738-4f9f-82b6-2adc0a17f090')] },
  distance: { kind: 'khilaf', topic: 'box.distance', texts: [TB('u_d252dab2_khilaf', 'd252dab2-24a5-42b1-9e82-67568f43af2d'), TB('u_d252dab2_jumhur', 'd252dab2-24a5-42b1-9e82-67568f43af2d'), TB('u_d252dab2_urf', 'd252dab2-24a5-42b1-9e82-67568f43af2d')] },
  stay: { kind: 'khilaf', topic: 'box.stay', texts: [TB('b_3136_stay', '3136'), TH('sf_19', '65538'), TH('sf_back', '65537')] },
  rain: { kind: 'khilaf', topic: 'box.rain', texts: [TB('b_1080_jam', '1080'), TB('b_1080_some', '1080')] },
  qada: { kind: 'khilaf', topic: 'box.qada', texts: [TB('b_3904_amd', '3904'), TB('u_e3172d70_amd', 'e3172d70-7e6a-4d1a-81a7-48acdf38f475')] },
}

const FATIHA = ['quran:1:1', 'quran:1:2', 'quran:1:3', 'quran:1:4', 'quran:1:5', 'quran:1:6', 'quran:1:7']

/** The new steps: our words (title, what to do) and their texts by name (prayers-2-texts.json: how = HadeethEnc
 *  excerpts, bbhow = scholars' words under the evidence, rulings = their words under «الحكم», say = what is said). */
export const STEPS2 = {
  // ---- the regular sunnahs ----
  b2_rw_what: {
    pose: 'ready',
    title: { ar: 'السنن الرواتب', en: 'The regular sunnahs' },
    do: { ar: 'اثنتا عشرة ركعة في اليوم: ركعتان قبل الفجر، وأربع قبل الظهر، وركعتان بعدها، وركعتان بعد المغرب، وركعتان بعد العشاء. تصليها ركعتين ركعتين.', en: 'Twelve rakahs a day: two before Fajr, four before Dhuhr and two after it, two after Maghrib and two after Isha. You pray them two by two.' },
    how: ['rw_twelve', 'rw_list', 'rw_four', 'rw_ten', 'rw_twos'],
    bbhow: ['b_1432_dhuhr'],
  },
  b2_rw_fajr: {
    pose: 'ready',
    title: { ar: 'سنة الفجر', en: 'The sunnah of Fajr' },
    do: { ar: 'أوكدها سنة الفجر: ركعتان خفيفتان بعد أن يتبيّن الفجر، تقرأ فيهما سورتي الكافرون والإخلاص.', en: 'The most constant of them is the sunnah of Fajr: two light rakahs once dawn is clear, reciting in them the surahs al-Kafirun and al-Ikhlas.' },
    how: ['rw_fajr_most', 'rw_fajr_light', 'rw_fajr_read'],
  },
  b2_rw_home: {
    pose: 'ready',
    title: { ar: 'في البيت أفضل', en: 'Better at home' },
    do: { ar: 'والأفضل أن تصلي النوافل في بيتك.', en: 'It is better to pray the voluntary prayers at home.' },
    how: ['rw_home', 'rw_home2'],
  },
  // ---- the witr ----
  b2_wt_what: {
    pose: 'ready',
    title: { ar: 'الوتر ووقته', en: 'The witr and its time' },
    do: { ar: 'الوتر سنة مؤكدة، وقته بين صلاة العشاء وطلوع الفجر، وتجعله آخر صلاتك بالليل. ومن رجا أن يقوم آخر الليل أخّره إليه.', en: 'The witr is an emphasised sunnah. Its time is between the Isha prayer and dawn, and you make it the last of your prayers at night. Whoever hopes to wake at the end of the night delays it until then.' },
    how: ['wt_sunna', 'wt_time', 'wt_last', 'wt_night', 'wt_late'],
    rulings: ['b_2622_sunna'],
  },
  b2_wt_count: {
    pose: 'ready',
    title: { ar: 'عدد ركعاته', en: 'How many rakahs' },
    do: { ar: 'أقل الوتر ركعة واحدة، ولك أن توتر بثلاث أو خمس أو سبع. وهذا الدرس يمرّ معك على الركعة الواحدة.', en: 'The least witr is one rakah, and you may pray it as three, five or seven. This lesson goes with you through the single rakah.' },
    how: ['wt_count', 'wt_last'],
  },
  b2_wt_qunut: {
    pose: 'itidal',
    title: { ar: 'القنوت في الوتر', en: 'The qunut in the witr' },
    do: { ar: 'القنوت في الوتر مستحب، ولك أن تتركه أحيانًا. وإن قنتّ رفعت يديك تدعو، قبل الركوع أو بعده.', en: 'The qunut in the witr is recommended, and you may leave it at times. If you make it, you raise your hands in supplication, before the bowing or after it.' },
    bbhow: ['b_5273_qunut', 'b_5894_qunut', 'b_3304_hands', 'u_742542fd_place'],
  },
  b2_wt_missed: {
    pose: 'ready',
    title: { ar: 'إن فاتك الوتر', en: 'If you miss the witr' },
    do: { ar: 'إن نمت عنه أو نسيته، صليته من الضحى شفعًا: من كانت عادته ثلاثًا صلى أربعًا.', en: 'If you slept through it or forgot it, you pray it in the forenoon as an even number: whoever usually prays three prays four.' },
    how: ['wt_missed'],
    bbhow: ['b_1643_missed', 'u_863d39ba_missed'],
  },
  // ---- the night prayer and tarawih ----
  b2_qy_what: {
    pose: 'ready',
    title: { ar: 'قيام الليل', en: 'The night prayer' },
    do: { ar: 'تصلي من الليل ما تيسر ركعتين ركعتين، وتسلّم من كل ركعتين، ثم تختم صلاتك بالوتر.', en: 'You pray what is easy at night, two rakahs at a time with a salam after each two, then end your prayer with the witr.' },
    how: ['qy_best', 'wt_last', 'qy_eleven', 'qy_open'],
  },
  b2_qy_tarawih: {
    pose: 'ready',
    title: { ar: 'التراويح في رمضان', en: 'Tarawih in Ramadan' },
    do: { ar: 'وفي رمضان تصليها مع الإمام في المسجد.', en: 'In Ramadan you pray it with the imam in the mosque.' },
    how: ['qy_ramadan', 'qy_jamaa', 'qy_eight'],
    bbhow: ['b_7225_tarawih', 'b_7225_jamaa'],
  },
  // ---- duha ----
  b2_dh_what: {
    pose: 'ready',
    title: { ar: 'صلاة الضحى ووقتها', en: 'The Duha prayer and its time' },
    do: { ar: 'ركعتان أو أكثر، بعد ارتفاع الشمس إلى ما قبل الظهر، وأفضلها حين يشتد حرّ الضحى.', en: 'Two rakahs or more, after the sun has risen until a little before Dhuhr, and best when the forenoon heat is strong.' },
    how: ['dh_wasiyya', 'dh_four', 'dh_time', 'dh_hint_time'],
  },
  // ---- tahiyyat al-masjid ----
  b2_th_what: {
    pose: 'ready',
    title: { ar: 'إذا دخلت المسجد', en: 'When you enter the mosque' },
    do: { ar: 'إذا دخلت المسجد فلا تجلس حتى تصلي ركعتين، ولو كان الإمام يخطب يوم الجمعة.', en: 'When you enter the mosque, do not sit until you have prayed two rakahs, even while the imam is giving the Friday sermon.' },
    how: ['th_two', 'th_khutba'],
  },
  // ---- istikhara ----
  b2_is_what: {
    pose: 'ready',
    title: { ar: 'متى تستخير', en: 'When to seek guidance' },
    do: { ar: 'إذا هممت بأمر وترددت فيه، صليت ركعتين من غير الفريضة، ثم دعوت بدعاء الاستخارة.', en: 'When you intend something and are unsure of it, you pray two rakahs other than the obligatory prayer, then make the istikhara supplication.' },
    how: ['is_when'],
    rulings: ['b_1327_sunna'],
  },
  b2_is_dua: {
    pose: 'sit',
    title: { ar: 'دعاء الاستخارة', en: 'The istikhara supplication' },
    do: { ar: 'ثم تدعو بهذا الدعاء كما علّمه أصحابه، وتسمّي حاجتك في موضع «هذا الأمر».', en: 'Then you make this supplication as he taught it to his Companions, naming your need where it says “this matter”.' },
    say: 'is_dua',
    how: ['is_when', 'is_name'],
  },
  // ---- Jumu'a ----
  b2_jm_what: {
    pose: 'ready',
    title: { ar: 'صلاة الجمعة', en: 'The Jumu‘a prayer' },
    do: { ar: 'ركعتان مع الإمام يوم الجمعة في وقت الظهر، بعد خطبتين. وهي واجبة على الرجال.', en: 'Two rakahs with the imam on Friday at the time of Dhuhr, after two sermons. It is obligatory on men.' },
    how: ['jm_due', 'jm_time', 'jm_two', 'jm_order'],
  },
  b2_jm_ready: {
    pose: 'ready',
    title: { ar: 'قبل الجمعة', en: 'Before Jumu‘a' },
    do: { ar: 'تغتسل، وتتسوّك، وتتطيّب، وتبكّر إلى المسجد.', en: 'You bathe, use the siwak, put on perfume and go to the mosque early.' },
    how: ['jm_ghusl', 'jm_early'],
  },
  b2_jm_khutba: {
    pose: 'sit',
    title: { ar: 'الخطبة', en: 'The sermon' },
    do: { ar: 'تستمع للخطبتين وتنصت، ولا تتكلم والإمام يخطب. وإن دخلت وهو يخطب صليت ركعتين ثم جلست.', en: 'You listen to the two sermons in silence and do not speak while the imam is speaking. If you come in while he speaks, you pray two rakahs and then sit.' },
    how: ['jm_listen', 'jm_quiet', 'jm_enter'],
  },
  b2_jm_after: {
    pose: 'ready',
    title: { ar: 'بعد الجمعة', en: 'After Jumu‘a' },
    do: { ar: 'وبعد الجمعة تصلي أربع ركعات، أو ركعتين.', en: 'After Jumu‘a you pray four rakahs, or two.' },
    how: ['jm_after4', 'jm_after2'],
  },
  // ---- the two Eids ----
  b2_ed_what: {
    pose: 'ready',
    title: { ar: 'صلاة العيد', en: 'The Eid prayer' },
    do: { ar: 'ركعتان مع الإمام يوم العيد، قبل الخطبة، ولا صلاة قبلهما ولا بعدهما.', en: 'Two rakahs with the imam on the day of Eid, before the sermon, with no prayer before or after them.' },
    how: ['ed_before', 'ed_none'],
  },
  b2_ed_before: {
    pose: 'ready',
    title: { ar: 'قبل الخروج', en: 'Before you go out' },
    do: { ar: 'في عيد الفطر تأكل تمرات وترًا قبل أن تخرج، وفي الأضحى لا تأكل حتى تصلي. ويخرج الجميع، حتى النساء.', en: 'On Eid al-Fitr you eat an odd number of dates before you go out; on al-Adha you do not eat until you have prayed. Everyone goes out, women too.' },
    how: ['ed_fitr', 'ed_adha', 'ed_women'],
    bbhow: ['u_8e258391_takbir'],
  },
  b2_ed_takbir: {
    pose: 'ready',
    title: { ar: 'تكبيرات صلاة العيد', en: 'The takbirs of the Eid prayer' },
    do: { ar: 'تتابع فيها إمامك. ولم نجد بعدُ في مصادرنا نصًّا في عددها ولا في موضعها.', en: 'You follow your imam in them. We have not yet found a text in our sources on their number or their place.' },
    how: ['ed_follow'],
  },
  b2_ed_khutba: {
    pose: 'sit',
    title: { ar: 'الخطبة بعد الصلاة', en: 'The sermon after the prayer' },
    do: { ar: 'ثم تستمع للخطبة بعد الصلاة.', en: 'Then you listen to the sermon after the prayer.' },
    how: ['ed_before'],
  },
  // ---- the funeral prayer ----
  b2_jz_what: {
    pose: 'ready',
    title: { ar: 'الصلاة على الميت', en: 'The prayer over the deceased' },
    do: { ar: 'صلاة الجنازة أربع تكبيرات وأنت قائم، بلا ركوع ولا سجود. يقف الإمام عند رأس الرجل، وعند وسط المرأة.', en: 'The funeral prayer is four takbirs, standing, with no bowing or prostration. The imam stands at the head of a man and at the middle of a woman.' },
    how: ['jz_reward', 'jz_kifaya', 'jz_four', 'jz_stand'],
    bbhow: ['b_1159_noruku'],
  },
  b2_jz_t1: {
    pose: 'stand',
    title: { ar: 'التكبيرة الأولى، ثم الفاتحة', en: 'The first takbir, then al-Fatiha' },
    do: { ar: 'تكبّر، ثم تتعوّذ وتبسمل وتقرأ الفاتحة.', en: 'You say the takbir, then seek refuge, say the basmala and recite al-Fatiha.' },
    say: { kind: 'quran', ayat: FATIHA, example: false },
    audio: true,
    how: ['jz_fatiha', 'jz_order1'],
  },
  b2_jz_t3: {
    pose: 'stand',
    title: { ar: 'التكبيرة الثالثة، ثم الدعاء للميت', en: 'The third takbir, then supplication for the deceased' },
    do: { ar: 'تكبّر، ثم تدعو للميت. ومما ورد هذا الدعاء.', en: 'You say the takbir, then supplicate for the deceased. This supplication is among what has come to us.' },
    say: 'jz_dua',
    how: ['jz_order3', 'jz_dua2'],
  },
  b2_jz_t4: {
    pose: 'stand',
    title: { ar: 'التكبيرة الرابعة، ثم التسليم', en: 'The fourth takbir, then the salam' },
    do: { ar: 'تكبّر الرابعة، وتقف قليلًا تدعو، ثم تسلّم.', en: 'You say the fourth takbir, stand a little while in supplication, then say the salam.' },
    how: ['jz_after4', 'jz_salam', 'jz_five', 'jz_five_hint', 'jz_four_hint'],
  },
  // ---- the eclipse prayer ----
  b2_ks_what: {
    pose: 'ready',
    title: { ar: 'صلاة الكسوف', en: 'The eclipse prayer' },
    do: { ar: 'إذا كسفت الشمس أو خسف القمر، يُنادى لها: الصلاة جامعة. وهي ركعتان، في كل ركعة قراءتان وركوعان، وتكثر معها الذكر والدعاء حتى ينكشف.', en: 'When the sun or the moon is eclipsed, the call is made: the prayer gathers us. It is two rakahs, each with two recitations and two bowings, and you remember Allah and supplicate much until it clears.' },
    how: ['ks_signs', 'ks_dhikr', 'ks_call'],
    rulings: ['b_5211_sunna'],
  },
  b2_ks_read2: {
    pose: 'stand',
    title: { ar: 'القراءة الثانية', en: 'The second recitation' },
    do: { ar: 'بعد الرفع من الركوع تقرأ الفاتحة وسورة طويلة، أقصر من القراءة الأولى، ثم تركع الركوع الثاني.', en: 'After rising from the bowing you recite al-Fatiha and a long surah, shorter than the first recitation, then bow the second time.' },
    how: ['ks_read2', 'ks_form'],
    bbhow: ['b_5213_form'],
  },
  b2_ks_after: {
    pose: 'ready',
    title: { ar: 'بعد الصلاة', en: 'After the prayer' },
    do: { ar: 'ثم يعظ الإمام الناس ويذكّرهم.', en: 'Then the imam admonishes and reminds the people.' },
    how: ['ks_khutba'],
    bbhow: ['b_5213_after'],
  },
  // ---- istisqa' ----
  b2_sq_what: {
    pose: 'ready',
    title: { ar: 'صلاة الاستسقاء', en: 'The prayer for rain' },
    do: { ar: 'إذا تأخر المطر وتضرر الناس، خرجوا مع الإمام متذللين، فيدعو مستقبل القبلة رافعًا يديه، ويحوّل رداءه، ويصلي بهم ركعتين يجهر فيهما بالقراءة.', en: 'When rain is late and people are harmed, they go out humbly with the imam. He supplicates facing the qibla with his hands raised, turns his cloak, and leads them in two rakahs, reciting aloud.' },
    how: ['sq_how', 'sq_hands'],
    bbhow: ['u_ffcfe9e0_when', 'u_ffcfe9e0_humble', 'b_5237_rida'],
  },
  b2_sq_dua: {
    pose: 'ready',
    title: { ar: 'من دعاء الاستسقاء', en: 'From the supplication for rain' },
    do: { ar: 'ومما ورد في الدعاء بالسقيا هذا الدعاء.', en: 'This supplication is among what has come to us in asking for rain.' },
    say: 'sq_dua',
    how: ['sq_dua2'],
  },
  // ---- the traveller ----
  b2_sf_qasr: {
    pose: 'ready',
    title: { ar: 'القصر في السفر', en: 'Shortening in travel' },
    do: { ar: 'إذا سافرت صليت الظهر والعصر والعشاء ركعتين ركعتين، وتبقى الفجر ركعتين والمغرب ثلاثًا.', en: 'When you travel you pray Dhuhr, Asr and Isha as two rakahs each; Fajr stays two and Maghrib three.' },
    how: ['sf_two', 'sf_kept', 'sf_sadaqa', 'sf_maghrib'],
  },
  b2_sf_when: {
    pose: 'ready',
    title: { ar: 'متى تقصر', en: 'When you shorten' },
    do: { ar: 'تقصر إذا خرجت من بلدك، حتى ترجع إليه.', en: 'You shorten once you have left your town, until you return to it.' },
    how: ['sf_start', 'sf_back'],
    bbhow: ['u_bf5f3ae2_home'],
  },
  b2_sf_jam: {
    pose: 'ready',
    title: { ar: 'الجمع', en: 'Joining prayers' },
    do: { ar: 'ولك في السفر أن تجمع الظهر والعصر، والمغرب والعشاء، في وقت إحداهما.', en: 'In travel you may join Dhuhr and Asr, and Maghrib and Isha, in the time of either one.' },
    how: ['sf_jam', 'sf_tabuk', 'sf_madina'],
    bbhow: ['b_1080_kinds', 'u_47361488_haraj'],
  },
  // ---- the missed prayer ----
  b2_qd_when: {
    pose: 'ready',
    title: { ar: 'حين تذكرها', en: 'When you remember it' },
    do: { ar: 'إذا نمت عن صلاة أو نسيتها، فصلّها حين تذكرها.', en: 'If you slept through a prayer or forgot it, pray it when you remember it.' },
    how: ['qd_remember'],
    bbhow: ['b_2774_now'],
  },
  b2_qd_how: {
    pose: 'ready',
    title: { ar: 'كما كنت تصليها', en: 'As you would have prayed it' },
    do: { ar: 'تصليها كما كنت تصليها في وقتها: الجهرية جهرًا، والسرية سرًّا، والفجر مع سنتها.', en: 'You pray it as you would have in its time: aloud if it is recited aloud, quietly if quietly, and Fajr with its sunnah.' },
    bbhow: ['b_3903_as', 'b_2774_now'],
  },
  b2_qd_order: {
    pose: 'ready',
    title: { ar: 'بالترتيب', en: 'In order' },
    do: { ar: 'وإن فاتتك صلوات صليتها كلها حين تذكرها، بترتيبها، ولا تؤخرها إلى أوقاتها.', en: 'If you missed several prayers, you pray them all when you remember, in their order, and do not leave them for their times.' },
    how: ['qd_order'],
    bbhow: ['u_c5b1107c_all'],
  },
  b2_qd_amd: {
    pose: 'ready',
    title: { ar: 'من ترك صلوات عمدًا ثم تاب', en: 'Prayers left on purpose, then repentance' },
    do: { ar: 'هذه مسألة تحتاج فتوى في حالتك. وأقوال أهل العلم فيها أدناه.', en: 'This is a matter that needs a fatwa for your case. The scholars’ words on it are below.' },
  },
}

/** A new step in the lesson data's shape, its texts from prayers-2-texts.json. */
function stepOf(key, def, texts) {
  const H = (n) => {
    if (!texts.hadith[n]) throw new Error(`${key}: no excerpt ${n}`)
    return structuredClone(texts.hadith[n])
  }
  const B = (n) => {
    if (!texts.bb[n]) throw new Error(`${key}: no fatwa slice ${n}`)
    return structuredClone(texts.bb[n])
  }
  const say = typeof def.say === 'string' ? { kind: 'hadith', ...H(def.say), editor: null } : def.say ?? null
  return {
    key,
    pose: def.pose,
    title: def.title,
    kicker: 0,
    do: def.do,
    how: (def.how ?? []).map(H),
    ...(say ? { say } : {}),
    ...(def.audio ? { audio: true } : {}),
    pron: [],
    rulings: (def.rulings ?? []).map(B),
    before: [],
    bbhow: (def.bbhow ?? []).map(B),
    sunnah: [],
    links: [],
    khilaf: null,
  }
}

/** The set's texts step, not shown: the excerpts and slices by name, and the boxes. */
export function textsStep2(texts, words = WORDS2) {
  const boxes = Object.fromEntries(Object.entries(BOXES2).map(([k, b]) => [k, { kind: b.kind, topic: words[b.topic], texts: b.texts }]))
  return { key: TEXTS2_KEY, hidden: true, title: { ar: 'نصوص الدفعة الثانية', en: 'The second batch’s texts' }, do: { ar: '—', en: '—' }, how: [], hadith: texts.hadith, bb: texts.bb, boxes }
}

// ---- the rakahs: batch 1's sequence(), then its recitation line as batch 2's texts say it ----
const AFTER = new Set(['after', 'nofatiha', 'seated', 'mistakes', 'rakat', 'minimum'])
// batch 1's Ibn Baz texts on the five prayers' recitation aloud (12226, 4053, 17622) are not said of these prayers
const FIVE_JAHR = /#(12226|4053|17622)$/

/**
 * The steps of the rakahs of a batch-2 prayer, from batch 1's sequence() (every rakah written out; the opening
 * takbir to the salam), without its intro and its appendix. how: 'jahr' (ev: the text saying aloud), 'sirr' (ev: the
 * text saying quietly), or 'nafl' (no claim: «الفاتحة وما تيسر من القرآن»). mode: 'solo' or 'follower'.
 * insert(item) → items to put after it (the qunut after the rising, the eclipse's second recitation and bowing).
 */
export function rakahSteps({ rakat, how, ev }, mode = 'solo', insert = () => []) {
  const recite = Array.from({ length: rakat }, () => (how === 'jahr' ? 'jahr' : 'sirr'))
  const base = sequence({ rakat, recite, ev: how === 'jahr' ? { jahr: ev } : { sirr: how === 'sirr' ? ev : 'rakat/how/5#3100' } }, mode)
  const out = []
  for (const it0 of base) {
    if (it0.k === 'intro') continue
    if (AFTER.has(it0.k)) break
    const it = structuredClone(it0)
    if (it.k === 'fatiha') {
      if (it.cue) it.ev = (it.ev ?? []).filter((r) => !FIVE_JAHR.test(r))
      // behind an imam in a rakah recited aloud: the text that says this prayer is recited aloud, first
      if (how === 'jahr' && it.cue === 'cue.f.jahr') it.ev = [ev, ...it.ev]
      // the woman's line is said of the five prayers (17622)
      if (it.notes) it.notes = it.notes.filter((n) => n.topic !== 'topic.women')
      if (how === 'nafl') {
        const r1 = it.r === 1
        it.cue = r1 ? 'cue.nafl1' : 'cue.nafl2'
        it.ev = []
        it.do = r1 ? 'do.fatiha.nafl1' : 'do.fatiha.nafl2'
        // no «quietly» note on a line that does not say quietly; the basmala quietly stays (2465)
        it.notes = [{ at: 'cue', topic: 'topic.basmala', refs: [BB1.sirrBasmala] }]
        // 65446 «رفع بها صوته» is not shown where the recitation is not said to be aloud
        it.hide = [...new Set([...(it.hide ?? []), 'fatiha/how/3#65446'])]
      }
    }
    // the opening supplication in a voluntary prayer: Ibn Baz 1431 «مستحب في السنن، والفرائض»
    if (it.k === 'istiftah' && how === 'nafl') it.add = [TB('b_1431_istiftah', '1431')]
    if (it.k === 'surah' && how === 'nafl') {
      delete it.tag
      delete it.notes
    }
    // the witr's one rakah: the last tashahhud after the first rakah
    if (rakat === 1 && it.k === 'tashahhud' && it.cue === 'cue.last2') it.cue = 'cue.last1'
    out.push(it, ...insert(it))
  }
  return out
}

const ABOUT = (k, extra = {}) => ({ k, r: 0, pos: 'pos.about', ...extra })
const AFTER_ITEM = (k, extra = {}) => ({ k, r: null, pos: 'pos.after', ...extra })
const intro = (doWord) => ({ k: 'intro', r: 0, pos: 'pos.intro', do: doWord })

/** The batch-2 prayers: each its name, recitation line on its card, rakahs, and steps (seq), and a follower's steps
 *  only where they differ (a prayer prayed behind an imam is written as such). */
export function prayers2() {
  const nafl2 = (mode) => rakahSteps({ rakat: 2, how: 'nafl' }, mode)
  const P = []
  P.push({
    id: 'rawatib',
    name: { ar: 'السنن الرواتب', en: 'Regular sunnah' },
    recite: { ar: 'ركعتان ركعتان، قبل الفرائض وبعدها', en: 'Two by two, before and after the obligatory prayers' },
    rakat: 2,
    seq: [intro('do.intro.rawatib'), ABOUT('b2_rw_what'), ABOUT('b2_rw_fajr'), ABOUT('b2_rw_home'), ...nafl2('solo')],
  })
  P.push({
    id: 'witr',
    name: { ar: 'الوتر', en: 'Witr' },
    recite: { ar: 'ركعة واحدة، أو أكثر وترًا', en: 'One rakah, or more in an odd number' },
    rakat: 1,
    seq: [intro('do.intro'), ABOUT('b2_wt_what'), ABOUT('b2_wt_count'),
      ...rakahSteps({ rakat: 1, how: 'nafl' }, 'solo', (it) => (it.k === 'itidal' ? [{ k: 'b2_wt_qunut', r: 1, pos: 'pos.qunut' }] : [])),
      AFTER_ITEM('b2_wt_missed')],
  })
  P.push({
    id: 'qiyam',
    name: { ar: 'قيام الليل والتراويح', en: 'Night (Qiyam and Tarawih)' },
    recite: { ar: 'ركعتان ركعتان، ثم الوتر', en: 'Two by two, then the witr' },
    rakat: 2,
    seq: [intro('do.intro.qiyam'), ABOUT('b2_qy_what'), ABOUT('b2_qy_tarawih'), ...nafl2('solo')],
  })
  P.push({
    id: 'duha',
    name: { ar: 'الضحى', en: 'Duha' },
    recite: { ar: 'ركعتان أو أكثر', en: 'Two rakahs or more' },
    rakat: 2,
    seq: [intro('do.intro'), ABOUT('b2_dh_what'), ...nafl2('solo')],
  })
  P.push({
    id: 'tahiyya',
    name: { ar: 'تحية المسجد', en: 'Mosque-greeting (Tahiyyat al-Masjid)' },
    recite: { ar: 'ركعتان قبل أن تجلس', en: 'Two rakahs before you sit' },
    rakat: 2,
    seq: [intro('do.intro'), ABOUT('b2_th_what', { boxes: ['tahiyya'] }), ...nafl2('solo')],
  })
  P.push({
    id: 'istikhara',
    name: { ar: 'الاستخارة', en: 'Istikhara' },
    recite: { ar: 'ركعتان، ثم الدعاء', en: 'Two rakahs, then the supplication' },
    rakat: 2,
    seq: [intro('do.intro'), ABOUT('b2_is_what'), ...nafl2('solo'), AFTER_ITEM('b2_is_dua', { pos: 'pos.dua', cap: 'pos.after' })],
  })
  const jumuaRakahs = rakahSteps({ rakat: 2, how: 'jahr', ev: TH('jm_jahr', '65763') }, 'follower')
  P.push({
    id: 'jumua',
    name: { ar: 'الجمعة', en: 'Jumu‘a' },
    recite: { ar: 'ركعتان جهرًا، بعد خطبتين', en: 'Two rakahs aloud, after two sermons' },
    rakat: 2,
    seq: [intro('do.intro.imam'), ABOUT('b2_jm_what'), ABOUT('b2_jm_ready', { boxes: ['ghusl'] }), ABOUT('b2_jm_khutba'), ...jumuaRakahs, AFTER_ITEM('b2_jm_after', { boxes: ['jumua_after'] })],
  })
  P.push({
    id: 'eid',
    name: { ar: 'العيد', en: 'Eid' },
    recite: { ar: 'ركعتان جهرًا، قبل الخطبة', en: 'Two rakahs aloud, before the sermon' },
    rakat: 2,
    seq: [intro('do.intro.imam'), ABOUT('b2_ed_what', { boxes: ['eid', 'eid_two'] }), ABOUT('b2_ed_before'), ABOUT('b2_ed_takbir'),
      ...rakahSteps({ rakat: 2, how: 'jahr', ev: TH('ed_jahr', '65480') }, 'follower'), AFTER_ITEM('b2_ed_khutba')],
  })
  // the funeral prayer: no rakah; its four takbirs, each a step (the second is the approved blessing's own step)
  const jan = (k, cap, extra = {}) => ({ k, r: null, pos: cap, cap, ...extra })
  P.push({
    id: 'janazah',
    name: { ar: 'الجنازة', en: 'Funeral (Janazah)' },
    recite: { ar: 'أربع تكبيرات وأنت قائم', en: 'Four takbirs, standing' },
    rakat: 0,
    seq: [intro('do.intro.janazah'), ABOUT('b2_jz_what'),
      jan('b2_jz_t1', 'jan.t1', { before: [BB1.sayTaawwudh], boxes: ['istiftah'] }),
      jan('ibrahimiyya', 'jan.t2', { title: 'title.jan.t2', do: 'do.jan.t2', pose: 'stand', rulings: [], khilaf: [], add: [TH('jz_order2', '8872')] }),
      jan('b2_jz_t3', 'jan.t3'),
      jan('b2_jz_t4', 'jan.t4')],
  })
  P.push({
    id: 'kusuf',
    name: { ar: 'الكسوف', en: 'Eclipse (Kusuf)' },
    recite: { ar: 'ركعتان، في كل ركعة ركوعان', en: 'Two rakahs, each with two bowings' },
    rakat: 2,
    seq: [intro('do.intro'), ABOUT('b2_ks_what', { boxes: ['kusuf'] }),
      ...rakahSteps({ rakat: 2, how: 'nafl' }, 'solo', (it) => (it.k === 'itidal' ? [
        { k: 'b2_ks_read2', r: it.r, pos: 'pos.read2' },
        { k: 'ruku', r: it.r, pos: 'pos.ruku2', title: 'pos.ruku2' },
        { k: 'itidal', r: it.r, pos: 'pos.itidal' },
      ] : [])),
      AFTER_ITEM('b2_ks_after')],
  })
  P.push({
    id: 'istisqa',
    name: { ar: 'الاستسقاء', en: 'Rain (Istisqa’)' },
    recite: { ar: 'ركعتان جهرًا، مع الدعاء', en: 'Two rakahs aloud, with supplication' },
    rakat: 2,
    seq: [intro('do.intro.imam'), ABOUT('b2_sq_what'), ABOUT('b2_sq_dua'), ...rakahSteps({ rakat: 2, how: 'jahr', ev: TH('sq_how', '5274') }, 'follower')],
  })
  P.push({
    id: 'safar',
    name: { ar: 'المسافر', en: 'Traveller’s' },
    recite: { ar: 'الرباعية ركعتان، ولك الجمع', en: 'Four-rakah prayers as two, and joining' },
    rakat: 2,
    seq: [intro('do.intro.qasr'), ABOUT('b2_sf_qasr'), ABOUT('b2_sf_when', { boxes: ['distance', 'stay'] }), ABOUT('b2_sf_jam', { boxes: ['rain'] }),
      ...rakahSteps({ rakat: 2, how: 'sirr', ev: 'rakat/how/5#3100' }, 'solo')],
  })
  P.push({
    id: 'qada',
    name: { ar: 'الفائتة', en: 'Missed' },
    recite: { ar: 'تصليها حين تذكرها، كما هي', en: 'Prayed when you remember it, as it is' },
    rakat: 0,
    seq: [intro('do.intro.qada'), ABOUT('b2_qd_when'), ABOUT('b2_qd_how'), ABOUT('b2_qd_order'), ABOUT('b2_qd_amd', { boxes: ['qada'] })],
  })
  return P
}

/** The batch-2 set, in the shape our server sends a set (prayers.js validates it merged with batch 1). */
export function definitions2(texts) {
  const prayers = prayers2().map((p) => ({ batch: 2, time: null, intro: 'intro.b2', ...p }))
  // the texts step keeps only what a ref names (the boxes, and what a prayer adds to an approved step); the new steps
  // hold their own texts
  const named = { hadith: new Set(), bb: new Set() }
  for (const m of JSON.stringify([BOXES2, prayers]).matchAll(new RegExp(`${TEXTS2_KEY}/(hadith|bb)/(\\w+)#`, 'g'))) named[m[1]].add(m[2])
  const keep = (o, set) => Object.fromEntries(Object.entries(o).filter(([k]) => set.has(k)))
  return {
    v: 1,
    batch: 2,
    words: WORDS2,
    steps: [textsStep2({ hadith: keep(texts.hadith, named.hadith), bb: keep(texts.bb, named.bb) }), ...Object.entries(STEPS2).map(([k, d]) => stepOf(k, d, texts))],
    hadith: texts.rows,
    prayers,
  }
}
