// An explanation with an ayah or a hadith inside, in the reader's world language, under its Arabic (decision 143 of 1.3:
// the names' explanation, the lessons' scholars' words, the adhkar's notes): shown only while a world language is the
// interface (useI18n().world), and offered only where the Worker serves it (GET /api/explain says `anyrich`). What is kept
// shows at once; else «اعرضه بلغتي» asks for it (rich-client.ts). The translation is marked «ترجمة آلية»; an ayah or a hadith
// inside it is never ours: a whole ayah in the reader's human translation with its translator, or the Arabic kept
// (lang="ar") with the support language's human text beside it, its language and translator named. Capped, failed or
// offline: a quiet line that the English stays for now; a text that cannot be shown: nothing. The Arabic above is never
// hidden by this.
import { useEffect, useState } from 'react'
import { useI18n } from '../i18n'
import { getExplainStatus } from '../quran/api'
import { contentDir, nativeName } from '../v2/lang/served'
import { isPaidWorldLang, worldLang } from '../../../shared/world-langs'
import { anyText } from './overlay'
import { askRich, keptRich, richPieces, type RichDone, type RichRoute } from './rich-client'

export function AnyRich({ route, id }: { route: RichRoute; id: string }) {
  const { lang, world: chosen, content, packGen } = useI18n()
  // none for the 16 with the English interface (add-on 0072-add216 §1): no machine text, no request
  const world = isPaidWorldLang(chosen) ? chosen : null
  const [got, setGot] = useState<RichDone | null>(() => (world ? keptRich(route, id, world, content) : null))
  const [state, setState] = useState<'idle' | 'busy' | 'later' | 'none'>('idle')
  const [served, setServed] = useState(false)
  useEffect(() => {
    let alive = true
    if (world) void getExplainStatus().then((s) => alive && setServed(!!s.anyrich))
    return () => {
      alive = false
    }
  }, [world])
  useEffect(() => {
    setGot(world ? keptRich(route, id, world, content) : null)
    setState('idle')
    // and again when the language's pack arrives (pack-client.ts)
  }, [route, id, world, content, packGen])
  if (!world) return null
  const w = worldLang(world)
  if (got) return <RichText d={got} tag={w?.tag ?? world} dir={w?.dir ?? 'ltr'} mark={anyText('mark', lang)} />
  if (!served || state === 'none') return null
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
      data-testid="anylang-rich-ask"
      onClick={async () => {
        setState('busy')
        const r = await askRich(route, id, world, content)
        if (r.tr && r.quotes) setGot({ tr: r.tr, quotes: r.quotes, mark: 'machine', label: r.label ?? '' })
        // a text with an ayah or a hadith nothing could stand beside: no button again, and nothing in its place
        else setState(r.status === 'unavailable' ? 'none' : 'later')
      }}
    >
      {state === 'busy' ? anyText('translating', lang) : anyText('inMyLang', lang)}
    </button>
  )
}

/** The translation with its quotes: ours around them, theirs as the data says. */
export function RichText({ d, tag, dir, mark }: { d: RichDone; tag: string; dir: 'rtl' | 'ltr'; mark: string }) {
  return (
    <p className="al-text al-rich" lang={tag} dir={dir} data-testid="anylang-rich" data-machine="">
      {richPieces(d).map((p, i) =>
        'text' in p ? (
          p.text
        ) : p.quote.kind === 'human' ? (
          <span key={i} className="al-q-human" data-testid="anylang-rich-human">
            {'«'}
            {p.quote.text}
            {'»'}
            <small className="al-q-by"> {p.quote.translator}</small>
          </span>
        ) : (
          <span key={i} className="al-q-kept">
            <span lang="ar" dir="rtl" className="al-q-ar" data-testid="anylang-rich-ar">
              {'«'}
              {p.quote.text}
              {'»'}
            </span>{' '}
            <span className="al-q-beside" lang={p.quote.beside.lang} dir={contentDir(p.quote.beside.lang)} data-testid="anylang-rich-beside">
              {'«'}
              {p.quote.beside.text}
              {'»'}
              <small className="al-q-by">
                {' '}
                {nativeName(p.quote.beside.lang)} · {p.quote.beside.translator}
              </small>
            </span>
          </span>
        ),
      )}
      <span className="al-mark">{mark}</span>
    </p>
  )
}
