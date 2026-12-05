// The prayer page's own lines of add-on 0072-add271 (go.md §1): the prayer whose time is current and its end in its own
// words (Fajr until sunrise; Asr's chosen time until the yellowing and its necessity until Maghrib; Isha's chosen time
// until the middle of the night), the waits, «الآن», the question after midnight and its matter, and Duha. Apart from
// TODAY so they load with the page, not before the first screen (add-on 0072-add160 §ب12); the short lines the home and
// the widgets show stay in TODAY. Arabic and English reviewed, the others machine translation as the rest of the
// interface; the later languages from their packs.
import type { Lang } from '../../../../shared/api'
import { withPacks } from '../../i18n/pack-core'

const en = {
  currentLine: '{p} time is now — it ends at {t} ({r})',
  afterSunriseLine: 'No obligatory prayer is due now; waiting for {p} time to begin',
  afterMidnightLine: 'Midnight has passed: the end of the chosen time for {p}',
  nowTag: 'Now',
  asrLine: '{p} time is now — the chosen time lasts until the sun turns yellow, and the time of necessity until {m} {t}',
  ishaLine: '{p} time is now — the chosen time lasts until {r} {t}',
  afterMidnightQ: 'And after midnight?',
  ishaDifferTopic: 'The time of Isha after midnight',
  duhaLine: 'The Duha prayer (voluntary): from {a} to {b}',
}
export type PrayerNowStrings = typeof en

const ar: PrayerNowStrings = {
  currentLine: 'وقت {p} قائم — ينتهي {t} ({r})',
  afterSunriseLine: 'لا صلاة مفروضة قائمة الآن، والانتظار حتى يدخل وقت {p}',
  afterMidnightLine: 'مضى منتصف الليل، وهو آخر وقت {p} المختار',
  nowTag: 'الآن',
  asrLine: 'وقت {p} قائم — آخر الوقت المختار: اصفرار الشمس، ووقت الضرورة إلى {m} {t}',
  ishaLine: 'وقت {p} قائم — آخر الوقت المختار: {r} {t}',
  afterMidnightQ: 'وما بعد منتصف الليل؟',
  ishaDifferTopic: 'وقت العشاء بعد منتصف الليل',
  duhaLine: 'ووقت صلاة الضحى (نافلة): من {a} إلى {b}',
}

const ur: PrayerNowStrings = {
  currentLine: 'ابھی {p} کا وقت ہے — {t} پر ختم ({r})',
  afterSunriseLine: 'ابھی کسی فرض نماز کا وقت نہیں، {p} کے وقت کا انتظار',
  afterMidnightLine: 'آدھی رات گزر گئی، جو {p} کا مختار آخری وقت ہے',
  nowTag: 'ابھی',
  asrLine: 'ابھی {p} کا وقت ہے — مختار وقت سورج کے زرد ہونے تک، اور ضرورت کا وقت {m} {t} تک',
  ishaLine: 'ابھی {p} کا وقت ہے — مختار وقت {r} {t} تک',
  afterMidnightQ: 'اور آدھی رات کے بعد؟',
  ishaDifferTopic: 'آدھی رات کے بعد عشاء کا وقت',
  duhaLine: 'چاشت (ضحیٰ) کی نماز (نفل): {a} سے {b} تک',
}

const id: PrayerNowStrings = {
  currentLine: 'Sekarang waktu {p} — berakhir {t} ({r})',
  afterSunriseLine: 'Tidak ada salat wajib saat ini; menunggu masuk waktu {p}',
  afterMidnightLine: 'Tengah malam telah lewat: akhir waktu pilihan {p}',
  nowTag: 'Sekarang',
  asrLine: 'Sekarang waktu {p} — waktu pilihan hingga matahari menguning, dan waktu darurat hingga {m} {t}',
  ishaLine: 'Sekarang waktu {p} — waktu pilihan hingga {r} {t}',
  afterMidnightQ: 'Dan setelah tengah malam?',
  ishaDifferTopic: 'Waktu Isya setelah tengah malam',
  duhaLine: 'Salat Duha (sunah): dari {a} hingga {b}',
}

const ms: PrayerNowStrings = {
  currentLine: 'Kini waktu {p} — berakhir {t} ({r})',
  afterSunriseLine: 'Tiada solat fardu ketika ini; menunggu masuk waktu {p}',
  afterMidnightLine: 'Tengah malam telah berlalu: akhir waktu pilihan {p}',
  nowTag: 'Kini',
  asrLine: 'Kini waktu {p} — waktu pilihan hingga matahari menguning, dan waktu darurat hingga {m} {t}',
  ishaLine: 'Kini waktu {p} — waktu pilihan hingga {r} {t}',
  afterMidnightQ: 'Dan selepas tengah malam?',
  ishaDifferTopic: 'Waktu Isyak selepas tengah malam',
  duhaLine: 'Solat Duha (sunat): dari {a} hingga {b}',
}

const tr: PrayerNowStrings = {
  currentLine: 'Şu an {p} vakti — bitiş {t} ({r})',
  afterSunriseLine: 'Şu an farz namaz vakti yok; {p} vaktinin girmesi bekleniyor',
  afterMidnightLine: 'Gece yarısı geçti: {p} için muhtar vaktin sonu',
  nowTag: 'Şimdi',
  asrLine: 'Şu an {p} vakti — muhtar vakit güneş sararıncaya kadar, zaruret vakti {m} {t} saatine kadar',
  ishaLine: 'Şu an {p} vakti — muhtar vakit {r} {t} saatine kadar',
  afterMidnightQ: 'Peki gece yarısından sonra?',
  ishaDifferTopic: 'Gece yarısından sonra yatsı vakti',
  duhaLine: 'Duha namazı (nafile): {a} ile {b} arası',
}

const fr: PrayerNowStrings = {
  currentLine: 'C’est le temps de {p} — il prend fin à {t} ({r})',
  afterSunriseLine: 'Aucune prière obligatoire n’est due maintenant ; en attente du temps de {p}',
  afterMidnightLine: 'Minuit est passé : fin du temps choisi de {p}',
  nowTag: 'Maintenant',
  asrLine: 'C’est le temps de {p} — le temps choisi dure jusqu’au jaunissement du soleil, et le temps de nécessité jusqu’à {m} {t}',
  ishaLine: 'C’est le temps de {p} — le temps choisi dure jusqu’à {r} {t}',
  afterMidnightQ: 'Et après minuit ?',
  ishaDifferTopic: 'Le temps de l’Isha après minuit',
  duhaLine: 'La prière de Duha (surérogatoire) : de {a} à {b}',
}

const es: PrayerNowStrings = {
  currentLine: 'Ahora es el tiempo de {p} — termina a las {t} ({r})',
  afterSunriseLine: 'No hay oración obligatoria ahora; se espera el tiempo de {p}',
  afterMidnightLine: 'Ya pasó la medianoche: fin del tiempo preferido de {p}',
  nowTag: 'Ahora',
  asrLine: 'Ahora es el tiempo de {p} — el tiempo preferido dura hasta que el sol amarillea, y el tiempo de necesidad hasta {m} {t}',
  ishaLine: 'Ahora es el tiempo de {p} — el tiempo preferido dura hasta {r} {t}',
  afterMidnightQ: '¿Y después de la medianoche?',
  ishaDifferTopic: 'El tiempo del Isha después de la medianoche',
  duhaLine: 'La oración de Duha (voluntaria): de {a} a {b}',
}

const bn: PrayerNowStrings = {
  currentLine: 'এখন {p}-এর ওয়াক্ত — শেষ {t} ({r})',
  afterSunriseLine: 'এখন কোনো ফরজ নামাজের ওয়াক্ত নেই; {p}-এর ওয়াক্তের অপেক্ষা',
  afterMidnightLine: 'মধ্যরাত পেরিয়েছে: {p}-এর পছন্দনীয় সময়ের শেষ',
  nowTag: 'এখন',
  asrLine: 'এখন {p}-এর ওয়াক্ত — পছন্দনীয় সময় সূর্য হলুদ হওয়া পর্যন্ত, আর প্রয়োজনের সময় {m} {t} পর্যন্ত',
  ishaLine: 'এখন {p}-এর ওয়াক্ত — পছন্দনীয় সময় {r} {t} পর্যন্ত',
  afterMidnightQ: 'আর মধ্যরাতের পরে?',
  ishaDifferTopic: 'মধ্যরাতের পরে এশার সময়',
  duhaLine: 'চাশতের (দুহা) নামাজ (নফল): {a} থেকে {b}',
}

const hi: PrayerNowStrings = {
  currentLine: 'अभी {p} का वक़्त — {t} पर समाप्त ({r})',
  afterSunriseLine: 'अभी किसी फ़र्ज़ नमाज़ का वक़्त नहीं; {p} के वक़्त का इंतज़ार',
  afterMidnightLine: 'आधी रात बीत गई: {p} के पसंदीदा वक़्त का अंत',
  nowTag: 'अभी',
  asrLine: 'अभी {p} का वक़्त — पसंदीदा वक़्त सूरज के पीला होने तक, और ज़रूरत का वक़्त {m} {t} तक',
  ishaLine: 'अभी {p} का वक़्त — पसंदीदा वक़्त {r} {t} तक',
  afterMidnightQ: 'और आधी रात के बाद?',
  ishaDifferTopic: 'आधी रात के बाद इशा का वक़्त',
  duhaLine: 'चाश्त (ज़ुहा) की नमाज़ (नफ़्ल): {a} से {b} तक',
}

export const PRAYER_NOW: Record<Lang, PrayerNowStrings> = withPacks<PrayerNowStrings>('web/src/v2/daily/strings-prayer-now.ts#PRAYER_NOW', { ar, en, ur, id, ms, tr, fr, es, bn, hi })
