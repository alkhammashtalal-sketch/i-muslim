// Under a dhikr, outside Arabic (add-ons 0072-add264 and 0072-add266): how to say it, then what it means (say-model.ts),
// in the block the adhkar already use for Hisn al-Muslim's meaning under the Arabic (hisn.tsx HisnMeaning,
// .dhikr-hisn: its label, the text, the credit with the edition's page), the pronunciation first and unlabelled, as the
// Names show theirs under the name (NameGloss .ng-pron). The Arabic above stays as it is. Where the reader's language
// has no approved translation of the dhikr: the line that says so, then the English edition's where there is one.
// Nothing in Arabic. Used on the mawaqif pages, the adhkar lists and sections, and the tasbih.
import type { Lang } from '../../../../../shared/api'
import { useTools } from '../ToolParts'
import { TOOLS } from '../strings-tools'
import { hisnCredit } from '../adhkar/hisn-model'
import { dhikrGloss, glossSources, type DhikrGloss, type GlossSource, type SayFiles } from './say-model'
import '../tools.css'
import '../../method2/m2.css'

/** The credit of one source: «<book> · <translator or publisher> · IslamHouse», or «HadeethEnc». Another IslamHouse
 *  book (add-on 0072-add269) by its own title as IslamHouse gives it. */
export function glossCredit(source: GlossSource, edition: string, s: (typeof TOOLS)[Lang]): string {
  if (source.kind === 'book') return hisnCredit(source.title, source.by)
  return source.kind === 'hisn' ? hisnCredit((TOOLS[edition as Lang] ?? s).hisnBook, source.by, source.site) : 'HadeethEnc'
}

/** The two lines of a gloss already made (the tasbih passes one per word). `meaning={false}`: the reading alone (a
 *  card whose title already is the meaning, HadeethEnc's own, as the adhkar categories show it). `none={false}`: no
 *  «no approved translation» line, where the hadith's own translation in the reader's language is shown in the same
 *  card, right under these words (the adhkar categories' HadithBlock). */
export function GlossLines({ g, k, meaning = true, none: noneLine = true }: { g: DhikrGloss | null; k: string; meaning?: boolean; none?: boolean }) {
  const { s } = useTools()
  if (!g) return null
  const none = meaning && noneLine && g.meaningNone
  // the English edition's meaning comes only with the line that says the reader's language has none
  const m = meaning && (!g.meaningNone || none) ? g.meaning : null
  if (!g.say && !m && !none) return null
  const src = glossSources({ ...g, meaning: m })
  return (
    <div className="dhikr-hisn" data-testid={`hisn-${k}`}>
      {g.say && (
        <p className="say" lang={g.say.lang} dir={g.say.dir} data-testid="dhikr-say" data-from={g.say.from}>
          {g.say.text}
        </p>
      )}
      {none && (
        <p className="none" data-testid="dhikr-none">
          {s.noApprovedTr}
        </p>
      )}
      {m && (
        <>
          <p className="lbl">
            {s.hisnLabel} · <span data-human="">{s.humanTr}</span>
          </p>
          <p className="txt" lang={m.lang} dir={m.dir} data-testid="dhikr-meaning" data-from={m.from}>
            {m.text}
          </p>
        </>
      )}
      {src.length > 0 && (
        <p className="src">
          {src.map(({ source, edition }) => (
            <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" data-testid="hisn-credit">
              {glossCredit(source, edition, s)}
            </a>
          ))}
        </p>
      )}
    </div>
  )
}

export function DhikrSay({ files, k, meaning = true, none = true }: { files: SayFiles | null; k: string; meaning?: boolean; none?: boolean }) {
  return <GlossLines g={files ? dhikrGloss(k, files) : null} k={k} meaning={meaning} none={none} />
}
