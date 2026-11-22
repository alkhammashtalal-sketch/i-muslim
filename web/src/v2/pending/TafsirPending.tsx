// The ayah panel's «الترجمة قيد التنفيذ» (add-on 0072-add241 §1): above al-Muyassar in Arabic, when nothing in the reader's
// language takes the tafsir's place (ReviewedBox's own answer, useTafsirPlace) and no world language can ask for its own.
import type { Meaning } from '../../../../shared/api'
import { isPaidWorldLang } from '../../../../shared/world-langs'
import { useI18n } from '../../i18n'
import { useTafsirPlace } from '../../trust/ReviewedBox'
import { ayahRef, tafsirStandsIn } from './pending-model'
import { PendingTranslation } from './PendingTranslation'

/** `text`: the Arabic al-Muyassar shown under it, for the «ترجمة فورية» slot. */
export function TafsirPending({ id, meaning, text }: { id: string; meaning?: Meaning | null; text?: string }) {
  const { lang, world } = useI18n()
  const { resolved, shown } = useTafsirPlace(id, meaning)
  if (!tafsirStandsIn({ lang, resolved, shown: shown.length, paidWorld: isPaidWorldLang(world) })) return null
  return <PendingTranslation type="tafsir" id={ayahRef(id)} text={text} />
}
