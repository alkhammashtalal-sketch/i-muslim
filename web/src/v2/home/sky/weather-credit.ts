// Open-Meteo's credit where its data shows (D6 and D7 of relay/w1/0072-review-queue/release-1.2-docs/stores-final-ar.md;
// the proposal in open-meteo-attribution-ar.md; add-ons 0072-add147 §3 and 0072-add148). Their licence page: «You must
// include a link next to any location Open-Meteo data are displayed». Talal approved D6 and D7 (add-on 0072-add150 §5,
// 6 November): both ON in every build. Three build switches:
//   VITE_OM_CREDIT_CARD      D6 as approved, option A («الحرارة زر بلا تغيير في شكلها، يفتح بطاقة فيها المصدر ورابطه»):
//                            the temperature itself is a button, drawn exactly as before, and a tap (or Enter, Space)
//                            opens a small card in the sky (as a star's): the temperature, the weather, «بيانات الطقس
//                            من أوبن ميتيو» linked to open-meteo.com, and «المصادر والشكر». ON unless the build sets
//                            it to «off».
//   VITE_OM_CREDIT_LINK=on   the quieter option Talal did not choose (add148): the temperature itself is the link to
//                            open-meteo.com, with no card. Only when the card is turned off; off by default.
//   VITE_OM_CREDIT_LOOK      D7 as approved: under the looks in «مظهر يومك», «طقس مكانك من خدمة أوبن ميتيو، بموضع
//                            تقريبي», the service's name linked. ON unless the build sets it to «off».
// With CARD and LOOK set to «off», SkyTop and LookSettings render exactly what they rendered before this file.
import type { Lang } from '../../../../../shared/api'
import type { Card } from './info'
import { SKY_TEXT, fill } from './strings'
import type { WeatherNow, Weather } from './weather'
import { withPacks } from '../../../i18n/pack-core'
import type { BaseLang } from '../../../../../shared/langs'

export const OPEN_METEO_SITE = 'https://open-meteo.com/'

type Env = Record<string, string | boolean | undefined>
const on = (env: Env | undefined, key: string) => env?.[key] === 'on'
const off = (env: Env | undefined, key: string) => env?.[key] === 'off'
/** The switches, read from the build (vite's import.meta.env); the env is a parameter for the tests. */
export function creditSwitches(env: Env | undefined = (import.meta as { env?: Env }).env) {
  const card = !off(env, 'VITE_OM_CREDIT_CARD')
  return { temp: card ? ('card' as const) : on(env, 'VITE_OM_CREDIT_LINK') ? ('link' as const) : null, look: !off(env, 'VITE_OM_CREDIT_LOOK') }
}

export type CreditText = {
  /** The service's name: in Arabic letters in Arabic and Urdu (CLAUDE.md §8: no Latin inside Arabic text). */
  name: string
  /** The temperature's spoken name with the credit: {n} the number with its unit, {name}. */
  tempFrom: string
  /** The card's title. */
  title: string
  /** The card's source line, the link's text: {name}. */
  by: string
  states: Record<Weather, string>
  /** D7: the line under the looks; {name} becomes the link. */
  look: string
}

const CREDIT_TEXT_BASE: Record<BaseLang, CreditText> = {
  ar: {
    name: 'أوبن ميتيو',
    tempFrom: 'الحرارة الآن {n}، بيانات الطقس من {name}',
    title: 'الطقس الآن',
    by: 'بيانات الطقس من {name}',
    states: { clear: 'صحو', partly: 'غائم جزئيًا', cloudy: 'غائم', rain: 'مطر' },
    look: 'طقس مكانك من خدمة {name}، بموضع تقريبي',
  },
  en: {
    name: 'Open-Meteo',
    tempFrom: 'Temperature now {n}, weather data by {name}',
    title: 'Weather now',
    by: 'Weather data by {name}',
    states: { clear: 'Clear', partly: 'Partly cloudy', cloudy: 'Cloudy', rain: 'Rain' },
    look: 'Your place’s weather comes from the {name} service, using an approximate location',
  },
  ur: {
    name: 'اوپن میٹیو',
    tempFrom: 'اس وقت درجۂ حرارت {n}، موسم کا ڈیٹا {name} سے',
    title: 'اس وقت موسم',
    by: 'موسم کا ڈیٹا {name} سے',
    states: { clear: 'صاف', partly: 'جزوی ابر آلود', cloudy: 'ابر آلود', rain: 'بارش' },
    look: 'آپ کی جگہ کا موسم {name} سے، تخمینی مقام کے ساتھ',
  },
  id: {
    name: 'Open-Meteo',
    tempFrom: 'Suhu sekarang {n}, data cuaca dari {name}',
    title: 'Cuaca sekarang',
    by: 'Data cuaca dari {name}',
    states: { clear: 'Cerah', partly: 'Berawan sebagian', cloudy: 'Berawan', rain: 'Hujan' },
    look: 'Cuaca tempat Anda dari {name}, dengan lokasi perkiraan',
  },
  ms: {
    name: 'Open-Meteo',
    tempFrom: 'Suhu sekarang {n}, data cuaca daripada {name}',
    title: 'Cuaca sekarang',
    by: 'Data cuaca daripada {name}',
    states: { clear: 'Cerah', partly: 'Separa mendung', cloudy: 'Mendung', rain: 'Hujan' },
    look: 'Cuaca tempat anda daripada {name}, dengan lokasi anggaran',
  },
  tr: {
    name: 'Open-Meteo',
    tempFrom: 'Şu anki sıcaklık {n}, hava durumu verisi {name} kaynağından',
    title: 'Şu anki hava',
    by: 'Hava durumu verisi: {name}',
    states: { clear: 'Açık', partly: 'Parçalı bulutlu', cloudy: 'Bulutlu', rain: 'Yağmurlu' },
    look: 'Bulunduğunuz yerin havası {name} hizmetinden, yaklaşık bir konumla',
  },
  fr: {
    name: 'Open-Meteo',
    tempFrom: 'Température actuelle {n}, données météo de {name}',
    title: 'La météo maintenant',
    by: 'Données météo de {name}',
    states: { clear: 'Dégagé', partly: 'Partiellement nuageux', cloudy: 'Nuageux', rain: 'Pluie' },
    look: 'La météo de votre lieu vient de {name}, à partir d’une position approximative',
  },
  es: {
    name: 'Open-Meteo',
    tempFrom: 'Temperatura ahora {n}, datos del tiempo de {name}',
    title: 'El tiempo ahora',
    by: 'Datos del tiempo de {name}',
    states: { clear: 'Despejado', partly: 'Parcialmente nublado', cloudy: 'Nublado', rain: 'Lluvia' },
    look: 'El tiempo de tu lugar viene de {name}, a partir de una ubicación aproximada',
  },
  bn: {
    name: 'Open-Meteo',
    tempFrom: 'এখন তাপমাত্রা {n}, আবহাওয়ার তথ্য {name} থেকে',
    title: 'এখন আবহাওয়া',
    by: 'আবহাওয়ার তথ্য {name} থেকে',
    states: { clear: 'পরিষ্কার', partly: 'আংশিক মেঘলা', cloudy: 'মেঘলা', rain: 'বৃষ্টি' },
    look: 'আপনার জায়গার আবহাওয়া {name} থেকে, আনুমানিক অবস্থান দিয়ে',
  },
  hi: {
    name: 'Open-Meteo',
    tempFrom: 'अभी तापमान {n}, मौसम का डेटा {name} से',
    title: 'अभी मौसम',
    by: 'मौसम का डेटा {name} से',
    states: { clear: 'साफ़', partly: 'आंशिक बादल', cloudy: 'बादल', rain: 'बारिश' },
    look: 'आपकी जगह का मौसम {name} से, अनुमानित स्थान के साथ',
  },
}
export const CREDIT_TEXT: Record<Lang, CreditText> = withPacks<CreditText>('web/src/v2/home/sky/weather-credit.ts#CREDIT_TEXT', CREDIT_TEXT_BASE)

export const creditText = (lang: Lang) => CREDIT_TEXT[lang] ?? CREDIT_TEXT.ar

/** D6's card: the temperature and the weather now, and the source linked where the data shows. */
export function weatherCard(wx: WeatherNow, temp: string, lang: Lang): Card {
  const c = creditText(lang)
  const t = SKY_TEXT[lang] ?? SKY_TEXT.ar
  return {
    kind: 'weather',
    title: c.title,
    lines: [fill(t.tempNow, { n: temp }), c.states[wx.state]],
    rows: [],
    link: { href: OPEN_METEO_SITE, text: fill(c.by, { name: c.name }) },
  }
}
