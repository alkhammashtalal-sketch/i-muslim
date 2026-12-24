// The tasbih in the premium design (relay/w1/topics/tasbih-premium.md B11, Talal 13 Dec 21:30), behind
// VITE_POLISH_TASBIH: its new interface words. Arabic and English written for it, short and calm (CLAUDE.md §11); the
// other eight here and the later languages in their packs (web/src/i18n/packs/<code>.json) machine-translated like the
// rest of the interface, in the same work (CLAUDE.md §4). Every other word of the screen is the current screen's own
// (strings-tools.ts TOOLS), and the dhikr words are cut from the hadiths at run time: none is written here.
import type { Lang } from '../../../../../shared/api'
import { withPacks } from '../../../i18n/pack-core'

const ar = {
  focus: 'ملء الشاشة',
  endFocus: 'إنهاء ملء الشاشة',
  focusHint: 'اضغط في أي مكان في الشاشة',
  start: 'ابدأ',
  limit: 'الحد',
  limitIs: 'الحد: {n}',
}
export type TasbihPremiumStrings = typeof ar

const en: TasbihPremiumStrings = {
  focus: 'Focus mode',
  endFocus: 'End focus',
  focusHint: 'Tap anywhere on the screen',
  start: 'Start',
  limit: 'Limit',
  limitIs: 'Limit: {n}',
}

const ur: TasbihPremiumStrings = {
  focus: 'یکسوئی کا انداز',
  endFocus: 'یکسوئی ختم کریں',
  focusHint: 'اسکرین پر کہیں بھی دبائیں',
  start: 'شروع کریں',
  limit: 'حد',
  limitIs: 'حد: {n}',
}

const id: TasbihPremiumStrings = {
  focus: 'Mode fokus',
  endFocus: 'Akhiri fokus',
  focusHint: 'Tekan di mana saja di layar',
  start: 'Mulai',
  limit: 'Batas',
  limitIs: 'Batas: {n}',
}

const ms: TasbihPremiumStrings = {
  focus: 'Mod fokus',
  endFocus: 'Tamatkan fokus',
  focusHint: 'Tekan di mana-mana pada skrin',
  start: 'Mula',
  limit: 'Had',
  limitIs: 'Had: {n}',
}

const tr: TasbihPremiumStrings = {
  focus: 'Odak modu',
  endFocus: 'Odağı bitir',
  focusHint: 'Ekranın herhangi bir yerine dokunun',
  start: 'Başla',
  limit: 'Sınır',
  limitIs: 'Sınır: {n}',
}

const fr: TasbihPremiumStrings = {
  focus: 'Mode concentration',
  endFocus: 'Quitter la concentration',
  focusHint: 'Touchez n’importe où sur l’écran',
  start: 'Commencer',
  limit: 'Limite',
  limitIs: 'Limite : {n}',
}

const es: TasbihPremiumStrings = {
  focus: 'Modo concentración',
  endFocus: 'Salir de la concentración',
  focusHint: 'Toca cualquier lugar de la pantalla',
  start: 'Empezar',
  limit: 'Límite',
  limitIs: 'Límite: {n}',
}

const bn: TasbihPremiumStrings = {
  focus: 'মনোযোগ মোড',
  endFocus: 'মনোযোগ শেষ করুন',
  focusHint: 'পর্দার যেকোনো স্থানে চাপুন',
  start: 'শুরু করুন',
  limit: 'সীমা',
  limitIs: 'সীমা: {n}',
}

const hi: TasbihPremiumStrings = {
  focus: 'एकाग्रता मोड',
  endFocus: 'एकाग्रता समाप्त करें',
  focusHint: 'स्क्रीन पर कहीं भी दबाएँ',
  start: 'शुरू करें',
  limit: 'सीमा',
  limitIs: 'सीमा: {n}',
}

export const TASBIH_PREMIUM_TEXT: Record<Lang, TasbihPremiumStrings> = withPacks<TasbihPremiumStrings>('web/src/v2/polish/tasbih/strings-tasbih-premium.ts#TASBIH_PREMIUM_TEXT', {
  ar,
  en,
  ur,
  id,
  ms,
  tr,
  fr,
  es,
  bn,
  hi,
})
