// The words of «بأي صوت ينبّهك وقت الصلاة؟» (add-on 0072-add172 §٣, adhan-sheet.ts, AdhanSoundSheet.tsx) and of the
// line under «صوت تنبيه الصلاة» in the settings. The Arabic as the add-on writes it; English reviewed like the rest; the
// other eight beside them and the later languages in their packs (web/src/i18n/packs/<code>.json) are our machine
// translation, marked «ترجمة آلية» like every interface string. Calm and short, no exclamation, no promise of a time,
// no technical name (CLAUDE.md §11). The choices' own names are the settings' (adhan-strings.ts ADHAN_TEXT.modes).
import { withPacks } from '../i18n/pack-core'
import type { BaseLang } from '../../../shared/langs'

export type AdhanSheetText = {
  /** The sheet's title, the question. */
  title: string
  /** Beside «مطلع الأذان» (and «الأذان كاملًا») while its file is on its way. */
  downloading: string
  /** The button that keeps the marked choice. */
  done: string
  /** Under the choices. */
  later: string
  /** Under «صوت تنبيه الصلاة» when the phone is read as silent or in a Focus. */
  silentNow: string
  /** The fixed line in its place while the phone's state cannot be read. */
  silentMaybe: string
}

const ADHAN_SHEET_TEXT_BASE: Record<BaseLang, AdhanSheetText> = {
  ar: {
    title: 'بأي صوت ينبّهك وقت الصلاة؟',
    downloading: 'يُنزَّل الآن',
    done: 'تم',
    later: 'تستطيع تغييره متى شئت من الإعدادات',
    silentNow: 'جوالك على الصامت أو التركيز، فلن يُسمع الصوت',
    silentMaybe: 'إن كان جوالك على الصامت أو التركيز، فقد لا يُسمع الصوت',
  },
  en: {
    title: 'Which sound should alert you at prayer time?',
    downloading: 'Downloading now',
    done: 'Done',
    later: 'You can change it at any time in Settings',
    silentNow: 'Your phone is on silent or Focus, so the sound will not be heard',
    silentMaybe: 'If your phone is on silent or Focus, the sound may not be heard',
  },
  ur: {
    title: 'نماز کے وقت آپ کو کس آواز سے اطلاع دی جائے؟',
    downloading: 'ابھی ڈاؤن لوڈ ہو رہا ہے',
    done: 'ہو گیا',
    later: 'آپ اسے جب چاہیں ترتیبات سے بدل سکتے ہیں',
    silentNow: 'آپ کا فون خاموش یا فوکس پر ہے، اس لیے آواز سنائی نہیں دے گی',
    silentMaybe: 'اگر آپ کا فون خاموش یا فوکس پر ہو تو آواز شاید سنائی نہ دے',
  },
  id: {
    title: 'Dengan suara apa Anda ingin diingatkan saat waktu salat?',
    downloading: 'Sedang diunduh',
    done: 'Selesai',
    later: 'Anda bisa mengubahnya kapan saja di Pengaturan',
    silentNow: 'Ponsel Anda dalam mode senyap atau Fokus, jadi suaranya tidak akan terdengar',
    silentMaybe: 'Jika ponsel Anda dalam mode senyap atau Fokus, suaranya mungkin tidak terdengar',
  },
  ms: {
    title: 'Dengan bunyi apakah anda mahu diingatkan pada waktu solat?',
    downloading: 'Sedang dimuat turun',
    done: 'Selesai',
    later: 'Anda boleh menukarnya bila-bila masa dalam Tetapan',
    silentNow: 'Telefon anda dalam mod senyap atau Fokus, jadi bunyinya tidak akan kedengaran',
    silentMaybe: 'Jika telefon anda dalam mod senyap atau Fokus, bunyinya mungkin tidak kedengaran',
  },
  tr: {
    title: 'Namaz vaktinde hangi sesle uyarılmak istersiniz?',
    downloading: 'Şimdi indiriliyor',
    done: 'Bitti',
    later: 'Bunu istediğiniz zaman Ayarlar’dan değiştirebilirsiniz',
    silentNow: 'Telefonunuz sessizde veya Odak modunda, bu yüzden ses duyulmayacak',
    silentMaybe: 'Telefonunuz sessizde veya Odak modundaysa ses duyulmayabilir',
  },
  fr: {
    title: 'Avec quel son vous avertir à l’heure de la prière ?',
    downloading: 'Téléchargement en cours',
    done: 'Terminé',
    later: 'Vous pouvez le changer à tout moment dans les Paramètres',
    silentNow: 'Votre téléphone est en mode silencieux ou Concentration, le son ne sera donc pas entendu',
    silentMaybe: 'Si votre téléphone est en mode silencieux ou Concentration, le son risque de ne pas être entendu',
  },
  es: {
    title: '¿Con qué sonido quieres que te avisemos a la hora de la oración?',
    downloading: 'Descargando ahora',
    done: 'Listo',
    later: 'Puedes cambiarlo cuando quieras en Ajustes',
    silentNow: 'Tu teléfono está en silencio o en modo de concentración, así que el sonido no se oirá',
    silentMaybe: 'Si tu teléfono está en silencio o en modo de concentración, puede que el sonido no se oiga',
  },
  bn: {
    title: 'নামাজের সময় কোন শব্দে আপনাকে জানানো হবে?',
    downloading: 'এখন ডাউনলোড হচ্ছে',
    done: 'হয়েছে',
    later: 'সেটিংস থেকে যেকোনো সময় এটি বদলাতে পারবেন',
    silentNow: 'আপনার ফোন সাইলেন্ট বা ফোকাসে আছে, তাই শব্দ শোনা যাবে না',
    silentMaybe: 'আপনার ফোন সাইলেন্ট বা ফোকাসে থাকলে শব্দ হয়তো শোনা যাবে না',
  },
  hi: {
    title: 'नमाज़ के वक़्त आपको किस आवाज़ से सूचना दी जाए?',
    downloading: 'अभी डाउनलोड हो रहा है',
    done: 'हो गया',
    later: 'इसे आप जब चाहें सेटिंग्स में बदल सकते हैं',
    silentNow: 'आपका फ़ोन साइलेंट या फ़ोकस पर है, इसलिए आवाज़ सुनाई नहीं देगी',
    silentMaybe: 'अगर आपका फ़ोन साइलेंट या फ़ोकस पर हो, तो आवाज़ शायद सुनाई न दे',
  },
}

export const ADHAN_SHEET_TEXT: Record<string, AdhanSheetText> = withPacks<AdhanSheetText>('web/src/native/adhan-sheet-strings.ts#ADHAN_SHEET_TEXT', ADHAN_SHEET_TEXT_BASE)
