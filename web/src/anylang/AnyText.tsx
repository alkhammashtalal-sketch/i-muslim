// An explanation in the reader's world language, beside its Arabic (add-on 0072-add179 §1 «المحتوى»): shown only while a
// world language is the interface (useI18n().world). What is kept shows at once, marked «ترجمة آلية»; else a button
// «اعرضه بلغتي» asks for it (method 2 on the Worker, then kept for everyone). Capped, failed or offline: the button
// gives way to a quiet line that the English stays for now; never an error. The Arabic is never hidden by this.
import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { getExplainStatus } from '../quran/api'
import { anyText } from './overlay'
import { askText, keptText, type AnyKind } from './text-client'
import { isPaidWorldLang } from '../../../shared/world-langs'

export function AnyText({ kind, id }: { kind: AnyKind; id: string }) {
  const { lang, world: chosen, packGen } = useI18n()
  // none for the 16 with the English interface (add-on 0072-add216 §1): no machine text, no request
  const world = isPaidWorldLang(chosen) ? chosen : null
  const [got, setGot] = useState<string | null>(() => (world ? keptText(kind, id, world) : null))
  // the language's pack may arrive after the first draw (pack-client.ts): what it holds shows then, with no request
  useEffect(() => {
    const k = world ? keptText(kind, id, world) : null
    if (k) setGot(k)
  }, [kind, id, world, packGen])
  const [state, setState] = useState<'idle' | 'busy' | 'later'>('idle')
  // the button only where the Worker has the any-language routes (its GET /api/explain says `anylang`): before that
  // deploy, nothing is offered, so nothing can fail
  const [served, setServed] = useState(false)
  useEffect(() => {
    let alive = true
    if (world) void getExplainStatus().then((s) => alive && setServed(!!s.anylang))
    return () => {
      alive = false
    }
  }, [world])
  if (!world) return null
  const w = world
  if (got)
    return (
      <p className="al-text" lang={w} dir="auto" data-testid="anylang-text" data-machine="">
        {got}
        <span className="al-mark">{anyText('mark', lang)}</span>
      </p>
    )
  if (!served) return null
  if (state === 'later')
    return (
      <p className="al-line" role="status">
        {anyText('laterEnglish', lang)}
      </p>
    )
  return (
    <button
      type="button"
      className="al-ask"
      disabled={state === 'busy'}
      aria-busy={state === 'busy' || undefined}
      data-testid="anylang-ask"
      onClick={async () => {
        setState('busy')
        const r = await askText(kind, id, w)
        if (r.text) setGot(r.text)
        else setState('later')
      }}
    >
      {state === 'busy' ? anyText('translating', lang) : anyText('inMyLang', lang)}
    </button>
  )
}

/** The truthful line beside an ayah or a hadith in a world language (add-on 0072-add181 §6): their own text is never
 *  machine translated; it shows in Arabic with the human translation in the support language. Nothing in the 32. */
export function SacredLine({ supportName }: { supportName: string }) {
  const { lang, world } = useI18n()
  if (!world) return null
  return (
    <p className="al-line" data-testid="anylang-sacred">
      {anyText('sacredLine', lang, { lang: supportName })}
    </p>
  )
}
