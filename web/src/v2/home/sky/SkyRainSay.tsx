// Under the rain's supplication and the after-rain words on «السماء», outside Arabic (Talal, 1 Dec 02:37, decision 410
// question 2: «موافق»): the two lines every other dhikr has (add-on 0072-add266), how to say it in the reader's letters,
// then what it means, from the same files and in the same block (DhikrSay GlossLines, say-model.ts). The words are the
// rain situation's of «المواقف» (data/mawaqif.json «rain»: 0 «اللهم صَيِّبًا نافعًا», HadeethEnc 65527; 1 «مُطِرْنَا
// بِفَضْلِ اللهِ وَرَحْمَتِهِ», 65010), the same words the line above shows. Its own card under the line (the line is a link
// to the hadith; the credit here links to its edition), on the line's ivory card, under the sky (on it, the block reached the
// horizon's marks), loaded only when it rains and the reader is not reading Arabic.
// Nothing in Arabic: the line above stays as it is, and the first screen's lock (Arabic, no weather) is untouched.
import { useI18n } from '../../../i18n'
import { useSayFiles } from '../../daily/mawaqif/say-load'
import { GlossLines } from '../../daily/mawaqif/DhikrSay'
import { dhikrGloss } from '../../daily/mawaqif/say-model'

/** The rain situation's keys: the supplication when it rains, the believer's words after it. */
export const RAIN_SAY_KEY = { rain: 'mq:rain-0', after: 'mq:rain-1' } as const

export default function SkyRainSay({ when }: { when: keyof typeof RAIN_SAY_KEY }) {
  const { content } = useI18n()
  const files = useSayFiles()
  if (content === 'ar' || !files) return null
  const k = RAIN_SAY_KEY[when]
  const g = dhikrGloss(k, files)
  if (!g || (!g.say && !g.meaning && !g.meaningNone)) return null
  return (
    <div className="sky-rain-say" data-testid={`sky-${when === 'rain' ? 'rain' : 'after-rain'}-say`}>
      <GlossLines g={g} k={k} />
    </div>
  )
}
