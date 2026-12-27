// Near the Kaaba the compass is not enough (27 December 2026): the direction is worked out from the place kept on the phone, which may be a
// city's own point, a position up to GPS_MOVE_M old (location.ts), or on Android an approximate one; at five kilometres from the Kaaba two
// kilometres turn it by more than twenty degrees, and at a hundred by one. So within NEAR_M the qibla's page says so, on every phone. In
// all 32 languages within the same work (CLAUDE.md §4): Arabic and English written here, the thirty others our machine translation,
// marked «ترجمة آلية» like every interface string. Its words are in the sharia reviewer's queue (docs/SHARIA_REVIEW_QUEUE.md, 12).
import { distanceM } from './mosques'
import type { LatLng } from './prayer'

const KAABA: LatLng = { lat: 21.4225, lng: 39.8262 }
/** Makkah with Mina, Muzdalifah and Arafat. */
export const NEAR_M = 30_000
export const nearKaaba = (at: LatLng): boolean => distanceM(at, KAABA) <= NEAR_M

export const NEAR_KAABA_TEXT: Record<string, string> = {
  ar: 'مكانك قريب من الكعبة، وخطأ يسير فيه يغيّر هذا الاتجاه. اعتمد على رؤيتها، أو على قبلة المسجد القريب منك.',
  en: 'Your place is near the Kaaba, where a small error in it changes this direction. Go by sight of it, or by the qibla of the mosque near you.',
  ur: 'آپ کی جگہ کعبہ کے قریب ہے، اور اس میں معمولی غلطی بھی یہ سمت بدل دیتی ہے۔ کعبہ کو دیکھ کر رخ کریں، یا اپنی قریبی مسجد کے قبلے پر اعتماد کریں۔',
  id: 'Tempat Anda berada di dekat Ka’bah; sedikit kesalahan padanya mengubah arah ini. Berpeganglah pada penglihatan langsung, atau pada kiblat masjid terdekat.',
  ms: 'Tempat anda berdekatan Kaabah; sedikit ralat padanya mengubah arah ini. Berpandukan penglihatan terus kepada Kaabah, atau kiblat masjid yang berdekatan.',
  tr: 'Bulunduğunuz yer Kâbe’ye yakın; ondaki küçük bir hata bu yönü değiştirir. Kâbe’yi görerek ya da yakınınızdaki caminin kıblesine göre yönelin.',
  fr: 'Votre lieu est près de la Kaaba, où une petite erreur sur ce lieu change cette direction. Orientez-vous en la voyant, ou d’après la qibla de la mosquée la plus proche.',
  es: 'Tu lugar está cerca de la Kaaba, donde un pequeño error en él cambia esta dirección. Guíate viéndola, o por la alquibla de la mezquita cercana.',
  bn: 'আপনার স্থান কাবার কাছে; এতে সামান্য ভুলও এই দিক বদলে দেয়। কাবা দেখে, অথবা কাছের মসজিদের কিবলা দেখে দাঁড়ান।',
  hi: 'आपकी जगह काबा के पास है, जहाँ उसमें थोड़ी-सी त्रुटि भी यह दिशा बदल देती है। काबा को देखकर, या पास की मस्जिद के क़िबले के अनुसार रुख़ करें।',
  fa: 'مکان شما نزدیک کعبه است و خطای اندک در آن این جهت را تغییر می‌دهد. به دیدن کعبه، یا به قبلهٔ مسجد نزدیک خود تکیه کنید.',
  ru: 'Ваше место рядом с Каабой, и небольшая ошибка в нём меняет это направление. Ориентируйтесь по виду Каабы или по кибле ближайшей мечети.',
  zh: '您的位置离天房很近，位置的微小误差就会改变此方向。请以亲眼所见的天房为准，或以附近清真寺的朝向为准。',
  sw: 'Mahali ulipo ni karibu na Kaaba, ambapo kosa dogo la mahali hapo hubadilisha mwelekeo huu. Tegemea kuiona, au kibla cha msikiti ulio karibu nawe.',
  ha: 'Wurinka yana kusa da Ka’aba, inda ɗan kuskure a cikinsa yake canza wannan alkibla. Ka dogara da ganinta, ko kuma da alkiblar masallacin da ke kusa da kai.',
  de: 'Ihr Ort liegt nahe der Kaaba, wo ein kleiner Fehler darin diese Richtung ändert. Richten Sie sich nach ihrem Anblick oder nach der Qibla der Moschee in Ihrer Nähe.',
  ps: 'ستاسو ځای کعبې ته نږدې دی، او په هغه کې لږه تېروتنه دا لوری بدلوي. د هغې په لیدو، یا د خپل نږدې جومات په قبله تکیه وکړئ.',
  uz: 'Жойингиз Каъбага яқин, ундаги кичик хато ҳам бу йўналишни ўзгартиради. Каъбани кўриб, ёки яқинингиздаги масжид қибласига қараб юзланинг.',
  bs: 'Vaše mjesto je blizu Kabe, gdje mala greška u njemu mijenja ovaj smjer. Oslonite se na pogled na nju ili na kiblu obližnje džamije.',
  so: 'Meeshaadu waxay u dhowdahay Kacbada, halkaas oo khalad yar oo ku jira uu beddelo jihadan. Ku tiirsanow aragga Kacbada, ama qiblada masjidka kuu dhow.',
  am: 'ቦታዎ ከካዕባ አጠገብ ነው፤ በእሱ ላይ ትንሽ ስህተት ይህን አቅጣጫ ይለውጣል። እርሷን በማየት፣ ወይም በአቅራቢያዎ ባለው መስጊድ ቂብላ ይመሩ።',
  yo: 'Ibi tí o wà súnmọ́ Kaaba, níbi tí àṣìṣe kékeré nínú rẹ̀ ti ń yí ìdojúkọ yìí padà. Gbára lé rírí Kaaba, tàbí qibla mọ́sálásí tó sún mọ́ ọ.',
  tl: 'Malapit sa Kaaba ang lugar mo, kung saan ang munting mali rito ay nagpapabago sa direksiyong ito. Umasa sa pagtanaw sa Kaaba, o sa qibla ng masjid na malapit sa iyo.',
  ta: 'உங்கள் இடம் கஅபாவுக்கு அருகில் உள்ளது; அதில் சிறு பிழையும் இந்தத் திசையை மாற்றும். கஅபாவை நேரில் பார்த்து, அல்லது அருகிலுள்ள பள்ளிவாசலின் கிப்லாவைப் பின்பற்றி நில்லுங்கள்.',
  ml: 'നിങ്ങളുടെ സ്ഥലം കഅ്ബയുടെ അടുത്താണ്; അതിലെ ചെറിയ പിശകും ഈ ദിശ മാറ്റും. കഅ്ബ നേരിൽ കണ്ടോ, അടുത്തുള്ള പള്ളിയുടെ ഖിബ്‌ല നോക്കിയോ തിരിയുക.',
  ku: 'شوێنەکەتان لە نزیک کەعبەیە، و هەڵەیەکی بچووک تێیدا ئەم ئاراستەیە دەگۆڕێت. پشت بە بینینی کەعبە ببەستە، یان بە قیبلەی مزگەوتی نزیکت.',
  th: 'สถานที่ของคุณอยู่ใกล้กะอ์บะฮ์ ความคลาดเคลื่อนเล็กน้อยของสถานที่ก็เปลี่ยนทิศนี้ได้ ให้ยึดตามที่มองเห็น หรือตามกิบลัตของมัสยิดใกล้คุณ',
  vi: 'Nơi bạn ở gần Kaaba, chỉ một sai lệch nhỏ về nơi đó cũng làm đổi hướng này. Hãy dựa vào việc nhìn thấy Kaaba, hoặc theo qibla của thánh đường gần bạn.',
  ja: 'あなたの場所はカアバに近く、場所のわずかな誤差でこの方角は変わります。カアバを目で見て、または近くのモスクのキブラに従ってください。',
  pt: 'O seu local está perto da Caaba, onde um pequeno erro nele muda esta direção. Guie-se vendo-a, ou pela qibla da mesquita próxima.',
  it: 'Il tuo luogo è vicino alla Kaaba, dove un piccolo errore in esso cambia questa direzione. Orientati vedendola, o secondo la qibla della moschea vicina.',
  az: 'Yeriniz Kəbəyə yaxındır, ondakı kiçik xəta bu istiqaməti dəyişir. Kəbəni görərək, ya da yaxınlığınızdakı məscidin qibləsinə görə yönəlin.',
}

/** The language's words, Arabic for one the app does not have. */
export const nearKaabaText = (lang: string): string => NEAR_KAABA_TEXT[lang] ?? NEAR_KAABA_TEXT.ar
