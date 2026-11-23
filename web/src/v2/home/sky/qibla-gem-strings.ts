// The qibla gem's new words (add-on 0072-add247 §4): its notes when the compass cannot be trusted, the button to the
// Settings, and what a screen reader hears. Arabic and English are written here; the other languages are translated
// from relay/w1/0072-review-queue/add247-qibla-strings.json (add-on 0072-add237 §3; add247-strings-reviewed.json:
// Haiku, Sonnet review; ff Opus, Sonnet review): the eight beside them are here, the 22 packs and ko ak ff lg ln om rn hold
// theirs (web/src/i18n/packs, ready-ui/ko.json, scripts/anylang/ui-human-1.3.1), through withPacks. A language with none
// reads the English, never the Arabic. The words the qibla screen already has (the
// degrees from north, facing the qibla) come from its own translated table (TODAY, web/src/v2/daily/strings-today.ts).
// Calm and short, no exclamation (CLAUDE.md §11).
import type { GemNote } from './qibla-gem'
import { withPacks } from '../../../i18n/pack-core'

export type GemText = {
  /** The four notes (qibla-gem.ts noteOf): what to do, exactly. */
  notes: Record<GemNote, string>
  /** The button under the location note (opens the app's page in the phone's Settings). */
  openSettings: string
  /** The note's close button (screen readers). */
  dismiss: string
  /** The gem's label for a screen reader: {qibla} «القبلة», {deg} the degrees from north, {state} where the phone points now. */
  aria: string
  /** {state} while the compass runs: {d} the degrees to turn. */
  turnRightBy: string
  turnLeftBy: string
}

export const GEM_TEXT_AR: GemText = {
  notes: {
    location: 'لاتجاه أدق، فعّل الموقع لتطبيق «مسلم» من الإعدادات.',
    calibrate: 'البوصلة تحتاج معايرة: حرّك الجوال في الهواء على شكل 8 مرات قليلة.',
    metal: 'القراءة غير دقيقة: ابتعد عن المعادن والأجهزة، ثم حرّك الجوال على شكل 8.',
    flat: 'أمسك الجوال مسطحًا، وشاشته إلى الأعلى.',
  },
  openSettings: 'افتح الإعدادات',
  dismiss: 'إغلاق الملاحظة',
  aria: '{qibla}، {deg}. {state}يفتح بوصلة القبلة.',
  turnRightBy: 'أدِر جوالك {d}° لليمين. ',
  turnLeftBy: 'أدِر جوالك {d}° لليسار. ',
}

export const GEM_TEXT_EN: GemText = {
  notes: {
    location: 'For a more exact direction, turn on Location for the Muslim app in Settings.',
    calibrate: 'The compass needs calibrating: move the phone through the air in a figure 8 a few times.',
    metal: 'The reading is not accurate: move away from metal and electronics, then move the phone in a figure 8.',
    flat: 'Hold the phone flat, screen facing up.',
  },
  openSettings: 'Open Settings',
  dismiss: 'Close the note',
  aria: '{qibla}, {deg}. {state}Opens the qibla compass.',
  turnRightBy: 'Turn your phone {d}° to the right. ',
  turnLeftBy: 'Turn your phone {d}° to the left. ',
}

const ur: GemText = {
  notes: {
    location: 'زیادہ درست سمت کے لیے، ترتیبات میں «مسلم» ایپ کے لیے مقام آن کریں۔',
    calibrate: 'قطب نما کو درست کرنے کی ضرورت ہے: فون کو ہوا میں چند بار ۸ کی شکل میں گھمائیں۔',
    metal: 'پیمائش درست نہیں: دھات اور برقی آلات سے دور ہوں، پھر فون کو ۸ کی شکل میں حرکت دیں۔',
    flat: 'فون کو سیدھا پکڑیں، اسکرین اوپر کی طرف ہو۔',
  },
  openSettings: 'ترتیبات کھولیں',
  dismiss: 'نوٹ بند کریں',
  aria: '{qibla}، {deg}۔ {state}قبلہ قطب نما کھولتا ہے۔',
  turnRightBy: 'اپنا فون {d}° دائیں طرف گھمائیں۔ ',
  turnLeftBy: 'اپنا فون {d}° بائیں طرف گھمائیں۔ ',
}

const id: GemText = {
  notes: {
    location: 'Untuk arah yang lebih tepat, aktifkan Lokasi untuk aplikasi Muslim di Pengaturan.',
    calibrate: 'Kompas perlu dikalibrasi: gerakkan ponsel di udara membentuk angka 8 beberapa kali.',
    metal: 'Pembacaan belum akurat: jauhi logam dan perangkat elektronik, lalu gerakkan ponsel membentuk angka 8.',
    flat: 'Letakkan ponsel mendatar, layar menghadap ke atas.',
  },
  openSettings: 'Buka Pengaturan',
  dismiss: 'Tutup catatan',
  aria: '{qibla}, {deg}. {state}Membuka kompas kiblat.',
  turnRightBy: 'Putar ponsel Anda {d}° ke kanan. ',
  turnLeftBy: 'Putar ponsel Anda {d}° ke kiri. ',
}

const ms: GemText = {
  notes: {
    location: 'Untuk arah yang lebih tepat, hidupkan Lokasi untuk aplikasi Muslim dalam Tetapan.',
    calibrate: 'Kompas perlu dikalibrasi: gerakkan telefon di udara membentuk angka 8 beberapa kali.',
    metal: 'Bacaan tidak tepat: jauhkan diri daripada logam dan peranti elektronik, kemudian gerakkan telefon membentuk angka 8.',
    flat: 'Pegang telefon mendatar, skrin menghadap ke atas.',
  },
  openSettings: 'Buka Tetapan',
  dismiss: 'Tutup nota',
  aria: '{qibla}, {deg}. {state}Membuka kompas kiblat.',
  turnRightBy: 'Pusingkan telefon anda {d}° ke kanan. ',
  turnLeftBy: 'Pusingkan telefon anda {d}° ke kiri. ',
}

const tr: GemText = {
  notes: {
    location: 'Daha kesin yön için Ayarlar\'dan Muslim uygulamasının Konum iznini açın.',
    calibrate: 'Pusulanın kalibrasyona ihtiyacı var: telefonu havada birkaç kez 8 şeklinde hareket ettirin.',
    metal: 'Okuma doğru değil: metal ve elektronik cihazlardan uzaklaşın, sonra telefonu 8 şeklinde hareket ettirin.',
    flat: 'Telefonu yatay tutun, ekran yukarı baksın.',
  },
  openSettings: 'Ayarları aç',
  dismiss: 'Notu kapat',
  aria: '{qibla}, {deg}. {state}Kıble pusulasını açar.',
  turnRightBy: 'Telefonunuzu {d}° sağa çevirin. ',
  turnLeftBy: 'Telefonunuzu {d}° sola çevirin. ',
}

const fr: GemText = {
  notes: {
    location: 'Pour une direction plus précise, activez la Localisation de l’app Muslim dans les Paramètres.',
    calibrate: 'La boussole doit être calibrée : déplacez le téléphone dans l’air en décrivant un 8, plusieurs fois.',
    metal: 'La lecture n’est pas précise : éloignez-vous des métaux et des appareils électroniques, puis déplacez le téléphone en décrivant un 8.',
    flat: 'Tenez le téléphone à plat, écran vers le haut.',
  },
  openSettings: 'Ouvrir les Paramètres',
  dismiss: 'Fermer la note',
  aria: '{qibla}, {deg}. {state}Ouvre la boussole de la qibla.',
  turnRightBy: 'Tournez votre téléphone de {d}° vers la droite. ',
  turnLeftBy: 'Tournez votre téléphone de {d}° vers la gauche. ',
}

const es: GemText = {
  notes: {
    location: 'Para una dirección más exacta, active la Ubicación de la app Muslim en Ajustes.',
    calibrate: 'La brújula necesita calibrarse: mueva el teléfono en el aire describiendo un 8 varias veces.',
    metal: 'La lectura no es exacta: aléjese de metales y aparatos electrónicos y luego mueva el teléfono describiendo un 8.',
    flat: 'Sostenga el teléfono plano, con la pantalla hacia arriba.',
  },
  openSettings: 'Abrir Ajustes',
  dismiss: 'Cerrar la nota',
  aria: '{qibla}, {deg}. {state}Abre la brújula de la qibla.',
  turnRightBy: 'Gire el teléfono {d}° a la derecha. ',
  turnLeftBy: 'Gire el teléfono {d}° a la izquierda. ',
}

const bn: GemText = {
  notes: {
    location: 'আরও সঠিক দিকনির্দেশের জন্য সেটিংসে «মুসলিম» অ্যাপের জন্য অবস্থান চালু করুন।',
    calibrate: 'কম্পাসটি ক্যালিব্রেট করা দরকার: ফোনটি বাতাসে কয়েকবার ৮ আকারে নাড়ান।',
    metal: 'পাঠ সঠিক নয়: ধাতু ও বৈদ্যুতিক যন্ত্র থেকে সরে যান, তারপর ফোনটি ৮ আকারে নাড়ান।',
    flat: 'ফোনটি সমতল করে ধরুন, স্ক্রিন উপরের দিকে থাকুক।',
  },
  openSettings: 'সেটিংস খুলুন',
  dismiss: 'নোটটি বন্ধ করুন',
  aria: '{qibla}, {deg}। {state}কিবলা কম্পাস খোলে।',
  turnRightBy: 'আপনার ফোনটি {d}° ডানদিকে ঘোরান। ',
  turnLeftBy: 'আপনার ফোনটি {d}° বাঁদিকে ঘোরান। ',
}

const hi: GemText = {
  notes: {
    location: 'ज़्यादा सटीक दिशा के लिए, सेटिंग्स में «मुस्लिम» ऐप के लिए लोकेशन चालू करें।',
    calibrate: 'कम्पास को कैलिब्रेट करने की ज़रूरत है: फ़ोन को हवा में कुछ बार 8 के आकार में घुमाएँ।',
    metal: 'रीडिंग सही नहीं है: धातु और इलेक्ट्रॉनिक उपकरणों से दूर हटें, फिर फ़ोन को 8 के आकार में घुमाएँ।',
    flat: 'फ़ोन को सपाट पकड़ें, स्क्रीन ऊपर की ओर हो।',
  },
  openSettings: 'सेटिंग्स खोलें',
  dismiss: 'नोट बंद करें',
  aria: '{qibla}, {deg}। {state}क़िबला कम्पास खुलता है।',
  turnRightBy: 'अपना फ़ोन {d}° दाईं ओर घुमाएँ। ',
  turnLeftBy: 'अपना फ़ोन {d}° बाईं ओर घुमाएँ। ',
}

export const GEM_TEXT_TABLE_ID = 'web/src/v2/home/sky/qibla-gem-strings.ts#GEM_TEXT'
/** Through `withPacks` (add-on 0072-add247 §4): the eight here, the later languages in their packs. */
export const GEM_TEXT = withPacks<GemText>(GEM_TEXT_TABLE_ID, { ar: GEM_TEXT_AR, en: GEM_TEXT_EN, ur, id, ms, tr, fr, es, bn, hi })

/** The interface language's words: Arabic, its own table, else the English (never the Arabic). */
export const gemText = (lang: string): GemText => (GEM_TEXT as Record<string, GemText | undefined>)[lang] ?? GEM_TEXT_EN
