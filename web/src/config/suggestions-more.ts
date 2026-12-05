// The strip of suggested questions under «اسأل» (add-on 0072-add271, go.md 09:10): pre-written questions only, never a
// model's. Arabic and English from the evaluation set (eval/basic-60.json, b04–b40 and e01–e20; synthetic questions)
// whose answers showed the gold text of our sources in both stored runs (eval/reports/basic-60-ask158-final.json and
// basic-60-fatwa-on-night2.json: outcome `answer_gold`), the English where the set has one; the other languages machine
// translation as the rest of the interface (the eight here, the later ones from their packs), with each language's
// glossary terms. The four of SUGGESTIONS, which turn in the box as its placeholder, are not repeated here.
import type { BaseLang } from '../../../shared/langs'
import type { Lang } from '../../../shared/api'
import { withPacks } from '../i18n/pack-core'
import { SUGGESTIONS } from './suggestions'

const ASK_MORE_BASE: Record<BaseLang, string[]> = {
  ar: ["ما معنى الإحسان؟", "كيف أتوضأ؟", "ما شروط الصلاة؟", "ما أركان الصلاة؟", "ما أوقات الصلوات الخمس؟", "كيف أتيمم؟", "ما معنى لا إله إلا الله؟", "من هو النبي محمد صلى الله عليه وسلم؟", "ما هو الشرك؟", "لماذا يصوم المسلمون رمضان؟", "ما هي الزكاة؟", "ما هو الحج؟", "من هو عيسى عليه السلام في الإسلام؟", "ما حكم بر الوالدين؟", "ما ليلة القدر؟", "هل يغفر الله جميع الذنوب؟"],
  en: ["What does ihsan mean?", "How do I perform wudu (ablution)?", "What are the conditions of the prayer?", "What are the pillars of the prayer?", "What are the times of the five prayers?", "How do I perform tayammum?", "What does “there is no god but Allah” mean?", "Who is the Prophet Muhammad?", "What is shirk?", "Why do Muslims fast during Ramadan?", "What is zakat?", "What is Hajj?", "Who is Jesus (peace be upon him) in Islam?", "What is the ruling on honouring one’s parents?", "What is Laylat al-Qadr?", "Does Allah forgive all sins?"],
  ur: ["احسان کا کیا مطلب ہے؟", "میں وضو کیسے کروں؟", "نماز کی شرائط کیا ہیں؟", "نماز کے ارکان کیا ہیں؟", "پانچ نمازوں کے اوقات کیا ہیں؟", "میں تیمم کیسے کروں؟", "لا الٰہ الا اللہ کا کیا مطلب ہے؟", "نبی محمد ﷺ کون ہیں؟", "شرک کیا ہے؟", "مسلمان رمضان کے روزے کیوں رکھتے ہیں؟", "زکوٰۃ کیا ہے؟", "حج کیا ہے؟", "اسلام میں عیسیٰ علیہ السلام کون ہیں؟", "والدین کے ساتھ حسن سلوک کا کیا حکم ہے؟", "لیلۃ القدر کیا ہے؟", "کیا اللہ سارے گناہ معاف کر دیتا ہے؟"],
  id: ["Apa makna ihsan?", "Bagaimana cara berwudu?", "Apa saja syarat salat?", "Apa saja rukun salat?", "Kapan waktu salat lima waktu?", "Bagaimana cara bertayamum?", "Apa makna lā ilāha illallāh?", "Siapakah Nabi Muhammad?", "Apa itu syirik?", "Mengapa umat Islam berpuasa Ramadan?", "Apa itu zakat?", "Apa itu haji?", "Siapakah Isa ‘alaihissalam dalam Islam?", "Apa hukum berbakti kepada orang tua?", "Apa itu Lailatul Qadar?", "Apakah Allah mengampuni semua dosa?"],
  ms: ["Apakah maksud ihsan?", "Bagaimanakah cara berwuduk?", "Apakah syarat-syarat solat?", "Apakah rukun-rukun solat?", "Bilakah waktu solat lima waktu?", "Bagaimanakah cara bertayamum?", "Apakah maksud lā ilāha illallāh?", "Siapakah Nabi Muhammad?", "Apakah itu syirik?", "Mengapa umat Islam berpuasa Ramadan?", "Apakah itu zakat?", "Apakah itu haji?", "Siapakah Isa ‘alaihissalam dalam Islam?", "Apakah hukum berbuat baik kepada ibu bapa?", "Apakah itu Lailatulqadar?", "Adakah Allah mengampunkan semua dosa?"],
  tr: ["İhsan ne demektir?", "Abdest nasıl alınır?", "Namazın şartları nelerdir?", "Namazın rükünleri nelerdir?", "Beş vakit namazın vakitleri nelerdir?", "Teyemmüm nasıl yapılır?", "Lâ ilâhe illallah ne demektir?", "Peygamber Muhammed kimdir?", "Şirk nedir?", "Müslümanlar Ramazan’da neden oruç tutar?", "Zekât nedir?", "Hac nedir?", "İslam’da İsa aleyhisselam kimdir?", "Anne babaya iyiliğin hükmü nedir?", "Kadir Gecesi nedir?", "Allah bütün günahları affeder mi?"],
  fr: ["Que signifie l’ihsan ?", "Comment faire les ablutions (wudu) ?", "Quelles sont les conditions de la prière ?", "Quels sont les piliers de la prière ?", "Quels sont les horaires des cinq prières ?", "Comment faire le tayammum ?", "Que signifie « il n’y a de divinité qu’Allah » ?", "Qui est le Prophète Muhammad ?", "Qu’est-ce que le shirk ?", "Pourquoi les musulmans jeûnent-ils le Ramadan ?", "Qu’est-ce que la zakat ?", "Qu’est-ce que le Hajj ?", "Qui est Jésus (que la paix soit sur lui) en islam ?", "Quel est le statut de la bonté envers les parents ?", "Qu’est-ce que Laylat al-Qadr ?", "Allah pardonne-t-il tous les péchés ?"],
  es: ["¿Qué significa el ihsán?", "¿Cómo hago el wudú (ablución)?", "¿Cuáles son las condiciones de la oración?", "¿Cuáles son los pilares de la oración?", "¿Cuáles son los horarios de las cinco oraciones?", "¿Cómo hago el tayammum?", "¿Qué significa «no hay más divinidad que Al-lah»?", "¿Quién es el Profeta Muhammad?", "¿Qué es el shirk?", "¿Por qué ayunan los musulmanes en Ramadán?", "¿Qué es el zakat?", "¿Qué es el Hayy?", "¿Quién es Jesús (la paz sea con él) en el islam?", "¿Cuál es el juicio de ser bondadoso con los padres?", "¿Qué es Laylat al-Qadr?", "¿Perdona Al-lah todos los pecados?"],
  bn: ["ইহসান অর্থ কী?", "আমি কীভাবে অজু করব?", "নামাজের শর্তগুলো কী কী?", "নামাজের রুকনগুলো কী কী?", "পাঁচ ওয়াক্ত নামাজের সময় কখন?", "আমি কীভাবে তায়াম্মুম করব?", "লা ইলাহা ইল্লাল্লাহ-এর অর্থ কী?", "নবী মুহাম্মাদ কে?", "শিরক কী?", "মুসলিমরা কেন রমজানে রোজা রাখে?", "জাকাত কী?", "হজ কী?", "ইসলামে ঈসা আলাইহিস সালাম কে?", "পিতা-মাতার সাথে সদ্ব্যবহারের বিধান কী?", "লাইলাতুল কদর কী?", "আল্লাহ কি সব গুনাহ ক্ষমা করেন?"],
  hi: ["एहसान का क्या मतलब है?", "मैं वुज़ू कैसे करूँ?", "नमाज़ की शर्तें क्या हैं?", "नमाज़ के अरकान क्या हैं?", "पाँच नमाज़ों के वक़्त क्या हैं?", "मैं तयम्मुम कैसे करूँ?", "ला इलाहा इल्लल्लाह का क्या मतलब है?", "पैग़ंबर मुहम्मद कौन हैं?", "शिर्क क्या है?", "मुसलमान रमज़ान के रोज़े क्यों रखते हैं?", "ज़कात क्या है?", "हज क्या है?", "इस्लाम में ईसा अलैहिस्सलाम कौन हैं?", "माता-पिता के साथ अच्छे व्यवहार का क्या हुक्म है?", "लैलतुल क़द्र क्या है?", "क्या अल्लाह सारे गुनाह माफ़ कर देता है?"]
}
export const ASK_MORE: Record<Lang, string[]> = withPacks<string[]>('web/src/config/suggestions-more.ts#ASK_MORE', ASK_MORE_BASE)

/** FNV-1a of the date, then mulberry32: the same order all day, another the next day, on every phone. */
function seeded(text: string) {
  let h = 0x811c9dc5
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193)
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The strip's questions for a day (YYYY-MM-DD): shuffled by the date. Without `withOwn`, none of the box's own
 *  suggestions (a box that turns them as its placeholder); with it, those four too (a box with the short placeholder
 *  «اكتب سؤالك», whose examples are all in the strip, add-on 0072-add286 §3). */
export function dailyQuestions(lang: Lang, day: string, withOwn = false): string[] {
  const own = new Set(withOwn ? [] : (SUGGESTIONS[lang] ?? []))
  const list = [...new Set([...(withOwn ? (SUGGESTIONS[lang] ?? []) : []), ...(ASK_MORE[lang] ?? [])])].filter((q) => q && !own.has(q))
  const rnd = seeded(`${day}|ask-strip`)
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
