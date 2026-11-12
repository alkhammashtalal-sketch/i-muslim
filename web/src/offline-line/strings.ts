// «بلا إنترنت» (B11 of release 1.3, add-on 0072-add160 §ب11): the one calm line a part of a screen shows, with no
// connection, in place of what it reads from the server and does not have yet (a hadith's page, an occasion's or a
// situation's hadith, a book's passage, the mosques nearby). No error, no blame, no exclamation mark (CLAUDE.md §11).
// Arabic first, English reviewed beside it, the other eight machine translations of the interface; the 22 later
// languages in their packs (web/src/i18n/packs, machine translation, «ترجمة آلية» as the others).
import type { Lang } from '../../../shared/api'
import type { BaseLang } from '../../../shared/langs'
import { withPacks } from '../i18n/pack-core'

export type OfflineLineStrings = { connect: string }

const OFFLINE_LINE_BASE: Record<BaseLang, OfflineLineStrings> = {
  ar: { connect: 'يظهر هذا مع الاتصال.' },
  en: { connect: 'This appears when you are connected.' },
  ur: { connect: 'یہ انٹرنیٹ سے جڑنے پر ظاہر ہوگا۔' },
  id: { connect: 'Ini muncul saat Anda terhubung ke internet.' },
  ms: { connect: 'Ini dipaparkan apabila anda bersambung ke internet.' },
  tr: { connect: 'Bu, internete bağlandığınızda görünür.' },
  fr: { connect: 'Ceci s’affiche lorsque vous êtes connecté.' },
  es: { connect: 'Esto aparece cuando tienes conexión.' },
  bn: { connect: 'ইন্টারনেট সংযোগ থাকলে এটি দেখা যাবে।' },
  hi: { connect: 'यह इंटरनेट से जुड़ने पर दिखेगा।' },
}

export const OFFLINE_LINE: Record<Lang, OfflineLineStrings> = withPacks<OfflineLineStrings>('web/src/offline-line/strings.ts#OFFLINE_LINE', OFFLINE_LINE_BASE)

/** True when the device says it has no connection (navigator.onLine false): the calm line, not a failure. */
export const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false
