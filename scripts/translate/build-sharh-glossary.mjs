// Item A2 of 1.3: the `sharh` section of the method-2 glossaries (scripts/translate/glossary/<lang>.json) for the 23
// reviewed languages: the recurring religious terms and formulas of HadeethEnc's Arabic explanations and benefits in
// the scope (counted by scripts/translate/sharh-scope.mjs's hadiths; the counts are in the README), each with the form
// our translation writes every time.
//
//   node scripts/translate/build-sharh-glossary.mjs [--dry-run]
//
// The form is taken from HadeethEnc's own human rows in the language where they exist, as the method-2 README did for
// the grade and takhrij terms: CANDIDATES lists the usual renderings of each term in each language (the first is ours
// when HadeethEnc has no witness); for every hadith whose Arabic explanation or benefits hold the term and whose row in
// the language has a human explanation, the builder counts the rows that use each candidate, and the most used becomes
// `render` (of the candidates within 90% of it, the first listed, so a fuller form is not lost to a part of it; a stem,
// marked ~, is never the rendering, only a form); the other candidates that HadeethEnc uses stay as `forms` (the checker accepts any). `hadeethenc` records
// the witness: the candidate, how many of how many rows use it, and the first five hadith ids. A term with no witness
// keeps the first candidate, `hadeethenc: null`. Every term is a draft (status draft, reviewer null): the independent
// reviewer settles them. The terms of the other sections are left as they are.
import fs from 'node:fs'
import path from 'node:path'
import { termOccurrences } from './check.mjs'
import { P } from './sources.mjs'
import { hadithRows, sharhLangs } from './sharh-scope.mjs'
import { C131 } from './sharh-candidates-131.mjs'

/** The terms: Arabic, its other forms, transliteration, English back-translation. */
export const TERMS = {
  allah: { ar: 'الله', translit: 'Allāh', back: 'Allah' },
  saw: { ar: 'صلى الله عليه وسلم', translit: 'ṣallā Allāhu ʿalayhi wa-sallam', back: 'peace and blessings of Allah be upon him (ﷺ)' },
  nabi: { ar: 'النبي', translit: 'al-nabiyy', back: 'the Prophet' },
  rasul: { ar: 'رسول الله', arForms: ['الرسول', 'رسوله'], translit: 'rasūl Allāh', back: 'the Messenger of Allah' },
  ra: { ar: 'رضي الله عنه', arForms: ['رضي الله عنها', 'رضي الله عنهما', 'رضي الله عنهم'], translit: 'raḍiya Allāhu ʿanhu', back: 'may Allah be pleased with him' },
  taala: { ar: 'تعالى', translit: 'taʿālā', back: 'the Exalted' },
  azza: { ar: 'عز وجل', translit: 'ʿazza wa-jall', back: 'the Mighty and Majestic' },
  subhanahu: { ar: 'سبحانه وتعالى', arForms: ['سبحانه'], translit: 'subḥānahu wa-taʿālā', back: 'Glorified and Exalted is He' },
  tabaraka: { ar: 'تبارك وتعالى', translit: 'tabāraka wa-taʿālā', back: 'Blessed and Exalted is He' },
  as: { ar: 'عليه السلام', arForms: ['عليهم السلام'], translit: 'ʿalayhi al-salām', back: 'peace be upon him' },
  salah: { ar: 'الصلاة', arForms: ['الصلوات'], translit: 'al-ṣalāh', back: 'the prayer' },
  zakah: { ar: 'الزكاة', translit: 'al-zakāh', back: 'zakah (obligatory alms)' },
  siyam: { ar: 'الصيام', arForms: ['الصوم'], translit: 'al-ṣiyām', back: 'fasting' },
  hajj: { ar: 'الحج', translit: 'al-ḥajj', back: 'Hajj' },
  umrah: { ar: 'العمرة', translit: 'al-ʿumrah', back: 'Umrah' },
  wudu: { ar: 'الوضوء', translit: 'al-wuḍūʾ', back: 'ablution' },
  ruku: { ar: 'الركوع', translit: 'al-rukūʿ', back: 'bowing (in prayer)' },
  sujud: { ar: 'السجود', translit: 'al-sujūd', back: 'prostration' },
  jannah: { ar: 'الجنة', translit: 'al-jannah', back: 'Paradise' },
  nar: { ar: 'النار', translit: 'al-nār', back: 'the Fire (Hell)' },
  qiyamah: { ar: 'يوم القيامة', translit: 'yawm al-qiyāmah', back: 'the Day of Resurrection' },
  akhirah: { ar: 'الآخرة', translit: 'al-ākhirah', back: 'the Hereafter' },
  dunya: { ar: 'الدنيا', translit: 'al-dunyā', back: 'this world' },
  quran: { ar: 'القرآن', translit: 'al-qurʾān', back: 'the Quran' },
  sunnah: { ar: 'السنة', translit: 'al-sunnah', back: 'the Sunnah' },
  islam: { ar: 'الإسلام', translit: 'al-islām', back: 'Islam' },
  iman: { ar: 'الإيمان', translit: 'al-īmān', back: 'faith' },
  muslim: { ar: 'المسلم', arForms: ['المسلمين', 'المسلمون', 'المسلمة'], translit: 'al-muslim', back: 'the Muslim' },
  mumin: { ar: 'المؤمن', arForms: ['المؤمنين', 'المؤمنون'], translit: 'al-muʾmin', back: 'the believer' },
  sahabah: { ar: 'الصحابة', translit: 'al-ṣaḥābah', back: 'the Companions' },
  dua: { ar: 'الدعاء', translit: 'al-duʿāʾ', back: 'supplication' },
  dhikr: { ar: 'الذكر', translit: 'al-dhikr', back: 'remembrance of Allah' },
  shaytan: { ar: 'الشيطان', translit: 'al-shayṭān', back: 'Satan' },
  malaikah: { ar: 'الملائكة', translit: 'al-malāʾikah', back: 'the angels' },
  ibadah: { ar: 'العبادة', arForms: ['العبادات'], translit: 'al-ʿibādah', back: 'worship' },
  shirk: { ar: 'الشرك', translit: 'al-shirk', back: 'associating partners with Allah' },
  tawhid: { ar: 'التوحيد', translit: 'al-tawḥīd', back: 'the Oneness of Allah' },
  tawbah: { ar: 'التوبة', translit: 'al-tawbah', back: 'repentance' },
  sadaqah: { ar: 'الصدقة', translit: 'al-ṣadaqah', back: 'charity' },
  masjid: { ar: 'المسجد', translit: 'al-masjid', back: 'the mosque' },
  ummah: { ar: 'هذه الأمة', arForms: ['أمته'], translit: 'al-ummah', back: 'the Ummah (the Prophet’s nation)' },
  ajr: { ar: 'الأجر', arForms: ['الثواب'], translit: 'al-ajr', back: 'the reward' },
}

const K = Object.keys(TERMS)
/** Per language, per term (in TERMS order): the candidate renderings, ours first. */
const C = {
  en: [['Allah'], ['peace and blessings be upon him', 'ﷺ'], ['Prophet'], ['Messenger'], ['may Allah be pleased with'], ['the Almighty', 'Exalted'], ['the Mighty and Majestic', 'Almighty', 'Glorified and Exalted'], ['Glorified and Exalted', 'Glory be to Him', 'Almighty'], ['Blessed and Exalted', 'Almighty'], ['peace be upon him', 'peace be upon them'], ['prayer'], ['Zakah', 'Zakat'], ['fasting', 'fast'], ['Hajj'], ['Umrah'], ['ablution', 'wudu'], ['bowing', 'rukū'], ['prostration', '~prostrat'], ['Paradise'], ['Hellfire', 'Fire'], ['Day of Judgment', 'Day of Resurrection'], ['Hereafter'], ['worldly life', 'this world', 'worldly'], ['Qur’an', "Qur'an", 'Quran'], ['Sunnah'], ['Islam'], ['faith', 'Iman'], ['Muslim'], ['believer'], ['Companions'], ['supplication', 'du‘a', "du'a"], ['remembrance', 'dhikr'], ['Satan', 'devil', 'Shaytan'], ['angels'], ['worship'], ['polytheism', 'shirk'], ['monotheism', 'Tawhid', 'tawhīd'], ['repentance'], ['charity', 'sadaqah'], ['mosque'], ['Ummah', 'nation', 'community'], ['reward']],
  fr: [['Allah'], ['sur lui la paix et le salut', 'paix et salut sur lui', 'ﷺ'], ['Prophète'], ['Messager'], ["qu'Allah l'agrée", 'qu’Allah l’agrée', "l'agrée", 'l’agrée'], ['Exalté soit-Il', 'Exalté', 'Très-Haut'], ['Puissant et Majestueux', 'Puissance et la Grandeur', 'Exalté'], ['Gloire et Pureté à Lui', 'Pureté à Lui', 'Exalté soit-Il', 'Gloire'], ['Béni et Exalté soit-Il', 'Béni', 'Exalté'], ['paix sur lui', 'sur lui la paix'], ['prière'], ['aumône légale', 'Zakât', 'zakat'], ['jeûne', '~jeûn'], ['pèlerinage', 'Hajj'], ['petit pèlerinage', 'Umrah', 'pèlerinage'], ['ablutions', 'ablution'], ['inclinaison', '~inclin'], ['prosternation', '~prostern'], ['Paradis'], ['Enfer', 'Feu'], ['Jour de la Résurrection', 'Résurrection'], ['au-delà'], ['bas-monde', 'bas monde', 'ici-bas'], ['Coran'], ['Sounna', 'Sunna', 'tradition prophétique', 'tradition'], ['Islam'], ['foi'], ['musulman'], ['croyant'], ['Compagnons'], ['invocation'], ['évocation', 'rappel', 'dhikr'], ['Diable', 'Satan'], ['anges'], ['adoration', 'culte'], ['polythéisme', 'association'], ['monothéisme', 'Unicité'], ['repentir'], ['aumône'], ['mosquée'], ['communauté', 'Umma', 'nation'], ['récompense']],
  es: [['Al-lah', 'Alá', 'Allah'], ['la paz y las bendiciones', 'paz y bendiciones', 'ﷺ'], ['Profeta'], ['Mensajero'], ['complacido con', 'complacido'], ['Altísimo', 'Enaltecido', 'Exaltado'], ['Poderoso y Majestuoso', 'Exaltado', 'Altísimo'], ['Glorificado y Exaltado', 'Alabado', 'Glorificado'], ['bendito y exaltado sea', 'Bendito y Exaltado', 'Bendito'], ['la paz sea con él', 'paz sea con'], ['oración', 'rezo'], ['azaque', 'zakat'], ['ayuno', '~ayun'], ['peregrinación', 'hayy'], ['umrah', 'peregrinación menor'], ['ablución'], ['inclinación', 'ruku'], ['postración', '~postra'], ['Paraíso'], ['Fuego', 'Infierno'], ['Día del Juicio', 'Día de la Resurrección'], ['otra vida', 'Más Allá'], ['esta vida', 'vida mundanal', 'mundo'], ['Corán'], ['Sunna', 'sunnah'], ['islam'], ['fe'], ['musulmán', 'musulmanes', '~musulm'], ['creyente'], ['compañeros'], ['súplica', 'suplica'], ['recuerdo', 'dhikr', 'mención'], ['Satán', 'demonio', 'Shaitán'], ['ángeles'], ['adoración'], ['idolatría', 'politeísmo', 'asociar'], ['monoteísmo', 'unicidad'], ['arrepentimiento'], ['caridad', 'limosna', 'sadaqa'], ['mezquita'], ['nación', 'comunidad', 'umma'], ['recompensa']],
  pt: [['Allah'], ['a paz e as bênçãos', 'paz e bênçãos', 'ﷺ'], ['Profeta'], ['Mensageiro'], ['satisfeito com', 'satisfeito'], ['Altíssimo', 'Exaltado'], ['Todo-Poderoso', 'Majestoso', 'Exaltado'], ['Glorificado e Exaltado', 'Glorificado', 'Altíssimo'], ['Abençoado e Exaltado', 'Abençoado', 'Altíssimo'], ['a paz esteja com ele', 'paz esteja'], ['oração', 'swaláh'], ['zakat', 'zakah', 'caridade obrigatória'], ['jejum', '~jejua'], ['Hajj', 'peregrinação'], ['Umrah'], ['ablução'], ['inclinação', 'curvatura', 'rukú'], ['prostração', '~prostra'], ['Paraíso'], ['Inferno', 'Fogo'], ['Dia do Juízo', 'Dia da Ressurreição'], ['outra vida', 'Derradeira Vida', 'Além'], ['vida mundana', 'mundo', 'vida terrena'], ['Alcorão'], ['Sunnah'], ['Islam', 'Isslam', 'Islão'], ['fé'], ['muçulmano', '~muçulman'], ['crente'], ['companheiros'], ['súplica'], ['recordação', 'dhikr', 'lembrança'], ['Satanás', 'Satã', 'diabo'], ['anjos'], ['adoração'], ['politeísmo', 'shirk', 'idolatria'], ['monoteísmo', 'unicidade'], ['arrependimento'], ['caridade', 'esmola'], ['mesquita'], ['nação', 'comunidade', 'ummah'], ['recompensa']],
  it: [['Allah'], ['la pace e la benedizione di Allah siano su di lui', 'pace e benedizione', 'ﷺ'], ['Profeta'], ['Messaggero'], ['si compiaccia', 'compiaccia'], ["l'Altissimo", 'Altissimo', "l'Elevato", 'Elevato'], ['Potente e Maestoso', 'Maestoso', 'Altissimo'], ['Gloria a Lui', 'Glorificato ed Elevato', 'Gloria'], ['Benedetto ed Elevato', 'Benedetto'], ['la pace sia su di lui', 'pace su di lui'], ['preghiera', '~preghier'], ['zakāh', 'zakat', 'tributo', 'elemosina obbligatoria'], ['digiuno', '~digiun'], ['pellegrinaggio', 'Hajj'], ['Umrah', 'pellegrinaggio minore'], ['abluzione'], ['inchino'], ['prosternazione', '~prostern'], ['Paradiso'], ['Fuoco', 'Inferno'], ['Giorno della Resurrezione', 'Giorno del Giudizio'], ['Aldilà', 'vita ultima', 'altra vita'], ['vita terrena', 'mondo terreno', 'mondo'], ['Corano'], ['Sunnah', 'tradizione profetica'], ['Islam'], ['fede'], ['musulmano', '~musulman'], ['credente', 'fedele', '~credent', '~fedel'], ['Compagni'], ['invocazione', 'supplica', '~invocazion'], ['ricordo', 'menzione', 'dhikr', 'lode'], ['Satana', 'diavolo'], ['angeli'], ['adorazione', 'culto'], ['idolatria', 'politeismo', 'associazione'], ['monoteismo', 'unicità'], ['pentimento'], ['elemosina', 'carità'], ['moschea'], ['comunità', 'ummah', 'ùmmah'], ['ricompensa']],
  de: [['Allah'], ['Allahs Segen und Frieden auf ihm', 'Segen und Frieden', 'ﷺ'], ['Prophet'], ['Gesandte'], ['möge Allah mit ihm zufrieden sein', 'zufrieden sein', 'zufrieden'], ['der Erhabene', 'Erhaben'], ['der Mächtige und Majestätische', 'Mächtig und Majestätisch', 'Mächtig'], ['gepriesen und erhaben', 'Gepriesen'], ['segensreich und erhaben', 'Segensreich'], ['Friede sei auf ihm', 'Friede sei'], ['Gebet'], ['Zakah', 'Zakat', 'Pflichtabgabe'], ['Fasten'], ['Hadsch', 'Hajj', 'Pilgerfahrt'], ['Umra', 'Umrah', 'kleine Pilgerfahrt'], ['Gebetswaschung', 'rituelle Waschung'], ['Verbeugung'], ['Niederwerfung'], ['Paradies'], ['Höllenfeuer', 'Feuer', 'Hölle'], ['Tag der Auferstehung', 'Tages der Auferstehung', 'Auferstehung'], ['Jenseits', 'jenseitig'], ['Diesseits', 'diesseitig'], ['Koran', 'Quran'], ['Sunna', 'Sunnah'], ['Islam'], ['Glaube', 'gläubig'], ['Muslim'], ['Gläubige'], ['Gefährten'], ['Bittgebet'], ['Gedenken', 'Dhikr'], ['Satan', 'Schaitan', 'Schaytan'], ['Engel'], ['Anbetung', 'Gottesdienst'], ['Götzendienst', 'Schirk', 'Beigesellung'], ['Tauhid', 'Monotheismus', 'Einheit Allahs'], ['Reue'], ['Spende', 'Almosen', 'Sadaqa'], ['Moschee'], ['Gemeinschaft', 'Umma'], ['Lohn', 'Belohnung']],
  ms: [['Allah'], ['ﷺ', 'sallallahu alaihi wasallam', 'selawat dan salam'], ['Nabi'], ['Rasulullah', 'Rasul'], ['semoga Allah meredhainya', 'radhiallahu'], ['Taala', "Ta'ala", 'Yang Maha Tinggi'], ['Yang Maha Perkasa lagi Maha Agung', 'Azza wa Jalla', 'Maha Agung'], ['Maha Suci', 'Subhanahu wa Taala'], ['Maha Memberkati lagi Maha Tinggi', 'Maha Memberkati'], ['alaihissalam'], ['solat'], ['zakat'], ['puasa'], ['haji'], ['umrah'], ['wuduk', 'wudhu'], ['rukuk'], ['sujud'], ['syurga'], ['neraka', 'api'], ['Hari Kiamat', 'kiamat'], ['akhirat'], ['dunia'], ['al-Quran'], ['sunnah'], ['Islam'], ['iman'], ['Muslim'], ['mukmin', 'beriman'], ['sahabat'], ['doa'], ['zikir'], ['syaitan'], ['malaikat'], ['ibadah'], ['syirik'], ['tauhid'], ['taubat'], ['sedekah'], ['masjid'], ['umat'], ['pahala', 'ganjaran']],
  id: [['Allah'], ['ṣallallāhu', 'ﷺ', 'shallallahu'], ['Nabi'], ['Rasulullah', 'Rasul'], ['raḍiyallāhu', 'radhiyallahu'], ["Ta'ālā", "Ta'ala", 'ﷻ'], ["'azza wa jalla", 'ﷻ', 'jalla'], ["subḥānahu wa ta'ālā", 'Mahasuci', 'subḥānahu'], ["tabāraka wa ta'ālā", 'Mahasuci', 'tabāraka'], ["'alaihissalām", 'alaihissalam'], ['salat', 'shalat'], ['zakat'], ['puasa'], ['haji'], ['umrah'], ['wudu', 'berwudu'], ['rukuk'], ['sujud'], ['surga'], ['neraka'], ['hari kiamat', 'kiamat'], ['akhirat'], ['dunia'], ["Al-Qur'an", 'al-Qur'], ['sunnah', 'sunah'], ['Islam'], ['iman', 'keimanan', 'beriman'], ['muslim'], ['mukmin', 'beriman'], ['sahabat'], ['doa'], ['zikir'], ['setan'], ['malaikat'], ['ibadah'], ['syirik', 'kesyirikan'], ['tauhid'], ['tobat', 'taubat'], ['sedekah'], ['masjid'], ['umat'], ['pahala']],
  tr: [['Allah'], ['sallallahu aleyhi ve sellem', 'ﷺ'], ['Nebi', 'Peygamber'], ['Rasûlullah', 'Resûlullah', 'Rasul'], ['radıyallahu', 'Allah ondan razı olsun'], ['Teâlâ', 'Yüce'], ['azze ve celle', 'Aziz ve Celil', 'Yüce'], ['Sübhânehu ve Teâlâ', 'münezzeh', 'Yüce'], ['Tebâreke ve Teâlâ', 'Yüce'], ['aleyhisselam'], ['namaz'], ['zekât', 'zekat'], ['oruç'], ['hac'], ['umre'], ['abdest'], ['rükû', 'rüku'], ['secde'], ['cennet'], ['cehennem', 'ateş'], ['kıyamet'], ['ahiret', 'âhiret'], ['dünya'], ["Kur'an", 'Kur’an'], ['sünnet'], ['İslam', 'İslâm'], ['iman'], ['Müslüman'], ['mümin', "mü'min"], ['sahabe', 'ashab'], ['dua'], ['zikir', 'zikr'], ['şeytan'], ['melek'], ['ibadet'], ['şirk'], ['tevhid', 'tevhit'], ['tövbe', 'tevbe'], ['sadaka'], ['mescid', 'cami'], ['ümmet'], ['sevap', 'ecir', 'mükâfat']],
  az: [['Allah'], ['ﷺ', 'salavatı və salamı', 'salavat'], ['Peyğəmbər'], ['Rəsulu', 'Rəsulullah', 'Elçi'], ['Allah ondan razı olsun', 'razı olsun'], ['Uca', 'Təala'], ['Qüdrət və Cəlal sahibi', 'Cəlal sahibi', 'Uca'], ['Pak və Uca', 'Pakdır', 'Uca'], ['Mübarək və Uca', 'Uca'], ['ona salam olsun', 'əleyhissəlam'], ['namaz'], ['zəkat'], ['oruc'], ['həcc'], ['ümrə'], ['dəstəmaz'], ['rüku', 'rükü'], ['səcdə'], ['Cənnət'], ['Cəhənnəm', 'atəş'], ['Qiyamət'], ['axirət'], ['dünya'], ['Quran'], ['sünnə', 'sünnət'], ['İslam'], ['iman'], ['müsəlman'], ['mömin'], ['səhabə'], ['dua'], ['zikr'], ['şeytan'], ['mələk'], ['ibadət'], ['şirk'], ['tövhid'], ['tövbə'], ['sədəqə'], ['məscid'], ['ümmət'], ['savab', 'əcr', 'mükafat']],
  uz: [['Аллоҳ'], ['соллаллоҳу алайҳи ва саллам', 'соллаллоҳу алайҳи васаллам', 'ﷺ'], ['Набий', 'Пайғамбар'], ['Расулуллоҳ', 'Расул'], ['розияллоҳу', 'разияллоҳу', 'Аллоҳ ундан рози бўлсин'], ['таоло', 'Таъоло'], ['азза ва жалла', 'Азиз ва Жалил', 'таоло'], ['субҳонаҳу ва таоло', 'пок', 'таоло'], ['табарока ва таоло', 'таоло'], ['алайҳиссалом'], ['намоз'], ['закот'], ['рўза'], ['ҳаж'], ['умра'], ['таҳорат'], ['рукуъ', 'руку'], ['сажда'], ['жаннат'], ['дўзах', 'олов'], ['қиёмат'], ['охират'], ['дунё'], ['Қуръон'], ['суннат', 'сунна'], ['Ислом'], ['иймон'], ['мусулмон'], ['мўмин'], ['саҳоба'], ['дуо'], ['зикр'], ['шайтон'], ['фаришта'], ['ибодат'], ['ширк'], ['тавҳид'], ['тавба'], ['садақа'], ['масжид'], ['уммат'], ['савоб', 'ажр', 'мукофот']],
  ru: [['Аллах'], ['да благословит его Аллах и приветствует', 'ﷺ', 'мир ему и благословение'], ['Пророк'], ['Посланник'], ['да будет доволен им Аллах', 'доволен'], ['Всевышний', '~Всевышн'], ['Велик он и Славен', 'Всемогущий', '~Всемогущ', 'Велик'], ['Пречист он и Возвышен', 'Пречистый', '~Пречист', 'Всевышний', '~Всевышн'], ['Благословен он и Возвышен', 'Всеблагой', '~Всеблаг', 'Всевышний', '~Всевышн'], ['мир ему'], ['молитва', '~молитв', 'намаз'], ['закят'], ['пост'], ['хадж'], ['умра', '~умр'], ['омовение', '~омовени'], ['поясной поклон', 'поясного поклона', 'поклон'], ['земной поклон', 'земного поклона', 'поклон'], ['Рай', 'Рая', 'Раю', 'Раем'], ['Огонь', 'Огня', 'Огнём', 'Огне', '~Адск'], ['Судный день', 'Судного дня', 'День воскресения', '~Судн'], ['вечная жизнь', 'вечной жизни', 'Последней жизни', '~вечн', '~загробн'], ['мирская жизнь', 'мирской жизни', 'этом мире', 'земной жизни', '~мирск'], ['Коран'], ['Сунна', '~Сунн'], ['Ислам'], ['вера', 'веры', 'вере', 'веру', 'верой', 'иман'], ['мусульманин', '~мусульман'], ['верующий', '~верующ'], ['сподвижник'], ['мольба', '~мольб', 'дуа'], ['поминание', '~поминани', 'зикр'], ['шайтан', '~сатан'], ['ангел'], ['поклонение', '~поклонени'], ['многобожие', '~многобожи', '~сотоварищ', 'ширк'], ['единобожие', '~единобожи', 'таухид'], ['покаяние', '~покаяни'], ['милостыня', '~милостын', '~садак'], ['мечеть', '~мечет'], ['община', '~общин', '~умм'], ['награда', '~наград', '~воздаяни']],
  bs: [['Allah'], ['sallallahu alejhi ve sellem', 'ﷺ'], ['Vjerovjesnik', 'Poslanik'], ['Allahov Poslanik', 'Poslanik', 'Poslanika'], ['radijallahu', 'neka je Allah zadovoljan'], ['Uzvišeni'], ['Silni i Veličanstveni', 'Uzvišeni', 'Veličanstveni'], ['Slavljen i Uzvišen', 'Slavljen', 'Uzvišeni'], ['Blagoslovljen i Uzvišen', 'Blagoslovljen', 'Uzvišeni'], ['alejhis-selam', 'alejhisselam', 'mir neka je na njega'], ['namaz'], ['zekat'], ['post'], ['hadž'], ['umra', '~umr'], ['abdest'], ["ruku'", 'ruku'], ['sedžda', '~sedžd'], ['Džennet'], ['Džehennem', 'Vatra', '~vatr'], ['Sudnji dan', 'Sudnjem danu', 'Sudnjeg dana', '~Sudnj'], ['ahiret', 'budući svijet', 'onaj svijet'], ['dunjaluk', 'ovaj svijet', 'ovom svijetu'], ["Kur'an", 'Kur’an'], ['sunnet', '~sunn'], ['islam'], ['iman', 'vjerovanje', '~vjer'], ['musliman', 'muslimani', 'muslim'], ['vjernik', '~vjernic'], ['ashabi', 'ashab', '~drugov'], ['dova', '~dov'], ['zikr', '~spominj'], ['šejtan'], ['melek', 'meleki', '~melec'], ['ibadet'], ['širk', '~idolopoklon'], ['tevhid', 'jednoboštvo', 'monoteizam'], ['pokajanje', 'tevba', '~pokajanj', '~tevb'], ['sadaka', 'milostinja', '~sadak', '~milostinj'], ['džamija', 'mesdžid', '~džamij'], ['ummet'], ['nagrada', 'sevap', '~nagrad']],
  tl: [['Allāh', 'Allah'], ['basbasan siya ni Allāh at pangalagaan', 'pangalagaan', 'ﷺ'], ['Propeta'], ['Sugo'], ['malugod si Allāh', 'malugod si Allah', 'malugod'], ['pagkataas-taas', 'Napakataas'], ['kapita-pitagan', 'kamahal-mahalan', 'pagkataas-taas'], ['kaluwalhatian', 'napakamaluwalhati', 'pagkataas-taas'], ['napakamapagpala', 'pagkataas-taas'], ['sumakanya ang pangangalaga', 'pangangalaga', 'sumakanya'], ['dasal', 'ṣalāh', 'pagdarasal'], ['zakāh', 'zakat'], ['pag-aayuno', 'ayuno'], ['ḥajj', 'hajj'], ['umrah'], ["wuḍū'", 'wuḍū', 'paghuhugas'], ['pagyuko', 'yuko'], ['pagpapatirapa', 'patirapa'], ['Paraiso'], ['Impiyerno', 'Apoy'], ['Araw ng Pagbangon', 'Pagbangon', 'Araw ng Pagkabuhay'], ['kabilang-buhay', 'Kabilang Buhay'], ['mundo'], ["Qur'ān", "Qur'an"], ['sunnah'], ['Islām', 'Islam'], ['pananampalataya'], ['Muslim'], ['mananampalataya'], ['kasamahan'], ['panalangin', 'pagdalangin'], ['pag-alaala', 'dhikr', 'pagbanggit'], ['demonyo', 'Satanas'], ['anghel'], ['pagsamba'], ['shirk', 'pagtatambal'], ['tawḥīd', 'tawhid'], ['pagbabalik-loob'], ['kawanggawa', 'ṣadaqah'], ['masjid', 'moske'], ['kalipunan', 'ummah'], ['gantimpala', 'pabuya']],
  vi: [['Allah'], ['cầu xin Allah ban bình an và phúc lành cho Người', 'ﷺ', 'cầu xin bình an'], ['Nabi', 'Thiên Sứ'], ['Thiên Sứ', 'Sứ Giả', 'Rasul'], ['cầu xin Allah hài lòng', 'hài lòng'], ['Tối Cao', 'Đấng Tối Cao'], ['Đấng Toàn Năng', 'Toàn Năng', 'Tối Cao'], ['Quang Minh', 'Tối Cao', 'Toàn Năng'], ['Ân Phúc', 'Tối Cao'], ['cầu xin bình an cho Người', 'bình an'], ['Salah', 'lễ nguyện', 'dâng lễ'], ['Zakah', 'Zakat'], ['nhịn chay', 'chay'], ['Hajj', 'hành hương'], ["'Umrah", 'Umrah'], ['Wudu', 'tiểu tịnh', 'rửa'], ['cúi', 'Ruku'], ['quỳ lạy', 'lạy', 'Sujud'], ['Thiên Đàng'], ['Hỏa Ngục'], ['Ngày Phán Xét', 'Ngày Phục Sinh', 'Phục Sinh'], ['Đời Sau'], ['trần gian', 'thế gian', 'thế giới trần tục'], ["Qur'an", 'Kinh Qur'], ['Sunnah'], ['Islam'], ['đức tin', 'Iman'], ['Muslim'], ['người có đức tin', 'có đức tin', 'tín đồ'], ['Sahabah', 'bạn đạo'], ['cầu xin', 'cầu nguyện', 'Du-a'], ['tụng niệm', 'Zikr', 'tán dương'], ['Shaytan', 'Satan'], ['Thiên Thần'], ['thờ phượng'], ['Shirk', 'tổ hợp'], ['Tawhid', 'độc tôn'], ['sám hối', 'hối cải'], ['bố thí', 'Sadaqah', 'từ thiện'], ['Masjid', 'thánh đường'], ['cộng đồng', 'Ummah'], ['ân thưởng', 'phần thưởng', 'thưởng']],
  sw: [['Mwenyezi Mungu', 'Allah'], ['rehema na amani ziwe juu yake', 'amani ziwe juu yake', 'ﷺ'], ['Mtume'], ['Mtume', 'Mjumbe'], ['Allah awe radhi', 'radhi naye', 'radhi'], ['Mtukufu'], ['Mwenye nguvu na Mtukufu', 'Mtukufu'], ['Ametakasika', 'Mtukufu'], ['Mwenye baraka', 'kutukuka', 'Mtukufu'], ['amani iwe juu yake', 'amani iwe'], ['swala', 'swali'], ['zaka'], ['swaumu', 'kufunga', 'funga'], ['hija'], ['umra'], ['udhu'], ['rukuu'], ['sijida', 'kusujudu', 'sujudu'], ['pepo'], ['moto'], ['Kiyama'], ['akhera', 'akhira'], ['dunia'], ["Qur'ani", 'Qur’ani', 'Kurani'], ['sunna'], ['Uislamu', 'Islamu'], ['imani'], ['muislamu', 'waislamu'], ['muumini', 'waumini'], ['maswahaba', 'swahaba'], ['dua'], ['kumtaja', 'dhikri', 'utajo'], ['shetani', 'shaitani'], ['malaika'], ['ibada'], ['ushirikina', 'shirki'], ['tauhidi', 'tawhidi'], ['toba', 'tauba'], ['sadaka'], ['msikiti', 'misikiti'], ['umma'], ['malipo', 'thawabu', 'ujira']],
  bn: [['আল্লাহ'], ['সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম', 'সাল্লাল্লাহু', 'ﷺ'], ['নবী'], ['রাসূল'], ['রাদিয়াল্লাহু'], ['তা‘আলা', "তা'আলা", 'তাআলা', 'মহান'], ['আযযা ওয়া জাল্লা', 'মহান', 'তা‘আলা'], ['সুবহানাহু ওয়া তা‘আলা', 'সুবহানাহু', 'মহান'], ['তাবারাকা ওয়া তা‘আলা', 'মহান'], ['আলাইহিস সালাম', 'আলাইহিস'], ['সালাত', 'নামায', 'নামাজ'], ['যাকাত'], ['সিয়াম', 'সাওম', 'রোযা', 'রোজা'], ['হজ'], ['উমরা'], ['অযু', 'ওযু', 'অজু'], ['রুকু'], ['সেজদা', 'সিজদা'], ['জান্নাত'], ['জাহান্নাম'], ['কিয়ামত'], ['আখিরাত'], ['দুনিয়া'], ['কুরআন'], ['সুন্নাহ', 'সুন্নাত', 'সুন্নত'], ['ইসলাম'], ['ঈমান'], ['মুসলিম'], ['মুমিন'], ['সাহাবী', 'সাহাবা'], ['দো‘আ', 'দোআ', 'দু‘আ', 'দোয়া'], ['যিকির'], ['শয়তান'], ['ফেরেশতা', 'মালাইকা'], ['ইবাদত'], ['শির্ক', 'শিরক'], ['তাওহীদ'], ['তাওবা'], ['সদকা', 'সাদাকা', 'দান'], ['মসজিদ'], ['উম্মত'], ['সাওয়াব', 'প্রতিদান']],
  hi: [['अल्लाह'], ['सल्लल्लाहु अलैहि व सल्लम', 'अलैहि व सल्लम', 'ﷺ'], ['नबी'], ['रसूल'], ['रज़ियल्लाहु', 'अल्लाह उससे प्रसन्न हो'], ['सर्वशक्तिमान', 'महान', 'उच्च'], ['सर्वशक्तिमान एवं महिमावान', 'सर्वशक्तिमान', 'महान'], ['पवित्र एवं महान', 'पवित्र', 'महान'], ['बरकत वाला एवं महान', 'महान', 'उच्च'], ['अलैहिस्सलाम'], ['नमाज़', 'नमाज'], ['ज़कात'], ['रोज़ा', 'रोज़े'], ['हज'], ['उमरा'], ['वज़ू'], ['रुकू'], ['सजदा', 'सजदे'], ['जन्नत'], ['जहन्नम'], ['क़यामत', 'कयामत'], ['आख़िरत', 'आखिरत'], ['दुनिया'], ['क़ुरआन', 'कुरआन'], ['सुन्नत'], ['इस्लाम'], ['ईमान'], ['मुसलमान'], ['मोमिन', '~ईमान वाल'], ['सहाबा'], ['दुआ'], ['ज़िक्र', 'जिक्र'], ['शैतान'], ['फ़रिश्ते', 'फ़रिश्तों', '~फ़रिश्त', '~फरिश्त'], ['इबादत'], ['शिर्क'], ['एकेश्वरवाद', 'तौहीद'], ['तौबा'], ['सदक़ा', 'सदका', 'दान'], ['मस्जिद'], ['उम्मत'], ['प्रतिफल', 'सवाब', 'पुण्य']],
  ur: [['اللہ'], ['ﷺ', 'صلی اللہ علیہ وسلم'], ['نبی'], ['رسول'], ['رضی اللہ'], ['تعالیٰ', 'تعالی'], ['عز و جل', 'عزوجل', 'تعالیٰ', 'تعالی'], ['سبحانہ و تعالیٰ', 'سبحانہ', 'تعالیٰ', 'تعالی'], ['تبارک و تعالیٰ', 'تبارک', 'تعالیٰ', 'تعالی'], ['علیہ السلام', 'علیہم السلام'], ['نماز'], ['زکوٰۃ', 'زکاۃ'], ['روزہ', 'روزے'], ['حج'], ['عمرہ'], ['وضو'], ['رکوع'], ['سجدہ', 'سجدے'], ['جنت'], ['جہنم', 'آگ', 'دوزخ'], ['قیامت'], ['آخرت'], ['دنیا'], ['قرآن'], ['سنت'], ['اسلام'], ['ایمان'], ['مسلمان'], ['مومن', 'مؤمن'], ['صحابہ', 'صحابی'], ['دعا'], ['ذکر'], ['شیطان'], ['فرشتے', 'فرشتوں', '~فرشت'], ['عبادت'], ['شرک'], ['توحید'], ['توبہ'], ['صدقہ'], ['مسجد'], ['امت'], ['اجر', 'ثواب']],
  fa: [['الله', 'خداوند'], ['صلی الله علیه وسلم', 'ﷺ'], ['پیامبر'], ['رسول الله', 'رسول'], ['رضی الله'], ['متعال', 'تعالی'], ['عزوجل', 'عز و جل', 'متعال'], ['سبحانه و تعالی', 'سبحانه', 'متعال'], ['تبارک و تعالی', 'تبارک', 'متعال'], ['علیه السلام', 'علیهم السلام'], ['نماز'], ['زکات'], ['روزه'], ['حج'], ['عمره'], ['وضو'], ['رکوع'], ['سجده'], ['بهشت'], ['دوزخ', 'آتش', 'جهنم'], ['قیامت'], ['آخرت'], ['دنیا'], ['قرآن'], ['سنت'], ['اسلام'], ['ایمان'], ['مسلمان'], ['مؤمن', 'مومن'], ['صحابه', 'اصحاب'], ['دعا'], ['ذکر'], ['شیطان'], ['فرشتگان', 'فرشته', 'ملائکه'], ['عبادت'], ['شرک'], ['توحید'], ['توبه'], ['صدقه'], ['مسجد'], ['امت'], ['پاداش', 'اجر', 'ثواب']],
  ja: [['アッラー'], ['アッラーの祝福と平安あれ', '祝福と平安', 'ﷺ'], ['預言者'], ['使徒'], ['ご満悦', '満悦'], ['至高なる', '至高者', '至高'], ['偉大にして威厳あるお方', '偉大', '至高'], ['至高', '称え', '清浄'], ['祝福に満ち', '至高'], ['平安あれ', '彼に平安'], ['礼拝'], ['ザカート', '浄財'], ['斎戒', '断食'], ['ハッジ', '大巡礼', '巡礼'], ['ウムラ', '小巡礼'], ['ウドゥー', '小浄', '清め'], ['ルクーゥ', 'ルクーウ', 'お辞儀', '立礼'], ['サジダ', '平伏', '跪拝'], ['天国', '楽園'], ['地獄', '業火', '火獄'], ['審判の日', '復活の日'], ['来世'], ['現世'], ['クルアーン'], ['スンナ'], ['イスラーム'], ['信仰', 'イーマーン'], ['ムスリム'], ['信仰者', '信者'], ['教友', 'サハーバ'], ['ドゥアー', '祈願', '祈り'], ['ズィクル', '念唱', '唱念', '唱え'], ['シャイターン', '悪魔'], ['天使'], ['崇拝', 'イバーダ', '信仰行為'], ['シルク', '多神崇拝', '並置'], ['タウヒード', '唯一性'], ['悔悟', 'タウバ', '悔い改め'], ['サダカ', '施し', '喜捨'], ['モスク', 'マスジド'], ['ウンマ', '共同体'], ['報奨', '褒美', '報い']],
  zh: [['真主', '安拉'], ['愿主福安之', '愿真主赐他平安', 'ﷺ'], ['先知'], ['使者'], ['愿主喜悦之', '愿主喜悦他', '愿主喜悦', '喜悦'], ['清高的', '至高', '清高'], ['尊大的', '尊严', '伟大'], ['赞颂', '清高', '超绝'], ['多福', '清高'], ['愿主赐他平安', '平安'], ['礼拜', '拜功'], ['天课'], ['斋戒', '封斋'], ['朝觐', '正朝'], ['副朝'], ['小净'], ['鞠躬'], ['叩头', '叩拜'], ['乐园', '天堂'], ['火狱', '火刑'], ['复生日', '审判日', '末日'], ['后世'], ['今世', '现世'], ['古兰经'], ['圣行', '逊奈', '圣训'], ['伊斯兰'], ['信仰', '伊玛尼'], ['穆斯林'], ['信士'], ['圣门弟子', '弟子'], ['祈祷', '杜阿', '祈求'], ['记念', '赞念'], ['恶魔', '撒旦', '魔鬼'], ['天使', '天仙'], ['崇拜', '功修', '拜主'], ['以物配主', '举伴'], ['认主独一', '独一'], ['忏悔', '讨白', '悔罪'], ['施舍', '施济'], ['清真寺'], ['稳麦', '民族', '教民', '乌玛'], ['回赐', '报酬', '报赏', '奖赏']],
  th: [['อัลลอฮฺ', 'อัลลอฮ์'], ['ขอพรและความสันติจงมีแด่ท่าน', 'ศ็อลลัลลอฮุอะลัยฮิวะสัลลัม', 'ﷺ'], ['นบี'], ['ศาสนทูต', 'รอซูล', 'เราะสูล'], ['ขออัลลอฮฺทรงพอพระทัย', 'ทรงพอพระทัย', 'เราะฎิยัลลอฮุ'], ['ผู้ทรงสูงส่ง', 'สูงส่ง', 'ตะอาลา'], ['ผู้ทรงเกรียงไกร', 'ผู้ทรงยิ่งใหญ่', 'สูงส่ง'], ['มหาบริสุทธิ์', 'ผู้ทรงบริสุทธิ์', 'สูงส่ง'], ['ผู้ทรงจำเริญ', 'สูงส่ง'], ['ขอความสันติจงมีแด่ท่าน', 'อะลัยฮิสสลาม', 'ความสันติ'], ['ละหมาด'], ['ซะกาต'], ['ถือศีลอด', 'ศีลอด'], ['ฮัจญ์'], ['อุมเราะฮฺ', 'อุมเราะห์'], ['วุฎูอ์', 'น้ำละหมาด'], ['รุกูอ์', 'โค้ง'], ['สุญูด', 'สูญูด', 'กราบ'], ['สวรรค์'], ['นรก'], ['วันกิยามะฮฺ', 'กิยามะฮฺ', 'วันสิ้นโลก', 'วันแห่งการตัดสิน'], ['อาคิเราะฮฺ', 'โลกหน้า', 'ปรโลก'], ['ดุนยา', 'โลกนี้'], ['อัลกุรอาน', 'กุรอาน'], ['ซุนนะฮฺ', 'สุนนะฮฺ', 'ซุนนะห์'], ['อิสลาม'], ['อีมาน', 'ศรัทธา'], ['มุสลิม'], ['ผู้ศรัทธา', 'มุอ์มิน'], ['เศาะหาบะฮฺ', 'ซอฮาบะฮ์', 'สาวก'], ['ดุอาอ์', 'ขอดุอา', 'วิงวอน'], ['ซิกรุลลอฮฺ', 'รำลึก', 'ซิกรฺ'], ['ชัยฏอน', 'ชัยฎอน', 'มารร้าย'], ['มะลาอิกะฮฺ', 'มลาอิกะฮฺ', 'เทวทูต'], ['อิบาดะฮฺ', 'การเคารพภักดี', 'อิบาดะห์'], ['ชิรกฺ', 'การตั้งภาคี', 'ตั้งภาคี'], ['เตาฮีด', 'เอกภาพ'], ['เตาบะฮฺ', 'กลับเนื้อกลับตัว', 'สำนึกผิด'], ['ศอดะเกาะฮฺ', 'บริจาค', 'ทาน'], ['มัสยิด'], ['อุมมะฮฺ', 'ประชาชาติ'], ['ผลบุญ', 'รางวัล', 'ผลตอบแทน']],
}

Object.assign(C, C131) // 1.3.1: so yo ml ta am ps ha

const lc = (s) => s.toLocaleLowerCase()

/** The witnesses: for each term, the rows of the language that render it, by candidate. */
export async function buildSection(lang) {
  const cands = C[lang]
  if (!cands || cands.length !== K.length) throw new Error(`${lang}: ${cands?.length ?? 0} candidate lists for ${K.length} terms`)
  const { ar } = await hadithRows()
  const rows = new Map()
  for (const l of fs.readFileSync(P('data/processed/hadith.jsonl'), 'utf8').split('\n')) {
    if (!l.includes(`"lang":"${lang}"`)) continue
    const r = JSON.parse(l)
    if (r.lang === lang && r.hadeeth && r.explanation) rows.set(String(r.id), lc([r.explanation, ...(r.hints ?? [])].join('\n')))
  }
  const entries = K.map((k) => ({ key: k, kind: 'term', forms: [TERMS[k].ar, ...(TERMS[k].arForms ?? [])] }))
  const hasTerm = new Map()
  for (const id of rows.keys()) {
    const a = ar.get(id)
    if (!a) continue
    hasTerm.set(id, new Set(termOccurrences([a.explanation ?? '', ...(a.hints ?? [])].join('\n'), entries).flat().map((e) => e.key)))
  }
  const terms = {}
  for (const [i, k] of K.entries()) {
    const ids = [...rows.keys()].filter((id) => hasTerm.get(id)?.has(k)).sort((a, b) => Number(a) - Number(b))
    // a candidate marked ~ is a stem (it catches the inflected forms): accepted as a form, never the rendering written
    const counted = cands[i].map((c0) => {
      const c = c0.replace(/^~/, '')
      const w = ids.filter((id) => rows.get(id).includes(lc(c)))
      return { c, stem: c0.startsWith('~'), n: w.length, ids: w.slice(0, 5) }
    })
    // the most used word; a shorter candidate inside a longer one counts its rows too, so among those within 90% of the
    // most used the first of the list (the fuller form) is taken
    const words = counted.filter((x) => !x.stem)
    const top = Math.max(0, ...words.map((x) => x.n))
    const best = words.find((x) => top && x.n >= 0.9 * top) ?? { n: 0 }
    const render = best.n ? best.c : words[0].c
    const forms = counted.filter((x) => x.c !== render && (x.n > 0 || !best.n || x.c === 'ﷺ')).map((x) => x.c)
    terms[`s.${k}`] = {
      ar: TERMS[k].ar,
      ...(TERMS[k].arForms ? { arForms: TERMS[k].arForms } : {}),
      translit: TERMS[k].translit,
      render,
      ...(forms.length ? { forms } : {}),
      back: TERMS[k].back,
      hadeethenc: best.n ? { usage: best.c, n: best.n, of: ids.length, ids: best.ids } : null,
      status: 'draft',
    }
  }
  return {
    about: `Item A2 of 1.3 (add-on 0072-add160 §أ2; decisions-1.3 #49): the recurring religious terms and formulas of HadeethEnc's Arabic explanations and benefits, as our method-2 translation of «معناه» into this language writes them every time (data/method2/sharh/${lang}.json, checked by scripts/translate/sharh-check.mjs). «render» is the form written; «forms» the other forms the checker accepts. «hadeethenc» is the witness from HadeethEnc's own human rows in this language (scripts/translate/build-sharh-glossary.mjs): the rendering, in how many («n») of the rows whose Arabic holds the term («of»), and the first hadith ids; null where HadeethEnc has no row to witness it. A row where the Arabic word does not carry the term's sense (al-nar as an ordinary fire, al-sunnah as a year) names the term in its «termExceptions» with the reason. Draft, every term: the independent reviewer settles them.`,
    status: 'draft',
    reviewer: null,
    terms,
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dry = process.argv.includes('--dry-run')
  // SHARH_ONLY=so,yo limits the run to those languages, so the other glossaries are not rewritten
  for (const lang of (await sharhLangs()).filter((l) => !process.env.SHARH_ONLY || process.env.SHARH_ONLY.split(',').includes(l))) {
    const f = path.join(P('scripts/translate/glossary'), `${lang}.json`)
    const gl = JSON.parse(fs.readFileSync(f, 'utf8'))
    const section = await buildSection(lang)
    const witnessed = Object.values(section.terms).filter((t) => t.hadeethenc).length
    console.log(`${lang}: ${Object.keys(section.terms).length} terms, ${witnessed} witnessed by HadeethEnc; ${Object.entries(section.terms).filter(([, t]) => !t.hadeethenc).map(([k]) => k.slice(2)).join(' ') || 'all witnessed'}`)
    if (dry) continue
    gl.sharh = section
    fs.writeFileSync(f, JSON.stringify(gl, null, 1) + '\n')
  }
}
