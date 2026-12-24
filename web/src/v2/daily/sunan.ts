// The fard and the regular sunnahs (السنن الرواتب) under each prayer's name (add-on 0072-add59, Talal's choice of 1
// November 05:38, «النسخة الواضحة»): one small line, the sunnah before, the fard and the sunnah after, in the large
// «مواقيت اليوم» widget on iOS and Android and on the times page (PrayerTimes.tsx), the same words in both.
//   الفجر «قبلها ٢، الفرض ٢»، الظهر «قبلها ٤، الفرض ٤، بعدها ٢»، العصر «الفرض ٤»، المغرب «الفرض ٣، بعدها ٢»،
//   العشاء «الفرض ٤، بعدها ٢» (the add-on's «·» as a comma in Arabic, sunanSep below; each word before its number, as «الفرض ٤»
//   has it, since the council of 24 Dec 2026, its second list). No line for sunrise, the middle of the night or the last third.
//   No sunnah for Asr, none before Maghrib (11253 is not a ratiba).
// Friday (add-on 0072-add67 §1, correcting add59's «الجمعة بلا تغيير»): the Dhuhr row becomes «الجمعة» with «الفرض ٢، بعدها
// ٤» under it, and no «قبلها»: Abu Huraira's four after the Jumu'ah (HadeethEnc 65764, Muslim), and
// Ibn Umar's two after the Jumu'ah (3062). The other days keep «الظهر» and its line. Friday is the day's own weekday in
// the place's time zone (isFridayYmd), as the widgets' file and the times page count the day.
// The counts and their evidence (docs/SUNAN.md, from our data): Umm Habiba's twelve (HadeethEnc 65715, Muslim, its
// explanation names them), Aisha's four before Dhuhr and two before Fajr (11249, al-Bukhari), Ibn Umar's ten (3062,
// agreed upon), and Ibn Baz's fatwa 1432: «فالرواتب في الظهر ست أربعًا قبلها، وثنتين بعدها», «وصلاة أربع قبل العصر
// مستحبة، وليست راتبة». The numbers are written in the language's digits (num), the words from widget-strings.ts.
import type { Lang } from '../../../../shared/api'
import { WIDGET_STRINGS } from '../../native/widget-strings'
import { countSepOf } from '../../i18n/digits'
import { fill, num } from './format'
import fridayData from './sunan-friday.json'

export type SunanPrayer = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
export type SunanCount = { before: 0 | 2 | 4; fard: 2 | 3 | 4; after: 0 | 2 | 4 }

export const SUNAN: Record<SunanPrayer, SunanCount> = {
  fajr: { before: 2, fard: 2, after: 0 },
  dhuhr: { before: 4, fard: 4, after: 2 },
  asr: { before: 0, fard: 4, after: 0 },
  maghrib: { before: 0, fard: 3, after: 2 },
  isha: { before: 0, fard: 4, after: 2 },
}

/** Friday's Dhuhr row (add-on 0072-add67 §1): the Jumu'ah, two of fard and four after it (65764), nothing before. */
export const JUMUAH: SunanCount = { before: 0, fard: 2, after: 4 }

/** Whether a calendar day (the place's own date, prayer.ts ymdIn) is a Friday. */
export const isFridayYmd = ({ y, m, d }: { y: number; m: number; d: number }) => new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 5

/** The count a prayer's row shows on that day: Friday's Dhuhr is the Jumu'ah. */
export const sunanCount = (key: SunanPrayer, friday = false): SunanCount => (friday && key === 'dhuhr' ? JUMUAH : SUNAN[key])

/** The row's name: «الجمعة» for Dhuhr on Friday, else the name the caller has (the app's own prayer name). */
export const sunanRowName = (key: string, name: string, lang: Lang, friday = false) => (friday && key === 'dhuhr' ? WIDGET_STRINGS[lang].sunan.jumuah : name)

/** The line's colours on the widgets' paper (add-on 0072-add59 §2), measured on the rendered paper's own pixels
 *  (worker/test/sunan-0072.test.ts; relay/w1/0072-review-queue/sunan.html): the fard in lapis #1e3a6b, 8.9:1 on the
 *  paper's mean. The dark gold #8c6d2a asked for «قبلها/بعدها» gave 3.9:1 there (3.6:1 on its darkest 1%), under
 *  4.5:1, so the same gold a little deeper is used: #795d24, the app's own AA dark gold (--gold-dark), 4.9:1 on the
 *  mean and 4.6:1 on the darkest 1%. The times page uses the same two through --primary and --gold-dark. */
export const SUNAN_COLORS = { fard: '#1e3a6b', side: '#795d24', asked: '#8c6d2a' } as const

/** The next prayer's gold pill in the large times widget (Views.swift TimeRow, WidgetPainter.java column): a gradient
 *  from #b88a35 to #d8b064, opaque, so its two stops are the darkest and lightest gold any text on it sits on. Its
 *  text was white: 3.1:1 on the deep stop and 2.0:1 on the light one (1.8–2.9:1 as rendered, STATUS), under 4.5:1.
 *  Add-on 0072-add67 §2 asked for the lapis #1e3a6b «أو أي لون يحقق ≥4.5:1»: the lapis gives 5.5:1 on the light stop
 *  but 3.6:1 on the deep one, so the same lapis deepened is used, #0e2148: 5.1:1 and 7.8:1 (sunan-0072.test.ts, every
 *  stop and the gradient's whole run). The name, the time and the sunnahs' line on the pill are all in it. */
export const PILL = { stops: ['#b88a35', '#d8b064'], text: '#0e2148', asked: '#1e3a6b', was: '#ffffff' } as const

export type SunanPart = { kind: 'before' | 'fard' | 'after'; text: string }
/** The line as its parts in reading order, the separator between them, the whole as one string, and the spoken words. */
export type SunanLine = { parts: SunanPart[]; sep: string; text: string; spoken: string }

/** The comma between the counts in the languages of the Arabic script's digits, «·» elsewhere: «·» beside such a digit reads
 *  as a zero («الفرض ٣ · بعدها ٢» as «٣٠»), and the «✦» that stood there since add-on 0072-add23 §4.4 as a plus
 *  (i18n/digits.ts countSepOf; the council of 24 Dec, item 2). */
export const sunanSep = (lang: Lang) => countSepOf(lang)

export const isSunanPrayer = (key: string): key is SunanPrayer => Object.prototype.hasOwnProperty.call(SUNAN, key)

/** The line under a prayer's name, or null for sunrise, the middle of the night and the last third; `friday`: the day
 *  is a Friday, and Dhuhr's line is the Jumu'ah's. */
export function sunanLine(key: string, lang: Lang, friday = false): SunanLine | null {
  if (!isSunanPrayer(key)) return null
  const c = sunanCount(key, friday)
  const w = WIDGET_STRINGS[lang].sunan
  const parts: SunanPart[] = []
  const spoken: string[] = []
  if (c.before) {
    parts.push({ kind: 'before', text: fill(w.before, { n: num(c.before, lang) }) })
    spoken.push(w.spoken.before[c.before])
  }
  parts.push({ kind: 'fard', text: fill(w.fard, { n: num(c.fard, lang) }) })
  spoken.push(w.spoken.fard[c.fard])
  if (c.after) {
    parts.push({ kind: 'after', text: fill(w.after, { n: num(c.after, lang) }) })
    spoken.push(w.spoken.after[c.after])
  }
  const sep = sunanSep(lang)
  return { parts, sep, text: parts.map((p) => p.text).join(sep), spoken: spoken.join(w.comma) }
}

/** What VoiceOver and TalkBack read for a prayer's row: «الظهر، ١٢:٠٢ م، أربع ركعات قبلها، الفرض أربع، ركعتان بعدها»;
 *  on Friday «الجمعة، ١٢:٠٢ م، الفرض ركعتان، أربع ركعات بعدها» (the name given is the day's own, sunanRowName). */
export function sunanRowLabel(key: string, name: string, time: string, lang: Lang, friday = false): string {
  const line = sunanLine(key, lang, friday)
  const comma = WIDGET_STRINGS[lang].sunan.comma
  return line ? [sunanRowName(key, name, lang, friday), time, line.spoken].join(comma) : [name, time].join(comma)
}

/** The evidence, as our data has it (data/processed/hadith.jsonl and fatwas.jsonl; checked by sunan-0072.test.ts): each
 *  hadith's number, attribution and grade (HadeethEnc's own fields, Arabic) and its HadeethEnc `title` in each of the
 *  app's languages our data has it in (the sheet shows the Arabic one, marked lang="ar", where a language has none), and
 *  the fatwa's number, series and link. The fatwa's own title («درجة حديث: «رحم الله رجلاً صلى قبل الظهر أربعاً»»)
 *  is kept for the check against our data but not shown: under a list of four before Dhuhr it would read as a
 *  supporting hadith, and the fatwa says that wording is about Asr; the sheet shows «فتوى ابن باز ١٤٣٢» and the series.
 *  The texts themselves are shown by the hadith page and the fatwa's site, never retyped here. */
export const SUNAN_SOURCES = {
  hadiths: [
    { id: '65715', attribution: 'رواه مسلم', grade: 'صحيح', title: { ar: "ما من عبد مسلم يصلي لله كل يوم ثنتي عشرة ركعةً تطوعًا غير فريضة إلا بنى الله له بيتًا في الجنة" } },
    { id: '11249', attribution: 'رواه البخاري', grade: 'صحيح', title: { ar: "أن النبي صلى الله عليه وسلم كان لا يدع أربعا قبل الظهر وركعتين قبل الغداة", en: "The Prophet (may Allah's peace and blessings be upon him) did not ever leave four before Zhuhr and two Rak‘ahs before morning", ur: "نبی کریم صلی اللہ علیہ وسلم ظہر سے پہلے کی چار رکعات اور فجر سے پہلے کی دو رکعات نہیں چھوڑتے تھے\"۔", id: "Nabi Muhammad ﷺ tidak pernah meninggalkan salat empat rakaat sebelum Zuhur dan dua rakaat sebelum Subuh", tr: "Peygamber -sallallahu aleyhi ve sellem- öğle namazının farzından önce dört rekât, sabah namazının farzından önce iki rekât namazı asla terk etmezdi", es: "El Mensajero de Al-lah -la paz y las bendiciones de Al-lah sean con él- siempre rezaba cuatro postraciones voluntarias antes del rezo del mediodía (Dhuhr) y dos postraciones voluntarias antes del rezo del alba (Fayr).", bn: "নবী সাল্লাল্লাহু ‘আলাইহি ওয়াসাল্লাম যুহরের পূর্বে চার রাকাত এবং ফজরের পূর্বে দুই রাকাত সালাত ত্যাগ করতেন না।", hi: "अल्लाह के नबी -सल्लल्लाहु अलैहि व सल्लम- ज़ुहर से पहले की चार रकातें और फ़ज्र से पहले की दो रकातें नहीं छोड़ते थे।", fa: "پیامبر صلی‌الله‌علیه‌وسلم هرگز چهار رکعت نماز قبل از [نماز فرض] ظهر و دو رکعت قبل از نماز صبح را ترک نمی‌کردند", ru: "что Пророк (мир ему и благословение Аллаха) не оставлял совершение четырёх рак‘атов перед полуденной молитвой (зухр) и двух рак‘атов перед утренней молитвой (фаджр)", zh: "先知（愿主福安之）在晌礼前从不放弃四拜，在晨礼前从不放弃两拜。", sw: "Yakwamba Mtume -rehema na amani ziwe juu yake alikuwa haziachi rakaa nne kabla ya Adhuhuri na rakaa mbili kabla ya Alfajiri", ha: "Cewa Annabi - tsira da amincin Allah su tabbata agare shi - ya kasance ba ya barin (raka'o'i) huɗu kafin azahar da raka’a biyu kafin sallar (Asuba)", de: "dass der Prophet - Allahs Segen und Frieden auf ihm - niemals (die) vier (Gebetseinheiten) vor dem Mittagsgebet und (die) zwei (Gebetseinheiten) vor dem Morgengebet ausließ", ps: "رسول الله صلی الله علیه وسلم به هېڅکله څلور رکعته لمونځ د ماسپښین له لمانځه نه مخکې او دوه رکعته د سهار د لمانځه نه مخکې نه پرېښودل", bs: "da Vjerovjesnik, sallallahu alejhi ve sellem, nije propuštao četiri rekata prije podne-namaza i dva rekata prije sabahskog farza", am: "ነቢዩ (ሶለላሁ ዐለይሂ ወሰለም) የአላህ ሶላትና ሰላም በእርሳቸው ላይ ይስፈንና ከዝሁር በፊት አራት ረከዓና ከፈጅር በፊት ሁለት ረከዓ አይተዉም ነበር።", tl: "{Ang Propeta (basbasan siya ni Allāh at pangalagaan) ay hindi nag-iiwan noon ng apat na rak`ah bago ng ṣalāh sa tanghali at ng dalawang rak`ah bago ng madaling-araw.}", ta: "நபி (ஸல்லல்லாஹு அலைஹி வஸல்லம்) அவர்கள், ழுஹருக்கு முந்திய நான்கு ரக்அத்களையும், ஸுபஹுக்கு முந்திய இரண்டு ரக்அத்களையும் விடவே மாட்டார்கள்", ml: "നബി -ﷺ- ദ്വുഹ്റിന് മുൻപുള്ള നാല് റക്അത്തുകളും ഫജ്റിന് മുൻപുള്ള രണ്ട് റക്അത്തും ഉപേക്ഷിക്കാറില്ലായിരുന്നു", ku: "پێغەمبەر -صلى اللە علیە وسلم- هەرگیز وازی نەدەهێنا لە ئەنجامدانى چوار ڕکاتی سوننەت لە پێش نوێژی نیوەڕۆ ودوو ڕکاتی سوننەت لە پێش نوێژی بەیانی", th: "ท่านนบี ศ็อลลัลลอฮุอะลัยฮิวะสัลลัม ไม่ทิ้งสี่ร็อกอะห์ก่อนซุฮรี่และสองร็อกอะฮ์ก่อนรุ่งเช้า", vi: "Nabi ﷺ đã không bỏ lỡ bốn Rak'ah trước hành lễ Salah Zhuhr và hai Rak'ah trước hành lễ Salah Fajr", pt: "Que o Profeta - Que a paz e bênçãos de Allah estejam sobre ele - nunca deixava a de realizar quatro rakát antes do Swalát Zuhr, e de realizar duas rakát antes do Swalát Fajr" } },
    { id: '3062', attribution: 'متفق عليه بجميع رواياته', grade: 'صحيح', title: { ar: "حفظت من النبي صلى الله عليه وسلم عشر ركعات", en: "I memorized from the Prophet (may Allah's peace and blessings be upon him) ten Rak‘ahs (units of prayer)", ur: "میں نے اللہ کے نبی صلی اللہ علیہ و سلم سے دس رکعتیں محفوظ کی ہیں", id: "Aku menghafal dari Nabi ﷺ sepuluh rakaat", tr: "Ben, Rasûlullah -sallallahu aleyhi ve sellem-'den on rekât namaz öğrendim", fr: "J’ai retenu du Prophète ﷺ dix unités de prière", es: "Aprendí del Mensajero de Al-lah —la paz y las bendiciones de Al-lah sean con él— diez \"raka'at", bn: "”নবী সাল্লাল্লাহু ‘আলাইহি ওয়াসাল্লাম হতে আমি দশ রাক‘আত সালাত আমার স্মৃতিতে সংরক্ষণ করে রেখেছি।", hi: "मैंने अल्लाह के रसूल सल्लल्लाहु अलैहि व सल्लम से दस रकात सीखी हैं", fa: "از پیامبر ـ صلی الله علیه وسلم ـ ده رکعت را به یاد دارم", ru: "Я запомнил, как Пророк (да благословит его Аллах и приветствует) совершал десять дополнительных рак‘атов", zh: "我从先知（愿主福安之）那里记下了十个拜功：", sw: "Nilihifadhi kutoka kwa Mtume -Rehema na amani ziwe juu yake- rakaa kumi", ha: "Na kiyaye raka'o'i goma daga Annabi - tsira da amincin Allah su tabbata agare shi -", de: "„Ich habe vom Propheten - Allahs Segen und Frieden auf ihm - zehn Gebetseinheiten erlernt", ps: "له رسول الله صلی الله علیه وسلم څخه مې لس رکعتونه یاد کړي دي", uz: "Набий соллаллоҳу алайҳи ва салламдан ўн ракатни ёдлаб олдим", bs: "Zapamtio sam da je Allahov Poslanik, sallallahu alejhi ve sellem, klanjao deset rekata", so: "Nabiga nabadgelyo iyo naxariis Allaha siiyee waxaan ka xifdiyey toban Rakcadood", am: "ከነቢዩ (የአላህ ሶላትና ሰላም በእርሳቸው ላይ ይስፈንና) አስር ረከዓዎችን ሸምድጃለሁ።", yo: "Mo ha rakah mẹwaa lati ọdọ Anabi- ki ikẹ Ọlọhun ati ọla Rẹ maa ba a-", tl: "Nakapagsaulo ako mula sa Propeta (basbasan siya ni Allāh at pangalagaan) ng sampung rak`ah", ta: "நபி(ஸல்லல்லாஹு அலைஹிவஸல்லம் அவர்கள் பத்து ரக்அத்களைத் தொழுததை நான் நினைவில் வைத்திருக்கிறேன்", ml: "നബി -ﷺ- യിൽ നിന്ന് പത്ത് റക്അത്തുകൾ ഞാൻ മനപാഠമാക്കി", ku: "دە ڕكاتم لەبەركرد لە پێغەمبەرەوە -صلى اللە علیە وسلم- (لە نوێژە سونەتەكان)", th: "ฉันได้จำมาจากท่านนบี ศ็อลลัลลอฮุอะลัยฮิวะสัลลัม เกี่ยวกับสิบร็อกอะฮ์", vi: "{Tôi đã học được từ Nabi 10 Rak’ah", pt: "Memorizei do Profeta (que a paz e bênçãos de ALLAH estejam sobre ele) dez rak'ahs", az: "Peyğəmbərdən (Allahın salavatı və salamı onun üzərinə olsun) on rükət öyrəndim" } },
  ],
  fatwa: {
    number: '1432',
    series: 'فتاوى الجامع الكبير',
    title: 'درجة حديث: «رحم الله رجلاً صلى قبل الظهر أربعاً»',
    url: 'https://binbaz.org.sa/fatwas/1432/%D8%AF%D8%B1%D8%AC%D8%A9-%D8%AD%D8%AF%D9%8A%D8%AB-%D8%B1%D8%AD%D9%85-%D8%A7%D9%84%D9%84%D9%87-%D8%B1%D8%AC%D9%84%D8%A7-%D8%B5%D9%84%D9%89-%D9%82%D8%A8%D9%84-%D8%A7%D9%84%D8%B8%D9%87%D8%B1-%D8%A7%D8%B1%D8%A8%D8%B9%D8%A7',
  },
} as const

/** The Friday line's two hadiths (add-on 0072-add67 §1), each with its text in the languages our data has it in, as
 *  HadeethEnc gives it: copied from data/processed/hadith.jsonl by scripts/ingest/sunan-friday-build.mjs, never typed
 *  (checked against the data by sunan-0072.test.ts). 65764 is in Arabic only in our data. */
export type FridayHadith = { id: string; attribution: string; grade: string; text: Partial<Record<Lang, string>> & { ar: string }; version: Partial<Record<Lang, string>> }
export const SUNAN_FRIDAY_SOURCES = fridayData as FridayHadith[]

/** A hadith's title in the interface's language, or the Arabic one marked as Arabic when our data has none in it. */
export function sunanHadithTitle(h: (typeof SUNAN_SOURCES.hadiths)[number], lang: Lang): { text: string; lang: Lang } {
  const own = (h.title as Partial<Record<Lang, string>>)[lang]
  return own ? { text: own, lang } : { text: h.title.ar, lang: 'ar' }
}
