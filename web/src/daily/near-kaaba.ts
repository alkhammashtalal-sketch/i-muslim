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
  ar: 'أنت قريب من الكعبة، وخطأ يسير في موقعك يغيّر هذا الاتجاه. اعتمد على رؤيتها، أو على قبلة المسجد القريب منك.',
  en: 'You are near the Kaaba, where a small error in your position changes this direction. Go by sight of it, or by the qibla of the mosque near you.',
  ur: 'آپ کعبہ کے قریب ہیں، اور آپ کے مقام میں معمولی غلطی بھی یہ سمت بدل دیتی ہے۔ اسے دیکھ کر رخ کریں، یا اپنی قریبی مسجد کے قبلے پر اعتماد کریں۔',
  id: 'Anda berada di dekat Ka’bah; sedikit kesalahan pada posisi Anda mengubah arah ini. Berpeganglah pada penglihatan langsung, atau pada kiblat masjid terdekat.',
  ms: 'Anda berada berdekatan Kaabah; sedikit ralat pada kedudukan anda mengubah arah ini. Berpandukan penglihatan terus kepadanya, atau kiblat masjid yang berdekatan.',
  tr: 'Kâbe’ye yakınsınız; konumunuzdaki küçük bir hata bu yönü değiştirir. Onu görerek ya da yakınınızdaki caminin kıblesine göre yönelin.',
  fr: 'Vous êtes près de la Kaaba, où une petite erreur de position change cette direction. Fiez-vous à sa vue, ou à la qibla de la mosquée la plus proche.',
  es: 'Estás cerca de la Kaaba, donde un pequeño error de posición cambia esta dirección. Guíate por su vista, o por la alquibla de la mezquita cercana.',
  bn: 'আপনি কাবার কাছে আছেন; আপনার অবস্থানে সামান্য ভুলও এই দিক বদলে দেয়। কাবা দেখে, অথবা কাছের মসজিদের কিবলা দেখে দাঁড়ান।',
  hi: 'आप काबा के पास हैं, जहाँ आपके स्थान में थोड़ी-सी त्रुटि भी यह दिशा बदल देती है। उसे देखकर, या पास की मस्जिद के क़िबले के अनुसार रुख़ करें।',
  fa: 'شما نزدیک کعبه هستید و خطای اندک در موقعیتتان این جهت را تغییر می‌دهد. به دیدن آن، یا به قبلهٔ مسجد نزدیک خود تکیه کنید.',
  ru: 'Вы рядом с Каабой, и небольшая ошибка в вашем местоположении меняет это направление. Ориентируйтесь на саму Каабу, если видите её, или на киблу ближайшей мечети.',
  zh: '您离天房很近，位置的微小误差就会改变此方向。请以亲眼所见的天房为准，或以附近清真寺的朝向为准。',
  sw: 'Uko karibu na Kaaba, ambapo kosa dogo la mahali ulipo hubadilisha mwelekeo huu. Tegemea kuiona, au kibla cha msikiti ulio karibu nawe.',
  ha: 'Kana kusa da Ka’aba, inda ɗan kuskure a wurin da kake yake canza wannan alkibla. Ka dogara da ganinta, ko da alkiblar masallacin da ke kusa da kai.',
  de: 'Sie sind nahe der Kaaba, wo ein kleiner Fehler Ihrer Position diese Richtung ändert. Richten Sie sich nach ihrem Anblick oder nach der Qibla der Moschee in Ihrer Nähe.',
  ps: 'تاسو کعبې ته نږدې یاست، او ستاسو په ځای کې لږه تېروتنه دا لوری بدلوي. د هغې په لیدو، یا د خپل نږدې جومات په قبله تکیه وکړئ.',
  uz: 'Siz Kaʼbaga yaqinsiz, joylashuvdagi kichik xato ham bu yo‘nalishni o‘zgartiradi. Uni ko‘rib, yoki yaqiningizdagi masjid qiblasiga qarab yuzlaning.',
  bs: 'Blizu ste Kabe, gdje mala greška u vašem položaju mijenja ovaj smjer. Oslonite se na pogled na nju ili na kiblu obližnje džamije.',
  so: 'Waxaad u dhowdahay Kacbada, halkaas oo khalad yar oo goobtaada ah uu beddelo jihadan. Ku tiirsanow aragteeda, ama qiblada masjidka kuu dhow.',
  am: 'ከካዕባ አጠገብ ነዎት፤ በቦታዎ ላይ ትንሽ ስህተት ይህን አቅጣጫ ይለውጣል። እርሷን በማየት፣ ወይም በአቅራቢያዎ ባለው መስጊድ ቂብላ ይመሩ።',
  yo: 'O wà nítòsí Kaaba, níbi tí àṣìṣe kékeré nípa ibi tí o wà ti ń yí ìdojúkọ yìí padà. Gbára lé rírí rẹ̀, tàbí qibla mọ́sálásí tó sún mọ́ ọ.',
  tl: 'Malapit ka sa Kaaba, kung saan ang munting mali sa iyong lokasyon ay nagpapabago sa direksiyong ito. Umasa sa pagtanaw rito, o sa qibla ng masjid na malapit sa iyo.',
  ta: 'நீங்கள் கஅபாவுக்கு அருகில் இருக்கிறீர்கள்; உங்கள் இருப்பிடத்தில் சிறு பிழையும் இந்தத் திசையை மாற்றும். அதை நேரில் பார்த்து, அல்லது அருகிலுள்ள பள்ளிவாசலின் கிப்லாவைப் பின்பற்றி நில்லுங்கள்.',
  ml: 'നിങ്ങൾ കഅ്ബയുടെ അടുത്താണ്; സ്ഥാനത്തിലെ ചെറിയ പിശകും ഈ ദിശ മാറ്റും. അത് നേരിൽ കണ്ടോ, അടുത്തുള്ള പള്ളിയുടെ ഖിബ്‌ല നോക്കിയോ തിരിയുക.',
  ku: 'تۆ لە نزیک کەعبەیت، و هەڵەیەکی بچووک لە شوێنەکەتدا ئەم ئاراستەیە دەگۆڕێت. پشت بە بینینی ببەستە، یان بە قیبلەی مزگەوتی نزیکت.',
  th: 'คุณอยู่ใกล้กะอ์บะฮ์ ความคลาดเคลื่อนเล็กน้อยของตำแหน่งก็เปลี่ยนทิศนี้ได้ ให้ยึดตามที่มองเห็น หรือตามกิบลัตของมัสยิดใกล้คุณ',
  vi: 'Bạn đang ở gần Kaaba, nơi một sai lệch nhỏ về vị trí cũng làm đổi hướng này. Hãy dựa vào việc nhìn thấy Kaaba, hoặc theo qibla của thánh đường gần bạn.',
  ja: 'カアバの近くにいるため、位置のわずかな誤差でこの方角は変わります。目で見える場合はカアバに、そうでなければ近くのモスクのキブラに従ってください。',
  pt: 'Você está perto da Caaba, onde um pequeno erro na sua posição muda esta direção. Guie-se pela visão dela ou pela qibla da mesquita próxima.',
  it: 'Sei vicino alla Kaaba, dove un piccolo errore di posizione cambia questa direzione. Affidati alla sua vista, o alla qibla della moschea vicina.',
  az: 'Siz Kəbəyə yaxınsınız, yerinizdəki kiçik xəta bu istiqaməti dəyişir. Onu görərək, ya da yaxınlığınızdakı məscidin qibləsinə görə yönəlin.',
}

/** The language's words, Arabic for one the app does not have. */
export const nearKaabaText = (lang: string): string => NEAR_KAABA_TEXT[lang] ?? NEAR_KAABA_TEXT.ar
