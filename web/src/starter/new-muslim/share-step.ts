// «شارك كبطاقة» of a step of «المسلم الجديد» (all-pages-1224 §3), one for both designs of the page: the step's texts as
// its page shows them (./texts.ts, letter for letter), for ../../v2/cards/decks.ts stepDeck. Our own words of the step
// are not on the cards.
import type { Lang } from '../../../../shared/api'
import type { StepText } from '../../v2/cards/decks'
import type { Deck } from '../../v2/cards/model'
import { nmStepPath, type NmStep } from './data'
import { NM } from './strings'
import { AYAT, HADITH, hadithIdOf, isAyah, loadLangTexts, type LangTexts } from './texts'

export function stepTexts(step: NmStep, lang: Lang, tr: LangTexts | null): StepText[] {
  return step.texts.flatMap((id): StepText[] => {
    if (isAyah(id)) {
      const a = AYAT[id]
      return a ? [{ kind: 'ayah', sura: a.sura, aya: a.aya, name: a.sura_name, text: a.text, textEn: a.text_en, muyassar: a.muyassar, meaning: lang === 'ar' ? null : tr?.ayat[id] }] : []
    }
    const hid = hadithIdOf(id)
    const h = hid ? HADITH[hid] : undefined
    return hid && h ? [{ kind: 'hadith', id: hid, text: h.text, grade: h.grade, attribution: h.attribution, version: h.version, tr: lang === 'ar' ? null : tr?.hadith[hid] }] : []
  })
}

export async function makeStepDeck(step: NmStep, lang: Lang): Promise<Deck | null> {
  const [tr, { stepDeck }] = await Promise.all([loadLangTexts(lang), import('../../v2/cards/decks')])
  return stepDeck(stepTexts(step, lang, tr), lang, { id: step.id, title: step.title[lang] ?? step.title.en, kicker: NM[lang].title, href: nmStepPath(step.id) })
}
