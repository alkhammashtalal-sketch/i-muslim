import type { Lang } from '../../../shared/api'
import { STRINGS } from '../i18n'
import type { Strings } from '../i18n/en'
import { getExplainStatus, postExplain } from '../quran/api'
import { explainOffered, METHOD2_DRAFT_LANGS } from '../../../shared/langs'
import { getReviewed } from '../quran/reviewed'
import { speakable, type Heard } from '../trust/speakable'
import { fmt } from '../quran/format'
import { ayahPlayer, type Recited } from './recite'
import { VOICE_MODE } from './voicemode-strings'
import { loadVoices, pickVoice, speak, type Reading } from './speaker'
import { numberLocale } from '../i18n/digits'

/** Starts reading a reply aloud with the device voices, by the rules of trust/speakable.ts (no ayah or hadith text is
 *  ever read by a machine voice). Outside Arabic, the first passage's machine explanation is asked for first (cached
 *  on the server per passage and language). Returns null when the device has no voice for the language, and
 *  undefined when `alive()` turned false meanwhile (the user moved on). Shared by VoiceChat and VoiceMode.
 *  An ayah known for certain is heard in the reciter's recorded voice instead of its fixed line (command 19, voice/recite.ts);
 *  `onRecite` is told what plays. */
export async function startReading(
  heard: Heard,
  lang: Lang,
  t: Strings,
  alive: () => boolean,
  onRecite?: (r: Recited | null) => void,
): Promise<Reading | null | undefined> {
  let explanation: string | undefined
  // Whether the machine explanation is on (/api/explain): off, nothing is asked for and nothing «machine» is read.
  // the eight method-2 drafts only once the Worker reviews their explanations (`anylang`, add-on 0072-add178 §3.8)
  const status = heard.type === 'answer' && !heard.disputed && lang !== 'ar' && explainOffered(lang) ? await getExplainStatus() : null
  const explainOn = !!status?.enabled && (!(METHOD2_DRAFT_LANGS as readonly string[]).includes(lang) || !!status.anylang)
  if (heard.type === 'answer' && !heard.disputed && lang !== 'ar' && !heard.direct && heard.explanation.length === 0) {
    const q = heard.quotes[0]
    if (q && (q.kind === 'ayah' || q.kind === 'aqeedah') && explainOn) {
      const r = await postExplain(q.id, lang)
      if ('text' in r) explanation = r.text
    }
  }
  // The reviewed translation of al-Muyassar (command 21), when one is published for the first source: read after the
  // English meaning, under its own label (speakMachineMuyassar).
  let reviewed = false
  if (!explanation && heard.type === 'answer' && !heard.disputed && lang !== 'ar' && heard.quotes[0]?.kind === 'ayah') {
    const r = await getReviewed(heard.quotes[0].id, lang)
    if (r) {
      explanation = r.text
      reviewed = true
    }
  }
  if (!alive()) return undefined
  const voices = await loadVoices()
  if (!alive()) return undefined
  if (!pickVoice(voices, lang)) return null
  const parts = speakable({ res: heard, lang, t, ar: STRINGS.ar, explanation, meaningEn: explainOn || reviewed })
  // The first source is read; the others stay on screen, and the reading says how many (command 20).
  const others = heard.type === 'answer' && !heard.disputed ? heard.quotes.length - 1 : 0
  if (others > 0 && parts.length) {
    const forms = VOICE_MODE[lang].more
    const line = forms[new Intl.PluralRules(lang).select(others)] ?? forms.other
    parts.splice(parts.length - 1, 0, { kind: 'say', text: fmt(line, { n: new Intl.NumberFormat(numberLocale(lang, { region: lang === 'ar' ? 'SA' : undefined })).format(others) }), lang })
  }
  return speak(parts, voices, { onAyah: ayahPlayer(lang, onRecite) })
}
