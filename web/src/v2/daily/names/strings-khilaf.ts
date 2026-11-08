// The two labels of a name's «فيها أكثر من قول» box (./NameKhilaf.tsx, add-on 0072-add157 §2 and §7): the heading over
// the views and the link to each view's page, in the interface's language. The views themselves stay Arabic, as their
// scholars said them. The ten here; the later languages from their packs (withPacks).
import type { BaseLang, Lang } from '../../../../../shared/langs'
import { withPacks } from '../../../i18n/pack-core'

export type KhilafStrings = { head: string; open: string }

const KHILAF_BASE: Record<BaseLang, KhilafStrings> = {
  ar: { head: 'الأقوال ومن قالها', open: 'افتح الصفحة' },
  en: { head: 'The views and who held them', open: 'Open the page' },
  ur: { head: 'اقوال اور ان کے قائلین', open: 'صفحہ کھولیں' },
  id: { head: 'Pendapat-pendapat dan siapa yang berpendapat', open: 'Buka halaman' },
  ms: { head: 'Pendapat-pendapat dan siapa yang berpegang dengannya', open: 'Buka halaman' },
  tr: { head: 'Görüşler ve sahipleri', open: 'Sayfayı aç' },
  fr: { head: 'Les avis et qui les a soutenus', open: 'Ouvrir la page' },
  es: { head: 'Las opiniones y quiénes las sostuvieron', open: 'Abrir la página' },
  bn: { head: 'মতসমূহ ও যাঁরা তা বলেছেন', open: 'পাতাটি খুলুন' },
  hi: { head: 'मत और उनके कहने वाले', open: 'पन्ना खोलें' },
}

export const KHILAF: Record<Lang, KhilafStrings> = withPacks<KhilafStrings>('web/src/v2/daily/names/strings-khilaf.ts#KHILAF', KHILAF_BASE)
