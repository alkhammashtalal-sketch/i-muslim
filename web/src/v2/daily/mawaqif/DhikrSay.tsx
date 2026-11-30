// Under a dhikr of «أذكار المواقف», outside Arabic (add-on 0072-add264): how to say it, then what it means
// (say-model.ts), in the block the adhkar already use for Hisn al-Muslim's meaning under the Arabic (hisn.tsx
// HisnMeaning, .dhikr-hisn: its label, the text, the credit with the edition's page), the pronunciation first and
// unlabelled, as the Names show theirs under the name (NameGloss .ng-pron). The Arabic above stays as it is. A reading by
// rule (AUTO_SAY, OFF) carries its mark. Nothing in Arabic, and nothing where no source has either line.
import type { Lang } from '../../../../../shared/api'
import { useTools } from '../ToolParts'
import { TOOLS } from '../strings-tools'
import { hisnCredit } from '../adhkar/hisn-model'
import { dhikrGloss, glossSources, type SayFiles } from './say-model'
import '../tools.css'
import '../../method2/m2.css'

export function DhikrSay({ files, k }: { files: SayFiles | null; k: string }) {
  const { s } = useTools()
  const g = files ? dhikrGloss(k, files) : null
  if (!g || (!g.say && !g.meaning)) return null
  return (
    <div className="dhikr-hisn" data-testid={`hisn-${k}`}>
      {g.say && (
        <p className="say" lang={g.say.lang} dir={g.say.dir} data-testid="dhikr-say" data-from={g.say.from}>
          {g.say.text}
          {g.say.from === 'auto' && (
            <span className="m2-mark" data-testid="say-auto">
              {s.sayAuto}
            </span>
          )}
        </p>
      )}
      {g.meaning && (
        <>
          <p className="lbl">
            {s.hisnLabel} · <span data-human="">{s.humanTr}</span>
          </p>
          <p className="txt" lang={g.meaning.lang} dir={g.meaning.dir} data-testid="dhikr-meaning">
            {g.meaning.text}
          </p>
        </>
      )}
      <p className="src">
        {glossSources(g).map(({ source, edition }) => (
          <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" data-testid="hisn-credit">
            {hisnCredit((TOOLS[edition as Lang] ?? s).hisnBook, source.by)}
          </a>
        ))}
      </p>
    </div>
  )
}
