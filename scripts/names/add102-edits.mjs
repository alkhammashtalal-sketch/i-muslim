// Add-on 0072-add102 §1 (the coordinator, 2 November): where the English translation found the Arabic of our own
// readings unclear, the Arabic itself is corrected, after checking it against the ayah or the source the entry shows;
// a quote from a book is never touched (al-Saʿdī's «علم بالعلم» and al-Ḥalīmī's «الغلول» were checked on shamela.ws
// and stay as printed). Applied by scripts/names/daily-build.mjs after add7-edits.mjs, each `before` found once in the
// reading. The list with its reasons: relay/w1/0072-review-queue/translate-en/fixes.md.
export const EDITS = [
  // المؤمن: «لا يخلف الحق» was unclear; al-Saʿdī's meaning on the card is «المصدق لرسله بالبينات».
  { n: 61, at: 'easy', rule: 'clarity', before: 'ويعلم أن ربه لا يخلف الحق ولا يظلم أحدًا.', after: 'ويعلم أن ربه يصدّق رسله بالحق، ولا يظلم أحدًا.' },
  // المحيط: «يعلمك» read both «يَعلَمك» and «يُعلّمك»; the entry's own deep reading says «محيط بحاله».
  { n: 67, at: 'easy', rule: 'clarity', before: 'المحيط يعلمك ويملك أمرك', after: 'المحيط يعلم حالك ويملك أمرك' },
  // الرفيق: «وفضله عليه» was unclear; the entry's meaning gives Muslim's words «ويعطي عليه ما لا يعطي على العنف».
  { n: 87, at: 'deep:0', rule: 'clarity', before: 'عن رفق الله ومحبته للرفق وفضله عليه.', after: 'عن رفق الله ومحبته للرفق، وإعطائه عليه ما لا يعطي على العنف.' },
  // الستير: «وأثبت» read as «I affirmed»; the passive is meant.
  { n: 96, at: 'meaning', rule: 'clarity', before: 'وأثبت هنا لتصحيح حديثه.', after: 'وأُثبِت هنا لتصحيح حديثه.' },
]
