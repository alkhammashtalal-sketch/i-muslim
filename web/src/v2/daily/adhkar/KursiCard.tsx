// Add-on 0072-add76 §3: ayat al-kursi in «أذكار الصباح» and «أذكار المساء», its text the reader's (QuranBox, source أ),
// and under it a «في المسألة خلاف» box (CLAUDE.md §3 rule 11): the fixed sentence, each text with its grade, narrator
// and source as its source has them, no choice of ours between them, the scholar's words only once approved as a named
// fatwa, and the referral. The hadith in Arabic always, with the encyclopedia's translation where it has one; nothing is
// machine-translated.
import { useEffect, useMemo, useState } from 'react'
import { useI18n } from '../../../i18n'
import { HADITH } from '../../hadith/strings'
import { getHadith, hadeethEncUrl, type HadithView } from '../hadith-client'
import { Loading, useTools } from '../ToolParts'
import { fill } from '../strings-tools'
import type { AdhkarPart } from './adhkar-model'
import { KURSI, type KursiData, type KursiEvidence } from './kursi-model'
import { QuranBox } from './QuranBox'
import { KURSI_S } from './strings-kursi'
import './kursi.css'

const ALIFTA_URL = 'https://www.alifta.gov.sa'

export function KursiCard({ part, data = KURSI, preview = false }: { part: AdhkarPart; data?: KursiData; preview?: boolean }) {
  const { s, lang, t } = useTools()
  const k = KURSI_S[lang]
  const r = data.ayah
  // One object for the box, so the reader's sura is not fetched again on each render (QuranBox's effect is on it).
  const qh = useMemo(() => ({ id: `kursi-${r.s}-${r.from ?? 1}`, quran: [r] }), [r])
  return (
    <section className="tool-card kursi" data-testid="kursi-card" aria-label={k.name}>
      <p className="dhikr-intro">{s.readIn[part]}</p>
      <QuranBox h={qh} />
      <div className="kursi-khilaf" role="note" aria-labelledby="kursi-khilaf-h" data-testid="kursi-khilaf">
        <h3 className="kursi-badge" id="kursi-khilaf-h">
          {k.badge}
        </h3>
        <p className="kursi-fixed">{t.disputedText}</p>
        {data.evidence.map((e) => (
          <Evidence key={e.key} e={e} preview={preview} />
        ))}
        {data.scholar?.approved && (
          <div className="kursi-item" data-testid="kursi-scholar">
            <p className="kursi-text" lang="ar" dir="rtl">
              {data.scholar.text}
            </p>
            <p className="kursi-src">
              <span lang="ar" dir="rtl">
                {data.scholar.title}
              </span>{' '}
              <a className="text-link" href={data.scholar.url} target="_blank" rel="noopener noreferrer">
                {t.referralFatwaLink} ↗
              </a>
            </p>
          </div>
        )}
        <p className="kursi-ref">{t.referralBody}</p>
        <a className="text-link" href={ALIFTA_URL} target="_blank" rel="noopener noreferrer" data-testid="kursi-referral">
          {t.referralButton} ↗
        </a>
      </div>
    </section>
  )
}

function Evidence({ e, preview }: { e: KursiEvidence; preview: boolean }) {
  // The design check shows the places only, never a text not yet reviewed (Opus review, finding 5).
  if (preview) return <Placeholder e={e} />
  if (e.src === 'hadeethenc') return <EncHadith id={e.id} keyName={e.key} preview={preview} />
  if (e.src === 'dorar') return <DorarLink link={e.link} keyName={e.key} preview={preview} />
  return <SunnahItem e={e} preview={preview} />
}

function Placeholder({ e }: { e: KursiEvidence }) {
  const { s, lang } = useTools()
  const name = e.src === 'hadeethenc' ? s.hadithSource : e.src === 'dorar' ? HADITH[lang].dorarName : 'sunnah.com'
  return (
    <div className="kursi-item" data-testid={`kursi-ev-${e.key}`}>
      <p className="kursi-src-name">{name}</p>
      <p className="kursi-text">{KURSI_S[lang].pendingValue}</p>
    </div>
  )
}

/** The encyclopedia's hadith (ب): its text, its grade and attribution as they are, the translation in the content
 *  language where it has one, and its number and link. */
function EncHadith({ id, keyName, preview }: { id: string | null; keyName: string; preview: boolean }) {
  const { content } = useI18n()
  const { s, lang, num } = useTools()
  const k = KURSI_S[lang]
  const [h, setH] = useState<HadithView | null | 'failed'>(null)
  useEffect(() => {
    if (!id) return
    let alive = true
    void getHadith(id, content).then((v) => alive && setH(v ?? 'failed'))
    return () => {
      alive = false
    }
  }, [id, content])
  if (!id)
    return preview ? (
      <div className="kursi-item" data-testid={`kursi-ev-${keyName}`}>
        <p className="kursi-src-name">{s.hadithSource}</p>
        <p className="kursi-text">{k.pendingValue}</p>
      </div>
    ) : null
  if (h === 'failed') return <p className="tool-note">{s.failed}</p>
  if (!h) return <Loading />
  const tr = lang !== 'ar' ? h.translation : undefined
  return (
    <div className="kursi-item" data-testid={`kursi-ev-${keyName}`} data-hadith={id}>
      <p className="kursi-src-name">{s.hadithSource}</p>
      <p className="kursi-text" lang="ar" dir="rtl">
        {h.text}
      </p>
      {tr && (
        <p className="tool-tr" lang={tr.lang} dir={tr.lang === 'ur' ? 'rtl' : 'ltr'}>
          <span className="lbl">{s.translationLabel}</span>
          {tr.text}
        </p>
      )}
      <p className="kursi-src">
        <span className="tool-badge" lang="ar" dir="rtl">
          {h.grade}
        </span>{' '}
        <span className="tool-muted" lang="ar" dir="rtl">
          {h.attribution}
        </span>
      </p>
      <p className="kursi-src">
        <a className="text-link" href={hadeethEncUrl(id, lang)} target="_blank" rel="noopener noreferrer">
          {fill(s.hadithNo, { n: num(Number(id)) })} ↗
        </a>
      </p>
    </div>
  )
}

/** Dorar (CLAUDE.md §2; add-on 0071-add10 §1): the name «الدرر السنية» and the page's link, nothing copied from it. */
function DorarLink({ link, keyName, preview }: { link: string | null; keyName: string; preview: boolean }) {
  const { s, lang } = useTools()
  const name = HADITH[lang].dorarName
  if (!link)
    return preview ? (
      <div className="kursi-item" data-testid={`kursi-ev-${keyName}`}>
        <p className="kursi-src-name">{name}</p>
        <p className="kursi-text">{KURSI_S[lang].pendingValue}</p>
      </div>
    ) : null
  return (
    <div className="kursi-item" data-testid={`kursi-ev-${keyName}`}>
      <p className="kursi-src-name">{name}</p>
      <p className="kursi-src">
        <a className="text-link" href={link} target="_blank" rel="noopener noreferrer">
          {s.openSource} ↗
        </a>
      </p>
    </div>
  )
}

/** sunnah.com (row ي): each field verbatim as its page has it, with who graded and the link. */
function SunnahItem({ e, preview }: { e: Extract<KursiEvidence, { src: 'sunnah' }>; preview: boolean }) {
  const { s, lang } = useTools()
  const k = KURSI_S[lang]
  const v = (x: string | null) => x ?? (preview ? k.pendingValue : null)
  if (!preview && !(e.text && e.link)) return null
  const row = (label: string, x: string | null) =>
    v(x) && (
      <p className="kursi-src">
        <span>{label}: </span>
        <span lang="ar" dir="rtl">
          {v(x)}
        </span>
      </p>
    )
  return (
    <div className="kursi-item" data-testid={`kursi-ev-${e.key}`}>
      <p className="kursi-src-name">sunnah.com</p>
      <p className="kursi-text" lang="ar" dir="rtl">
        {v(e.text)}
      </p>
      {row(k.narrator, e.narrator)}
      {row(k.takhrij, e.takhrij)}
      {row(k.grade, e.grade)}
      {e.link && (
        <p className="kursi-src">
          <a className="text-link" href={e.link} target="_blank" rel="noopener noreferrer">
            {s.openSource} ↗
          </a>
        </p>
      )}
    </div>
  )
}
